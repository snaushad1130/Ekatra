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

export type DashboardPayload = {
  joined: number;
  active: number;
  savings: number;
  groups: HomeGroup[];
  savedCount: number;
  saved: HomeProperty[];
  recommendations: HomeProperty[];
  recent: HomeProperty[];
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
  pricing?: ListingPricing | string | null;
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

type PropertyRow = {
  seed_key: string;
  title: string;
  category: string;
  config: string;
  city: string;
  locality: string;
  price: number;
  area: number;
  beds: number;
  baths: number;
  status: string;
  listing_status: string;
  art_seed: number;
  inventory?: number;
  pricing?: ListingPricing | string | null;
  cover_media_id?: string;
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
  project_address?: string;
  total_units?: number;
  available_units?: number;
  builder_seed: string;
  builder_name: string;
  since_year: number;
  projects_delivered: number;
  verification: string;
  logo_tone: number;
};

type DashboardResponse = {
  joined: number;
  active: number;
  savings: number;
  groups: GroupRow[];
  saved_count: number;
  saved: PropertyRow[];
  recommendations: PropertyRow[];
  recent?: PropertyRow[];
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

const addProperty = (lookups: HomeLookups, row: PropertyRow): HomeProperty => {
  const property: HomeProperty = {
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
    coverMediaId: row.cover_media_id || '',
    inventory: row.inventory || 0,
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
};

export const getDashboard = async (): Promise<DashboardPayload> => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/account/dashboard`, { credentials: 'include' });
  } catch {
    throw new ApiError('unavailable', 'The account service is not running.');
  }
  const body = (await response.json().catch(() => null)) as DashboardResponse | null;
  if (!response.ok || !body) {
    const error = body && (body as { error?: { code?: string; message?: string } }).error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'Could not load your dashboard.',
    );
  }
  const lookups: HomeLookups = { properties: {}, groups: {}, projects: {}, builders: {} };
  const groups = (body.groups || []).map((row) => {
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
    addProperty(lookups, {
      seed_key: row.property_seed,
      title: row.property_title,
      category: row.category,
      config: row.config,
      city: row.city,
      locality: row.locality,
      price: row.price,
      area: row.area,
      beds: row.beds,
      baths: row.baths,
      status: row.property_status,
      listing_status: row.listing_status,
      art_seed: row.art_seed,
      pricing: row.pricing,
      group_seed: row.seed_key,
      group_name: row.name,
      group_type: row.group_type,
      group_status: row.status,
      regular_price: row.regular_price,
      interested_count: row.interested_count,
      verified_count: row.verified_count,
      closing_on: row.closing_on,
      tiers: row.tiers,
      project_seed: row.project_seed,
      project_name: row.project_name,
      project_kind: row.project_kind,
      project_art_seed: row.project_art_seed,
      construction: row.construction,
      possession: row.possession,
      project_status: row.project_status,
      rera: row.rera,
      builder_seed: row.builder_seed,
      builder_name: row.builder_name,
      since_year: row.since_year,
      projects_delivered: row.projects_delivered,
      verification: row.verification,
      logo_tone: row.logo_tone,
    });
    remember(lookups.groups, group.id, group);
    return group;
  });
  return {
    joined: body.joined || 0,
    active: body.active || 0,
    savings: body.savings || 0,
    groups,
    savedCount: body.saved_count || 0,
    saved: (body.saved || []).map((row) => addProperty(lookups, row)),
    recommendations: (body.recommendations || []).map((row) => addProperty(lookups, row)),
    recent: (body.recent || []).map((row) => addProperty(lookups, row)),
    lookups,
  };
};
