import type { ChatLastMessage, ChatParticipant, ChatSummary } from '../types/chat';

export function getParticipantId(participant: ChatParticipant | string | undefined): string {
  if (!participant) {
    return '';
  }

  if (typeof participant === 'string') {
    return participant;
  }

  return participant._id?.trim() ?? '';
}

export function getOtherParticipant(
  participants: Array<ChatParticipant | string> | undefined,
  myId: string,
): ChatParticipant | string | undefined {
  if (!participants?.length) {
    return undefined;
  }

  return participants.find((participant) => getParticipantId(participant) !== myId) ?? participants[0];
}

export function getParticipantDisplayName(
  participant: ChatParticipant | string | undefined,
  viewerRole?: string,
): string {
  if (!participant || typeof participant === 'string') {
    return 'Chat';
  }

  if (viewerRole === 'seller' || participant.userRole === 'seller') {
    return participant.storeTitle?.trim() || participant.firstName?.trim() || participant.email?.trim() || 'Seller';
  }

  return participant.firstName?.trim() || participant.email?.trim() || participant.storeTitle?.trim() || 'Customer';
}

export function getChatTitle(chat: ChatSummary, myId: string, myRole?: string): string {
  const receiver = getOtherParticipant(chat.participants, myId);
  return getParticipantDisplayName(receiver, myRole);
}

export function getLastMessagePreview(lastMessage?: ChatLastMessage | null): string {
  if (!lastMessage) {
    return 'Start the conversation…';
  }

  if (lastMessage.isDeleted) {
    return 'Message deleted';
  }

  if (lastMessage.text?.trim()) {
    return lastMessage.text.trim();
  }

  if (lastMessage.attachments?.length) {
    const type = lastMessage.attachments[0]?.fileType ?? '';
    if (type.startsWith('image/')) return '📷 Photo';
    if (type.startsWith('video/')) return '🎬 Video';
    return `📄 ${lastMessage.attachments[0]?.fileName || 'File'}`;
  }

  return 'Start the conversation…';
}

export function buildTempChatId(userId: string, receiverId: string): string {
  return `temp-${userId}-${receiverId}`;
}

export function isTempChatId(chatId?: string): boolean {
  return Boolean(chatId?.startsWith('temp-'));
}

export function normalizeParticipantIds(
  participants: Array<ChatParticipant | string> | undefined,
): string[] {
  if (!participants?.length) {
    return [];
  }

  return participants
    .map((participant) => getParticipantId(participant))
    .filter(Boolean);
}

export function findExistingChatWithReceiver(
  chats: ChatSummary[],
  userId: string,
  receiverId: string,
): ChatSummary | undefined {
  const receiver = receiverId.trim();
  const me = userId.trim();

  return chats.find((chat) => {
    const ids = normalizeParticipantIds(chat.participants);
    // Exactly these two people: a chat that also includes someone else is a different one.
    return ids.includes(me) && ids.includes(receiver) && new Set(ids).size === 2;
  });
}

/** One row per other person (covers legacy duplicate Chat documents). */
export function dedupeChatsByCounterparty(
  chats: ChatSummary[],
  viewerUserId: string,
): ChatSummary[] {
  const me = viewerUserId.trim();
  const map = new Map<string, ChatSummary>();

  for (const chat of chats) {
    const ids = normalizeParticipantIds(chat.participants);
    const other = ids.find((id) => id !== me);
    if (!other) continue;

    const existing = map.get(other);
    if (!existing) {
      map.set(other, { ...chat, mergedChatIds: [chat._id] });
      continue;
    }

    const existingTs = new Date(existing.updatedAt ?? existing.lastMessage?.createdAt ?? 0).getTime();
    const chatTs = new Date(chat.updatedAt ?? chat.lastMessage?.createdAt ?? 0).getTime();
    const chosen = chatTs >= existingTs ? { ...chat } : { ...existing };
    chosen.unreadCount = (existing.unreadCount ?? 0) + (chat.unreadCount ?? 0);
    // Remember every copy so opening the row reads, loads and marks all of them.
    chosen.mergedChatIds = Array.from(new Set([...(existing.mergedChatIds ?? [existing._id]), chat._id]));
    map.set(other, chosen);
  }

  return Array.from(map.values()).sort((a, b) => {
    const aTime = new Date(a.updatedAt ?? a.lastMessage?.createdAt ?? 0).getTime();
    const bTime = new Date(b.updatedAt ?? b.lastMessage?.createdAt ?? 0).getTime();
    return bTime - aTime;
  });
}

export function buildTempChat(userId: string, receiverId: string): ChatSummary {
  return {
    _id: buildTempChatId(userId, receiverId),
    participants: [userId, receiverId],
    lastMessage: { text: 'Start the conversation…', createdAt: new Date().toISOString() },
    unreadCount: 0,
    isTemp: true,
    receiverId,
  };
}
