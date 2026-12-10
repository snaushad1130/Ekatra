// Builder portal pages.
import { useEffect, useState } from 'react';
import { AMENITIES, CATEGORIES, CITIES, LOCALITIES, categoryGroup } from '../data/seed';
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
  PropertyArt,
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
const VerificationBanner = ({ me, go }) =>
  me.verification !== 'Approved' ? (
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
    C = h.filter((x) => x.step >= 2).reduce((x, p) => x + p.price, 0);
  return (
    <div className="page">
      <PageHead
        go={e}
        title={`Good evening, ${r.contact.split(' ')[0]}`}
        sub={r.name}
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
      <VerificationBanner me={r} go={e} />
      <div className="grid4 stats">
        <StatCard
          label="Projects"
          value={projects.length}
          icon="building"
          sub={`${props.length} properties \xB7 ${props.filter((x) => x.listingStatus === 'Published').length} published`}
        />
        <StatCard
          label="Interested buyers"
          value={groups.reduce((x, p) => x + p.counts.interested, 0)}
          icon="users"
          tone="emerald"
          trend={18}
          sub="vs last month"
        />
        <StatCard
          label="Active group campaigns"
          value={c.length}
          icon="tag"
          tone="gold"
          sub={`${w.length} approaching next tier`}
        />
        <StatCard
          label="Booking value (accepted)"
          value={formatPrice(C)}
          icon="wallet"
          tone="blue"
          sub={`${h.length} booking requests`}
        />
      </div>
      <div className={o ? 'grid2 stats' : 'grid4 stats mini-stats'}>
        {[
          [
            'Pending approvals',
            props.filter((x) => x.listingStatus === 'Pending approval').length +
              projects.filter((x) => x.status === 'Pending approval').length,
            'b-projects',
          ],
          ['Total enquiries', l.length, 'b-interests'],
          ['Site visits', m.length, 'b-visits'],
          [
            'Completed milestones',
            groups.filter((x) =>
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
                  color: '#0B1F3A',
                  data: [3, 5, 4, 8, 9, 12, 15, 19],
                },
                {
                  name: 'Verified',
                  color: '#0E9F6E',
                  data: [2, 3, 3, 6, 7, 9, 12, 14],
                },
              ]}
            />
          </Card>
          <Card>
            <SectionHead
              title="Groups approaching targets"
              action={
                <Button v="ghost" size="sm" onClick={() => e('b-groups')}>
                  Manage groups
                </Button>
              }
            />
            {c.map((x) => {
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
            {!c.length && (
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
              data={projects.map((x) => ({
                l: x.name.replace('Aurevia ', '').slice(0, 10),
                v: groups
                  .filter((p) => p.projectId === x.id)
                  .reduce((p, N) => p + N.counts.interested, 0),
              }))}
              h={150}
            />
          </Card>
          <Card>
            <SectionHead title="Activity" />
            {t.notifs.builder.slice(0, 5).map((x) => (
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
export function BuilderVerificationPage({ go: e }) {
  let { a: t } = useApp(),
    { me } = useBuilderData(),
    [r, a] = useState({
      name: me.name,
      contact: me.contact,
      email: me.email,
      phone: me.phone,
      address: me.address || 'Plot 12, Hitech City Road, Hyderabad 500081',
      website: me.website,
      reg: me.reg,
      rera: me.rera,
      gst: me.gst,
    }),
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
    w = ['Rejected', 'Additional information required'].includes(me.verification)
      ? 2
      : c.indexOf(me.verification),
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
      if (i.some((p) => !p.f && p.st !== 'Approved')) {
        h('Upload all required documents before submitting.');
        return;
      }
      if (!r.reg || r.reg === '\u2014') {
        h('Enter your business registration number.');
        return;
      }
      (h(''),
        t.updateBuilder(me.id, {
          ...r,
        }),
        t.submitVerification(
          me.id,
          i.map((p) => ({
            ...p,
            st: 'Submitted',
          })),
        ),
        s(
          i.map((p) => ({
            ...p,
            st: 'Submitted',
          })),
        ));
    };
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
            <h3>{me.name}</h3>
          </div>
          <Badge>{me.verification}</Badge>
        </div>
        <Steps steps={c} current={me.verification === 'Approved' ? 4 : w} />
        {me.verification === 'Additional information required' && (
          <Notice tone="warn">
            The admin team requested an updated RERA certificate. Re-upload and resubmit.
          </Notice>
        )}
        {me.verification === 'Rejected' && (
          <Notice tone="err">Verification was rejected. Contact support for details.</Notice>
        )}
        {me.verification === 'Submitted' && (
          <Notice tone="info">
            Submitted. An administrator will review within 2 business days (sign in as Admin to
            approve in this prototype).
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
            <Button v="outline" onClick={() => t.updateBuilder(me.id, r)}>
              Save profile
            </Button>
          </div>
        </Card>
        <div className="stack16">
          <Card>
            <h3>Company logo</h3>
            <label className="dropzone mt12">
              {o ? (
                <img src={o} alt="Logo preview" className="logo-prev" />
              ) : (
                <>
                  <Avatar name={r.name} size={56} tone={me.logoTone} />
                  <span className="small">Click to upload logo (PNG/SVG)</span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                hidden={true}
                onChange={(p) => {
                  let N = p.target.files[0];
                  if (N) {
                    let f = new FileReader();
                    ((f.onload = () => l(f.result)), f.readAsDataURL(N));
                  }
                }}
              />
            </label>
          </Card>
          <Card>
            <h3>Supporting documents</h3>
            <div className="stack8 mt12">
              {i.map((p, N) => (
                <div key={p.n} className="doc-up">
                  <Icon n="file" s={18} />
                  <div className="flex1">
                    <b className="small">{p.n}</b>
                    <div className="xs muted">{p.f || 'PDF or image, max 10 MB'}</div>
                  </div>
                  <Badge>{p.st === 'Ready to submit' ? 'Pending' : p.st}</Badge>
                  {p.st !== 'Approved' && p.st !== 'Submitted' && (
                    <label className="btn btn-outline btn-sm">
                      Upload
                      <input type="file" hidden={true} onChange={(f) => C(N, f.target.files[0])} />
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
            {!['Approved', 'Submitted', 'Under review'].includes(me.verification) && (
              <Button block={true} className="mt16" onClick={x}>
                Submit for verification
              </Button>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
export function BuilderProjectsPage({ go: e, params }) {
  let { s, a: r } = useApp(),
    { me: a, projects, props, groups } = useBuilderData(),
    l = useIsMobile(),
    [m, h] = useState(!!(params != null && params.create));
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Projects"
        sub={`${projects.length} projects \xB7 ${props.length} listings`}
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
          <Button icon="plus" onClick={() => h(true)}>
            New project
          </Button>
        }
      />
      <VerificationBanner me={a} go={e} />
      <div className={l ? 'stack16' : 'grid3'}>
        {projects.map((c) => (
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
            <PropertyArt kind={c.kind} seed={c.seed} className="proj-img" label={c.name} />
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
                  {props.filter((w) => w.projectId === c.id).length}
                  {' listings \xB7 '}
                  {groups.filter((w) => w.projectId === c.id).length}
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
        {!projects.length && (
          <EmptyState
            icon="building"
            title="No projects yet"
            sub="Create your first project to start listing."
            action={<Button onClick={() => h(true)}>Create project</Button>}
          />
        )}
      </div>
      <NewProjectModal
        open={m}
        onClose={() => h(false)}
        onDone={(c) =>
          e('b-project', {
            id: c,
          })
        }
        me={a}
      />
    </div>
  );
}
function NewProjectModal({ open: e, onClose: t, onDone, me }) {
  let { a } = useApp(),
    i = {
      name: '',
      desc: '',
      category: 'Apartment',
      city: 'Hyderabad',
      locality: 'Kokapet',
      address: '',
      rera: '',
      totalUnits: 50,
      possession: '2028-06',
      construction: 'Under construction',
      amenities: ['Swimming pool', 'Gym'],
      builderId: me.id,
    },
    [s, o] = useState(i),
    [l, m] = useState({}),
    [h, c] = useState({
      img: 0,
      vid: 0,
      bro: 0,
    });
  return (
    useEffect(() => {
      e && (o(i), m({}));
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
              onClick={() => {
                let C = {};
                if (
                  (s.name.trim().length < 3 && (C.name = 'Enter a project name'),
                  s.address.trim() || (C.address = 'Enter the project address'),
                  +s.totalUnits < 1 && (C.totalUnits = 'At least 1 unit'),
                  m(C),
                  Object.keys(C).length)
                )
                  return;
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
            options={CATEGORIES.map((C) => C.id)}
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
                locality: LOCALITIES[C.target.value][0],
              })
            }
            options={CITIES}
          />
          <Select
            label="Location / locality"
            value={s.locality}
            onChange={(C) =>
              o({
                ...s,
                locality: C.target.value,
              })
            }
            options={LOCALITIES[s.city]}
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
                options={AMENITIES}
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
  let { s: n, sel } = useApp(),
    a = sel.proj(params == null ? void 0 : params.id),
    [i, s] = useState('inventory'),
    [o, l] = useState(false);
  if (!a)
    return (
      <EmptyState
        title="Project not found"
        action={<Button onClick={() => e('b-projects')}>Back</Button>}
      />
    );
  let m = n.properties.filter((c) => c.projectId === a.id),
    h = n.groups.filter((c) => c.projectId === a.id);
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
        <StatCard label="Listings" value={m.length} icon="building" tone="navy" />
        <StatCard label="Group campaigns" value={h.length} icon="users" tone="gold" />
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
          <Card pad={false}>
            <DataTable
              cols={[
                {
                  label: 'Property',
                  render: (c) => (
                    <div className="row gap8">
                      <PropertyImage p={c} className="tbl-img" />
                      <div>
                        <b className="small">{c.title}</b>
                        <div className="xs muted">
                          {c.category}
                          {' \xB7 '}
                          {c.config}
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  label: 'Area',
                  render: (c) => c.area.toLocaleString('en-IN') + ' sq ft',
                },
                {
                  label: 'Price',
                  render: (c) => formatPrice(c.price),
                },
                {
                  label: 'Inventory',
                  key: 'inventory',
                },
                {
                  label: 'Views',
                  render: (c) => c.views.toLocaleString('en-IN'),
                },
                {
                  label: 'Status',
                  render: (c) => <Badge>{c.listingStatus}</Badge>,
                },
                {
                  label: '',
                  render: (c) => (
                    <Button
                      v="ghost"
                      size="sm"
                      onClick={(w) => {
                        (w.stopPropagation(),
                          e('b-pricing', {
                            id: c.id,
                          }));
                      }}
                    >
                      Pricing
                    </Button>
                  ),
                },
              ]}
              rows={m}
              empty="No properties in this project yet"
            />
          </Card>
        )}
        {i === 'media' && <MediaGrid pj={a} />}
        {i === 'details' && (
          <Card>
            <div className="spec-grid">
              {[
                ['Address', a.address],
                ['RERA', a.rera || '\u2014'],
                ['Possession', a.possession],
                ['Construction', a.construction],
                ['Category', a.category],
                ['Amenities', a.amenities.join(', ')],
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
      <AddPropertyModal open={o} onClose={() => l(false)} projectId={a.id} />
    </div>
  );
}
export function BuilderInventoryPage({ go: e }) {
  let { sel } = useApp(),
    { props, projects } = useBuilderData(),
    [a, i] = useState(false),
    [s, o] = useState(''),
    [l, m] = useState(''),
    h = props.filter(
      (c) =>
        (!s || c.title.toLowerCase().includes(s.toLowerCase())) && (!l || c.listingStatus === l),
    );
  return (
    <div className="page">
      <PageHead
        go={e}
        title="Property inventory"
        sub={`${props.reduce((c, w) => c + w.inventory, 0)} units across ${props.length} listings`}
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
          <Button icon="plus" onClick={() => i(true)} disabled={!projects.length}>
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
          onRow={(c) =>
            e('b-pricing', {
              id: c.id,
            })
          }
          empty="No listings match"
        />
      </Card>
      <AddPropertyModal open={a} onClose={() => i(false)} />
    </div>
  );
}
function AddPropertyModal({ open: e, onClose: t, projectId }) {
  let { a } = useApp(),
    { projects } = useBuilderData(),
    i = () => {
      var f;
      return {
        projectId: projectId || ((f = projects[0]) == null ? void 0 : f.id),
        category: 'Apartment',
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
    e && (o(i()), m({}));
  }, [e]);
  let h = categoryGroup(s.category),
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
            onClick={() => {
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
          options={CATEGORIES.map((f) => ({
            value: f.id,
            label: `${f.id} (${f.group})`,
          }))}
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
function MediaGrid({ pj }) {
  let { toast } = useApp(),
    [n, r] = useState('Property images'),
    [a, i] = useState([
      {
        id: 1,
        name: 'tower-a-exterior.jpg',
        type: 'Project images',
        st: 'Live',
        kind: (pj == null ? void 0 : pj.kind) || 'apartment',
        seed: 3,
      },
      {
        id: 2,
        name: 'living-room.jpg',
        type: 'Property images',
        st: 'Live',
        view: 'interior',
        seed: 4,
      },
      {
        id: 3,
        name: '3bhk-plan.png',
        type: 'Floor plans',
        st: 'Live',
        view: 'plan',
        seed: 5,
      },
      {
        id: 4,
        name: 'walkthrough.mp4',
        type: 'Videos',
        st: 'Processing',
        seed: 6,
      },
      {
        id: 5,
        name: 'brochure-2026.pdf',
        type: 'Brochures',
        st: 'Live',
      },
      {
        id: 6,
        name: 'occupancy-noc.pdf',
        type: 'Supporting documents',
        st: 'In review',
      },
    ]),
    s = (l) => {
      ([...l].forEach((m, h) => {
        let c = Date.now() + h,
          w = m.type.startsWith('image/'),
          C = {
            id: c,
            name: m.name,
            type: n,
            st: 'Uploading',
            size: (m.size / 1024 / 1024).toFixed(1) + ' MB',
          };
        if (w) {
          let x = new FileReader();
          ((x.onload = () =>
            i((p) =>
              p.map((N) =>
                N.id === c
                  ? {
                      ...N,
                      src: x.result,
                    }
                  : N,
              ),
            )),
            x.readAsDataURL(m));
        }
        (i((x) => [C, ...x]),
          setTimeout(
            () =>
              i((x) =>
                x.map((p) =>
                  p.id === c
                    ? {
                        ...p,
                        st: 'Processing',
                      }
                    : p,
                ),
              ),
            900,
          ),
          setTimeout(
            () =>
              i((x) =>
                x.map((p) =>
                  p.id === c
                    ? {
                        ...p,
                        st: 'Live',
                      }
                    : p,
                ),
              ),
            2200,
          ));
      }),
        toast(`${l.length} file(s) added (stored only in this browser session)`));
    },
    o = a.filter((l) => l.type === n);
  return (
    <Card>
      <Tabs
        tabs={[
          'Property images',
          'Project images',
          'Videos',
          'Floor plans',
          'Brochures',
          'Supporting documents',
        ].map((l) => ({
          value: l,
          label: l,
          count: a.filter((m) => m.type === l).length,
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
        <span className="xs muted">JPG, PNG, MP4, PDF · previews generated locally</span>
        <input type="file" multiple={true} hidden={true} onChange={(l) => s(l.target.files)} />
      </label>
      <div className="media-grid mt16">
        {o.map((l) => (
          <div key={l.id} className="media-item">
            {l.src ? (
              <img src={l.src} alt={l.name} />
            ) : l.view || l.kind ? (
              <PropertyArt kind={l.kind || 'apartment'} view={l.view || 'ext'} seed={l.seed} />
            ) : (
              <div className="media-file">
                <Icon n={l.type === 'Videos' ? 'video' : 'file'} s={28} />
              </div>
            )}
            <div className="media-meta">
              <span className="xs ellipsis">{l.name}</span>
              <Badge tone={l.st === 'Live' ? 'emerald' : l.st === 'Uploading' ? 'blue' : 'amber'}>
                {l.st}
              </Badge>
            </div>
            <button
              className="media-del"
              aria-label="Remove file"
              onClick={() => i((m) => m.filter((h) => h.id !== l.id))}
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
  var i;
  let { projects } = useBuilderData(),
    [n, r] = useState((i = projects[0]) == null ? void 0 : i.id),
    { sel } = useApp();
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
      <MediaGrid key={n} pj={sel.proj(n)} />
    </div>
  );
}
export function BuilderPricingPage({ go: e, params }) {
  var c, w, C, x, p, N, f;
  let { a, sel } = useApp(),
    { props } = useBuilderData(),
    [i, s] = useState(
      (params == null ? void 0 : params.id) || ((c = props[0]) == null ? void 0 : c.id),
    ),
    o = sel.prop(i),
    [l, m] = useState({});
  if (
    (useEffect(() => {
      var v, g, S, I, R, M, U, z, q, re, Re, D;
      o &&
        m({
          price: o.price,
          parking: (g = (v = o.chg) == null ? void 0 : v.parking) != null ? g : 3e5,
          club: (I = (S = o.chg) == null ? void 0 : S.club) != null ? I : 15e4,
          reg: (M = (R = o.chg) == null ? void 0 : R.reg) != null ? M : 7,
          maint: (z = (U = o.chg) == null ? void 0 : U.maint) != null ? z : 3.5,
          other: (re = (q = o.chg) == null ? void 0 : q.other) != null ? re : 5e4,
          floorRise: (D = (Re = o.chg) == null ? void 0 : Re.floorRise) != null ? D : 50,
          units: o.units || [
            {
              u: 'A-0604',
              adj: -15e4,
            },
            {
              u: 'A-1203',
              adj: 0,
            },
            {
              u: 'B-1502',
              adj: 2e5,
            },
            {
              u: 'A-2101',
              adj: 45e4,
            },
          ],
        });
    }, [i]),
    !o)
  )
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
            {props.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title}
                {' \xB7 '}
                {sel.proj(v.projectId).name}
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
                  key: 'u',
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
            onClick={() =>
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
              })
            }
          >
            Save pricing
          </Button>
        </Card>
      </div>
    </div>
  );
}
export function BuilderOffersPage({ go: e }) {
  let { sel } = useApp(),
    { groups } = useBuilderData(),
    r = useIsMobile(),
    a = groups.filter((i) => i.creatorId === sel.me().id || i.type === 'Public');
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
        <DataTable
          cols={[
            {
              label: 'Offer',
              render: (i) => (
                <div>
                  <b className="small">{i.name}</b>
                  <div className="xs muted">
                    {sel.proj(i.projectId).name}
                    {' \xB7 '}
                    {sel.prop(i.propertyId).config}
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
      </Card>
    </div>
  );
}
export function BuilderOfferEditor({ go: e, params }) {
  var S;
  let { s: n, a, sel } = useApp(),
    { props, me } = useBuilderData(),
    o = useIsMobile(),
    l = (params == null ? void 0 : params.id) && sel.group(params.id),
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
    c = sel.prop(m.propertyId);
  useEffect(() => {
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
                options={props.map((I) => ({
                  value: I.id,
                  label: `${sel.proj(I.projectId).name} \u2014 ${I.title}`,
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
              <Button block={true} v="emerald" onClick={() => v(true)}>
                {l && l.status !== 'Draft' ? 'Save changes' : 'Publish offer'}
              </Button>
              {(!l || l.status === 'Draft') && (
                <Button block={true} v="outline" onClick={() => v(false)}>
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
                : 'New offers are reviewed by GROUPBUY admins.'}
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
export function BuilderInterestsPage({ go: e }) {
  var c, w, C;
  let { s: t, a, sel } = useApp(),
    { me } = useBuilderData(),
    [i, s] = useState(''),
    [o, l] = useState(null),
    m = useIsMobile(),
    h = t.enquiries.filter((x) => {
      var p;
      return (
        ((p = sel.prop(x.propertyId)) == null ? void 0 : p.builderId) === me.id &&
        (!i || x.status === i)
      );
    });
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
          count: t.enquiries.filter((p) => {
            var N;
            return (
              ((N = sel.prop(p.propertyId)) == null ? void 0 : N.builderId) === me.id &&
              (!x || p.status === x)
            );
          }).length,
        }))}
        value={i}
        onChange={s}
      />
      <Card pad={false} className="mt16">
        <DataTable
          cols={[
            {
              label: 'Buyer',
              render: (x) => {
                var p, N;
                return (
                  <div className="row gap8">
                    <Avatar
                      name={((p = sel.buyer(x.buyerId)) == null ? void 0 : p.name) || 'Buyer'}
                      size={30}
                    />
                    <b className="small">{(N = sel.buyer(x.buyerId)) == null ? void 0 : N.name}</b>
                  </div>
                );
              },
            },
            {
              label: 'Contact',
              render: (x) => {
                var p;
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
              render: (x) => <span className="small">{sel.prop(x.propertyId).title}</span>,
            },
            {
              label: 'Group',
              render: (x) => {
                var p;
                return x.groupId ? (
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
                  onChange={(p) =>
                    a.setEnquiry(x.id, {
                      status: p.target.value,
                    })
                  }
                >
                  {['New', 'Contacted', 'Follow-up', 'Closed', 'Lost'].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              ),
            },
            {
              label: 'Follow-up',
              render: (x) => <span className="xs">{x.follow}</span>,
            },
          ]}
          rows={h}
          onRow={l}
          mobileCard={(x) => {
            var p;
            return (
              <>
                <div className="row between">
                  <b>{(p = sel.buyer(x.buyerId)) == null ? void 0 : p.name}</b>
                  <Badge>{x.status}</Badge>
                </div>
                <div className="small muted">{sel.prop(x.propertyId).title}</div>
                <div className="xs">“{x.msg}”</div>
              </>
            );
          }}
        />
      </Card>
      <Modal
        open={!!o}
        onClose={() => l(null)}
        title="Enquiry"
        sub={o && ((c = sel.buyer(o.buyerId)) == null ? void 0 : c.name)}
        footer={<Button onClick={() => l(null)}>Done</Button>}
      >
        {o && (
          <div className="stack12">
            <Notice tone="info">“{o.msg}”</Notice>
            <div className="spec-grid">
              <div>
                <span className="xs muted">Phone</span>
                <b className="small">
                  {o.consent
                    ? (w = sel.buyer(o.buyerId)) == null
                      ? void 0
                      : w.phone
                    : 'Hidden \u2014 buyer did not consent'}
                </b>
              </div>
              <div>
                <span className="xs muted">Email</span>
                <b className="small">
                  {o.consent ? ((C = sel.buyer(o.buyerId)) == null ? void 0 : C.email) : 'Hidden'}
                </b>
              </div>
            </div>
            <Select
              label="Enquiry status"
              value={t.enquiries.find((x) => x.id === o.id).status}
              onChange={(x) =>
                a.setEnquiry(o.id, {
                  status: x.target.value,
                })
              }
              options={['New', 'Contacted', 'Follow-up', 'Closed', 'Lost']}
            />
            <Input
              label="Follow-up note"
              defaultValue={o.follow}
              onBlur={(x) =>
                a.setEnquiry(o.id, {
                  follow: x.target.value,
                })
              }
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
export function BuilderGroupsPage({ go: e, params }) {
  var f, v;
  let { s: n, a, sel } = useApp(),
    { groups } = useBuilderData(),
    s = useIsMobile(),
    [o, l] = useState(
      (params == null ? void 0 : params.focus) ||
        ((f = groups.find(isGroupLive)) == null ? void 0 : f.id),
    ),
    [m, h] = useState(''),
    [c, w] = useState(null),
    [C, x] = useState(null),
    p = sel.group(o),
    N = n.bookings.filter((g) => g.groupId === o);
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
                    {sel.proj(g.projectId).name}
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
          rows={groups}
          onRow={(g) => l(g.id)}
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
                <Button v="emerald" icon="shieldok" onClick={() => w(p)}>
                  {'Confirm Tier '}
                  {reachedTierIndex(p) + 1}
                  {' offer'}
                </Button>
              )}
              <Button
                v="outline"
                icon="edit"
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
                onClick={() =>
                  e('group', {
                    id: p.id,
                  })
                }
              >
                Buyer view
              </Button>
              {isGroupLive(p) && (
                <Button v="ghost" className="text-red" onClick={() => x(p)}>
                  Cancel group
                </Button>
              )}
              {p.status === 'Booking in progress' && (
                <Button v="outline" onClick={() => a.setGroupStatus(p.id, 'Completed')}>
                  Mark completed
                </Button>
              )}
            </div>
          </div>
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
                      onChange={() => a.approveTier(p.id, S)}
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
                    (g.preventDefault(), m.trim() && (a.builderPost(p.id, m), h('')));
                  }}
                >
                  <input
                    className="input"
                    value={m}
                    onChange={(g) => h(g.target.value)}
                    placeholder="e.g. Group site visit on Saturday 10:30 AM"
                  />
                  <Button type="submit" icon="send" disabled={!m.trim()}>
                    Post
                  </Button>
                </form>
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
                            {(S = sel.buyer(g.buyerId)) == null ? void 0 : S.name}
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
                          <Button size="sm" onClick={() => a.advanceBooking(g.id)}>
                            Accept
                          </Button>
                        )}
                        {g.step === 3 && (
                          <Button size="sm" v="emerald" onClick={() => a.advanceBooking(g.id)}>
                            Confirm booking
                          </Button>
                        )}
                        {g.step === 2 && <span className="xs muted">Awaiting buyer token</span>}
                        {g.step === 4 && <Badge>Confirmed</Badge>}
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
          `This confirms Tier ${reachedTierIndex(c) + 1} at ${formatINR(((v = c.tiers[reachedTierIndex(c)]) == null ? void 0 : v.price) || 0)} per unit for verified buyers who accept before ${formatDate(c.expiry)}. Members will be notified.`
        }
        confirmLabel="Confirm offer"
        tone="emerald"
        onConfirm={() => a.confirmOffer(c.id)}
      />
      <ConfirmDialog
        open={!!C}
        onClose={() => x(null)}
        title="Cancel this group?"
        body="All members will be notified. No payments are involved. This cannot be undone."
        confirmLabel="Cancel group"
        tone="danger"
        onConfirm={() => a.setGroupStatus(C.id, 'Cancelled')}
      />
    </div>
  );
}
export function BuilderVisitsPage({ go: e }) {
  let { s: t, a, sel } = useApp(),
    { me } = useBuilderData(),
    i = useIsMobile(),
    [s, o] = useState(10),
    [l, m] = useState('2026-11-28'),
    h = t.visits.filter((N) => {
      var f;
      return ((f = sel.prop(N.propertyId)) == null ? void 0 : f.builderId) === me.id;
    }),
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
                              {(I = sel.buyer(S.buyerId)) == null ? void 0 : I.name.split(' ')[0]}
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
                      {(f = sel.buyer(N.buyerId)) == null ? void 0 : f.name}
                    </b>
                    <Badge>{N.status}</Badge>
                  </div>
                  <div className="xs muted">
                    {sel.prop(N.propertyId).title}
                    {' \xB7 '}
                    {sel.proj(sel.prop(N.propertyId).projectId).name}
                  </div>
                  {N.status !== 'Cancelled' && (
                    <div className="row gap8 mt8">
                      {N.status !== 'Confirmed' && (
                        <Button
                          size="sm"
                          v="emerald"
                          onClick={() => {
                            a.setVisit(N.id, {
                              status: 'Confirmed',
                            });
                          }}
                        >
                          Confirm
                        </Button>
                      )}
                      <Button
                        size="sm"
                        v="outline"
                        onClick={() =>
                          a.setVisit(N.id, {
                            status: 'Rescheduled',
                            date: '2026-11-30',
                            slot: '11:30 AM',
                            note: 'Moved by builder',
                          })
                        }
                      >
                        Propose 30 Nov
                      </Button>
                      <Button
                        size="sm"
                        v="ghost"
                        onClick={() =>
                          a.setVisit(N.id, {
                            status: 'Cancelled',
                          })
                        }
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
                      {(f = sel.buyer(N.buyerId)) == null ? void 0 : f.name}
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
    );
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
          value={Math.round(props.reduce((w, C) => w + C.views, 0) * h).toLocaleString('en-IN')}
          icon="eye"
          trend={12}
        />
        <StatCard
          label="Buyer enquiries"
          value={Math.round(
            s.enquiries.filter((w) => {
              var C;
              return ((C = sel.prop(w.propertyId)) == null ? void 0 : C.builderId) === me.id;
            }).length *
              6 *
              h,
          )}
          icon="chat"
          tone="blue"
          trend={8}
        />
        <StatCard
          label="Group conversion"
          value={c.i ? Math.round((c.c / c.i) * 100) + '%' : '\u2014'}
          icon="users"
          tone="emerald"
          sub={'interested \u2192 confirmed'}
        />
        <StatCard
          label="Active campaigns"
          value={groups.filter(isGroupLive).length}
          icon="tag"
          tone="gold"
        />
      </div>
      <div className={o ? 'stack16' : 'grid2'}>
        <Card>
          <SectionHead title="Property views by project" />
          <BarChart
            data={projects.map((w) => ({
              l: w.name.split(' ').slice(-1)[0],
              v: Math.round(
                props.filter((C) => C.projectId === w.id).reduce((C, x) => C + x.views, 0) * h,
              ),
            }))}
            fmt={(w) => w.toLocaleString('en-IN') + ' views'}
          />
        </Card>
        <Card>
          <SectionHead title="Enquiries & site visits" />
          <LineChart
            labels={['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8']}
            series={[
              {
                name: 'Enquiries',
                color: '#0B1F3A',
                data: [12, 15, 14, 19, 22, 21, 27, 31].map((w) => Math.round(w * h)),
              },
              {
                name: 'Site visits',
                color: '#B8893B',
                data: [4, 5, 6, 6, 8, 9, 10, 12].map((w) => Math.round(w * h)),
              },
            ]}
          />
        </Card>
        <Card>
          <SectionHead title="Group conversion funnel" sub="All campaigns, all time" />
          <Funnel
            steps={[
              {
                l: 'Interested',
                v: c.i,
              },
              {
                l: 'Verified',
                v: c.v,
              },
              {
                l: 'Accepted offer',
                v: c.a,
              },
              {
                l: 'Booking requests',
                v: c.b,
              },
              {
                l: 'Confirmed',
                v: c.c,
              },
            ]}
          />
        </Card>
        <Card>
          <SectionHead title="Site visit & booking conversion" />
          <Funnel
            steps={[
              {
                l: 'Enquiries',
                v: Math.round(160 * h),
              },
              {
                l: 'Site visits',
                v: Math.round(54 * h),
              },
              {
                l: 'Booking requests',
                v: Math.round(19 * h),
              },
              {
                l: 'Bookings confirmed',
                v: Math.round(11 * h),
              },
            ]}
          />
        </Card>
        <Card>
          <SectionHead title="Buyer acquisition by source" />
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
                label: 'Confirmed',
                render: (w) => w.counts.confirmed,
              },
              {
                label: 'Conv.',
                right: true,
                render: (w) =>
                  w.counts.interested
                    ? Math.round((w.counts.confirmed / w.counts.interested) * 100) + '%'
                    : '\u2014',
              },
            ]}
            rows={groups.filter((w) => w.status !== 'Draft')}
          />
        </Card>
      </div>
      <p className="xs muted">Sample analytics generated from prototype data.</p>
    </div>
  );
}
export function BuilderProfilePage({ go }) {
  let { a } = useApp(),
    { me } = useBuilderData();
  return (
    <div className="page">
      <Card>
        <div className="profile-head">
          <Avatar name={me.name} size={64} tone={me.logoTone} />
          <div>
            <h3>{me.name}</h3>
            <div className="small muted">
              {me.contact}
              {' \xB7 '}
              {me.email}
            </div>
            <Badge>{me.verification === 'Approved' ? 'Verified' : me.verification}</Badge>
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
