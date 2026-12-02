import axios from 'axios';

import { apiDelete, apiGet } from '../../../services/api/request';
import { apiClient } from '../../../services/api/client';
import { getErrorMessage } from '../../../services/api/errors';
import type { ChatAttachment, LocalChatFile } from '../types/chat';
import type { ChatMessage, ChatSummary, SendMessageAck } from '../types/chat';

interface UserChatsResponse {
  chats: ChatSummary[];
}

interface ChatMessagesResponse {
  chatId: string;
  /** Oldest → newest. Page 0 (skip 0) is the newest messages. */
  messages: ChatMessage[];
  /** True when older messages exist beyond this page (newer backends only). */
  hasMore?: boolean;
}

export async function fetchUserChats(userId: string): Promise<ChatSummary[]> {
  const response = await apiGet<UserChatsResponse>(
    `/api/chats/${encodeURIComponent(userId)}`,
    undefined,
    'Could not load messages',
  );

  return Array.isArray(response.chats) ? response.chats : [];
}

export async function fetchChatMessages(
  chatId: string,
  options?: { skip?: number; limit?: number },
): Promise<ChatMessagesResponse> {
  const skip = options?.skip ?? 0;
  const limit = options?.limit ?? 50;

  return apiGet<ChatMessagesResponse>(
    `/api/chats/${encodeURIComponent(chatId)}/messages?skip=${skip}&limit=${limit}`,
    undefined,
    'Could not load conversation',
  );
}

/**
 * Send a message over plain HTTP (POST /api/chats/:chatId/messages). Unlike the live connection it
 * always gives a clear answer, so sending works even while the connection is flapping.
 *
 * Returns `null` only when the live connection should be tried instead (route missing, or the
 * sign-in token was rejected). An unclear failure (timeout, 5xx) is reported as `timedOut` so the
 * caller checks whether the message was saved rather than sending it a second time.
 */
export async function postChatMessage(payload: {
  chatId: string;
  text: string;
  participants: string[];
  attachments?: ChatAttachment[];
}): Promise<SendMessageAck | null> {
  try {
    const response = await apiClient.post<{ message?: ChatMessage; chatId?: string }>(
      `/api/chats/${encodeURIComponent(payload.chatId)}/messages`,
      {
        text: payload.text,
        participants: payload.participants,
        attachments: payload.attachments,
      },
      { timeout: 20000 },
    );
    const data = response.data;
    if (!data?.message) {
      return null;
    }
    return {
      status: 'ok',
      message: data.message,
      chatId: String(data.chatId ?? data.message.chatId ?? payload.chatId),
    };
  } catch (error) {
    if (!axios.isAxiosError(error)) {
      return null;
    }
    const status = error.response?.status;
    if (status === 404 || status === 405 || status === 401) {
      return null;
    }
    if (status && status >= 400 && status < 500 && status !== 408 && status !== 429) {
      return { status: 'error', error: getErrorMessage(error, 'Message failed to send') };
    }
    return { status: 'error', error: 'No confirmation from the server', timedOut: true };
  }
}

export async function deleteChat(chatId: string): Promise<void> {
  await apiDelete(`/api/chats/${encodeURIComponent(chatId)}`, undefined, 'Could not delete chat');
}

/** Uploads one file for a chat message (same endpoint as the website). Requires sign-in. */
export async function uploadChatAttachment(file: LocalChatFile): Promise<ChatAttachment> {
  const formData = new FormData();
  formData.append('file', {
    uri: file.uri,
    name: file.name,
    type: file.mimeType,
  } as unknown as Blob);

  try {
    const response = await apiClient.post<ChatAttachment>('/api/chats/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    if (!response.data?.url) {
      throw new Error('Upload failed');
    }
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Could not upload the file'));
  }
}
