import { apiBaseUrl } from '../config';
import { ApiError } from './identity';
import {
  listingPricing,
  type HomeBuilder,
  type HomeGroup,
  type HomeLookups,
  type HomeProject,
  type HomeProperty,
  type HomeTier,
  type ListingPricing,
} from './home';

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
  inventory?: number;
  units?: string[];
  pricing?: ListingPricing | string | null;
  project_address?: string;
  total_units?: number;
  available_units?: number;
  cover_media_id?: string;
  creator_key?: string;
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
  flagged?: boolean;
  description?: string;
  conditions?: string;
  disclaimer?: string;
  updates?: { id?: string; type?: string; who?: string; text?: string; when?: string }[];
  max_buyers?: number;
  expires_on?: string;
  accepted_count?: number;
  booking_count?: number;
  confirmed_count?: number;
  members?: string[];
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
      counts: {
        interested: row.interested_count,
        verified: row.verified_count,
        accepted: row.accepted_count || 0,
        bookingReq: row.booking_count || 0,
        confirmed: row.confirmed_count || 0,
      },
      closing: row.closing_on,
      desc: row.description || '',
      conditions: row.conditions || '',
      disclaimer: row.disclaimer || '',
      expiry: row.expires_on || '',
      maxBuyers: row.max_buyers || 0,
      flagged: !!row.flagged,
      feed: (row.updates || []).map((item, index) => ({
        id: item.id || String(index + 1),
        type: item.type || 'progress',
        who: item.who || '',
        text: item.text || '',
        when: item.when || '',
      })),
      members: row.members || [],
      creatorId: row.creator_key || '',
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
      coverMediaId: row.cover_media_id || '',
      inventory: row.inventory || 0,
      units: row.units || [],
      pricing: listingPricing(row.pricing),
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
      address: row.project_address || '',
      totalUnits: row.total_units || 0,
      availableUnits: row.available_units || 0,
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

export type CreateGroupInput = {
  name: string;
  propertyId: string;
  target: number;
  closing: string;
  description: string;
  groupType: 'Public' | 'Private';
  idempotencyKey: string;
};

export const createGroup = async (input: CreateGroupInput) => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/groups`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: input.name,
        property_id: input.propertyId,
        target: input.target,
        closing: input.closing,
        description: input.description,
        group_type: input.groupType,
        idempotency_key: input.idempotencyKey,
      }),
    });
  } catch {
    throw new ApiError('unavailable', 'The groups service is not running.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || !body.seed_key) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Could not create this group.',
      body && body.request_id,
    );
  }
  return asStoredGroup(body);
};

export type GroupMember = {
  display_name: string;
  status: string;
  joined_on: string;
  is_you: boolean;
  is_organiser: boolean;
};

export type GroupInvite = {
  id: string;
  channel: string;
  recipient: string;
  status: string;
  created_on: string;
};

const readGroupJson = async <T>(path: string): Promise<T> => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, { credentials: 'include' });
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
  return body as T;
};

export const getGroupMembers = (id: string, offset = 0, invite = '') =>
  readGroupJson<{ total: number; members: GroupMember[] }>(
    `/groups/${encodeURIComponent(id)}/members?offset=${offset}${invite ? `&invite=${encodeURIComponent(invite)}` : ''}`,
  );

export const getGroupInvites = (id: string, offset = 0) =>
  readGroupJson<{ total: number; invites: GroupInvite[] }>(
    `/groups/${encodeURIComponent(id)}/invites?offset=${offset}`,
  );

export const createGroupInvite = async (id: string, channel: string, recipient: string) => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/groups/${encodeURIComponent(id)}/invites`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel, recipient }),
    });
  } catch {
    throw new ApiError('unavailable', 'The groups service is not running.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Could not store this invitation.',
      body && body.request_id,
    );
  }
  return body as { token: string; group_id: string; invites: GroupInvite[] };
};

export const getGroup = async (id: string, invite = ''): Promise<GroupsPayload> => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(
      `${apiBaseUrl}/groups/${encodeURIComponent(id)}${invite ? `?invite=${encodeURIComponent(invite)}` : ''}`,
      { credentials: 'include' },
    );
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
  return mapGroups({ total: 1, groups: [body] });
};

export const joinGroup = async (
  id: string,
  idempotencyKey: string,
  inviteToken = '',
): Promise<JoinResult> => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/groups/${encodeURIComponent(id)}/join`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idempotency_key: idempotencyKey, invite_token: inviteToken }),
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
