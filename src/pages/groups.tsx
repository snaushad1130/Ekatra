// @ts-nocheck
import { useEffect, useMemo, useRef, useState } from 'react';
import { acceptGroupOffer, asAppBooking, getBookings, requestStoredBooking } from '../api/bookings';
import {
  createGroup as submitCreate,
  createGroupInvite,
  getGroup,
  getGroupInvites,
  getGroupMembers,
  getGroups,
  joinGroup as submitJoin,
} from '../api/groups';
import { getCatalog } from '../api/catalog';
import { getHome } from '../api/home';
import { getListings } from '../api/listings';
import {
  approvedTierIndex,
  costBreakdown,
  currentPrice,
  isGroupLive,
  maxSaving,
  maxTierTarget,
  minTierTarget,
  nextTier,
  reachedTierIndex,
  useApp,
} from '../state/AppState';
import { useNav } from '../state/nav';
import {
  Avatar,
  Badge,
  Button,
  Card,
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
  Select,
  Spinner,
  Steps,
  Tabs,
  Textarea,
  cx,
  daysUntil,
  formatDate,
  formatINR,
  formatPrice,
  useIsMobile,
} from '../components/ui';
import { GroupCard, GroupCounts, PropertyImage, TierLadder } from '../components/cards';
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
export function GroupsPage({ go: e, params }) {
  let { s: n, a: actions } = useApp(),
    a = useIsMobile(),
    [i, s] = useState((params == null ? void 0 : params.tab) || 'live'),
    [o, l] = useState({
      city: '',
      builder: '',
      type: '',
      size: '',
      discount: '',
      sort: 'progress',
    }),
    [m, h] = useState(false),
    [remote, setRemote] = useState(null),
    [more, setMore] = useState(false),
    [cities, setCities] = useState([]),
    [builders, setBuilders] = useState([]),
    [categories, setCategories] = useState([]),
    homeRef = useRef(n.guestHome),
    fromApiBuyer = !!(n.session && n.session.fromApi && n.session.role === 'buyer'),
    query = useMemo(
      () => ({
        tab: i,
        city: o.city,
        builder: o.builder,
        type: o.type,
        size: o.size,
        discount: o.discount,
        sort: o.sort,
      }),
      [i, o],
    );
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
    getCatalog()
      .then((data) => {
        if (!live) return;
        setCategories((data.categories || []).map((item) => item.name));
      })
      .catch(() => {
        if (live) setCategories([]);
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    let live = true;
    setMore(false);
    setRemote(null);
    getGroups({ ...query, offset: 0 })
      .then((data) => {
        if (!live) return;
        setRemote({
          failed: false,
          total: data.total,
          items: data.groups,
          liveCount: data.counts.live,
          mineCount: data.counts.mine,
          joined: data.joined,
        });
        actions.adoptGuestHome(mergeLookups(homeRef.current, data.lookups));
      })
      .catch(() => {
        if (!live) return;
        setRemote({ failed: true, total: 0, items: [], liveCount: 0, mineCount: 0, joined: [] });
      });
    return () => {
      live = false;
    };
  }, [query]);
  useEffect(() => {
    if (!fromApiBuyer || !remote || remote.failed) return;
    actions.adoptMemberships(remote.joined);
  }, [fromApiBuyer, remote]);
  let usingApi = remote && !remote.failed,
    cards = usingApi ? remote.items : [],
    shown = usingApi ? remote.total : 0,
    loadMore = () => {
      if (!usingApi || more || remote.items.length >= remote.total) return;
      let offset = remote.items.length;
      setMore(true);
      getGroups({ ...query, offset })
        .then((data) => {
          setRemote((prev) => {
            if (!prev || prev.failed) return prev;
            let seen = new Set(prev.items.map((item) => item.id));
            return {
              ...prev,
              total: data.total,
              liveCount: data.counts.live,
              mineCount: data.counts.mine,
              joined: data.joined,
              items: [...prev.items, ...data.groups.filter((item) => !seen.has(item.id))],
            };
          });
          actions.adoptGuestHome(mergeLookups(homeRef.current, data.lookups));
        })
        .catch(() => undefined)
        .finally(() => setMore(false));
    },
    w = (
      <div className={a ? 'stack16' : 'filter-row'}>
        <Select
          label={a ? 'City' : null}
          value={o.city}
          onChange={(C) =>
            l({
              ...o,
              city: C.target.value,
            })
          }
          options={[
            {
              value: '',
              label: 'All cities',
            },
            ...cities,
          ]}
        />
        <Select
          label={a ? 'Builder' : null}
          value={o.builder}
          onChange={(C) =>
            l({
              ...o,
              builder: C.target.value,
            })
          }
          options={[
            {
              value: '',
              label: 'All builders',
            },
            ...builders
              .filter((C) => C.verification === 'Approved')
              .map((C) => ({
                value: C.id,
                label: C.name,
              })),
          ]}
        />
        <Select
          label={a ? 'Property type' : null}
          value={o.type}
          onChange={(C) =>
            l({
              ...o,
              type: C.target.value,
            })
          }
          options={[
            {
              value: '',
              label: 'All property types',
            },
            ...categories,
          ]}
        />
        <Select
          label={a ? 'Group size' : null}
          value={o.size}
          onChange={(C) =>
            l({
              ...o,
              size: C.target.value,
            })
          }
          options={[
            {
              value: '',
              label: 'Any group size',
            },
            {
              value: 'small',
              label: 'Up to 10 buyers',
            },
            {
              value: 'large',
              label: 'More than 10 buyers',
            },
          ]}
        />
        <Select
          label={a ? 'Discount' : null}
          value={o.discount}
          onChange={(C) =>
            l({
              ...o,
              discount: C.target.value,
            })
          }
          options={[
            {
              value: '',
              label: 'Any discount',
            },
            {
              value: '3',
              label: '3%+ max saving',
            },
            {
              value: '5',
              label: '5%+ max saving',
            },
            {
              value: '7',
              label: '7%+ max saving',
            },
          ]}
        />
        <Select
          label={a ? 'Sort' : null}
          value={o.sort}
          onChange={(C) =>
            l({
              ...o,
              sort: C.target.value,
            })
          }
          options={[
            {
              value: 'progress',
              label: 'Sort: Most progress',
            },
            {
              value: 'discount',
              label: 'Sort: Highest discount',
            },
            {
              value: 'closing',
              label: 'Sort: Closing soon',
            },
          ]}
        />
      </div>
    );
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Group buying"
        sub="Join verified buyers to unlock builder-approved pricing tiers."
        crumbs={[
          {
            label: 'Home',
            to: 'home',
          },
          {
            label: 'Group buying',
          },
        ]}
        actions={
          <Button icon="plus" onClick={() => e('create-group')}>
            Create a group
          </Button>
        }
      />
      {!a && (
        <div className="group-hero">
          <div>
            <b>How tiers work</b>
            <span>
              More verified buyers → better tiers. Each tier becomes an offer only when the builder
              confirms it. Joining is free and non-binding.
            </span>
          </div>
          <Button v="ghost" size="sm" onClick={() => e('how')}>
            Learn more
          </Button>
        </div>
      )}
      <div className="row between wrap gap12">
        <Tabs
          tabs={[
            {
              value: 'live',
              label: 'Live campaigns',
              count: usingApi ? remote.liveCount : void 0,
            },
            {
              value: 'mine',
              label: 'My groups',
              count: (fromApiBuyer && usingApi ? remote.mineCount : 0) || void 0,
            },
            {
              value: 'done',
              label: 'Completed & closed',
            },
          ]}
          value={i}
          onChange={s}
        />
        {a && (
          <Button v="outline" size="sm" icon="filter" onClick={() => h(true)}>
            Filter
          </Button>
        )}
      </div>
      {!a && w}
      {remote && remote.failed ? (
        <p className="xs muted mt16">Groups could not be loaded.</p>
      ) : (
        <>
          <div className={a ? 'stack16 mt16' : 'grid3 mt16'}>
            {cards.map((C) => (
              <GroupCard key={C.id} g={C} go={e} />
            ))}
          </div>
          {usingApi && remote.items.length < remote.total && (
            <div className="center mt16">
              <Button v="outline" onClick={loadMore} disabled={more}>
                {more ? 'Loading…' : 'Show more'}
              </Button>
            </div>
          )}
          {usingApi && !cards.length && (
            <EmptyState
              icon="users"
              title={i === 'mine' ? "You haven't joined any groups" : 'No groups match'}
              sub={
                i === 'mine'
                  ? 'Join a live campaign or create your own group.'
                  : 'Try clearing filters.'
              }
              action={
                <Button
                  onClick={() =>
                    i === 'mine'
                      ? s('live')
                      : l({
                          city: '',
                          builder: '',
                          type: '',
                          size: '',
                          discount: '',
                          sort: 'progress',
                        })
                  }
                >
                  {i === 'mine' ? 'Browse live groups' : 'Clear filters'}
                </Button>
              }
            />
          )}
        </>
      )}
      <Modal
        open={m}
        onClose={() => h(false)}
        title="Filter groups"
        footer={
          <Button block={true} onClick={() => h(false)}>
            {'Show '}
            {shown}
            {' groups'}
          </Button>
        }
      >
        {w}
      </Modal>
    </div>
  );
}
export function GroupDetailPage({ go: e, params }) {
  var wn, Ui;
  let { s: n, a, sel, toast } = useApp(),
    i = useNav(),
    s = useIsMobile(),
    groupId = params == null ? void 0 : params.id,
    inviteToken = (params && params.invite) || '',
    [detail, setDetail] = useState(null),
    [lookups, setLookups] = useState(null),
    [phase, setPhase] = useState('loading'),
    o = detail,
    [l, m] = useState(false),
    [h, c] = useState(false),
    [w, C] = useState(false),
    [x, p] = useState(false),
    [N, f] = useState('overview'),
    fromApiBuyer = !!(n.session && n.session.fromApi && n.session.role === 'buyer'),
    saving = useRef(false),
    homeRef = useRef(n.guestHome),
    [rates, setRates] = useState(null);
  homeRef.current = n.guestHome;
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
    if (!fromApiBuyer) return undefined;
    let current = true;
    getBookings()
      .then((data) => {
        if (!current || !n.session) return;
        a.adoptAcceptances(data.accepted);
        a.adoptBookings((data.bookings || []).map((row) => asAppBooking(row, n.session.refId)));
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [fromApiBuyer]);
  useEffect(() => {
    let live = true;
    setDetail(null);
    setLookups(null);
    setPhase('loading');
    getGroup(groupId, inviteToken)
      .then((data) => {
        if (!live) return;
        a.adoptGuestHome(mergeLookups(homeRef.current, data.lookups));
        setDetail((data.groups && data.groups[0]) || null);
        setLookups(data.lookups || null);
        setPhase(data.groups && data.groups[0] ? 'ready' : 'missing');
      })
      .catch(() => {
        if (live) {
          setDetail(null);
          setLookups(null);
          setPhase('missing');
        }
      });
    return () => {
      live = false;
    };
  }, [groupId, inviteToken]);
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Group" />
      </div>
    );
  if (phase !== 'ready' || !o)
    return (
      <EmptyState
        title="Group not found"
        action={<Button onClick={() => e('groups')}>Back to groups</Button>}
      />
    );
  let v = lookups && lookups.properties && lookups.properties[o.propertyId],
    g = lookups && lookups.projects && lookups.projects[o.projectId],
    S = lookups && lookups.builders && lookups.builders[o.builderId];
  if (!v || !g || !S)
    return (
      <EmptyState
        title="Group not found"
        action={<Button onClick={() => e('groups')}>Back to groups</Button>}
      />
    );
  let I = (wn = n.session) == null ? void 0 : wn.role,
    R = !!n.joined[o.id],
    M = !!n.accepted[o.id],
    U = ((Ui = n.session) == null ? void 0 : Ui.refId) === o.creatorId,
    z = reachedTierIndex(o),
    q = nextTier(o),
    re = maxTierTarget(o),
    Re = approvedTierIndex(o),
    D = false,
    Be = n.bookings.find((Ue) => {
      var Ft;
      return Ue.groupId === o.id && Ue.buyerId === ((Ft = n.session) == null ? void 0 : Ft.refId);
    }),
    tt = costBreakdown(currentPrice(o), v, rates),
    Wt = ['Expired', 'Cancelled'].includes(o.status),
    Kt = () =>
      I === 'builder' ||
      I === 'admin' ||
      Wt ||
      o.status === 'Completed' ||
      o.status === 'Draft' ? null : R ? (
        ['Offer confirmed', 'Booking in progress'].includes(o.status) && !M ? (
          <Button
            v="emerald"
            icon="check"
            onClick={() =>
              i.requireBuyer(() => {
                if (!fromApiBuyer) {
                  a.acceptOffer(o.id);
                  return;
                }
                if (saving.current) return;
                saving.current = true;
                acceptGroupOffer(o.id)
                  .then(() => {
                    a.markAccepted(o.id);
                    toast('Offer accepted. You can now submit a booking request.');
                  })
                  .catch((error) => {
                    toast((error && error.message) || 'Could not accept the offer', 'err');
                  })
                  .finally(() => {
                    saving.current = false;
                  });
              }, 'Sign in to accept this offer')
            }
          >
            Accept confirmed offer
          </Button>
        ) : M && !Be ? (
          <Button
            v="emerald"
            icon="file"
            onClick={() =>
              i.requireBuyer(() => p(true), 'Sign in to request a booking')
            }
          >
            Submit booking request
          </Button>
        ) : Be ? (
          <Button v="outline" icon="file" onClick={() => e('bookings')}>
            View my booking
          </Button>
        ) : (
          <Button v="emerald" icon="share" onClick={() => c(true)}>
            Invite buyers
          </Button>
        )
      ) : (
        <Button
          v="emerald"
          icon="users"
          onClick={() => i.requireBuyer(() => m(true), 'Sign in to join this group')}
        >
          Join group
        </Button>
      ),
    ws = () => {
      var Ue;
      return o.status === 'Minimum target reached' ? (
        <Notice tone="ok" title="Minimum target reached">
          {o.counts.verified}
          {' verified buyers \u2014 Tier '}
          {z + 1}
          {' threshold met. '}
          {Re === z
            ? 'These terms are pre-approved by the builder; the builder will confirm the final offer.'
            : 'The builder must confirm the tier conditions before it becomes an offer.'}{' '}
          {R && (
            <button className="link" onClick={() => a.requestConfirmation(o.id)}>
              Request builder confirmation
            </button>
          )}
        </Notice>
      ) : o.status === 'Offer pending builder confirmation' ? (
        <Notice tone="warn" title="Offer pending builder confirmation">
          {S.name}
          {' has been asked to confirm the Tier '}
          {z + 1}
          {' conditions. Prices are not final until confirmed.'}
        </Notice>
      ) : o.status === 'Offer confirmed' ? (
        <div className="milestone">
          <span className="milestone-ic">
            <Icon n="shieldok" s={26} />
          </span>
          <div className="flex1">
            <span className="eyebrow">Group milestone achieved</span>
            <h3>
              {'Offer confirmed by '}
              {S.name}
            </h3>
            <p className="small">
              {'Approved price '}
              <b>{formatINR(currentPrice(o))}</b>
              {' per unit (regular '}
              {formatINR(o.regular)}
              {'). '}
              {o.expiry ? (
                <>
                  {'Offer valid until '}
                  <b>{formatDate(o.expiry)}</b>
                  {'. '}
                </>
              ) : null}
              Next steps: accept the offer, then submit a booking
              request. Each booking is subject to unit availability and the builder's agreement.
            </p>
          </div>
        </div>
      ) : o.status === 'Booking in progress' ? (
        <div className="milestone">
          <span className="milestone-ic">
            <Icon n="file" s={26} />
          </span>
          <div className="flex1">
            <span className="eyebrow">Booking in progress</span>
            <h3>
              {o.counts.confirmed}
              {' of '}
              {o.counts.bookingReq}
              {' booking requests confirmed'}
            </h3>
            <p className="small">
              {'Approved offer '}
              {formatINR(currentPrice(o))}
              {o.expiry
                ? '. Members who have accepted can submit booking requests until ' + formatDate(o.expiry) + '.'
                : '.'}
            </p>
          </div>
        </div>
      ) : o.status === 'Completed' ? (
        <div className="milestone">
          <span className="milestone-ic">
            <Icon n="check" s={26} w={2.4} />
          </span>
          <div className="flex1">
            <span className="eyebrow">Completed</span>
            <h3>
              {o.counts.confirmed}
              {' bookings confirmed'}
            </h3>
            <p className="small">
              {'This group has closed. The approved offer was '}
              {formatINR(currentPrice(o))}
              {' per unit.'}
            </p>
          </div>
        </div>
      ) : o.status === 'Expired' ? (
        <div className="closed-panel">
          <Icon n="clock" s={24} />
          <div>
            <h3>This group expired</h3>
            <p className="small muted">
              {'It closed on '}
              {formatDate(o.closing)}
              {' with '}
              {o.counts.verified}
              {' verified buyers \u2014 below the minimum of '}
              {minTierTarget(o)}. No commitments or payments were made. You can join another group
              or start a new one for this property.
            </p>
            <div className="row gap8 mt8">
              <Button size="sm" onClick={() => e('groups')}>
                Browse live groups
              </Button>
              <Button
                size="sm"
                v="outline"
                onClick={() =>
                  i.requireBuyer(() =>
                    e('create-group', {
                      propertyId: v.id,
                    }),
                  )
                }
              >
                Start a new group
              </Button>
            </div>
          </div>
        </div>
      ) : o.status === 'Cancelled' ? (
        <div className="closed-panel red">
          <Icon n="ban" s={24} />
          <div>
            <h3>This group was cancelled</h3>
            <p className="small muted">
              {((Ue = (o.feed || [])[0]) == null ? void 0 : Ue.text) ||
                'The builder cancelled this campaign.'}
              {' No commitments or payments were made.'}
            </p>
          </div>
        </div>
      ) : o.status === 'Draft' ? (
        <Notice tone="info" title="Draft">
          This group offer is not yet published.
        </Notice>
      ) : null;
    };
  return (
    <div className={cx('page', s && 'has-sticky')}>
      <PageHead
        go={e}
        title={null}
        crumbs={[
          {
            label: 'Group buying',
            to: 'groups',
          },
          {
            label: o.name,
          },
        ]}
      />
      <div className="ghead">
        <PropertyImage p={v} className="ghead-img" />
        <div className="ghead-body">
          <div className="row gap8 wrap">
            <Badge>{o.status}</Badge>
            <Badge icon={o.type === 'Public' ? 'globe' : 'lock'}>{o.type}</Badge>
            {o.flagged && (
              <Badge tone="red" icon="flag">
                Under review
              </Badge>
            )}
          </div>
          <h1>{o.name}</h1>
          <div className="muted small row gap4 wrap">
            <Icon n="building" s={14} />
            {g.name}
            {' \xB7 '}
            {v.config} {v.category}
            {' \xB7 '}
            {v.locality}
            {', '}
            {v.city}
            {' \xB7 by '}
            <b>{S.name}</b>{' '}
            {S.verification === 'Approved' && <Icon n="shieldok" s={14} c="var(--emerald)" />}
          </div>
          <div className="ghead-kpis">
            <div>
              <span>Regular price</span>
              <b>{formatPrice(o.regular)}</b>
            </div>
            <div>
              <span>Current offer</span>
              <b className={Re >= 0 ? 'text-emerald' : ''}>
                {Re >= 0 ? formatPrice(currentPrice(o)) : 'Regular'}
              </b>
              <em>
                {Re >= 0
                  ? o.status === 'Offer confirmed' ||
                    o.status === 'Booking in progress' ||
                    o.status === 'Completed'
                    ? 'Builder-confirmed'
                    : 'Builder-approved terms'
                  : 'No tier reached'}
              </em>
            </div>
            <div>
              <span>Next milestone</span>
              <b>{q ? formatPrice(q.price) : '\u2014'}</b>
              <em>{q ? `${q.n - o.counts.verified} more verified` : 'All tiers reached'}</em>
            </div>
            <div>
              <span>{Wt ? 'Closed' : 'Closes'}</span>
              <b>{formatDate(o.closing)}</b>
              <em>{!Wt && daysUntil(o.closing) >= 0 ? daysUntil(o.closing) + ' days left' : ''}</em>
            </div>
          </div>
          {!s && (
            <div className="row gap8 wrap mt12">
              {Kt()}
              {R && !Wt && (
                <Button v="outline" icon="share" onClick={() => c(true)}>
                  Invite
                </Button>
              )}
              <Button
                v="ghost"
                icon="building"
                onClick={() =>
                  e('property', {
                    id: v.id,
                  })
                }
              >
                View property
              </Button>
              {R && isGroupLive(o) && !M && (
                <Button v="ghost" onClick={() => C(true)}>
                  Withdraw interest
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
      {ws()}
      <Card className="mt16">
        <div className="row between wrap gap8">
          <h3>Group progress</h3>
          <span className="small muted">
            {o.counts.verified}
            {' verified of '}
            {re}
            {' target'}
            {o.maxBuyers ? ' \xB7 max ' + o.maxBuyers + ' buyers' : ''}
          </span>
        </div>
        <div className="mt12">
          <ProgressBar
            value={o.counts.verified}
            max={re}
            marks={o.tiers.map((Ue) => Ue.n)}
            h={12}
          />
        </div>
        <div className="tier-ticks">
          {o.tiers.map((Ue, Ft) => (
            <span
              key={Ft}
              style={{
                left: (Ue.n / re) * 100 + '%',
              }}
              className={o.counts.verified >= Ue.n ? 'hit' : ''}
            >
              T{Ft + 1}·{Ue.n}
            </span>
          ))}
        </div>
        <GroupCounts c={o.counts} />
        <p className="xs muted">
          <Icon n="info" s={12} />
          {
            ' Only verified buyers count toward tiers. Interest is not a purchase \u2014 bookings are confirmed individually by the builder.'
          }
        </p>
      </Card>
      <Tabs
        tabs={[
          {
            value: 'overview',
            label: 'Pricing & terms',
          },
          {
            value: 'feed',
            label: 'Updates',
            count: (o.feed || []).length,
          },
          {
            value: 'members',
            label: 'Members',
            count: o.counts.interested,
          },
          ...((R || U)
            ? [
                {
                  value: 'invites',
                  label: 'Invitations',
                },
              ]
            : []),
        ]}
        value={N}
        onChange={f}
      />
      <div className="mt16">
        {N === 'overview' && (
          <div className={s ? 'stack16' : 'grid-2-1'}>
            <Card>
              <h3>Pricing milestones</h3>
              <TierLadder g={o} />
            </Card>
            <div className="stack16">
              <Card>
                <h3>Pricing breakdown</h3>
                <p className="xs muted">
                  {'At '}
                  {Re >= 0 ? 'the current approved tier' : 'regular price'}
                  {'. Uses stored listing charges and platform GST and stamp-duty rates.'}
                </p>
                <div className="breakdown">
                  {[
                    ['Base price', tt.base],
                    ['Additional charges', tt.charges],
                    [`GST (${(tt.gstRate * 100).toFixed(2).replace(/\.00$/, '')}%)`, tt.gst],
                    [
                      `Stamp duty & registration (${((tt.stampRate || 0) * 100).toFixed(2).replace(/\.00$/, '')}%)`,
                      tt.stamp,
                    ],
                  ].map(([Ue, Ft]) => (
                    <div key={Ue} className="row between">
                      <span className="muted small">{Ue}</span>
                      <span>{formatINR(Ft)}</span>
                    </div>
                  ))}
                  <div className="row between total">
                    <b>Estimated total</b>
                    <b>{formatINR(tt.total)}</b>
                  </div>
                </div>
              </Card>
              <Card>
                <h3>{'Group rules & terms'}</h3>
                <ul className="rules">
                  {o.conditions ? <li>{o.conditions}</li> : null}
                  <li>
                    Joining records a non-binding expression of interest. No payment is collected to
                    join.
                  </li>
                  <li>Only phone/email-verified buyers count toward tiers.</li>
                  <li>
                    A tier becomes an offer only after the builder confirms it in writing on the
                    platform.
                  </li>
                  <li>
                    {o.expiry ? 'Offer expiry: ' + formatDate(o.expiry) + '. ' : ''}
                    {'Group closing date: '}
                    {formatDate(o.closing)}.
                  </li>
                  {o.disclaimer ? <li>{o.disclaimer}</li> : null}
                </ul>
              </Card>
              <Card>
                <h3>Builder</h3>
                <div className="row gap12 mt8">
                  <Avatar name={S.name} size={42} tone={S.logoTone} />
                  <div>
                    <b>{S.name}</b>
                    <div className="xs muted">
                      {S.projectsDelivered}
                      {' projects \xB7 since '}
                      {S.since}
                    </div>
                  </div>
                </div>
                {o.desc ? <p className="small muted mt8">{o.desc}</p> : null}
              </Card>
            </div>
          </div>
        )}
        {N === 'feed' && <GroupFeed g={o} />}
        {N === 'members' && <GroupMembers g={o} priv={D} invite={inviteToken} />}
        {N === 'invites' && <GroupInvites g={o} onInvite={() => c(true)} />}
      </div>
      {s && Kt() && (
        <div className="sticky-cta">
          <div>
            <span className="xs muted">{Re >= 0 ? 'Approved offer' : 'Next tier'}</span>
            <b>
              {Re >= 0
                ? formatPrice(currentPrice(o))
                : q
                  ? formatPrice(q.price)
                  : formatPrice(o.regular)}
            </b>
          </div>
          {R && <IconButton n="share" label="Invite" onClick={() => c(true)} />}
          {Kt()}
        </div>
      )}
      <JoinGroupModal open={l} onClose={() => m(false)} g={o} go={e} invite={inviteToken} />
      <InviteModal open={h} onClose={() => c(false)} g={o} />
      <ConfirmDialog
        open={w}
        onClose={() => C(false)}
        title="Withdraw your interest?"
        body="You'll be removed from this group and its verified count will drop by one. You can rejoin while the group is open."
        confirmLabel="Withdraw"
        tone="danger"
        onConfirm={() => a.leaveGroup(o.id)}
      />
      <BookingRequestModal open={x} onClose={() => p(false)} g={o} p={v} />
    </div>
  );
}
function GroupFeed({ g }) {
  var m;
  let { s: t, a: n } = useApp(),
    [r, a] = useState(''),
    i = t.joined[g.id],
    s = (m = t.session) == null ? void 0 : m.role,
    o = {
      builder: 'building',
      progress: 'trend',
      offer: 'tag',
      visit: 'cal',
      question: 'chat',
    },
    l = i || (s === 'builder' && t.session.refId === g.builderId);
  return (
    <Card>
      {l ? (
        <form
          className="feed-post"
          onSubmit={(h) => {
            (h.preventDefault(),
              r.trim() &&
                (s === 'builder'
                  ? n.builderPost(g.id, r)
                  : n.post(g.id, r, 'question', 'You (member)'),
                a('')));
          }}
        >
          <input
            className="input"
            placeholder={
              s === 'builder'
                ? 'Post an update to group members\u2026'
                : 'Ask the builder or group a question\u2026'
            }
            value={r}
            onChange={(h) => a(h.target.value)}
          />
          <Button type="submit" icon="send" disabled={!r.trim()}>
            Post
          </Button>
        </form>
      ) : (
        <Notice tone="info">
          Join this group to ask questions. Members' contact details are never shown.
        </Notice>
      )}
      <div className="feed">
        {(g.feed || []).map((h) => (
          <div key={h.id} className={'feed-item feed-' + h.type}>
            <span className="feed-ic">
              <Icon n={o[h.type] || 'info'} s={15} />
            </span>
            <div className="flex1">
              <div className="row gap8 wrap">
                <b className="small">{h.who}</b>
                <Badge
                  tone={
                    {
                      builder: 'navy',
                      offer: 'emerald',
                      progress: 'blue',
                      visit: 'gold',
                      question: 'grey',
                    }[h.type]
                  }
                >
                  {
                    {
                      builder: 'Builder update',
                      offer: 'Offer change',
                      progress: 'Progress',
                      visit: 'Site visit',
                      question: 'Question',
                    }[h.type]
                  }
                </Badge>
                <span className="xs muted">{h.when}</span>
              </div>
              <p className="small">{h.text}</p>
            </div>
          </div>
        ))}
        {!(g.feed || []).length && <EmptyState icon="chat" title="No updates yet" />}
      </div>
    </Card>
  );
}
function GroupMembers({ g, priv, invite }) {
  var o;
  let { s: n } = useApp(),
    a = (o = n.session) == null ? void 0 : o.role,
    [rows, setRows] = useState([]),
    [total, setTotal] = useState(0),
    [phase, setPhase] = useState('loading');
  useEffect(() => {
    if (priv) return undefined;
    let live = true;
    setPhase('loading');
    getGroupMembers(g.id, 0, invite || '')
      .then((data) => {
        if (!live) return;
        setRows(data.members || []);
        setTotal(data.total || 0);
        setPhase('ready');
      })
      .catch(() => {
        if (!live) return;
        setRows([]);
        setTotal(0);
        setPhase('failed');
      });
    return () => {
      live = false;
    };
  }, [g.id, priv, invite]);
  if (priv)
    return (
      <Card>
        <EmptyState
          icon="lock"
          title={`This is a ${g.type.toLowerCase()} group`}
          sub="Member details are visible only to members. Ask the organiser for an invite."
        />
      </Card>
    );
  let extra = Math.max(0, total - rows.length);
  return (
    <Card>
      <div className="grid5 member-kpis">
        {[
          ['Expressions of interest', g.counts.interested],
          ['Verified buyers', g.counts.verified],
          ['Pending verification', g.counts.interested - g.counts.verified],
          ['Accepted offer', g.counts.accepted || 0],
          ['Confirmed bookings', g.counts.confirmed || 0],
        ].map(([l, m]) => (
          <div key={l}>
            <b>{m}</b>
            <span className="xs muted">{l}</span>
          </div>
        ))}
      </div>
      <p className="xs muted mt12">
        <Icon n="lock" s={12} />
        {
          ' Privacy: members appear by initials and first name only. Phone numbers and emails are never shown to other members. '
        }
        {a === 'builder' &&
          'Builders see contact details only for buyers who consented, in Buyer Interests.'}
      </p>
      <div className="member-list">
        {phase === 'loading' && <p className="xs muted">Loading members</p>}
        {phase === 'failed' && <p className="xs muted">Members could not be loaded.</p>}
        {phase === 'ready' &&
          rows.map((row, m) => (
            <div key={row.display_name + m} className="member">
              <Avatar name={row.display_name} size={36} />
              <div className="flex1">
                <b className="small">{row.is_you ? 'You' : row.display_name}</b>
                {row.is_organiser && <span className="xs text-gold">{' \xB7 Organiser'}</span>}
                <div className="xs muted">{row.joined_on ? 'Joined ' + row.joined_on : 'Joined'}</div>
              </div>
              <Badge
                tone={
                  row.status === 'Confirmed booking'
                    ? 'emerald'
                    : row.status === 'Verified'
                      ? 'blue'
                      : row.status === 'Pending verification'
                        ? 'amber'
                        : 'navy'
                }
              >
                {row.status}
              </Badge>
            </div>
          ))}
        {phase === 'ready' && !rows.length && <EmptyState icon="users" title="No members stored yet" />}
        {extra > 0 && (
          <div className="member muted small">
            {extra}
            {' more members on the next page'}
          </div>
        )}
      </div>
    </Card>
  );
}
function GroupInvites({ g, onInvite }) {
  let [rows, setRows] = useState([]),
    [phase, setPhase] = useState('loading');
  useEffect(() => {
    let live = true;
    getGroupInvites(g.id)
      .then((data) => {
        if (!live) return;
        setRows(data.invites || []);
        setPhase('ready');
      })
      .catch(() => {
        if (!live) return;
        setRows([]);
        setPhase('failed');
      });
    return () => {
      live = false;
    };
  }, [g.id]);
  return (
    <Card>
      <div className="row between">
        <h3>Invitations</h3>
        <Button size="sm" icon="plus" onClick={onInvite}>
          Invite more
        </Button>
      </div>
      <div className="stack8 mt12">
        {phase === 'loading' && <p className="xs muted">Loading invitations</p>}
        {phase === 'failed' && <p className="xs muted">Invitations could not be loaded.</p>}
        {rows.map((n) => (
          <div key={n.id} className="row gap12 invite-row">
            <Icon n={n.channel === 'Email' ? 'mail' : n.channel === 'WhatsApp' ? 'chat' : 'link'} s={17} />
            <span className="flex1 small">{n.recipient}</span>
            <span className="xs muted">{n.channel}</span>
            <Badge
              tone={n.status === 'Joined' ? 'emerald' : n.status === 'Opened' ? 'blue' : 'grey'}
            >
              {n.status}
            </Badge>
          </div>
        ))}
        {phase === 'ready' && !rows.length && <EmptyState icon="share" title="No invitations sent yet" />}
      </div>
    </Card>
  );
}
export function JoinGroupModal({ open: e, onClose: t, g: n, go, invite }) {
  var Re;
  let { s: a, a: i, sel, toast } = useApp(),
    l = ((Re = a.session) == null ? void 0 : Re.role) === 'buyer' ? sel.me() : null,
    m = sel.prop(n.propertyId),
    h = sel.builder(n.builderId),
    [c, w] = useState(0),
    [C, x] = useState({}),
    [p, N] = useState({}),
    [f, v] = useState(''),
    [g, S] = useState(false),
    [I, R] = useState({
      a: false,
      b: false,
    }),
    [M, U] = useState(null),
    joinKey = useRef(''),
    fromApi = !!(a.session && a.session.fromApi && a.session.role === 'buyer');
  useEffect(() => {
    e &&
      (joinKey.current =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : 'join' + Date.now(),
      w(0),
      v(''),
      N({}),
      R({
        a: false,
        b: false,
      }),
      x({
        name: (l == null ? void 0 : l.name) || '',
        email: (l == null ? void 0 : l.email) || '',
        phone: (l == null ? void 0 : l.phone) || '',
        config: m.config,
        timeline: '0\u20133 months',
        finance: 'Home loan',
        note: '',
        share: true,
      }),
      U(n.counts.verified));
  }, [e]);
  let z = ['Group', 'Property', 'Pricing terms', 'Your details', 'Confirm', 'Done'],
    q = () => {
      if (c === 2 && !(I.a && I.b)) {
        N({
          ack: 'Please confirm both statements to continue',
        });
        return;
      }
      if (c === 3) {
        let D = {};
        if (
          (C.name.trim().length < 2 && (D.name = 'Enter your name'),
          /^\S+@\S+\.\S+$/.test(C.email) || (D.email = 'Enter a valid email'),
          C.phone.replace(/\D/g, '').length < 10 && (D.phone = 'Enter a valid mobile number'),
          N(D),
          Object.keys(D).length)
        )
          return;
      }
      if (c === 4) {
        S(true);
        if (fromApi) {
          submitJoin(n.id, joinKey.current, invite || '')
            .then((data) => {
              let home = a.guestHome || {
                properties: {},
                groups: {},
                projects: {},
                builders: {},
              };
              let prev = (home.groups && home.groups[n.id]) || {};
              i.adoptGuestHome({
                ...home,
                groups: {
                  ...(home.groups || {}),
                  [n.id]: {
                    ...prev,
                    status: data.status,
                    counts: {
                      interested: data.interestedCount,
                      verified: data.verifiedCount,
                    },
                  },
                },
              });
              i.adoptMemberships([...Object.keys(a.joined || {}), n.id]);
              S(false);
              w(5);
            })
            .catch((err) => {
              S(false);
              N({
                code: (err && err.message) || 'Could not join this group.',
              });
            });
          return;
        }
        setTimeout(() => {
          i.joinGroup(n.id, C);
          S(false);
          w(5);
        }, 700);
        return;
      }
      (N({}), w(c + 1));
    },
    re = nextTier(n);
  return (
    <Modal
      open={e}
      onClose={t}
      wide={true}
      title={c < 5 ? 'Join group buying' : 'Expression of interest submitted'}
      sub={n.name}
      footer={
        c < 5 ? (
          <>
            <Button v="ghost" onClick={() => (c ? w(c - 1) : t())}>
              {c ? 'Back' : 'Cancel'}
            </Button>
            <Button
              v={c === 4 ? 'emerald' : 'primary'}
              onClick={q}
              disabled={g}
            >
              {g ? (
                <Spinner />
              ) : c === 4 ? (
                'Submit expression of interest'
              ) : (
                'Continue'
              )}
            </Button>
          </>
        ) : (
          <>
            <Button
              v="outline"
              onClick={() => {
                t();
              }}
            >
              Close
            </Button>
            <Button
              onClick={() => {
                (t(),
                  go('group', {
                    id: n.id,
                  }));
              }}
            >
              Go to group
            </Button>
          </>
        )
      }
    >
      <Steps steps={z} current={c} />
      <div className="join-body">
        {c === 0 && (
          <div className="stack16">
            <div className="row gap16 wrap">
              <PropertyImage p={m} className="join-img" />
              <div className="flex1">
                <h3>{n.name}</h3>
                <p className="small muted">{n.desc}</p>
                <div className="row gap8 wrap">
                  <Badge>{n.status}</Badge>
                  <Badge>{n.type}</Badge>
                </div>
              </div>
            </div>
            <GroupCounts c={n.counts} small={true} />
            <ProgressBar
              value={n.counts.verified}
              max={maxTierTarget(n)}
              marks={n.tiers.map((D) => D.n)}
            />
            <p className="small">
              {re ? (
                <>
                  {'Your verified interest brings the group to '}
                  <b>{n.counts.verified + 1}</b>
                  {' of '}
                  {re.n}
                  {' for Tier '}
                  {n.tiers.indexOf(re) + 1}
                  {' ('}
                  {formatPrice(re.price)}).
                </>
              ) : (
                'All tiers are already reached.'
              )}
            </p>
          </div>
        )}
        {c === 1 && (
          <div className="stack12">
            <h3>{m.title}</h3>
            <div className="spec-grid">
              {[
                ['Project', sel.proj(m.projectId).name],
                ['Location', `${m.locality}, ${m.city}`],
                ['Configuration', m.config],
                ['Area', m.area.toLocaleString('en-IN') + ' sq ft'],
                ['Possession', m.possession],
                ['Status', m.status],
                ['Builder', h.name],
                ['RERA', sel.proj(m.projectId).rera],
              ].map(([D, Be]) => (
                <div key={D}>
                  <span className="xs muted">{D}</span>
                  <b className="small">{Be}</b>
                </div>
              ))}
            </div>
          </div>
        )}
        {c === 2 && (
          <div className="stack12">
            <TierLadder g={n} preview={true} />
            <Notice tone="warn" title="Please read">
              {n.conditions}
            </Notice>
            <label className="check">
              <input
                type="checkbox"
                checked={I.a}
                onChange={(D) => {
                  (R({
                    ...I,
                    a: D.target.checked,
                  }),
                    N({}));
                }}
              />
              {
                ' I understand joining is an expression of interest, not a booking or purchase commitment.'
              }
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={I.b}
                onChange={(D) => {
                  (R({
                    ...I,
                    b: D.target.checked,
                  }),
                    N({}));
                }}
              />
              {' I understand savings are estimates until the builder confirms an offer.'}
            </label>
            {p.ack && (
              <div className="form-err">
                <Icon n="alert" s={15} />
                {p.ack}
              </div>
            )}
          </div>
        )}
        {c === 3 && (
          <div className="grid2">
            <Input
              label="Full name"
              req={true}
              value={C.name}
              error={p.name}
              onChange={(D) =>
                x({
                  ...C,
                  name: D.target.value,
                })
              }
            />
            <Input
              label="Email"
              req={true}
              value={C.email}
              error={p.email}
              onChange={(D) =>
                x({
                  ...C,
                  email: D.target.value,
                })
              }
            />
            <Input
              label="Mobile number"
              req={true}
              value={C.phone}
              error={p.phone}
              onChange={(D) =>
                x({
                  ...C,
                  phone: D.target.value,
                })
              }
            />
            <Select
              label="Preferred unit"
              value={C.config}
              onChange={(D) =>
                x({
                  ...C,
                  config: D.target.value,
                })
              }
              options={[m.config, 'Any available']}
            />
            <Select
              label="Purchase timeline"
              value={C.timeline}
              onChange={(D) =>
                x({
                  ...C,
                  timeline: D.target.value,
                })
              }
              options={['0\u20133 months', '3\u20136 months', '6\u201312 months']}
            />
            <Select
              label="Financing"
              value={C.finance}
              onChange={(D) =>
                x({
                  ...C,
                  finance: D.target.value,
                })
              }
              options={['Home loan', 'Self-funded', 'Undecided']}
            />
            <div className="span2">
              <Textarea
                label="Note for the builder (optional)"
                value={C.note}
                onChange={(D) =>
                  x({
                    ...C,
                    note: D.target.value,
                  })
                }
              />
            </div>
            <label className="check span2">
              <input
                type="checkbox"
                checked={C.share}
                onChange={(D) =>
                  x({
                    ...C,
                    share: D.target.checked,
                  })
                }
              />
              {' Share my contact details with '}
              {h.name}
              {' for this group (never with other members)'}
            </label>
          </div>
        )}
        {c === 4 && (
          <div className="stack12">
            <h3>Review your expression of interest</h3>
            <div className="spec-grid">
              {[
                ['Group', n.name],
                ['Unit preference', C.config],
                ['Name', C.name],
                ['Phone', C.phone],
                ['Email', C.email],
                ['Timeline', C.timeline],
                ['Financing', C.finance],
                ['Contact sharing', C.share ? 'Builder only' : 'Not shared'],
              ].map(([D, Be]) => (
                <div key={D}>
                  <span className="xs muted">{D}</span>
                  <b className="small">{Be}</b>
                </div>
              ))}
            </div>
            <Notice tone="info">
              No payment is taken. You can withdraw your interest any time before accepting an
              offer.
            </Notice>
          </div>
        )}
        {p.code && c === 4 && (
          <div className="form-err">
            <Icon n="alert" s={15} />
            {p.code}
          </div>
        )}
        {c === 5 && (
          <JoinSuccess
            g={(a.guestHome && a.guestHome.groups && a.guestHome.groups[n.id]) || n}
            before={M}
          />
        )}
      </div>
    </Modal>
  );
}
function JoinSuccess({ g, before }) {
  let n = nextTier(g),
    r = reachedTierIndex(g);
  return (
    <div className="stack16 center-col">
      <span className="success-ic">
        <Icon n="check" s={30} w={2.4} />
      </span>
      <h3>You're in! Interest recorded.</h3>
      <p className="small muted">
        {'Verified buyers: '}
        <b>{before}</b>
        {' \u2192 '}
        <b className="text-emerald">{g.counts.verified}</b>
        {'. '}
        {r >= 0 ? `Tier ${r + 1} threshold is reached.` : ''}{' '}
        {n
          ? `${n.n - g.counts.verified} more verified buyers unlock ${formatPrice(n.price)}.`
          : 'All tiers reached.'}
      </p>
      <div className="w100">
        <ProgressBar
          value={g.counts.verified}
          max={maxTierTarget(g)}
          marks={g.tiers.map((a) => a.n)}
          h={12}
        />
      </div>
      <Notice tone="info">
        This is an expression of interest only. You'll be notified when the builder confirms an
        offer, and you decide then whether to accept and book.
      </Notice>
    </div>
  );
}
function BookingRequestModal({ open: e, onClose: t, g, p }) {
  let { s: state, a, toast } = useApp(),
    fromApi = !!(state.session && state.session.fromApi && state.session.role === 'buyer'),
    [i, s] = useState(''),
    [busy, setBusy] = useState(false),
    key = useRef(''),
    o = (p && p.units) || [];
  useEffect(() => {
    if (!e) return;
    key.current =
      typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'book' + Date.now();
    s('');
    setBusy(false);
  }, [e]);
  return (
    <Modal
      open={e}
      onClose={t}
      title="Submit booking request"
      sub={g.name}
      footer={
        <>
          <Button v="ghost" onClick={t}>
            Cancel
          </Button>
          <Button
            v="emerald"
            disabled={!i || busy || !o.length}
            onClick={() => {
              if (!fromApi) {
                a.requestBooking(g.id, i);
                t();
                return;
              }
              if (busy) return;
              setBusy(true);
              requestStoredBooking(g.id, i, key.current)
                .then((data) => {
                  a.rememberGroupStatus(g.id, data.group_status);
                  return getBookings();
                })
                .then((data) => {
                  a.adoptAcceptances(data.accepted);
                  a.adoptBookings((data.bookings || []).map((row) => asAppBooking(row, state.session.refId)));
                  toast('Booking request submitted to the builder. No payment has been taken.');
                  t();
                })
                .catch((error) => {
                  toast((error && error.message) || 'Could not submit the booking', 'err');
                  setBusy(false);
                });
            }}
          >
            Submit request
          </Button>
        </>
      }
    >
      <div className="stack16">
        <Field label="Preferred unit (subject to availability)">
          {o.length ? (
            <div className="slot-grid">
              {o.map((l) => (
                <button key={l} className={cx('slot', i === l && 'on')} onClick={() => s(l)}>
                  {l}
                </button>
              ))}
            </div>
          ) : (
            <p className="xs muted">No units stored for this listing.</p>
          )}
        </Field>
        <div className="breakdown">
          <div className="row between">
            <span className="muted">Approved group price</span>
            <b>{formatINR(currentPrice(g))}</b>
          </div>
          <div className="row between">
            <span className="muted">Regular price</span>
            <s className="muted">{formatINR(g.regular)}</s>
          </div>
        </div>
        <Notice tone="warn">
          A booking request is sent to the builder for acceptance. No payment is initiated now. The
          builder's agreement for sale governs the final purchase.
        </Notice>
      </div>
    </Modal>
  );
}
function InviteModal({ open: e, onClose: t, g }) {
  let { toast } = useApp(),
    [i, s] = useState(''),
    [o, l] = useState('WhatsApp'),
    [m, h] = useState(''),
    [link, setLink] = useState(''),
    [busy, setBusy] = useState(false),
    origin = typeof window !== 'undefined' ? window.location.origin : '',
    w = `Join me on Ekatra: "${g.name}". ${g.counts.verified} verified buyers so far. Joining is free and non-binding.`;
  let store = async (channel, recipient) => {
    if (busy) return;
    setBusy(true);
    try {
      let data = await createGroupInvite(g.id, channel, recipient);
      let next = `${origin}/?group=${encodeURIComponent(g.id)}&invite=${encodeURIComponent(data.token || '')}`;
      setLink(next);
      s('');
      h('');
      toast('Invitation stored. Share the join link with the recipient.');
    } catch (err) {
      toast((err && err.message) || 'Could not store this invitation', 'err');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={e}
      onClose={t}
      title="Invite members"
      sub="The invitation is stored. Messages are not sent from this screen."
    >
      <Tabs
        tabs={['WhatsApp', 'Email', 'Copy link']}
        value={o}
        onChange={(p) => {
          (l(p), h(''));
        }}
      />
      <div className="stack12 mt16">
        {o === 'Copy link' ? (
          <>
            <div className="copy-row">
              <input
                className="input"
                readOnly={true}
                value={link || 'Store a copy-link invitation to get a join URL'}
                onFocus={(p) => p.target.select()}
              />
              <Button
                icon="copy"
                disabled={busy}
                onClick={async () => {
                  if (!link) {
                    await store('Link', 'Shared link');
                    return;
                  }
                  try {
                    navigator.clipboard.writeText(link).then(
                      () => toast('Invitation link copied'),
                      () => toast('Copy blocked \u2014 select the link manually', 'err'),
                    );
                  } catch {
                    toast('Copy blocked \u2014 select the link manually', 'err');
                  }
                }}
              >
                {link ? 'Copy' : 'Create link'}
              </Button>
            </div>
          </>
        ) : (
          <>
            <Input
              label={o === 'Email' ? 'Email address' : 'WhatsApp number'}
              value={i}
              error={m}
              onChange={(p) => {
                (s(p.target.value), h(''));
              }}
              placeholder={o === 'Email' ? 'friend@example.com' : '+91 98xxx xxxxx'}
            />
            <div
              className={o === 'WhatsApp' ? 'phone-prev wa small-prev' : 'email-prev small-prev'}
            >
              {o === 'WhatsApp' ? (
                <div className="wa-msg">
                  <p>{w}</p>
                </div>
              ) : (
                <div className="email-body">
                  <b>You're invited to an Ekatra group</b>
                  <p className="small">{w}</p>
                </div>
              )}
            </div>
            <Button
              icon={o === 'Email' ? 'mail' : 'send'}
              disabled={busy}
              onClick={() => {
                if (o === 'Email' && !/^\S+@\S+\.\S+$/.test(i)) {
                  h('Enter a valid email');
                  return;
                }
                if (o === 'WhatsApp' && i.replace(/\D/g, '').length < 10) {
                  h('Enter a valid mobile number');
                  return;
                }
                store(o, i);
              }}
            >
              {'Store '}
              {o}
              {' invitation'}
            </Button>
            {link && (
              <p className="xs muted">
                Join link:
                {' '}
                {link}
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
const localDay = (shift = 0) => {
  let d = new Date();
  d.setDate(d.getDate() + shift);
  let month = String(d.getMonth() + 1).padStart(2, '0'),
    day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + month + '-' + day;
};
const LIVE_OFFER = {
  Open: true,
  'Interest received': true,
  'Minimum target reached': true,
  'Offer pending builder confirmation': true,
  'Offer confirmed': true,
};
export function CreateGroupPage({ go: e, params }) {
  let { s: n, a, toast } = useApp(),
    nav = useNav(),
    wanted = (params == null ? void 0 : params.propertyId) || '',
    [o, l] = useState({
      name: '',
      propertyId: wanted,
      config: '',
      target: 10,
      closing: localDay(14),
      invite: 'WhatsApp',
      desc: '',
      type: 'Public',
    }),
    [m, h] = useState({}),
    [c, w] = useState(null),
    [listings, setListings] = useState([]),
    [lookups, setLookups] = useState({ properties: {}, groups: {}, projects: {}, builders: {} }),
    [phase, setPhase] = useState('loading'),
    [busy, setBusy] = useState(false),
    createKey = useRef(''),
    homeRef = useRef(n.guestHome);
  homeRef.current = n.guestHome;
  useEffect(() => {
    createKey.current =
      typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'create' + Date.now();
  }, []);
  useEffect(() => {
    let live = true;
    setPhase('loading');
    (async () => {
      try {
        let offset = 0,
          total = 1,
          rows = [],
          bag = homeRef.current || { properties: {}, groups: {}, projects: {}, builders: {} };
        while (offset < total) {
          let data = await getListings({ offset });
          if (!live) return;
          bag = mergeLookups(bag, data.lookups);
          rows = rows.concat(data.listings || []);
          total = data.total || 0;
          offset += (data.listings || []).length;
          if (!(data.listings || []).length) break;
        }
        a.adoptGuestHome(bag);
        setLookups(bag);
        setListings(rows);
        if (wanted) {
          let found = rows.find((item) => item.id === wanted);
          if (found) {
            l((current) => ({
              ...current,
              propertyId: found.id,
              config: found.config || '',
            }));
          }
        }
        setPhase('ready');
      } catch {
        if (live) setPhase('missing');
      }
    })();
    return () => {
      live = false;
    };
  }, [wanted]);
  let C = o.propertyId && lookups.properties && lookups.properties[o.propertyId],
    offer = C && C.groupId && lookups.groups && lookups.groups[C.groupId],
    x = offer && offer.type === 'Public' && LIVE_OFFER[offer.status] && (offer.tiers || []).length,
    p = [...new Set(listings.map((g) => g.projectId))],
    [N, f] = useState(''),
    fromApiBuyer = !!(n.session && n.session.fromApi && n.session.role === 'buyer');
  useEffect(() => {
    if (C && C.projectId) f(C.projectId);
  }, [C && C.projectId]);
  let v = () => {
    let g = {};
    if (
      (o.name.trim().length < 4 && (g.name = 'Give your group a name (4+ characters)'),
      o.propertyId || (g.propertyId = 'Choose a property'),
      (+o.target < 3 || +o.target > 50) && (g.target = 'Target must be between 3 and 50'),
      o.closing <= localDay(0) && (g.closing = 'Closing date must be in the future'),
      h(g),
      Object.keys(g).length)
    )
      return;
    if (!fromApiBuyer) {
      nav.requireBuyer(() => {}, 'Sign in to create a group');
      return;
    }
    if (busy) return;
    setBusy(true);
    submitCreate({
      name: o.name.trim(),
      propertyId: o.propertyId,
      target: +o.target,
      closing: o.closing,
      description: o.desc,
      groupType: o.type === 'Public' ? 'Public' : 'Private',
      idempotencyKey: createKey.current,
    })
      .then((created) => {
        a.adoptGuestHome(mergeLookups(homeRef.current, created.lookups));
        w(created);
      })
      .catch((error) => {
        toast((error && error.message) || 'Could not create this group', 'err');
      })
      .finally(() => setBusy(false));
  };
  if (c) {
    let g = c;
    return (
      <div className="page narrow">
        <Card>
          <div className="success-block">
            <span className="success-ic">
              <Icon n="check" s={30} w={2.4} />
            </span>
            <h2>Group created</h2>
            <p className="muted">
              “{g.name}
              {'\u201D is live as a '}
              {g.type.toLowerCase()}
              {" group. You're its first verified member."}
            </p>
            <div className="row gap8 center wrap">
              <Button
                onClick={() =>
                  e('group', {
                    id: g.id,
                  })
                }
              >
                Open group
              </Button>
            </div>
          </div>
          <InviteCta g={g} />
        </Card>
      </div>
    );
  }
  if (phase === 'loading')
    return (
      <div className="page narrow">
        <PageHead go={e} title="Create a group" />
      </div>
    );
  if (phase !== 'ready')
    return (
      <EmptyState
        title="Listings could not be loaded"
        action={<Button onClick={() => e('groups')}>Back to groups</Button>}
      />
    );
  return (
    <div className="page narrow">
      <PageHead
        go={e}
        title="Create a group"
        sub="Start a group for a property and invite other buyers."
        crumbs={[
          {
            label: 'Group buying',
            to: 'groups',
          },
          {
            label: 'Create group',
          },
        ]}
      />
      <Card>
        <div className="stack16">
          <Input
            label="Group name"
            req={true}
            value={o.name}
            error={m.name}
            placeholder="e.g. Kokapet 3 BHK Families"
            onChange={(g) =>
              l({
                ...o,
                name: g.target.value,
              })
            }
          />
          <div className="grid2">
            <Select
              label="Project"
              value={N}
              onChange={(g) => {
                (f(g.target.value),
                  l({
                    ...o,
                    propertyId: '',
                  }));
              }}
              options={[
                {
                  value: '',
                  label: 'Select project',
                },
                ...p.map((g) => {
                  let project = lookups.projects && lookups.projects[g];
                  return {
                    value: g,
                    label: project ? project.name + ' \xB7 ' + project.locality : g,
                  };
                }),
              ]}
            />
            <Select
              label="Preferred property"
              req={true}
              error={m.propertyId}
              value={o.propertyId}
              onChange={(g) => {
                let chosen = lookups.properties && lookups.properties[g.target.value];
                return l({
                  ...o,
                  propertyId: g.target.value,
                  config: (chosen && chosen.config) || '',
                });
              }}
              options={[
                {
                  value: '',
                  label: N ? 'Select property' : 'Select a project first',
                },
                ...listings
                  .filter((g) => !N || g.projectId === N)
                  .map((g) => ({
                    value: g.id,
                    label: `${g.title} \xB7 ${formatPrice(g.price)}`,
                  })),
              ]}
            />
          </div>
          {C && (
            <div className="sel-prop">
              <PropertyImage p={C} className="fav-img" />
              <div className="flex1">
                <b className="small">{C.title}</b>
                <div className="xs muted">
                  {((lookups.builders && lookups.builders[C.builderId]) || {}).name}
                  {' \xB7 '}
                  {formatPrice(C.price)}
                </div>
              </div>
              {x ? (
                <Badge tone="emerald">Builder tiers available</Badge>
              ) : (
                <Badge tone="amber">Tiers to be requested</Badge>
              )}
            </div>
          )}
          <div className="grid2">
            <Input
              label="Preferred unit configuration"
              value={o.config}
              onChange={(g) =>
                l({
                  ...o,
                  config: g.target.value,
                })
              }
            />
            <Input
              label="Target number of buyers"
              req={true}
              type="number"
              min={3}
              max={50}
              value={o.target}
              error={m.target}
              onChange={(g) =>
                l({
                  ...o,
                  target: g.target.value,
                })
              }
            />
          </div>
          <div className="grid2">
            <Input
              label="Group closing date"
              req={true}
              type="date"
              value={o.closing}
              error={m.closing}
              onChange={(g) =>
                l({
                  ...o,
                  closing: g.target.value,
                })
              }
            />
            <Select
              label="Invitation method"
              value={o.invite}
              onChange={(g) =>
                l({
                  ...o,
                  invite: g.target.value,
                })
              }
              options={['WhatsApp', 'Email', 'Copy link']}
            />
          </div>
          <Field label="Group visibility">
            <div className="vis-grid">
              {[
                ['Public', 'globe', 'Anyone can discover and join'],
                ['Private', 'lock', 'Invite-only, hidden from search'],
                ['Friends & family', 'users', 'Invite-only for people you know'],
              ].map(([g, S, I]) => (
                <button
                  key={g}
                  type="button"
                  className={cx('role-card', o.type === g && 'on')}
                  onClick={() =>
                    l({
                      ...o,
                      type: g,
                    })
                  }
                >
                  <Icon n={S} s={18} />
                  <b>{g}</b>
                  <span className="xs muted">{I}</span>
                </button>
              ))}
            </div>
          </Field>
          <Textarea
            label="Group description"
            value={o.desc}
            onChange={(g) =>
              l({
                ...o,
                desc: g.target.value,
              })
            }
            placeholder="Who is this group for?"
          />
          {C &&
            (x ? (
              <div>
                <b className="small">Builder-approved tiers that will apply</b>
                <TierLadder
                  g={{
                    ...x,
                    counts: {
                      ...x.counts,
                      verified: 1,
                    },
                  }}
                  preview={true}
                />
              </div>
            ) : (
              <Notice tone="warn">
                This property has no published group offer. Your group will request tier pricing
                from the builder; illustrative tiers are not approved until the builder confirms
                them.
              </Notice>
            ))}
          <div className="row gap8 end">
            <Button v="ghost" onClick={() => e('groups')}>
              Cancel
            </Button>
            <Button onClick={v}>{busy ? 'Creating…' : 'Create group'}</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
function InviteCta({ g: e }) {
  let [t, n] = useState(false);
  return (
    <div className="center mt16">
      <Button v="outline" icon="share" onClick={() => n(true)}>
        Invite members now
      </Button>
      <InviteModal open={t} onClose={() => n(false)} g={e} />
    </div>
  );
}
