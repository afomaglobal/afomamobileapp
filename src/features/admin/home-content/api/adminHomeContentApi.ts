import { apiClient } from '../../../../services/api/client';
import { ApiError, toApiError } from '../../../../services/api/errors';
import { apiGet, apiPost, apiPut } from '../../../../services/api/request';
import type { HomeImageKind } from '../utils/homeMediaSpecs';

/** A Settings row: { type, content: JSON string }. */
export interface HomeSettingRecord {
  _id?: string;
  type?: string;
  content?: string;
}

function parseContent(raw: unknown): unknown {
  if (raw == null) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return null;
  }
}

/**
 * GET /settings/type/{type}: the saved row and its parsed content. Nothing saved yet (404) gives
 * nulls; the first save then creates the row. With several rows the newest wins, as on the website.
 */
export async function loadHomeSetting(
  type: string,
): Promise<{ record: HomeSettingRecord | null; content: unknown }> {
  try {
    const data = await apiGet<{ settings?: HomeSettingRecord[] }>(
      `/settings/type/${encodeURIComponent(type)}`,
      undefined,
      'Could not load this setting',
    );
    const rows = Array.isArray(data?.settings) ? data.settings : [];
    const record = rows.reduce<HomeSettingRecord | null>(
      (best, row) => (!best || String(row._id) > String(best._id) ? row : best),
      null,
    );
    return { record, content: record ? parseContent(record.content) : null };
  } catch (err) {
    if (err instanceof ApiError && err.statusCode === 404) {
      return { record: null, content: null };
    }
    throw err;
  }
}

/** PUT /settings/{id}, or POST /settings when nothing is saved yet. Returns the saved row. */
export async function saveHomeSetting(
  type: string,
  record: HomeSettingRecord | null,
  content: unknown,
  createdBy: string,
): Promise<HomeSettingRecord | null> {
  const body = { type, content: JSON.stringify(content), createdBy };
  if (record?._id) {
    const saved = await apiPut<HomeSettingRecord>(
      `/settings/${encodeURIComponent(record._id)}`,
      body,
      undefined,
      'Could not save. Please try again.',
    );
    return saved?._id ? saved : { ...record, content: body.content };
  }
  const created = await apiPost<{ setting?: HomeSettingRecord; settings?: HomeSettingRecord } & HomeSettingRecord>(
    '/settings',
    body,
    undefined,
    'Could not save. Please try again.',
  );
  return created?.setting ?? created?.settings ?? (created?._id ? created : null);
}

/**
 * POST /settings/upload-home-image?kind=… (admin): the server crops the image to the slot's exact
 * size, saves it as WebP and returns its URL.
 */
export async function uploadHomeImage(
  kind: HomeImageKind,
  localUri: string,
  fileName: string,
  mimeType: string,
): Promise<string> {
  const form = new FormData();
  form.append('image', { uri: localUri, name: fileName, type: mimeType } as unknown as Blob);
  try {
    const response = await apiClient.post<{ imageUrl?: string }>(
      `/settings/upload-home-image?kind=${encodeURIComponent(kind)}`,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    if (!response.data?.imageUrl) {
      throw new Error('Upload failed. Please try again.');
    }
    return response.data.imageUrl;
  } catch (error) {
    throw toApiError(error, 'Upload failed. Please try again.');
  }
}
