// @ts-nocheck
// Builder portal pages.
import { useEffect, useRef, useState } from 'react';
import { getCatalog } from '../api/catalog';
import { isGroupLive, maxTierTarget, nextTier, reachedTierIndex, useApp } from '../state/AppState';
import {
  Avatar,
  Badge,
  BarChart,
  Button,
  Card,
  Chips,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  Funnel,
  Icon,
  IconButton,
  Input,
  LineChart,
  Modal,
  Notice,
  PageHead,
  ProgressBar,
  SectionHead,
  Select,
  StatCard,
  Steps,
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
import { builderLogoSrc, builderMediaSrc, createBuilderOffer, createBuilderProject, createBuilderProperty, getBuilderAnalytics, getBuilderBookings, getBuilderDashboard, getBuilderEnquiries, getBuilderMedia, getBuilderOffers, getBuilderProfile, getBuilderProjects, getBuilderProperties, getBuilderVisits, postBuilderGroupUpdate, removeBuilderMedia, saveBuilderPricing, setBuilderGroupStatus, setBuilderGroupTier, submitBuilderVerification, updateBuilderBooking, updateBuilderEnquiry, updateBuilderOffer, updateBuilderProfile, updateBuilderVisit, uploadBuilderDocument, uploadBuilderLogo, uploadBuilderMedia } from '../api/builder';
const useBuilderData = () => {
  let { s, sel } = useApp(),
    n = sel.me();
  return {
    me: n,
    projects: s.projects.filter((r) => r.builderId === n.id),
    props: s.properties.filter((r) => r.builderId === n.id),
    groups: s.groups.filter((r) => r.builderId === n.id),
  };
};
const projectAllowed = (status) => status === 'Approved';
const waitingForApproval = (status) => status === 'Submitted' || status === 'Under review';
const verifyPrompt = (status) =>
  waitingForApproval(status)
    ? 'Your profile is pending for approval, we need to wait until Admin accepts your profile.'
    : 'Submit your verification documents before creating a project.';
const VerificationBanner = ({ me, go }) =>
  me.verification && me.verification !== 'Approved' ? (
    <Notice tone="warn" title={`Verification: ${me.verification}`}>
      {'Your listings stay hidden from buyers until your company is verified. '}
      <a className="link" onClick={() => go('b-verify')}>
        Complete verification →
      </a>
    </Notice>
  ) : null;
export function BuilderDashboard({ go: e }) {
  let { s: t, sel } = useApp(),
    { me: r, projects, props, groups } = useBuilderData(),
    o = useIsMobile(),
    l = t.enquiries.filter((x) => {
      var p;
      return ((p = sel.prop(x.propertyId)) == null ? void 0 : p.builderId) === r.id;
    }),
    m = t.visits.filter((x) => {
      var p;
      return ((p = sel.prop(x.propertyId)) == null ? void 0 : p.builderId) === r.id;
    }),
    h = t.bookings.filter((x) => {
      var p;
      return ((p = sel.prop(x.propertyId)) == null ? void 0 : p.builderId) === r.id;
    }),
    c = groups.filter(isGroupLive),
    w = c.filter((x) => {
      let p = nextTier(x);
      return p && p.n - x.counts.verified <= 3;
    }),
    C = h.filter((x) => x.step >= 1).reduce((x, p) => x + p.price, 0),
    live = !!r.fromApi,
    greeting = (live ? r.name : r.contact).split(' ')[0],
    [board, setBoard] = useState(null);
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    getBuilderDashboard()
      .then((data) => {
        if (current) setBoard(data);
      })
      .catch(() => {
        if (current) setBoard(null);
      });
    return () => {
      current = false;
    };
  }, [live]);
  let portalGroups = live
      ? ((board && board.groups) || []).map((x) => ({
          id: x.id,
          name: x.name,
          status: x.status,
          counts: { verified: x.verified, interested: x.interested },
          tiers: x.tiers || [],
          maxBuyers: x.tiers && x.tiers.length ? x.tiers[x.tiers.length - 1].n : 1,
        }))
      : c,
    near = (live ? portalGroups : c).filter((x) => {
      let p = nextTier(x);
      return p && p.n - x.counts.verified <= 3;
    });
  return (
    <div className="page">
      <PageHead
        go={e}
        title={`Good evening, ${greeting}`}
        sub={live ? r.company || r.name : r.name}
        crumbs={[
          {
            label: 'Builder portal',
          },
          {
            label: 'Dashboard',
          },
        ]}
        actions={
          <>
            <Button
              v="outline"
              icon="plus"
              onClick={() =>
                e('b-projects', {
                  create: true,
                })
              }
            >
              New project
            </Button>
            <Button icon="tag" onClick={() => e('b-offer-edit')}>
              New group offer
            </Button>
          </>
        }
      />
      <VerificationBanner
        me={live ? { ...r, verification: board ? board.verification : '' } : r}
        go={e}
      />
      <div className="grid4 stats">
        <StatCard
          label="Projects"
          value={live ? (board ? board.projects : 0) : projects.length}
          icon="building"
          sub={`${live ? (board ? board.properties : 0) : props.length} properties \xB7 ${live ? (board ? board.published : 0) : props.filter((x) => x.listingStatus === 'Published').length} published`}
        />
        <StatCard
          label="Interested buyers"
          value={live ? (board ? board.interested : 0) : groups.reduce((x, p) => x + p.counts.interested, 0)}
          icon="users"
          tone="emerald"
          trend={live ? undefined : 18}
          sub={live ? 'Across your groups' : 'vs last month'}
        />
        <StatCard
          label="Active group campaigns"
          value={live ? (board ? board.live_groups : 0) : c.length}
          icon="tag"
          tone="gold"
          sub={`${live ? near.length : w.length} approaching next tier`}
        />
        <StatCard
          label="Booking value (accepted)"
          value={formatPrice(live ? 0 : C)}
          icon="wallet"
          tone="blue"
          sub={`${live ? 0 : h.length} booking requests`}
        />
      </div>
      <div className={o ? 'grid2 stats' : 'grid4 stats mini-stats'}>
        {[
          [
            'Pending approvals',
            live
              ? board
                ? board.pending
                : 0
              : props.filter((x) => x.listingStatus === 'Pending approval').length +
                projects.filter((x) => x.status === 'Pending approval').length,
            'b-projects',
          ],
          ['Total enquiries', live ? (board ? board.enquiries : 0) : l.length, 'b-interests'],
          ['Site visits', live ? (board ? board.visits : 0) : m.length, 'b-visits'],
          [
            'Completed milestones',
            live
              ? board
                ? board.milestones
                : 0
              : groups.filter((x) =>
                  ['Offer confirmed', 'Booking in progress', 'Completed'].includes(x.status),
                ).length,
            'b-groups',
          ],
        ].map(([x, p, N]) => (
          <button key={x} className="mini-stat" onClick={() => e(N)}>
            <b>{p}</b>
            <span>{x}</span>
            <Icon n="right" s={14} />
          </button>
        ))}
      </div>
      <div className="dash-grid">
        <div className="stack24 minw0">
          {!live && (
            <Card>
              <SectionHead
                title={'Buyer interest \u2014 last 8 weeks'}
                sub="Expressions of interest across your projects"
              />
              <LineChart
                labels={['Oct 1', 'Oct 8', 'Oct 15', 'Oct 22', 'Oct 29', 'Nov 5', 'Nov 12', 'Nov 19']}
                series={[
                  {
                    name: 'Interested',
                    color: '#2E3426',
                    data: [3, 5, 4, 8, 9, 12, 15, 19],
                  },
                  {
                    name: 'Verified',
                    color: '#4E6B3A',
                    data: [2, 3, 3, 6, 7, 9, 12, 14],
                  },
                ]}
              />
            </Card>
          )}
          <Card>
            <SectionHead
              title="Groups approaching targets"
              action={
                <Button v="ghost" size="sm" onClick={() => e('b-groups')}>
                  Manage groups
                </Button>
              }
            />
            {(live ? portalGroups : c).map((x) => {
              let p = nextTier(x);
              return (
                <div
                  key={x.id}
                  className="mygroup"
                  onClick={() =>
                    e('b-groups', {
                      focus: x.id,
                    })
                  }
                >
                  <div className="flex1">
                    <div className="row between gap8 wrap">
                      <b className="small">{x.name}</b>
                      <Badge>{x.status}</Badge>
                    </div>
                    <div className="xs muted">
                      {x.counts.verified}
                      {' verified \xB7 '}
                      {x.counts.interested}
                      {' interested \xB7 '}
                      {p
                        ? `${p.n - x.counts.verified} to Tier ${x.tiers.indexOf(p) + 1}`
                        : 'All tiers reached'}
                    </div>
                    <ProgressBar
                      value={x.counts.verified}
                      max={maxTierTarget(x)}
                      marks={x.tiers.map((N) => N.n)}
                      h={6}
                    />
                  </div>
                </div>
              );
            })}
            {!(live ? portalGroups : c).length && (
              <EmptyState
                icon="tag"
                title="No live campaigns"
                action={<Button onClick={() => e('b-offer-edit')}>Create a group offer</Button>}
              />
            )}
          </Card>
        </div>
        <div className="stack24">
          <Card>
            <SectionHead title="Interest by project" />
            <BarChart
              data={
                live
                  ? ((board && board.project_bars) || []).map((x) => ({
                      l: x.name.slice(0, 10),
                      v: x.interested,
                    }))
                  : projects.map((x) => ({
                      l: x.name.slice(0, 10),
                      v: groups
                        .filter((p) => p.projectId === x.id)
                        .reduce((p, N) => p + N.counts.interested, 0),
                    }))
              }
              h={150}
            />
          </Card>
          <Card>
            <SectionHead title="Activity" />
            {(live ? t.builderNotes || [] : []).slice(0, 5).map((x) => (
              <div
                key={x.id}
                className={cx('notif-mini', !x.read && 'unread')}
                onClick={() => e(x.to[0])}
              >
                <Icon n={x.icon} s={16} />
                <div>
                  <b className="small">{x.title}</b>
                  <div className="xs muted">
                    {x.body}
                    {' \xB7 '}
                    {x.when}
                  </div>
                </div>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}
const PROFILE_DOCS = [
  ['incorporation', 'Certificate of incorporation'],
  ['rera', 'RERA promoter registration'],
  ['gst', 'GST certificate'],
  ['signatory', 'Authorised signatory ID'],
];
const PROFILE_WAIT_MS = 45000;
const shownDocStatus = (status) =>
  status === 'Ready to submit' || status === 'Pending' ? 'Uploaded' : status;
const heldAfterRejection = (companyStatus, docStatus) =>
  companyStatus === 'Rejected' && (docStatus === 'Submitted' || docStatus === 'Approved');
const within = (work) =>
  new Promise((resolve, reject) => {
    let settled = false,
      timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error('That request took too long. Try again.'));
      }, PROFILE_WAIT_MS);
    Promise.resolve()
      .then(work)
      .then((value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      });
  });
const profileForm = (row) => ({
  name: (row && row.name) || '',
  contact: (row && row.contact) || '',
  email: (row && row.email) || '',
  phone: (row && row.phone) || '',
  address: (row && row.address) || '',
  website: (row && row.website) || '',
  reg: (row && row.cin) || '',
  rera: (row && row.rera) || '',
  gst: (row && row.gst) || '',
});
export function BuilderVerificationPage({ go: e }) {
  let { a: t, toast } = useApp(),
    { me } = useBuilderData(),
    live = !!(me && me.fromApi),
    [profile, setProfile] = useState(null),
    [busy, setBusy] = useState(false),
    [sending, setSending] = useState(false),
    saving = useRef(false),
    [r, a] = useState(
      live
        ? {
            name: '',
            contact: '',
            email: me.email || '',
            phone: me.phone || '',
            address: '',
            website: '',
            reg: '',
            rera: '',
            gst: '',
          }
        : {
            name: me.name,
            contact: me.contact,
            email: me.email,
            phone: me.phone,
            address: me.address || '',
            website: me.website,
            reg: me.reg,
            rera: me.rera,
            gst: me.gst,
          },
    ),
    [i, s] = useState(
      me.docs || [
        {
          n: 'Certificate of incorporation',
          f: null,
          st: me.verification === 'Approved' ? 'Approved' : 'Not submitted',
        },
        {
          n: 'RERA promoter registration',
          f: null,
          st: me.verification === 'Approved' ? 'Approved' : 'Not submitted',
        },
        {
          n: 'GST certificate',
          f: null,
          st: me.verification === 'Approved' ? 'Approved' : 'Not submitted',
        },
        {
          n: 'Authorised signatory ID',
          f: null,
          st: me.verification === 'Approved' ? 'Approved' : 'Not submitted',
        },
      ],
    ),
    [o, l] = useState(null),
    [m, h] = useState(''),
    c = ['Not submitted', 'Submitted', 'Under review', 'Approved'],
    status = live ? (profile ? profile.verification : 'Not submitted') : me.verification,
    w = ['Rejected', 'Additional information required'].includes(status) ? 2 : c.indexOf(status),
    C = (p, N) =>
      s((f) =>
        f.map((v, g) =>
          g === p
            ? {
                ...v,
                f: (N == null ? void 0 : N.name) || 'document.pdf',
                st: 'Ready to submit',
              }
            : v,
        ),
      ),
    x = () => {
      let rows = live ? storedDocs : i;
      if (rows.some((p) => !p.f && p.st !== 'Approved')) {
        h('Upload all required documents before submitting.');
        return;
      }
      if (!r.reg || r.reg === '\u2014') {
        h('Enter your business registration number.');
        return;
      }
      if (!live) {
        h('');
        t.updateBuilder(me.id, { ...r });
        t.submitVerification(
          me.id,
          i.map((p) => ({ ...p, st: 'Submitted' })),
        );
        s(i.map((p) => ({ ...p, st: 'Submitted' })));
        return;
      }
      if (saving.current) {
        h('Wait until the current save finishes.');
        return;
      }
      if (!r.name.trim() || !r.contact.trim() || !r.email.trim() || !r.phone.trim() || !r.address.trim()) {
        h('Fill the required profile fields.');
        return;
      }
      saving.current = true;
      setBusy(true);
      setSending(true);
      h('');
      within(() =>
        updateBuilderProfile({
          name: r.name.trim(),
          contact: r.contact.trim(),
          email: r.email.trim(),
          phone: r.phone.trim(),
          address: r.address.trim(),
          website: (r.website || '').trim(),
          cin: (r.reg || '').trim(),
          rera: (r.rera || '').trim(),
          gst: (r.gst || '').trim(),
        }).then(() => submitBuilderVerification()),
      )
        .then((data) => {
          setProfile(data);
          a(profileForm(data));
        })
        .catch((err) => {
          h((err && err.message) || 'Could not submit the documents');
        })
        .finally(() => {
          saving.current = false;
          setBusy(false);
          setSending(false);
        });
    },
    storedDocs = PROFILE_DOCS.map(([kind, n]) => {
      let row = ((profile && profile.documents) || []).find((item) => item.kind === kind);
      return { kind, n, f: row ? row.name : null, st: row ? row.status : 'Not submitted' };
    }),
    runUpload = (nextDocs, request) => {
      if (saving.current) return;
      let previous = profile;
      saving.current = true;
      setBusy(true);
      setProfile({ ...(profile || {}), documents: nextDocs });
      within(request)
        .then((data) => {
          setProfile(data);
        })
        .catch((err) => {
          setProfile(previous);
          h((err && err.message) || 'Could not store the file');
        })
        .finally(() => {
          saving.current = false;
          setBusy(false);
        });
    };
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    getBuilderProfile()
      .then((data) => {
        if (!current) return;
        setProfile(data);
        a(
          profileForm({
            ...data,
            email: data.saved ? data.email : me.email || '',
            phone: data.saved ? data.phone : me.phone || '',
          }),
        );
      })
      .catch(() => {
        if (current) setProfile({ verification: 'Not submitted', documents: [], logo: false, saved: false });
      });
    return () => {
      current = false;
    };
  }, [live]);
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Company profile & verification"
        crumbs={[
          {
            label: 'Builder portal',
            to: 'b-dash',
          },
          {
            label: 'Verification',
          },
        ]}
      />
      <Card>
        <div className="row between wrap gap12">
          <div>
            <span className="eyebrow">Verification status</span>
            <h3>{live ? r.name || me.company || me.name : me.name}</h3>
          </div>
          <Badge>{status}</Badge>
        </div>
        <Steps steps={c} current={status === 'Approved' ? 4 : w} />
        {status === 'Additional information required' && (
          <Notice tone="warn">
            The admin team requested an updated RERA certificate. Re-upload and resubmit.
          </Notice>
        )}
        {status === 'Rejected' && (
          <Notice tone="err">
            <b>Verification was rejected.</b>
            {profile && profile.rejection_reason ? ` ${profile.rejection_reason}` : ''}
            {' Update the documents and submit them again.'}
          </Notice>
        )}
        {status === 'Submitted' && (
          <Notice tone="info">
            {live
              ? 'Submitted. An administrator will review the documents.'
              : 'Submitted. An administrator will review the documents.'}
          </Notice>
        )}
        <div className="legend-row xs muted">
          {'All statuses: '}
          {[
            'Not submitted',
            'Submitted',
            'Under review',
            'Approved',
            'Rejected',
            'Additional information required',
          ].map((p) => (
            <Badge key={p}>{p}</Badge>
          ))}
        </div>
      </Card>
      <div className="grid-2-1 mt16">
        <Card>
          <h3>Builder registration details</h3>
          <div className="grid2 mt12">
            <Input
              label="Company name"
              req={true}
              value={r.name}
              onChange={(p) =>
                a({
                  ...r,
                  name: p.target.value,
                })
              }
            />
            <Input
              label="Contact person"
              req={true}
              value={r.contact}
              onChange={(p) =>
                a({
                  ...r,
                  contact: p.target.value,
                })
              }
            />
            <Input
              label="Business email"
              req={true}
              value={r.email}
              onChange={(p) =>
                a({
                  ...r,
                  email: p.target.value,
                })
              }
            />
            <Input
              label="Mobile number"
              req={true}
              value={r.phone}
              onChange={(p) =>
                a({
                  ...r,
                  phone: p.target.value,
                })
              }
            />
            <div className="span2">
              <Input
                label="Registered address"
                req={true}
                value={r.address}
                onChange={(p) =>
                  a({
                    ...r,
                    address: p.target.value,
                  })
                }
              />
            </div>
            <Input
              label="Website"
              value={r.website}
              onChange={(p) =>
                a({
                  ...r,
                  website: p.target.value,
                })
              }
            />
            <Input
              label="Business registration no. (CIN)"
              req={true}
              value={r.reg}
              onChange={(p) =>
                a({
                  ...r,
                  reg: p.target.value,
                })
              }
            />
            <Input
              label="RERA registration (where applicable)"
              value={r.rera}
              onChange={(p) =>
                a({
                  ...r,
                  rera: p.target.value,
                })
              }
            />
            <Input
              label="GSTIN (where applicable)"
              value={r.gst}
              onChange={(p) =>
                a({
                  ...r,
                  gst: p.target.value,
                })
              }
            />
          </div>
          <div className="row end mt16">
            <Button
              v="outline"
              disabled={busy}
              onClick={() => {
                if (!live) {
                  t.updateBuilder(me.id, r);
                  return;
                }
                if (saving.current) return;
                if (!r.name.trim() || !r.contact.trim() || !r.email.trim() || !r.phone.trim() || !r.address.trim()) {
                  h('Fill the required profile fields.');
                  return;
                }
                saving.current = true;
                setBusy(true);
                h('');
                within(() =>
                  updateBuilderProfile({
                    name: r.name.trim(),
                    contact: r.contact.trim(),
                    email: r.email.trim(),
                    phone: r.phone.trim(),
                    address: r.address.trim(),
                    website: (r.website || '').trim(),
                    cin: (r.reg || '').trim(),
                    rera: (r.rera || '').trim(),
                    gst: (r.gst || '').trim(),
                  }),
                )
                  .then((data) => {
                    setProfile(data);
                    a(profileForm(data));
                    toast('Company profile saved');
                  })
                  .catch((err) => {
                    h((err && err.message) || 'Could not save the profile');
                  })
                  .finally(() => {
                    saving.current = false;
                    setBusy(false);
                  });
              }}
            >
              Save profile
            </Button>
          </div>
        </Card>
        <Card>
          <h3>Company logo</h3>
            <label className="dropzone mt12">
              {!live && o ? (
                <img src={o} alt="Logo preview" className="logo-prev" />
              ) : live && profile && profile.logo ? (
                <img src={builderLogoSrc} alt="Company logo" className="logo-prev" />
              ) : (
                <>
                  <Avatar name={r.name || me.name} size={56} tone={me.logoTone} />
                  <span className="small">Click to upload logo (PNG/SVG)</span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                hidden={true}
                disabled={busy}
                onChange={(p) => {
                  let N = p.target.files && p.target.files[0];
                  p.target.value = '';
                  if (!N) return;
                  if (!live) {
                    let f = new FileReader();
                    f.onload = () => l(f.result);
                    f.readAsDataURL(N);
                    return;
                  }
                  if (saving.current) return;
                  saving.current = true;
                  setBusy(true);
                  h('');
                  within(() => uploadBuilderLogo(N))
                    .then((data) => setProfile(data))
                    .catch((err) => h((err && err.message) || 'Could not store the logo'))
                    .finally(() => {
                      saving.current = false;
                      setBusy(false);
                    });
                }}
              />
            </label>
        </Card>
      </div>
      <Card className="mt16">
        <h3>Supporting documents</h3>
            <div className="stack8 mt12">
              {(live ? storedDocs : i).map((p, N) => (
                <div key={p.n} className="doc-up">
                  <Icon n="file" s={18} />
                  <div className="flex1">
                    <b className="small">{p.n}</b>
                    <div className="xs muted doc-file" title={p.f || undefined}>
                      {p.f || 'PDF or image, max 10 MB'}
                    </div>
                  </div>
                  <Badge>
                    {heldAfterRejection(status, p.st) ? 'Rejected' : shownDocStatus(p.st)}
                  </Badge>
                  {(heldAfterRejection(status, p.st) ||
                    (p.st !== 'Approved' && p.st !== 'Submitted')) && (
                    <label className="btn btn-outline btn-sm">
                      Upload
                      <input
                        type="file"
                        hidden={true}
                        disabled={busy}
                        onChange={(f) => {
                          let file = f.target.files && f.target.files[0];
                          f.target.value = '';
                          if (!file) return;
                          if (!live) {
                            C(N, file);
                            return;
                          }
                          runUpload(
                            storedDocs.map((row) =>
                              row.kind === p.kind
                                ? { kind: row.kind, name: file.name, status: 'Pending' }
                                : { kind: row.kind, name: row.f, status: row.st },
                            ),
                            () => uploadBuilderDocument(p.kind, file),
                          );
                        }}
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
            {m && (
              <div className="form-err mt8">
                <Icon n="alert" s={15} />
                {m}
              </div>
            )}
            {!['Approved', 'Submitted', 'Under review'].includes(status) && (
              <Button block={true} className="mt16" disabled={sending} onClick={x}>
                {sending ? 'Submitting…' : 'Submit for verification'}
              </Button>
            )}
      </Card>
    </div>
  );
}
const asProject = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category,
  kind: row.kind,
  city: row.city,
  locality: row.locality,
  construction: row.construction,
  possession: row.possession,
  status: row.status,
  rera: row.rera,
  desc: row.description,
  address: row.address,
  totalUnits: row.total_units,
  availableUnits: row.available_units,
  seed: row.art_seed,
  coverMediaId: row.cover_media_id || '',
  amenities: row.amenities || [],
  listings: row.listings,
  groupCount: row.groups,
  fromStore: true,
});
const asListing = (row) => ({
  id: row.id,
  title: row.title,
  category: row.category,
  config: row.config,
  price: row.price,
  area: row.area,
  inventory: row.inventory,
  listingStatus: row.listing_status,
  seed: row.art_seed,
  coverMediaId: row.cover_media_id || '',
  kind: row.kind,
  projectId: row.project_id,
  projectName: row.project_name,
  fromStore: true,
});
const rememberProjects = (actions, state, rows) => {
  let home = state.guestHome || { properties: {}, groups: {}, projects: {}, builders: {} };
  let projects = { ...(home.projects || {}) };
  rows.forEach((row) => {
    projects[row.id] = row;
  });
  actions.adoptGuestHome({ ...home, projects });
};
export function BuilderProjectsPage({ go: e, params }) {
  let { s, a: r, toast } = useApp(),
    { me: a, projects, props, groups } = useBuilderData(),
    l = useIsMobile(),
    live = !!(a && a.fromApi),
    [m, h] = useState(false),
    [askVerify, setAskVerify] = useState(false),
    [verify, setVerify] = useState(live ? null : a.verification),
    [stored, setStored] = useState(null),
    opened = useRef(false),
    status = live ? verify : a.verification,
    openNew = () => {
      if (live && status == null) return;
      if (!projectAllowed(status)) {
        setAskVerify(true);
        return;
      }
      h(true);
    },
    sendVerification = () => {
      setAskVerify(false);
      e('b-verify');
    };
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    getBuilderProjects()
      .then((data) => {
        if (!current) return;
        let rows = (data.projects || []).map(asProject);
        setStored(rows);
        setVerify(data.verification || 'Not submitted');
        rememberProjects(r, s, rows);
      })
      .catch(() => {
        if (current) {
          setStored([]);
          setVerify('Not submitted');
        }
      });
    return () => {
      current = false;
    };
  }, [live]);
  useEffect(() => {
    if (opened.current || !(params && params.create)) return;
    if (live && verify == null) return;
    opened.current = true;
    if (projectAllowed(live ? verify : a.verification)) h(true);
    else setAskVerify(true);
  }, [live, verify, params]);
  let shown = live ? stored || [] : projects;
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Projects"
        sub={
          live
            ? `${shown.length} projects \xB7 ${shown.reduce((sum, row) => sum + row.listings, 0)} listings`
            : `${projects.length} projects \xB7 ${props.length} listings`
        }
        crumbs={[
          {
            label: 'Builder portal',
            to: 'b-dash',
          },
          {
            label: 'Projects',
          },
        ]}
        actions={
          <Button icon="plus" disabled={live && status == null} onClick={openNew}>
            New project
          </Button>
        }
      />
      <VerificationBanner me={{ ...a, verification: status || '' }} go={e} />
      <div className={l ? 'stack16' : 'grid3'}>
        {shown.map((c) => (
          <Card
            key={c.id}
            pad={false}
            className="proj-card card-click"
            onClick={() =>
              e('b-project', {
                id: c.id,
              })
            }
          >
            <PropertyImage p={{ ...c, title: c.name }} className="proj-img" />
            <div className="card-pad">
              <div className="row between gap8">
                <span className="eyebrow">{c.category}</span>
                <Badge>{c.status}</Badge>
              </div>
              <h3>{c.name}</h3>
              <p className="small muted">
                {c.locality}
                {', '}
                {c.city}
                {' \xB7 '}
                {c.construction}
              </p>
              <div className="row between small mt8">
                <span>
                  {c.availableUnits}/{c.totalUnits}
                  {' units available'}
                </span>
                <span className="muted">
                  {c.fromStore ? c.listings : props.filter((w) => w.projectId === c.id).length}
                  {' listings \xB7 '}
                  {c.fromStore ? c.groupCount : groups.filter((w) => w.projectId === c.id).length}
                  {' groups'}
                </span>
              </div>
              <ProgressBar
                value={c.totalUnits - c.availableUnits}
                max={c.totalUnits}
                tone="navy"
                h={5}
              />
            </div>
          </Card>
        ))}
        {!shown.length && (
          <EmptyState
            icon="building"
            title="No projects yet"
            sub="Create your first project to start listing."
            action={
              <Button disabled={live && status == null} onClick={openNew}>
                Create project
              </Button>
            }
          />
        )}
      </div>
      <Modal
        open={askVerify}
        onClose={() => setAskVerify(false)}
        title={waitingForApproval(status) ? 'Pending approval' : 'Verification required'}
        footer={
          waitingForApproval(status) ? (
            <Button v="ghost" onClick={() => setAskVerify(false)}>
              Close
            </Button>
          ) : (
            <>
              <Button v="ghost" onClick={() => setAskVerify(false)}>
                Close
              </Button>
              <Button onClick={sendVerification}>Send verification</Button>
            </>
          )
        }
      >
        <p>{verifyPrompt(status)}</p>
        {!waitingForApproval(status) && (
          <p className="mt12">
            <a className="link" onClick={sendVerification}>
              Open the company profile to send verification
            </a>
          </p>
        )}
      </Modal>
      <NewProjectModal
        open={m}
        onClose={() => h(false)}
        onDone={(c) =>
          e('b-project', {
            id: c,
          })
        }
        onSave={async (form, key) => {
          let temp = {
            id: `new-${key}`,
            name: form.name,
            category: form.category,
            kind: form.kind || 'apartment',
            city: form.city,
            locality: form.locality,
            construction: form.construction,
            possession: form.possession,
            status: 'Pending approval',
            rera: form.rera,
            desc: form.desc,
            address: form.address,
            totalUnits: +form.totalUnits,
            availableUnits: +form.totalUnits,
            seed: 1,
            amenities: form.amenities,
            listings: 0,
            groupCount: 0,
            fromStore: true,
          };
          setStored((prev) => [temp, ...(prev || [])]);
          try {
            let saved = await createBuilderProject({
              name: form.name,
              category: form.category,
              description: form.desc,
              city: form.city,
              locality: form.locality,
              address: form.address,
              rera: form.rera,
              total_units: +form.totalUnits,
              possession: form.possession,
              construction: form.construction,
              amenities: form.amenities,
              idempotency_key: key,
            });
            let rows = (saved.projects || []).map(asProject);
            setStored(rows);
            rememberProjects(r, s, rows);
            return saved.id;
          } catch (err) {
            setStored((prev) => (prev || []).filter((row) => row.id !== temp.id));
            toast((err && err.message) || 'Could not create the project', 'err');
            throw err;
          }
        }}
        me={a}
      />
    </div>
  );
}
function NewProjectModal({ open: e, onClose: t, onDone, onSave, me }) {
  let { a } = useApp(),
    [busy, setBusy] = useState(false),
    [saveKey, setSaveKey] = useState(''),
    i = {
      name: '',
      desc: '',
      category: '',
      city: '',
      locality: '',
      address: '',
      rera: '',
      totalUnits: 50,
      possession: '2028-06',
      construction: 'Under construction',
      amenities: [],
      builderId: me.id,
    },
    [s, o] = useState(i),
    [l, m] = useState({}),
    [catalog, setCatalog] = useState({ cities: [], categories: [], amenities: [], localities: [] }),
    [h, c] = useState({
      img: 0,
      vid: 0,
      bro: 0,
    });
  useEffect(() => {
    if (!e) return undefined;
    let live = true;
    getCatalog(s.city)
      .then((data) => {
        if (live) setCatalog(data);
      })
      .catch(() => {
        if (live) setCatalog({ cities: [], categories: [], amenities: [], localities: [] });
      });
    return () => {
      live = false;
    };
  }, [e, s.city]);
  return (
    useEffect(() => {
      if (!e) return;
      o(i);
      m({});
      setBusy(false);
      setSaveKey(
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID().replace(/-/g, '').slice(0, 24)
          : `proj${Date.now()}`,
      );
    }, [e]),
    (
      <Modal
        open={e}
        onClose={t}
        wide={true}
        title="Create project"
        footer={
          <>
            <Button v="ghost" onClick={t}>
              Cancel
            </Button>
            <Button
              disabled={busy}
              onClick={async () => {
                if (busy) return;
                let C = {};
                if (
                  (s.name.trim().length < 3 && (C.name = 'Enter a project name'),
                  s.address.trim() || (C.address = 'Enter the project address'),
                  !s.category && (C.category = 'Choose a category'),
                  !s.city && (C.city = 'Choose a city'),
                  s.locality.trim().length < 2 && (C.locality = 'Enter a locality'),
                  +s.totalUnits < 1 && (C.totalUnits = 'At least 1 unit'),
                  m(C),
                  Object.keys(C).length)
                )
                  return;
                if (me && me.fromApi) {
                  setBusy(true);
                  try {
                    let created = await onSave(s, saveKey);
                    t();
                    onDone(created);
                  } catch (err) {
                    setBusy(false);
                  }
                  return;
                }
                let x = a.createProject(s);
                (t(), onDone(x));
              }}
            >
              Create project
            </Button>
          </>
        }
      >
        <div className="grid2">
          <Input
            label="Project name"
            req={true}
            value={s.name}
            error={l.name}
            onChange={(C) =>
              o({
                ...s,
                name: C.target.value,
              })
            }
          />
          <Select
            label="Project category"
            value={s.category}
            onChange={(C) =>
              o({
                ...s,
                category: C.target.value,
              })
            }
            options={['', ...(catalog.categories || []).map((C) => C.name)]}
            error={l.category}
          />
          <div className="span2">
            <Textarea
              label="Project description"
              value={s.desc}
              onChange={(C) =>
                o({
                  ...s,
                  desc: C.target.value,
                })
              }
            />
          </div>
          <Select
            label="City"
            value={s.city}
            onChange={(C) =>
              o({
                ...s,
                city: C.target.value,
                locality: '',
              })
            }
            options={['', ...(catalog.cities || [])]}
            error={l.city}
          />
          <Input
            label="Location / locality"
            value={s.locality}
            error={l.locality}
            onChange={(C) =>
              o({
                ...s,
                locality: C.target.value,
              })
            }
          />
          <div className="span2">
            <Input
              label="Address"
              req={true}
              value={s.address}
              error={l.address}
              onChange={(C) =>
                o({
                  ...s,
                  address: C.target.value,
                })
              }
            />
          </div>
          <Input
            label="RERA registration no."
            value={s.rera}
            onChange={(C) =>
              o({
                ...s,
                rera: C.target.value,
              })
            }
            hint="Leave blank if not applicable"
          />
          <Input
            label="Total units"
            req={true}
            type="number"
            value={s.totalUnits}
            error={l.totalUnits}
            onChange={(C) =>
              o({
                ...s,
                totalUnits: C.target.value,
              })
            }
          />
          <Input
            label="Possession date"
            type="month"
            value={s.possession}
            onChange={(C) =>
              o({
                ...s,
                possession: C.target.value,
              })
            }
          />
          <Select
            label="Construction status"
            value={s.construction}
            onChange={(C) =>
              o({
                ...s,
                construction: C.target.value,
              })
            }
            options={['Pre-launch', 'Under construction', 'Ready to move']}
          />
          <div className="span2">
            <Field label="Amenities">
              <Chips
                multi={true}
                options={catalog.amenities || []}
                value={s.amenities}
                onChange={(C) =>
                  o({
                    ...s,
                    amenities: C,
                  })
                }
              />
            </Field>
          </div>
          <div className="span2 grid3">
            {[
              ['img', 'image', 'Project images'],
              ['vid', 'video', 'Project videos'],
              ['bro', 'file', 'Brochure (PDF)'],
            ].map(([C, x, p]) => (
              <label key={C} className="dropzone sm">
                <Icon n={x} s={20} />
                <span className="small">{p}</span>
                <span className="xs muted">
                  {h[C] ? h[C] + ' file(s) selected' : 'Click to choose'}
                </span>
                <input
                  type="file"
                  multiple={true}
                  hidden={true}
                  onChange={(N) =>
                    c({
                      ...h,
                      [C]: N.target.files.length,
                    })
                  }
                />
              </label>
            ))}
          </div>
        </div>
      </Modal>
    )
  );
}
export function BuilderProjectPage({ go: e, params }) {
  let { toast } = useApp(),
    projectId = params == null ? void 0 : params.id,
    [i, s] = useState('inventory'),
    [o, l] = useState(false),
    [phase, setPhase] = useState('loading'),
    [project, setProject] = useState(null),
    [listings, setListings] = useState([]),
    [groups, setGroups] = useState([]);
  let load = (alive) => {
    setPhase('loading');
    return Promise.all([getBuilderProjects(), getBuilderProperties(), getBuilderOffers()])
      .then(([owned, stored, offers]) => {
        if (alive && !alive()) return;
        let found = (owned.projects || []).map(asProject).find((row) => row.id === projectId) || null;
        let rows = (stored.properties || []).map(asListing).filter((row) => row.projectId === projectId);
        let ids = {};
        rows.forEach((row) => {
          ids[row.id] = true;
        });
        let campaigns = (offers.offers || []).filter(
          (row) => ids[row.property_id] || (found && row.project_name === found.name),
        );
        setProject(found);
        setListings(rows);
        setGroups(campaigns);
        setPhase(found ? 'ready' : 'missing');
      })
      .catch(() => {
        if (alive && !alive()) return;
        setProject(null);
        setListings([]);
        setGroups([]);
        setPhase('missing');
      });
  };
  useEffect(() => {
    let live = true;
    load(() => live);
    return () => {
      live = false;
    };
  }, [projectId]);
  if (phase === 'loading')
    return (
      <div className="page">
        <PageHead go={e} title="Project" />
      </div>
    );
  if (phase !== 'ready' || !project)
    return (
      <EmptyState
        title="Project not found"
        action={<Button onClick={() => e('b-projects')}>Back</Button>}
      />
    );
  let a = project,
    m = listings,
    h = groups;
  return (
    <div className="page">
      <PageHead
        go={e}
        title={a.name}
        sub={`${a.category} \xB7 ${a.locality}, ${a.city}`}
        crumbs={[
          {
            label: 'Projects',
            to: 'b-projects',
          },
          {
            label: a.name,
          },
        ]}
        actions={
          <>
            <Badge>{a.status}</Badge>
            <Button icon="plus" onClick={() => l(true)}>
              Add property
            </Button>
          </>
        }
      />
      <div className="grid4 stats">
        <StatCard label="Total units" value={a.totalUnits} icon="layers" />
        <StatCard label="Available" value={a.availableUnits} icon="key" tone="emerald" />
        <StatCard label="Listings" value={a.listings != null ? a.listings : m.length} icon="building" tone="navy" />
        <StatCard
          label="Group campaigns"
          value={a.groupCount != null ? a.groupCount : h.length}
          icon="users"
          tone="gold"
        />
      </div>
      <Tabs
        tabs={[
          {
            value: 'inventory',
            label: 'Inventory',
          },
          {
            value: 'media',
            label: 'Media',
          },
          {
            value: 'details',
            label: 'Project details',
          },
        ]}
        value={i}
        onChange={s}
      />
      <div className="mt16">
        {i === 'inventory' && (
          <>
            <Card pad={false}>
              {m.length ? (
                <div className="inv-list">
                  {m.map((c) => (
                    <div className="inv-row" key={c.id}>
                      <PropertyImage p={c} className="tbl-img inv-photo" />
                      <div className="inv-main">
                        <b>{c.title}</b>
                        <div className="xs muted">
                          {c.category}
                          {' \xB7 '}
                          {c.config}
                        </div>
                        <div className="inv-meta">
                          <span>{(+c.area || 0).toLocaleString('en-IN')} sq ft</span>
                          <span>{c.inventory} units</span>
                        </div>
                      </div>
                      <div className="inv-side">
                        <span className="inv-price">{formatPrice(c.price)}</span>
                        <Badge>{c.listingStatus}</Badge>
                      </div>
                      <Button
                        v="ghost"
                        size="sm"
                        onClick={() =>
                          e('b-pricing', {
                            id: c.id,
                          })
                        }
                      >
                        Pricing
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title="No properties in this project yet" />
              )}
            </Card>
            <div className="mt16">
              <Card>
                <b>Group campaigns</b>
                {h.length ? (
                  <div className="stack12 mt12">
                    {h.map((g) => (
                      <div className="row between gap8" key={g.id}>
                        <div>
                          <b className="small">{g.name}</b>
                          <div className="xs muted">
                            {g.property_title}
                            {' \xB7 '}
                            {g.interested}
                            {' interested \xB7 '}
                            {g.verified}
                            {' verified'}
                          </div>
                        </div>
                        <Badge>{g.status}</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted small mt8">No group campaigns on this project yet.</p>
                )}
              </Card>
            </div>
          </>
        )}
        {i === 'media' && <MediaGrid projectId={a.id} />}
        {i === 'details' && (
          <Card>
            <div className="spec-grid">
              {[
                ['Address', a.address],
                ['RERA', a.rera || '\u2014'],
                ['Possession', a.possession],
                ['Construction', a.construction],
                ['Category', a.category],
                ['Amenities', (a.amenities || []).join(', ')],
              ].map(([c, w]) => (
                <div key={c}>
                  <span className="xs muted">{c}</span>
                  <b className="small">{w}</b>
                </div>
              ))}
            </div>
            <p className="muted small mt12">{a.desc}</p>
          </Card>
        )}
      </div>
      <AddPropertyModal
        open={o}
        onClose={() => l(false)}
        projectId={a.id}
        projects={[{ id: a.id, name: a.name }]}
        live={true}
        onSave={async (form, key) => {
          try {
            await createBuilderProperty({
              project_id: form.projectId,
              title: form.title,
              category: form.category,
              config: form.config,
              price: +form.price,
              area: +form.area || 0,
              inventory: +form.inventory || 1,
              idempotency_key: key,
            });
            await load();
          } catch (err) {
            toast((err && err.message) || 'Could not add the listing', 'err');
            throw err;
          }
        }}
      />
    </div>
  );
}
export function BuilderInventoryPage({ go: e }) {
  let { sel, toast } = useApp(),
    { me, props, projects } = useBuilderData(),
    live = !!(me && me.fromApi),
    [a, i] = useState(false),
    [s, o] = useState(''),
    [l, m] = useState(''),
    [stored, setStored] = useState(null),
    [savedProjects, setSavedProjects] = useState([]);
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    Promise.all([getBuilderProperties(), getBuilderProjects()])
      .then(([listings, owned]) => {
        if (!current) return;
        setStored((listings.properties || []).map(asListing));
        setSavedProjects(
          (owned.projects || []).map((row) => ({
            id: row.id,
            name: row.name,
          })),
        );
      })
      .catch(() => {
        if (!current) return;
        setStored([]);
        setSavedProjects([]);
      });
    return () => {
      current = false;
    };
  }, [live]);
  let source = live ? stored || [] : props,
    choices = live ? savedProjects : projects,
    h = source.filter(
      (c) =>
        (!s || c.title.toLowerCase().includes(s.toLowerCase())) && (!l || c.listingStatus === l),
    );
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Property inventory"
        sub={`${source.reduce((c, w) => c + (+w.inventory || 0), 0)} units across ${source.length} listings`}
        crumbs={[
          {
            label: 'Builder portal',
            to: 'b-dash',
          },
          {
            label: 'Inventory',
          },
        ]}
        actions={
          <Button icon="plus" onClick={() => i(true)} disabled={!choices.length}>
            Add property
          </Button>
        }
      />
      <div className="filter-row">
        <div className="search-input">
          <Icon n="search" s={16} />
          <input placeholder="Search listings" value={s} onChange={(c) => o(c.target.value)} />
        </div>
        <select className="input w-auto" value={l} onChange={(c) => m(c.target.value)}>
          <option value="">All statuses</option>
          <option>Published</option>
          <option>Pending approval</option>
          <option>Rejected</option>
        </select>
      </div>
      <Card pad={false}>
        <DataTable
          cols={[
            {
              label: 'Property',
              render: (c) => (
                <div className="tbl-prop">
                  <PropertyImage p={c} className="tbl-img" />
                  <div>
                    <b className="small">{c.title}</b>
                    <div className="xs muted">
                      {c.fromStore ? c.projectName : sel.proj(c.projectId).name}
                    </div>
                  </div>
                </div>
              ),
            },
            {
              label: 'Category',
              render: (c) => c.category,
            },
            {
              label: 'Config',
              key: 'config',
            },
            {
              label: 'Price',
              render: (c) => formatPrice(c.price),
            },
            {
              label: '\u20B9/sq ft',
              render: (c) => formatINR(Math.round(c.price / c.area)),
            },
            {
              label: 'Units left',
              key: 'inventory',
            },
            {
              label: 'Status',
              render: (c) => <Badge>{c.listingStatus}</Badge>,
            },
          ]}
          rows={h}
          onRow={(c) => {
            if (c.fromStore) return;
            e('b-pricing', {
              id: c.id,
            });
          }}
          empty="No listings match"
        />
      </Card>
      <AddPropertyModal
        open={a}
        onClose={() => i(false)}
        projects={choices}
        live={live}
        onSave={async (form, key) => {
          let area = +form.area || 0;
          let temp = {
            id: `new-${key}`,
            title: form.title,
            category: form.category,
            config: form.config,
            price: +form.price,
            area,
            inventory: +form.inventory || 1,
            listingStatus: 'Pending approval',
            seed: 1,
            kind: form.kind || 'apartment',
            projectId: form.projectId,
            projectName: (choices.find((row) => row.id === form.projectId) || {}).name || '',
            fromStore: true,
          };
          setStored((prev) => [temp, ...(prev || [])]);
          try {
            let saved = await createBuilderProperty({
              project_id: form.projectId,
              title: form.title,
              category: form.category,
              config: form.config,
              price: +form.price,
              area,
              inventory: +form.inventory || 1,
              idempotency_key: key,
            });
            setStored((saved.properties || []).map(asListing));
            return saved.id;
          } catch (err) {
            setStored((prev) => (prev || []).filter((row) => row.id !== temp.id));
            toast((err && err.message) || 'Could not add the listing', 'err');
            throw err;
          }
        }}
      />
    </div>
  );
}
function AddPropertyModal({ open: e, onClose: t, projectId, projects: given, live, onSave }) {
  let { a } = useApp(),
    { projects: owned } = useBuilderData(),
    projects = given || owned,
    [busy, setBusy] = useState(false),
    [saveKey, setSaveKey] = useState(''),
    [catalog, setCatalog] = useState({ categories: [] }),
    i = () => {
      var f;
      return {
        projectId: projectId || ((f = projects[0]) == null ? void 0 : f.id),
        category: '',
        title: '',
        config: '',
        price: '',
        inventory: 1,
        beds: 3,
        baths: 2,
        balcony: 1,
        area: '',
        carpet: '',
        floor: 5,
        totalFloors: 20,
        parking: '1 covered',
        furnishing: 'Unfurnished',
        facing: 'East',
        unit: '',
        plotArea: '',
        floors: 2,
        garden: 'Yes',
        survey: '',
        landClass: 'Residential',
        road: '30 ft',
        boundary: 'Compound wall',
        ownership: 'Clear title deed',
        zoning: 'Residential',
        usage: 'Office',
        availability: 'Immediate',
        desc: '',
      };
    },
    [s, o] = useState(i),
    [l, m] = useState({});
  useEffect(() => {
    if (!e) return;
    o(i());
    m({});
    setBusy(false);
    setSaveKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 24)
        : `list${Date.now()}`,
    );
  }, [e]);
  useEffect(() => {
    if (!e) return undefined;
    let current = true;
    getCatalog()
      .then((data) => {
        if (current) setCatalog(data);
      })
      .catch(() => {
        if (current) setCatalog({ categories: [] });
      });
    return () => {
      current = false;
    };
  }, [e]);
  let chosen = (catalog.categories || []).find((item) => item.name === s.category),
    h = (chosen && chosen.group_name) || 'Residential',
    c = ['Residential plot', 'Agricultural land', 'Farm land', 'Commercial plot'].includes(
      s.category,
    ),
    w = ['Villa', 'Independent house', 'Farmhouse'].includes(s.category),
    C = ['Apartment', 'Flat'].includes(s.category),
    x = !c && !w && !C,
    p = (f) => (v) =>
      o({
        ...s,
        [f]: v.target.value,
      });
  return (
    <Modal
      open={e}
      onClose={t}
      wide={true}
      title="Add property listing"
      sub="Fields change with the selected category."
      footer={
        <>
          <Button v="ghost" onClick={t}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              if (busy) return;
              let f = {};
              if (
                (s.title.trim().length < 3 && (f.title = 'Enter a listing title'),
                +s.price > 0 || (f.price = 'Enter the standard price'),
                (c ? !(+s.plotArea > 0) : !(+s.area > 0)) && (f.area = 'Enter the area'),
                m(f),
                Object.keys(f).length)
              )
                return;
              let v =
                s.config ||
                (C || w ? `${s.beds} BHK` : c ? `${s.plotArea} sq ft` : `${s.area} sq ft`);
              if (live) {
                setBusy(true);
                try {
                  await onSave(
                    {
                      projectId: s.projectId,
                      title: s.title,
                      category: s.category,
                      config: v.slice(0, 40),
                      price: s.price,
                      area: c ? +s.plotArea : +s.area,
                      inventory: s.inventory,
                    },
                    saveKey,
                  );
                  t();
                } catch (err) {
                  setBusy(false);
                }
                return;
              }
              (a.addProperty({
                ...s,
                config: v,
                beds: C || w ? +s.beds : void 0,
                baths: C || w ? +s.baths : void 0,
                area: c ? +s.plotArea : +s.area,
                plotArea: c || w ? +s.plotArea : void 0,
                carpet: C ? +s.carpet : void 0,
                floor: C || x ? +s.floor : void 0,
                totalFloors: C ? +s.totalFloors : void 0,
                survey: c ? s.survey : void 0,
                landClass: c ? s.landClass : void 0,
                road: c ? s.road : void 0,
                usage: x ? s.usage : void 0,
              }),
                t());
            }}
          >
            Submit for approval
          </Button>
        </>
      }
    >
      <div className="grid2">
        <Select
          label="Project"
          value={s.projectId}
          onChange={p('projectId')}
          options={projects.map((f) => ({
            value: f.id,
            label: f.name,
          }))}
        />
        <Select
          label="Property category"
          value={s.category}
          onChange={p('category')}
          options={[
            { value: '', label: 'Choose a category' },
            ...(catalog.categories || []).map((f) => ({
              value: f.name,
              label: `${f.name} (${f.group_name})`,
            })),
          ]}
        />
        <div className="span2">
          <Input
            label="Listing title"
            req={true}
            value={s.title}
            error={l.title}
            onChange={p('title')}
            placeholder={
              C
                ? '3 BHK Lake-view Residence'
                : c
                  ? '200 Sq Yd East-facing Plot'
                  : w
                    ? '4 BHK Corner Villa'
                    : 'Grade-A Office Floor'
            }
          />
        </div>
        <Input
          label={'Standard price (\u20B9)'}
          req={true}
          inputMode="numeric"
          value={s.price}
          error={l.price}
          onChange={(f) =>
            o({
              ...s,
              price: f.target.value.replace(/\D/g, ''),
            })
          }
          hint={+s.price ? formatPrice(+s.price) : ''}
        />
        <Input
          label="Available inventory (units)"
          type="number"
          value={s.inventory}
          onChange={p('inventory')}
        />
      </div>
      <div className="cat-section">
        <span className="eyebrow">
          {C
            ? 'Apartment details'
            : w
              ? 'Villa / house details'
              : c
                ? 'Plot & land details'
                : 'Commercial details'}
        </span>
        {C && (
          <div className="grid3">
            <Input label="Bedrooms" type="number" value={s.beds} onChange={p('beds')} />
            <Input label="Bathrooms" type="number" value={s.baths} onChange={p('baths')} />
            <Input label="Balconies" type="number" value={s.balcony} onChange={p('balcony')} />
            <Input
              label="Built-up area (sq ft)"
              req={true}
              value={s.area}
              error={l.area}
              onChange={p('area')}
            />
            <Input label="Carpet area (sq ft)" value={s.carpet} onChange={p('carpet')} />
            <Input label="Unit number" value={s.unit} onChange={p('unit')} placeholder="A-1203" />
            <Input label="Floor number" type="number" value={s.floor} onChange={p('floor')} />
            <Input
              label="Total floors"
              type="number"
              value={s.totalFloors}
              onChange={p('totalFloors')}
            />
            <Select
              label="Parking"
              value={s.parking}
              onChange={p('parking')}
              options={['None', '1 covered', '2 covered', '1 open']}
            />
            <Select
              label="Furnishing"
              value={s.furnishing}
              onChange={p('furnishing')}
              options={['Unfurnished', 'Semi-furnished', 'Fully furnished']}
            />
            <Select
              label="Facing"
              value={s.facing}
              onChange={p('facing')}
              options={['East', 'West', 'North', 'South', 'North-East']}
            />
          </div>
        )}
        {w && (
          <div className="grid3">
            <Input label="Bedrooms" type="number" value={s.beds} onChange={p('beds')} />
            <Input label="Bathrooms" type="number" value={s.baths} onChange={p('baths')} />
            <Input label="Floors" type="number" value={s.floors} onChange={p('floors')} />
            <Input label="Plot area (sq ft)" value={s.plotArea} onChange={p('plotArea')} />
            <Input
              label="Built-up area (sq ft)"
              req={true}
              value={s.area}
              error={l.area}
              onChange={p('area')}
            />
            <Select
              label="Parking"
              value={s.parking}
              onChange={p('parking')}
              options={['1 covered', '2 covered', '3 covered']}
            />
            <Select
              label="Garden"
              value={s.garden}
              onChange={p('garden')}
              options={['Yes', 'No', 'Terrace garden']}
            />
            <div className="span2">
              <Field label="Amenities">
                <Chips
                  multi={true}
                  options={['Private pool', 'Home theatre', 'Lift', 'Solar', 'Servant room']}
                  value={s.vAmen || []}
                  onChange={(f) =>
                    o({
                      ...s,
                      vAmen: f,
                    })
                  }
                />
              </Field>
            </div>
          </div>
        )}
        {c && (
          <div className="grid3">
            <Input
              label="Plot area (sq ft)"
              req={true}
              value={s.plotArea}
              error={l.area}
              onChange={p('plotArea')}
            />
            <Input label="Survey number" value={s.survey} onChange={p('survey')} />
            <Select
              label="Land classification"
              value={s.landClass}
              onChange={p('landClass')}
              options={['Residential', 'Agricultural', 'Commercial', 'Industrial']}
            />
            <Input label="Road access" value={s.road} onChange={p('road')} />
            <Select
              label="Facing"
              value={s.facing}
              onChange={p('facing')}
              options={['East', 'West', 'North', 'South']}
            />
            <Input label="Boundary details" value={s.boundary} onChange={p('boundary')} />
            <Input label="Ownership documentation" value={s.ownership} onChange={p('ownership')} />
            <Input label="Zoning details" value={s.zoning} onChange={p('zoning')} />
          </div>
        )}
        {x && (
          <div className="grid3">
            <Select
              label="Property type"
              value={s.usage}
              onChange={p('usage')}
              options={[
                'Office',
                'Retail',
                'Showroom',
                'Warehouse',
                'Industrial shed',
                'Commercial building',
              ]}
            />
            <Input
              label="Built-up area (sq ft)"
              req={true}
              value={s.area}
              error={l.area}
              onChange={p('area')}
            />
            <Input label="Floor" type="number" value={s.floor} onChange={p('floor')} />
            <Select
              label="Parking"
              value={s.parking}
              onChange={p('parking')}
              options={['None', '1 car park', '3 car parks', 'Truck bays']}
            />
            <Input label="Commercial usage" value={s.usage} onChange={p('usage')} />
            <Select
              label="Availability"
              value={s.availability}
              onChange={p('availability')}
              options={['Immediate', 'Within 6 months', 'On possession']}
            />
          </div>
        )}
      </div>
      <Textarea label="Description" value={s.desc} onChange={p('desc')} />
    </Modal>
  );
}
const MEDIA_KINDS = [
  'Property images',
  'Project images',
  'Videos',
  'Floor plans',
  'Brochures',
  'Supporting documents',
];
function MediaGrid({ projectId }) {
  let { toast } = useApp(),
    [n, r] = useState('Property images'),
    [a, i] = useState([]),
    [phase, setPhase] = useState('loading'),
    [busy, setBusy] = useState(false);
  let load = () => {
    if (!projectId) {
      setPhase('missing');
      return Promise.resolve();
    }
    setPhase('loading');
    return getBuilderMedia(projectId)
      .then((data) => {
        i(data.media || []);
        setPhase('ready');
      })
      .catch(() => {
        i([]);
        setPhase('missing');
      });
  };
  useEffect(() => {
    let live = true;
    setPhase('loading');
    if (!projectId) {
      setPhase('missing');
      return undefined;
    }
    getBuilderMedia(projectId)
      .then((data) => {
        if (!live) return;
        i(data.media || []);
        setPhase('ready');
      })
      .catch(() => {
        if (!live) return;
        i([]);
        setPhase('missing');
      });
    return () => {
      live = false;
    };
  }, [projectId]);
  let s = (files) => {
    if (!projectId || busy || !files || !files.length) return;
    setBusy(true);
    let chain = Promise.resolve();
    [...files].forEach((file) => {
      chain = chain.then(() => uploadBuilderMedia(projectId, n, file));
    });
    chain
      .then(() => load())
      .catch((error) => {
        toast((error && error.message) || 'Could not store that file', 'err');
      })
      .finally(() => setBusy(false));
  };
  if (phase === 'loading') return <EmptyState title="Loading media" />;
  if (phase !== 'ready') return <EmptyState title="Media could not be loaded" />;
  let o = a.filter((l) => l.kind === n);
  return (
    <Card>
      <Tabs
        tabs={MEDIA_KINDS.map((l) => ({
          value: l,
          label: l,
          count: a.filter((m) => m.kind === l).length,
        }))}
        value={n}
        onChange={r}
      />
      <label
        className="dropzone mt16"
        onDragOver={(l) => l.preventDefault()}
        onDrop={(l) => {
          (l.preventDefault(), s(l.dataTransfer.files));
        }}
      >
        <Icon n="upload" s={24} />
        <b className="small">
          {'Drop files here or click to upload '}
          {n.toLowerCase()}
        </b>
        <span className="xs muted">JPG, PNG, MP4, PDF · stored with the project</span>
        <input type="file" hidden={true} onChange={(l) => s(l.target.files)} />
      </label>
      <div className="media-grid mt16">
        {o.map((l) => (
          <div key={l.id} className="media-item">
            {/\.(jpe?g|png|webp)$/i.test(l.file_name) ? (
              <img src={builderMediaSrc(l.id)} alt={l.file_name} />
            ) : (
              <div className="media-file">
                <Icon n={l.kind === 'Videos' ? 'video' : 'file'} s={28} />
              </div>
            )}
            <div className="media-meta">
              <span className="xs ellipsis">{l.file_name}</span>
              <Badge tone="emerald">{l.status}</Badge>
            </div>
            <button
              className="media-del"
              aria-label="Remove file"
              onClick={() => {
                removeBuilderMedia(l.id)
                  .then(() => load())
                  .catch((error) => {
                    toast((error && error.message) || 'Could not remove that file', 'err');
                  });
              }}
            >
              <Icon n="trash" s={14} />
            </button>
          </div>
        ))}
        {!o.length && <EmptyState icon="image" title={`No ${n.toLowerCase()} yet`} />}
      </div>
    </Card>
  );
}
export function BuilderMediaPage({ go: e }) {
  let [projects, setProjects] = useState([]),
    [n, r] = useState(''),
    [phase, setPhase] = useState('loading');
  useEffect(() => {
    let live = true;
    getBuilderProjects()
      .then((data) => {
        if (!live) return;
        let rows = data.projects || [];
        setProjects(rows);
        r((current) => current || (rows[0] && rows[0].id) || '');
        setPhase('ready');
      })
      .catch(() => {
        if (!live) return;
        setProjects([]);
        setPhase('missing');
      });
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Media library"
        crumbs={[
          {
            label: 'Builder portal',
            to: 'b-dash',
          },
          {
            label: 'Media',
          },
        ]}
        actions={
          <select className="input w-auto" value={n} onChange={(s) => r(s.target.value)}>
            {projects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        }
      />
      {phase === 'loading' ? (
        <EmptyState title="Loading projects" />
      ) : phase !== 'ready' || !n ? (
        <EmptyState title="No stored projects yet" />
      ) : (
        <MediaGrid key={n} projectId={n} />
      )}
    </div>
  );
}
const priceForm = (row) => {
  if (row && row.fromStore) {
    let saved = row.pricing;
    return {
      price: row.price,
      parking: saved ? saved.parking : 3e5,
      club: saved ? saved.club : 15e4,
      reg: saved ? saved.reg : 7,
      maint: saved ? saved.maint : 3.5,
      other: saved ? saved.other : 5e4,
      floorRise: saved ? saved.floor_rise : 50,
      units: saved && saved.units ? saved.units.map((unit) => ({ u: unit.u, adj: unit.adj })) : [],
    };
  }
  let charges = (row && row.chg) || {};
  return {
    price: row.price,
    parking: charges.parking != null ? charges.parking : 3e5,
    club: charges.club != null ? charges.club : 15e4,
    reg: charges.reg != null ? charges.reg : 7,
    maint: charges.maint != null ? charges.maint : 3.5,
    other: charges.other != null ? charges.other : 5e4,
    floorRise: charges.floorRise != null ? charges.floorRise : 50,
    units: (row && row.units) || [],
  };
};
export function BuilderPricingPage({ go: e, params }) {
  var c, w, C, x, p, N, f;
  let { a, sel, toast } = useApp(),
    { me, props } = useBuilderData(),
    live = !!(me && me.fromApi),
    [stored, setStored] = useState(null),
    [busy, setBusy] = useState(false),
    [unitName, setUnitName] = useState(''),
    [unitAdj, setUnitAdj] = useState(''),
    [baseline, setBaseline] = useState(null),
    [i, s] = useState(
      (params == null ? void 0 : params.id) || ((c = props[0]) == null ? void 0 : c.id),
    ),
    listed = live ? (stored || []).find((row) => row.id === i) : sel.prop(i),
    o = listed,
    [l, m] = useState({});
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    getBuilderProperties()
      .then((data) => {
        if (!current) return;
        let rows = (data.properties || []).map((row) => ({
          id: row.id,
          title: row.title,
          area: row.area,
          price: row.price,
          projectName: row.project_name,
          pricing: row.pricing,
          fromStore: true,
        }));
        setStored(rows);
        s((currentId) => currentId || (rows[0] && rows[0].id) || '');
      })
      .catch(() => {
        if (current) setStored([]);
      });
    return () => {
      current = false;
    };
  }, [live]);
  useEffect(() => {
    if (!o) return;
    let next = priceForm(o);
    m(next);
    setBaseline(next);
  }, [i, live, stored]);
  if (live && stored === null) return <div className="page" />;
  if (!o)
    return (
      <div className="page">
        <EmptyState title="No properties to price" />
      </div>
    );
  let h = Math.round((+l.price || 0) / o.area);
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Pricing management"
        crumbs={[
          {
            label: 'Builder portal',
            to: 'b-dash',
          },
          {
            label: 'Pricing',
          },
        ]}
        actions={
          <select className="input w-auto" value={i} onChange={(v) => s(v.target.value)}>
            {(live ? stored || [] : props).map((v) => (
              <option key={v.id} value={v.id}>
                {v.title}
                {' \xB7 '}
                {v.fromStore ? v.projectName : sel.proj(v.projectId).name}
              </option>
            ))}
          </select>
        }
      />
      <div className="grid-2-1">
        <div className="stack16">
          <Card>
            <h3>Standard selling price</h3>
            <div className="grid3 mt12">
              <Input
                label={'Standard price (\u20B9)'}
                value={l.price || ''}
                onChange={(v) =>
                  m({
                    ...l,
                    price: +v.target.value.replace(/\D/g, ''),
                  })
                }
                hint={formatPrice(+l.price || 0)}
              />
              <Input
                label="Price per sq ft (auto)"
                value={formatINR(h)}
                disabled={true}
                hint={`${o.area.toLocaleString('en-IN')} sq ft built-up`}
              />
              <Input
                label={'Floor-rise (\u20B9/sq ft per floor)'}
                type="number"
                value={(w = l.floorRise) != null ? w : ''}
                onChange={(v) =>
                  m({
                    ...l,
                    floorRise: +v.target.value,
                  })
                }
              />
            </div>
          </Card>
          <Card>
            <h3>Unit-specific prices</h3>
            <DataTable
              cols={[
                {
                  label: 'Unit',
                  render: (v) => (
                    <span className="row gap8">
                      {v.u}
                      {o.fromStore && (
                        <Button
                          v="ghost"
                          size="sm"
                          onClick={() =>
                            m({
                              ...l,
                              units: (l.units || []).filter((unit) => unit.u !== v.u),
                            })
                          }
                        >
                          Remove
                        </Button>
                      )}
                    </span>
                  ),
                },
                {
                  label: 'Adjustment',
                  render: (v) => (
                    <input
                      className="input input-sm"
                      value={v.adj}
                      onChange={(g) =>
                        m({
                          ...l,
                          units: l.units.map((S) =>
                            S.u === v.u
                              ? {
                                  ...S,
                                  adj: +g.target.value.replace(/[^\d-]/g, '') || 0,
                                }
                              : S,
                          ),
                        })
                      }
                    />
                  ),
                },
                {
                  label: 'Unit price',
                  right: true,
                  render: (v) => <b>{formatINR((+l.price || 0) + v.adj)}</b>,
                },
              ]}
              rows={l.units || []}
            />
            {o.fromStore && (
              <div className="row gap8 mt12">
                <input
                  className="input"
                  placeholder="Unit"
                  value={unitName}
                  onChange={(v) => setUnitName(v.target.value)}
                />
                <input
                  className="input"
                  placeholder="Adjustment"
                  value={unitAdj}
                  onChange={(v) => setUnitAdj(v.target.value.replace(/[^\d-]/g, ''))}
                />
                <Button
                  v="outline"
                  onClick={() => {
                    let name = unitName.trim();
                    if (!name || name.length > 16) {
                      toast('Enter a unit name', 'err');
                      return;
                    }
                    if ((l.units || []).some((unit) => unit.u === name)) {
                      toast('Each unit name can be used once', 'err');
                      return;
                    }
                    if ((l.units || []).length >= 30) {
                      toast('That is as many units as this listing can hold', 'err');
                      return;
                    }
                    m({
                      ...l,
                      units: [...(l.units || []), { u: name, adj: +unitAdj || 0 }],
                    });
                    setUnitName('');
                    setUnitAdj('');
                  }}
                >
                  Add unit
                </Button>
              </div>
            )}
          </Card>
          <Card>
            <h3>Additional charges</h3>
            <div className="grid3 mt12">
              <Input
                label={'Car parking (\u20B9)'}
                type="number"
                value={(C = l.parking) != null ? C : ''}
                onChange={(v) =>
                  m({
                    ...l,
                    parking: +v.target.value,
                  })
                }
              />
              <Input
                label={'Club membership (\u20B9)'}
                type="number"
                value={(x = l.club) != null ? x : ''}
                onChange={(v) =>
                  m({
                    ...l,
                    club: +v.target.value,
                  })
                }
              />
              <Input
                label="Registration & stamp duty (%)"
                type="number"
                value={(p = l.reg) != null ? p : ''}
                onChange={(v) =>
                  m({
                    ...l,
                    reg: +v.target.value,
                  })
                }
                hint="Varies by state"
              />
              <Input
                label={'Maintenance (\u20B9/sq ft/month)'}
                type="number"
                value={(N = l.maint) != null ? N : ''}
                onChange={(v) =>
                  m({
                    ...l,
                    maint: +v.target.value,
                  })
                }
              />
              <Input
                label={'Other charges (\u20B9)'}
                type="number"
                value={(f = l.other) != null ? f : ''}
                onChange={(v) =>
                  m({
                    ...l,
                    other: +v.target.value,
                  })
                }
              />
            </div>
          </Card>
        </div>
        <Card className="sticky-actions">
          <h3>Buyer cost preview</h3>
          <p className="xs muted">How buyers will see the breakdown (illustrative).</p>
          <div className="breakdown">
            {[
              ['Base price', +l.price || 0],
              ['Car parking', l.parking || 0],
              ['Club membership', l.club || 0],
              ['Other charges', l.other || 0],
              [
                `Registration & stamp duty (${l.reg}%)`,
                Math.round(((+l.price || 0) * (l.reg || 0)) / 100),
              ],
              ['Maintenance deposit (12 months)', Math.round((l.maint || 0) * o.area * 12)],
            ].map(([v, g]) => (
              <div key={v} className="row between">
                <span className="muted small">{v}</span>
                <span>{formatINR(g)}</span>
              </div>
            ))}
            <div className="row between total">
              <b>Total (excl. GST)</b>
              <b>
                {formatINR(
                  (+l.price || 0) +
                    (l.parking || 0) +
                    (l.club || 0) +
                    (l.other || 0) +
                    Math.round(((+l.price || 0) * (l.reg || 0)) / 100) +
                    Math.round((l.maint || 0) * o.area * 12),
                )}
              </b>
            </div>
          </div>
          <p className="xs muted">GST is computed per transaction at the applicable rate.</p>
          <Button
            block={true}
            className="mt12"
            disabled={busy}
            onClick={() => {
              if (o.fromStore) {
                if (busy) return;
                setBusy(true);
                saveBuilderPricing(o.id, {
                  price: Math.round(+l.price || 0),
                  parking: Math.round(+l.parking || 0),
                  club: Math.round(+l.club || 0),
                  reg: +l.reg || 0,
                  maint: +l.maint || 0,
                  other: Math.round(+l.other || 0),
                  floor_rise: Math.round(+l.floorRise || 0),
                  units: (l.units || []).map((unit) => ({
                    u: unit.u,
                    adj: Math.round(+unit.adj || 0),
                  })),
                })
                  .then((saved) => {
                    setStored((rows) =>
                      (rows || []).map((row) =>
                        row.id === saved.id
                          ? { ...row, price: saved.price, pricing: saved.pricing }
                          : row,
                      ),
                    );
                    setBaseline(priceForm({ ...o, price: saved.price, pricing: saved.pricing, fromStore: true }));
                    setBusy(false);
                    toast('Pricing saved');
                  })
                  .catch((err) => {
                    if (baseline) m(baseline);
                    setBusy(false);
                    toast((err && err.message) || 'Could not save pricing', 'err');
                  });
                return;
              }
              a.setPrice(o.id, {
                price: +l.price,
                chg: {
                  parking: l.parking,
                  club: l.club,
                  reg: l.reg,
                  maint: l.maint,
                  other: l.other,
                  floorRise: l.floorRise,
                },
                units: l.units,
              });
            }}
          >
            Save pricing
          </Button>
        </Card>
      </div>
    </div>
  );
}
const asManagedGroup = (row) => ({
  id: row.id,
  name: row.name,
  type: row.type || 'Public',
  projectName: row.project_name,
  counts: {
    interested: row.interested,
    verified: row.verified,
    accepted: 0,
    bookingReq: 0,
    confirmed: 0,
  },
  tiers: (row.tiers || []).map((tier) => ({
    ...tier,
    approved: !!tier.approved,
  })),
  expiry: row.expiry,
  regular: row.regular_price,
  status: row.status,
  listingStatus: row.listing_status,
  updates: row.updates || [],
  fromStore: true,
});
const asOffer = (row) => ({
  id: row.id,
  name: row.name,
  status: row.status,
  tiers: row.tiers || [],
  expiry: row.expiry,
  maxBuyers: row.max_buyers,
  counts: { verified: row.verified },
  projectName: row.project_name,
  config: row.config,
  fromStore: true,
});
export function BuilderOffersPage({ go: e }) {
  let { sel } = useApp(),
    { me, groups } = useBuilderData(),
    live = !!(me && me.fromApi),
    r = useIsMobile(),
    [stored, setStored] = useState(null);
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    getBuilderOffers()
      .then((data) => {
        if (current) setStored((data.offers || []).map(asOffer));
      })
      .catch(() => {
        if (current) setStored([]);
      });
    return () => {
      current = false;
    };
  }, [live]);
  let a = live
    ? stored || []
    : groups.filter((i) => i.creatorId === sel.me().id || i.type === 'Public');
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Group offers"
        sub="Configure tiered pricing for collective purchases."
        crumbs={[
          {
            label: 'Builder portal',
            to: 'b-dash',
          },
          {
            label: 'Group offers',
          },
        ]}
        actions={
          <Button icon="plus" onClick={() => e('b-offer-edit')}>
            New group offer
          </Button>
        }
      />
      <Card pad={false}>
        {live && !stored ? null : live && !stored.length ? (
          <EmptyState title="No group offers yet" />
        ) : (
        <DataTable
          cols={[
            {
              label: 'Offer',
              render: (i) => (
                <div>
                  <b className="small">{i.name}</b>
                  <div className="xs muted">
                    {i.fromStore
                      ? `${i.projectName} \xB7 ${i.config}`
                      : `${sel.proj(i.projectId).name} \xB7 ${sel.prop(i.propertyId).config}`}
                  </div>
                </div>
              ),
            },
            {
              label: 'Tiers',
              render: (i) =>
                i.tiers.map((s, o) => (
                  <span key={o} className={cx('tier-chip', s.approved && 'ok')}>
                    {s.n}→{formatPrice(s.price)}
                  </span>
                )),
            },
            {
              label: 'Buyers',
              render: (i) => `${i.counts.verified}/${maxTierTarget(i)}`,
            },
            {
              label: 'Ends',
              render: (i) => formatDate(i.expiry),
            },
            {
              label: 'Status',
              render: (i) => <Badge>{i.status}</Badge>,
            },
            {
              label: 'Admin',
              render: (i) =>
                i.flagged ? (
                  <Badge tone="red">Flagged</Badge>
                ) : (
                  <Badge tone={i.status === 'Draft' ? 'grey' : 'emerald'}>
                    {i.status === 'Draft' ? 'Not submitted' : 'Approved'}
                  </Badge>
                ),
            },
          ]}
          rows={a}
          onRow={(i) =>
            e('b-offer-edit', {
              id: i.id,
            })
          }
        />
        )}
      </Card>
    </div>
  );
}
export function BuilderOfferEditor({ go: e, params }) {
  var S;
  let { s: n, a, sel, toast } = useApp(),
    { props, me } = useBuilderData(),
    live = !!(me && me.fromApi),
    o = useIsMobile(),
    [listed, setListed] = useState(null),
    [offer, setOffer] = useState(null),
    [ready, setReady] = useState(!live),
    [busy, setBusy] = useState(false),
    [saveKey, setSaveKey] = useState(''),
    l = !live && (params == null ? void 0 : params.id) && sel.group(params.id),
    [m, h] = useState(() => {
      var I, R, M;
      return l
        ? {
            name: l.name,
            propertyId: l.propertyId,
            eligible: l.eligible || 'All units of this type',
            minBuyers: ((I = l.tiers[0]) == null ? void 0 : I.n) || 3,
            maxBuyers: l.maxBuyers,
            tiers: l.tiers.map((U) => ({
              ...U,
            })),
            mode: 'amount',
            start: l.created,
            expiry: l.expiry,
            closing: l.closing,
            conditions: l.conditions,
            desc: l.desc,
          }
        : {
            name: '',
            propertyId:
              ((R = props.find((U) => U.listingStatus === 'Published')) == null ? void 0 : R.id) ||
              ((M = props[0]) == null ? void 0 : M.id),
            eligible: 'All units of this type',
            minBuyers: 5,
            maxBuyers: 25,
            tiers: [],
            mode: 'amount',
            start: '2026-11-23',
            expiry: '2027-02-28',
            closing: '2027-02-15',
            conditions:
              'Applies to eligible units only. Booking within 21 days of offer confirmation. Subject to availability.',
            desc: '',
          };
    }),
    c = live
      ? (listed || []).find((row) => row.id === m.propertyId)
      : sel.prop(m.propertyId);
  if (live) l = offer;
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    setSaveKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 24)
        : `offer${Date.now()}`,
    );
    Promise.all([
      getBuilderProperties(),
      params != null && params.id ? getBuilderOffers() : Promise.resolve({ offers: [] }),
    ])
      .then(([listings, saved]) => {
        if (!current) return;
        let rows = (listings.properties || []).map((row) => ({
          id: row.id,
          title: row.title,
          price: row.price,
          inventory: row.inventory,
          projectName: row.project_name,
          listingStatus: row.listing_status,
          fromStore: true,
        }));
        setListed(rows);
        let found =
          params != null && params.id
            ? (saved.offers || []).find((item) => item.id === params.id) || null
            : null;
        setOffer(found);
        if (found) {
          h({
            name: found.name,
            propertyId: found.property_id,
            eligible: found.eligible || 'All units of this type',
            minBuyers: (found.tiers[0] && found.tiers[0].n) || 3,
            maxBuyers: found.max_buyers || 25,
            tiers: (found.tiers || []).map((tier) => ({ ...tier })),
            mode: 'amount',
            start: found.start || '2026-11-23',
            expiry: found.expiry || '2027-02-28',
            closing: found.closing || '2027-02-15',
            conditions: found.conditions || '',
            desc: found.description || '',
          });
        } else if (!(params != null && params.id) && rows.length) {
          let first = rows.find((row) => row.listingStatus === 'Published') || rows[0];
          h((prev) => ({ ...prev, propertyId: first.id }));
        }
        setReady(true);
      })
      .catch(() => {
        if (!current) return;
        setListed([]);
        setReady(true);
      });
    return () => {
      current = false;
    };
  }, [live]);
  useEffect(() => {
    if (params != null && params.id) return;
    !l &&
      c &&
      !m.tiers.length &&
      h((I) => ({
        ...I,
        tiers: [
          {
            n: 5,
            price: Math.round(c.price * 0.975),
            benefit: '',
            approved: true,
          },
          {
            n: 10,
            price: Math.round(c.price * 0.95),
            benefit: 'Free car parking',
            approved: true,
          },
          {
            n: 20,
            price: Math.round(c.price * 0.925),
            benefit: 'Modular kitchen',
            approved: false,
          },
        ],
      }));
  }, [m.propertyId]);
  let [w, C] = useState('');
  if (live && !ready) return <div className="page" />;
  if (live && params != null && params.id && !offer)
    return (
      <div className="page">
        <EmptyState
          title="Offer not found"
          action={<Button onClick={() => e('b-offers')}>Back</Button>}
        />
      </div>
    );
  if (!c)
    return (
      <div className="page">
        <EmptyState
          title="Add a property first"
          action={<Button onClick={() => e('b-inventory')}>Go to inventory</Button>}
        />
      </div>
    );
  let x = (I, R, M) =>
      h({
        ...m,
        tiers: m.tiers.map((U, z) =>
          z === I
            ? {
                ...U,
                [R]: M,
              }
            : U,
        ),
      }),
    p = (I) => ((c.price - I.price) / c.price) * 100,
    N = m.tiers.map((I, R) => ({
      ...I,
      units: I.n,
      revenue: I.n * I.price,
      regular: I.n * c.price,
      cost: I.n * (c.price - I.price),
    })),
    f = () => {
      if (m.name.trim().length < 4) return 'Give the offer a name';
      if (!m.tiers.length) return 'Add at least one tier';
      for (let I = 0; I < m.tiers.length; I++) {
        let R = m.tiers[I];
        if (R.price >= c.price) return `Tier ${I + 1} price must be below the regular price`;
        if (I && R.n <= m.tiers[I - 1].n)
          return `Tier ${I + 1} must need more buyers than Tier ${I}`;
        if (I && R.price >= m.tiers[I - 1].price)
          return `Tier ${I + 1} must be cheaper than Tier ${I}`;
      }
      return m.tiers[m.tiers.length - 1].n > m.maxBuyers
        ? 'Highest tier exceeds maximum buyers'
        : m.closing > m.expiry
          ? 'Group closing date must be on or before the offer end date'
          : '';
    },
    v = (I) => {
      let R = f();
      if ((C(R), R)) return;
      if (live) {
        if (busy) return;
        if (I && c.listingStatus !== 'Published') {
          toast('This listing is still pending approval', 'err');
          return;
        }
        setBusy(true);
        let body = {
          name: m.name,
          property_id: m.propertyId,
          eligible: m.eligible,
          max_buyers: +m.maxBuyers,
          tiers: (m.tiers || []).map((tier) => ({
            n: +tier.n,
            price: Math.round(+tier.price),
            benefit: tier.benefit || '',
            approved: !!tier.approved,
          })),
          start: m.start,
          expiry: m.expiry,
          closing: m.closing,
          conditions: m.conditions || '',
          description: m.desc || '',
          publish: !!I,
          idempotency_key: saveKey,
        };
        let request = offer ? updateBuilderOffer(offer.id, body) : createBuilderOffer(body);
        request
          .then(() => e('b-offers'))
          .catch((err) => {
            setBusy(false);
            toast((err && err.message) || 'Could not save the offer', 'err');
          });
        return;
      }
      let M = {
        name: m.name,
        propertyId: m.propertyId,
        projectId: c.projectId,
        tiers: m.tiers,
        maxBuyers: +m.maxBuyers,
        expiry: m.expiry,
        closing: m.closing,
        conditions: m.conditions,
        desc: m.desc,
        eligible: m.eligible,
        publish: I,
      };
      (l
        ? a.saveOffer(
            {
              name: m.name,
              tiers: m.tiers,
              maxBuyers: +m.maxBuyers,
              expiry: m.expiry,
              closing: m.closing,
              conditions: m.conditions,
              eligible: m.eligible,
              ...(I && l.status === 'Draft'
                ? {
                    status: 'Open',
                  }
                : {}),
            },
            l.id,
          )
        : a.saveOffer(M),
        e('b-offers'));
    },
    g = Math.max(...N.map((I) => I.regular), 1);
  return (
    <div className="page">
      <PageHead
        go={e}
        title={l ? 'Edit group offer' : 'New group offer'}
        crumbs={[
          {
            label: 'Group offers',
            to: 'b-offers',
          },
          {
            label: l ? l.name : 'New',
          },
        ]}
        actions={l && <Badge>{l.status}</Badge>}
      />
      <div className="grid-2-1">
        <div className="stack16">
          <Card>
            <h3>Offer details</h3>
            <div className="grid2 mt12">
              <div className="span2">
                <Input
                  label="Group offer name"
                  req={true}
                  value={m.name}
                  onChange={(I) =>
                    h({
                      ...m,
                      name: I.target.value,
                    })
                  }
                  placeholder="Skyline 3 BHK Winter Group Offer"
                />
              </div>
              <Select
                label="Linked project & property"
                value={m.propertyId}
                disabled={!!l}
                onChange={(I) =>
                  h({
                    ...m,
                    propertyId: I.target.value,
                    tiers: [],
                  })
                }
                options={(live ? listed || [] : props).map((I) => ({
                  value: I.id,
                  label: I.fromStore
                    ? `${I.projectName} \u2014 ${I.title}`
                    : `${sel.proj(I.projectId).name} \u2014 ${I.title}`,
                }))}
              />
              <Select
                label="Eligible units"
                value={m.eligible}
                onChange={(I) =>
                  h({
                    ...m,
                    eligible: I.target.value,
                  })
                }
                options={[
                  'All units of this type',
                  'Floors 6\u201328 only',
                  'Tower A only',
                  'Selected unit numbers',
                ]}
              />
              <Input
                label="Minimum buyers (first tier)"
                type="number"
                value={((S = m.tiers[0]) == null ? void 0 : S.n) || ''}
                onChange={(I) => x(0, 'n', +I.target.value)}
              />
              <Input
                label="Maximum buyers"
                type="number"
                value={m.maxBuyers}
                onChange={(I) =>
                  h({
                    ...m,
                    maxBuyers: +I.target.value,
                  })
                }
              />
              <Input
                label="Start date"
                type="date"
                value={m.start}
                onChange={(I) =>
                  h({
                    ...m,
                    start: I.target.value,
                  })
                }
              />
              <Input
                label="End date (offer expiry)"
                type="date"
                value={m.expiry}
                onChange={(I) =>
                  h({
                    ...m,
                    expiry: I.target.value,
                  })
                }
              />
              <Input
                label="Group closing date"
                type="date"
                value={m.closing}
                onChange={(I) =>
                  h({
                    ...m,
                    closing: I.target.value,
                  })
                }
              />
              <Field label="Discount input">
                <Chips
                  options={[
                    {
                      value: 'amount',
                      label: 'Price (\u20B9)',
                      required: true,
                    },
                    {
                      value: 'percent',
                      label: 'Discount %',
                      required: true,
                    },
                  ]}
                  value={m.mode}
                  onChange={(I) =>
                    h({
                      ...m,
                      mode: I || m.mode,
                    })
                  }
                />
              </Field>
              <div className="span2">
                <Textarea
                  label="Offer conditions"
                  value={m.conditions}
                  onChange={(I) =>
                    h({
                      ...m,
                      conditions: I.target.value,
                    })
                  }
                />
              </div>
            </div>
          </Card>
          <Card>
            <div className="row between">
              <h3>Pricing tier editor</h3>
              <Button
                v="outline"
                size="sm"
                icon="plus"
                disabled={m.tiers.length >= 5}
                onClick={() => {
                  let I = m.tiers[m.tiers.length - 1];
                  h({
                    ...m,
                    tiers: [
                      ...m.tiers,
                      {
                        n: I ? I.n + 5 : 5,
                        price: Math.round((I ? I.price : c.price) * 0.98),
                        benefit: '',
                        approved: false,
                      },
                    ],
                  });
                }}
              >
                Add tier
              </Button>
            </div>
            <p className="xs muted">
              {'Regular price '}
              {formatINR(c.price)}. Toggle “Pre-approve” to commit to a tier's terms; unapproved
              tiers show to buyers as “awaiting builder confirmation”.
            </p>
            <div className="tier-editor">
              {m.tiers.map((I, R) => (
                <div key={R} className="tier-row">
                  <span className="tier-badge">T{R + 1}</span>
                  <Input
                    label="Buyers"
                    type="number"
                    value={I.n}
                    onChange={(M) => x(R, 'n', +M.target.value)}
                  />
                  {m.mode === 'amount' ? (
                    <Input
                      label={'Price per unit (\u20B9)'}
                      value={I.price}
                      onChange={(M) => x(R, 'price', +M.target.value.replace(/\D/g, ''))}
                      hint={`${formatPrice(I.price)} \xB7 ${p(I).toFixed(1)}% off`}
                    />
                  ) : (
                    <Input
                      label="Discount %"
                      type="number"
                      step="0.5"
                      value={p(I).toFixed(1)}
                      onChange={(M) =>
                        x(R, 'price', Math.round(c.price * (1 - +M.target.value / 100)))
                      }
                      hint={formatPrice(I.price)}
                    />
                  )}
                  <Input
                    label="Additional benefit"
                    value={I.benefit}
                    onChange={(M) => x(R, 'benefit', M.target.value)}
                    placeholder="e.g. Free parking"
                  />
                  <div className="tier-row-end">
                    <Toggle
                      on={I.approved}
                      onChange={(M) => x(R, 'approved', M)}
                      label="Pre-approve"
                    />
                    <IconButton
                      n="trash"
                      label="Remove tier"
                      onClick={() =>
                        h({
                          ...m,
                          tiers: m.tiers.filter((M, U) => U !== R),
                        })
                      }
                    />
                  </div>
                  <input
                    type="range"
                    className="range span-all"
                    min={Math.round(c.price * 0.8)}
                    max={c.price}
                    step={1e4}
                    value={I.price}
                    onChange={(M) => x(R, 'price', +M.target.value)}
                    aria-label={`Tier ${R + 1} price`}
                  />
                </div>
              ))}
            </div>
            {w && (
              <div className="form-err mt8">
                <Icon n="alert" s={15} />
                {w}
              </div>
            )}
          </Card>
        </div>
        <div className="stack16">
          <Card className="sticky-actions">
            <h3>Financial impact</h3>
            <p className="xs muted">If exactly the tier's buyer count books at the tier price.</p>
            <div className="impact">
              {N.map((I, R) => (
                <div key={R} className="impact-row">
                  <div className="row between small">
                    <b>
                      {'Tier '}
                      {R + 1}
                      {' \xB7 '}
                      {I.n}
                      {' units'}
                    </b>
                    <span>{formatPrice(I.revenue)}</span>
                  </div>
                  <div className="impact-bar">
                    <div
                      className="ib-rev"
                      style={{
                        width: (I.revenue / g) * 100 + '%',
                      }}
                    />
                    <div
                      className="ib-cost"
                      style={{
                        width: (I.cost / g) * 100 + '%',
                      }}
                    />
                  </div>
                  <div className="row between xs muted">
                    <span>
                      {'Discount cost '}
                      {formatPrice(I.cost)}
                      {' ('}
                      {p(I).toFixed(1)}%)
                    </span>
                    <span>
                      {'vs '}
                      {formatPrice(I.regular)}
                      {' at list'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="legend xs">
              <span>
                <i
                  style={{
                    background: 'var(--navy)',
                  }}
                />
                Revenue at tier price
              </span>
              <span>
                <i
                  style={{
                    background: 'var(--gold)',
                  }}
                />
                Discount given
              </span>
            </div>
            {N.length > 0 && (
              <div className="breakdown mt12">
                <div className="row between small">
                  <span className="muted">Max units committed</span>
                  <b>{N[N.length - 1].n}</b>
                </div>
                <div className="row between small">
                  <span className="muted">Max revenue</span>
                  <b>{formatPrice(N[N.length - 1].revenue)}</b>
                </div>
                <div className="row between small">
                  <span className="muted">Max discount cost</span>
                  <b className="text-gold">{formatPrice(N[N.length - 1].cost)}</b>
                </div>
                <div className="row between small">
                  <span className="muted">Inventory available</span>
                  <b>
                    {c.inventory}
                    {' units'}
                  </b>
                </div>
              </div>
            )}
            {N.length > 0 && N[N.length - 1].n > c.inventory && (
              <Notice tone="warn">
                Highest tier needs more units than currently available inventory.
              </Notice>
            )}
            <div className="stack8 mt16">
              <Button block={true} v="emerald" disabled={busy} onClick={() => v(true)}>
                {l && l.status !== 'Draft' ? 'Save changes' : 'Publish offer'}
              </Button>
              {(!l || l.status === 'Draft') && (
                <Button block={true} v="outline" disabled={busy} onClick={() => v(false)}>
                  Save as draft
                </Button>
              )}
            </div>
            <p className="xs muted mt8">
              {'Approval status: '}
              {l
                ? l.status === 'Draft'
                  ? 'Draft \u2014 not submitted'
                  : l.flagged
                    ? 'Flagged by admin'
                    : 'Approved by admin'
                : 'New offers are reviewed by Ekatra admins.'}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
const asEnquiry = (row) => ({
  id: row.id,
  buyerName: row.buyer_name,
  phone: row.phone || '',
  propertyTitle: row.property_title,
  msg: row.message,
  status: row.status,
  follow: row.follow || '',
  date: row.date,
  verified: !!row.verified,
  fromStore: true,
});
export function BuilderInterestsPage({ go: e }) {
  var c, w, C;
  let { s: t, a, sel, toast } = useApp(),
    { me } = useBuilderData(),
    live = !!(me && me.fromApi),
    [stored, setStored] = useState(null),
    [busy, setBusy] = useState(false),
    saving = useRef(false),
    [i, s] = useState(''),
    [o, l] = useState(null),
    m = useIsMobile();
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    getBuilderEnquiries()
      .then((data) => {
        if (current) setStored((data.enquiries || []).map(asEnquiry));
      })
      .catch(() => {
        if (current) setStored([]);
      });
    return () => {
      current = false;
    };
  }, [live]);
  let mine = (rows) =>
      rows.filter((x) => {
        var p;
        return ((p = sel.prop(x.propertyId)) == null ? void 0 : p.builderId) === me.id;
      }),
    source = live ? stored || [] : mine(t.enquiries),
    h = source.filter((x) => !i || x.status === i),
    run = (next, request, failText) => {
      if (saving.current || !stored) return;
      let previous = stored,
        open = o;
      saving.current = true;
      setBusy(true);
      setStored(next);
      if (open) {
        let updated = next.find((row) => row.id === open.id);
        if (updated) l(updated);
      }
      request()
        .then((data) => {
          let rows = (data.enquiries || []).map(asEnquiry);
          setStored(rows);
          if (open) {
            let updated = rows.find((row) => row.id === open.id);
            if (updated) l(updated);
          }
        })
        .catch((err) => {
          setStored(previous);
          if (open) l(open);
          toast((err && err.message) || failText, 'err');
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
        title="Buyer interests & enquiries"
        sub={`${h.length} records`}
        crumbs={[
          {
            label: 'Builder portal',
            to: 'b-dash',
          },
          {
            label: 'Buyer interests',
          },
        ]}
      />
      <Tabs
        tabs={['', 'New', 'Contacted', 'Follow-up', 'Closed', 'Lost'].map((x) => ({
          value: x,
          label: x || 'All',
          count: source.filter((p) => !x || p.status === x).length,
        }))}
        value={i}
        onChange={s}
      />
      <Card pad={false} className="mt16">
        {live && !stored ? null : live && !source.length ? (
          <EmptyState title="No enquiries yet" />
        ) : live && !h.length ? (
          <EmptyState title="No enquiries in this status." />
        ) : (
        <DataTable
          cols={[
            {
              label: 'Buyer',
              render: (x) => {
                var p, N;
                let name = x.fromStore
                  ? x.buyerName
                  : (N = sel.buyer(x.buyerId)) == null
                    ? void 0
                    : N.name;
                return (
                  <div className="row gap8">
                    <Avatar name={name || 'Buyer'} size={30} />
                    <b className="small">{name}</b>
                  </div>
                );
              },
            },
            {
              label: 'Contact',
              render: (x) => {
                var p;
                if (x.fromStore) {
                  return x.phone ? (
                    <span className="xs">{x.phone}</span>
                  ) : (
                    <span className="xs muted">No phone on this account</span>
                  );
                }
                return x.consent ? (
                  <span className="xs">
                    {(p = sel.buyer(x.buyerId)) == null ? void 0 : p.phone}
                  </span>
                ) : (
                  <span className="xs muted">
                    <Icon n="lock" s={11} />
                    {' Hidden (no consent)'}
                  </span>
                );
              },
            },
            {
              label: 'Property',
              render: (x) => (
                <span className="small">
                  {x.fromStore ? x.propertyTitle : sel.prop(x.propertyId).title}
                </span>
              ),
            },
            {
              label: 'Group',
              render: (x) => {
                var p;
                return !x.fromStore && x.groupId ? (
                  <span className="xs">{(p = sel.group(x.groupId)) == null ? void 0 : p.name}</span>
                ) : (
                  '\u2014'
                );
              },
            },
            {
              label: 'Date',
              render: (x) => formatDate(x.date),
            },
            {
              label: 'Verification',
              render: (x) => <Badge>{x.verified ? 'Verified' : 'Pending verification'}</Badge>,
            },
            {
              label: 'Status',
              render: (x) => (
                <select
                  className="input input-sm"
                  value={x.status}
                  onClick={(p) => p.stopPropagation()}
                  disabled={busy}
                  onChange={(p) => {
                    if (x.fromStore) {
                      let status = p.target.value;
                      run(
                        stored.map((row) => (row.id === x.id ? { ...row, status } : row)),
                        () => updateBuilderEnquiry(x.id, { status }),
                        'Could not update the enquiry',
                      );
                      return;
                    }
                    a.setEnquiry(x.id, { status: p.target.value });
                  }}
                >
                  {['New', 'Contacted', 'Follow-up', 'Closed', 'Lost'].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              ),
            },
            {
              label: 'Follow-up',
              render: (x) => <span className="xs">{x.follow || '\u2014'}</span>,
            },
          ]}
          rows={h}
          onRow={l}
          mobileCard={(x) => {
            var p;
            let name = x.fromStore
              ? x.buyerName
              : (p = sel.buyer(x.buyerId)) == null
                ? void 0
                : p.name;
            return (
              <>
                <div className="row between">
                  <b>{name}</b>
                  <Badge>{x.status}</Badge>
                </div>
                <div className="small muted">
                  {x.fromStore ? x.propertyTitle : sel.prop(x.propertyId).title}
                </div>
                <div className="xs">“{x.msg}”</div>
              </>
            );
          }}
        />
        )}
      </Card>
      <Modal
        open={!!o}
        onClose={() => l(null)}
        title="Enquiry"
        sub={
          o &&
          (o.fromStore ? o.buyerName : (c = sel.buyer(o.buyerId)) == null ? void 0 : c.name)
        }
        footer={<Button onClick={() => l(null)}>Done</Button>}
      >
        {o && (
          <div className="stack12">
            <Notice tone="info">“{o.msg}”</Notice>
            <div className="spec-grid">
              <div>
                <span className="xs muted">Phone</span>
                <b className="small">
                  {o.fromStore
                    ? o.phone || 'No phone on this account'
                    : o.consent
                      ? (w = sel.buyer(o.buyerId)) == null
                        ? void 0
                        : w.phone
                      : 'Hidden \u2014 buyer did not consent'}
                </b>
              </div>
              <div>
                <span className="xs muted">Email</span>
                <b className="small">
                  {o.fromStore
                    ? 'Hidden'
                    : o.consent
                      ? (C = sel.buyer(o.buyerId)) == null
                        ? void 0
                        : C.email
                      : 'Hidden'}
                </b>
              </div>
            </div>
            <Select
              label="Enquiry status"
              value={o.status}
              disabled={busy}
              onChange={(x) => {
                let status = x.target.value;
                if (!o.fromStore) {
                  a.setEnquiry(o.id, { status });
                  return;
                }
                run(
                  stored.map((row) => (row.id === o.id ? { ...row, status } : row)),
                  () => updateBuilderEnquiry(o.id, { status }),
                  'Could not update the enquiry',
                );
              }}
              options={['New', 'Contacted', 'Follow-up', 'Closed', 'Lost']}
            />
            <Input
              label="Follow-up note"
              value={o.fromStore ? o.follow : void 0}
              defaultValue={o.fromStore ? void 0 : o.follow}
              maxLength={240}
              disabled={busy}
              onChange={
                o.fromStore
                  ? (x) => l({ ...o, follow: x.target.value })
                  : void 0
              }
              onBlur={(x) => {
                if (!o.fromStore) {
                  a.setEnquiry(o.id, { follow: x.target.value });
                  return;
                }
                let follow = x.target.value.trim();
                if (follow === ((stored || []).find((row) => row.id === o.id) || {}).follow) return;
                run(
                  stored.map((row) => (row.id === o.id ? { ...row, follow } : row)),
                  () => updateBuilderEnquiry(o.id, { follow }),
                  'Could not update the enquiry',
                );
              }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
export function BuilderGroupsPage({ go: e, params }) {
  var f, v;
  let { s: n, a, sel, toast } = useApp(),
    { groups, me } = useBuilderData(),
    live = !!(me && me.fromApi),
    s = useIsMobile(),
    [stored, setStored] = useState(null),
    [requests, setRequests] = useState([]),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState(''),
    [o, l] = useState(
      (params == null ? void 0 : params.focus) ||
        (live ? void 0 : (f = groups.find(isGroupLive)) == null ? void 0 : f.id),
    ),
    [m, h] = useState(''),
    [c, w] = useState(null),
    [C, x] = useState(null),
    saving = useRef(false);
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    getBuilderOffers()
      .then((data) => {
        if (current) setStored((data.offers || []).map(asManagedGroup));
      })
      .catch(() => {
        if (current) setStored([]);
      });
    getBuilderBookings()
      .then((data) => {
        if (current) setRequests(data.bookings || []);
      })
      .catch(() => {
        if (current) setRequests([]);
      });
    return () => {
      current = false;
    };
  }, [live]);
  useEffect(() => {
    if (!live || !stored || !stored.length) return;
    if (stored.some((g) => g.id === o)) return;
    l(
      params != null && params.focus && stored.some((g) => g.id === params.focus)
        ? params.focus
        : stored[0].id,
    );
  }, [live, stored, o, params]);
  let rows = live ? stored || [] : groups,
    p = live ? rows.find((g) => g.id === o) : sel.group(o),
    N = live ? requests.filter((g) => g.group_id === o) : n.bookings.filter((g) => g.groupId === o),
    run = (nextRows, request, failText, onFail) => {
      if (saving.current || !stored) return;
      let previous = stored;
      saving.current = true;
      setBusy(true);
      setStored(nextRows);
      request()
        .then((data) => {
          setStored((data.offers || []).map(asManagedGroup));
        })
        .catch((err) => {
          setStored(previous);
          if (onFail) onFail();
          toast((err && err.message) || failText, 'err');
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
        title="Group management"
        crumbs={[
          {
            label: 'Builder portal',
            to: 'b-dash',
          },
          {
            label: 'Groups',
          },
        ]}
        actions={
          <Button v="outline" icon="tag" onClick={() => e('b-offers')}>
            Offers
          </Button>
        }
      />
      <Card pad={false}>
        {live && !stored ? null : live && !rows.length ? (
          <EmptyState title="No groups yet" />
        ) : (
        <DataTable
          cols={[
            {
              label: 'Group',
              render: (g) => (
                <div>
                  <b className="small">{g.name}</b>
                  <div className="xs muted">
                    {g.type}
                    {' \xB7 '}
                    {g.fromStore ? g.projectName : sel.proj(g.projectId).name}
                  </div>
                </div>
              ),
            },
            {
              label: 'Progress',
              render: (g) => (
                <div
                  style={{
                    minWidth: 120,
                  }}
                >
                  <ProgressBar
                    value={g.counts.verified}
                    max={maxTierTarget(g)}
                    marks={g.tiers.map((S) => S.n)}
                    h={6}
                  />
                  <span className="xs muted">
                    {g.counts.verified}/{maxTierTarget(g)}
                  </span>
                </div>
              ),
            },
            {
              label: 'Interested',
              render: (g) => g.counts.interested,
            },
            {
              label: 'Qualified',
              render: (g) => g.counts.verified,
            },
            {
              label: 'Target',
              render: (g) => maxTierTarget(g),
            },
            {
              label: 'Tier',
              render: (g) =>
                reachedTierIndex(g) >= 0
                  ? `T${reachedTierIndex(g) + 1}${g.tiers[reachedTierIndex(g)].approved ? ' \u2713' : ''}`
                  : '\u2014',
            },
            {
              label: 'Expiry',
              render: (g) => formatDate(g.expiry),
            },
            {
              label: 'Status',
              render: (g) => <Badge>{g.status}</Badge>,
            },
          ]}
          rows={rows}
          onRow={(g) => {
            l(g.id);
            setNote('');
          }}
          mobileCard={(g) => (
            <>
              <div className="row between gap8">
                <b className="small">{g.name}</b>
                <Badge>{g.status}</Badge>
              </div>
              <ProgressBar value={g.counts.verified} max={maxTierTarget(g)} h={6} />
              <div className="xs muted">
                {g.counts.interested}
                {' interested \xB7 '}
                {g.counts.verified}
                {' qualified \xB7 target '}
                {maxTierTarget(g)}
              </div>
            </>
          )}
        />
        )}
      </Card>
      {p && (
        <Card className="mt16">
          <div className="row between wrap gap8">
            <div>
              <span className="eyebrow">Selected group</span>
              <h3>{p.name}</h3>
            </div>
            <div className="row gap8 wrap">
              {['Minimum target reached', 'Offer pending builder confirmation'].includes(
                p.status,
              ) && (
                <Button v="emerald" icon="shieldok" disabled={busy} onClick={() => w(p)}>
                  {'Confirm Tier '}
                  {reachedTierIndex(p) + 1}
                  {' offer'}
                </Button>
              )}
              <Button
                v="outline"
                icon="edit"
                disabled={busy}
                onClick={() =>
                  e('b-offer-edit', {
                    id: p.id,
                  })
                }
              >
                Update offer
              </Button>
              <Button
                v="ghost"
                disabled={busy}
                onClick={() => {
                  if (p.fromStore && !(isGroupLive(p) && p.listingStatus === 'Published' && p.type === 'Public')) {
                    setNote('Buyers cannot see this yet.');
                    return;
                  }
                  setNote('');
                  e('group', { id: p.id });
                }}
              >
                Buyer view
              </Button>
              {isGroupLive(p) && (
                <Button v="ghost" className="text-red" disabled={busy} onClick={() => x(p)}>
                  Cancel group
                </Button>
              )}
              {p.status === 'Booking in progress' && (
                <Button
                  v="outline"
                  disabled={busy}
                  onClick={() => {
                    if (!p.fromStore) {
                      a.setGroupStatus(p.id, 'Completed');
                      return;
                    }
                    run(
                      stored.map((g) => (g.id === p.id ? { ...g, status: 'Completed' } : g)),
                      () => setBuilderGroupStatus(p.id, 'Completed'),
                      'Could not complete the group',
                    );
                  }}
                >
                  Mark completed
                </Button>
              )}
            </div>
          </div>
          {note && <p className="xs muted mt8">{note}</p>}
          <GroupCounts c={p.counts} />
          <div className={s ? 'stack16' : 'grid2'}>
            <div>
              <b className="small">Tiers</b>
              <TierLadder g={p} preview={true} />
              <div className="stack8 mt8">
                {p.tiers.map((g, S) => (
                  <div key={S} className="row between small">
                    <span>
                      {'Tier '}
                      {S + 1}
                      {' ('}
                      {g.n}
                      {' buyers \xB7 '}
                      {formatPrice(g.price)})
                    </span>
                    <Toggle
                      on={g.approved}
                      onChange={() => {
                        if (busy) return;
                        if (!p.fromStore) {
                          a.approveTier(p.id, S);
                          return;
                        }
                        let next = !g.approved,
                          tiers = p.tiers.map((tier, index) =>
                            index === S ? { ...tier, approved: next } : tier,
                          );
                        run(
                          stored.map((row) => (row.id === p.id ? { ...row, tiers } : row)),
                          () => setBuilderGroupTier(p.id, S, next),
                          'Could not update the tier',
                        );
                      }}
                      label={g.approved ? 'Approved' : 'Not approved'}
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="stack16">
              <div>
                <b className="small">Post an update to members</b>
                <form
                  className="feed-post mt8"
                  onSubmit={(g) => {
                    g.preventDefault();
                    let text = m.trim();
                    if (!text || busy) return;
                    if (!p.fromStore) {
                      a.builderPost(p.id, text);
                      h('');
                      return;
                    }
                    let updates = [...(p.updates || []), { text, at: '' }];
                    h('');
                    run(
                      stored.map((row) => (row.id === p.id ? { ...row, updates } : row)),
                      () => postBuilderGroupUpdate(p.id, text),
                      'Could not post the update',
                      () => h(text),
                    );
                  }}
                >
                  <input
                    className="input"
                    value={m}
                    onChange={(g) => h(g.target.value)}
                    placeholder="e.g. Group site visit on Saturday 10:30 AM"
                    maxLength={240}
                  />
                  <Button type="submit" icon="send" disabled={!m.trim() || busy}>
                    Post
                  </Button>
                </form>
                {p.fromStore &&
                  (p.updates || []).map((update, index) => (
                    <p key={index} className="xs muted mt8">
                      {update.text}
                    </p>
                  ))}
              </div>
              <div>
                <b className="small">Booking requests ({N.length})</b>
                <div className="stack8 mt8">
                  {N.map((g) => {
                    var S;
                    return (
                      <div key={g.id} className="book-row">
                        <div className="flex1">
                          <b className="small">
                            {g.buyer_name ||
                              ((S = sel.buyer(g.buyerId)) == null ? void 0 : S.name)}
                            {' \xB7 '}
                            {g.unit}
                          </b>
                          <div className="xs muted">
                            {formatPrice(g.price)}
                            {' \xB7 '}
                            {g.status}
                          </div>
                        </div>
                        {g.step === 0 && (
                          <Button
                            size="sm"
                            onClick={() => {
                              if (!live) {
                                a.advanceBooking(g.id);
                                return;
                              }
                              if (saving.current) return;
                              saving.current = true;
                              updateBuilderBooking(g.id, 'accept')
                                .then((data) => {
                                  setRequests((rows) =>
                                    rows.map((row) =>
                                      row.id === data.booking.id ? data.booking : row,
                                    ),
                                  );
                                  toast('Booking updated');
                                })
                                .catch((error) => {
                                  toast((error && error.message) || 'Could not update the booking', 'err');
                                })
                                .finally(() => {
                                  saving.current = false;
                                });
                            }}
                          >
                            Accept
                          </Button>
                        )}
                        {g.step === 1 && (
                          <Button
                            size="sm"
                            v="emerald"
                            onClick={() => {
                              if (!live) {
                                a.advanceBooking(g.id);
                                return;
                              }
                              if (saving.current) return;
                              saving.current = true;
                              updateBuilderBooking(g.id, 'confirm')
                                .then((data) => {
                                  setRequests((rows) =>
                                    rows.map((row) =>
                                      row.id === data.booking.id ? data.booking : row,
                                    ),
                                  );
                                  toast('Booking updated');
                                })
                                .catch((error) => {
                                  toast((error && error.message) || 'Could not update the booking', 'err');
                                })
                                .finally(() => {
                                  saving.current = false;
                                });
                            }}
                          >
                            Confirm booking
                          </Button>
                        )}
                        {g.step === 2 && <Badge>Confirmed</Badge>}
                      </div>
                    );
                  })}
                  {!N.length && <span className="xs muted">No booking requests yet.</span>}
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}
      <ConfirmDialog
        open={!!c}
        onClose={() => w(null)}
        title="Confirm group offer?"
        body={
          c &&
          `This confirms Tier ${reachedTierIndex(c) + 1} at ${formatINR(((v = c.tiers[reachedTierIndex(c)]) == null ? void 0 : v.price) || 0)} per unit for verified buyers who accept before ${formatDate(c.expiry)}.${c.fromStore ? '' : ' Members will be notified.'}`
        }
        confirmLabel="Confirm offer"
        tone="emerald"
        onConfirm={() => {
          if (!c || busy) return;
          if (!c.fromStore) {
            a.confirmOffer(c.id);
            return;
          }
          let reached = reachedTierIndex(c),
            tiers = c.tiers.map((tier, index) =>
              index <= reached ? { ...tier, approved: true } : tier,
            );
          run(
            stored.map((g) => (g.id === c.id ? { ...g, status: 'Offer confirmed', tiers } : g)),
            () => setBuilderGroupStatus(c.id, 'Offer confirmed'),
            'Could not confirm the offer',
          );
        }}
      />
      <ConfirmDialog
        open={!!C}
        onClose={() => x(null)}
        title="Cancel this group?"
        body={
          C && C.fromStore
            ? 'No payments are involved. This cannot be undone.'
            : 'All members will be notified. No payments are involved. This cannot be undone.'
        }
        confirmLabel="Cancel group"
        tone="danger"
        onConfirm={() => {
          if (!C || busy) return;
          if (!C.fromStore) {
            a.setGroupStatus(C.id, 'Cancelled');
            return;
          }
          run(
            stored.map((g) => (g.id === C.id ? { ...g, status: 'Cancelled' } : g)),
            () => setBuilderGroupStatus(C.id, 'Cancelled'),
            'Could not cancel the group',
          );
        }}
      />
    </div>
  );
}
const asVisit = (row) => ({
  id: String(row.id),
  date: row.date,
  slot: row.slot,
  status: row.status,
  note: row.note || '',
  buyerName: row.buyer_name,
  propertyTitle: row.property_title,
  projectName: row.project_name,
  fromStore: true,
});
export function BuilderVisitsPage({ go: e }) {
  let { s: t, a, sel, toast } = useApp(),
    { me } = useBuilderData(),
    live = !!(me && me.fromApi),
    i = useIsMobile(),
    [stored, setStored] = useState(null),
    [busy, setBusy] = useState(false),
    saving = useRef(false),
    [s, o] = useState(10),
    [l, m] = useState('2026-11-28');
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    getBuilderVisits()
      .then((data) => {
        if (current) setStored((data.visits || []).map(asVisit));
      })
      .catch(() => {
        if (current) setStored([]);
      });
    return () => {
      current = false;
    };
  }, [live]);
  let h = live
      ? stored || []
      : t.visits.filter((N) => {
          var f;
          return ((f = sel.prop(N.propertyId)) == null ? void 0 : f.builderId) === me.id;
        }),
    run = (next, request, failText) => {
      if (saving.current || !stored) return;
      let previous = stored;
      saving.current = true;
      setBusy(true);
      setStored(next);
      request()
        .then((data) => {
          setStored((data.visits || []).map(asVisit));
        })
        .catch((err) => {
          setStored(previous);
          toast((err && err.message) || failText, 'err');
        })
        .finally(() => {
          saving.current = false;
          setBusy(false);
        });
    },
    c = new Date(2026, s, 1),
    w = new Date(2026, s + 1, 0).getDate(),
    C = (c.getDay() + 6) % 7,
    x = (N) => `2026-${String(s + 1).padStart(2, '0')}-${String(N).padStart(2, '0')}`,
    p = h.filter((N) => N.date === l);
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Site visits"
        sub={`${h.filter((N) => N.status === 'Requested').length} awaiting confirmation`}
        crumbs={[
          {
            label: 'Builder portal',
            to: 'b-dash',
          },
          {
            label: 'Site visits',
          },
        ]}
        actions={
          <Button v="outline" onClick={() => e('b-interests')}>
            Enquiries
          </Button>
        }
      />
      <div className={i ? 'stack16' : 'grid-2-1'}>
        <Card>
          <div className="row between">
            <h3>
              {c.toLocaleString('en', {
                month: 'long',
              })}
              {' 2026'}
            </h3>
            <div className="row gap4">
              <IconButton n="left" label="Previous month" onClick={() => o(Math.max(10, s - 1))} />
              <IconButton n="right" label="Next month" onClick={() => o(Math.min(11, s + 1))} />
            </div>
          </div>
          <div className="cal">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((N) => (
              <span key={N} className="cal-h">
                {i ? N[0] : N}
              </span>
            ))}
            {Array.from({
              length: C,
            }).map((N, f) => (
              <span key={'o' + f} />
            ))}
            {Array.from({
              length: w,
            }).map((N, f) => {
              let v = x(f + 1),
                g = h.filter((S) => S.date === v);
              return (
                <button
                  key={v}
                  className={cx('cal-d', l === v && 'on', v === '2026-11-22' && 'today')}
                  onClick={() => m(v)}
                >
                  <b>{f + 1}</b>
                  {g.length > 0 &&
                    (i ? (
                      <i className="cal-dot" />
                    ) : (
                      <span className="cal-ev">
                        {g.slice(0, 2).map((S) => {
                          var I;
                          return (
                            <em key={S.id} className={'ev-' + S.status.toLowerCase()}>
                              {S.slot.replace(':00', '')}{' '}
                              {S.fromStore
                                ? (S.buyerName || 'Buyer').split(' ')[0]
                                : (I = sel.buyer(S.buyerId)) == null
                                  ? void 0
                                  : I.name.split(' ')[0]}
                            </em>
                          );
                        })}
                        {g.length > 2 && <em>+{g.length - 2}</em>}
                      </span>
                    ))}
                </button>
              );
            })}
          </div>
        </Card>
        <Card>
          <h3>{formatDate(l)}</h3>
          <div className="stack12 mt12">
            {p.map((N) => {
              var f;
              return (
                <div key={N.id} className="visit-card">
                  <div className="row between">
                    <b className="small">
                      {N.slot}
                      {' \xB7 '}
                      {N.fromStore
                        ? N.buyerName
                        : (f = sel.buyer(N.buyerId)) == null
                          ? void 0
                          : f.name}
                    </b>
                    <Badge>{N.status}</Badge>
                  </div>
                  <div className="xs muted">
                    {N.fromStore
                      ? `${N.propertyTitle} \xB7 ${N.projectName}`
                      : `${sel.prop(N.propertyId).title} \xB7 ${sel.proj(sel.prop(N.propertyId).projectId).name}`}
                  </div>
                  {N.status !== 'Cancelled' && (
                    <div className="row gap8 mt8">
                      {N.status !== 'Confirmed' && (
                        <Button
                          size="sm"
                          v="emerald"
                          disabled={busy}
                          onClick={() => {
                            if (!N.fromStore) {
                              a.setVisit(N.id, { status: 'Confirmed' });
                              return;
                            }
                            run(
                              stored.map((row) =>
                                row.id === N.id ? { ...row, status: 'Confirmed' } : row,
                              ),
                              () => updateBuilderVisit(N.id, 'Confirmed'),
                              'Could not confirm the visit',
                            );
                          }}
                        >
                          Confirm
                        </Button>
                      )}
                      <Button
                        size="sm"
                        v="outline"
                        disabled={busy}
                        onClick={() => {
                          if (!N.fromStore) {
                            a.setVisit(N.id, {
                              status: 'Rescheduled',
                              date: '2026-11-30',
                              slot: '11:30 AM',
                              note: 'Moved by builder',
                            });
                            return;
                          }
                          run(
                            stored.map((row) =>
                              row.id === N.id
                                ? {
                                    ...row,
                                    status: 'Rescheduled',
                                    date: '2026-11-30',
                                    slot: '11:30 AM',
                                    note: 'Moved by builder',
                                  }
                                : row,
                            ),
                            () => updateBuilderVisit(N.id, 'Rescheduled'),
                            'Could not move the visit',
                          );
                        }}
                      >
                        Propose 30 Nov
                      </Button>
                      <Button
                        size="sm"
                        v="ghost"
                        disabled={busy}
                        onClick={() => {
                          if (!N.fromStore) {
                            a.setVisit(N.id, { status: 'Cancelled' });
                            return;
                          }
                          run(
                            stored.map((row) =>
                              row.id === N.id ? { ...row, status: 'Cancelled' } : row,
                            ),
                            () => updateBuilderVisit(N.id, 'Cancelled'),
                            'Could not decline the visit',
                          );
                        }}
                      >
                        Decline
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
            {!p.length && <EmptyState icon="cal" title="No visits this day" />}
          </div>
          <SectionHead title="All upcoming" />
          <div className="stack8">
            {h
              .filter((N) => N.status !== 'Cancelled')
              .sort((N, f) => N.date.localeCompare(f.date))
              .map((N) => {
                var f;
                return (
                  <button
                    key={N.id}
                    className="row gap8 small list-btn"
                    onClick={() => {
                      (o(+N.date.slice(5, 7) - 1), m(N.date));
                    }}
                  >
                    <span className="date-box sm">
                      <b>{+N.date.slice(8)}</b>
                    </span>
                    <span className="flex1">
                      {N.fromStore
                        ? N.buyerName
                        : (f = sel.buyer(N.buyerId)) == null
                          ? void 0
                          : f.name}
                      {' \xB7 '}
                      {N.slot}
                    </span>
                    <Badge>{N.status}</Badge>
                  </button>
                );
              })}
          </div>
        </Card>
      </div>
    </div>
  );
}
export function BuilderAnalyticsPage({ go: e }) {
  let { s, sel } = useApp(),
    { projects, props, groups, me } = useBuilderData(),
    o = useIsMobile(),
    [l, m] = useState('90d'),
    h = l === '30d' ? 0.4 : l === '90d' ? 1 : 2.6,
    c = groups.reduce(
      (w, C) => ({
        i: w.i + C.counts.interested,
        v: w.v + C.counts.verified,
        a: w.a + C.counts.accepted,
        b: w.b + C.counts.bookingReq,
        c: w.c + C.counts.confirmed,
      }),
      {
        i: 0,
        v: 0,
        a: 0,
        b: 0,
        c: 0,
      },
    ),
    api = !!me.fromApi,
    [report, setReport] = useState(null);
  useEffect(() => {
    if (!api) return undefined;
    let current = true;
    getBuilderAnalytics(l)
      .then((data) => {
        if (current) setReport(data);
      })
      .catch(() => {
        if (current) setReport(null);
      });
    return () => {
      current = false;
    };
  }, [api, l]);
  let interested = api ? (report ? report.interested : 0) : c.i,
    verified = api ? (report ? report.verified : 0) : c.v;
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Analytics"
        crumbs={[
          {
            label: 'Builder portal',
            to: 'b-dash',
          },
          {
            label: 'Analytics',
          },
        ]}
        actions={
          <div className="seg">
            {['30d', '90d', '12m'].map((w) => (
              <button key={w} className={l === w ? 'on' : ''} onClick={() => m(w)}>
                {w}
              </button>
            ))}
          </div>
        }
      />
      <div className="grid4 stats">
        <StatCard
          label="Property views"
          value={
            api
              ? '\u2014'
              : Math.round(props.reduce((w, C) => w + C.views, 0) * h).toLocaleString('en-IN')
          }
          icon="eye"
          trend={api ? undefined : 12}
        />
        <StatCard
          label="Buyer enquiries"
          value={
            api
              ? '\u2014'
              : Math.round(
                  s.enquiries.filter((w) => {
                    var C;
                    return ((C = sel.prop(w.propertyId)) == null ? void 0 : C.builderId) === me.id;
                  }).length *
                    6 *
                    h,
                )
          }
          icon="chat"
          tone="blue"
          trend={api ? undefined : 8}
        />
        <StatCard
          label="Group conversion"
          value={
            api
              ? interested
                ? Math.round((verified / interested) * 100) + '%'
                : '\u2014'
              : c.i
                ? Math.round((c.c / c.i) * 100) + '%'
                : '\u2014'
          }
          icon="users"
          tone="emerald"
          sub={api ? 'interested \u2192 verified' : 'interested \u2192 confirmed'}
        />
        <StatCard
          label="Active campaigns"
          value={api ? (report ? report.active : 0) : groups.filter(isGroupLive).length}
          icon="tag"
          tone="gold"
        />
      </div>
      <div className={o ? 'stack16' : 'grid2'}>
        <Card>
          <SectionHead title="Property views by project" />
          {api ? (
            <p className="small muted">Property views are not stored yet.</p>
          ) : (
            <BarChart
              data={projects.map((w) => ({
                l: w.name.split(' ').slice(-1)[0],
                v: Math.round(
                  props.filter((C) => C.projectId === w.id).reduce((C, x) => C + x.views, 0) * h,
                ),
              }))}
              fmt={(w) => w.toLocaleString('en-IN') + ' views'}
            />
          )}
        </Card>
        <Card>
          <SectionHead title={api ? 'Site visits' : 'Enquiries & site visits'} />
          {api ? (
            report && report.weeks.length ? (
              <LineChart
                labels={report.weeks.map((w) => w.label)}
                series={[
                  {
                    name: 'Site visits',
                    color: '#8F6E3E',
                    data: report.weeks.map((w) => w.visits),
                  },
                ]}
              />
            ) : (
              <p className="small muted">No site visits in this period.</p>
            )
          ) : (
            <LineChart
              labels={['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8']}
              series={[
                {
                  name: 'Enquiries',
                  color: '#2E3426',
                  data: [12, 15, 14, 19, 22, 21, 27, 31].map((w) => Math.round(w * h)),
                },
                {
                  name: 'Site visits',
                  color: '#8F6E3E',
                  data: [4, 5, 6, 6, 8, 9, 10, 12].map((w) => Math.round(w * h)),
                },
              ]}
            />
          )}
        </Card>
        <Card>
          <SectionHead title="Group conversion funnel" sub="All campaigns, all time" />
          <Funnel
            steps={
              api
                ? [
                    { l: 'Interested', v: interested },
                    { l: 'Verified', v: verified },
                  ]
                : [
                    { l: 'Interested', v: c.i },
                    { l: 'Verified', v: c.v },
                    { l: 'Accepted offer', v: c.a },
                    { l: 'Booking requests', v: c.b },
                    { l: 'Confirmed', v: c.c },
                  ]
            }
          />
        </Card>
        <Card>
          <SectionHead title="Site visit & booking conversion" />
          {api ? (
            <p className="small muted">Booking conversion is not stored yet.</p>
          ) : (
            <Funnel
              steps={[
                { l: 'Enquiries', v: Math.round(160 * h) },
                { l: 'Site visits', v: Math.round(54 * h) },
                { l: 'Booking requests', v: Math.round(19 * h) },
                { l: 'Bookings confirmed', v: Math.round(11 * h) },
              ]}
            />
          )}
        </Card>
        <Card>
          <SectionHead title="Buyer acquisition by source" />
          {api ? (
            <p className="small muted">Buyer sources are not stored yet.</p>
          ) : (
          <BarChart
            data={[
              {
                l: 'Group invites',
                v: 42,
              },
              {
                l: 'Search',
                v: 31,
              },
              {
                l: 'Home page',
                v: 14,
              },
              {
                l: 'WhatsApp',
                v: 22,
              },
              {
                l: 'Direct',
                v: 9,
              },
            ].map((w) => ({
              ...w,
              v: Math.round(w.v * h),
            }))}
            color="var(--emerald)"
            fmt={(w) => w + ' buyers'}
          />
          )}
        </Card>
        <Card>
          <SectionHead title="Campaign performance" />
          <DataTable
            cols={[
              {
                label: 'Campaign',
                render: (w) => <span className="small">{w.name}</span>,
              },
              {
                label: 'Interested',
                render: (w) => w.counts.interested,
              },
              {
                label: api ? 'Verified' : 'Confirmed',
                render: (w) => (api ? w.counts.verified : w.counts.confirmed),
              },
              {
                label: 'Conv.',
                right: true,
                render: (w) => {
                  let done = api ? w.counts.verified : w.counts.confirmed;
                  return w.counts.interested ? Math.round((done / w.counts.interested) * 100) + '%' : '\u2014';
                },
              },
            ]}
            rows={
              api
                ? (report ? report.campaigns : []).map((w) => ({
                    name: w.name,
                    counts: { interested: w.interested, verified: w.verified },
                  }))
                : groups.filter((w) => w.status !== 'Draft')
            }
          />
        </Card>
      </div>
      {!api && <p className="xs muted">Sign in as a builder to load stored analytics.</p>}
    </div>
  );
}
export function BuilderProfilePage({ go }) {
  let { a, s } = useApp(),
    { me } = useBuilderData(),
    live = !!(s.session && s.session.fromApi && s.session.role === 'builder'),
    [profile, setProfile] = useState(null);
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    getBuilderProfile()
      .then((data) => {
        if (current) setProfile(data);
      })
      .catch(() => {
        if (current) setProfile({ name: '', contact: '', email: '', verification: '', logo: false });
      });
    return () => {
      current = false;
    };
  }, [live]);
  let name = live ? (profile && profile.name) || '' : me.name,
    contact = live ? (profile && profile.contact) || '' : me.contact,
    email = live ? (profile && profile.email) || '' : me.email,
    verification = live ? (profile && profile.verification) || '' : me.verification;
  if (live && !profile)
    return (
      <div className="page">
        <Card>
          <div className="profile-head">
            <Avatar name="" size={64} />
          </div>
        </Card>
      </div>
    );
  return (
    <div className="page">
      <Card>
        <div className="profile-head">
          {live && profile && profile.logo ? (
            <img src={builderLogoSrc} alt="Company logo" className="logo-prev" />
          ) : (
            <Avatar name={name} size={64} tone={me.logoTone} />
          )}
          <div>
            <h3>{name}</h3>
            <div className="small muted">
              {contact}
              {' \xB7 '}
              {email}
            </div>
            <Badge>{verification === 'Approved' ? 'Verified' : verification}</Badge>
          </div>
        </div>
      </Card>
      <div className="m-menu card mt16">
        {[
          ['shieldok', 'Company profile & verification', 'b-verify'],
          ['layers', 'Property inventory', 'b-inventory'],
          ['tag', 'Group offers', 'b-offers'],
          ['wallet', 'Pricing', 'b-pricing'],
          ['image', 'Media library', 'b-media'],
          ['cal', 'Site visits', 'b-visits'],
          ['chart', 'Analytics', 'b-analytics'],
          ['bell', 'Notifications', 'notifications'],
          ['chat', 'Contact support', 'contact'],
        ].map(([r, a, i]) => (
          <button key={i} onClick={() => go(i)}>
            <Icon n={r} s={18} />
            <span>{a}</span>
            <Icon n="right" s={16} />
          </button>
        ))}
        <button
          className="text-red"
          onClick={() => {
            (a.logout(), go('home'));
          }}
        >
          <Icon n="logout" s={18} />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );
}
