import { apiBaseUrl } from '../config';
import { ApiError } from './identity';

export const BOOKING_STEPS = [
  'Booking requested',
  'Builder accepted',
  'Token payment',
  'Agreement for sale',
  'Booking confirmed',
];

export type StoredBooking = {
  id: string;
  property_id: string;
  property_title: string;
  project_name: string;
  group_id: string;
  group_name: string;
  group_status: string;
  builder_name: string;
  buyer_name: string;
  unit: string;
  price: number;
  status: string;
  step: number;
  created_on: string;
  payment: {
    id: string;
    amount: number;
    kind: string;
    status: string;
    created_on: string;
  } | null;
};

export type BuyerBookings = {
  bookings: StoredBooking[];
  accepted: string[];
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
    throw new ApiError('unavailable', 'The booking service is not running.');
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

const sendJson = async <T>(path: string, body: unknown, method = 'POST'): Promise<T> => {
  if (!apiBaseUrl) throw new ApiError('not_configured', 'The API address is not configured.');
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method,
      credentials: 'include',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError('unavailable', 'The booking service is not running.');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    const error = payload && payload.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Something went wrong.',
      payload && payload.request_id,
    );
  }
  return payload as T;
};

export const asAppBooking = (row: StoredBooking, buyerId: string) => ({
  id: row.id,
  buyerId,
  propertyId: row.property_id,
  groupId: row.group_id,
  unit: row.unit,
  price: row.price,
  status: row.status,
  date: row.created_on,
  steps: BOOKING_STEPS,
  step: row.step,
  payment: row.payment,
  propertyTitle: row.property_title,
  projectName: row.project_name,
  groupName: row.group_name,
  builderName: row.builder_name,
});

export const getBookings = () => readJson<BuyerBookings>('/bookings');

export const acceptGroupOffer = (id: string) =>
  sendJson<{ accepted: boolean; id: string }>(`/groups/${encodeURIComponent(id)}/acceptance`, {});

export const requestStoredBooking = (id: string, unit: string, idempotencyKey: string) =>
  sendJson<{ booking: StoredBooking; group_status: string }>(
    `/groups/${encodeURIComponent(id)}/booking`,
    { unit, idempotency_key: idempotencyKey },
  );

export const payBookingToken = (id: string) =>
  sendJson<{ booking: StoredBooking }>(`/bookings/${encodeURIComponent(id)}`, { action: 'pay' }, 'PATCH');
