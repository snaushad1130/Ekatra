import { apiBaseUrl } from '../config';
import { ApiError } from './identity';

export type CatalogCategory = {
  name: string;
  icon: string;
  kind: string;
  group_name: string;
};

export type CatalogContact = {
  email: string;
  phone: string;
  hours: string;
  address: string;
};

export type CatalogRates = {
  gst_residential_uc: number;
  gst_other_uc: number;
  gst_ready: number;
  stamp_duty_pct: number;
};

export type CatalogPayload = {
  cities: string[];
  categories: CatalogCategory[];
  amenities: string[];
  localities: string[];
  contact: CatalogContact;
  rates: CatalogRates;
};

export type PublicMedia = {
  id: string;
  kind: string;
  file_name: string;
  status: string;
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
    throw new ApiError('unavailable', 'The catalog service is not running.');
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
}

export const getCatalog = (city = '') =>
  readJson<CatalogPayload>(`/catalog${city ? `?city=${encodeURIComponent(city)}` : ''}`);

export const getPublicMedia = (projectId: string, offset = 0) =>
  readJson<{ total: number; media: PublicMedia[] }>(
    `/projects/${encodeURIComponent(projectId)}/media?offset=${offset}`,
  );

export const publicMediaSrc = (id: string) => `${apiBaseUrl}/media/${encodeURIComponent(id)}`;
