import { apiBaseUrl } from '../config';
import { ApiError } from './identity';

export type HomeCategory = {
  id: string;
  icon: string;
  kind: string;
  count: number;
};

export type HomeTier = {
  n: number;
  price: number;
  benefit: string;
  approved: boolean;
};

export type HomeGroup = {
  id: string;
  name: string;
  propertyId: string;
  projectId: string;
  builderId: string;
  type: string;
  status: string;
  regular: number;
  tiers: HomeTier[];
  counts: { interested: number; verified: number; accepted?: number; bookingReq?: number; confirmed?: number };
  closing: string;
  desc?: string;
  conditions?: string;
  disclaimer?: string;
  expiry?: string;
  maxBuyers?: number;
  flagged?: boolean;
  feed?: { id: string; type: string; who: string; text: string; when: string }[];
  members?: string[];
  creatorId?: string;
};

export type ListingPricing = {
  parking: number;
  club: number;
  reg: number;
  maint: number;
  other: number;
};

export const listingPricing = (value: unknown): ListingPricing | null => {
  let stored = value;
  if (typeof stored === 'string') {
    try {
      stored = stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  }
  if (!stored || typeof stored !== 'object') return null;
  const row = stored as Record<string, unknown>;
  return {
    parking: Number(row.parking) || 0,
    club: Number(row.club) || 0,
    reg: Number(row.reg) || 0,
    maint: Number(row.maint) || 0,
    other: Number(row.other) || 0,
  };
};

export type HomeProperty = {
  id: string;
  title: string;
  projectId: string;
  builderId: string;
  groupId: string | null;
  category: string;
  config: string;
  city: string;
  locality: string;
  price: number;
  area: number;
  beds: number;
  baths: number;
  status: string;
  listingStatus: string;
  seed: number;
  coverMediaId?: string;
  units?: string[];
  inventory?: number;
  pricing?: ListingPricing | null;
};

export type HomeBuilder = {
  id: string;
  name: string;
  since: number;
  projectsDelivered: number;
  verification: string;
  logoTone: number;
};

export type HomeProject = {
  id: string;
  name: string;
  builderId: string;
  city: string;
  locality: string;
  kind: string;
  seed: number;
  construction: string;
  possession: string;
  status: string;
  rera: string;
  coverMediaId?: string;
  address?: string;
  totalUnits?: number;
  availableUnits?: number;
};

export type HomeQuote = {
  name: string;
  role: string;
  text: string;
};

export type HomeKpis = {
  estimatedSavings: number;
  interestedBuyers: number;
  offersConfirmed: number;
  verifiedBuilders: number;
  liveGroups: number;
};

export type HomeLookups = {
  properties: Record<string, HomeProperty>;
  groups: Record<string, HomeGroup>;
  projects: Record<string, HomeProject>;
  builders: Record<string, HomeBuilder>;
};

export type HomePayload = {
  cities: string[];
  categories: HomeCategory[];
  groups: HomeGroup[];
  properties: HomeProperty[];
  builders: HomeBuilder[];
  projects: HomeProject[];
  testimonials: HomeQuote[];
  kpis: HomeKpis;
  lookups: HomeLookups;
};

type TierRow = { n: number; price: number; benefit?: string; approved?: boolean };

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
  pricing?: ListingPricing | string | null;
  cover_media_id?: string;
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

type BuilderRow = {
  seed_key: string;
  name: string;
  since_year: number;
  projects_delivered: number;
  verification: string;
  logo_tone: number;
};

type ProjectRow = {
  seed_key: string;
  name: string;
  city: string;
  locality: string;
  kind: string;
  art_seed: number;
  construction: string;
  possession: string;
  status: string;
  rera: string;
  address?: string;
  total_units?: number;
  available_units?: number;
  cover_media_id?: string;
  builder_seed: string;
  builder_name: string;
  since_year: number;
  projects_delivered: number;
  verification: string;
  logo_tone: number;
};

type HomeResponse = {
  cities: string[];
  categories: { name: string; icon: string; kind: string; listing_count: number }[];
  properties: PropertyRow[];
  builders: BuilderRow[];
  projects: ProjectRow[];
  testimonials: { author_name: string; role: string; body: string }[];
  groups: GroupRow[];
  kpis: {
    estimated_savings: number;
    interested_buyers: number;
    offers_confirmed: number;
    verified_builders: number;
    live_groups: number;
  };
};

const tiersOf = (rows: TierRow[]): HomeTier[] =>
  (rows || []).map((row) => ({
    n: row.n,
    price: row.price,
    benefit: row.benefit || '',
    approved: !!row.approved,
  }));

const builderOf = (
  id: string,
  name: string,
  since: number,
  projectsDelivered: number,
  verification: string,
  logoTone: number,
): HomeBuilder => ({ id, name, since, projectsDelivered, verification, logoTone });

const remember = <T>(bag: Record<string, T>, id: string, value: T) => {
  if (id) bag[id] = value;
};

const mapHome = (raw: HomeResponse): HomePayload => {
  const lookups: HomeLookups = { properties: {}, groups: {}, projects: {}, builders: {} };
  const properties = raw.properties.map((row) => {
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
    remember(lookups.properties, property.id, property);
    remember(lookups.groups, group.id, group);
    remember(lookups.projects, project.id, project);
    remember(
      lookups.builders,
      row.builder_seed,
      builderOf(
        row.builder_seed,
        row.builder_name,
        row.since_year,
        row.projects_delivered,
        row.verification,
        row.logo_tone,
      ),
    );
    return property;
  });
  const groups = raw.groups.map((row) => {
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
    remember(lookups.groups, group.id, group);
    remember(lookups.properties, property.id, property);
    remember(lookups.projects, project.id, project);
    remember(
      lookups.builders,
      row.builder_seed,
      builderOf(
        row.builder_seed,
        row.builder_name,
        row.since_year,
        row.projects_delivered,
        row.verification,
        row.logo_tone,
      ),
    );
    return group;
  });
  const builders = raw.builders.map((row) => {
    const builder = builderOf(
      row.seed_key,
      row.name,
      row.since_year,
      row.projects_delivered,
      row.verification,
      row.logo_tone,
    );
    remember(lookups.builders, builder.id, builder);
    return builder;
  });
  const projects = raw.projects.map((row) => {
    const project: HomeProject = {
      id: row.seed_key,
      name: row.name,
      builderId: row.builder_seed,
      city: row.city,
      locality: row.locality,
      kind: row.kind,
      seed: row.art_seed,
      construction: row.construction,
      possession: row.possession,
      status: row.status,
      rera: row.rera,
      coverMediaId: row.cover_media_id || '',
      address: row.address || '',
      totalUnits: row.total_units || 0,
      availableUnits: row.available_units || 0,
    };
    remember(lookups.projects, project.id, project);
    remember(
      lookups.builders,
      row.builder_seed,
      builderOf(
        row.builder_seed,
        row.builder_name,
        row.since_year,
        row.projects_delivered,
        row.verification,
        row.logo_tone,
      ),
    );
    return project;
  });
  return {
    cities: raw.cities,
    categories: raw.categories.map((row) => ({
      id: row.name,
      icon: row.icon,
      kind: row.kind,
      count: row.listing_count,
    })),
    groups,
    properties,
    builders,
    projects,
    testimonials: raw.testimonials.map((row) => ({
      name: row.author_name,
      role: row.role,
      text: row.body,
    })),
    kpis: {
      estimatedSavings: raw.kpis.estimated_savings,
      interestedBuyers: raw.kpis.interested_buyers,
      offersConfirmed: raw.kpis.offers_confirmed,
      verifiedBuilders: raw.kpis.verified_builders,
      liveGroups: raw.kpis.live_groups,
    },
    lookups,
  };
};

export const getHome = async (): Promise<HomePayload> => {
  if (!apiBaseUrl) {
    throw new ApiError('not_configured', 'The API address is not configured.');
  }
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/home`, { credentials: 'include' });
  } catch {
    throw new ApiError('unavailable', 'The home service is not running.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    const error = body && body.error;
    throw new ApiError(
      (error && error.code) || 'request_failed',
      (error && error.message) || 'The home page could not be loaded.',
      body && body.request_id,
    );
  }
  return mapHome(body as HomeResponse);
};
