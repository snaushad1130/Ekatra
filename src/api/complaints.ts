import { apiBaseUrl } from '../config';
import { ApiError } from './identity';

export type StoredComplaint = {
  id: string;
  by: string;
  against: string;
  subject: string;
  details: string;
  priority: string;
  status: string;
  date: string;
};

export type ComplaintList = {
  complaints: StoredComplaint[];
};

const readJson = async <T>(path: string): Promise<T> => {
  if (!apiBaseUrl) throw new ApiError('not_configured', 'The API address is not configured.');
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new ApiError('unavailable', 'The complaint service is not running.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Something went wrong.',
      body && body.request_id,
    );
  }
  return body as T;
};

export const getMyComplaints = () => readJson<ComplaintList>('/complaints');

export const raiseComplaint = async (form: {
  name: string;
  against: string;
  subject: string;
  priority: string;
  details: string;
}): Promise<StoredComplaint> => {
  if (!apiBaseUrl) throw new ApiError('not_configured', 'The API address is not configured.');
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/complaints`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name.trim(),
        against: form.against.trim(),
        subject: form.subject.trim(),
        priority: form.priority,
        details: form.details.trim(),
      }),
    });
  } catch {
    throw new ApiError('unavailable', 'The complaint service is not running.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || !body.complaint) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Could not store the complaint.',
      body && body.request_id,
    );
  }
  return body.complaint as StoredComplaint;
};
