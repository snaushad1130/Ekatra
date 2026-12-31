import { apiBaseUrl } from '../config';
import { ApiError } from './identity';

export type AccountVisit = {
  id: string;
  propertyId: string;
  propertyTitle: string;
  projectName: string;
  locality: string;
  city: string;
  builderName: string;
  date: string;
  slot: string;
  status: string;
  note: string;
};

type VisitRow = {
  id: string;
  property_id: string;
  property_title?: string;
  project_name?: string;
  locality?: string;
  city?: string;
  builder_name?: string;
  date: string;
  slot: string;
  status: string;
  note?: string;
};

const mapVisit = (row: VisitRow): AccountVisit => ({
  id: String(row.id),
  propertyId: row.property_id,
  propertyTitle: row.property_title || '',
  projectName: row.project_name || '',
  locality: row.locality || '',
  city: row.city || '',
  builderName: row.builder_name || '',
  date: row.date,
  slot: row.slot,
  status: row.status,
  note: row.note || '',
});

async function visitRequest(path: string, options: RequestInit = {}, allowAnonymous = false) {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
  } catch {
    throw new ApiError('unavailable', 'The account service is not running.');
  }
  if (allowAnonymous && response.status === 401) return null;
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || !Array.isArray(body.visits)) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Something went wrong.',
      body && body.request_id,
    );
  }
  return (body.visits as VisitRow[]).map(mapVisit);
}

export const getVisits = () => visitRequest('/account/visits', { method: 'GET' }, true);

export const createVisit = async (
  propertyId: string,
  date: string,
  slot: string,
  idempotencyKey: string,
) => {
  const visits = await visitRequest('/account/visits', {
    method: 'POST',
    body: JSON.stringify({
      property_id: propertyId,
      date,
      slot,
      idempotency_key: idempotencyKey,
    }),
  });
  if (!visits) throw new ApiError('unauthenticated', 'Sign in to continue.');
  return visits;
};

export const rescheduleVisit = async (id: string, date: string, slot: string) => {
  const visits = await visitRequest(`/account/visits/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ date, slot }),
  });
  if (!visits) throw new ApiError('unauthenticated', 'Sign in to continue.');
  return visits;
};

export const cancelVisit = async (id: string) => {
  const visits = await visitRequest(`/account/visits/${id}/cancel`, { method: 'POST' });
  if (!visits) throw new ApiError('unauthenticated', 'Sign in to continue.');
  return visits;
};
