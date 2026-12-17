import { apiBaseUrl } from '../config';
import { ApiError } from './identity';
import type { HomeBuilder, HomeGroup, HomeLookups, HomeProject, HomeProperty, HomeTier } from './home';

export type GroupsPayload = {
  total: number;
  counts: { live: number; mine: number };
  joined: string[];
  groups: HomeGroup[];
  lookups: HomeLookups;
};

type TierRow = { n: number; price: number; benefit?: string; approved?: boolean };

type GroupRow = {
  seed_key: string;
  name: string;
  group_type: string;
  status: string;
  regular_price: number;
  interested_count: number;
  verified_count: number;
  closing_on: string;
  tiers: TierRow[];
  property_seed: string;
  property_title: string;
  category: string;
  config: string;
  city: string;
  locality: string;
  price: number;
  area: number;
  beds: number;
  baths: number;
  property_status: string;
  listing_status: string;
  art_seed: number;
  project_seed: string;
  project_name: string;
  project_kind: string;
  project_art_seed: number;
  construction: string;
  possession: string;
  project_status: string;
  rera: string;
  builder_seed: string;
  builder_name: string;
  since_year: number;
  projects_delivered: number;
  verification: string;
  logo_tone: number;
};

type GroupsResponse = {
  total: number;
  counts?: { live?: number; mine?: number };
  joined?: string[];
  groups: GroupRow[];
};

export type GroupQuery = {
  tab?: string;
  city?: string;
  builder?: string;
  type?: string;
  size?: string;
  discount?: string;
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

const mapGroups = (raw: GroupsResponse): GroupsPayload => {
  const lookups: HomeLookups = { properties: {}, groups: {}, projects: {}, builders: {} };
  const groups = (raw.groups || []).map((row) => {
    const group: HomeGroup = {
      id: row.seed_key,
      name: row.name,
      propertyId: row.property_seed,
      projectId: row.project_seed,
      builderId: row.builder_seed,
      type: row.group_type,
      status: row.status,
      regular: row.regular_price,
      tiers: tiersOf(row.tiers),
      counts: { interested: row.interested_count, verified: row.verified_count },
      closing: row.closing_on,
    };
    const property: HomeProperty = {
      id: row.property_seed,
      title: row.property_title,
      projectId: row.project_seed,
      builderId: row.builder_seed,
      groupId: row.seed_key,
      category: row.category,
      config: row.config,
      city: row.city,
      locality: row.locality,
      price: row.price,
      area: row.area,
      beds: row.beds,
      baths: row.baths,
      status: row.property_status,
      listingStatus: row.listing_status,
      seed: row.art_seed,
    };
    const project: HomeProject = {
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
    };
    const builder: HomeBuilder = {
      id: row.builder_seed,
      name: row.builder_name,
      since: row.since_year,
      projectsDelivered: row.projects_delivered,
      verification: row.verification,
      logoTone: row.logo_tone,
    };
    remember(lookups.groups, group.id, group);
    remember(lookups.properties, property.id, property);
    remember(lookups.projects, project.id, project);
    remember(lookups.builders, builder.id, builder);
    return group;
  });
  return {
    total: raw.total || 0,
    counts: {
      live: (raw.counts && raw.counts.live) || 0,
      mine: (raw.counts && raw.counts.mine) || 0,
    },
    joined: raw.joined || [],
    groups,
    lookups,
  };
};

export const asStoredGroup = (row: GroupRow & { flagged?: boolean }) => {
  const mapped = mapGroups({ total: 1, groups: [row] });
  return {
    ...mapped.groups[0],
    builder: row.builder_name,
    flagged: !!row.flagged,
    lookups: mapped.lookups,
  };
};

const setIf = (params: URLSearchParams, key: string, value?: string) => {
  if (value) params.set(key, value);
};

export const getGroups = async (query: GroupQuery): Promise<GroupsPayload> => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  const params = new URLSearchParams();
  params.set('tab', query.tab || 'live');
  setIf(params, 'city', query.city);
  setIf(params, 'builder', query.builder);
  setIf(params, 'type', query.type);
  setIf(params, 'size', query.size);
  setIf(params, 'discount', query.discount);
  params.set('sort', query.sort || 'progress');
  params.set('offset', String(query.offset || 0));
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/groups?${params.toString()}`, { credentials: 'include' });
  } catch {
    throw new ApiError('unavailable', 'The groups service is not running.');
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
  return mapGroups(body);
};

export type JoinResult = {
  joined: boolean;
  already: boolean;
  status: string;
  interestedCount: number;
  verifiedCount: number;
};

export const joinGroup = async (id: string, idempotencyKey: string): Promise<JoinResult> => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/groups/${encodeURIComponent(id)}/join`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idempotency_key: idempotencyKey }),
    });
  } catch {
    throw new ApiError('unavailable', 'The groups service is not running.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || !body.joined) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Could not join this group.',
      body && body.request_id,
    );
  }
  return {
    joined: true,
    already: !!body.already,
    status: body.status || '',
    interestedCount: body.interested_count || 0,
    verifiedCount: body.verified_count || 0,
  };
};
