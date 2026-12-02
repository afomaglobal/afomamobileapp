// Bundled build — Metro cannot resolve engine.io-client ESM transport subpaths in RN.
import io from 'socket.io-client/dist/socket.io.js';
import type { Socket } from 'socket.io-client';
import { AppState, type AppStateStatus } from 'react-native';

import { env } from '../../app/config/env';
import { getSessionAccessTokenSync } from '../api/sessionAccessToken';
import type { ChatMessage, SendMessageAck } from '../../features/chat/types/chat';

let socket: Socket | null = null;
let joinedUserId: string | null = null;
/** Chat rooms to re-join after every reconnect (the server forgets them with the old socket). */
const joinedChatIds = new Set<string>();

/** How long to wait for the server to confirm a sent message before treating it as failed. */
const SEND_ACK_TIMEOUT_MS = 15000;
/** Batch several "left a chat" calls into one quick reconnect. */
const LEAVE_RECONNECT_DELAY_MS = 400;

let connectHandler: (() => void) | null = null;
let appStateSubscribed = false;

/** Flap guard: connections that die within this long count as "short-lived". */
const SHORT_LIVED_MS = 5000;
const BASE_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 15000;
let connectedAtMs = 0;
let shortLivedDrops = 0;

/** Connected AND has stayed up for a few seconds (a flapping connection is not "stable"). */
const STABLE_AFTER_MS = 6000;
export function isChatSocketStable(): boolean {
  return Boolean(socket?.connected) && Date.now() - connectedAtMs > STABLE_AFTER_MS;
}

function subscribeAppStateOnce(): void {
  if (appStateSubscribed) return;
  appStateSubscribed = true;
  AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'background') {
      // The server sends a chat push only when the person has no live connection in that chat.
      // A backgrounded app kept its connection (and its chat rooms) until the OS killed it, so
      // nobody got notified meanwhile. Close it now; messages arrive as push notifications.
      if (leaveReconnectTimer) {
        clearTimeout(leaveReconnectTimer);
        leaveReconnectTimer = null;
      }
      socket?.disconnect();
      return;
    }
    if (state === 'active' && socket && !socket.connected && joinedUserId) {
      // Fresh connection on return; re-joins the user and any open chat (see emitJoin).
      socket.connect();
    }
  });
}

function normalizeSocketUrl(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return undefined;
  }

  if (/^https?:\/\/[^/]+/.test(trimmed)) {
    return trimmed.replace(/\/$/, '');
  }

  if (/^https?:[^/]/.test(trimmed)) {
    return trimmed.replace(/^(https?):/, '$1://').replace(/\/$/, '');
  }

  return undefined;
}

function getSocketUrl(): string | undefined {
  return normalizeSocketUrl(env.socketUrl || env.apiUrl);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function getChatSocket(): Socket | null {
  return socket;
}

export function connectChatSocket(userId: string): Socket | null {
  const socketUrl = getSocketUrl();
  if (!socketUrl || !userId) {
    return null;
  }

  if (!socket) {
    socket = io(socketUrl, {
      autoConnect: false,
      // Match web: polling first, then upgrade. WebSocket-only often fails behind nginx on RN.
      transports: ['polling', 'websocket'],
      connectTimeout: 10000,
      reconnection: true,
      // Keep trying forever: with a fixed cap the chat went permanently offline after a short
      // network drop until the app was backgrounded.
      reconnectionAttempts: Infinity,
      reconnectionDelay: BASE_RECONNECT_DELAY_MS,
      reconnectionDelayMax: MAX_RECONNECT_DELAY_MS,
      // Sent on every (re)connect; the server uses it to decide who this socket is.
      auth: (cb: (data: { token: string }) => void) => cb({ token: getSessionAccessTokenSync() ?? '' }),
    });
    socket.on('connect', () => {
      connectedAtMs = Date.now();
    });
    socket.on('disconnect', (reason: string) => {
      // A connection that keeps dying within seconds used to be retried every ~0.5s, and each
      // retry re-fetched messages, which can overload the server. Wait longer each time.
      if (reason !== 'io client disconnect') {
        const livedMs = connectedAtMs ? Date.now() - connectedAtMs : 0;
        shortLivedDrops = livedMs < SHORT_LIVED_MS ? shortLivedDrops + 1 : 0;
        socket?.io?.reconnectionDelay(
          Math.min(BASE_RECONNECT_DELAY_MS * 2 ** shortLivedDrops, MAX_RECONNECT_DELAY_MS),
        );
      }
    });
  }

  const activeSocket = socket;

  const emitJoin = () => {
    activeSocket.emit('join', { userId });
    // Re-join open chats so live edits/reactions/deletions keep arriving after a reconnect.
    joinedChatIds.forEach((chatId) => activeSocket.emit('join_chat', { chatId }));
  };

  subscribeAppStateOnce();

  // Replace only our own handler; other listeners (e.g. an open thread re-syncing) stay.
  if (connectHandler) activeSocket.off('connect', connectHandler);
  connectHandler = emitJoin;
  activeSocket.on('connect', emitJoin);

  joinedUserId = userId;

  if (!activeSocket.connected) {
    activeSocket.connect();
  } else {
    emitJoin();
  }

  return activeSocket;
}

export async function ensureChatSocketConnected(
  maxAttempts = 12,
  delayMs = 250,
): Promise<Socket | null> {
  const activeSocket = socket;
  if (!activeSocket) {
    return null;
  }

  if (!activeSocket.connected) {
    activeSocket.connect();
  }

  let attempts = 0;
  while (attempts < maxAttempts) {
    if (activeSocket.connected) {
      return activeSocket;
    }

    await sleep(delayMs);
    attempts += 1;
  }

  return activeSocket.connected ? activeSocket : null;
}

export function disconnectChatSocket(): void {
  if (socket) {
    socket.removeAllListeners();
    if (socket.connected) {
      socket.disconnect();
    }
    socket = null;
  }

  joinedUserId = null;
  joinedChatIds.clear();
  connectHandler = null;
  if (leaveReconnectTimer) {
    clearTimeout(leaveReconnectTimer);
    leaveReconnectTimer = null;
  }
}

export function joinChatRoom(chatId: string): void {
  if (!chatId) {
    return;
  }

  joinedChatIds.add(chatId);
  socket?.emit('join_chat', { chatId });
}

let leaveReconnectTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Stop listening to a conversation (its screen closed). While a connection is in a chat's room
 * the server treats you as "looking at it" and skips push notifications for that chat. The
 * server has no "leave" command, and only drops rooms when a connection closes, so reconnect:
 * the new connection re-joins only the chats still open.
 */
export function leaveChatRoom(chatId: string): void {
  if (!chatId || !joinedChatIds.has(chatId)) {
    return;
  }

  joinedChatIds.delete(chatId);
  if (leaveReconnectTimer) clearTimeout(leaveReconnectTimer);
  leaveReconnectTimer = setTimeout(() => {
    leaveReconnectTimer = null;
    const activeSocket = socket;
    // Only while the app is open: in the background the connection is closed anyway.
    if (!activeSocket?.connected || AppState.currentState !== 'active') return;
    activeSocket.disconnect();
    activeSocket.connect();
  }, LEAVE_RECONNECT_DELAY_MS);
}

export async function sendChatMessage(payload: {
  chatId: string;
  senderId: string;
  text: string;
  participants: string[];
  attachments?: ChatMessage['attachments'];
}): Promise<SendMessageAck> {
  const activeSocket = await ensureChatSocketConnected();
  if (!activeSocket?.connected) {
    return { status: 'error', error: 'Chat connection unavailable' };
  }

  return new Promise((resolve) => {
    // Without a timeout a message sent over a silently dead connection waited forever
    // ("Sending…" stuck): socket.io drops pending replies when the connection finally drops.
    const timeout = setTimeout(() => {
      resolve({ status: 'error', error: 'Message not confirmed', timedOut: true });
    }, SEND_ACK_TIMEOUT_MS);

    activeSocket.emit('send_message', payload, (response: SendMessageAck) => {
      clearTimeout(timeout);
      resolve(response ?? { status: 'error', error: 'No response from server' });
    });
  });
}

export function markChatMessageRead(payload: {
  messageId: string;
  userId: string;
  chatId: string;
}): void {
  socket?.emit('message_read', payload);
}

export function getJoinedChatUserId(): string | null {
  return joinedUserId;
}


/** Asks the server for the user's total unread chat messages across all chats. */
export async function requestChatUnreadTotal(userId: string): Promise<number | null> {
  const activeSocket = await ensureChatSocketConnected();
  if (!activeSocket?.connected || !userId) {
    return null;
  }

  return new Promise((resolve) => {
    const timeout = setTimeout(() => resolve(null), 8000);
    activeSocket.emit('get_unread_total', { userId }, (response?: { total?: number }) => {
      clearTimeout(timeout);
      resolve(typeof response?.total === 'number' ? response.total : null);
    });
  });
}

export async function editChatMessage(
  messageId: string,
  text: string,
): Promise<{ status: 'ok' | 'error'; message?: ChatMessage; error?: string }> {
  const activeSocket = await ensureChatSocketConnected();
  if (!activeSocket?.connected) {
    return { status: 'error', error: 'Chat connection unavailable' };
  }

  return new Promise((resolve) => {
    const timeout = setTimeout(
      () => resolve({ status: 'error', error: 'No response from server' }),
      10000,
    );
    activeSocket.emit(
      'edit_message',
      { messageId, text },
      (response?: { status: 'ok' | 'error'; message?: ChatMessage; error?: string }) => {
        clearTimeout(timeout);
        resolve(response ?? { status: 'error', error: 'No response from server' });
      },
    );
  });
}

type ChatAck = { status: 'ok' | 'error'; error?: string };

async function emitWithAck(event: string, payload: Record<string, unknown>): Promise<ChatAck> {
  const activeSocket = await ensureChatSocketConnected();
  if (!activeSocket?.connected) {
    return { status: 'error', error: 'Chat connection unavailable' };
  }

  return new Promise((resolve) => {
    const timeout = setTimeout(
      () => resolve({ status: 'error', error: 'No response from server' }),
      10000,
    );
    activeSocket.emit(event, payload, (response?: ChatAck) => {
      clearTimeout(timeout);
      resolve(response ?? { status: 'error', error: 'No response from server' });
    });
  });
}

/** Deletes one of your own messages; the server broadcasts `message_deleted` to the chat. */
export function deleteChatMessage(messageId: string): Promise<ChatAck> {
  return emitWithAck('delete_message', { messageId });
}

/** Toggles your reaction; the server broadcasts `reaction_added` with the updated message. */
export function toggleChatReaction(messageId: string, type: string): Promise<ChatAck> {
  return emitWithAck('add_reaction', { messageId, type });
}
