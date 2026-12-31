import { apiBaseUrl } from '../config';
import { ApiError } from './identity';

export type BuilderTier = {
  n: number;
  price: number;
  benefit?: string;
  approved?: boolean;
};

export type BuilderGroup = {
  id: string;
  name: string;
  status: string;
  interested: number;
  verified: number;
  tiers: BuilderTier[];
  project: string;
};

export type BuilderDashboard = {
  projects: number;
  properties: number;
  published: number;
  pending: number;
  interested: number;
  verified: number;
  live_groups: number;
  milestones: number;
  visits: number;
  enquiries: number;
  verification: string;
  groups: BuilderGroup[];
  project_bars: { name: string; interested: number }[];
};

export type BuilderAnalytics = {
  interested: number;
  verified: number;
  active: number;
  weeks: { label: string; visits: number }[];
  campaigns: { id: string; name: string; interested: number; verified: number }[];
};

async function readJson<T>(path: string): Promise<T> {
  if (!apiBaseUrl) throw new ApiError('not_configured', 'The API address is not configured.');
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, { credentials: 'include', headers: { Accept: 'application/json' } });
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

export const getBuilderDashboard = () => readJson<BuilderDashboard>('/builder/dashboard');

export const getBuilderAnalytics = (span: string) =>
  readJson<BuilderAnalytics>(`/builder/analytics?range=${encodeURIComponent(span)}`);

export type BuilderProject = {
  id: string;
  name: string;
  category: string;
  kind: string;
  city: string;
  locality: string;
  construction: string;
  possession: string;
  status: string;
  rera: string;
  description: string;
  address: string;
  total_units: number;
  available_units: number;
  art_seed: number;
  cover_media_id?: string;
  amenities: string[];
  listings: number;
  groups: number;
};

async function sendJson<T>(path: string, body: unknown, method = 'POST'): Promise<T> {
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
  return payload as T;
}

export const getBuilderProjects = () =>
  readJson<{ projects: BuilderProject[]; verification: string }>('/builder/projects');

export const createBuilderProject = (body: Record<string, unknown>) =>
  sendJson<{ projects: BuilderProject[]; id: string }>('/builder/projects', body);

export type BuilderListing = {
  id: string;
  title: string;
  category: string;
  config: string;
  price: number;
  area: number;
  inventory: number;
  listing_status: string;
  art_seed: number;
  cover_media_id?: string;
  project_id: string;
  project_name: string;
  kind: string;
};

export const getBuilderProperties = () =>
  readJson<{ properties: BuilderListing[] }>('/builder/properties');

export const createBuilderProperty = (body: Record<string, unknown>) =>
  sendJson<{ properties: BuilderListing[]; id: string }>('/builder/properties', body);

export type BuilderPricing = {
  parking: number;
  club: number;
  reg: number;
  maint: number;
  other: number;
  floor_rise: number;
  units: { u: string; adj: number }[];
};

export const saveBuilderPricing = (id: string, body: Record<string, unknown>) =>
  sendJson<{ id: string; price: number; pricing: BuilderPricing }>(
    `/builder/properties/${encodeURIComponent(id)}`,
    body,
    'PATCH',
  );

export type BuilderOffer = {
  id: string;
  name: string;
  status: string;
  regular_price: number;
  max_saving: number;
  interested: number;
  verified: number;
  closing: string;
  start: string;
  expiry: string;
  max_buyers: number;
  eligible: string;
  conditions: string;
  description: string;
  tiers: { n: number; price: number; benefit?: string; approved?: boolean }[];
  type: string;
  updates: { text: string; at: string }[];
  property_id: string;
  property_title: string;
  config: string;
  listing_status: string;
  project_name: string;
  price: number;
};

export const getBuilderOffers = () => readJson<{ offers: BuilderOffer[] }>('/builder/offers');

export type BuilderMedia = {
  id: string;
  kind: string;
  file_name: string;
  status: string;
  created_at: string;
};

export const builderMediaSrc = (id: string) => `${apiBaseUrl}/builder/media/${encodeURIComponent(id)}`;

export const getBuilderMedia = (projectId: string, offset = 0) =>
  readJson<{ total: number; media: BuilderMedia[] }>(
    `/builder/projects/${encodeURIComponent(projectId)}/media?offset=${offset}`,
  );

export const uploadBuilderMedia = (projectId: string, kind: string, file: File) => {
  const body = new FormData();
  body.append('kind', kind);
  body.append('file', file);
  return sendFile<{ total: number; media: BuilderMedia[] }>(
    `/builder/projects/${encodeURIComponent(projectId)}/media`,
    body,
  );
};

export const removeBuilderMedia = (id: string) =>
  sendJson<{ total: number; media: BuilderMedia[] }>(`/builder/media/${encodeURIComponent(id)}`, {}, 'PATCH');

export type BuilderBooking = {
  id: string;
  group_id: string;
  buyer_name: string;
  unit: string;
  price: number;
  status: string;
  step: number;
};

export const getBuilderBookings = () => readJson<{ bookings: BuilderBooking[] }>('/builder/bookings');

export const updateBuilderBooking = (id: string, action: 'accept' | 'confirm') =>
  sendJson<{ booking: BuilderBooking }>(
    `/builder/bookings/${encodeURIComponent(id)}`,
    { action },
    'PATCH',
  );

export const createBuilderOffer = (body: Record<string, unknown>) =>
  sendJson<{ offers: BuilderOffer[]; id: string }>('/builder/offers', body);

export const updateBuilderOffer = (id: string, body: Record<string, unknown>) =>
  sendJson<{ offers: BuilderOffer[]; id: string }>(
    `/builder/offers/${encodeURIComponent(id)}`,
    body,
    'PATCH',
  );

export const setBuilderGroupStatus = (id: string, status: string) =>
  sendJson<{ offers: BuilderOffer[]; id: string }>(
    `/builder/offers/${encodeURIComponent(id)}/status`,
    { status },
    'PATCH',
  );

export const setBuilderGroupTier = (id: string, index: number, approved: boolean) =>
  sendJson<{ offers: BuilderOffer[]; id: string }>(
    `/builder/offers/${encodeURIComponent(id)}/tier`,
    { index, approved },
    'PATCH',
  );

export const postBuilderGroupUpdate = (id: string, text: string) =>
  sendJson<{ offers: BuilderOffer[]; id: string }>(
    `/builder/offers/${encodeURIComponent(id)}/updates`,
    { text },
  );

export type BuilderEnquiry = {
  id: string;
  buyer_name: string;
  phone: string;
  verified: boolean;
  property_id: string;
  property_title: string;
  message: string;
  status: string;
  follow: string;
  date: string;
};

export const getBuilderEnquiries = () =>
  readJson<{ enquiries: BuilderEnquiry[] }>('/builder/enquiries');

export const updateBuilderEnquiry = (id: string, body: Record<string, unknown>) =>
  sendJson<{ enquiries: BuilderEnquiry[]; id: string }>(
    `/builder/enquiries/${encodeURIComponent(id)}`,
    body,
    'PATCH',
  );

export type BuilderVisit = {
  id: string;
  date: string;
  slot: string;
  status: string;
  note: string;
  buyer_name: string;
  property_title: string;
  project_name: string;
};

export const getBuilderVisits = () => readJson<{ visits: BuilderVisit[] }>('/builder/visits');

export const updateBuilderVisit = (id: string, status: string) =>
  sendJson<{ visits: BuilderVisit[]; id: string }>(
    `/builder/visits/${encodeURIComponent(id)}`,
    { status },
    'PATCH',
  );

export type BuilderDocument = {
  kind: string;
  name: string;
  status: string;
};

export type BuilderProfile = {
  name: string;
  contact: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  cin: string;
  rera: string;
  gst: string;
  saved: boolean;
  verification: string;
  rejection_reason: string;
  logo: boolean;
  documents: BuilderDocument[];
};

export const builderLogoSrc = `${apiBaseUrl}/builder/logo`;

export const getBuilderProfile = () => readJson<BuilderProfile>('/builder/profile');

export const updateBuilderProfile = (body: Record<string, unknown>) =>
  sendJson<BuilderProfile>('/builder/profile', body, 'PATCH');

export const submitBuilderVerification = () => sendJson<BuilderProfile>('/builder/verification', {});

async function sendFile<T>(path: string, body: FormData): Promise<T> {
  if (!apiBaseUrl) throw new ApiError('not_configured', 'The API address is not configured.');
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
      body,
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
  return payload as T;
}

export const uploadBuilderLogo = (file: File) => {
  const body = new FormData();
  body.append('file', file);
  return sendFile<BuilderProfile>('/builder/logo', body);
};

export const uploadBuilderDocument = (kind: string, file: File) => {
  const body = new FormData();
  body.append('kind', kind);
  body.append('file', file);
  return sendFile<BuilderProfile>('/builder/documents', body);
};

export type BuilderNotification = {
  id: string;
  title: string;
  body: string;
  created_at: string;
  icon: string;
  page: string;
  read: boolean;
};

export const getBuilderNotifications = () =>
  readJson<{ notifications: BuilderNotification[] }>('/builder/notifications');

export const markBuilderNotifications = (keys: string[]) =>
  sendJson<{ notifications: BuilderNotification[] }>('/builder/notifications/read', { keys });
