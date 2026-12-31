// @ts-nocheck
// Buyer-facing pages: explore, property detail, dashboard and account.
import { useEffect, useMemo, useRef, useState } from 'react';
import { asAppBooking, getBookings } from '../api/bookings';
import { getAdminNotifications, markAdminNotifications } from '../api/admin';
import { getBuilderNotifications, markBuilderNotifications } from '../api/builder';
import { getNotifications, markNotifications } from '../api/notifications';
import { getDashboard } from '../api/dashboard';
import { createEnquiry } from '../api/enquiries';
import { getHome } from '../api/home';
import { getCompareCards, getListings, getSavedCards, recordRecentView } from '../api/listings';
import { getCatalog, getPublicMedia, publicMediaSrc } from '../api/catalog';
import { defaultPropertyPhoto } from '../data/photos';
import { getNotificationTemplates } from '../api/notifications';
import {
  approvedTierIndex,
  costBreakdown,
  currentPrice,
  isGroupLive,
  maxSaving,
  maxTierTarget,
  nextTier,
  useApp,
  asBuilderNote,
} from '../state/AppState';
import { useNav } from '../state/nav';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chips,
  ConfirmDialog,
  EmptyState,
  Field,
  Icon,
  IconButton,
  Input,
  Modal,
  Notice,
  PageHead,
  ProgressBar,
  SectionHead,
  Select,
  Skeleton,
  StatCard,
  Tabs,
  Textarea,
  Toggle,
  cx,
  formatDate,
  formatINR,
  formatPrice,
  useIsMobile,
} from '../components/ui';
import { GroupCounts, PropertyCard, PropertyImage, TierLadder } from '../components/cards';
import { JoinGroupModal } from './groups';
import { apiBaseUrl } from '../config';
import { changePassword, updateAccount, uploadPhoto, verifyMobileOtp } from '../api/identity';
export function BuyerDashboard({ go: e }) {
  let { s: t, a: actions, sel } = useApp(),
    r = useIsMobile(),
    a = sel.me(),
    [i, s] = useState(''),
    [dash, setDash] = useState(null),
    homeRef = useRef(t.guestHome),
    fromApi = !!(t.session && t.session.fromApi && t.session.role === 'buyer');
  homeRef.current = t.guestHome;
  useEffect(() => {
    if (!fromApi) return undefined;
    let live = true;
    getDashboard()
      .then((data) => {
        if (!live) return;
        setDash({ failed: false, ...data });
        actions.adoptGuestHome(mergeLookups(homeRef.current, data.lookups));
      })
      .catch(() => {
        if (live) setDash({ failed: true });
      });
    return () => {
      live = false;
    };
  }, [fromApi]);
  let usingApi = fromApi && dash && !dash.failed,
    apiEmpty = fromApi && (!dash || dash.failed),
    o = usingApi
      ? dash.groups
      : apiEmpty
        ? []
        : t.groups.filter((c) => t.joined[c.id]),
    l = usingApi
      ? dash.savings
      : apiEmpty
        ? 0
        : o
            .filter((c) => isGroupLive(c) || c.status === 'Booking in progress')
            .reduce((c, w) => c + (w.regular - currentPrice(w)), 0),
    joinedCount = usingApi ? dash.joined : o.length,
    activeCount = usingApi ? dash.active : o.filter(isGroupLive).length,
    savedCount = usingApi ? dash.savedCount : apiEmpty ? 0 : t.favs.length,
    savedCards = usingApi ? dash.saved : apiEmpty ? [] : null,
    buyerKey = a && (a.refId || a.id),
    m = t.visits.filter(
      (c) => c.buyerId === buyerKey && ['Confirmed', 'Requested', 'Rescheduled'].includes(c.status),
    ),
    recentCards = usingApi ? dash.recent || [] : [],
    h = usingApi
      ? dash.recommendations
      : apiEmpty
        ? []
        : sel
            .publicProps()
            .filter((c) => (a.prefs || []).includes(c.category) && !t.favs.includes(c.id))
            .slice(0, r ? 4 : 3),
    notes = fromApi ? (t.builderNotes || []).slice(0, 4) : [];
  return (
    <div className="page">
      <div className="welcome">
        <div>
          <span className="eyebrow light">Good evening</span>
          <h1>
            {'Welcome back, '}
            {a.name.split(' ')[0]}
          </h1>
          <p>
            {'You are in '}
            {joinedCount}
            {' groups with an estimated '}
            {formatPrice(l)}
            {' in builder-approved savings so far.'}
          </p>
        </div>
        <form
          className="welcome-search"
          onSubmit={(c) => {
            (c.preventDefault(),
              e('explore', {
                filters: {
                  text: i,
                },
              }));
          }}
        >
          <Icon n="search" s={18} />
          <input
            placeholder="Search by locality, project or builder"
            value={i}
            onChange={(c) => s(c.target.value)}
          />
          <Button type="submit" size="sm" v="emerald">
            Search
          </Button>
        </form>
      </div>
      <div className="grid4 stats">
        <StatCard
          label="Active groups"
          value={activeCount}
          icon="users"
          tone="emerald"
          sub={`${joinedCount} total joined`}
        />
        <StatCard
          label="Approved savings (est.)"
          value={formatPrice(l)}
          icon="tag"
          tone="gold"
          sub="vs regular price"
        />
        <StatCard
          label="Saved properties"
          value={savedCount}
          icon="heart"
          tone="navy"
          sub={`${t.compare.length} in compare`}
        />
        <StatCard
          label="Upcoming visits"
          value={m.length}
          icon="cal"
          tone="blue"
          sub={m[0] ? formatDate(m[0].date) : 'None scheduled'}
        />
      </div>
      <div className="dash-grid">
        <div className="stack24">
          <Card>
            <SectionHead
              title="My group buying progress"
              action={
                <Button
                  v="ghost"
                  size="sm"
                  iconR="right"
                  onClick={() =>
                    e('groups', {
                      tab: 'mine',
                    })
                  }
                >
                  All my groups
                </Button>
              }
            />
            <div className="stack12">
              {o.slice(0, 4).map((c) => {
                let w = nextTier(c),
                  C = sel.prop(c.propertyId);
                return (
                  <div
                    key={c.id}
                    className="mygroup"
                    onClick={() =>
                      e('group', {
                        id: c.id,
                      })
                    }
                  >
                    <PropertyImage p={C} className="mygroup-img" />
                    <div className="flex1">
                      <div className="row between gap8 wrap">
                        <b>{c.name}</b>
                        <Badge>{c.status}</Badge>
                      </div>
                      <div className="xs muted">
                        {c.counts.verified}
                        {' verified of '}
                        {maxTierTarget(c)}
                        {' \xB7 '}
                        {w
                          ? `${w.n - c.counts.verified} more for ${formatPrice(w.price)}`
                          : 'All tiers reached'}
                      </div>
                      <ProgressBar
                        value={c.counts.verified}
                        max={maxTierTarget(c)}
                        marks={c.tiers.map((x) => x.n)}
                        h={6}
                      />
                    </div>
                  </div>
                );
              })}
              {!o.length && (
                <EmptyState
                  icon="users"
                  title="No groups yet"
                  sub="Join a group to track progress here."
                  action={<Button onClick={() => e('groups')}>Browse groups</Button>}
                />
              )}
            </div>
          </Card>
        </div>
        <div className="stack24">
          <Card>
            <SectionHead
              title="Upcoming site visits"
              action={
                <Button v="ghost" size="sm" onClick={() => e('visits')}>
                  Manage
                </Button>
              }
            />
            {m.length ? (
              m.map((c) => {
                let w = sel.prop(c.propertyId);
                return (
                  <div key={c.id} className="visit-row">
                    <div className="date-box">
                      <b>{new Date(c.date).getDate()}</b>
                      <span>
                        {new Date(c.date).toLocaleString('en', {
                          month: 'short',
                        })}
                      </span>
                    </div>
                    <div className="flex1">
                      <b className="small">{c.projectName || (w && sel.proj(w.projectId).name) || ''}</b>
                      <div className="xs muted">
                        {c.slot}
                        {' \xB7 '}
                        {c.locality || (w && w.locality) || ''}
                      </div>
                    </div>
                    <Badge>{c.status}</Badge>
                  </div>
                );
              })
            ) : (
              <EmptyState icon="cal" title="No visits" />
            )}
          </Card>
          <Card>
            <SectionHead
              title="Favourites"
              action={
                <Button v="ghost" size="sm" onClick={() => e('saved')}>
                  View all
                </Button>
              }
            />
            {(savedCards || t.favs.slice(0, 3).map((c) => sel.prop(c)).filter(Boolean)).map((w) => {
              return (
                <div
                  key={w.id}
                  className="fav-row"
                  onClick={() =>
                    e('property', {
                      id: w.id,
                    })
                  }
                >
                  <PropertyImage p={w} className="fav-img" />
                  <div className="flex1">
                    <b className="small">{w.title}</b>
                    <div className="xs muted">
                      {w.locality}
                      {' \xB7 '}
                      {formatPrice(w.price)}
                    </div>
                  </div>
                  <Icon n="right" s={16} />
                </div>
              );
            })}
            {!(savedCards ? savedCards.length : t.favs.length) && (
              <EmptyState icon="heart" title="No saved properties" />
            )}
          </Card>
          <Card>
            <SectionHead
              title="Recent notifications"
              action={
                <Button v="ghost" size="sm" onClick={() => e('notifications')}>
                  All
                </Button>
              }
            />
            {notes.map((c) => (
              <div
                key={c.id}
                className={cx('notif-mini', !c.read && 'unread')}
                onClick={() =>
                  e(
                    c.to[0],
                    c.to[1]
                      ? {
                          id: c.to[1],
                        }
                      : void 0,
                  )
                }
              >
                <Icon n={c.icon} s={16} />
                <div>
                  <b className="small">{c.title}</b>
                  <div className="xs muted">{c.when}</div>
                </div>
              </div>
            ))}
          </Card>
        </div>
      </div>
      <div className="mt24">
        <SectionHead title="Recommended for you" sub="Based on your preferred property types" />
        <div className="buyer-recs">
          {h.map((c) => (
            <PropertyCard key={c.id} p={c} go={e} />
          ))}
        </div>
      </div>
      <div className="mt24">
        <SectionHead title="Recently viewed" />
        <div className="hscroll">
          {(usingApi ? recentCards : t.recent.map((c) => sel.prop(c)).filter(Boolean))
            .map((c) => (
              <div
                key={c.id}
                className="mini-prop"
                onClick={() =>
                  e('property', {
                    id: c.id,
                  })
                }
              >
                <PropertyImage p={c} />
                <b>{c.title}</b>
                <span className="xs muted">
                  {formatPrice(c.price)}
                  {' \xB7 '}
                  {c.locality}
                </span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
const EMPTY_FILTERS = {
  text: '',
  city: '',
  locality: '',
  category: '',
  config: '',
  minBudget: '',
  maxBudget: '',
  minArea: '',
  minPlot: '',
  beds: '',
  baths: '',
  status: '',
  possession: '',
  builder: '',
  rera: false,
  amenities: [],
  group: false,
  minInterested: '',
  maxGroupMin: '',
};
const mergeBag = (base, extra) => {
  let out = { ...(base || {}) };
  Object.entries(extra || {}).forEach(([id, row]) => {
    out[id] = { ...(out[id] || {}), ...row };
  });
  return out;
};
const mergeLookups = (base, extra) => ({
  properties: mergeBag(base && base.properties, extra.properties),
  groups: mergeBag(base && base.groups, extra.groups),
  projects: mergeBag(base && base.projects, extra.projects),
  builders: mergeBag(base && base.builders, extra.builders),
});
export function ExplorePage({ go: e, params }) {
  let { s: n, a: actions, sel } = useApp(),
    a = useIsMobile(),
    [i, s] = useState({
      ...EMPTY_FILTERS,
      ...((params == null ? void 0 : params.filters) || {}),
    }),
    [search, setSearch] = useState(((params == null ? void 0 : params.filters) || {}).text || ''),
    [o, l] = useState('grid'),
    [m, h] = useState('relevance'),
    [c, w] = useState(false),
    [C, x] = useState(false),
    [remote, setRemote] = useState(null),
    [loading, setLoading] = useState(true),
    [more, setMore] = useState(false),
    [cities, setCities] = useState([]),
    [builders, setBuilders] = useState([]),
    homeRef = useRef(n.guestHome);
  homeRef.current = n.guestHome;
  useEffect(() => {
    let live = true;
    getHome()
      .then((data) => {
        if (!live) return;
        setCities(data.cities || []);
        setBuilders(data.builders || []);
        actions.adoptGuestHome(mergeLookups(homeRef.current, data.lookups));
      })
      .catch(() => {
        if (!live) return;
        setCities([]);
        setBuilders([]);
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    let g = setTimeout(() => setSearch(i.text), 300);
    return () => clearTimeout(g);
  }, [i.text]);
  useEffect(() => {
    x(true);
    let g = setTimeout(() => x(false), 280);
    return () => clearTimeout(g);
  }, [i, m]);
  let query = useMemo(
    () => ({
      text: search,
      city: i.city,
      locality: i.locality,
      category: i.category,
      config: i.config,
      minBudget: i.minBudget,
      maxBudget: i.maxBudget,
      minArea: i.minArea,
      minPlot: i.minPlot,
      beds: i.beds,
      baths: i.baths,
      status: i.status,
      possession: i.possession,
      builder: i.builder,
      rera: i.rera,
      amenities: i.amenities,
      group: i.group,
      minInterested: i.minInterested,
      maxGroupMin: i.maxGroupMin,
      sort: m,
    }),
    [
      search,
      i.city,
      i.locality,
      i.category,
      i.config,
      i.minBudget,
      i.maxBudget,
      i.minArea,
      i.minPlot,
      i.beds,
      i.baths,
      i.status,
      i.possession,
      i.builder,
      i.rera,
      i.amenities,
      i.group,
      i.minInterested,
      i.maxGroupMin,
      m,
    ],
  );
  useEffect(() => {
    let live = true;
    setLoading(true);
    setMore(false);
    getListings({ ...query, offset: 0 })
      .then((data) => {
        if (!live) return;
        setRemote({
          failed: false,
          total: data.total,
          items: data.listings,
          localities: data.localities,
          categories: data.categories || [],
          amenities: data.amenities || [],
        });
        actions.adoptGuestHome(mergeLookups(homeRef.current, data.lookups));
        setLoading(false);
      })
      .catch(() => {
        if (!live) return;
        setRemote({ failed: true, total: 0, items: [], localities: [], categories: [], amenities: [] });
        setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [query]);
  let p = useMemo(() => {
      let g = sel.publicProps().filter((S) => {
        var z;
        let I = S.groupId && sel.group(S.groupId),
          R = sel.proj(S.projectId),
          M = sel.builder(S.builderId);
        if (
          (i.text &&
            !`${S.title} ${S.locality} ${S.city} ${R.name} ${M.name}`
              .toLowerCase()
              .includes(i.text.toLowerCase())) ||
          (i.city && S.city !== i.city) ||
          (i.locality && S.locality !== i.locality) ||
          (i.category && S.category !== i.category) ||
          (i.config && !S.config.startsWith(i.config)) ||
          (i.minBudget && S.price < +i.minBudget) ||
          (i.maxBudget && S.price > +i.maxBudget) ||
          (i.minArea && S.area < +i.minArea) ||
          (i.minPlot && (S.plotArea || 0) < +i.minPlot) ||
          (i.beds && (S.beds || 0) < +i.beds) ||
          (i.baths && (S.baths || 0) < +i.baths) ||
          (i.status && S.status !== i.status) ||
          (i.possession && S.possession > i.possession) ||
          (i.builder && S.builderId !== i.builder) ||
          (i.rera && (!R.rera || R.rera.startsWith('N/A'))) ||
          (i.amenities.length && !i.amenities.every((q) => R.amenities.includes(q)))
        )
          return false;
        let U = I && isGroupLive(I);
        return !(
          (i.group && !U) ||
          (i.minInterested && (!U || I.counts.interested < +i.minInterested)) ||
          (i.maxGroupMin && (!U || ((z = I.tiers[0]) == null ? void 0 : z.n) > +i.maxGroupMin))
        );
      });
      return (
        m === 'low' && g.sort((S, I) => S.price - I.price),
        m === 'high' && g.sort((S, I) => I.price - S.price),
        m === 'sqft' && g.sort((S, I) => S.price / S.area - I.price / I.area),
        m === 'group' &&
          g.sort(
            (S, I) =>
              (I.groupId ? sel.group(I.groupId).counts.interested : 0) -
              (S.groupId ? sel.group(S.groupId).counts.interested : 0),
          ),
        g
      );
    }, [i, m, n.properties, n.groups]),
    N = (g, S) =>
      s((I) => ({
        ...I,
        [g]: S,
        ...(g === 'city'
          ? {
              locality: '',
            }
          : {}),
      })),
    f = Object.entries(i).filter(([g, S]) => (Array.isArray(S) ? S.length : S) && g !== 'text'),
    usingApi = remote && !remote.failed,
    showSkeleton = C || (loading && !more),
    cards = usingApi ? remote.items : [],
    count = usingApi ? remote.total : null,
    v = (
      <FiltersPanel
        f={i}
        set={N}
        cities={cities}
        builders={builders}
        localities={usingApi ? remote.localities : []}
        categories={usingApi ? remote.categories : []}
        amenities={usingApi ? remote.amenities : []}
      />
    ),
    loadMore = () => {
      if (!usingApi || more || remote.items.length >= remote.total) return;
      let offset = remote.items.length;
      setMore(true);
      getListings({ ...query, offset })
        .then((data) => {
          setRemote((prev) => {
            if (!prev || prev.failed) return prev;
            let seen = new Set(prev.items.map((item) => item.id));
            return {
              ...prev,
              total: data.total,
              localities: data.localities,
              categories: data.categories || prev.categories,
              amenities: data.amenities || prev.amenities,
              items: [...prev.items, ...data.listings.filter((item) => !seen.has(item.id))],
            };
          });
          actions.adoptGuestHome(mergeLookups(homeRef.current, data.lookups));
        })
        .catch(() => undefined)
        .finally(() => setMore(false));
    };
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Explore properties"
        sub={count == null ? 'Verified listings' : `${count} verified listings`}
        crumbs={[
          {
            label: 'Home',
            to: 'home',
          },
          {
            label: 'Explore',
          },
        ]}
      />
      <div className="explore-bar">
        <div className="search-input">
          <Icon n="search" s={17} />
          <input
            placeholder={'Search project, locality, builder\u2026'}
            value={i.text}
            onChange={(g) => N('text', g.target.value)}
          />
          {i.text && (
            <button onClick={() => N('text', '')} aria-label="Clear">
              <Icon n="x" s={15} />
            </button>
          )}
        </div>
        {a ? (
          <Button v="outline" icon="filter" onClick={() => w(true)}>
            Filters{f.length ? ` (${f.length})` : ''}
          </Button>
        ) : (
          <>
            <select
              className="input w-auto"
              value={m}
              onChange={(g) => h(g.target.value)}
              aria-label="Sort"
            >
              <option value="relevance">Sort: Relevance</option>
              <option value="low">Price: low to high</option>
              <option value="high">Price: high to low</option>
              <option value="sqft">Price per sq ft</option>
              <option value="group">Most group interest</option>
            </select>
            <div className="seg">
              <button
                className={o === 'grid' ? 'on' : ''}
                onClick={() => l('grid')}
                aria-label="Grid view"
              >
                <Icon n="grid" s={16} />
              </button>
              <button
                className={o === 'list' ? 'on' : ''}
                onClick={() => l('list')}
                aria-label="List view"
              >
                <Icon n="list" s={16} />
              </button>
            </div>
            {n.compare.length > 0 && (
              <Button v="outline" icon="columns" onClick={() => e('compare')}>
                Compare ({n.compare.length})
              </Button>
            )}
          </>
        )}
      </div>
      {a && (
        <div className="hscroll chip-scroll">
          {[
            'Group buying',
            'Ready to move',
            ...((usingApi && remote.categories) || []).slice(0, 2),
            ...((cities || []).slice(0, 1)),
            'Under \u20B91 Cr',
          ].map((g) => {
            let S = {
                'Group buying': ['group', true],
                'Ready to move': ['status', 'Ready to move'],
                'Under \u20B91 Cr': ['maxBudget', '10000000'],
              }[g] ||
              ((cities || []).includes(g) ? ['city', g] : ['category', g]),
              I = i[S[0]] === S[1];
            return (
              <button
                key={g}
                className={cx('chip', I && 'on')}
                onClick={() => N(S[0], I ? (S[0] === 'group' ? false : '') : S[1])}
              >
                {g}
              </button>
            );
          })}
        </div>
      )}
      {f.length > 0 && (
        <div className="active-filters">
          {f.map(([g, S]) => (
            <button
              key={g}
              className="chip on"
              onClick={() => N(g, Array.isArray(S) ? [] : typeof S == 'boolean' ? false : '')}
            >
              {describeFilters(g, S, builders)}
              <Icon n="x" s={12} />
            </button>
          ))}
          <button
            className="link small"
            onClick={() =>
              s({
                ...EMPTY_FILTERS,
              })
            }
          >
            Clear all
          </button>
        </div>
      )}
      <div className={cx('explore', a && 'explore-m')}>
        {!a && <aside className="filters card card-pad">{v}</aside>}
        <div className="flex1">
          {remote && remote.failed ? (
            <p className="xs muted">Listings could not be loaded.</p>
          ) : showSkeleton ? (
            <div className={o === 'grid' && !a ? 'grid3' : 'stack16'}>
              {[1, 2, 3].map((g) => (
                <div key={g} className="pcard">
                  <Skeleton h={180} r={0} />
                  <div className="pcard-body stack8">
                    <Skeleton w="40%" />
                    <Skeleton h={20} />
                    <Skeleton w="70%" />
                  </div>
                </div>
              ))}
            </div>
          ) : cards.length ? (
            <>
              <div className={o === 'grid' || a ? (a ? 'stack16' : 'grid3') : 'stack16'}>
                {cards.map((g) => (
                  <PropertyCard key={g.id} p={g} go={e} list={o === 'list' && !a} />
                ))}
              </div>
              {usingApi && remote.items.length < remote.total && (
                <div className="center mt16">
                  <Button v="outline" onClick={loadMore} disabled={more}>
                    {more ? 'Loading…' : 'Show more'}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon="search"
              title="No properties match these filters"
              sub="Try widening your budget or removing a filter."
              action={
                <Button
                  v="outline"
                  onClick={() =>
                    s({
                      ...EMPTY_FILTERS,
                    })
                  }
                >
                  Reset filters
                </Button>
              }
            />
          )}
        </div>
      </div>
      {a && n.compare.length > 0 && (
        <button className="fab" onClick={() => e('compare')}>
          <Icon n="columns" s={18} />
          {'Compare '}
          {n.compare.length}
        </button>
      )}
      <Modal
        open={c}
        onClose={() => w(false)}
        title="Filters"
        footer={
          <>
            <Button
              v="ghost"
              onClick={() =>
                s({
                  ...EMPTY_FILTERS,
                })
              }
            >
              Reset
            </Button>
            <Button onClick={() => w(false)}>
              {'Show '}
              {count == null ? '…' : count}
              {' results'}
            </Button>
          </>
        }
      >
        <Select
          label="Sort by"
          value={m}
          onChange={(g) => h(g.target.value)}
          options={[
            {
              value: 'relevance',
              label: 'Relevance',
            },
            {
              value: 'low',
              label: 'Price: low to high',
            },
            {
              value: 'high',
              label: 'Price: high to low',
            },
            {
              value: 'sqft',
              label: 'Price per sq ft',
            },
            {
              value: 'group',
              label: 'Most group interest',
            },
          ]}
        />
        {v}
      </Modal>
    </div>
  );
}
const describeFilters = (e, t, builders) => {
  var r;
  return (
    {
      city: t,
      locality: t,
      category: t,
      config: t,
      status: t,
      minBudget: 'Min ' + formatPrice(+t),
      maxBudget: 'Max ' + formatPrice(+t),
      minArea: '\u2265 ' + t + ' sq ft',
      minPlot: 'Plot \u2265 ' + t,
      beds: t + '+ beds',
      baths: t + '+ baths',
      possession: 'By ' + t,
      builder: (r = (builders || []).find((a) => a.id === t)) == null ? void 0 : r.name,
      rera: 'RERA registered',
      amenities: t.length + ' amenities',
      group: 'Group buying',
      minInterested: t + '+ interested',
      maxGroupMin: 'Min group \u2264 ' + t,
    }[e] || e
  );
};
function FiltersPanel({ f, set, cities, builders, localities, categories, amenities }) {
  let [r, a] = useState(false);
  return (
    <div className="stack16 filt">
      <div className="filt-head">
        <b>Filters</b>
      </div>
      <Toggle on={f.group} onChange={(i) => set('group', i)} label="Group buying available" />
      <Select
        label="City"
        value={f.city}
        onChange={(i) => set('city', i.target.value)}
        options={[
          {
            value: '',
            label: 'All cities',
          },
          ...(cities || []),
        ]}
      />
      {f.city && (
        <Select
          label="Locality"
          value={f.locality}
          onChange={(i) => set('locality', i.target.value)}
          options={[
            {
              value: '',
              label: 'All localities',
            },
            ...(localities || []),
          ]}
        />
      )}
      <Select
        label="Property category"
        value={f.category}
        onChange={(i) => set('category', i.target.value)}
        options={[
          {
            value: '',
            label: 'All categories',
          },
          ...(categories || []),
        ]}
      />
      <Field label="Configuration">
        <Chips
          options={['1 BHK', '2 BHK', '3 BHK', '4 BHK']}
          value={f.config}
          onChange={(i) => set('config', i)}
        />
      </Field>
      <div className="row gap8">
        <Select
          label="Min budget"
          value={f.minBudget}
          onChange={(i) => set('minBudget', i.target.value)}
          options={[
            {
              value: '',
              label: 'No min',
            },
            {
              value: '3000000',
              label: '\u20B930 L',
            },
            {
              value: '5000000',
              label: '\u20B950 L',
            },
            {
              value: '8000000',
              label: '\u20B980 L',
            },
            {
              value: '10000000',
              label: '\u20B91 Cr',
            },
          ]}
        />
        <Select
          label="Max budget"
          value={f.maxBudget}
          onChange={(i) => set('maxBudget', i.target.value)}
          options={[
            {
              value: '',
              label: 'No max',
            },
            {
              value: '5000000',
              label: '\u20B950 L',
            },
            {
              value: '10000000',
              label: '\u20B91 Cr',
            },
            {
              value: '15000000',
              label: '\u20B91.5 Cr',
            },
            {
              value: '30000000',
              label: '\u20B93 Cr',
            },
          ]}
        />
      </div>
      <Field label="Possession status">
        <Chips
          options={['Ready to move', 'Under construction']}
          value={f.status}
          onChange={(i) => set('status', i)}
        />
      </Field>
      <Field label="Bedrooms">
        <Chips
          options={[
            {
              value: '1',
              label: '1+',
            },
            {
              value: '2',
              label: '2+',
            },
            {
              value: '3',
              label: '3+',
            },
            {
              value: '4',
              label: '4+',
            },
          ]}
          value={f.beds}
          onChange={(i) => set('beds', i)}
        />
      </Field>
      <label className="check">
        <input type="checkbox" checked={f.rera} onChange={(i) => set('rera', i.target.checked)} />
        {' RERA registered only'}
      </label>
      <button className="link small" onClick={() => a(!r)}>
        {r ? 'Fewer filters' : 'More filters'}
      </button>
      {r && (
        <div className="stack16">
          <Field label="Bathrooms">
            <Chips
              options={[
                {
                  value: '2',
                  label: '2+',
                },
                {
                  value: '3',
                  label: '3+',
                },
                {
                  value: '4',
                  label: '4+',
                },
              ]}
              value={f.baths}
              onChange={(i) => set('baths', i)}
            />
          </Field>
          <Input
            label="Min built-up area (sq ft)"
            inputMode="numeric"
            value={f.minArea}
            onChange={(i) => set('minArea', i.target.value.replace(/\D/g, ''))}
          />
          <Input
            label="Min plot area (sq ft)"
            inputMode="numeric"
            value={f.minPlot}
            onChange={(i) => set('minPlot', i.target.value.replace(/\D/g, ''))}
          />
          <Select
            label="Possession by"
            value={f.possession}
            onChange={(i) => set('possession', i.target.value)}
            options={[
              {
                value: '',
                label: 'Any time',
              },
              {
                value: '2026-12',
                label: 'Dec 2026',
              },
              {
                value: '2027-06',
                label: 'Jun 2027',
              },
              {
                value: '2027-12',
                label: 'Dec 2027',
              },
              {
                value: '2028-12',
                label: 'Dec 2028',
              },
            ]}
          />
          <Select
            label="Builder"
            value={f.builder}
            onChange={(i) => set('builder', i.target.value)}
            options={[
              {
                value: '',
                label: 'All builders',
              },
              ...builders
                .filter((i) => i.verification === 'Approved')
                .map((i) => ({
                  value: i.id,
                  label: i.name,
                })),
            ]}
          />
          <Field label="Amenities">
            <Chips
              multi={true}
              options={amenities || []}
              value={f.amenities}
              onChange={(i) => set('amenities', i)}
            />
          </Field>
          <Select
            label="Buyers already interested"
            value={f.minInterested}
            onChange={(i) => set('minInterested', i.target.value)}
            options={[
              {
                value: '',
                label: 'Any',
              },
              {
                value: '5',
                label: '5+',
              },
              {
                value: '10',
                label: '10+',
              },
              {
                value: '20',
                label: '20+',
              },
            ]}
          />
          <Select
            label="Minimum group size (first tier)"
            value={f.maxGroupMin}
            onChange={(i) => set('maxGroupMin', i.target.value)}
            options={[
              {
                value: '',
                label: 'Any',
              },
              {
                value: '3',
                label: '3 or fewer',
              },
              {
                value: '5',
                label: '5 or fewer',
              },
              {
                value: '10',
                label: '10 or fewer',
              },
            ]}
          />
        </div>
      )}
    </div>
  );
}
export function PropertyDetailPage({ go: e, params }) {
  let { s: n, a, sel } = useApp(),
    i = useNav(),
    s = useIsMobile(),
    propertyId = params == null ? void 0 : params.id,
    stored = !!(n.guestHome && n.guestHome.properties && n.guestHome.properties[propertyId]),
    o = stored ? sel.prop(propertyId) : null,
    [phase, setPhase] = useState(stored ? 'ready' : 'loading'),
    [l, m] = useState(0),
    [h, c] = useState(false),
    [w, C] = useState(false),
    [x, p] = useState(false),
    [N, f] = useState(false),
    [media, setMedia] = useState([]),
    [rates, setRates] = useState(null),
    homeRef = useRef(n.guestHome);
  homeRef.current = n.guestHome;
  useEffect(() => {
    (o && a.viewed(o.id), m(0));
    if (o && n.session && n.session.fromApi && n.session.role === 'buyer') {
      recordRecentView(o.id).catch(() => undefined);
    }
  }, [propertyId, o && o.id]);
  useEffect(() => {
    let live = true;
    getCatalog()
      .then((data) => {
        if (live) setRates(data.rates || null);
      })
      .catch(() => {
        if (live) setRates(null);
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!o || !o.projectId) {
      setMedia([]);
      return undefined;
    }
    let live = true;
    getPublicMedia(o.projectId)
      .then((data) => {
        if (live) setMedia(data.media || []);
      })
      .catch(() => {
        if (live) setMedia([]);
      });
    return () => {
      live = false;
    };
  }, [o && o.projectId]);
  useEffect(() => {
    if (stored) {
      setPhase('ready');
      return undefined;
    }
    let live = true;
    setPhase('loading');
    (async () => {
      try {
        let offset = 0,
          total = 1,
          lookups = homeRef.current,
          found = false;
        while (offset < total) {
          let data = await getListings({ offset });
          if (!live) return;
          lookups = mergeLookups(lookups, data.lookups);
          a.adoptGuestHome(lookups);
          total = data.total;
          if (data.lookups.properties && data.lookups.properties[propertyId]) found = true;
          offset += data.listings.length;
          if (!data.listings.length) break;
        }
        if (live) setPhase(found ? 'ready' : 'missing');
      } catch {
        if (live) setPhase('missing');
      }
    })();
    return () => {
      live = false;
    };
  }, [propertyId]);
  if (!stored && phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Property" />
      </div>
    );
  if (!stored || !o)
    return (
      <EmptyState
        title="Property not found"
        action={<Button onClick={() => e('explore')}>Back to explore</Button>}
      />
    );
  let v = sel.proj(o.projectId),
    g = sel.builder(o.builderId),
    storedGroup = o.groupId && n.guestHome && n.guestHome.groups && n.guestHome.groups[o.groupId],
    S = storedGroup || null,
    liveGroup = S && isGroupLive(S),
    photos = (media || []).filter((item) =>
      ['Project images', 'Property images', 'Floor plans'].includes(item.kind),
    ),
    videos = (media || []).filter((item) => item.kind === 'Videos'),
    I = photos.length ? photos : [{ id: '', kind: 'empty', file_name: '' }],
    R = n.favs.includes(o.id),
    M = costBreakdown(liveGroup ? currentPrice(S) : o.price, o, rates),
    U = Object.values((n.guestHome && n.guestHome.properties) || {})
      .filter(
        (D) =>
          D.id !== o.id &&
          D.listingStatus === 'Published' &&
          (D.category === o.category || D.city === o.city),
      )
      .slice(0, 3),
    z = [
      ['Category', o.category],
      ['Configuration', o.config],
      o.beds && ['Bedrooms', o.beds],
      o.baths && ['Bathrooms', o.baths],
      o.balcony && ['Balconies', o.balcony],
      ['Built-up area', o.area.toLocaleString('en-IN') + ' sq ft'],
      o.carpet && ['Carpet area', o.carpet.toLocaleString('en-IN') + ' sq ft'],
      o.plotArea && ['Plot area', o.plotArea.toLocaleString('en-IN') + ' sq ft'],
      o.floor != null &&
        o.totalFloors && ['Floor', `${o.floor === 0 ? 'Ground' : o.floor} of ${o.totalFloors}`],
      o.facing && ['Facing', o.facing],
      o.parking && ['Parking', o.parking],
      o.furnishing && ['Furnishing', o.furnishing],
      o.survey && ['Survey no.', o.survey],
      o.landClass && ['Land classification', o.landClass],
      o.road && ['Road access', o.road],
      o.usage && ['Usage', o.usage],
      ['Status', o.status],
      ['Possession', o.possession],
      o.inventory != null && ['Available inventory', o.inventory + ' units'],
    ].filter(Boolean),
    q = I[l],
    re = () =>
      i.requireBuyer(
        () =>
          S && n.joined[S.id]
            ? e('group', {
                id: S.id,
              })
            : S
              ? c(true)
              : e('create-group', {
                  propertyId: o.id,
                }),
        'Sign in to join group buying',
      ),
    Re = (
      <>
        <Button v="emerald" block={true} icon="users" onClick={re}>
          {S ? (n.joined[S.id] ? 'View my group' : 'Join Group Buying') : 'Start a group'}
        </Button>
        <Button
          v="outline"
          block={true}
          icon="cal"
          onClick={() => i.requireBuyer(() => C(true), 'Sign in to schedule a site visit')}
        >
          Schedule Site Visit
        </Button>
        <div className="row gap8">
          <Button
            v="ghost"
            className="flex1"
            icon="chat"
            onClick={() => i.requireBuyer(() => p(true), 'Sign in to contact the builder')}
          >
            Contact Builder
          </Button>
          <Button v="ghost" className="flex1" icon="heart" onClick={() => a.toggleFav(o.id)}>
            {R ? 'Saved' : 'Save'}
          </Button>
        </div>
      </>
    );
  return (
    <div className={cx('page', s && 'has-sticky')}>
      <PageHead
        go={e}
        title={s ? null : o.title}
        crumbs={[
          {
            label: 'Explore',
            to: 'explore',
          },
          {
            label: o.city,
            to: 'explore',
            params: {
              filters: {
                city: o.city,
              },
            },
          },
          {
            label: v.name,
          },
        ]}
      />
      <div className={cx('gallery', s && 'gallery-m')}>
        <div className="gallery-main">
          {N && videos[0] ? (
            <video src={publicMediaSrc(videos[0].id)} controls={true} />
          ) : photos.length && q && q.id ? (
            <img src={publicMediaSrc(q.id)} alt={q.file_name || o.title} />
          ) : (
            <img src={defaultPropertyPhoto(o.category)} alt={o.title} />
          )}
          {s && (
            <>
              <IconButton
                n="heart"
                active={R}
                label="Save"
                className="gal-fav"
                onClick={() => a.toggleFav(o.id)}
              />
              <span className="gal-count">
                {photos.length ? l + 1 : 0}/{photos.length}
              </span>
            </>
          )}
          {!N && photos.length > 1 && (
            <>
              <button
                className="gal-nav l"
                aria-label="Previous image"
                onClick={() => m((l - 1 + photos.length) % photos.length)}
              >
                <Icon n="left" />
              </button>
              <button
                className="gal-nav r"
                aria-label="Next image"
                onClick={() => m((l + 1) % photos.length)}
              >
                <Icon n="right" />
              </button>
            </>
          )}
        </div>
        {s ? (
          <div className="dots">
            {photos.map((D, Be) => (
              <span key={D.id || Be} className={Be === l ? 'on' : ''} onClick={() => m(Be)} />
            ))}
            {videos.length > 0 && (
              <button className="chip" onClick={() => f(true)}>
                <Icon n="play" s={12} />
                Video
              </button>
            )}
          </div>
        ) : (
          <div className="gallery-thumbs">
            {photos.slice(1, 4).map((D, Be) => (
              <div
                key={D.id}
                className={cx('gthumb', l === Be + 1 && 'on')}
                onClick={() => {
                  (f(false), m(Be + 1));
                }}
              >
                <img src={publicMediaSrc(D.id)} alt={D.file_name || D.kind} />
                <span>{D.kind}</span>
              </div>
            ))}
            {videos[0] && (
              <div className="gthumb gvideo" onClick={() => f(true)}>
                <video src={publicMediaSrc(videos[0].id)} muted={true} />
                <span className="play">
                  <Icon n="play" s={20} fill="#fff" c="#fff" />
                </span>
                <span>Video tour</span>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="detail-grid">
        <div className="stack24 minw0">
          <div>
            <div className="row gap8 wrap">
              <Badge>{o.status}</Badge>
              {!v.rera.startsWith('N/A') && (
                <Badge tone="emerald" icon="shieldok">
                  RERA registered
                </Badge>
              )}
              {g.verification === 'Approved' && (
                <Badge tone="navy" icon="shieldok">
                  Verified builder
                </Badge>
              )}
              {S && isGroupLive(S) && (
                <Badge tone="emerald" icon="users">
                  Group buying live
                </Badge>
              )}
            </div>
            {s && <h1 className="m-title">{o.title}</h1>}
            <div className="muted row gap4 mt8">
              <Icon n="pin" s={15} />
              {v.name}
              {', '}
              {v.address}
            </div>
            <div className="price-row">
              <div>
                <span className="xs muted">Regular selling price</span>
                <div className="price-lg">{formatINR(o.price)}</div>
                <span className="xs muted">
                  {formatINR(Math.round(o.price / o.area))}
                  {' per sq ft \xB7 excl. charges & taxes'}
                </span>
              </div>
              {liveGroup && S.tiers.length > 0 && (
                <div className="group-price-pill">
                  <span className="xs">Group price from</span>
                  <b>{formatPrice(S.tiers[S.tiers.length - 1].price)}</b>
                  <span className="xs">
                    {'at '}
                    {maxTierTarget(S)}
                    {' verified buyers \xB7 estimate'}
                  </span>
                </div>
              )}
            </div>
            <div className="key-specs">
              {o.beds ? (
                <div>
                  <Icon n="bed" />
                  <b>{o.beds}</b>
                  <span>Beds</span>
                </div>
              ) : null}
              {o.baths ? (
                <div>
                  <Icon n="bath" />
                  <b>{o.baths}</b>
                  <span>Baths</span>
                </div>
              ) : null}
              <div>
                <Icon n="area" />
                <b>{o.area.toLocaleString('en-IN')}</b>
                <span>sq ft</span>
              </div>
              <div>
                <Icon n="key" />
                <b>{o.possession}</b>
                <span>Possession</span>
              </div>
              <div>
                <Icon n="layers" />
                <b>{o.inventory}</b>
                <span>Units left</span>
              </div>
            </div>
          </div>
          {S && (
            <Card className="group-panel">
              <div className="row between wrap gap8">
                <div>
                  <span className="eyebrow">Group buying</span>
                  <h3>{S.name}</h3>
                </div>
                <Badge>{S.status}</Badge>
              </div>
              <GroupCounts c={S.counts} small={true} />
              <div className="mt12">
                <ProgressBar
                  value={S.counts.verified}
                  max={maxTierTarget(S)}
                  marks={S.tiers.map((D) => D.n)}
                  h={10}
                />
              </div>
              <TierLadder g={S} preview={true} />
              <div className="row gap8 wrap mt12">
                <Button v="emerald" onClick={re}>
                  {n.joined[S.id] ? 'View my group' : 'Join this group'}
                </Button>
                <Button
                  v="outline"
                  onClick={() =>
                    e('group', {
                      id: S.id,
                    })
                  }
                >
                  Group details
                </Button>
                <span className="xs muted">
                  {'Closes '}
                  {formatDate(S.closing)}
                  {' \xB7 Joining is non-binding'}
                </span>
              </div>
            </Card>
          )}
          <Card>
            <h3>About this property</h3>
            <p className="muted">
              {o.desc} {v.desc}
            </p>
          </Card>
          <Card>
            <h3>Specifications</h3>
            <div className="spec-grid">
              {z.map(([D, Be]) => (
                <div key={D}>
                  <span className="xs muted">{D}</span>
                  <b className="small">{Be}</b>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <h3>Price breakdown</h3>
            <p className="xs muted">
              {S && approvedTierIndex(S) >= 0
                ? 'Based on the current builder-approved group price.'
                : 'Based on the regular price.'}
              {
                ' Uses stored listing charges and platform GST and stamp-duty rates. Verify with the builder.'
              }
            </p>
            <div className="breakdown">
              {[
                ['Base price', M.base],
                ['Additional charges (parking, club, other)', M.charges],
                [
                  `GST (${(M.gstRate * 100).toFixed(2).replace(/\.00$/, '')}%${M.gstRate ? ', under construction' : ', ready to move'})`,
                  M.gst,
                ],
                [
                  `Stamp duty & registration (${((M.stampRate || 0) * 100).toFixed(2).replace(/\.00$/, '')}%)`,
                  M.stamp,
                ],
              ].map(([D, Be]) => (
                <div key={D} className="row between">
                  <span className="muted small">{D}</span>
                  <span>{formatINR(Be)}</span>
                </div>
              ))}
              <div className="row between total">
                <b>Estimated total cost</b>
                <b>{formatINR(M.total)}</b>
              </div>
            </div>
          </Card>
          <Card>
            <h3>Amenities</h3>
            <div className="amen-grid">
              {(v.amenities || []).map((D) => (
                <span key={D}>
                  <Icon n="check" s={14} c="var(--emerald)" />
                  {D}
                </span>
              ))}
            </div>
          </Card>
          <Card>
            <h3>Location</h3>
            <div className="spec-grid">
              <div>
                <span className="xs muted">Locality</span>
                <b className="small">{o.locality}</b>
              </div>
              <div>
                <span className="xs muted">City</span>
                <b className="small">{o.city}</b>
              </div>
              {v.address && (
                <div>
                  <span className="xs muted">Address</span>
                  <b className="small">{v.address}</b>
                </div>
              )}
            </div>
          </Card>
          <Card>
            <h3>{'Builder & RERA'}</h3>
            <div className="row gap12 mt8">
              <Avatar name={g.name} size={48} tone={g.logoTone} />
              <div className="flex1">
                <b>{g.name}</b>
                <div className="xs muted">
                  {'Since '}
                  {g.since}
                  {' \xB7 '}
                  {g.projectsDelivered}
                  {' projects delivered \xB7 '}
                  {g.city}
                </div>
              </div>
              <Badge>{g.verification === 'Approved' ? 'Verified' : g.verification}</Badge>
            </div>
            <div className="spec-grid mt16">
              <div>
                <span className="xs muted">RERA no.</span>
                <b className="small">{v.rera}</b>
              </div>
              <div>
                <span className="xs muted">Total units</span>
                <b className="small">{v.totalUnits}</b>
              </div>
              <div>
                <span className="xs muted">Available units</span>
                <b className="small">{v.availableUnits}</b>
              </div>
              <div>
                <span className="xs muted">Construction</span>
                <b className="small">{v.construction}</b>
              </div>
            </div>
            <p className="xs muted mt8">
              Verify RERA details on your state's official RERA portal. Ekatra does not guarantee
              title or construction quality.
            </p>
          </Card>
          <div>
            <SectionHead title="Similar properties" />
            <div className={s ? 'stack16' : 'grid3'}>
              {U.map((D) => (
                <PropertyCard key={D.id} p={D} go={e} />
              ))}
            </div>
          </div>
        </div>
        {!s && (
          <aside className="sticky-actions">
            <Card>
              <div className="xs muted">Starting from</div>
              <div className="price-lg">
                {formatPrice(liveGroup && approvedTierIndex(S) >= 0 ? currentPrice(S) : o.price)}
              </div>
              {liveGroup && approvedTierIndex(S) >= 0 && (
                <div className="xs text-emerald mb12">
                  {'Builder-approved group price \xB7 regular '}
                  {formatPrice(o.price)}
                </div>
              )}
              <div className="stack8">{Re}</div>
              <button className="link small mt12" onClick={() => a.toggleCompare(o.id)}>
                {n.compare.includes(o.id) ? '\u2713 Added to compare' : '+ Add to compare'}
              </button>
            </Card>
            <Notice tone="info">
              Joining a group is free and non-binding. No payment is collected to join.
            </Notice>
          </aside>
        )}
      </div>
      {s && (
        <div className="sticky-cta">
          <div>
            <span className="xs muted">{liveGroup ? 'Group from' : 'Price'}</span>
            <b>{formatPrice(liveGroup && S.tiers.length ? S.tiers[S.tiers.length - 1].price : o.price)}</b>
          </div>
          <IconButton
            n="cal"
            label="Schedule visit"
            onClick={() => i.requireBuyer(() => C(true))}
          />
          <IconButton
            n="chat"
            label="Contact builder"
            onClick={() => i.requireBuyer(() => p(true))}
          />
          <Button v="emerald" onClick={re}>
            {S ? (n.joined[S.id] ? 'My group' : 'Join group') : 'Start group'}
          </Button>
        </div>
      )}
      {S && <JoinGroupModal open={h} onClose={() => c(false)} g={S} go={e} />}
      <SiteVisitModal open={w} onClose={() => C(false)} propertyId={o.id} />
      <ContactBuilderModal open={x} onClose={() => p(false)} p={o} />
    </div>
  );
}
function SiteVisitModal({ open: e, onClose: t, propertyId, reschedule }) {
  let { s: a, a: i, sel } = useApp(),
    [o, l] = useState(propertyId || a.favs[0] || ''),
    [m, h] = useState(''),
    [c, w] = useState(''),
    [C, x] = useState(false),
    [busy, setBusy] = useState(false),
    [key, setKey] = useState(''),
    [listings, setListings] = useState([]),
    homeRef = useRef(a.guestHome);
  homeRef.current = a.guestHome;
  useEffect(() => {
    if (!e) return;
    x(false);
    h('');
    w('');
    setBusy(false);
    propertyId && l(propertyId);
    setKey(crypto.randomUUID());
  }, [e]);
  useEffect(() => {
    if (!e || propertyId || reschedule) return undefined;
    let live = true;
    (async () => {
      try {
        let offset = 0,
          total = 1,
          rows = [],
          bag = homeRef.current;
        while (offset < total) {
          let data = await getListings({ offset });
          if (!live) return;
          bag = mergeLookups(bag, data.lookups);
          rows = rows.concat(data.listings || []);
          total = data.total || 0;
          offset += (data.listings || []).length;
          if (!(data.listings || []).length) break;
        }
        i.adoptGuestHome(bag);
        setListings(rows);
        if (!propertyId && rows[0]) l(rows[0].id);
      } catch {
        if (live) setListings([]);
      }
    })();
    return () => {
      live = false;
    };
  }, [e, propertyId, reschedule]);
  let start = new Date();
  start.setHours(12, 0, 0, 0);
  let p = Array.from({ length: 10 }, (g, S) => {
      let I = new Date(start);
      I.setDate(start.getDate() + S);
      let month = String(I.getMonth() + 1).padStart(2, '0');
      let day = String(I.getDate()).padStart(2, '0');
      return `${I.getFullYear()}-${month}-${day}`;
    }),
    held = a.visits
      .filter(
        (g) =>
          g.propertyId === o &&
          g.date === m &&
          g.id !== reschedule &&
          ['Requested', 'Confirmed', 'Rescheduled'].includes(g.status),
      )
      .map((g) => g.slot),
    f = ['10:30 AM', '11:30 AM', '12:00 PM', '03:00 PM', '04:00 PM', '05:00 PM'];
  return (
    <Modal
      open={e}
      onClose={t}
      title={reschedule ? 'Reschedule site visit' : 'Schedule a site visit'}
      footer={
        C ? (
          <Button onClick={t}>Done</Button>
        ) : (
          <>
            <Button v="ghost" onClick={t}>
              Cancel
            </Button>
            <Button
              disabled={!m || !c || busy}
              onClick={() => {
                if (busy) return;
                setBusy(true);
                let pending = reschedule
                  ? i.setVisit(reschedule, {
                      date: m,
                      slot: c,
                      status: 'Rescheduled',
                    })
                  : i.requestVisit(o, m, c, key);
                Promise.resolve(pending)
                  .then(() => x(true))
                  .catch(() => setBusy(false));
              }}
            >
              {reschedule ? 'Confirm new slot' : 'Request visit'}
            </Button>
          </>
        )
      }
    >
      {C ? (
        <div className="success-block">
          <span className="success-ic">
            <Icon n="check" s={28} w={2.4} />
          </span>
          <h3>{reschedule ? 'Visit rescheduled' : 'Visit requested'}</h3>
          <p className="muted">
            {formatDate(m)}
            {' at '}
            {c}. The builder will confirm the slot; you'll get a notification.
          </p>
        </div>
      ) : (
        <div className="stack16">
          {!propertyId && !reschedule && (
            <Select
              label="Property"
              value={o}
              onChange={(g) => l(g.target.value)}
              options={listings.map((g) => ({
                value: g.id,
                label: `${g.title} \u2014 ${(sel.proj(g.projectId) || {}).name || ''}`,
              }))}
            />
          )}
          <Field label="Preferred date">
            <div className="date-strip">
              {p.map((g) => {
                let S = new Date(`${g}T12:00:00`),
                  I = S.getDay() === 0;
                return (
                  <button
                    key={g}
                    disabled={I}
                    className={cx('date-pill', m === g && 'on')}
                    onClick={() => {
                      (h(g), w(''));
                    }}
                  >
                    <span>
                      {S.toLocaleString('en', {
                        weekday: 'short',
                      })}
                    </span>
                    <b>{S.getDate()}</b>
                    <span>
                      {S.toLocaleString('en', {
                        month: 'short',
                      })}
                    </span>
                  </button>
                );
              })}
            </div>
            <span className="field-hint">Sundays unavailable for this project.</span>
          </Field>
          {m && (
            <Field label="Available time slots">
              <div className="slot-grid">
                {f.map((g) => {
                  let S = held.includes(g);
                  return (
                    <button
                      key={g}
                      disabled={S}
                      className={cx('slot', c === g && 'on')}
                      onClick={() => w(g)}
                    >
                      {g}
                      {S && <em>Booked</em>}
                    </button>
                  );
                })}
              </div>
            </Field>
          )}
        </div>
      )}
    </Modal>
  );
}
function ContactBuilderModal({ open: e, onClose: t, p: n }) {
  let { a: r, s: app, toast } = useApp(),
    live = !!(app.session && app.session.fromApi && app.session.role === 'buyer'),
    [a, i] = useState(''),
    [s, o] = useState(''),
    [busy, setBusy] = useState(false),
    [saveKey, setSaveKey] = useState('');
  useEffect(() => {
    if (!e) return;
    setSaveKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 24)
        : `enquiry${Date.now()}`,
    );
  }, [e]);
  return (
    <Modal
      open={e}
      onClose={t}
      title="Contact builder"
      sub={n.title}
      footer={
        <>
          <Button v="ghost" onClick={t} disabled={busy}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              let message = a.trim();
              if (message.length < 8) {
                o('Please write a short message (8+ characters)');
                return;
              }
              if (!live) {
                r.enquire(n.id, a);
                i('');
                t();
                return;
              }
              if (busy) return;
              setBusy(true);
              createEnquiry(n.id, message, saveKey)
                .then(() => {
                  i('');
                  t();
                  toast('Enquiry sent to the builder');
                })
                .catch((err) => {
                  o((err && err.message) || 'Could not send the enquiry');
                })
                .finally(() => setBusy(false));
            }}
          >
            Send enquiry
          </Button>
        </>
      }
    >
      <div className="chips mb12">
        {[
          'Is the price negotiable?',
          'Home-loan tie-ups?',
          'Floor plans for other units',
          'Expected possession timeline',
        ].map((l) => (
          <button
            key={l}
            className="chip"
            onClick={() => {
              (i(l), o(''));
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <Textarea
        label="Your message"
        value={a}
        error={s}
        maxLength={500}
        onChange={(l) => {
          (i(l.target.value), o(''));
        }}
      />
      <p className="xs muted">
        Your name and verified phone are shared with the builder only for this enquiry.
      </p>
    </Modal>
  );
}
export function ComparePage({ go: e }) {
  let { s: t, a: n, sel } = useApp(),
    a = useIsMobile(),
    [cards, setCards] = useState(null),
    [picks, setPicks] = useState([]),
    [s, o] = useState(false),
    homeRef = useRef(t.guestHome);
  homeRef.current = t.guestHome;
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        let stored = await getCompareCards();
        if (!live) return;
        if (stored) {
          n.adoptGuestHome(mergeLookups(homeRef.current, stored.lookups));
          setCards(stored.listings || []);
          return;
        }
        let offset = 0,
          total = 1,
          rows = [],
          bag = homeRef.current;
        while (offset < total) {
          let data = await getListings({ offset });
          if (!live) return;
          bag = mergeLookups(bag, data.lookups);
          rows = rows.concat(data.listings || []);
          total = data.total || 0;
          offset += (data.listings || []).length;
          if (!(data.listings || []).length) break;
        }
        n.adoptGuestHome(bag);
        setPicks(rows);
        setCards(rows.filter((row) => t.compare.includes(row.id)));
      } catch {
        if (live) setCards([]);
      }
    })();
    return () => {
      live = false;
    };
  }, [t.compare.join(',')]);
  useEffect(() => {
    if (!s) return undefined;
    let live = true;
    (async () => {
      try {
        let offset = 0,
          total = 1,
          rows = [],
          bag = homeRef.current;
        while (offset < total) {
          let data = await getListings({ offset });
          if (!live) return;
          bag = mergeLookups(bag, data.lookups);
          rows = rows.concat(data.listings || []);
          total = data.total || 0;
          offset += (data.listings || []).length;
          if (!(data.listings || []).length) break;
        }
        n.adoptGuestHome(bag);
        setPicks(rows);
      } catch {
        if (live) setPicks([]);
      }
    })();
    return () => {
      live = false;
    };
  }, [s]);
  let i = cards || [];
  if (cards === null)
    return (
      <div className="page">
        <PageHead go={e} title="Compare properties" />
      </div>
    );
  if (!i.length)
    return (
      <div className="page">
        <PageHead
          go={e}
          title="Compare properties"
          crumbs={[
            {
              label: 'Explore',
              to: 'explore',
            },
            {
              label: 'Compare',
            },
          ]}
        />
        <EmptyState
          icon="columns"
          title="Nothing to compare yet"
          sub="Add up to four properties from Explore."
          action={<Button onClick={() => e('explore')}>Explore properties</Button>}
        />
      </div>
    );
  let l = [
      ['Price', (h) => formatPrice(h.price)],
      ['Area', (h) => h.area.toLocaleString('en-IN') + ' sq ft'],
      ['Price / sq ft', (h) => formatINR(Math.round(h.price / h.area))],
      ['Location', (h) => `${h.locality}, ${h.city}`],
      ['Builder', (h) => (sel.builder(h.builderId) || {}).name || ''],
      ['Possession', (h) => `${h.possession || (sel.proj(h.projectId) || {}).possession || ''} \xB7 ${h.status}`],
      [
        'Amenities',
        (h) => ((sel.proj(h.projectId) || {}).amenities || []).length + ' amenities',
      ],
      ['RERA', (h) => (sel.proj(h.projectId) || {}).rera || ''],
      [
        'Group discount (max, est.)',
        (h) => {
          let c = h.groupId && sel.group(h.groupId);
          return c && c.tiers.length ? (
            <span className="text-emerald">
              {formatPrice(maxSaving(c))}
              {' ('}
              {((maxSaving(c) / c.regular) * 100).toFixed(1)}%)
            </span>
          ) : (
            '\u2014'
          );
        },
      ],
      [
        'Group progress',
        (h) => {
          let c = h.groupId && sel.group(h.groupId);
          return c ? (
            <div
              style={{
                minWidth: 110,
              }}
            >
              <div className="xs">
                {c.counts.verified}/{maxTierTarget(c)}
                {' verified'}
              </div>
              <ProgressBar value={c.counts.verified} max={maxTierTarget(c)} h={5} />
            </div>
          ) : (
            '\u2014'
          );
        },
      ],
    ],
    m = {
      'Price / sq ft': Math.min(...i.map((h) => h.price / h.area)),
    };
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Compare properties"
        sub={`${i.length} of 4 selected`}
        crumbs={[
          {
            label: 'Explore',
            to: 'explore',
          },
          {
            label: 'Compare',
          },
        ]}
        actions={
          i.length < 4 && (
            <Button v="outline" icon="plus" onClick={() => o(true)}>
              Add property
            </Button>
          )
        }
      />
      <div className="compare-wrap">
        <table className="compare">
          <thead>
            <tr>
              <th />
              {i.map((h) => (
                <th key={h.id}>
                  <div className="cmp-head">
                    <PropertyImage p={h} className="cmp-img" />
                    <b
                      onClick={() =>
                        e('property', {
                          id: h.id,
                        })
                      }
                    >
                      {h.title}
                    </b>
                    <button className="link xs" onClick={() => n.toggleCompare(h.id)}>
                      Remove
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {l.map(([h, c]) => (
              <tr key={h}>
                <td className="cmp-l">{h}</td>
                {i.map((w) => (
                  <td
                    key={w.id}
                    className={
                      h === 'Price / sq ft' && w.price / w.area === m[h] && i.length > 1
                        ? 'best'
                        : ''
                    }
                  >
                    {c(w)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {a && <p className="xs muted center">Swipe the table sideways to see all columns.</p>}
      <Modal open={s} onClose={() => o(false)} title="Add to comparison">
        <div className="stack8">
          {picks
            .filter((h) => !t.compare.includes(h.id) && !i.some((row) => row.id === h.id))
            .map((h) => (
              <button
                key={h.id}
                className="acct"
                onClick={() => {
                  (n.toggleCompare(h.id), o(false));
                }}
              >
                <PropertyImage p={h} className="fav-img" />
                <div>
                  <b className="small">{h.title}</b>
                  <span className="xs muted">
                    {h.locality}
                    {' \xB7 '}
                    {formatPrice(h.price)}
                  </span>
                </div>
                <Icon n="plus" s={16} />
              </button>
            ))}
        </div>
      </Modal>
    </div>
  );
}
export function SavedPage({ go: e }) {
  let { s: t, a: n } = useApp(),
    a = useIsMobile(),
    [cards, setCards] = useState(null),
    homeRef = useRef(t.guestHome);
  homeRef.current = t.guestHome;
  useEffect(() => {
    let live = true;
    getSavedCards()
      .then((data) => {
        if (!live) return;
        n.adoptGuestHome(mergeLookups(homeRef.current, data.lookups));
        setCards(data.listings || []);
      })
      .catch(() => {
        if (live) setCards([]);
      });
    return () => {
      live = false;
    };
  }, []);
  let i = cards || [];
  if (cards === null)
    return (
      <div className="page">
        <PageHead go={e} title="Saved properties" />
      </div>
    );
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Saved properties"
        sub={`${i.length} shortlisted`}
        crumbs={[
          {
            label: 'Dashboard',
            to: 'dashboard',
          },
          {
            label: 'Saved',
          },
        ]}
        actions={
          i.length > 1 && (
            <Button
              v="outline"
              icon="columns"
              onClick={() => {
                (i.slice(0, 4).forEach((s) => {
                  !t.compare.includes(s.id) && t.compare.length < 4 && n.toggleCompare(s.id);
                }),
                  e('compare'));
              }}
            >
              Compare saved
            </Button>
          )
        }
      />
      {i.length ? (
        <div className={a ? 'stack16' : 'grid3'}>
          {i.map((s) => (
            <PropertyCard key={s.id} p={s} go={e} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon="heart"
          title="No saved properties"
          sub="Tap the heart on any property to shortlist it."
          action={<Button onClick={() => e('explore')}>Explore</Button>}
        />
      )}
    </div>
  );
}
export function VisitsPage({ go: e }) {
  let { s: t, a: n, sel } = useApp(),
    a = sel.me(),
    [i, s] = useState(false),
    [o, l] = useState(null),
    [m, h] = useState(null),
    [c, w] = useState('upcoming'),
    buyerKey = a && (a.refId || a.id),
    C = t.visits.filter((p) => p.buyerId === buyerKey),
    x = C.filter((p) =>
      c === 'upcoming'
        ? ['Requested', 'Confirmed', 'Rescheduled'].includes(p.status)
        : ['Cancelled', 'Completed'].includes(p.status),
    );
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Site visits"
        crumbs={[
          {
            label: 'Dashboard',
            to: 'dashboard',
          },
          {
            label: 'Site visits',
          },
        ]}
        actions={
          <Button icon="plus" onClick={() => s(true)}>
            Schedule visit
          </Button>
        }
      />
      <Tabs
        tabs={[
          {
            value: 'upcoming',
            label: 'Upcoming',
            count: C.filter((p) => ['Requested', 'Confirmed', 'Rescheduled'].includes(p.status))
              .length,
          },
          {
            value: 'past',
            label: 'Past & cancelled',
          },
        ]}
        value={c}
        onChange={w}
      />
      <div className="stack12 mt16">
        {x.map((p) => {
          let N = sel.prop(p.propertyId);
          return (
            <Card key={p.id}>
              <div className="row gap16 wrap">
                <div className="date-box lg">
                  <b>{new Date(p.date).getDate()}</b>
                  <span>
                    {new Date(p.date).toLocaleString('en', {
                      month: 'short',
                    })}
                  </span>
                </div>
                <div className="flex1">
                  <b>
                    {p.projectName || (N && sel.proj(N.projectId).name) || ''}
                    {' \xB7 '}
                    {p.propertyTitle || (N && N.title) || ''}
                  </b>
                  <div className="small muted">
                    {p.slot}
                    {' \xB7 '}
                    {p.locality || (N && N.locality) || ''}
                    {', '}
                    {p.city || (N && N.city) || ''}
                    {p.note && ' \xB7 ' + p.note}
                  </div>
                  {p.status === 'Confirmed' && (
                    <div className="xs text-emerald mt4">
                      {'Confirmed by '}
                      {p.builderName || (N && sel.builder(N.builderId).name) || ''}. Carry a photo ID.
                    </div>
                  )}
                  {p.status === 'Requested' && (
                    <div className="xs text-amber mt4">Waiting for builder confirmation</div>
                  )}
                </div>
                <Badge>{p.status}</Badge>
                {c === 'upcoming' && (
                  <div className="row gap8">
                    <Button v="outline" size="sm" onClick={() => l(p)}>
                      Reschedule
                    </Button>
                    <Button v="ghost" size="sm" onClick={() => h(p)}>
                      Cancel
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
        {!x.length && (
          <EmptyState
            icon="cal"
            title={c === 'upcoming' ? 'No upcoming visits' : 'No past visits'}
            action={c === 'upcoming' && <Button onClick={() => s(true)}>Schedule one</Button>}
          />
        )}
      </div>
      <SiteVisitModal open={i} onClose={() => s(false)} />
      {o && (
        <SiteVisitModal
          open={!!o}
          onClose={() => l(null)}
          propertyId={o.propertyId}
          reschedule={o.id}
        />
      )}
      <ConfirmDialog
        open={!!m}
        onClose={() => h(null)}
        title="Cancel this site visit?"
        body="The builder will be notified. You can schedule a new visit anytime."
        confirmLabel="Cancel visit"
        tone="danger"
        onConfirm={() => {
          Promise.resolve(
            n.setVisit(m.id, {
              status: 'Cancelled',
            }),
          ).catch(() => {});
        }}
      />
    </div>
  );
}
export function BookingsPage({ go: e }) {
  let { s: t, sel } = useApp(),
    a = sel.me(),
    fromApi = !!(t.session && t.session.fromApi && t.session.role === 'buyer'),
    [remote, setRemote] = useState(null),
    [docs, setDocs] = useState([]),
    [phase, setPhase] = useState(fromApi ? 'loading' : 'ready');
  useEffect(() => {
    if (!fromApi) return undefined;
    let current = true;
    getBookings()
      .then((data) => {
        if (!current) return;
        setRemote(data.bookings || []);
        setDocs(data.documents || []);
        setPhase('ready');
      })
      .catch(() => {
        if (!current) return;
        setPhase('failed');
      });
    return () => {
      current = false;
    };
  }, [fromApi]);
  let m = fromApi ? (remote || []).map((row) => asAppBooking(row, a && a.id)) : [];
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Bookings & documents"
        crumbs={[
          {
            label: 'Dashboard',
            to: 'dashboard',
          },
          {
            label: 'Bookings',
          },
        ]}
      />
      <div className="stack16">
        {phase === 'loading' ? null : phase === 'failed' ? (
          <p className="xs muted">Bookings could not be loaded.</p>
        ) : m.map((c) => {
          let w = c.propertyTitle ? { title: c.propertyTitle } : sel.prop(c.propertyId),
            C = c.groupName ? { name: c.groupName } : sel.group(c.groupId),
            projectName = c.projectName || ((sel.proj(w.projectId) || {}).name),
            builderName = c.builderName || ((sel.builder(w.builderId) || {}).name);
          return (
            <Card key={c.id}>
              <div className="row between wrap gap8">
                <div>
                  <span className="eyebrow">
                    {'Booking request \xB7 '}
                    {formatDate(c.date)}
                  </span>
                  <h3>
                    {w.title}
                    {' \xB7 Unit '}
                    {c.unit}
                  </h3>
                  <div className="small muted">
                    {projectName}
                    {' \xB7 Group: '}
                    {C == null ? void 0 : C.name}
                  </div>
                </div>
                <div className="right">
                  <div className="price">{formatPrice(c.price)}</div>
                  <Badge>{c.status}</Badge>
                </div>
              </div>
              <div className="timeline">
                {c.steps.map((x, p) => (
                  <div key={x} className={cx('tl', p < c.step && 'done', p === c.step && 'cur')}>
                    <span />
                    <em>{x}</em>
                  </div>
                ))}
              </div>
              <div className="row gap8 wrap">
                {c.step === 0 && (
                  <span className="small muted">
                    {'Waiting for '}
                    {builderName}
                    {' to accept your request.'}
                  </span>
                )}
                {c.step === 1 && (
                  <span className="small muted">
                    Builder will share the agreement for sale for review.
                  </span>
                )}
                <Button
                  v="ghost"
                  size="sm"
                  onClick={() =>
                    e('group', {
                      id: c.groupId,
                    })
                  }
                >
                  View group
                </Button>
              </div>
            </Card>
          );
        })}
        {phase === 'ready' && !m.length && (
          <EmptyState
            icon="file"
            title="No bookings yet"
            sub="Accept a builder-confirmed group offer to request a booking."
            action={<Button onClick={() => e('groups')}>Browse groups</Button>}
          />
        )}
      </div>
      <SectionHead title="Documents" />
      {docs.length ? (
        <div className="stack8">
          {docs.map((doc) => (
            <Card key={doc.id}>
              <div className="row between gap8">
                <div>
                  <b className="small">{doc.file_name || doc.kind}</b>
                  <div className="xs muted">
                    {doc.kind}
                    {' · '}
                    {doc.property_title || doc.project_name}
                  </div>
                </div>
                <Button
                  v="outline"
                  size="sm"
                  onClick={() => window.open(publicMediaSrc(doc.id), '_blank', 'noopener')}
                >
                  Open
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <p className="xs muted">No documents stored yet.</p>
      )}
    </div>
  );
}
export function ProfilePage({ go: e }) {
  var f, v;
  let { s: t, a: n, sel } = useApp(),
    a = sel.me(),
    i = useIsMobile(),
    [s, o] = useState({
      name: a.name,
      phone: a.phone,
      city: a.city,
      cities: a.cities || [],
      prefs: a.prefs || [],
      min: ((f = a.budget) == null ? void 0 : f[0]) || 5e6,
      max: ((v = a.budget) == null ? void 0 : v[1]) || 1e7,
    }),
    [l, m] = useState(
      a.notifications || {
        email: true,
        sms: true,
        whatsapp: true,
        tiers: true,
        visits: true,
        marketing: false,
      },
    ),
    [h, c] = useState(false),
    [w, C] = useState(null),
    [x, p] = useState(true),
    [pw, setPw] = useState({
      current: '',
      next: '',
      confirm: '',
    }),
    [pwErr, setPwErr] = useState(''),
    [pwBusy, setPwBusy] = useState(false),
    [pendingPhone, setPendingPhone] = useState(''),
    [phoneCode, setPhoneCode] = useState(''),
    [phoneErr, setPhoneErr] = useState(''),
    [phoneBusy, setPhoneBusy] = useState(false),
    [photoFailed, setPhotoFailed] = useState(false),
    [cities, setCities] = useState([]),
    [prefTypes, setPrefTypes] = useState([]),
    { toast } = useApp();
  useEffect(() => {
    let live = true;
    getCatalog()
      .then((data) => {
        if (!live) return;
        setCities(data.cities || []);
        setPrefTypes((data.categories || []).map((item) => item.name));
      })
      .catch(() => {
        if (!live) return;
        setCities([]);
        setPrefTypes([]);
      });
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Profile"
        crumbs={[
          {
            label: 'Dashboard',
            to: 'dashboard',
          },
          {
            label: 'Profile',
          },
        ]}
      />
      {i && (
        <div className="m-menu card">
          {[
            ['file', 'Bookings & documents', 'bookings'],
            ['cal', 'Site visits', 'visits'],
            ['columns', 'Compare', 'compare'],
            ['bell', 'Notifications', 'notifications'],
            ['chat', 'Contact support', 'contact'],
          ].map(([g, S, I]) => (
            <button key={I} onClick={() => e(I)}>
              <Icon n={g} s={18} />
              <span>{S}</span>
              <Icon n="right" s={16} />
            </button>
          ))}
          <button
            onClick={() => {
              (n.logout(), e('home'));
            }}
            className="text-red"
          >
            <Icon n="logout" s={18} />
            <span>Sign out</span>
          </button>
        </div>
      )}
      <div className="grid-side">
        <Card>
          <div className="profile-head">
            <Avatar name={s.name} size={72} />
            <div>
              <h3>{s.name}</h3>
              <div className="small muted">{a.email}</div>
              <Badge tone="emerald" icon="shieldok">
                Verified
              </Badge>
            </div>
          </div>
          {(w || (a.photo && !photoFailed)) && (
            <img
              src={w || `${apiBaseUrl}/account/photo`}
              alt="Profile preview"
              className="photo-prev"
              onError={() => setPhotoFailed(true)}
            />
          )}
          <label className="btn btn-outline btn-sm">
            <Icon n="upload" s={15} />
            Change photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden={true}
              onChange={(g) => {
                let S = g.target.files && g.target.files[0];
                g.target.value = '';
                if (!S) return;
                let I = new FileReader();
                I.onload = () => C(I.result);
                I.readAsDataURL(S);
                if (!a.fromApi) return;
                uploadPhoto(S)
                  .then((account) => {
                    setPhotoFailed(false);
                    n.adoptSession(account);
                  })
                  .catch((err) => {
                    C(null);
                    toast((err && err.message) || 'Could not save the photo', 'err');
                  });
              }}
            />
          </label>
          <p className="xs muted mt8">
            {a.fromApi
              ? 'Saved with your account. A new photo appears after it is prepared.'
              : 'Preview only — stored in this browser session.'}
          </p>
        </Card>
        <div className="stack16">
          <Card>
            <h3>Personal information</h3>
            <div className="grid2 mt12">
              <Input
                label="Full name"
                value={s.name}
                onChange={(g) =>
                  o({
                    ...s,
                    name: g.target.value,
                  })
                }
              />
              <Input
                label="Mobile number"
                value={s.phone}
                onChange={(g) =>
                  o({
                    ...s,
                    phone: g.target.value,
                  })
                }
              />
              <Input
                label="Email"
                value={a.email}
                disabled={true}
                hint="Contact support to change your email"
              />
              <Select
                label="Current city"
                value={s.city}
                onChange={(g) =>
                  o({
                    ...s,
                    city: g.target.value,
                  })
                }
                options={cities}
              />
            </div>
          </Card>
          <Card>
            <h3>Property preferences</h3>
            <div className="stack16 mt12">
              <Field label="Preferred cities">
                <Chips
                  multi={true}
                  options={cities}
                  value={s.cities}
                  onChange={(g) =>
                    o({
                      ...s,
                      cities: g,
                    })
                  }
                />
              </Field>
              <Field label="Preferred property types">
                <Chips
                  multi={true}
                  options={prefTypes}
                  value={s.prefs}
                  onChange={(g) =>
                    o({
                      ...s,
                      prefs: g,
                    })
                  }
                />
              </Field>
              <Field label={`Budget range: ${formatPrice(s.min)} \u2013 ${formatPrice(s.max)}`}>
                <div className="row gap12">
                  <input
                    type="range"
                    min="2000000"
                    max="30000000"
                    step="500000"
                    value={s.min}
                    onChange={(g) =>
                      o({
                        ...s,
                        min: Math.min(+g.target.value, s.max),
                      })
                    }
                    className="range"
                    aria-label="Minimum budget"
                  />
                  <input
                    type="range"
                    min="2000000"
                    max="50000000"
                    step="500000"
                    value={s.max}
                    onChange={(g) =>
                      o({
                        ...s,
                        max: Math.max(+g.target.value, s.min),
                      })
                    }
                    className="range"
                    aria-label="Maximum budget"
                  />
                </div>
              </Field>
            </div>
          </Card>
          <Card>
            <h3>Notification preferences</h3>
            <div className="stack12 mt12">
              {[
                ['email', 'Email'],
                ['sms', 'SMS'],
                ['whatsapp', 'WhatsApp'],
                ['tiers', 'Group tier & offer updates'],
                ['visits', 'Site visit reminders'],
                ['marketing', 'New project recommendations'],
              ].map(([g, S]) => (
                <div key={g} className="row between">
                  <span className="small">{S}</span>
                  <Toggle
                    on={l[g]}
                    onChange={(I) =>
                      m({
                        ...l,
                        [g]: I,
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <h3>Account security</h3>
            <div className="row between mt12 wrap gap8">
              <div>
                <b className="small">Password</b>
                <div className="xs muted">
                  {a.fromApi
                    ? a.hasPassword
                      ? a.passwordChangedAt
                        ? 'Last changed ' + formatDate(a.passwordChangedAt)
                        : 'Not changed yet'
                      : 'This account signs in with Google'
                    : 'Sign in to change the stored password'}
                </div>
              </div>
              <Button
                v="outline"
                size="sm"
                disabled={a.fromApi && !a.hasPassword}
                onClick={() => {
                  setPwErr('');
                  c(true);
                }}
              >
                Change password
              </Button>
            </div>
            <div className="row between mt12">
              <div>
                <b className="small">Two-step verification (SMS)</b>
                <div className="xs muted">Not connected</div>
              </div>
              <Toggle
                on={x}
                onChange={(g) => {
                  (p(g),
                    toast(
                      g ? 'Two-step verification is not connected' : 'Two-step verification off',
                      'info',
                    ));
                }}
              />
            </div>
          </Card>
          <div className="row gap8 end">
              <Button
              onClick={async () => {
                let phoneDigits = (value) => (value || '').replace(/\D/g, '');
                let phoneChanged = phoneDigits(s.phone) !== phoneDigits(a.phone);
                if (!a.fromApi) {
                  n.updateProfile({
                    name: s.name,
                    phone: s.phone,
                    city: s.city,
                    cities: s.cities,
                    prefs: s.prefs,
                    budget: [s.min, s.max],
                  });
                  return;
                }
                try {
                  n.adoptSession(
                    await updateAccount({
                      name: s.name,
                      phone: phoneChanged ? a.phone : s.phone,
                      city: s.city,
                      cities: s.cities,
                      prefs: s.prefs,
                      budget_min: s.min,
                      budget_max: s.max,
                      notifications: l,
                    }),
                  );
                  if (phoneChanged) {
                    setPhoneCode('');
                    setPhoneErr('');
                    setPendingPhone(s.phone);
                    toast('Enter the code to confirm your new mobile number', 'info');
                    return;
                  }
                  toast('Profile updated');
                } catch (err) {
                  toast(err.message || 'Could not save the profile', 'err');
                }
              }}
            >
              Save changes
            </Button>
          </div>
        </div>
      </div>
      <Modal
        open={!!pendingPhone}
        onClose={() => {
          if (phoneBusy) return;
          o({
            ...s,
            phone: a.phone,
          });
          setPendingPhone('');
        }}
        title="Confirm your new mobile number"
        footer={
          <>
            <Button
              v="ghost"
              onClick={() => {
                if (phoneBusy) return;
                o({
                  ...s,
                  phone: a.phone,
                });
                setPendingPhone('');
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={phoneBusy || phoneCode.trim().length < 4}
              onClick={async () => {
                if (phoneBusy) return;
                setPhoneBusy(true);
                setPhoneErr('');
                try {
                  n.adoptSession(
                    await verifyMobileOtp({
                      purpose: 'change_phone',
                      phone: pendingPhone,
                      code: phoneCode.trim(),
                    }),
                  );
                  o({
                    ...s,
                    phone: pendingPhone,
                  });
                  setPendingPhone('');
                  toast('Mobile number updated');
                } catch (err) {
                  setPhoneErr((err && err.message) || 'That code is incorrect.');
                } finally {
                  setPhoneBusy(false);
                }
              }}
            >
              Confirm number
            </Button>
          </>
        }
      >
        <div className="stack12">
          <p className="small muted">
            Enter the code sent by SMS. Your current number stays verified until this code matches.
          </p>
          <Input
            label="Code"
            value={phoneCode}
            onChange={(g) => {
              setPhoneCode(g.target.value);
              setPhoneErr('');
            }}
          />
          {phoneErr && (
            <div className="form-err">
              <Icon n="alert" s={15} />
              {phoneErr}
            </div>
          )}
        </div>
      </Modal>
      <Modal
        open={h}
        onClose={() => c(false)}
        title="Change password"
        footer={
          <>
            <Button v="ghost" onClick={() => c(false)}>
              Cancel
            </Button>
            <Button
              disabled={pwBusy}
              onClick={async () => {
                if (pwBusy) return;
                if (!a.fromApi) {
                  c(false);
                  toast('Sign in to change the stored password', 'info');
                  return;
                }
                if (!pw.current || !pw.next || !pw.confirm) {
                  setPwErr('Enter your current password and a new password.');
                  return;
                }
                if (pw.next !== pw.confirm) {
                  setPwErr('Passwords do not match');
                  return;
                }
                if (pw.next.length < 8 || !/[A-Z]/.test(pw.next) || !/[0-9]/.test(pw.next)) {
                  setPwErr('Use 8 or more characters with a capital letter and a number.');
                  return;
                }
                setPwBusy(true);
                try {
                  n.adoptSession(await changePassword(pw.current, pw.next));
                  setPw({
                    current: '',
                    next: '',
                    confirm: '',
                  });
                  setPwErr('');
                  c(false);
                  toast('Password updated');
                } catch (err) {
                  setPwErr(err.message || 'Could not update the password');
                } finally {
                  setPwBusy(false);
                }
              }}
            >
              Update password
            </Button>
          </>
        }
      >
        <div className="stack12">
          <Input
            label="Current password"
            type="password"
            value={pw.current}
            onChange={(g) =>
              setPw({
                ...pw,
                current: g.target.value,
              })
            }
          />
          <Input
            label="New password"
            type="password"
            value={pw.next}
            hint="Use 8 or more characters with a capital letter and a number."
            onChange={(g) =>
              setPw({
                ...pw,
                next: g.target.value,
              })
            }
          />
          <Input
            label="Confirm new password"
            type="password"
            value={pw.confirm}
            onChange={(g) =>
              setPw({
                ...pw,
                confirm: g.target.value,
              })
            }
          />
          {pwErr && (
            <div className="form-err">
              <Icon n="alert" s={15} />
              {pwErr}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
export function NotificationsPage({ go: e }) {
  let { s: t, a: n, toast } = useApp(),
    r = t.session.role,
    live = !!(t.session && t.session.fromApi && (r === 'builder' || r === 'buyer' || r === 'admin')),
    [busy, setBusy] = useState(false),
    saving = useRef(false),
    [a, i] = useState('inbox'),
    [s, o] = useState('email'),
    [templates, setTemplates] = useState([]);
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    let load =
      r === 'builder' ? getBuilderNotifications : r === 'admin' ? getAdminNotifications : getNotifications;
    load()
      .then((data) => {
        if (!current) return;
        n.rememberBuilderNotes((data.notifications || []).map(asBuilderNote));
      })
      .catch(() => {
        if (!current) return;
        n.rememberBuilderNotes([]);
      });
    getNotificationTemplates()
      .then((data) => {
        if (current) setTemplates(data.templates || []);
      })
      .catch(() => {
        if (current) setTemplates([]);
      });
    return () => {
      current = false;
    };
  }, [live, r]);
  let l = live ? t.builderNotes || [] : [],
    waiting = live && t.builderNotes == null,
    m = templates[0] ||
      l[0] || {
        title: 'Group update',
        body: '',
      },
    run = (next, keys, after) => {
      if (saving.current || !t.builderNotes) return;
      let previous = t.builderNotes;
      saving.current = true;
      setBusy(true);
      n.rememberBuilderNotes(next);
      (r === 'builder'
        ? markBuilderNotifications(keys)
        : r === 'admin'
          ? markAdminNotifications(keys)
          : markNotifications(keys))
        .then((data) => {
          n.rememberBuilderNotes((data.notifications || []).map(asBuilderNote));
          if (after) after();
        })
        .catch((err) => {
          n.rememberBuilderNotes(previous);
          toast((err && err.message) || 'Could not update the notifications', 'err');
        })
        .finally(() => {
          saving.current = false;
          setBusy(false);
        });
    };
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Notifications"
        crumbs={[
          {
            label: 'Home',
            to: r === 'buyer' ? 'dashboard' : r === 'builder' ? 'b-dash' : 'a-overview',
          },
          {
            label: 'Notifications',
          },
        ]}
        actions={
          <Button
            v="ghost"
            size="sm"
            disabled={busy}
            onClick={() => {
              if (!live) {
                return;
              }
              let keys = l.filter((h) => !h.read).map((h) => h.id);
              if (!keys.length) return;
              run(
                l.map((h) => ({ ...h, read: true })),
                keys,
              );
            }}
          >
            Mark all read
          </Button>
        }
      />
      <Tabs
        tabs={[
          {
            value: 'inbox',
            label: 'Inbox',
            count: l.filter((h) => !h.read).length,
          },
          {
            value: 'preview',
            label: 'Email / SMS / WhatsApp previews',
          },
        ]}
        value={a}
        onChange={i}
      />
      {a === 'inbox' ? (
        <Card pad={false} className="mt16">
          {!waiting &&
            l.map((h) => (
            <div
              key={h.id}
              className={cx('notif', !h.read && 'unread')}
              onClick={() => {
                let open = () =>
                  e(
                    h.to[0],
                    h.to[1]
                      ? {
                          id: h.to[1],
                        }
                      : void 0,
                  );
                if (!h.fromStore) {
                  open();
                  return;
                }
                if (h.read || saving.current) {
                  if (!saving.current) open();
                  return;
                }
                run(
                  l.map((row) => (row.id === h.id ? { ...row, read: true } : row)),
                  [h.id],
                );
                open();
              }}
            >
              <span className="notif-ic">
                <Icon n={h.icon} s={18} />
              </span>
              <div className="flex1">
                <b className="small">{h.title}</b>
                <div className="small muted">{h.body}</div>
              </div>
              <span className="xs muted nowrap">{h.when}</span>
              {!h.read && <span className="unread-dot" />}
            </div>
          ))}
          {!waiting && !l.length && <EmptyState icon="bell" title="You're all caught up" />}
        </Card>
      ) : (
        <div className="mt16">
          <Tabs
            tabs={['email', 'sms', 'whatsapp'].map((h) => ({
              value: h,
              label: {
                email: 'Email',
                sms: 'SMS',
                whatsapp: 'WhatsApp',
              }[h],
            }))}
            value={s}
            onChange={o}
          />
          <div className="preview-wrap mt16">
            <EmailPreview ch={s} n={m} />
          </div>
          <p className="xs muted center mt12">These previews are not sent.</p>
        </div>
      )}
    </div>
  );
}
export const EmailPreview = ({ ch, n: t }) =>
  ch === 'email' ? (
    <div className="email-prev">
      <div className="email-top">
        <b>Ekatra</b>
        <span className="xs">Ekatra notifications</span>
      </div>
      <div className="email-body">
        <h3>{t.title}</h3>
        <p>{t.body}</p>
        <p className="small muted">
          Pricing shown is builder-approved only where stated. Joining a group is not a booking.
        </p>
        <span className="btn btn-primary btn-sm">Open in Ekatra</span>
      </div>
      <div className="email-foot xs">
        You're receiving this because you opted in to group updates. Manage preferences.
      </div>
    </div>
  ) : ch === 'sms' ? (
    <div className="phone-prev">
      <div className="sms">
        <span className="xs muted">VM-GRPBUY</span>
        <p>
          {'Ekatra: '}
          {t.title}
          {'. '}
          {t.body}
          {' Reply STOP to opt out'}
        </p>
      </div>
    </div>
  ) : (
    <div className="phone-prev wa">
      <div className="wa-head">
        <Avatar name="Ekatra" size={30} tone={0} />
        <b>Ekatra</b>
        <Icon n="shieldok" s={14} c="#25D366" />
      </div>
      <div className="wa-msg">
        <b>{t.title}</b>
        <p>{t.body}</p>
        <span className="wa-btn">View group</span>
        <em className="xs">11:42 PM</em>
      </div>
    </div>
  );
