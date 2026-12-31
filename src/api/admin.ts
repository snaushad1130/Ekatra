import { apiBaseUrl } from '../config';
import { asStoredGroup } from './groups';
import { ApiError } from './identity';

export type AdminWeek = {
  label: string;
  buyers: number;
  joins: number;
};

export type AdminStatus = {
  status: string;
  total: number;
};

export type AdminAttention = {
  title: string;
  body: string;
  page: string;
  icon: string;
};

export type AdminOverview = {
  buyers: number;
  buyers_this_month: number;
  buyers_last_month: number;
  builders: number;
  verified_builders: number;
  live_groups: number;
  interested: number;
  drafts: number;
  verifications: number;
  listings: number;
  complaints: number;
  booking_value: number;
  weeks: AdminWeek[];
  statuses: AdminStatus[];
  attention: AdminAttention[];
};

export type AdminReportBuilder = {
  name: string;
  interested: number;
};

export type AdminReportCity = {
  city: string;
  total: number;
};

export type AdminReportGroup = {
  name: string;
  status: string;
  interested: number;
  verified: number;
};

export type AdminReports = {
  interested: number;
  verified: number;
  accepted: number;
  booking_requests: number;
  confirmed: number;
  outcomes: AdminStatus[];
  builders: AdminReportBuilder[];
  listings: AdminReportCity[];
  interest: AdminReportCity[];
  groups: AdminReportGroup[];
};

const readAdmin = async <T>(path: string): Promise<T> => {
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
};

export type AdminDocument = {
  kind: string;
  file_name: string;
  status: string;
};

export type AdminCompany = {
  id: string;
  name: string;
  contact: string;
  address: string;
  cin: string;
  gstin: string;
  rera: string;
  website: string;
  email: string;
  phone: string;
  verification: string;
  logo_tone: number;
  documents: AdminDocument[];
};

export type AdminVerifications = {
  queue: AdminCompany[];
  decided: AdminCompany[];
};

const writeAdmin = async <T>(path: string, method: 'POST' | 'PATCH', payload: unknown): Promise<T> => {
  if (!apiBaseUrl) throw new ApiError('not_configured', 'The API address is not configured.');
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method,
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
};

const sendAdmin = <T>(path: string, payload: unknown) => writeAdmin<T>(path, 'PATCH', payload);

const postAdmin = <T>(path: string, payload: unknown) => writeAdmin<T>(path, 'POST', payload);

export const getAdminOverview = () => readAdmin<AdminOverview>('/admin/overview');

export const getAdminReports = () => readAdmin<AdminReports>('/admin/reports');

export type AdminProject = {
  id: string;
  name: string;
  builder: string;
  city: string;
  locality: string;
  category: string;
  kind: string;
  art_seed: number;
  cover_media_id?: string;
  available_units: number;
  total_units: number;
  rera: string;
  status: string;
};

export type AdminProjects = {
  projects: AdminProject[];
};

export type AdminBuilder = {
  id: string;
  name: string;
  contact: string;
  address: string;
  verification: string;
  logo_tone: number;
  since_year: number;
  projects_delivered: number;
  cin: string;
  rera: string;
  gstin: string;
  projects: number;
  live_groups: number;
};

export type AdminBuilders = {
  builders: AdminBuilder[];
};

export const getAdminBuilders = () => readAdmin<AdminBuilders>('/admin/builders');

export type AdminBuyer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  verified: boolean;
  groups: number;
  joined: string;
  status: string;
};

export type AdminBuyers = {
  buyers: AdminBuyer[];
};

export const getAdminBuyers = () => readAdmin<AdminBuyers>('/admin/buyers');

export const setAdminBuyerStatus = (id: string, status: 'Active' | 'Deactivated') =>
  sendAdmin<AdminBuyers>(`/admin/buyers/${encodeURIComponent(id)}`, { status });

export const rejectAdminBuilder = (id: string, reason: string) =>
  sendAdmin<AdminBuilders>(`/admin/builders/${encodeURIComponent(id)}`, { reason });

export type AdminCategory = {
  id: string;
  name: string;
  icon: string;
  group: string;
  listings: number;
  enabled: boolean;
};

export type AdminCategories = {
  categories: AdminCategory[];
};

export const getAdminCategories = () => readAdmin<AdminCategories>('/admin/categories');

export const addAdminCategory = (name: string, group: string) =>
  postAdmin<AdminCategories>('/admin/categories', { name, group });

export const setAdminCategoryEnabled = (id: string, enabled: boolean) =>
  sendAdmin<AdminCategories>(`/admin/categories/${encodeURIComponent(id)}`, { enabled });

const groupQuery = (query: { q?: string; status?: string; view?: string }) => {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.status) params.set('status', query.status);
  if (query.view === 'monitor') params.set('view', 'monitor');
  const suffix = params.toString();
  return suffix ? `?${suffix}` : '';
};

export type AdminGroup = ReturnType<typeof asStoredGroup>;

export type AdminGroups = {
  groups: AdminGroup[];
};

export type AdminBooking = {
  id: string;
  buyer_name: string;
  property_title: string;
  unit: string;
  group_name: string;
  price: number;
  step: number;
  status: string;
};

export type AdminBookings = {
  counts: Record<string, number>;
  bookings: AdminBooking[];
};

export const getAdminBookings = () => readAdmin<AdminBookings>('/admin/bookings');

export type AdminComplaint = {
  id: string;
  by: string;
  against: string;
  subject: string;
  details: string;
  priority: string;
  status: string;
  date: string;
};

export type AdminComplaints = {
  complaints: AdminComplaint[];
};

export const getAdminComplaints = () => readAdmin<AdminComplaints>('/admin/complaints');

export type AdminAuditEvent = {
  id: string;
  t: string;
  actor: string;
  action: string;
  target: string;
};

export type AdminAudit = {
  events: AdminAuditEvent[];
};

export const getAdminAudit = (q = '') =>
  readAdmin<AdminAudit>(`/admin/audit${q ? `?q=${encodeURIComponent(q)}` : ''}`);

export type AdminPlatformSettings = {
  max_group_days: number;
  min_tier_gap: number;
  require_phone: boolean;
  auto_expire: boolean;
  moderation: boolean;
  platform_fee: number;
  gst_residential_uc: number;
  gst_other_uc: number;
  gst_ready: number;
  stamp_duty_pct: number;
  disclaimer: string;
  support_email: string;
  support_phone: string;
  support_hours: string;
  support_address: string;
};

export type AdminSettingsPayload = {
  settings: AdminPlatformSettings | null;
};

export const getAdminSettings = () => readAdmin<AdminSettingsPayload>('/admin/settings');

export const saveAdminSettings = (settings: AdminPlatformSettings) =>
  sendAdmin<AdminSettingsPayload>('/admin/settings', settings);

export type AdminNotificationTemplate = {
  id: string;
  title: string;
  body: string;
};

export type AdminNotificationTemplates = {
  templates: AdminNotificationTemplate[];
};

export type AdminInboxNotification = {
  id: string;
  title: string;
  body: string;
  created_at: string;
  icon: string;
  page: string;
  page_id?: string;
  read: boolean;
};

export const getAdminNotificationTemplates = () =>
  readAdmin<AdminNotificationTemplates>('/admin/notification-templates');

export const getAdminNotifications = () =>
  readAdmin<{ notifications: AdminInboxNotification[] }>('/admin/notifications');

export const markAdminNotifications = (keys: string[]) =>
  postAdmin<{ notifications: AdminInboxNotification[] }>('/admin/notifications/read', { keys });

export const updateAdminComplaint = (id: string, status: 'Investigating' | 'Escalated' | 'Resolved') =>
  sendAdmin<AdminComplaints>(`/admin/complaints/${encodeURIComponent(id)}`, { status });

export const getAdminGroups = (query: { q?: string; status?: string; view?: string } = {}) =>
  readAdmin<{ groups: Parameters<typeof asStoredGroup>[0][] }>(`/admin/groups${groupQuery(query)}`).then(
    (data) => ({ groups: (data.groups || []).map(asStoredGroup) }),
  );

export const updateAdminGroup = (
  id: string,
  action: 'flag' | 'unflag' | 'open' | 'cancel',
  query: { q?: string; status?: string; view?: string } = {},
) =>
  sendAdmin<{ groups: Parameters<typeof asStoredGroup>[0][] }>(
    `/admin/groups/${encodeURIComponent(id)}${groupQuery(query)}`,
    { action },
  ).then((data) => ({ groups: (data.groups || []).map(asStoredGroup) }));

export const getAdminProjects = () => readAdmin<AdminProjects>('/admin/projects');

export const updateAdminProject = (id: string, status: string) =>
  sendAdmin<AdminProjects>(`/admin/projects/${encodeURIComponent(id)}`, { status });

export type AdminListing = {
  id: string;
  title: string;
  category: string;
  art_seed: number;
  cover_media_id?: string;
  price: number;
  area: number;
  listing_status: string;
  builder: string;
  verification: string;
  project: string;
  rera: string;
};

export type AdminListings = {
  pending: AdminListing[];
  published: AdminListing[];
  rejected: AdminListing[];
  counts: {
    pending: number;
    published: number;
    rejected: number;
  };
};

export const getAdminListings = () => readAdmin<AdminListings>('/admin/listings');

export const updateAdminListing = (id: string, status: string) =>
  sendAdmin<AdminListings>(`/admin/listings/${encodeURIComponent(id)}`, { status });

export const getAdminVerifications = () => readAdmin<AdminVerifications>('/admin/verifications');

export const updateAdminVerification = (id: string, status: string, reason?: string) =>
  sendAdmin<AdminVerifications>(`/admin/verifications/${encodeURIComponent(id)}`, {
    status,
    reason: reason || '',
  });

export const openAdminDocument = async (id: string, kind: string) => {
  if (!apiBaseUrl) throw new ApiError('not_configured', 'The API address is not configured.');
  let response: Response;
  try {
    response = await fetch(
      `${apiBaseUrl}/admin/verifications/${encodeURIComponent(id)}/documents/${encodeURIComponent(kind)}`,
      { credentials: 'include' },
    );
  } catch {
    throw new ApiError('unavailable', 'The account service is not running.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'That document was not found.',
      body && body.request_id,
    );
  }
  const url = URL.createObjectURL(await response.blob());
  window.open(url, '_blank', 'noopener');
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
};
