import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { fetchUserChats } from '../api/chatApi';
import type { ChatSummary } from '../types/chat';
import {
  getChatInboxCache,
  setChatInboxCache,
} from '../../../services/cache/screenCache';
import {
  connectChatSocket,
  getChatSocket,
  isChatSocketStable,
} from '../../../services/socket/chatSocket';
import { getErrorMessage } from '../../../services/api/errors';
import { subscribeChatUnreadEvents } from '../utils/chatUnreadEvents';
import {
  dedupeChatsByCounterparty,
  normalizeParticipantIds,
} from '../utils/chatDisplay';

function hydrateInbox(userId?: string) {
  if (!userId) {
    return {
      chats: [] as ChatSummary[],
      hasLoadedOnce: false,
      isRefreshing: false,
    };
  }

  const cached = getChatInboxCache(userId);
  if (!cached) {
    return {
      chats: [] as ChatSummary[],
      hasLoadedOnce: false,
      isRefreshing: true,
    };
  }

  return {
    chats: cached,
    hasLoadedOnce: true,
    isRefreshing: true,
  };
}

export function useChatInbox(userId?: string) {
  const initial = useMemo(() => hydrateInbox(userId), [userId]);
  const requestVersionRef = useRef(0);

  const [chats, setChats] = useState<ChatSummary[]>(initial.chats);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(initial.hasLoadedOnce);
  const [isRefreshing, setIsRefreshing] = useState(initial.isRefreshing);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (options?: { silent?: boolean }) => {
    if (!userId) {
      setChats([]);
      setHasLoadedOnce(false);
      setIsRefreshing(false);
      return;
    }

    const version = requestVersionRef.current + 1;
    requestVersionRef.current = version;
    // Background refreshes stay invisible (no spinner, no error banner).
    if (!options?.silent) {
      setIsRefreshing(true);
      setError(null);
    }

    connectChatSocket(userId);

    try {
      const raw = await fetchUserChats(userId);
      if (requestVersionRef.current !== version) {
        return;
      }

      const nextChats = dedupeChatsByCounterparty(raw, userId);
      setChats(nextChats);
      setChatInboxCache(userId, nextChats);
      setHasLoadedOnce(true);
    } catch (caught) {
      if (requestVersionRef.current !== version) {
        return;
      }

      if (!options?.silent) {
        setError(getErrorMessage(caught, 'Could not load messages'));
      }
    } finally {
      if (requestVersionRef.current === version) {
        setIsRefreshing(false);
      }
    }
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // While the live connection is down or flapping, new messages don't arrive by themselves:
  // keep the list (last message, unread counts) fresh over HTTP.
  useEffect(() => {
    if (!userId) return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active' && !isChatSocketStable()) {
        void refresh({ silent: true });
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [refresh, userId]);

  useEffect(() => {
    if (!userId) {
      return;
    }

    const socket = connectChatSocket(userId);
    if (!socket) {
      return;
    }

    const handleNewMessage = (
      message: ChatSummary['lastMessage'] & {
        chatId?: string;
        unreadCount?: number;
        participants?: ChatSummary['participants'];
      },
    ) => {
      if (!message?.chatId) {
        return;
      }

      setChats((current) => {
        const msgChatId = String(message.chatId);
        let index = current.findIndex((chat) => String(chat._id) === msgChatId);
        if (index === -1 && message.participants?.length) {
          const msgIds = normalizeParticipantIds(message.participants);
          const other = msgIds.find((id) => id !== userId);
          if (other) {
            index = current.findIndex((chat) => {
              const ids = normalizeParticipantIds(chat.participants);
              return ids.includes(userId) && ids.includes(other);
            });
          }
        }
        if (index === -1) {
          void refresh();
          return current;
        }

        const next = [...current];
        const existing = next[index];
        next[index] = {
          ...existing,
          _id: msgChatId,
          lastMessage: {
            _id: message._id,
            sender: message.sender,
            text: message.text,
            attachments: message.attachments,
            createdAt: message.createdAt,
            readBy: message.readBy,
          },
          unreadCount: message.unreadCount ?? existing.unreadCount,
          updatedAt: message.createdAt ?? existing.updatedAt,
        };

        next.sort((a, b) => {
          const aTime = new Date(a.updatedAt ?? a.lastMessage?.createdAt ?? 0).getTime();
          const bTime = new Date(b.updatedAt ?? b.lastMessage?.createdAt ?? 0).getTime();
          return bTime - aTime;
        });

        setChatInboxCache(userId, next);
        return next;
      });
    };

    const updateChats = (updater: (current: ChatSummary[]) => ChatSummary[]) => {
      setChats((current) => {
        const next = updater(current);
        if (next !== current) {
          setChatInboxCache(userId, next);
        }
        return next;
      });
    };

    const markRead = (chatId: string) =>
      updateChats((current) =>
        current.some((chat) => chat._id === chatId && (chat.unreadCount ?? 0) > 0)
          ? current.map((chat) => (chat._id === chatId ? { ...chat, unreadCount: 0 } : chat))
          : current,
      );

    const removeChat = (chatId: string) =>
      updateChats((current) =>
        current.some((chat) => chat._id === chatId)
          ? current.filter((chat) => chat._id !== chatId)
          : current,
      );

    const handleMessageRead = (payload: { chatId?: string; userId?: string }) => {
      if (payload?.chatId && String(payload.userId) === userId) {
        markRead(String(payload.chatId));
      }
    };
    const handleChatDeleted = (payload: { chatId?: string }) => {
      if (payload?.chatId) removeChat(String(payload.chatId));
    };

    socket.on('new_message', handleNewMessage);
    socket.on('message_read', handleMessageRead);
    socket.on('chat_deleted', handleChatDeleted);
    const unsubscribeLocal = subscribeChatUnreadEvents((event) => {
      if (event.type === 'read') markRead(event.chatId);
      else removeChat(event.chatId);
    });

    return () => {
      socket.off('new_message', handleNewMessage);
      socket.off('message_read', handleMessageRead);
      socket.off('chat_deleted', handleChatDeleted);
      unsubscribeLocal();
    };
  }, [refresh, userId]);

  return {
    chats,
    hasLoadedOnce,
    isRefreshing,
    error,
    refresh,
  };
}

export function useChatInboxSnapshot(userId?: string) {
  return useMemo(() => (userId ? getChatInboxCache(userId) : undefined), [userId]);
}
