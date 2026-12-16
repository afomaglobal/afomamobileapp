import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  fetchChatMessages,
  fetchUserChats,
  postChatMessage,
  uploadChatAttachment,
} from '../api/chatApi';
import type {
  ChatAttachment,
  ChatMessage,
  ChatSummary,
  LocalChatFile,
  SendMessageAck,
} from '../types/chat';
import {
  buildTempChat,
  findExistingChatWithReceiver,
  getParticipantId,
  isTempChatId,
  normalizeParticipantIds,
} from '../utils/chatDisplay';
import {
  connectChatSocket,
  deleteChatMessage,
  editChatMessage,
  ensureChatSocketConnected,
  getChatSocket,
  isChatSocketStable,
  joinChatRoom,
  leaveChatRoom,
  markChatMessageRead,
  sendChatMessage,
  toggleChatReaction,
} from '../../../services/socket/chatSocket';
import { emitChatUnreadEvent } from '../utils/chatUnreadEvents';
import { getErrorMessage } from '../../../services/api/errors';

interface UseChatThreadOptions {
  userId?: string;
  chatId?: string;
  receiverId?: string;
  inboxChats?: ChatSummary[];
  viewerRole?: string;
}

/**
 * Swap a "Sending…" placeholder for the confirmed message IN PLACE, so quick successive sends
 * keep their order. If the confirmed copy already arrived (live event), just drop the placeholder.
 */
function replaceOptimistic(
  current: ChatMessage[],
  optimisticId: string,
  confirmed: ChatMessage,
): ChatMessage[] {
  if (current.some((item) => item._id === confirmed._id)) {
    return current.filter((item) => item._id !== optimisticId);
  }
  return current.map((item) => (item._id === optimisticId ? confirmed : item));
}

/** After a send timeout: did the server save it anyway? (same text from me, sent just now) */
/** After a timeout on a file message: was it saved with this uploaded file? */
async function findSavedAttachmentCopy(
  chatId: string,
  userId: string,
  attachmentUrl: string,
): Promise<ChatMessage | null> {
  try {
    const response = await fetchChatMessages(chatId, { limit: 20 });
    const match = (response.messages ?? []).find(
      (message) =>
        String(message.sender) === userId &&
        (message.attachments ?? []).some((attachment) => attachment.url === attachmentUrl),
    );
    return match ? { ...match, chatId } : null;
  } catch {
    return null;
  }
}

async function findSavedCopy(
  chatId: string,
  userId: string,
  text: string,
  sentAtIso: string,
): Promise<ChatMessage | null> {
  try {
    const response = await fetchChatMessages(chatId, { limit: 20 });
    const sentAt = new Date(sentAtIso).getTime() - 60_000;
    const match = [...(response.messages ?? [])]
      .reverse()
      .find(
        (message) =>
          String(message.sender) === userId &&
          message.text?.trim() === text &&
          new Date(message.createdAt).getTime() >= sentAt,
      );
    return match ? { ...match, chatId } : null;
  } catch {
    return null;
  }
}

function createOptimisticMessage(chatId: string, senderId: string, text: string): ChatMessage {
  return {
    _id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    chatId,
    sender: senderId,
    text,
    createdAt: new Date().toISOString(),
    readBy: [senderId],
    optimistic: true,
    failed: false,
  };
}

/** While the live connection is not stable, re-fetch the open conversation this often. */
const UNSTABLE_POLL_MS = 4_000;
/** Re-fetch after a reconnect at most this often. */
const CONNECT_REFRESH_MIN_GAP_MS = 8_000;

/**
 * Sends over plain HTTP first: the live connection can flap (the proxy closes it every second or
 * so), which dropped the server's confirmation even though the message was saved. The live
 * connection is only used when the HTTP route isn't available.
 */
async function deliverMessage(
  payload: Parameters<typeof sendChatMessage>[0],
): Promise<SendMessageAck> {
  const viaHttp = await postChatMessage({
    chatId: payload.chatId,
    text: payload.text,
    participants: payload.participants,
    attachments: payload.attachments,
  });
  return viaHttp ?? sendChatMessage(payload);
}

function timeOf(message: ChatMessage): number {
  const time = new Date(message.createdAt).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function isLocalMessage(message: ChatMessage): boolean {
  return Boolean(message.optimistic || message.failed || message._id.startsWith('local-'));
}

export function useChatThread(options: UseChatThreadOptions) {
  const { userId, chatId, receiverId, inboxChats = [], viewerRole } = options;

  const resolvedChat = useMemo(() => {
    if (!userId) {
      return undefined;
    }

    if (chatId && !isTempChatId(chatId)) {
      // Don't wait for the inbox (or need the chat to be on its first page) to load messages:
      // the conversation id from the route is enough. Inbox details fill in when they arrive.
      return (
        inboxChats.find((chat) => chat._id === chatId) ??
        // A notification can point at a duplicate copy that the inbox shows under another id.
        inboxChats.find((chat) => chat.mergedChatIds?.includes(chatId)) ?? {
          _id: chatId,
          participants: receiverId ? [userId, receiverId] : [],
          unreadCount: 0,
          receiverId,
        }
      );
    }

    if (receiverId) {
      const existing = findExistingChatWithReceiver(inboxChats, userId, receiverId);
      if (existing) {
        return existing;
      }

      return buildTempChat(userId, receiverId);
    }

    if (chatId && isTempChatId(chatId)) {
      return inboxChats.find((item) => item._id === chatId) ?? buildTempChat(userId, chatId.split('-').slice(2).join('-'));
    }

    return undefined;
  }, [chatId, inboxChats, receiverId, userId]);

  const activeChatId = resolvedChat?._id;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(Boolean(activeChatId));
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestVersionRef = useRef(0);
  const [wasDeleted, setWasDeleted] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const lastMarkedReadRef = useRef<string | null>(null);
  const lastConnectRefreshRef = useRef(0);
  /** Chat id the current `messages` belong to (so a refresh only keeps history of the same chat). */
  const loadedChatIdRef = useRef<string | null>(null);
  /** Real id the server gave a new ("temp") conversation on its first message. */
  const promotedChatIdRef = useRef<string | null>(null);
  /** True once "Load earlier messages" added a page for the loaded chat. */
  const olderPagesLoadedRef = useRef(false);
  const tempReceiverId = resolvedChat?.isTemp ? resolvedChat.receiverId : undefined;
  // Older duplicate copies of this conversation (same two people), shown as one chat.
  const otherCopiesKey = (resolvedChat?.mergedChatIds ?? [])
    .filter((id) => id && id !== activeChatId && !isTempChatId(id))
    .join(',');
  const otherCopyIds = useMemo(
    () => (otherCopiesKey ? otherCopiesKey.split(',') : []),
    [otherCopiesKey],
  );

  useEffect(() => {
    promotedChatIdRef.current = null;
  }, [activeChatId]);

  const refreshMessages = useCallback(async (options?: { silent?: boolean }) => {
    if (!userId || !activeChatId) {
      setMessages([]);
      setHasLoadedOnce(false);
      setIsRefreshing(false);
      return;
    }

    if (isTempChatId(activeChatId)) {
      // Ignore a late answer for the chat that was open before this new one.
      requestVersionRef.current += 1;
      setMessages([]);
      setHasLoadedOnce(true);
      setIsRefreshing(false);
      return;
    }

    const version = requestVersionRef.current + 1;
    requestVersionRef.current = version;
    setIsRefreshing(true);
    if (!options?.silent) setError(null);

    try {
      const [response, otherCopyPages] = await Promise.all([
        fetchChatMessages(activeChatId),
        Promise.all(
          otherCopyIds.map(async (copyId) => {
            try {
              const page = await fetchChatMessages(copyId);
              return (page.messages ?? []).map((message) => ({ ...message, chatId: copyId }));
            } catch {
              return [];
            }
          }),
        ),
      ]);
      if (requestVersionRef.current !== version) {
        return;
      }

      // One timeline from every copy of the conversation, oldest first.
      const serverMessages = [
        ...(Array.isArray(response.messages) ? response.messages : []).map((message) => ({
          ...message,
          chatId: activeChatId,
        })),
        ...otherCopyPages.flat(),
      ].sort((left, right) => timeOf(left) - timeOf(right));
      const sameChat = loadedChatIdRef.current === activeChatId;
      const serverIds = new Set(serverMessages.map((message) => message._id));
      const oldestServer = serverMessages.length ? timeOf(serverMessages[0]) : Infinity;
      const newestServer = serverMessages.length
        ? timeOf(serverMessages[serverMessages.length - 1])
        : -Infinity;
      const isKeptServerCopy = (message: ChatMessage) =>
        sameChat && !isLocalMessage(message) && !serverIds.has(message._id);

      // A refresh (reconnect, offline poll) used to replace everything with the newest page,
      // throwing away earlier pages you had loaded and live messages that arrived meanwhile.
      setMessages((current) => {
        const older = current.filter(
          (message) => isKeptServerCopy(message) && timeOf(message) < oldestServer,
        );
        const newer = current.filter(
          (message) => isKeptServerCopy(message) && timeOf(message) > newestServer,
        );
        // Messages still sending or failed only exist on this device.
        const local = current.filter(
          (message) =>
            (message.optimistic || message.failed) &&
            (message.chatId === activeChatId || message.chatId === promotedChatIdRef.current),
        );
        return [...older, ...serverMessages, ...newer, ...local];
      });
      // Earlier pages are still on screen: their "load earlier" state stays as it was.
      if (!(sameChat && olderPagesLoadedRef.current)) {
        olderPagesLoadedRef.current = false;
        setHasOlder(Boolean(response.hasMore));
      }
      loadedChatIdRef.current = activeChatId;
      setHasLoadedOnce(true);
      setError(null);
    } catch (caught) {
      if (requestVersionRef.current !== version) {
        return;
      }

      if (!options?.silent) {
        setError(getErrorMessage(caught, 'Could not load conversation'));
      }
      // Lets the screen stop showing the loading spinner and offer a retry.
      setHasLoadedOnce(true);
    } finally {
      if (requestVersionRef.current === version) {
        setIsRefreshing(false);
      }
    }
  }, [activeChatId, otherCopyIds, userId]);

  useEffect(() => {
    if (!userId) {
      return;
    }

    connectChatSocket(userId);
  }, [userId]);

  useEffect(() => {
    if (!activeChatId) {
      return;
    }

    joinChatRoom(activeChatId);
    void refreshMessages();
  }, [activeChatId, refreshMessages]);

  // Leave the conversation's room when the screen closes, so its messages arrive as push
  // notifications while you're elsewhere. (In the background the whole connection is closed.)
  useEffect(() => {
    if (!activeChatId || isTempChatId(activeChatId)) {
      return;
    }

    return () => {
      leaveChatRoom(activeChatId);
      if (promotedChatIdRef.current) leaveChatRoom(promotedChatIdRef.current);
    };
  }, [activeChatId]);

  // Opening a chat marks it read. Before, only messages that arrived while the thread was open
  // were marked, so anything already waiting stayed "unread" forever. The server clears the
  // chat's unread count when any message in it is marked read, so the newest unread is enough.
  useEffect(() => {
    if (!userId || !activeChatId || isTempChatId(activeChatId) || !hasLoadedOnce) {
      return;
    }
    // Only while you can actually see it. (Returning to the app re-fetches, which re-runs this.)
    if (AppState.currentState !== 'active') {
      return;
    }

    const lastUnread = [...messages]
      .reverse()
      .find(
        (message) =>
          message.sender !== userId &&
          !message.optimistic &&
          !message._id.startsWith('local-') &&
          !(message.readBy ?? []).includes(userId),
      );

    const chatHasUnread = (resolvedChat?.unreadCount ?? 0) > 0;
    const target = lastUnread ?? (chatHasUnread ? [...messages].reverse().find((m) => m.sender !== userId) : undefined);
    if (!target || lastMarkedReadRef.current === target._id) {
      return;
    }

    lastMarkedReadRef.current = target._id;
    void ensureChatSocketConnected().then(() => {
      markChatMessageRead({ messageId: target._id, userId, chatId: activeChatId });
      // The server clears a chat's unread count on any read in it, so this also clears the
      // duplicate copies behind this row (they kept "9+" showing after reading).
      otherCopyIds.forEach((copyId) =>
        markChatMessageRead({ messageId: target._id, userId, chatId: copyId }),
      );
    });
    setMessages((current) =>
      current.map((message) =>
        message.sender !== userId && !(message.readBy ?? []).includes(userId)
          ? { ...message, readBy: [...(message.readBy ?? []), userId] }
          : message,
      ),
    );
    emitChatUnreadEvent({ type: 'read', chatId: activeChatId });
  }, [activeChatId, hasLoadedOnce, messages, otherCopyIds, resolvedChat?.unreadCount, userId]);

  // Live edits, deletions and reactions from either participant.
  useEffect(() => {
    if (!activeChatId || isTempChatId(activeChatId)) {
      return;
    }

    const socket = getChatSocket();
    if (!socket) {
      return;
    }

    const replaceMessage = (updated: ChatMessage) => {
      if (!updated?._id) return;
      setMessages((current) =>
        current.map((message) =>
          message._id === updated._id ? { ...message, ...updated, chatId: message.chatId } : message,
        ),
      );
    };
    const handleDeleted = ({ messageId }: { messageId?: string }) => {
      if (!messageId) return;
      setMessages((current) =>
        current.map((message) =>
          message._id === messageId ? { ...message, isDeleted: true } : message,
        ),
      );
    };
    const handleChatDeleted = ({ chatId: deletedId }: { chatId?: string }) => {
      if (deletedId && String(deletedId) === activeChatId) {
        setWasDeleted(true);
      }
    };

    socket.on('message_edited', replaceMessage);
    socket.on('reaction_added', replaceMessage);
    socket.on('message_deleted', handleDeleted);
    socket.on('chat_deleted', handleChatDeleted);

    return () => {
      socket.off('message_edited', replaceMessage);
      socket.off('reaction_added', replaceMessage);
      socket.off('message_deleted', handleDeleted);
      socket.off('chat_deleted', handleChatDeleted);
    };
  }, [activeChatId]);

  useEffect(() => {
    if (!userId || !activeChatId) {
      return;
    }

    const socket = getChatSocket();
    if (!socket) {
      return;
    }

    const handleNewMessage = (message: ChatMessage & { chatId?: string }) => {
      const incomingChatId = message.chatId;
      if (!incomingChatId) {
        return;
      }

      const isTemp = isTempChatId(activeChatId);
      // Before: in a brand-new conversation ANY incoming message (from any chat) was shown here.
      const matchesActiveChat =
        incomingChatId === activeChatId ||
        incomingChatId === promotedChatIdRef.current ||
        otherCopyIds.includes(incomingChatId) ||
        (isTemp && Boolean(tempReceiverId) && String(message.sender) === tempReceiverId);

      if (!matchesActiveChat) {
        return;
      }

      if (isTemp && incomingChatId !== activeChatId && !promotedChatIdRef.current) {
        promotedChatIdRef.current = incomingChatId;
        joinChatRoom(incomingChatId);
      }

      setMessages((current) => {
        // Drop only the OLDEST matching "Sending..." copy: sending the same text twice quickly
        // used to remove both placeholders when the first one came back.
        // File messages are matched by id when the server confirms (their text is empty).
        const optimisticIndex = current.findIndex(
          (item) =>
            item.optimistic &&
            !item.localFile &&
            item.text === message.text &&
            item.sender === message.sender,
        );
        const withoutMatchingOptimistic =
          optimisticIndex >= 0 ? current.filter((_, index) => index !== optimisticIndex) : current;

        if (withoutMatchingOptimistic.some((item) => item._id === message._id)) {
          return withoutMatchingOptimistic;
        }

        return [...withoutMatchingOptimistic, { ...message, chatId: incomingChatId }];
      });

      if (message.sender !== userId && message._id && AppState.currentState === 'active') {
        markChatMessageRead({
          messageId: message._id,
          userId,
          chatId: incomingChatId,
        });
      }
    };

    socket.on('new_message', handleNewMessage);

    return () => {
      socket.off('new_message', handleNewMessage);
    };
  }, [activeChatId, otherCopyIds, tempReceiverId, userId]);

  /**
   * Where to send. A conversation opened from a product/shop page starts as "temp" until the
   * inbox loads; sending then made the server start ANOTHER chat with the same person, so replies
   * landed in a copy the other side wasn't looking at. Look up the existing chat first.
   */
  const resolveSendTarget = useCallback(async (): Promise<{
    chatId: string;
    participants: string[];
  } | null> => {
    if (!resolvedChat || !userId) return null;

    let targetChatId = promotedChatIdRef.current ?? resolvedChat._id;
    let participants = normalizeParticipantIds(resolvedChat.participants);
    if (!participants.length && resolvedChat.receiverId) {
      participants = [userId, resolvedChat.receiverId];
    }

    if (isTempChatId(targetChatId) && resolvedChat.receiverId) {
      try {
        const existing = findExistingChatWithReceiver(
          await fetchUserChats(userId),
          userId,
          resolvedChat.receiverId,
        );
        if (existing?._id) {
          targetChatId = existing._id;
          promotedChatIdRef.current = existing._id;
          joinChatRoom(existing._id);
          const existingIds = normalizeParticipantIds(existing.participants);
          if (existingIds.length) participants = existingIds;
        }
      } catch {
        // Fall back to the temp chat; the server creates or finds the conversation.
      }
    }

    return { chatId: targetChatId, participants };
  }, [resolvedChat, userId]);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      // No "one at a time" lock: each message gets its own "Sending…" bubble, so you can keep
      // typing and sending while earlier ones are still on their way.
      if (!trimmed || !userId || !resolvedChat) {
        return false;
      }

      const optimistic = createOptimisticMessage(resolvedChat._id, userId, trimmed);
      setMessages((current) => [...current, optimistic]);
      setIsSending(true);
      setError(null);

      try {
        const target = await resolveSendTarget();
        if (!target) throw new Error('Message failed to send');
        const response = await deliverMessage({
          chatId: target.chatId,
          senderId: userId,
          text: trimmed,
          participants: target.participants,
        });

        if (response.status !== 'ok' || !response.message) {
          // No reply in time: the server may still have saved it. Check before calling it failed.
          if (response.timedOut && !isTempChatId(target.chatId)) {
            const saved = await findSavedCopy(target.chatId, userId, trimmed, optimistic.createdAt);
            if (saved) {
              setMessages((current) => replaceOptimistic(current, optimistic._id, saved));
              return true;
            }
          }
          throw new Error(
            response.timedOut
              ? 'Message not sent. Check your connection and tap it to retry.'
              : response.error || 'Message failed to send',
          );
        }

        const realChatId = response.chatId ?? response.message.chatId ?? target.chatId;
        joinChatRoom(realChatId);
        if (realChatId !== resolvedChat._id) {
          promotedChatIdRef.current = realChatId;
        }

        setMessages((current) =>
          replaceOptimistic(current, optimistic._id, { ...response.message!, chatId: realChatId }),
        );

        return true;
      } catch (caught) {
        setMessages((current) =>
          current.map((item) =>
            item._id === optimistic._id
              ? {
                  ...item,
                  optimistic: false,
                  failed: true,
                }
              : item,
          ),
        );
        setError(getErrorMessage(caught, 'Message failed to send'));
        // The failed bubble keeps the text and offers "Tap to retry", so clear the composer
        // (returning false would leave a duplicate in the input).
        return true;
      } finally {
        setIsSending(false);
      }
    },
    [resolveSendTarget, resolvedChat, userId],
  );

  /** Upload a picked file and send it as its own message (like the website). */
  const sendAttachment = useCallback(
    async (file: LocalChatFile) => {
      if (!userId || !resolvedChat) return;

      const optimistic: ChatMessage = {
        _id: `local-file-${Date.now()}`,
        chatId: resolvedChat._id,
        sender: userId,
        text: '',
        // Local preview until the upload finishes.
        attachments: [{ url: file.uri, fileName: file.name, fileType: file.mimeType, size: file.size ?? 0 }],
        createdAt: new Date().toISOString(),
        readBy: [userId],
        optimistic: true,
        localFile: file,
      };
      setMessages((current) => [...current, optimistic]);
      setError(null);

      let uploaded: ChatAttachment | null = null;
      try {
        uploaded = await uploadChatAttachment(file);
        const target = await resolveSendTarget();
        if (!target) throw new Error('File failed to send');
        const response = await deliverMessage({
          chatId: target.chatId,
          senderId: userId,
          text: '',
          participants: target.participants,
          attachments: [uploaded],
        });

        let delivered = response.status === 'ok' ? response.message ?? null : null;
        if (!delivered && response.timedOut && !isTempChatId(target.chatId)) {
          delivered = await findSavedAttachmentCopy(target.chatId, userId, uploaded.url);
        }
        if (!delivered) {
          throw new Error(
            response.timedOut
              ? 'File not sent. Check your connection and tap it to retry.'
              : response.error || 'File failed to send',
          );
        }

        const realChatId = response.chatId ?? delivered.chatId ?? target.chatId;
        joinChatRoom(realChatId);
        if (realChatId !== resolvedChat._id) {
          promotedChatIdRef.current = realChatId;
        }
        setMessages((current) => {
          const withoutOptimistic = current.filter((item) => item._id !== optimistic._id);
          return withoutOptimistic.some((item) => item._id === delivered!._id)
            ? withoutOptimistic
            : [...withoutOptimistic, { ...delivered!, chatId: realChatId }];
        });
      } catch (caught) {
        setMessages((current) =>
          current.map((item) =>
            item._id === optimistic._id ? { ...item, optimistic: false, failed: true } : item,
          ),
        );
        setError(getErrorMessage(caught, 'File failed to send'));
      }
    },
    [resolveSendTarget, resolvedChat, userId],
  );

  /** Resend a message that failed (tap on a "Not sent" bubble). */
  const retryMessage = useCallback(
    async (localId: string) => {
      const failed = messages.find((message) => message._id === localId && message.failed);
      if (!failed) return;
      if (failed.localFile) {
        setMessages((current) => current.filter((message) => message._id !== localId));
        await sendAttachment(failed.localFile);
        return;
      }
      if (!failed.text) return;
      setMessages((current) => current.filter((message) => message._id !== localId));
      await sendMessage(failed.text);
    },
    [messages, sendAttachment, sendMessage],
  );

  // After any (re)connect, re-fetch so messages missed while the connection was down appear.
  useEffect(() => {
    if (!activeChatId || isTempChatId(activeChatId)) return;
    const socket = getChatSocket();
    if (!socket) return;
    const onConnect = () => {
      // A flapping connection used to re-fetch the whole conversation on every reconnect.
      const now = Date.now();
      if (now - lastConnectRefreshRef.current < CONNECT_REFRESH_MIN_GAP_MS) return;
      lastConnectRefreshRef.current = now;
      void refreshMessages({ silent: true });
    };
    socket.on('connect', onConnect);
    return () => {
      socket.off('connect', onConnect);
    };
  }, [activeChatId, refreshMessages]);

  // Fallback while the live connection is down OR flapping: keep the conversation fresh over HTTP.
  useEffect(() => {
    if (!activeChatId || isTempChatId(activeChatId)) return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active' && !isChatSocketStable()) {
        void refreshMessages({ silent: true });
      }
    }, UNSTABLE_POLL_MS);
    return () => clearInterval(timer);
  }, [activeChatId, refreshMessages]);

  // Coming back to the app: catch up on anything missed while it was in the background.
  useEffect(() => {
    if (!activeChatId || isTempChatId(activeChatId)) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshMessages({ silent: true });
    });
    return () => subscription.remove();
  }, [activeChatId, refreshMessages]);

  const title = useMemo(() => {
    if (!resolvedChat || !userId) {
      return 'Messages';
    }

    const other = resolvedChat.participants.find(
      (participant) => getParticipantId(participant) !== userId,
    );

    if (typeof other === 'object' && other) {
      if (viewerRole === 'seller' || other.userRole === 'seller') {
        return other.storeTitle?.trim() || other.firstName?.trim() || other.email?.trim() || 'Seller';
      }

      return other.firstName?.trim() || other.email?.trim() || 'Customer';
    }

    return 'Messages';
  }, [resolvedChat, userId, viewerRole]);

  /** Loads the page of messages before the oldest one shown. */
  const loadOlderMessages = useCallback(async () => {
    if (!activeChatId || isTempChatId(activeChatId) || isLoadingOlder || !hasOlder) return;

    // Pages count back through the main chat only (copies show their newest page).
    const loadedFromServer = messages.filter(
      (message) =>
        !message.optimistic &&
        !message._id.startsWith('local-') &&
        (message.chatId ?? activeChatId) === activeChatId,
    ).length;

    setIsLoadingOlder(true);
    try {
      const response = await fetchChatMessages(activeChatId, { skip: loadedFromServer });
      const older = (Array.isArray(response.messages) ? response.messages : []).map((message) => ({
        ...message,
        chatId: activeChatId,
      }));
      setMessages((current) => {
        const known = new Set(current.map((message) => message._id));
        return [...older.filter((message) => !known.has(message._id)), ...current];
      });
      setHasOlder(Boolean(response.hasMore));
      olderPagesLoadedRef.current = true;
    } catch (caught) {
      setError(getErrorMessage(caught, 'Could not load earlier messages'));
    } finally {
      setIsLoadingOlder(false);
    }
  }, [activeChatId, hasOlder, isLoadingOlder, messages]);

  const editMessage = useCallback(
    async (messageId: string, nextText: string) => {
      const trimmed = nextText.trim();
      if (!trimmed) return false;

      const previous = messages.find((message) => message._id === messageId);
      setMessages((current) =>
        current.map((message) =>
          message._id === messageId ? { ...message, text: trimmed, edited: true } : message,
        ),
      );

      const response = await editChatMessage(messageId, trimmed);
      if (response.status !== 'ok') {
        if (previous) {
          setMessages((current) =>
            current.map((message) => (message._id === messageId ? previous : message)),
          );
        }
        setError(response.error || 'Could not edit message');
        return false;
      }
      return true;
    },
    [messages],
  );

  const deleteMessage = useCallback(async (messageId: string) => {
    setMessages((current) =>
      current.map((message) =>
        message._id === messageId ? { ...message, isDeleted: true } : message,
      ),
    );
    const result = await deleteChatMessage(messageId);
    if (result.status !== 'ok') {
      setError(result.error || 'Could not delete message.');
      void refreshMessages();
    }
  }, [refreshMessages]);

  const toggleReaction = useCallback(
    async (messageId: string, type: string) => {
      if (!userId) return;
      // Same rule as the server: one reaction per user; picking the same one removes it.
      setMessages((current) =>
        current.map((message) => {
          if (message._id !== messageId) return message;
          const reactions = message.reactions ?? [];
          const mine = reactions.find((reaction) => String(reaction.user) === userId);
          const others = reactions.filter((reaction) => String(reaction.user) !== userId);
          return {
            ...message,
            reactions: mine?.type === type ? others : [...others, { user: userId, type }],
          };
        }),
      );
      const result = await toggleChatReaction(messageId, type);
      if (result.status !== 'ok') {
        setError(result.error || 'Could not react.');
        void refreshMessages();
      }
    },
    [refreshMessages, userId],
  );

  return {
    sendAttachment,
    retryMessage,
    hasOlder,
    isLoadingOlder,
    loadOlderMessages,
    editMessage,
    deleteMessage,
    toggleReaction,
    wasDeleted,
    chat: resolvedChat,
    chatId: activeChatId,
    title,
    messages,
    hasLoadedOnce,
    isRefreshing,
    isSending,
    error,
    clearError: () => setError(null),
    refreshMessages,
    sendMessage,
  };
}
