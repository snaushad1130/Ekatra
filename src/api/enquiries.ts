import { apiBaseUrl } from '../config';
import { ApiError } from './identity';

async function sendEnquiry(body: Record<string, unknown>): Promise<{ id: string }> {
  if (!apiBaseUrl) throw new ApiError('not_configured', 'The API address is not configured.');
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/enquiries`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError('unavailable', 'The account service is not running.');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = payload && payload.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Something went wrong.',
      payload && payload.request_id,
    );
  }
  return payload as { id: string };
}

export const createEnquiry = (propertyId: string, message: string, idempotencyKey: string) =>
  sendEnquiry({
    property_id: propertyId,
    message,
    idempotency_key: idempotencyKey,
  });
