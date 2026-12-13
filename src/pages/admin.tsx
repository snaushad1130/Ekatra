// @ts-nocheck
// Admin console pages.
import { useState } from 'react';
import { isGroupLive, maxSaving, maxTierTarget, useApp } from '../state/AppState';
import {
  Avatar,
  Badge,
  BarChart,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Funnel,
  Icon,
  LineChart,
  Modal,
  Notice,
  PageHead,
  ProgressBar,
  PropertyArt,
  SectionHead,
  Select,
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
import { GroupCounts, PropertyImage, TierLadder } from '../components/cards';
import { EmailPreview } from './buyer';
const SearchFilterRow = ({ q, setQ, ph = 'Search\u2026', children }) => (
  <div className="filter-row">
    <div className="search-input">
      <Icon n="search" s={16} />
      <input placeholder={ph} value={q} onChange={(a) => setQ(a.target.value)} />
    </div>
    {children}
  </div>
);
const Drawer = ({ open: e, onClose: t, title: n, children, footer: a }) => (
  <Modal open={e} onClose={t} title={n} footer={a} wide={true}>
    {children}
  </Modal>
);
const adminCrumbs = (e) => [
  {
    label: 'Admin',
    to: 'a-overview',
  },
  {
    label: e,
  },
];
export function AdminOverview({ go: e }) {
  let { s: t, sel } = useApp(),
    r = useIsMobile(),
    a = {
      builders: t.builders.filter((i) => ['Submitted', 'Under review'].includes(i.verification))
        .length,
      listings: t.properties.filter((i) => i.listingStatus === 'Pending approval').length,
      complaints: t.complaints.filter((i) => !['Resolved', 'Closed'].includes(i.status)).length,
      groups: t.groups.filter((i) => i.status === 'Draft' || i.flagged).length,
    };
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Platform overview"
        sub="Sunday, 22 November 2026"
        crumbs={adminCrumbs('Overview')}
      />
      <div className="grid4 stats">
        <StatCard
          label="Registered buyers"
          value={t.buyers.length}
          icon="users"
          trend={14}
          sub="this month"
        />
        <StatCard
          label="Builders"
          value={t.builders.length}
          icon="building"
          tone="navy"
          sub={`${t.builders.filter((i) => i.verification === 'Approved').length} verified`}
        />
        <StatCard
          label="Live group campaigns"
          value={t.groups.filter(isGroupLive).length}
          icon="tag"
          tone="emerald"
          sub={`${t.groups.reduce((i, s) => i + s.counts.interested, 0)} expressions of interest`}
        />
        <StatCard
          label="Booking value (simulated)"
          value={formatPrice(t.bookings.reduce((i, s) => i + s.price, 0))}
          icon="wallet"
          tone="gold"
          sub={`${t.bookings.length} booking requests`}
        />
      </div>
      <div className="grid4 stats mini-stats">
        {[
          ['Builder verifications', a.builders, 'a-verify'],
          ['Listing approvals', a.listings, 'a-listings'],
          ['Open complaints', a.complaints, 'a-complaints'],
          ['Campaigns to review', a.groups, 'a-campaigns'],
        ].map(([i, s, o]) => (
          <button key={i} className={cx('mini-stat', s > 0 && 'attn')} onClick={() => e(o)}>
            <b>{s}</b>
            <span>{i}</span>
            <Icon n="right" s={14} />
          </button>
        ))}
      </div>
      <div className="dash-grid">
        <div className="stack24 minw0">
          <Card>
            <SectionHead title="Marketplace activity" sub="Weekly" />
            <LineChart
              labels={['Oct 1', 'Oct 8', 'Oct 15', 'Oct 22', 'Oct 29', 'Nov 5', 'Nov 12', 'Nov 19']}
              series={[
                {
                  name: 'New buyers',
                  color: '#2E3426',
                  data: [22, 28, 31, 30, 41, 46, 52, 61],
                },
                {
                  name: 'Group joins',
                  color: '#4E6B3A',
                  data: [14, 19, 18, 26, 30, 38, 44, 57],
                },
              ]}
            />
          </Card>
          <Card>
            <SectionHead title="Group state distribution" />
            <BarChart
              data={[
                'Open',
                'Interest received',
                'Minimum target reached',
                'Offer confirmed',
                'Booking in progress',
                'Completed',
                'Expired',
                'Cancelled',
              ].map((i) => ({
                l: i.split(' ')[0],
                v: t.groups.filter((s) => s.status === i).length,
              }))}
              h={140}
              fmt={(i) => i + ' groups'}
            />
          </Card>
        </div>
        <div className="stack24">
          <Card>
            <SectionHead title="Needs attention" />
            {[...t.notifs.admin.slice(0, 3)].map((i) => (
              <div
                key={i.id}
                className={cx('notif-mini', !i.read && 'unread')}
                onClick={() => e(i.to[0])}
              >
                <Icon n={i.icon} s={16} />
                <div>
                  <b className="small">{i.title}</b>
                  <div className="xs muted">{i.body}</div>
                </div>
              </div>
            ))}
          </Card>
          <Card>
            <SectionHead
              title="Recent audit events"
              action={
                <Button v="ghost" size="sm" onClick={() => e('a-audit')}>
                  All
                </Button>
              }
            />
            {t.audit.slice(0, 5).map((i) => (
              <div key={i.id} className="audit-mini">
                <b className="xs">{i.action}</b>
                <span className="xs muted">
                  {i.actor}
                  {' \xB7 '}
                  {i.t}
                </span>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}
export function AdminBuyers({ go: e }) {
  let { s: t, a: n } = useApp(),
    [r, a] = useState(''),
    [i, s] = useState(''),
    [o, l] = useState(null),
    [m, h] = useState(null),
    c = t.buyers.filter(
      (w) =>
        (!r || (w.name + w.email + w.city).toLowerCase().includes(r.toLowerCase())) &&
        (!i || w.status === i),
    );
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Buyer management"
        sub={`${t.buyers.length} buyers`}
        crumbs={adminCrumbs('Buyers')}
      />
      <SearchFilterRow q={r} setQ={a} ph="Search name, email, city">
        <select className="input w-auto" value={i} onChange={(w) => s(w.target.value)}>
          <option value="">All statuses</option>
          <option>Active</option>
          <option>Flagged</option>
          <option>Suspended</option>
        </select>
      </SearchFilterRow>
      <Card pad={false}>
        <DataTable
          cols={[
            {
              label: 'Buyer',
              render: (w) => (
                <div className="row gap8">
                  <Avatar name={w.name} size={30} />
                  <div>
                    <b className="small">{w.name}</b>
                    <div className="xs muted">{w.email}</div>
                  </div>
                </div>
              ),
            },
            {
              label: 'City',
              key: 'city',
            },
            {
              label: 'Verified',
              render: (w) => <Badge>{w.verified ? 'Verified' : 'Pending verification'}</Badge>,
            },
            {
              label: 'Groups',
              render: (w) => t.groups.filter((C) => C.members.includes(w.id)).length,
            },
            {
              label: 'Joined',
              render: (w) => formatDate(w.joined),
            },
            {
              label: 'Status',
              render: (w) => <Badge>{w.status}</Badge>,
            },
          ]}
          rows={c}
          onRow={l}
        />
      </Card>
      <Drawer
        open={!!o}
        onClose={() => l(null)}
        title={o == null ? void 0 : o.name}
        footer={
          o && (
            <>
              {o.status !== 'Suspended' ? (
                <Button v="danger" icon="ban" onClick={() => h(o)}>
                  Suspend account
                </Button>
              ) : (
                <Button
                  v="outline"
                  onClick={() => {
                    (n.setUser('buyers', o.id, 'Active'), l(null));
                  }}
                >
                  Reinstate
                </Button>
              )}
              <Button onClick={() => l(null)}>Close</Button>
            </>
          )
        }
      >
        {o && (
          <div className="stack12">
            <div className="spec-grid">
              {[
                ['Email', o.email],
                ['Phone', o.phone],
                ['City', o.city],
                ['Joined', formatDate(o.joined)],
                ['Verified', o.verified ? 'Yes' : 'No'],
                ['Status', t.buyers.find((w) => w.id === o.id).status],
              ].map(([w, C]) => (
                <div key={w}>
                  <span className="xs muted">{w}</span>
                  <b className="small">{C}</b>
                </div>
              ))}
            </div>
            <b className="small">Groups</b>
            {t.groups
              .filter((w) => w.members.includes(o.id))
              .map((w) => (
                <div key={w.id} className="row between small">
                  <span>{w.name}</span>
                  <Badge>{w.status}</Badge>
                </div>
              ))}
            {o.status === 'Flagged' && (
              <Notice tone="err">
                Flagged: linked to complaint C-1044 (advance-payment requests) and C-1045 (identity
                documents).
              </Notice>
            )}
          </div>
        )}
      </Drawer>
      <ConfirmDialog
        open={!!m}
        onClose={() => h(null)}
        title={`Suspend ${m == null ? void 0 : m.name}?`}
        body="The user will be signed out and removed from active groups' counts pending review."
        confirmLabel="Suspend"
        tone="danger"
        onConfirm={() => {
          (n.setUser('buyers', m.id, 'Suspended'), l(null));
        }}
      />
    </div>
  );
}
export function AdminBuilders({ go: e }) {
  let { s: t, a: n } = useApp(),
    [r, a] = useState(''),
    [i, s] = useState(null),
    o = t.builders.filter((l) => !r || l.name.toLowerCase().includes(r.toLowerCase()));
  return (
    <div className="page">
      <PageHead go={e} title="Builder management" crumbs={adminCrumbs('Builders')} />
      <SearchFilterRow q={r} setQ={a} ph="Search builders" />
      <Card pad={false}>
        <DataTable
          cols={[
            {
              label: 'Builder',
              render: (l) => (
                <div className="row gap8">
                  <Avatar name={l.name} size={30} tone={l.logoTone} />
                  <div>
                    <b className="small">{l.name}</b>
                    <div className="xs muted">{l.contact}</div>
                  </div>
                </div>
              ),
            },
            {
              label: 'City',
              key: 'city',
            },
            {
              label: 'Projects',
              render: (l) => t.projects.filter((m) => m.builderId === l.id).length,
            },
            {
              label: 'Live groups',
              render: (l) => t.groups.filter((m) => m.builderId === l.id && isGroupLive(m)).length,
            },
            {
              label: 'Verification',
              render: (l) => <Badge>{l.verification}</Badge>,
            },
            {
              label: 'Status',
              render: (l) => <Badge>{l.status}</Badge>,
            },
          ]}
          rows={o}
          onRow={s}
        />
      </Card>
      <Drawer
        open={!!i}
        onClose={() => s(null)}
        title={i == null ? void 0 : i.name}
        footer={
          i && (
            <>
              {t.builders.find((l) => l.id === i.id).status !== 'Suspended' ? (
                <Button
                  v="danger"
                  icon="ban"
                  onClick={() => {
                    (n.setUser('builders', i.id, 'Suspended'), s(null));
                  }}
                >
                  Suspend builder
                </Button>
              ) : (
                <Button
                  v="outline"
                  onClick={() => {
                    (n.setUser('builders', i.id, 'Active'), s(null));
                  }}
                >
                  Reinstate
                </Button>
              )}
              <Button onClick={() => e('a-verify')}>Verification</Button>
            </>
          )
        }
      >
        {i && (
          <div className="spec-grid">
            {[
              ['Contact', i.contact],
              ['Email', i.email],
              ['Phone', i.phone],
              ['CIN', i.reg],
              ['GSTIN', i.gst],
              ['RERA', i.rera],
              ['Since', i.since],
              ['Delivered', i.projectsDelivered + ' projects'],
            ].map(([l, m]) => (
              <div key={l}>
                <span className="xs muted">{l}</span>
                <b className="small">{m}</b>
              </div>
            ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}
export function AdminVerification({ go: e }) {
  let { s: t, a: n } = useApp(),
    [r, a] = useState('queue'),
    [i, s] = useState(null),
    o = t.builders.filter((m) =>
      r === 'queue'
        ? [
            'Submitted',
            'Under review',
            'Additional information required',
            'Not submitted',
          ].includes(m.verification)
        : ['Approved', 'Rejected'].includes(m.verification),
    ),
    l = (m) =>
      m.docs || [
        {
          n: 'Certificate of incorporation',
        },
        {
          n: 'RERA promoter registration',
        },
        {
          n: 'GST certificate',
        },
        {
          n: 'Authorised signatory ID',
        },
      ];
  return (
    <div className="page">
      <PageHead go={e} title="Builder verification" crumbs={adminCrumbs('Builder verification')} />
      <Tabs
        tabs={[
          {
            value: 'queue',
            label: 'Queue',
            count: t.builders.filter((m) => ['Submitted', 'Under review'].includes(m.verification))
              .length,
          },
          {
            value: 'done',
            label: 'Decided',
          },
        ]}
        value={r}
        onChange={a}
      />
      <div className="stack12 mt16">
        {o.map((m) => (
          <Card key={m.id}>
            <div className="row gap12 wrap">
              <Avatar name={m.name} size={44} tone={m.logoTone} />
              <div className="flex1">
                <b>{m.name}</b>
                <div className="xs muted">
                  {m.contact}
                  {' \xB7 '}
                  {m.city}
                  {' \xB7 CIN '}
                  {m.reg}
                </div>
              </div>
              <Badge>{m.verification}</Badge>
              <Button size="sm" v="outline" onClick={() => s(m)}>
                Review
              </Button>
            </div>
          </Card>
        ))}
        {!o.length && <EmptyState icon="shieldok" title="Queue is clear" />}
      </div>
      <Drawer
        open={!!i}
        onClose={() => s(null)}
        title={`Verify ${i == null ? void 0 : i.name}`}
        footer={
          i && (
            <>
              <Button
                v="ghost"
                onClick={() => {
                  (n.verifyBuilder(i.id, 'Additional information required'), s(null));
                }}
              >
                Request info
              </Button>
              <Button
                v="danger"
                onClick={() => {
                  (n.verifyBuilder(i.id, 'Rejected'), s(null));
                }}
              >
                Reject
              </Button>
              <Button
                v="emerald"
                icon="check"
                onClick={() => {
                  (n.verifyBuilder(i.id, 'Approved'), s(null));
                }}
              >
                Approve builder
              </Button>
            </>
          )
        }
      >
        {i && (
          <div className="stack12">
            <div className="spec-grid">
              {[
                ['CIN', i.reg],
                ['GSTIN', i.gst],
                ['RERA', i.rera],
                ['Website', i.website],
                ['Email', i.email],
                ['Phone', i.phone],
              ].map(([m, h]) => (
                <div key={m}>
                  <span className="xs muted">{m}</span>
                  <b className="small">{h}</b>
                </div>
              ))}
            </div>
            <b className="small">Documents</b>
            {l(i).map((m) => (
              <div key={m.n} className="doc-up">
                <Icon n="file" s={18} />
                <span className="flex1 small">{m.n}</span>
                <span className="xs muted">{m.f || 'sample.pdf'}</span>
                <Badge tone="blue">Submitted</Badge>
              </div>
            ))}
            {i.verification === 'Under review' && (
              <Button v="ghost" size="sm" onClick={() => n.verifyBuilder(i.id, 'Under review')}>
                Keep under review
              </Button>
            )}
            {i.verification === 'Submitted' && (
              <Button
                v="outline"
                size="sm"
                onClick={() => {
                  (n.verifyBuilder(i.id, 'Under review'), s(null));
                }}
              >
                Mark under review
              </Button>
            )}
            <Notice tone="info">
              Checklist: CIN matches MCA records · RERA number valid on state portal · GSTIN active
              · signatory ID matches. (Manual checks — not automated in this prototype.)
            </Notice>
          </div>
        )}
      </Drawer>
    </div>
  );
}
export function AdminProjects({ go: e }) {
  let { s: t, a: n, sel } = useApp(),
    [a, i] = useState(''),
    s = t.projects.filter((o) => !a || (o.name + o.city).toLowerCase().includes(a.toLowerCase()));
  return (
    <div className="page">
      <PageHead go={e} title="Project management" crumbs={adminCrumbs('Projects')} />
      <SearchFilterRow q={a} setQ={i} />
      <Card pad={false}>
        <DataTable
          cols={[
            {
              label: 'Project',
              render: (o) => (
                <div className="row gap8">
                  <PropertyArt kind={o.kind} seed={o.seed} className="tbl-img" />
                  <div>
                    <b className="small">{o.name}</b>
                    <div className="xs muted">{sel.builder(o.builderId).name}</div>
                  </div>
                </div>
              ),
            },
            {
              label: 'Location',
              render: (o) => `${o.locality}, ${o.city}`,
            },
            {
              label: 'Category',
              key: 'category',
            },
            {
              label: 'Units',
              render: (o) => `${o.availableUnits}/${o.totalUnits}`,
            },
            {
              label: 'RERA',
              render: (o) => <span className="xs">{o.rera || '\u2014'}</span>,
            },
            {
              label: 'Status',
              render: (o) => <Badge>{o.status}</Badge>,
            },
            {
              label: '',
              render: (o) =>
                o.status === 'Pending approval' ? (
                  <div className="row gap4">
                    <Button
                      size="sm"
                      v="emerald"
                      onClick={(l) => {
                        (l.stopPropagation(), n.setProject(o.id, 'Published'));
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      v="ghost"
                      onClick={(l) => {
                        (l.stopPropagation(), n.setProject(o.id, 'Rejected'));
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                ) : null,
            },
          ]}
          rows={s}
        />
      </Card>
    </div>
  );
}
export function AdminListings({ go: e }) {
  let { s: t, a: n, sel } = useApp(),
    [a, i] = useState('Pending approval'),
    [s, o] = useState(null),
    [l, m] = useState('Duplicate listing'),
    h = t.properties.filter((c) => c.listingStatus === a);
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Property listing approvals"
        crumbs={adminCrumbs('Listing approvals')}
      />
      <Tabs
        tabs={['Pending approval', 'Published', 'Rejected'].map((c) => ({
          value: c,
          label: c,
          count: t.properties.filter((w) => w.listingStatus === c).length,
        }))}
        value={a}
        onChange={i}
      />
      <Card pad={false} className="mt16">
        <DataTable
          cols={[
            {
              label: 'Listing',
              render: (c) => (
                <div className="row gap8">
                  <PropertyImage p={c} className="tbl-img" />
                  <div>
                    <b className="small">{c.title}</b>
                    <div className="xs muted">{sel.proj(c.projectId).name}</div>
                  </div>
                </div>
              ),
            },
            {
              label: 'Builder',
              render: (c) => sel.builder(c.builderId).name,
            },
            {
              label: 'Category',
              key: 'category',
            },
            {
              label: 'Price',
              render: (c) => formatPrice(c.price),
            },
            {
              label: 'Status',
              render: (c) => <Badge>{c.listingStatus}</Badge>,
            },
          ]}
          rows={h}
          onRow={o}
          empty="No listings in this state"
        />
      </Card>
      <Drawer
        open={!!s}
        onClose={() => o(null)}
        title="Review listing"
        footer={
          s && s.listingStatus === 'Pending approval' ? (
            <>
              <Button
                v="danger"
                onClick={() => {
                  (n.setListing(s.id, 'Rejected'), o(null));
                }}
              >
                Reject listing
              </Button>
              <Button
                v="emerald"
                icon="check"
                onClick={() => {
                  (n.setListing(s.id, 'Published'), o(null));
                }}
              >
                {'Approve & publish'}
              </Button>
            </>
          ) : s && s.listingStatus === 'Published' ? (
            <Button
              v="danger"
              icon="flag"
              onClick={() => {
                (n.setListing(s.id, 'Rejected'), o(null));
              }}
            >
              Unpublish as fraudulent
            </Button>
          ) : (
            <Button
              onClick={() => {
                (n.setListing(s.id, 'Published'), o(null));
              }}
            >
              Restore
            </Button>
          )
        }
      >
        {s && (
          <div className="stack12">
            <PropertyImage p={s} className="review-img" />
            <h3>{s.title}</h3>
            <div className="spec-grid">
              {[
                [
                  'Builder',
                  sel.builder(s.builderId).name +
                    ' (' +
                    sel.builder(s.builderId).verification +
                    ')',
                ],
                ['Project', sel.proj(s.projectId).name],
                ['RERA', sel.proj(s.projectId).rera],
                ['Price', formatINR(s.price)],
                ['Area', s.area + ' sq ft'],
                ['\u20B9/sq ft', formatINR(Math.round(s.price / s.area))],
              ].map(([c, w]) => (
                <div key={c}>
                  <span className="xs muted">{c}</span>
                  <b className="small">{w}</b>
                </div>
              ))}
            </div>
            {s.listingStatus === 'Pending approval' && (
              <>
                <Select
                  label="Rejection reason (if rejecting)"
                  value={l}
                  onChange={(c) => m(c.target.value)}
                  options={[
                    'Duplicate listing',
                    'Missing RERA details',
                    'Price inconsistent with project',
                    'Misleading images',
                    'Suspected fraud',
                  ]}
                />
                <Notice tone="info">
                  Checks: builder verified · RERA present · price within range for locality · images
                  original.
                </Notice>
              </>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
export function AdminCategories({ go: e }) {
  let { s: t, a: n } = useApp(),
    [r, a] = useState('');
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Property categories"
        crumbs={adminCrumbs('Categories')}
        actions={
          <form
            className="row gap8"
            onSubmit={(i) => {
              (i.preventDefault(), r.trim() && (n.addCategory(r.trim()), a('')));
            }}
          >
            <input
              className="input"
              placeholder="New category"
              value={r}
              onChange={(i) => a(i.target.value)}
            />
            <Button type="submit" icon="plus">
              Add
            </Button>
          </form>
        }
      />
      <Card pad={false}>
        <DataTable
          cols={[
            {
              label: 'Category',
              render: (i) => (
                <div className="row gap8">
                  <span className="stat-ic ic-navy sm">
                    <Icon n={i.icon} s={15} />
                  </span>
                  <b className="small">{i.id}</b>
                </div>
              ),
            },
            {
              label: 'Group',
              key: 'group',
            },
            {
              label: 'Listings',
              render: (i) => t.properties.filter((s) => s.category === i.id).length,
            },
            {
              label: 'Enabled',
              render: (i) => (
                <Toggle
                  on={i.enabled}
                  onChange={() => n.toggleCategory(i.id)}
                  label={i.enabled ? 'Visible' : 'Hidden'}
                />
              ),
            },
          ]}
          rows={t.categories}
        />
      </Card>
    </div>
  );
}
export function AdminGroups({ go: e, title: t = 'Group buying campaigns', mode = 'all' }) {
  let { s: r, a, sel } = useApp(),
    [s, o] = useState(''),
    [l, m] = useState(''),
    [h, c] = useState(null),
    w = r.groups.filter(
      (C) => (!s || C.name.toLowerCase().includes(s.toLowerCase())) && (!l || C.status === l),
    );
  return (
    mode === 'monitor' && (w = w.filter((C) => isGroupLive(C) || C.flagged)),
    (
      <div className="page">
        <PageHead go={e} title={t} crumbs={adminCrumbs(t)} />
        <SearchFilterRow q={s} setQ={o} ph="Search groups">
          <select className="input w-auto" value={l} onChange={(C) => m(C.target.value)}>
            <option value="">All states</option>
            {[
              'Draft',
              'Open',
              'Interest received',
              'Minimum target reached',
              'Offer pending builder confirmation',
              'Offer confirmed',
              'Booking in progress',
              'Completed',
              'Expired',
              'Cancelled',
            ].map((C) => (
              <option key={C}>{C}</option>
            ))}
          </select>
        </SearchFilterRow>
        <Card pad={false}>
          <DataTable
            cols={[
              {
                label: 'Group',
                render: (C) => (
                  <div>
                    <b className="small">{C.name}</b>
                    {C.flagged && (
                      <Badge tone="red" icon="flag">
                        Flagged
                      </Badge>
                    )}
                    <div className="xs muted">
                      {sel.builder(C.builderId).name}
                      {' \xB7 '}
                      {C.type}
                    </div>
                  </div>
                ),
              },
              {
                label: 'Progress',
                render: (C) => (
                  <div
                    style={{
                      minWidth: 110,
                    }}
                  >
                    <ProgressBar value={C.counts.verified} max={maxTierTarget(C)} h={6} />
                    <span className="xs muted">
                      {C.counts.verified}/{maxTierTarget(C)}
                      {' verified \xB7 '}
                      {C.counts.interested}
                      {' int.'}
                    </span>
                  </div>
                ),
              },
              {
                label: 'Max saving',
                render: (C) =>
                  C.tiers.length ? ((maxSaving(C) / C.regular) * 100).toFixed(1) + '%' : '\u2014',
              },
              {
                label: 'Closes',
                render: (C) => formatDate(C.closing),
              },
              {
                label: 'State',
                render: (C) => <Badge>{C.status}</Badge>,
              },
            ]}
            rows={w}
            onRow={c}
          />
        </Card>
        <Drawer
          open={!!h}
          onClose={() => c(null)}
          title={h == null ? void 0 : h.name}
          footer={
            h && (
              <>
                {r.groups.find((C) => C.id === h.id).flagged ? (
                  <Button v="outline" onClick={() => a.flagGroup(h.id, false)}>
                    Remove flag
                  </Button>
                ) : (
                  <Button v="danger" icon="flag" onClick={() => a.flagGroup(h.id, true)}>
                    Flag campaign
                  </Button>
                )}
                {h.status === 'Draft' && (
                  <Button
                    v="emerald"
                    onClick={() => {
                      (a.approveGroup(h.id), c(null));
                    }}
                  >
                    {'Approve & open'}
                  </Button>
                )}
                {isGroupLive(h) && (
                  <Button
                    v="ghost"
                    onClick={() => {
                      (a.setGroupStatus(h.id, 'Cancelled'), c(null));
                    }}
                  >
                    Force cancel
                  </Button>
                )}
                <Button
                  onClick={() =>
                    e('group', {
                      id: h.id,
                    })
                  }
                >
                  Open group
                </Button>
              </>
            )
          }
        >
          {h &&
            (() => {
              let C = r.groups.find((x) => x.id === h.id);
              return (
                <div className="stack12">
                  <GroupCounts c={C.counts} small={true} />
                  <TierLadder g={C} preview={true} />
                  <Notice
                    tone={
                      C.counts.interested > 0 && C.counts.verified / C.counts.interested < 0.5
                        ? 'warn'
                        : 'info'
                    }
                  >
                    {'Verified ratio '}
                    {C.counts.interested
                      ? Math.round((C.counts.verified / C.counts.interested) * 100)
                      : 0}
                    %. Low ratios may indicate fake sign-ups.
                  </Notice>
                </div>
              );
            })()}
        </Drawer>
      </div>
    )
  );
}
export const AdminGroupMonitor = ({ go: e }) => (
  <AdminGroups go={e} title="Group monitoring" mode="monitor" />
);
export function AdminPricing({ go: e }) {
  let { s, a: n, sel } = useApp(),
    a = s.groups.flatMap((s) =>
      s.tiers.map((o, l) => ({
        id: s.id + l,
        g: s,
        t: o,
        i: l,
      })),
    ),
    i = a.filter((s) => (s.g.regular - s.t.price) / s.g.regular > 0.1);
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Discount & pricing offer monitoring"
        crumbs={adminCrumbs('Pricing offers')}
      />
      {i.length > 0 ? (
        <Notice tone="warn">
          {i.length}
          {' tier(s) exceed a 10% discount \u2014 review for misleading pricing.'}
        </Notice>
      ) : (
        <Notice tone="ok">No tiers exceed the 10% discount threshold.</Notice>
      )}
      <Card pad={false} className="mt16">
        <DataTable
          cols={[
            {
              label: 'Group',
              render: (s) => <span className="small">{s.g.name}</span>,
            },
            {
              label: 'Tier',
              render: (s) => `T${s.i + 1} \xB7 ${s.t.n} buyers`,
            },
            {
              label: 'Regular',
              render: (s) => formatPrice(s.g.regular),
            },
            {
              label: 'Tier price',
              render: (s) => formatPrice(s.t.price),
            },
            {
              label: 'Discount',
              render: (s) => (((s.g.regular - s.t.price) / s.g.regular) * 100).toFixed(1) + '%',
            },
            {
              label: 'Builder approval',
              render: (s) => (
                <Badge tone={s.t.approved ? 'emerald' : 'amber'}>
                  {s.t.approved ? 'Approved' : 'Pending'}
                </Badge>
              ),
            },
            {
              label: 'Admin',
              render: (s) =>
                s.g.status === 'Draft' ? (
                  <Button size="sm" onClick={() => n.approveGroup(s.g.id)}>
                    Approve
                  </Button>
                ) : s.g.flagged ? (
                  <Badge tone="red">Flagged</Badge>
                ) : (
                  <Badge tone="emerald">Approved</Badge>
                ),
            },
          ]}
          rows={a}
        />
      </Card>
    </div>
  );
}
export function AdminBookings({ go: e }) {
  let { s, sel } = useApp();
  return (
    <div className="page">
      <PageHead go={e} title="Booking monitoring" crumbs={adminCrumbs('Bookings')} />
      <div className="grid4 stats">
        {['Awaiting builder', 'Token pending', 'Agreement pending', 'Confirmed'].map((r) => (
          <StatCard
            key={r}
            label={r}
            value={s.bookings.filter((a) => a.status === r).length}
            icon="file"
            tone={r === 'Confirmed' ? 'emerald' : 'navy'}
          />
        ))}
      </div>
      <Card pad={false}>
        <DataTable
          cols={[
            {
              label: 'Buyer',
              render: (r) => {
                var a;
                return (a = sel.buyer(r.buyerId)) == null ? void 0 : a.name;
              },
            },
            {
              label: 'Property',
              render: (r) => <span className="small">{sel.prop(r.propertyId).title}</span>,
            },
            {
              label: 'Unit',
              key: 'unit',
            },
            {
              label: 'Group',
              render: (r) => {
                var a;
                return (
                  <span className="xs">{(a = sel.group(r.groupId)) == null ? void 0 : a.name}</span>
                );
              },
            },
            {
              label: 'Price',
              render: (r) => formatPrice(r.price),
            },
            {
              label: 'Stage',
              render: (r) => `${r.step + 1}/5 \xB7 ${r.steps[r.step]}`,
            },
            {
              label: 'Status',
              render: (r) => <Badge>{r.status}</Badge>,
            },
          ]}
          rows={s.bookings}
        />
      </Card>
    </div>
  );
}
export function AdminTransactions({ go: e }) {
  let { s } = useApp();
  return (
    <div className="page">
      <PageHead go={e} title="Transaction monitoring" crumbs={adminCrumbs('Transactions')} />
      <Notice tone="warn">
        All transactions are simulated in this prototype; no payment gateway is connected.
      </Notice>
      <Card pad={false} className="mt16">
        <DataTable
          cols={[
            {
              label: 'Transaction',
              key: 'id',
            },
            {
              label: 'Party',
              key: 'party',
            },
            {
              label: 'Type',
              key: 'type',
            },
            {
              label: 'Amount',
              right: true,
              render: (n) => formatINR(n.amount),
            },
            {
              label: 'Date',
              render: (n) => formatDate(n.date),
            },
            {
              label: 'Status',
              render: (n) => <Badge>{n.status}</Badge>,
            },
          ]}
          rows={s.transactions}
        />
      </Card>
    </div>
  );
}
export function AdminComplaints({ go: e }) {
  let { s: t, a: n, toast } = useApp(),
    [a, i] = useState(null),
    [s, o] = useState('');
  return (
    <div className="page">
      <PageHead go={e} title="Complaints & disputes" crumbs={adminCrumbs('Complaints')} />
      <Card pad={false}>
        <DataTable
          cols={[
            {
              label: 'ID',
              key: 'id',
            },
            {
              label: 'Subject',
              render: (l) => <b className="small">{l.subject}</b>,
            },
            {
              label: 'Raised by',
              key: 'by',
            },
            {
              label: 'Against',
              key: 'against',
            },
            {
              label: 'Priority',
              render: (l) => (
                <Badge
                  tone={l.priority === 'High' ? 'red' : l.priority === 'Medium' ? 'amber' : 'grey'}
                >
                  {l.priority}
                </Badge>
              ),
            },
            {
              label: 'Date',
              render: (l) => formatDate(l.date),
            },
            {
              label: 'Status',
              render: (l) => <Badge>{l.status}</Badge>,
            },
          ]}
          rows={t.complaints}
          onRow={(l) => {
            (i(l), o(''));
          }}
        />
      </Card>
      <Drawer
        open={!!a}
        onClose={() => i(null)}
        title={a && `${a.id} \xB7 ${a.subject}`}
        footer={
          a && (
            <>
              <Button
                v="ghost"
                onClick={() => {
                  (n.setComplaint(a.id, 'Escalated'), i(null));
                }}
              >
                Escalate
              </Button>
              <Button
                v="outline"
                onClick={() => {
                  (n.setComplaint(a.id, 'Investigating'), i(null));
                }}
              >
                Investigating
              </Button>
              <Button
                v="emerald"
                onClick={() => {
                  (n.setComplaint(a.id, 'Resolved'), i(null));
                }}
              >
                Resolve
              </Button>
            </>
          )
        }
      >
        {a && (
          <div className="stack12">
            <div className="spec-grid">
              {[
                ['Raised by', a.by],
                ['Against', a.against],
                ['Priority', a.priority],
                ['Status', t.complaints.find((l) => l.id === a.id).status],
              ].map(([l, m]) => (
                <div key={l}>
                  <span className="xs muted">{l}</span>
                  <b className="small">{m}</b>
                </div>
              ))}
            </div>
            {a.against.includes('4471') && (
              <Button
                v="danger"
                size="sm"
                icon="ban"
                onClick={() => {
                  n.setUser('buyers', 'b11', 'Suspended');
                }}
              >
                Suspend Unknown User 4471
              </Button>
            )}
            <Textarea label="Internal note" value={s} onChange={(l) => o(l.target.value)} />
            <Button
              size="sm"
              v="outline"
              disabled={!s.trim()}
              onClick={() => {
                (o(''), toast('Internal note added'));
              }}
            >
              Add note
            </Button>
          </div>
        )}
      </Drawer>
    </div>
  );
}
export function AdminNotifications({ go: e }) {
  let { s: t } = useApp(),
    [n, r] = useState('email'),
    [a, i] = useState(0),
    s = [
      {
        title: 'Someone joined your group',
        body: 'Kiran Rao joined \u201CReddy Family & Friends \u2014 Skyline\u201D.',
      },
      {
        title: 'Your group reached 50% of its target',
        body: 'Kokapet Lake-view 3 BHK Buyers is halfway to Tier 3.',
      },
      {
        title: 'A new pricing tier has been unlocked',
        body: 'Tier 2 (\u20B976 L) threshold reached \u2014 awaiting your acceptance.',
      },
      {
        title: 'Builder approved the group offer',
        body: 'Aurevia Developers confirmed \u20B976 L per unit until 31 Dec.',
      },
      {
        title: 'Site visit confirmed',
        body: 'Sat 28 Nov, 10:30 AM at Aurevia Skyline.',
      },
      {
        title: 'Builder responded to your enquiry',
        body: 'Floor-rise charges apply as per the price list.',
      },
      {
        title: 'Group offer expires soon',
        body: 'Offer ends in 3 days.',
      },
      {
        title: 'Booking status changed',
        body: 'Unit B-1104: Token pending.',
      },
    ];
  return (
    <div className="page">
      <PageHead go={e} title="Notification templates" crumbs={adminCrumbs('Notifications')} />
      <div className="grid-1-2">
        <Card pad={false}>
          {s.map((o, l) => (
            <button key={l} className={cx('tpl', a === l && 'on')} onClick={() => i(l)}>
              <Icon n="bell" s={15} />
              <span className="small">{o.title}</span>
            </button>
          ))}
        </Card>
        <Card>
          <Tabs
            tabs={[
              {
                value: 'email',
                label: 'Email',
              },
              {
                value: 'sms',
                label: 'SMS',
              },
              {
                value: 'whatsapp',
                label: 'WhatsApp',
              },
            ]}
            value={n}
            onChange={r}
          />
          <div className="preview-wrap mt16">
            <EmailPreview ch={n} n={s[a]} />
          </div>
          <p className="xs muted center mt12">Simulated — the prototype sends no messages.</p>
        </Card>
      </div>
    </div>
  );
}
export function AdminReports({ go: e }) {
  let { s: t, toast } = useApp(),
    [r, a] = useState('Group performance');
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Reports & analytics"
        crumbs={adminCrumbs('Reports')}
        actions={
          <Button
            v="outline"
            icon="copy"
            onClick={() => {
              let i = t.groups.map((s) =>
                [s.name, s.status, s.counts.interested, s.counts.verified, s.counts.confirmed].join(
                  ',',
                ),
              ).join(`
`);
              try {
                navigator.clipboard
                  .writeText(
                    `name,status,interested,verified,confirmed
` + i,
                  )
                  .then(
                    () => toast('CSV copied to clipboard'),
                    () => toast('Clipboard blocked in this view', 'err'),
                  );
              } catch {
                toast('Clipboard blocked in this view', 'err');
              }
            }}
          >
            Copy CSV
          </Button>
        }
      />
      <Tabs
        tabs={['Group performance', 'Builder performance', 'City demand']}
        value={r}
        onChange={a}
      />
      <div className="grid2 mt16">
        {r === 'Group performance' && (
          <>
            <Card>
              <SectionHead title={'Conversion funnel \u2014 all groups'} />
              <Funnel
                steps={['interested', 'verified', 'accepted', 'bookingReq', 'confirmed'].map(
                  (i, s) => ({
                    l: [
                      'Interested',
                      'Verified',
                      'Accepted offer',
                      'Booking requests',
                      'Confirmed',
                    ][s],
                    v: t.groups.reduce((o, l) => o + l.counts[i], 0),
                  }),
                )}
              />
            </Card>
            <Card>
              <SectionHead title="Outcome of closed groups" />
              <BarChart
                data={['Completed', 'Booking in progress', 'Expired', 'Cancelled'].map((i) => ({
                  l: i.split(' ')[0],
                  v: t.groups.filter((s) => s.status === i).length,
                }))}
                fmt={(i) => i + ' groups'}
              />
            </Card>
          </>
        )}
        {r === 'Builder performance' && (
          <>
            <Card>
              <SectionHead title="Interested buyers by builder" />
              <BarChart
                data={t.builders
                  .filter((i) => i.verification === 'Approved')
                  .map((i) => ({
                    l: i.name.split(' ')[0],
                    v: t.groups
                      .filter((s) => s.builderId === i.id)
                      .reduce((s, o) => s + o.counts.interested, 0),
                  }))}
              />
            </Card>
            <Card>
              <SectionHead title="Confirmed bookings by builder" />
              <BarChart
                color="var(--emerald)"
                data={t.builders
                  .filter((i) => i.verification === 'Approved')
                  .map((i) => ({
                    l: i.name.split(' ')[0],
                    v: t.groups
                      .filter((s) => s.builderId === i.id)
                      .reduce((s, o) => s + o.counts.confirmed, 0),
                  }))}
              />
            </Card>
          </>
        )}
        {r === 'City demand' && (
          <>
            <Card>
              <SectionHead title="Listings by city" />
              <BarChart
                data={[
                  'Hyderabad',
                  'Bengaluru',
                  'Chennai',
                  'Pune',
                  'Vijayawada',
                  'Visakhapatnam',
                ].map((i) => ({
                  l: i.slice(0, 6),
                  v: t.properties.filter((s) => s.city === i).length,
                }))}
              />
            </Card>
            <Card>
              <SectionHead title="Group interest by city" />
              <BarChart
                color="var(--gold)"
                data={['Hyderabad', 'Bengaluru', 'Pune', 'Vijayawada', 'Visakhapatnam'].map(
                  (i) => ({
                    l: i.slice(0, 6),
                    v: t.groups
                      .filter((s) => t.properties.find((o) => o.id === s.propertyId).city === i)
                      .reduce((s, o) => s + o.counts.interested, 0),
                  }),
                )}
              />
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
export function AdminAudit({ go: e }) {
  let { s } = useApp(),
    [n, r] = useState(''),
    a = s.audit.filter(
      (i) => !n || (i.actor + i.action + i.target).toLowerCase().includes(n.toLowerCase()),
    );
  return (
    <div className="page">
      <PageHead go={e} title="User activity & audit logs" crumbs={adminCrumbs('Audit logs')} />
      <SearchFilterRow q={n} setQ={r} ph="Search actor, action or target" />
      <Card pad={false}>
        <DataTable
          cols={[
            {
              label: 'Time',
              render: (i) => <span className="xs nowrap">{i.t}</span>,
            },
            {
              label: 'Actor',
              key: 'actor',
            },
            {
              label: 'Action',
              render: (i) => <b className="small">{i.action}</b>,
            },
            {
              label: 'Target',
              render: (i) => <span className="small">{i.target}</span>,
            },
          ]}
          rows={a}
        />
      </Card>
    </div>
  );
}
export function AdminSettings({ go: e }) {
  let { s, a: n, toast } = useApp(),
    a = s.settings;
  return (
    <div className="page narrow">
      <PageHead go={e} title="Platform settings" crumbs={adminCrumbs('Settings')} />
      <Card>
        <h3>Group buying rules</h3>
        <div className="stack16 mt12">
          <div className="row between gap12">
            <div>
              <b className="small">Maximum group duration</b>
              <div className="xs muted">Days from creation to closing</div>
            </div>
            <input
              className="input w-auto"
              type="number"
              value={a.maxGroupDays}
              onChange={(i) => n.setSetting('maxGroupDays', +i.target.value)}
            />
          </div>
          <div className="row between gap12">
            <div>
              <b className="small">Minimum buyers between tiers</b>
            </div>
            <input
              className="input w-auto"
              type="number"
              value={a.minTierGap}
              onChange={(i) => n.setSetting('minTierGap', +i.target.value)}
            />
          </div>
          <div className="row between">
            <div>
              <b className="small">Require phone verification to count toward tiers</b>
            </div>
            <Toggle on={a.requirePhone} onChange={(i) => n.setSetting('requirePhone', i)} />
          </div>
          <div className="row between">
            <div>
              <b className="small">Auto-expire groups after closing date</b>
            </div>
            <Toggle on={a.autoExpire} onChange={(i) => n.setSetting('autoExpire', i)} />
          </div>
          <div className="row between">
            <div>
              <b className="small">Manual moderation of new listings</b>
            </div>
            <Toggle on={a.moderation} onChange={(i) => n.setSetting('moderation', i)} />
          </div>
        </div>
      </Card>
      <Card className="mt16">
        <h3>Commercials</h3>
        <div className="row between gap12 mt12">
          <div>
            <b className="small">Platform success fee (% of booking value)</b>
            <div className="xs muted">Charged to builders on confirmed bookings (illustrative)</div>
          </div>
          <input
            className="input w-auto"
            type="number"
            step="0.1"
            value={a.platformFee}
            onChange={(i) => n.setSetting('platformFee', +i.target.value)}
          />
        </div>
      </Card>
      <Card className="mt16">
        <h3>Legal disclaimers</h3>
        <Textarea
          label="Shown on every group page"
          defaultValue="Ekatra does not guarantee legal title, property quality, financing or purchase completion. Savings are estimates until confirmed by the builder."
        />
        <div className="row end mt12">
          <Button onClick={() => toast('Settings saved')}>Save settings</Button>
        </div>
      </Card>
    </div>
  );
}
