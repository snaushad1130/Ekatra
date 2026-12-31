import { apiBaseUrl } from '../config';
import { ApiError } from './identity';

export type InboxNotification = {
  id: string;
  title: string;
  body: string;
  created_at: string;
  icon: string;
  page: string;
  page_id?: string;
  read: boolean;
};

async function readJson<T>(path: string): Promise<T> {
  if (!apiBaseUrl) throw new ApiError('not_configured', 'The API address is not configured.');
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new ApiError('unavailable', 'The account service is not running.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Something went wrong.',
      body && body.request_id,
    );
  }
  return body as T;
}

async function sendJson<T>(path: string, payload: unknown): Promise<T> {
  if (!apiBaseUrl) throw new ApiError('not_configured', 'The API address is not configured.');
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiError('unavailable', 'The account service is not running.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Something went wrong.',
      body && body.request_id,
    );
  }
  return body as T;
}

export const getNotifications = () =>
  readJson<{ notifications: InboxNotification[] }>('/notifications');

export const getNotificationTemplates = () =>
  readJson<{ templates: { id: string; title: string; body: string }[] }>('/notifications/templates');

export const markNotifications = (keys: string[]) =>
  sendJson<{ notifications: InboxNotification[] }>('/notifications/read', { keys });
