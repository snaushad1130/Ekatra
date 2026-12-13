import { apiBaseUrl } from '../config';
import { ApiError } from './identity';

export const sendContact = async (form: {
  name: string;
  email: string;
  topic: string;
  msg: string;
}): Promise<void> => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/contact`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name.trim(),
        email: form.email.trim(),
        topic: form.topic,
        message: form.msg.trim(),
      }),
    });
  } catch {
    throw new ApiError('unavailable', 'The contact service is not running.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Could not send your message.',
      body && body.request_id,
    );
  }
};
