import { apiBaseUrl } from '../config';
import { ApiError } from './identity';
import type { HomeBuilder, HomeGroup, HomeLookups, HomeProject, HomeProperty, HomeTier } from './home';

export type ListingProperty = HomeProperty & {
  plotArea: number;
  possession: string;
};

export type ListingProject = HomeProject & {
  amenities: string[];
};

export type ListingsPayload = {
  total: number;
  listings: ListingProperty[];
  localities: string[];
  categories: string[];
  lookups: HomeLookups;
};

type TierRow = { n: number; price: number; benefit?: string; approved?: boolean };

type ListingRow = {
  seed_key: string;
  title: string;
  category: string;
  config: string;
  city: string;
  locality: string;
  price: number;
  area: number;
  plot_area: number;
  beds: number;
  baths: number;
  status: string;
  property_possession: string;
  listing_status: string;
  art_seed: number;
  group_seed: string;
  group_name: string;
  group_type: string;
  group_status: string;
  regular_price: number;
  interested_count: number;
  verified_count: number;
  closing_on: string;
  tiers: TierRow[];
  project_seed: string;
  project_name: string;
  project_kind: string;
  project_art_seed: number;
  construction: string;
  possession: string;
  project_status: string;
  rera: string;
  project_amenities: string[];
  builder_seed: string;
  builder_name: string;
  since_year: number;
  projects_delivered: number;
  verification: string;
  logo_tone: number;
};

type ListingsResponse = {
  total: number;
  listings: ListingRow[];
  localities: string[];
  categories?: string[];
};

export type ListingQuery = {
  text?: string;
  city?: string;
  locality?: string;
  category?: string;
  config?: string;
  minBudget?: string;
  maxBudget?: string;
  minArea?: string;
  minPlot?: string;
  beds?: string;
  baths?: string;
  status?: string;
  possession?: string;
  builder?: string;
  rera?: boolean;
  amenities?: string[];
  group?: boolean;
  minInterested?: string;
  maxGroupMin?: string;
  sort?: string;
  offset?: number;
};

const tiersOf = (rows: TierRow[]): HomeTier[] =>
  (rows || []).map((row) => ({
    n: row.n,
    price: row.price,
    benefit: row.benefit || '',
    approved: !!row.approved,
  }));

const remember = <T>(bag: Record<string, T>, id: string, value: T) => {
  if (id) bag[id] = value;
};

const mapListings = (raw: ListingsResponse): ListingsPayload => {
  const lookups: HomeLookups = { properties: {}, groups: {}, projects: {}, builders: {} };
  const listings = (raw.listings || []).map((row) => {
    const property: ListingProperty = {
      id: row.seed_key,
      title: row.title,
      projectId: row.project_seed,
      builderId: row.builder_seed,
      groupId: row.group_seed || null,
      category: row.category,
      config: row.config,
      city: row.city,
      locality: row.locality,
      price: row.price,
      area: row.area,
      beds: row.beds,
      baths: row.baths,
      status: row.status,
      listingStatus: row.listing_status,
      seed: row.art_seed,
      plotArea: row.plot_area || 0,
      possession: row.property_possession || '',
    };
    const project: ListingProject = {
      id: row.project_seed,
      name: row.project_name,
      builderId: row.builder_seed,
      city: row.city,
      locality: row.locality,
      kind: row.project_kind,
      seed: row.project_art_seed,
      construction: row.construction,
      possession: row.possession,
      status: row.project_status,
      rera: row.rera,
      amenities: row.project_amenities || [],
    };
    const builder: HomeBuilder = {
      id: row.builder_seed,
      name: row.builder_name,
      since: row.since_year,
      projectsDelivered: row.projects_delivered,
      verification: row.verification,
      logoTone: row.logo_tone,
    };
    remember(lookups.properties, property.id, property);
    remember(lookups.projects, project.id, project);
    remember(lookups.builders, builder.id, builder);
    if (row.group_seed) {
      const group: HomeGroup = {
        id: row.group_seed,
        name: row.group_name,
        propertyId: row.seed_key,
        projectId: row.project_seed,
        builderId: row.builder_seed,
        type: row.group_type,
        status: row.group_status,
        regular: row.regular_price,
        tiers: tiersOf(row.tiers),
        counts: { interested: row.interested_count, verified: row.verified_count },
        closing: row.closing_on,
      };
      remember(lookups.groups, group.id, group);
    }
    return property;
  });
  return {
    total: raw.total || 0,
    listings,
    localities: raw.localities || [],
    categories: raw.categories || [],
    lookups,
  };
};

const setIf = (params: URLSearchParams, key: string, value?: string) => {
  if (value) params.set(key, value);
};

export const getListings = async (query: ListingQuery): Promise<ListingsPayload> => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  const params = new URLSearchParams();
  setIf(params, 'q', query.text);
  setIf(params, 'city', query.city);
  setIf(params, 'locality', query.locality);
  setIf(params, 'category', query.category);
  setIf(params, 'config', query.config);
  setIf(params, 'min_budget', query.minBudget);
  setIf(params, 'max_budget', query.maxBudget);
  setIf(params, 'min_area', query.minArea);
  setIf(params, 'min_plot', query.minPlot);
  setIf(params, 'beds', query.beds);
  setIf(params, 'baths', query.baths);
  setIf(params, 'status', query.status);
  setIf(params, 'possession', query.possession);
  setIf(params, 'builder', query.builder);
  setIf(params, 'min_interested', query.minInterested);
  setIf(params, 'max_group_min', query.maxGroupMin);
  if (query.rera) params.set('rera', 'true');
  if (query.group) params.set('group', 'true');
  (query.amenities || []).forEach((item) => params.append('amenities', item));
  params.set('sort', query.sort || 'relevance');
  params.set('offset', String(query.offset || 0));
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/listings?${params.toString()}`, { credentials: 'include' });
  } catch {
    throw new ApiError('unavailable', 'The listings service is not running.');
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
  return mapListings(body);
};

async function savedRequest(path: string, options: RequestInit = {}, allowAnonymous = false) {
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
  if (!response.ok || !body) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Something went wrong.',
      body && body.request_id,
    );
  }
  return (body.ids || []) as string[];
}

export const getSaved = () => savedRequest('/account/saved', { method: 'GET' }, true);

export const putSaved = async (id: string, saved: boolean) => {
  const ids = await savedRequest('/account/saved', {
    method: 'PUT',
    body: JSON.stringify({ id, saved }),
  });
  if (!ids) throw new ApiError('unauthenticated', 'Sign in to continue.');
  return ids;
};

export const getCompare = () => savedRequest('/account/compare', { method: 'GET' }, true);

export const putCompare = async (id: string, compared: boolean) => {
  const ids = await savedRequest('/account/compare', {
    method: 'PUT',
    body: JSON.stringify({ id, compared }),
  });
  if (!ids) throw new ApiError('unauthenticated', 'Sign in to continue.');
  return ids;
};
