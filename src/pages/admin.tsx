// @ts-nocheck
// Admin console pages.
import { useEffect, useRef, useState } from 'react';
import { addAdminCategory, getAdminAudit, getAdminBookings, getAdminBuilders, getAdminBuyers, getAdminCategories, getAdminComplaints, getAdminGroups, getAdminListings, getAdminNotificationTemplates, getAdminOverview, getAdminProjects, getAdminReports, getAdminSettings, getAdminVerifications, openAdminDocument, rejectAdminBuilder, saveAdminSettings, setAdminBuyerStatus, setAdminCategoryEnabled, updateAdminComplaint, updateAdminGroup, updateAdminListing, updateAdminProject, updateAdminVerification } from '../api/admin';
import { BOOKING_STEPS } from '../api/bookings';
import { isGroupLive, maxSaving, maxTierTarget, tierDiscount, useApp } from '../state/AppState';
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
  Input,
  PageHead,
  ProgressBar,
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
const OVERVIEW_STATUSES = [
  'Open',
  'Interest received',
  'Minimum target reached',
  'Offer confirmed',
  'Booking in progress',
  'Completed',
  'Expired',
  'Cancelled',
];
const overviewToday = () => {
  let n = new Date(),
    days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];
  return days[n.getDay()] + ', ' + n.getDate() + ' ' + months[n.getMonth()] + ' ' + n.getFullYear();
};
const refusedAdmin = (error) =>
  !!(error && (error.code === 'unauthenticated' || error.code === 'account_unavailable'));
const useAdminBoard = (load) => {
  let [board, setBoard] = useState(null),
    [phase, setPhase] = useState('loading');
  useEffect(() => {
    let current = true;
    load()
      .then((data) => {
        if (!current) return;
        setBoard(data);
        setPhase('ready');
      })
      .catch((error) => {
        if (!current) return;
        setBoard(null);
        setPhase(refusedAdmin(error) ? 'refused' : 'failed');
      });
    return () => {
      current = false;
    };
  }, [load]);
  return [board, setBoard, phase];
};
const AdminSignIn = ({ go: e, page: t }) => (
  <div className="page narrow">
    <EmptyState
      icon="lock"
      title="Please sign in to continue"
      sub="This page is part of your account."
      action={
        <div className="row gap8 center">
          <Button
            onClick={() =>
              e('login', {
                next: t,
                nextParams: {},
              })
            }
          >
            Sign in
          </Button>
          <Button v="outline" onClick={() => e('register')}>
            Create account
          </Button>
        </div>
      }
    />
  </div>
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
  let [board, , phase] = useAdminBoard(getAdminOverview),
    [auditBoard] = useAdminBoard(getAdminAudit);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-overview" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Platform overview" crumbs={adminCrumbs('Overview')} />
      </div>
    );
  let stored = board,
    buyerTrend =
      stored && stored.buyers_last_month > 0
        ? Math.round(
            ((stored.buyers_this_month - stored.buyers_last_month) / stored.buyers_last_month) * 100,
          )
        : undefined,
    buyerSub =
      stored && stored.buyers_last_month > 0
        ? 'this month'
        : (stored ? stored.buyers_this_month : 0) + ' joined this month',
    tiles = {
      builders: stored ? stored.verifications : 0,
      listings: stored ? stored.listings : 0,
      complaints: stored ? stored.complaints : 0,
      groups: stored ? stored.drafts : 0,
    },
    weeks =
      stored && stored.weeks.length
        ? stored.weeks
        : OVERVIEW_STATUSES.slice(0, 8).map(() => ({ label: '\u2014', buyers: 0, joins: 0 })),
    attention = ((stored && stored.attention) || []).map((i, n) => ({
      id: i.page + '-' + n,
      icon: i.icon,
      title: i.title,
      body: i.body,
      read: true,
      to: [i.page],
    })),
    statuses = (stored && stored.statuses.length
      ? stored.statuses
      : OVERVIEW_STATUSES.map((i) => ({ status: i, total: 0 }))
    ).map((i) => ({
      l: i.status.split(' ')[0],
      v: i.total,
    }));
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Platform overview"
        sub={overviewToday()}
        crumbs={adminCrumbs('Overview')}
      />
      <div className="grid4 stats">
        <StatCard
          label="Registered buyers"
          value={stored ? stored.buyers : 0}
          icon="users"
          trend={buyerTrend}
          sub={buyerSub}
        />
        <StatCard
          label="Builders"
          value={stored ? stored.builders : 0}
          icon="building"
          tone="navy"
          sub={`${stored ? stored.verified_builders : 0} verified`}
        />
        <StatCard
          label="Live group campaigns"
          value={stored ? stored.live_groups : 0}
          icon="tag"
          tone="emerald"
          sub={`${stored ? stored.interested : 0} expressions of interest`}
        />
        <StatCard
          label="Booking value"
          value={formatPrice(stored ? stored.booking_value : 0)}
          icon="wallet"
          tone="gold"
          sub="Bookings are not stored yet."
        />
      </div>
      <div className="grid4 stats mini-stats">
        {[
          ['Builder verifications', tiles.builders, 'a-verify'],
          ['Listing approvals', tiles.listings, 'a-listings'],
          ['Open complaints', tiles.complaints, 'a-complaints'],
          ['Campaigns to review', tiles.groups, 'a-campaigns'],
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
              labels={weeks.map((i) => i.label)}
              series={[
                {
                  name: 'New buyers',
                  color: '#2E3426',
                  data: weeks.map((i) => i.buyers),
                },
                {
                  name: 'Group joins',
                  color: '#4E6B3A',
                  data: weeks.map((i) => i.joins),
                },
              ]}
            />
          </Card>
          <Card>
            <SectionHead title="Group state distribution" />
            <BarChart data={statuses} h={140} fmt={(i) => i + ' groups'} />
          </Card>
        </div>
        <div className="stack24">
          <Card>
            <SectionHead title="Needs attention" />
            {!attention.length ? (
              <p className="xs muted">Nothing needs attention.</p>
            ) : (
              attention.map((i) => (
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
              ))
            )}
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
            {((auditBoard && auditBoard.events) || []).length ? (
              (auditBoard.events || []).slice(0, 5).map((row) => (
                <div key={row.id} className="notif-mini" onClick={() => e('a-audit')}>
                  <Icon n="list" s={16} />
                  <div>
                    <b className="small">{row.action}</b>
                    <div className="xs muted">
                      {row.actor}
                      {' · '}
                      {row.target}
                      {' · '}
                      {row.t}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="xs muted">No audit events stored yet.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
export function AdminBuyers({ go: e }) {
  let { toast } = useApp(),
    [q, setQ] = useState(''),
    [status, setStatus] = useState(''),
    [open, setOpen] = useState(null),
    [deactivating, setDeactivating] = useState(null),
    [board, setBoard, phase] = useAdminBoard(getAdminBuyers),
    saving = useRef(false);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-buyers" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Buyer management" crumbs={adminCrumbs('Buyers')} />
      </div>
    );
  let buyers = (board && board.buyers) || [],
    needle = q.trim().toLowerCase(),
    rows = buyers.filter(
      (row) =>
        (!needle || (row.name + row.email + row.city).toLowerCase().includes(needle)) &&
        (!status || row.status === status),
    ),
    nextStatus = deactivating && deactivating.status === 'Active' ? 'Deactivated' : 'Active',
    confirmStatus = () => {
      if (saving.current || !deactivating || !board) return;
      let id = deactivating.id,
        previous = board,
        status = nextStatus;
      saving.current = true;
      setBoard({
        buyers: buyers.map((row) => (row.id === id ? { ...row, status } : row)),
      });
      setOpen((current) => (current && current.id === id ? { ...current, status } : current));
      setAdminBuyerStatus(id, status)
        .then((data) => {
          setBoard(data);
          setOpen((current) => {
            if (!current) return current;
            return (data.buyers || []).find((row) => row.id === current.id) || current;
          });
          toast(status === 'Active' ? 'Buyer activated' : 'Buyer deactivated');
        })
        .catch((error) => {
          setBoard(previous);
          setOpen((current) => {
            if (!current) return current;
            return (previous.buyers || []).find((row) => row.id === current.id) || current;
          });
          toast((error && error.message) || 'Could not update the buyer', 'err');
        })
        .finally(() => {
          saving.current = false;
        });
    };
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Buyer management"
        sub={`${buyers.length} buyers`}
        crumbs={adminCrumbs('Buyers')}
      />
      <SearchFilterRow q={q} setQ={setQ} ph="Search name, email, city">
        <select className="input w-auto" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          <option>Active</option>
          <option>Deactivated</option>
        </select>
      </SearchFilterRow>
      {phase === 'failed' ? (
        <p className="xs muted">Buyers could not be loaded.</p>
      ) : buyers.length ? (
        <Card pad={false}>
          <DataTable
            cols={[
              {
                label: 'Buyer',
                render: (row) => (
                  <div className="row gap8">
                    <Avatar name={row.name} size={30} />
                    <div>
                      <b className="small">{row.name}</b>
                      <div className="xs muted">{row.email}</div>
                    </div>
                  </div>
                ),
              },
              {
                label: 'City',
                render: (row) => row.city || '\u2014',
              },
              {
                label: 'Verified',
                render: () => <Badge>Verified</Badge>,
              },
              {
                label: 'Groups',
                key: 'groups',
              },
              {
                label: 'Joined',
                render: (row) => (row.joined ? formatDate(row.joined) : '\u2014'),
              },
              {
                label: 'Status',
                render: (row) => (
                  <div className="row gap8">
                    <Badge>{row.status}</Badge>
                    <Button
                      size="sm"
                      v={row.status === 'Active' ? 'danger' : 'outline'}
                      onClick={(event) => {
                        event.stopPropagation();
                        setDeactivating(row);
                      }}
                    >
                      {row.status === 'Active' ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                ),
              },
            ]}
            rows={rows}
            onRow={setOpen}
            empty="Nothing matches that search."
          />
        </Card>
      ) : (
        <p className="xs muted">No buyers stored yet.</p>
      )}
      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        title={open == null ? void 0 : open.name}
        footer={
          open && (
            <>
              <Button
                v={open.status === 'Active' ? 'danger' : 'outline'}
                icon={open.status === 'Active' ? 'ban' : undefined}
                onClick={() => setDeactivating(open)}
              >
                {open.status === 'Active' ? 'Deactivate' : 'Activate'}
              </Button>
              <Button onClick={() => setOpen(null)}>Close</Button>
            </>
          )
        }
      >
        {open && (
          <div className="spec-grid">
            {[
              ['Email', open.email || '\u2014'],
              ['Phone', open.phone || '\u2014'],
              ['City', open.city || '\u2014'],
              ['Joined', open.joined ? formatDate(open.joined) : '\u2014'],
              ['Verified', 'Verified'],
              ['Groups', String(open.groups)],
              ['Status', open.status],
            ].map(([label, value]) => (
              <div key={label}>
                <span className="xs muted">{label}</span>
                <b className="small">{value}</b>
              </div>
            ))}
          </div>
        )}
      </Drawer>
      <ConfirmDialog
        open={!!deactivating}
        onClose={() => setDeactivating(null)}
        title={`${nextStatus === 'Active' ? 'Activate' : 'Deactivate'} ${deactivating == null ? void 0 : deactivating.name}?`}
        body={
          nextStatus === 'Active'
            ? 'They will be able to sign in again.'
            : 'They will not be able to sign in. The sign-in screen will say their account is deactivated.'
        }
        confirmLabel={nextStatus === 'Active' ? 'Activate' : 'Deactivate'}
        tone={nextStatus === 'Active' ? 'primary' : 'danger'}
        onConfirm={confirmStatus}
      />
    </div>
  );
}
const builderDash = (value) => (value && String(value).trim()) || '\u2014';
export function AdminBuilders({ go: e }) {
  let { toast } = useApp(),
    [q, setQ] = useState(''),
    [open, setOpen] = useState(null),
    [rejecting, setRejecting] = useState(null),
    [reason, setReason] = useState(''),
    [reasonErr, setReasonErr] = useState(''),
    [busy, setBusy] = useState(false),
    saving = useRef(false),
    [board, setBoard, phase] = useAdminBoard(getAdminBuilders),
    confirmReject = () => {
      if (saving.current || !rejecting) return;
      let cleaned = reason.trim();
      if (cleaned.length < 3) {
        setReasonErr('Enter a rejection reason.');
        return;
      }
      saving.current = true;
      setBusy(true);
      setReasonErr('');
      rejectAdminBuilder(rejecting.id, cleaned)
        .then((data) => {
          setBoard(data);
          setOpen((current) => {
            if (!current) return current;
            return (data.builders || []).find((row) => row.id === current.id) || current;
          });
          setRejecting(null);
          setReason('');
          toast('Builder rejected');
        })
        .catch((error) => {
          setReasonErr((error && error.message) || 'Could not reject the builder');
        })
        .finally(() => {
          saving.current = false;
          setBusy(false);
        });
    };
  if (phase === 'refused') return <AdminSignIn go={e} page="a-builders" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Builder management" crumbs={adminCrumbs('Builders')} />
      </div>
    );
  let builders = (board && board.builders) || [],
    needle = q.trim().toLowerCase(),
    rows = builders.filter((row) => !needle || row.name.toLowerCase().includes(needle));
  return (
    <div className="page">
      <PageHead go={e} title="Builder management" crumbs={adminCrumbs('Builders')} />
      <SearchFilterRow q={q} setQ={setQ} ph="Search builders" />
      {builders.length ? (
        <Card pad={false}>
          <DataTable
            cols={[
              {
                label: 'Builder',
                render: (row) => (
                  <div className="row gap8">
                    <Avatar name={row.name} size={30} tone={row.logo_tone} />
                    <div>
                      <b className="small">{row.name}</b>
                      <div className="xs muted">{builderDash(row.contact)}</div>
                    </div>
                  </div>
                ),
              },
              {
                label: 'Address',
                render: (row) => builderDash(row.address),
              },
              {
                label: 'Projects',
                key: 'projects',
              },
              {
                label: 'Live groups',
                key: 'live_groups',
              },
              {
                label: 'Verification',
                render: (row) => (
                  <div className="row gap8">
                    <Badge>{row.verification}</Badge>
                    {row.verification === 'Approved' ? (
                      <Button
                        size="sm"
                        v="danger"
                        onClick={(event) => {
                          event.stopPropagation();
                          setReason('');
                          setReasonErr('');
                          setRejecting(row);
                        }}
                      >
                        Reject
                      </Button>
                    ) : null}
                  </div>
                ),
              },
            ]}
            rows={rows}
            onRow={setOpen}
            empty="Nothing matches that search."
          />
        </Card>
      ) : (
        <p className="xs muted">No builders stored yet.</p>
      )}
      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        title={open == null ? void 0 : open.name}
        footer={
          open && (
            <>
              {open.verification === 'Approved' && (
                <Button
                  v="danger"
                  onClick={() => {
                    setReason('');
                    setReasonErr('');
                    setRejecting(open);
                  }}
                >
                  Reject
                </Button>
              )}
              <Button onClick={() => e('a-verify')}>Verification</Button>
            </>
          )
        }
      >
        {open && (
          <div className="spec-grid">
            {[
              ['Contact', builderDash(open.contact)],
              ['Address', builderDash(open.address)],
              ['CIN', builderDash(open.cin)],
              ['GSTIN', builderDash(open.gstin)],
              ['RERA', builderDash(open.rera)],
              ['Since', open.since_year || '\u2014'],
              ['Delivered', open.projects_delivered + ' projects'],
              ['Verification', open.verification],
            ].map(([label, value]) => (
              <div key={label}>
                <span className="xs muted">{label}</span>
                <b className="small">{value}</b>
              </div>
            ))}
          </div>
        )}
      </Drawer>
      <Modal
        open={!!rejecting}
        onClose={() => {
          if (!busy) setRejecting(null);
        }}
        title={rejecting ? `Reject ${rejecting.name}` : 'Reject builder'}
        footer={
          <>
            <Button v="ghost" disabled={busy} onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button v="danger" disabled={busy} onClick={confirmReject}>
              Reject builder
            </Button>
          </>
        }
      >
        <p className="small muted">
          The builder will see this reason in their notifications and can submit verification again.
        </p>
        <div className="mt12">
          <Textarea
            label="Reason"
            req={true}
            maxLength={240}
            value={reason}
            error={reasonErr}
            onChange={(event) => {
              setReason(event.target.value);
              if (reasonErr) setReasonErr('');
            }}
          />
        </div>
      </Modal>
    </div>
  );
}
const VERIFY_DOCS = [
  ['incorporation', 'Certificate of incorporation'],
  ['rera', 'RERA promoter registration'],
  ['gst', 'GST certificate'],
  ['signatory', 'Authorised signatory ID'],
];
const reviewDash = (value) => (value && String(value).trim()) || '\u2014';
const asReview = (row) => ({
  id: row.id,
  name: row.name,
  contact: reviewDash(row.contact),
  city: reviewDash(row.address),
  reg: reviewDash(row.cin),
  gst: reviewDash(row.gstin),
  rera: reviewDash(row.rera),
  website: reviewDash(row.website),
  email: reviewDash(row.email),
  phone: reviewDash(row.phone),
  verification: row.verification,
  logoTone: row.logo_tone || 1,
  fromStore: true,
  docs: VERIFY_DOCS.map(([kind, n]) => {
    let found = (row.documents || []).find((item) => item.kind === kind) || {};
    return {
      n,
      kind,
      f: found.file_name || '',
      status: found.status || 'Not uploaded',
    };
  }),
});
export function AdminVerification({ go: e }) {
  let { toast } = useApp(),
    [r, a] = useState('queue'),
    [i, s] = useState(null),
    [board, setBoard, phase] = useAdminBoard(getAdminVerifications),
    [busy, setBusy] = useState(false),
    [rejecting, setRejecting] = useState(null),
    [reason, setReason] = useState(''),
    [reasonErr, setReasonErr] = useState(''),
    saving = useRef(false);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-verify" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Builder verification" crumbs={adminCrumbs('Builder verification')} />
      </div>
    );
  let o = ((board && (r === 'queue' ? board.queue : board.decided)) || []).map(asReview),
    decide = (company, status, close, reasonText) => {
      if (saving.current || !board) return;
      saving.current = true;
      setBusy(true);
      let previous = board,
        next = { ...company, verification: status },
        queue = board.queue.filter((row) => row.id !== company.id),
        decided = board.decided.filter((row) => row.id !== company.id),
        stored = {
          id: company.id,
          name: company.name,
          contact: company.contact === '\u2014' ? '' : company.contact,
          address: company.city === '\u2014' ? '' : company.city,
          cin: company.reg === '\u2014' ? '' : company.reg,
          gstin: company.gst === '\u2014' ? '' : company.gst,
          rera: company.rera === '\u2014' ? '' : company.rera,
          website: company.website === '\u2014' ? '' : company.website,
          email: company.email === '\u2014' ? '' : company.email,
          phone: company.phone === '\u2014' ? '' : company.phone,
          verification: status,
          logo_tone: company.logoTone,
          documents: (company.docs || []).map((doc) => ({
            kind: doc.kind,
            file_name: doc.f,
            status: doc.status,
          })),
        };
      (['Submitted', 'Under review', 'Additional information required'].includes(status)
        ? queue
        : decided
      ).unshift(stored);
      setBoard({ queue, decided });
      if (status !== 'Rejected') s(close ? null : next);
      updateAdminVerification(company.id, status, reasonText)
        .then((data) => {
          setBoard(data);
          if (status === 'Rejected') {
            setRejecting(null);
            setReason('');
            s(null);
            toast('Builder rejected');
            return;
          }
          if (!close) {
            let found = [...data.queue, ...data.decided].find((row) => row.id === company.id);
            if (found) s(asReview(found));
          }
        })
        .catch((error) => {
          setBoard(previous);
          s(company);
          if (status === 'Rejected') {
            setReasonErr((error && error.message) || 'Could not reject the builder');
            return;
          }
          toast((error && error.message) || 'Something went wrong.', 'err');
        })
        .finally(() => {
          saving.current = false;
          setBusy(false);
        });
    };
  return (
    <div className="page">
      <PageHead go={e} title="Builder verification" crumbs={adminCrumbs('Builder verification')} />
      <Tabs
        tabs={[
          {
            value: 'queue',
            label: 'Queue',
            count: board ? board.queue.length : 0,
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
                disabled={busy}
                onClick={() => decide(i, 'Additional information required', true)}
              >
                Request info
              </Button>
              <Button
                v="danger"
                disabled={busy}
                onClick={() => {
                  setReason('');
                  setReasonErr('');
                  setRejecting(i);
                }}
              >
                Reject
              </Button>
              <Button
                v="emerald"
                icon="check"
                disabled={busy}
                onClick={() => decide(i, 'Approved', true)}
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
            {i.docs.map((m) => (
              <div key={m.n} className="doc-up">
                <Icon n="file" s={18} />
                <span className="flex1 small">{m.n}</span>
                {m.f ? (
                  <button
                    type="button"
                    className="link xs"
                    onClick={() =>
                      openAdminDocument(i.id, m.kind).catch((error) =>
                        toast((error && error.message) || 'That document was not found.', 'err'),
                      )
                    }
                  >
                    {m.f}
                  </button>
                ) : (
                  <span className="xs muted">Not uploaded</span>
                )}
                <Badge>{m.status}</Badge>
              </div>
            ))}
            {i.verification === 'Under review' && (
              <Button
                v="ghost"
                size="sm"
                disabled={busy}
                onClick={() => decide(i, 'Under review', false)}
              >
                Keep under review
              </Button>
            )}
            {i.verification === 'Submitted' && (
              <Button
                v="outline"
                size="sm"
                disabled={busy}
                onClick={() => decide(i, 'Under review', true)}
              >
                Mark under review
              </Button>
            )}
            <Notice tone="info">
              Checklist: CIN matches MCA records · RERA number valid on state portal · GSTIN active
              · signatory ID matches. These checks are not done automatically.
            </Notice>
          </div>
        )}
      </Drawer>
      <Modal
        open={!!rejecting}
        onClose={() => {
          if (!busy) setRejecting(null);
        }}
        title={rejecting ? `Reject ${rejecting.name}` : 'Reject builder'}
        footer={
          <>
            <Button v="ghost" disabled={busy} onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button
              v="danger"
              disabled={busy}
              onClick={() => {
                if (saving.current || !rejecting) return;
                let cleaned = reason.trim();
                if (cleaned.length < 3) {
                  setReasonErr('Enter a rejection reason.');
                  return;
                }
                decide(rejecting, 'Rejected', true, cleaned);
              }}
            >
              Reject builder
            </Button>
          </>
        }
      >
        <p className="small muted">
          The builder will see this reason in their notifications and can submit verification again.
        </p>
        <div className="mt12">
          <Textarea
            label="Reason"
            req={true}
            maxLength={240}
            value={reason}
            error={reasonErr}
            onChange={(event) => {
              setReason(event.target.value);
              if (reasonErr) setReasonErr('');
            }}
          />
        </div>
      </Modal>
    </div>
  );
}
export function AdminProjects({ go: e }) {
  let { toast } = useApp(),
    [q, setQ] = useState(''),
    [board, setBoard, phase] = useAdminBoard(getAdminProjects),
    saving = useRef(false);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-projects" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Project management" crumbs={adminCrumbs('Projects')} />
      </div>
    );
  let projects = (board && board.projects) || [],
    needle = q.trim().toLowerCase(),
    rows = projects.filter(
      (o) => !needle || (o.name + o.city).toLowerCase().includes(needle),
    ),
    decide = (project, status) => {
      if (saving.current || !board) return;
      saving.current = true;
      let previous = board;
      setBoard({
        projects: board.projects.map((row) =>
          row.id === project.id ? { ...row, status } : row,
        ),
      });
      updateAdminProject(project.id, status)
        .then((data) => {
          setBoard(data);
          toast(status === 'Published' ? 'Project published' : 'Project rejected');
        })
        .catch((error) => {
          setBoard(previous);
          toast((error && error.message) || 'Something went wrong.', 'err');
        })
        .finally(() => {
          saving.current = false;
        });
    };
  return (
    <div className="page">
      <PageHead go={e} title="Project management" crumbs={adminCrumbs('Projects')} />
      <SearchFilterRow q={q} setQ={setQ} />
      {projects.length ? (
        <Card pad={false}>
          <DataTable
            cols={[
              {
                label: 'Project',
                render: (o) => (
                  <div className="row gap8">
                    <PropertyImage
                      p={{
                        title: o.name,
                        category: o.category,
                        kind: o.kind,
                        coverMediaId: o.cover_media_id || '',
                      }}
                      className="tbl-img"
                    />
                    <div>
                      <b className="small">{o.name}</b>
                      <div className="xs muted">{o.builder}</div>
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
                render: (o) => `${o.available_units}/${o.total_units}`,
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
                          l.stopPropagation();
                          decide(o, 'Published');
                        }}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        v="ghost"
                        onClick={(l) => {
                          l.stopPropagation();
                          decide(o, 'Rejected');
                        }}
                      >
                        Reject
                      </Button>
                    </div>
                  ) : null,
              },
            ]}
            rows={rows}
            empty="Nothing matches that search."
          />
        </Card>
      ) : (
        <p className="xs muted">No projects stored yet.</p>
      )}
    </div>
  );
}
const listingListKey = (status) =>
  status === 'Pending approval' ? 'pending' : status === 'Published' ? 'published' : 'rejected';
const listingArt = (row) => ({
  category: row.category,
  seed: row.art_seed,
  title: row.title,
  coverMediaId: row.cover_media_id || '',
});
const moveListing = (board, listing, status) => {
  let from = listingListKey(listing.listing_status),
    to = listingListKey(status),
    row = { ...listing, listing_status: status },
    next = {
      pending: board.pending.filter((item) => item.id !== listing.id),
      published: board.published.filter((item) => item.id !== listing.id),
      rejected: board.rejected.filter((item) => item.id !== listing.id),
    };
  next[to] = [row, ...next[to]].slice(0, 50);
  return {
    ...next,
    counts: {
      ...board.counts,
      [from]: Math.max(0, (board.counts[from] || 0) - 1),
      [to]: (board.counts[to] || 0) + 1,
    },
  };
};
export function AdminListings({ go: e }) {
  let { toast } = useApp(),
    [tab, setTab] = useState('Pending approval'),
    [review, setReview] = useState(null),
    [reason, setReason] = useState('Duplicate listing'),
    [board, setBoard, phase] = useAdminBoard(getAdminListings),
    saving = useRef(false);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-listings" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead
          go={e}
          title="Property listing approvals"
          crumbs={adminCrumbs('Listing approvals')}
        />
      </div>
    );
  if (phase === 'failed' || !board)
    return (
      <div className="page">
        <PageHead
          go={e}
          title="Property listing approvals"
          crumbs={adminCrumbs('Listing approvals')}
        />
        <p className="xs muted">No listings stored yet.</p>
      </div>
    );
  let rows = board[listingListKey(tab)] || [],
    decide = (listing, status) => {
      if (saving.current) return;
      saving.current = true;
      let previous = board;
      setBoard(moveListing(board, listing, status));
      setReview(null);
      updateAdminListing(listing.id, status)
        .then((data) => {
          setBoard(data);
          toast(status === 'Published' ? 'Listing approved and published' : 'Listing rejected');
        })
        .catch((error) => {
          setBoard(previous);
          toast((error && error.message) || 'Something went wrong.', 'err');
        })
        .finally(() => {
          saving.current = false;
        });
    };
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
          count: board.counts[listingListKey(c)] || 0,
        }))}
        value={tab}
        onChange={setTab}
      />
      <Card pad={false} className="mt16">
        <DataTable
          cols={[
            {
              label: 'Listing',
              render: (c) => (
                <div className="row gap8">
                  <PropertyImage p={listingArt(c)} className="tbl-img" />
                  <div>
                    <b className="small">{c.title}</b>
                    <div className="xs muted">{c.project}</div>
                  </div>
                </div>
              ),
            },
            {
              label: 'Builder',
              render: (c) => c.builder,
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
              render: (c) => <Badge>{c.listing_status}</Badge>,
            },
          ]}
          rows={rows}
          onRow={setReview}
          empty="No listings in this state"
        />
      </Card>
      <Drawer
        open={!!review}
        onClose={() => setReview(null)}
        title="Review listing"
        footer={
          review && review.listing_status === 'Pending approval' ? (
            <>
              <Button
                v="danger"
                onClick={() => {
                  decide(review, 'Rejected');
                }}
              >
                Reject listing
              </Button>
              <Button
                v="emerald"
                icon="check"
                onClick={() => {
                  decide(review, 'Published');
                }}
              >
                {'Approve & publish'}
              </Button>
            </>
          ) : review && review.listing_status === 'Published' ? (
            <Button
              v="danger"
              icon="flag"
              onClick={() => {
                decide(review, 'Rejected');
              }}
            >
              Unpublish as fraudulent
            </Button>
          ) : (
            <Button
              onClick={() => {
                decide(review, 'Published');
              }}
            >
              Restore
            </Button>
          )
        }
      >
        {review && (
          <div className="stack12">
            <PropertyImage p={listingArt(review)} className="review-img" />
            <h3>{review.title}</h3>
            <div className="spec-grid">
              {[
                ['Builder', review.builder + ' (' + review.verification + ')'],
                ['Project', review.project],
                ['RERA', review.rera || '\u2014'],
                ['Price', formatINR(review.price)],
                ['Area', review.area + ' sq ft'],
                [
                  '\u20B9/sq ft',
                  review.area > 0 ? formatINR(Math.round(review.price / review.area)) : '\u2014',
                ],
              ].map(([c, w]) => (
                <div key={c}>
                  <span className="xs muted">{c}</span>
                  <b className="small">{w}</b>
                </div>
              ))}
            </div>
            {review.listing_status === 'Pending approval' && (
              <>
                <Select
                  label="Rejection reason (if rejecting)"
                  value={reason}
                  onChange={(c) => setReason(c.target.value)}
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
                  original. These checks are not done automatically.
                </Notice>
              </>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
const CATEGORY_GROUPS = ['Residential', 'Land', 'Commercial', 'Industrial'];
export function AdminCategories({ go: e }) {
  let { toast } = useApp(),
    [name, setName] = useState(''),
    [group, setGroup] = useState('Residential'),
    [formErr, setFormErr] = useState(''),
    [board, setBoard, phase] = useAdminBoard(getAdminCategories),
    saving = useRef(false);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-categories" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Property categories" crumbs={adminCrumbs('Categories')} />
      </div>
    );
  let categories = (board && board.categories) || [],
    addCategory = (event) => {
      event.preventDefault();
      if (saving.current) return;
      let cleaned = name.trim();
      if (cleaned.length < 2) {
        setFormErr('Enter a category name.');
        return;
      }
      saving.current = true;
      setFormErr('');
      addAdminCategory(cleaned, group)
        .then((data) => {
          setBoard(data);
          setName('');
          toast('Category added');
        })
        .catch((error) => {
          setFormErr((error && error.message) || 'Could not add the category');
        })
        .finally(() => {
          saving.current = false;
        });
    },
    setEnabled = (row, enabled) => {
      if (saving.current) return;
      let previous = board;
      saving.current = true;
      setBoard({
        categories: categories.map((item) => (item.id === row.id ? { ...item, enabled } : item)),
      });
      setAdminCategoryEnabled(row.id, enabled)
        .then((data) => setBoard(data))
        .catch((error) => {
          setBoard(previous);
          toast((error && error.message) || 'Could not update the category', 'err');
        })
        .finally(() => {
          saving.current = false;
        });
    };
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Property categories"
        crumbs={adminCrumbs('Categories')}
        actions={
          <form className="row gap8" onSubmit={addCategory}>
            <input
              className="input"
              placeholder="New category"
              maxLength={80}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (formErr) setFormErr('');
              }}
            />
            <select className="input w-auto" value={group} onChange={(event) => setGroup(event.target.value)}>
              {CATEGORY_GROUPS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <Button type="submit" icon="plus">
              Add
            </Button>
          </form>
        }
      />
      {formErr && (
        <div className="form-err mb12">
          <Icon n="alert" s={15} />
          {formErr}
        </div>
      )}
      {phase === 'failed' ? (
        <p className="xs muted">Categories could not be loaded.</p>
      ) : categories.length ? (
        <Card pad={false}>
          <DataTable
            cols={[
              {
                label: 'Category',
                render: (row) => (
                  <div className="row gap8">
                    <span className="stat-ic ic-navy sm">
                      <Icon n={row.icon} s={15} />
                    </span>
                    <b className="small">{row.name}</b>
                  </div>
                ),
              },
              {
                label: 'Group',
                key: 'group',
              },
              {
                label: 'Listings',
                key: 'listings',
              },
              {
                label: 'Enabled',
                render: (row) => (
                  <Toggle
                    on={row.enabled}
                    onChange={(enabled) => setEnabled(row, enabled)}
                    label={row.enabled ? 'Visible' : 'Hidden'}
                  />
                ),
              },
            ]}
            rows={categories}
          />
        </Card>
      ) : (
        <p className="xs muted">No categories stored yet.</p>
      )}
    </div>
  );
}
const GROUP_STATUSES = [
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
];
export function AdminGroups({ go: e, title: t = 'Group buying campaigns', mode = 'all' }) {
  let { s: app, a, toast } = useApp(),
    [q, setQ] = useState(''),
    [status, setStatus] = useState(''),
    [open, setOpen] = useState(null),
    [board, setBoard] = useState(null),
    [phase, setPhase] = useState('loading'),
    saving = useRef(false),
    view = mode === 'monitor' ? 'monitor' : 'all',
    filters = { q: q.trim(), status, view };
  useEffect(() => {
    let current = true;
    getAdminGroups(filters)
      .then((data) => {
        if (!current) return;
        setBoard(data);
        setPhase('ready');
        setOpen((currentOpen) => {
          if (!currentOpen) return currentOpen;
          return (data.groups || []).find((row) => row.id === currentOpen.id) || currentOpen;
        });
      })
      .catch((error) => {
        if (!current) return;
        if (!board) setBoard(null);
        setPhase(refusedAdmin(error) ? 'refused' : board ? 'ready' : 'failed');
      });
    return () => {
      current = false;
    };
  }, [q, status, view]);
  if (phase === 'refused') return <AdminSignIn go={e} page={mode === 'monitor' ? 'a-monitor' : 'a-campaigns'} />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title={t} crumbs={adminCrumbs(t)} />
      </div>
    );
  let groups = (board && board.groups) || [],
    decide = (row, action) => {
      if (saving.current || !row) return;
      saving.current = true;
      let previous = board;
      updateAdminGroup(row.id, action, filters)
        .then((data) => {
          setBoard(data);
          setOpen((currentOpen) => {
            if (!currentOpen) return currentOpen;
            return (data.groups || []).find((item) => item.id === currentOpen.id) || currentOpen;
          });
          toast(
            action === 'open'
              ? 'Campaign opened'
              : action === 'cancel'
                ? 'Campaign cancelled'
                : action === 'flag'
                  ? 'Campaign flagged'
                  : 'Flag removed',
          );
        })
        .catch((error) => {
          setBoard(previous);
          toast((error && error.message) || 'Could not update the campaign', 'err');
        })
        .finally(() => {
          saving.current = false;
        });
    },
    openCampaign = (row) => {
      let home = app.guestHome || { properties: {}, groups: {}, projects: {}, builders: {} },
        extra = (row && row.lookups) || {};
      a.adoptGuestHome({
        properties: { ...(home.properties || {}), ...(extra.properties || {}) },
        groups: { ...(home.groups || {}), ...(extra.groups || {}) },
        projects: { ...(home.projects || {}), ...(extra.projects || {}) },
        builders: { ...(home.builders || {}), ...(extra.builders || {}) },
      });
      e('group', { id: row.id });
    };
  return (
      <div className="page">
        <PageHead go={e} title={t} crumbs={adminCrumbs(t)} />
        <SearchFilterRow q={q} setQ={setQ} ph="Search groups">
          <select className="input w-auto" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All states</option>
            {GROUP_STATUSES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </SearchFilterRow>
        {phase === 'failed' ? (
          <p className="xs muted">Campaigns could not be loaded.</p>
        ) : groups.length ? (
          <Card pad={false}>
            <DataTable
              cols={[
                {
                  label: 'Group',
                  render: (row) => (
                    <div>
                      <b className="small">{row.name}</b>
                      {row.flagged && (
                        <Badge tone="red" icon="flag">
                          Flagged
                        </Badge>
                      )}
                      <div className="xs muted">
                        {row.builder || '\u2014'}
                        {' \xB7 '}
                        {row.type}
                      </div>
                    </div>
                  ),
                },
                {
                  label: 'Progress',
                  render: (row) => (
                    <div style={{ minWidth: 110 }}>
                      <ProgressBar value={row.counts.verified} max={maxTierTarget(row)} h={6} />
                      <span className="xs muted">
                        {row.counts.verified}/{maxTierTarget(row)}
                        {' verified \xB7 '}
                        {row.counts.interested}
                        {' int.'}
                      </span>
                    </div>
                  ),
                },
                {
                  label: 'Max saving',
                  render: (row) =>
                    row.tiers.length ? ((maxSaving(row) / row.regular) * 100).toFixed(1) + '%' : '\u2014',
                },
                {
                  label: 'Closes',
                  render: (row) => (row.closing ? formatDate(row.closing) : '\u2014'),
                },
                {
                  label: 'State',
                  render: (row) => <Badge>{row.status}</Badge>,
                },
              ]}
              rows={groups}
              onRow={setOpen}
              empty="Nothing matches that search."
            />
          </Card>
        ) : (
          <p className="xs muted">
            {q.trim() || status ? 'Nothing matches that search.' : 'No campaigns stored yet.'}
          </p>
        )}
        <Drawer
          open={!!open}
          onClose={() => setOpen(null)}
          title={open == null ? void 0 : open.name}
          footer={
            open && (
              <>
                {open.flagged ? (
                  <Button v="outline" onClick={() => decide(open, 'unflag')}>
                    Remove flag
                  </Button>
                ) : (
                  <Button v="danger" icon="flag" onClick={() => decide(open, 'flag')}>
                    Flag campaign
                  </Button>
                )}
                {open.status === 'Draft' && (
                  <Button v="emerald" onClick={() => decide(open, 'open')}>
                    {'Approve & open'}
                  </Button>
                )}
                {isGroupLive(open) && (
                  <Button v="ghost" onClick={() => decide(open, 'cancel')}>
                    Force cancel
                  </Button>
                )}
                <Button onClick={() => openCampaign(open)}>Open group</Button>
              </>
            )
          }
        >
          {open && (
            <div className="stack12">
              <GroupCounts c={open.counts} small={true} />
              <TierLadder g={open} preview={true} />
              <Notice
                tone={
                  open.counts.interested > 0 && open.counts.verified / open.counts.interested < 0.5
                    ? 'warn'
                    : 'info'
                }
              >
                {'Verified ratio '}
                {open.counts.interested
                  ? Math.round((open.counts.verified / open.counts.interested) * 100)
                  : 0}
                %. Low ratios may indicate fake sign-ups.
              </Notice>
            </div>
          )}
        </Drawer>
      </div>
  );
}
export const AdminGroupMonitor = ({ go: e }) => (
  <AdminGroups go={e} title="Group monitoring" mode="monitor" />
);
export function AdminPricing({ go: e }) {
  let { toast } = useApp(),
    [board, setBoard] = useState(null),
    [phase, setPhase] = useState('loading'),
    saving = useRef(false);
  useEffect(() => {
    let current = true;
    getAdminGroups()
      .then((data) => {
        if (!current) return;
        setBoard(data);
        setPhase('ready');
      })
      .catch((error) => {
        if (!current) return;
        setPhase(refusedAdmin(error) ? 'refused' : 'failed');
      });
    return () => {
      current = false;
    };
  }, []);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-offers" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead
          go={e}
          title="Discount & pricing offer monitoring"
          crumbs={adminCrumbs('Pricing offers')}
        />
      </div>
    );
  let rows = ((board && board.groups) || []).flatMap((group) =>
      (group.tiers || []).map((tier, index) => ({
        id: group.id + '-' + index,
        g: group,
        t: tier,
        i: index,
      })),
    ),
    steep = rows.filter((row) => tierDiscount(row.g, row.t) > 0.1),
    approve = (row) => {
      if (saving.current || !row || row.g.status !== 'Draft') return;
      saving.current = true;
      updateAdminGroup(row.g.id, 'open')
        .then((data) => {
          setBoard(data);
          toast('Campaign opened');
        })
        .catch((error) => {
          toast((error && error.message) || 'Could not update the campaign', 'err');
        })
        .finally(() => {
          saving.current = false;
        });
    };
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Discount & pricing offer monitoring"
        crumbs={adminCrumbs('Pricing offers')}
      />
      {phase === 'failed' ? (
        <p className="xs muted">Offers could not be loaded.</p>
      ) : rows.length ? (
        steep.length > 0 ? (
          <Notice tone="warn">
            {steep.length}
            {' tier(s) exceed a 10% discount \u2014 review for misleading pricing.'}
          </Notice>
        ) : (
          <Notice tone="ok">No tiers exceed the 10% discount threshold.</Notice>
        )
      ) : (
        <p className="xs muted">No offers stored yet.</p>
      )}
      {rows.length > 0 && (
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
                render: (s) => (tierDiscount(s.g, s.t) * 100).toFixed(1) + '%',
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
                    <Button size="sm" onClick={() => approve(s)}>
                      Approve
                    </Button>
                  ) : s.g.flagged ? (
                    <Badge tone="red">Flagged</Badge>
                  ) : (
                    <Badge tone="emerald">Approved</Badge>
                  ),
              },
            ]}
            rows={rows}
          />
        </Card>
      )}
    </div>
  );
}
export function AdminBookings({ go: e }) {
  let [board, , phase] = useAdminBoard(getAdminBookings);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-bookings" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Booking monitoring" crumbs={adminCrumbs('Bookings')} />
      </div>
    );
  let counts = (board && board.counts) || {},
    rows = (board && board.bookings) || [];
  return (
    <div className="page">
      <PageHead go={e} title="Booking monitoring" crumbs={adminCrumbs('Bookings')} />
      <div className="grid4 stats">
        {['Awaiting builder', 'Agreement pending', 'Confirmed'].map((r) => (
          <StatCard
            key={r}
            label={r}
            value={counts[r] || 0}
            icon="file"
            tone={r === 'Confirmed' ? 'emerald' : 'navy'}
          />
        ))}
      </div>
      {phase === 'failed' ? (
        <p className="xs muted">Bookings could not be loaded.</p>
      ) : rows.length ? (
        <Card pad={false}>
          <DataTable
            cols={[
              {
                label: 'Buyer',
                render: (r) => r.buyer_name,
              },
              {
                label: 'Property',
                render: (r) => <span className="small">{r.property_title}</span>,
              },
              {
                label: 'Unit',
                key: 'unit',
              },
              {
                label: 'Group',
                render: (r) => <span className="xs">{r.group_name}</span>,
              },
              {
                label: 'Price',
                render: (r) => formatPrice(r.price),
              },
              {
                label: 'Stage',
                render: (r) => `${r.step + 1}/3 \xB7 ${BOOKING_STEPS[r.step] || ''}`,
              },
              {
                label: 'Status',
                render: (r) => <Badge>{r.status}</Badge>,
              },
            ]}
            rows={rows}
          />
        </Card>
      ) : (
        <p className="xs muted">No bookings stored yet.</p>
      )}
    </div>
  );
}
export function AdminComplaints({ go: e }) {
  let { toast } = useApp(),
    [open, setOpen] = useState(null),
    [board, setBoard, phase] = useAdminBoard(getAdminComplaints),
    saving = useRef(false);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-complaints" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Complaints & disputes" crumbs={adminCrumbs('Complaints')} />
      </div>
    );
  let rows = (board && board.complaints) || [],
    apply = (status) => {
      if (saving.current || !open) return;
      saving.current = true;
      updateAdminComplaint(open.id, status)
        .then((data) => {
          setBoard(data);
          setOpen(null);
          toast('Complaint updated');
        })
        .catch((error) => {
          toast((error && error.message) || 'Could not update the complaint', 'err');
        })
        .finally(() => {
          saving.current = false;
        });
    };
  return (
    <div className="page">
      <PageHead go={e} title="Complaints & disputes" crumbs={adminCrumbs('Complaints')} />
      {phase === 'failed' ? (
        <p className="xs muted">Complaints could not be loaded.</p>
      ) : rows.length ? (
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
            rows={rows}
            onRow={(l) => setOpen(l)}
          />
        </Card>
      ) : (
        <p className="xs muted">No complaints stored yet.</p>
      )}
      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        title={open && `${open.id} \xB7 ${open.subject}`}
        footer={
          open && (
            <>
              <Button v="ghost" onClick={() => apply('Escalated')}>
                Escalate
              </Button>
              <Button v="outline" onClick={() => apply('Investigating')}>
                Investigating
              </Button>
              <Button v="emerald" onClick={() => apply('Resolved')}>
                Resolve
              </Button>
            </>
          )
        }
      >
        {open && (
          <div className="stack12">
            <div className="spec-grid">
              {[
                ['Raised by', open.by],
                ['Against', open.against],
                ['Priority', open.priority],
                ['Status', open.status],
              ].map(([l, m]) => (
                <div key={l}>
                  <span className="xs muted">{l}</span>
                  <b className="small">{m}</b>
                </div>
              ))}
            </div>
            <p className="small">{open.details}</p>
          </div>
        )}
      </Drawer>
    </div>
  );
}
export function AdminNotifications({ go: e }) {
  let [n, r] = useState('email'),
    [a, i] = useState(0),
    [board, , phase] = useAdminBoard(getAdminNotificationTemplates);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-notifs" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Notification templates" crumbs={adminCrumbs('Notifications')} />
      </div>
    );
  let s = (board && board.templates) || [],
    chosen = s[a] || s[0];
  return (
    <div className="page">
      <PageHead go={e} title="Notification templates" crumbs={adminCrumbs('Notifications')} />
      {phase === 'failed' ? (
        <p className="xs muted">Templates could not be loaded.</p>
      ) : !s.length ? (
        <p className="xs muted">No templates stored yet.</p>
      ) : (
        <div className="grid-1-2">
          <Card pad={false}>
            {s.map((o, l) => (
              <button key={o.id} className={cx('tpl', a === l && 'on')} onClick={() => i(l)}>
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
              <EmailPreview ch={n} n={chosen} />
            </div>
            <p className="xs muted center mt12">The preview does not send a message.</p>
          </Card>
        </div>
      )}
    </div>
  );
}
const CLOSED_OUTCOMES = ['Completed', 'Booking in progress', 'Expired', 'Cancelled'];
const copyReport = (text, toast) => {
  try {
    navigator.clipboard.writeText(text).then(
      () => toast('CSV copied to clipboard'),
      () => toast('Clipboard blocked in this view', 'err'),
    );
  } catch {
    toast('Clipboard blocked in this view', 'err');
  }
};
const csvCell = (value) => '"' + String(value).replace(/"/g, '""') + '"';
export function AdminReports({ go: e }) {
  let { toast } = useApp(),
    [r, a] = useState('Group performance'),
    [board, , phase] = useAdminBoard(getAdminReports);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-reports" />;
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Reports & analytics" crumbs={adminCrumbs('Reports')} />
      </div>
    );
  let stored = board,
    builders = stored ? stored.builders : [],
    listings = stored ? stored.listings : [],
    interest = stored ? stored.interest : [];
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
              if (!stored) return;
              let i = stored.groups
                .map((s) => [s.name, s.status, s.interested, s.verified].map(csvCell).join(','))
                .join('\n');
              copyReport('name,status,interested,verified\n' + i, toast);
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
                steps={[
                  ['Interested', stored ? stored.interested : 0],
                  ['Verified', stored ? stored.verified : 0],
                  ['Accepted offer', 0],
                  ['Booking requests', 0],
                  ['Confirmed', 0],
                ].map(([l, v]) => ({ l, v }))}
              />
              <p className="xs muted mt12">
                Accepted offers, booking requests, and confirmed bookings are not stored yet.
              </p>
            </Card>
            <Card>
              <SectionHead title="Outcome of closed groups" />
              <BarChart
                data={CLOSED_OUTCOMES.map((i) => ({
                  l: i.split(' ')[0],
                  v: stored
                    ? (stored.outcomes.find((s) => s.status === i) || { total: 0 }).total
                    : 0,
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
              {!builders.length ? (
                <p className="xs muted">No verified builders yet.</p>
              ) : (
                <BarChart
                  data={builders.map((i) => ({
                    l: i.name.split(' ')[0],
                    v: i.interested,
                  }))}
                />
              )}
            </Card>
            <Card>
              <SectionHead title="Confirmed bookings by builder" />
              {!builders.length ? (
                <p className="xs muted">No verified builders yet.</p>
              ) : (
                <BarChart
                  color="var(--emerald)"
                  data={builders.map((i) => ({
                    l: i.name.split(' ')[0],
                    v: 0,
                  }))}
                />
              )}
              {!!builders.length && (
                <p className="xs muted mt12">Confirmed bookings are not stored yet.</p>
              )}
            </Card>
          </>
        )}
        {r === 'City demand' && (
          <>
            <Card>
              <SectionHead title="Listings by city" />
              {!listings.length ? (
                <p className="xs muted">No listings stored yet.</p>
              ) : (
                <BarChart
                  data={listings.map((i) => ({
                    l: i.city.slice(0, 6),
                    v: i.total,
                  }))}
                />
              )}
            </Card>
            <Card>
              <SectionHead title="Group interest by city" />
              {!interest.length ? (
                <p className="xs muted">No group interest stored yet.</p>
              ) : (
                <BarChart
                  color="var(--gold)"
                  data={interest.map((i) => ({
                    l: i.city.slice(0, 6),
                    v: i.total,
                  }))}
                />
              )}
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
export function AdminAudit({ go: e }) {
  let [n, r] = useState(''),
    [board, setBoard] = useState(null),
    [phase, setPhase] = useState('loading');
  useEffect(() => {
    let current = true;
    setPhase('loading');
    getAdminAudit(n)
      .then((data) => {
        if (!current) return;
        setBoard(data);
        setPhase('ready');
      })
      .catch((error) => {
        if (!current) return;
        setBoard(null);
        setPhase(refusedAdmin(error) ? 'refused' : 'failed');
      });
    return () => {
      current = false;
    };
  }, [n]);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-audit" />;
  if (phase === 'loading' && !board)
    return (
      <div className="page">
        <PageHead go={e} title="User activity & audit logs" crumbs={adminCrumbs('Audit logs')} />
      </div>
    );
  let a = (board && board.events) || [];
  return (
    <div className="page">
      <PageHead go={e} title="User activity & audit logs" crumbs={adminCrumbs('Audit logs')} />
      <SearchFilterRow q={n} setQ={r} ph="Search actor, action or target" />
      {phase === 'failed' ? (
        <p className="xs muted">Audit logs could not be loaded.</p>
      ) : !a.length ? (
        <p className="xs muted">No audit events stored yet.</p>
      ) : (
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
      )}
    </div>
  );
}
export function AdminSettings({ go: e }) {
  let { toast } = useApp(),
    [form, setForm] = useState(null),
    [phase, setPhase] = useState('loading'),
    [saving, setSaving] = useState(false);
  useEffect(() => {
    let current = true;
    getAdminSettings()
      .then((data) => {
        if (!current) return;
        setForm(data.settings || null);
        setPhase('ready');
      })
      .catch((error) => {
        if (!current) return;
        setForm(null);
        setPhase(refusedAdmin(error) ? 'refused' : 'failed');
      });
    return () => {
      current = false;
    };
  }, []);
  if (phase === 'refused') return <AdminSignIn go={e} page="a-settings" />;
  if (phase === 'loading')
    return (
      <div className="page narrow">
        <PageHead go={e} title="Platform settings" crumbs={adminCrumbs('Settings')} />
      </div>
    );
  let change = (key, value) => setForm((current) => (current ? { ...current, [key]: value } : current));
  return (
    <div className="page narrow">
      <PageHead go={e} title="Platform settings" crumbs={adminCrumbs('Settings')} />
      {phase === 'failed' ? (
        <p className="xs muted">Settings could not be loaded.</p>
      ) : !form ? (
        <p className="xs muted">No platform settings stored yet.</p>
      ) : (
        <>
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
                  value={form.max_group_days}
                  onChange={(i) => change('max_group_days', +i.target.value)}
                />
              </div>
              <div className="row between gap12">
                <div>
                  <b className="small">Minimum buyers between tiers</b>
                </div>
                <input
                  className="input w-auto"
                  type="number"
                  value={form.min_tier_gap}
                  onChange={(i) => change('min_tier_gap', +i.target.value)}
                />
              </div>
              <div className="row between">
                <div>
                  <b className="small">Require phone verification to count toward tiers</b>
                </div>
                <Toggle on={form.require_phone} onChange={(i) => change('require_phone', i)} />
              </div>
              <div className="row between">
                <div>
                  <b className="small">Auto-expire groups after closing date</b>
                </div>
                <Toggle on={form.auto_expire} onChange={(i) => change('auto_expire', i)} />
              </div>
              <div className="row between">
                <div>
                  <b className="small">Manual moderation of new listings</b>
                </div>
                <Toggle on={form.moderation} onChange={(i) => change('moderation', i)} />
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
                value={form.platform_fee}
                onChange={(i) => change('platform_fee', +i.target.value)}
              />
            </div>
            <div className="row between gap12 mt12">
              <div>
                <b className="small">GST, residential under construction (%)</b>
              </div>
              <input
                className="input w-auto"
                type="number"
                step="0.1"
                value={form.gst_residential_uc}
                onChange={(i) => change('gst_residential_uc', +i.target.value)}
              />
            </div>
            <div className="row between gap12 mt12">
              <div>
                <b className="small">GST, other under construction (%)</b>
              </div>
              <input
                className="input w-auto"
                type="number"
                step="0.1"
                value={form.gst_other_uc}
                onChange={(i) => change('gst_other_uc', +i.target.value)}
              />
            </div>
            <div className="row between gap12 mt12">
              <div>
                <b className="small">GST, ready to move (%)</b>
              </div>
              <input
                className="input w-auto"
                type="number"
                step="0.1"
                value={form.gst_ready}
                onChange={(i) => change('gst_ready', +i.target.value)}
              />
            </div>
            <div className="row between gap12 mt12">
              <div>
                <b className="small">Default stamp duty and registration (%)</b>
                <div className="xs muted">Used when a listing has no stored registration rate</div>
              </div>
              <input
                className="input w-auto"
                type="number"
                step="0.1"
                value={form.stamp_duty_pct}
                onChange={(i) => change('stamp_duty_pct', +i.target.value)}
              />
            </div>
          </Card>
          <Card className="mt16">
            <h3>Support contact</h3>
            <div className="stack16 mt12">
              <Input
                label="Support email"
                value={form.support_email || ''}
                onChange={(i) => change('support_email', i.target.value)}
              />
              <Input
                label="Support phone"
                value={form.support_phone || ''}
                onChange={(i) => change('support_phone', i.target.value)}
              />
              <Input
                label="Support hours"
                value={form.support_hours || ''}
                onChange={(i) => change('support_hours', i.target.value)}
              />
              <Input
                label="Support address"
                value={form.support_address || ''}
                onChange={(i) => change('support_address', i.target.value)}
              />
            </div>
          </Card>
          <Card className="mt16">
            <h3>Legal disclaimers</h3>
            <Textarea
              label="Shown on every group page"
              value={form.disclaimer}
              onChange={(i) => change('disclaimer', i.target.value)}
            />
            <div className="row end mt12">
              <Button
                disabled={saving}
                onClick={() => {
                  if (saving) return;
                  setSaving(true);
                  saveAdminSettings(form)
                    .then((data) => {
                      setForm(data.settings || null);
                      toast('Settings saved');
                    })
                    .catch((error) => {
                      toast((error && error.message) || 'Could not save settings', 'err');
                    })
                    .finally(() => setSaving(false));
                }}
              >
                Save settings
              </Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
