// @ts-nocheck
import { categoryKind } from '../data/seed';
import {
  approvedTierIndex,
  currentPrice,
  maxSaving,
  maxTierTarget,
  nextTier,
  reachedTierIndex,
  useApp,
} from '../state/AppState';
import {
  Badge,
  Button,
  Icon,
  IconButton,
  ProgressBar,
  PropertyArt,
  cx,
  daysUntil,
  formatDate,
  formatINR,
  formatPrice,
  useIsMobile,
} from './ui';
export const PropertyImage = ({ p, view: t = 'ext', className: n, style: r }) => (
  <PropertyArt
    kind={categoryKind(p.category)}
    seed={p.seed}
    sky={p.sky}
    view={t}
    className={n}
    style={r}
    label={p.title}
  />
);
export function PropertyCard({ p: e, go, list }) {
  let { s: r, a, sel } = useApp(),
    s = e.groupId && sel.group(e.groupId),
    o = sel.proj(e.projectId),
    l = sel.builder(e.builderId),
    m = r.favs.includes(e.id),
    h = r.compare.includes(e.id),
    c = () =>
      go('property', {
        id: e.id,
      });
  return (
    <div className={cx('pcard', list && 'pcard-list')}>
      <div className="pcard-media" onClick={c}>
        <PropertyImage p={e} />
        <div className="pcard-tags">
          {s &&
            [
              'Open',
              'Interest received',
              'Minimum target reached',
              'Offer confirmed',
              'Offer pending builder confirmation',
            ].includes(s.status) && (
              <Badge tone="emerald" icon="users">
                Group buying
              </Badge>
            )}
          <Badge>{e.status}</Badge>
        </div>
        <IconButton
          n="heart"
          label={m ? 'Remove from saved' : 'Save property'}
          active={m}
          className="pcard-fav"
          onClick={(w) => {
            (w.stopPropagation(), a.toggleFav(e.id));
          }}
        />
      </div>
      <div className="pcard-body">
        <div className="row between gap8">
          <span className="eyebrow">
            {e.category}
            {' \xB7 '}
            {e.config}
          </span>
          {(o == null ? void 0 : o.rera) && !o.rera.startsWith('N/A') && (
            <span className="rera" title={'RERA ' + o.rera}>
              <Icon n="shieldok" s={13} />
              RERA
            </span>
          )}
        </div>
        <h3 className="pcard-title" onClick={c}>
          {e.title}
        </h3>
        <div className="muted small row gap4">
          <Icon n="pin" s={13} />
          {o == null ? void 0 : o.name}
          {' \xB7 '}
          {e.locality}
          {', '}
          {e.city}
        </div>
        <div className="pcard-specs">
          {e.beds ? (
            <span>
              <Icon n="bed" s={14} />
              {e.beds}
              {' Beds'}
            </span>
          ) : null}
          {e.baths ? (
            <span>
              <Icon n="bath" s={14} />
              {e.baths}
              {' Baths'}
            </span>
          ) : null}
          <span>
            <Icon n="area" s={14} />
            {e.area.toLocaleString('en-IN')}
            {' sq ft'}
          </span>
        </div>
        <div className="pcard-price">
          <div>
            <div className="price">{formatPrice(e.price)}</div>
            <div className="muted xs">
              {formatINR(Math.round(e.price / e.area))}
              {'/sq ft \xB7 by '}
              {l == null ? void 0 : l.name}
            </div>
          </div>
          {s && s.tiers.length > 0 && (
            <div className="pcard-group">
              <span className="xs muted">Group from</span>
              <b className="text-emerald">{formatPrice(s.tiers[s.tiers.length - 1].price)}</b>
              <span className="xs muted">
                {s.counts.interested}
                {' interested'}
              </span>
            </div>
          )}
        </div>
        <div className="row gap8 pcard-actions">
          <Button v="outline" size="sm" onClick={c}>
            View details
          </Button>
          <button className={cx('linkbtn', h && 'on')} onClick={() => a.toggleCompare(e.id)}>
            <Icon n={h ? 'check' : 'columns'} s={14} />
            {h ? 'Comparing' : 'Compare'}
          </button>
        </div>
      </div>
    </div>
  );
}
export function GroupCard({ g, go, compact }) {
  let { s: r, sel } = useApp(),
    i = sel.prop(g.propertyId),
    s = sel.proj(g.projectId),
    o = sel.builder(g.builderId),
    l = reachedTierIndex(g),
    m = nextTier(g),
    h = maxTierTarget(g),
    c = approvedTierIndex(g),
    w = daysUntil(g.closing);
  return (
    <div
      className="gcard card-click"
      onClick={() =>
        go('group', {
          id: g.id,
        })
      }
    >
      <div className="gcard-media">
        <PropertyImage p={i} />
        <div className="pcard-tags">
          <Badge>{g.status}</Badge>
          {g.type !== 'Public' && <Badge icon="lock">{g.type}</Badge>}
        </div>
        {r.joined[g.id] && (
          <span className="joined-pill">
            <Icon n="check" s={12} w={2.6} />
            Joined
          </span>
        )}
      </div>
      <div className="gcard-body">
        <div className="eyebrow">{o.name}</div>
        <h3 className="gcard-title">{g.name}</h3>
        <div className="muted small row gap4">
          <Icon n="pin" s={13} />
          {s.name}
          {' \xB7 '}
          {i.locality}
          {', '}
          {i.city}
        </div>
        <div className="gcard-prices">
          <div>
            <span className="xs muted">Regular price</span>
            <s className="muted">{formatPrice(g.regular)}</s>
          </div>
          <div>
            <span className="xs muted">{c >= 0 ? 'Current approved offer' : 'Current offer'}</span>
            <b className={c >= 0 ? 'text-emerald' : ''}>
              {c >= 0 ? formatPrice(currentPrice(g)) : 'Regular'}
            </b>
          </div>
          <div>
            <span className="xs muted">Save up to (est.)</span>
            <b className="text-gold">{formatPrice(maxSaving(g))}</b>
          </div>
        </div>
        <div className="gcard-progress">
          <div className="row between small">
            <span>
              <b>{g.counts.verified}</b>
              {' verified \xB7 '}
              {g.counts.interested}
              {' interested'}
            </span>
            <span className="muted">
              {'Target '}
              {h}
            </span>
          </div>
          <ProgressBar value={g.counts.verified} max={h} marks={g.tiers.map((C) => C.n)} />
          <div className="row between xs muted">
            <span>
              {m ? (
                <>
                  {'Next: '}
                  <b className="ink">{formatPrice(m.price)}</b>
                  {' at '}
                  {m.n}
                  {' verified ('}
                  {m.n - g.counts.verified}
                  {' more)'}
                </>
              ) : l >= 0 ? (
                'All tiers reached'
              ) : (
                '\u2014'
              )}
            </span>
            {!compact && (
              <span className={w <= 7 && w >= 0 ? 'text-amber' : ''}>
                {w >= 0 ? `Closes in ${w}d` : 'Closed ' + formatDate(g.closing)}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
export function TierLadder({ g, preview }) {
  let n = reachedTierIndex(g),
    r = maxTierTarget(g),
    a = approvedTierIndex(g),
    i = useIsMobile(),
    s = [
      {
        n: 0,
        price: g.regular,
        benefit: 'List price',
        approved: true,
        regular: true,
      },
      ...g.tiers,
    ];
  return (
    <div className={cx('ladder', i && 'ladder-m')}>
      {s.map((o, l) => {
        let m = l - 1,
          h = o.regular || g.counts.verified >= o.n,
          c = o.regular ? n < 0 : m === n,
          w = o.regular
            ? n < 0
              ? 'current'
              : 'past'
            : h
              ? o.approved
                ? 'approved'
                : 'pending'
              : 'locked';
        return (
          <div key={l} className={cx('tier', 'tier-' + w, c && 'tier-cur')}>
            <div className="tier-rail">
              <span className="tier-node">
                {w === 'locked' ? <Icon n="lock" s={13} /> : <Icon n="check" s={13} w={2.6} />}
              </span>
            </div>
            <div className="tier-main">
              <div className="row between wrap gap8">
                <div>
                  <div className="tier-name">
                    {o.regular ? 'Regular price' : `Tier ${m + 1} \xB7 ${o.n} verified buyers`}
                  </div>
                  {o.benefit && !o.regular && (
                    <div className="xs muted">
                      {'+ '}
                      {o.benefit}
                    </div>
                  )}
                </div>
                <div className="tier-price">
                  <b>{formatPrice(o.price)}</b>
                  {!o.regular && (
                    <span className="xs text-emerald">
                      {'Save '}
                      {formatPrice(g.regular - o.price)}
                      {' (est.)'}
                    </span>
                  )}
                </div>
              </div>
              {!o.regular && (
                <div className="tier-state">
                  {w === 'locked' && (
                    <span className="muted xs">
                      {o.n - g.counts.verified}
                      {' more verified buyers needed'}
                    </span>
                  )}
                  {w === 'pending' && (
                    <Badge tone="amber" icon="clock">
                      Threshold reached · awaiting builder confirmation
                    </Badge>
                  )}
                  {w === 'approved' && (
                    <Badge tone="emerald" icon="shieldok">
                      {g.status === 'Offer confirmed' ||
                      g.status === 'Booking in progress' ||
                      g.status === 'Completed'
                        ? 'Builder-confirmed offer'
                        : 'Builder-approved terms'}
                    </Badge>
                  )}
                  {!h && o.approved && (
                    <span className="xs muted">{' \xB7 terms pre-approved by builder'}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
      {!preview && (
        <p className="xs muted ladder-note">
          <Icon n="info" s={13} />
          {
            ' Savings are estimates against the regular base price. A tier becomes an approved offer only when the builder confirms its conditions. Joining is an expression of interest, not a booking.'
          }
        </p>
      )}
    </div>
  );
}
export const GroupCounts = ({ c, small }) => {
  let n = [
    ['Interested', c.interested, 'Expressed interest'],
    ['Verified', c.verified, 'Phone/email verified'],
    ['Accepted offer', c.accepted, 'Accepted builder terms'],
    ['Booking requests', c.bookingReq, 'Submitted to builder'],
    ['Confirmed bookings', c.confirmed, 'Confirmed by builder'],
  ];
  return (
    <div className={cx('bfunnel', small && 'bfunnel-sm')}>
      {n.map(([r, a, i], s) => (
        <div key={r} className={'bf bf' + s}>
          <b>{a}</b>
          <span>{r}</span>
          {!small && <em>{i}</em>}
        </div>
      ))}
    </div>
  );
};
