import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { env } from '../../../../app/config/env';
import { resolveRequestAccessToken } from '../../../../services/api/sessionAccessToken';

/** Download the confirmed bookings of one event (all when `eventKey` is empty) and share the file. */
export async function shareSellerBookingsCsv(
  sellerId: string,
  eventKey: string,
  fileName: string,
): Promise<void> {
  if (!FileSystem.cacheDirectory || !(await Sharing.isAvailableAsync())) {
    throw new Error('Files cannot be shared on this device.');
  }
  const base = env.apiUrl.replace(/\/$/, '');
  const query = eventKey ? `?event=${encodeURIComponent(eventKey)}` : '';
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 80);
  const token = await resolveRequestAccessToken();

  const file = await FileSystem.downloadAsync(
    `${base}/services/bookings/seller/${encodeURIComponent(sellerId)}/csv${query}`,
    `${FileSystem.cacheDirectory}${safeName}.csv`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (file.status !== 200) {
    await FileSystem.deleteAsync(file.uri, { idempotent: true });
    throw new Error('Could not download the CSV. Please try again.');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
  });
}
