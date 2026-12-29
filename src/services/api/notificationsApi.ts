import type { BellNotification } from '../../features/notifications/types';
import { apiDelete, apiGet, apiPut } from './request';

function sortNotificationsNewestFirst(notifications: BellNotification[]): BellNotification[] {
  return [...notifications].sort((left, right) => {
    const leftTime = left.createdAt ? new Date(left.createdAt).getTime() : 0;
    const rightTime = right.createdAt ? new Date(right.createdAt).getTime() : 0;
    return rightTime - leftTime;
  });
}

/** GET /notifications?userId= */
export async function getNotificationsByUserId(userId: string): Promise<BellNotification[]> {
  const notifications = await apiGet<BellNotification[]>(
    '/notifications',
    { params: { userId } },
    'Failed to load notifications',
  );

  return sortNotificationsNewestFirst(notifications);
}

/** PUT /notifications/:id — mark as read */
export async function markNotificationRead(
  notificationId: string,
  opened = false,
): Promise<{ success?: boolean }> {
  return apiPut<{ success?: boolean }>(
    `/notifications/${notificationId}`,
    opened ? { opened } : {},
    undefined,
    'Failed to update notification',
  );
}

/** PUT /notifications/read-all?userId= — `before`: the newest one on the screen, so one that arrived since stays unread. */
export async function markAllNotificationsRead(userId: string, before?: string): Promise<{ success?: boolean }> {
  return apiPut<{ success?: boolean }>(
    '/notifications/read-all',
    { before },
    { params: { userId } },
    'Failed to update notifications',
  );
}

/** DELETE /notifications/:id */
export async function deleteNotificationById(notificationId: string): Promise<{ success?: boolean }> {
  return apiDelete<{ success?: boolean }>(
    `/notifications/${notificationId}`,
    undefined,
    'Failed to delete notification',
  );
}
