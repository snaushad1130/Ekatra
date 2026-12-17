// @ts-nocheck
// App shell: routing, layouts, navigation and prototype controls.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from './state/AppState';
import ekatraLogo from './assets/ekatra-logo.png';
import { NavContext } from './state/nav';
import {
  Avatar,
  Button,
  EmptyState,
  Icon,
  IconButton,
  LayoutContext,
  Modal,
  Toasts,
  cx,
} from './components/ui';
import {
  AboutPage,
  ContactPage,
  ForBuildersPage,
  ForgotPasswordPage,
  HomePage,
  HowItWorksPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyPage,
} from './pages/public';
import { CreateGroupPage, GroupDetailPage, GroupsPage } from './pages/groups';
import {
  BookingsPage,
  BuyerDashboard,
  ComparePage,
  ExplorePage,
  NotificationsPage,
  ProfilePage,
  PropertyDetailPage,
  SavedPage,
  VisitsPage,
} from './pages/buyer';
import {
  BuilderAnalyticsPage,
  BuilderDashboard,
  BuilderGroupsPage,
  BuilderInterestsPage,
  BuilderInventoryPage,
  BuilderMediaPage,
  BuilderOfferEditor,
  BuilderOffersPage,
  BuilderPricingPage,
  BuilderProfilePage,
  BuilderProjectPage,
  BuilderProjectsPage,
  BuilderVerificationPage,
  BuilderVisitsPage,
} from './pages/builder';
import {
  AdminAudit,
  AdminBookings,
  AdminBuilders,
  AdminBuyers,
  AdminCategories,
  AdminComplaints,
  AdminGroupMonitor,
  AdminGroups,
  AdminListings,
  AdminNotifications,
  AdminOverview,
  AdminPricing,
  AdminProjects,
  AdminReports,
  AdminSettings,
  AdminTransactions,
  AdminVerification,
} from './pages/admin';
const ROUTES = {
  home: [HomePage, null, 'Ekatra'],
  how: [HowItWorksPage, null, 'How it works'],
  about: [AboutPage, null, 'About us'],
  contact: [ContactPage, null, 'Contact us'],
  'list-property': [ForBuildersPage, null, 'For builders'],
  login: [LoginPage, null, 'Sign in'],
  register: [RegisterPage, null, 'Create account'],
  verify: [VerifyPage, null, 'Verify'],
  forgot: [ForgotPasswordPage, null, 'Forgot password'],
  reset: [ResetPasswordPage, null, 'Reset password'],
  explore: [ExplorePage, null, 'Explore'],
  property: [PropertyDetailPage, null, 'Property'],
  compare: [ComparePage, null, 'Compare'],
  groups: [GroupsPage, null, 'Group buying'],
  group: [GroupDetailPage, null, 'Group'],
  dashboard: [BuyerDashboard, 'buyer', 'Home'],
  saved: [SavedPage, 'buyer', 'Saved'],
  visits: [VisitsPage, 'buyer', 'Site visits'],
  bookings: [BookingsPage, 'buyer', 'Bookings'],
  profile: [ProfilePage, 'buyer', 'Profile'],
  'create-group': [CreateGroupPage, 'buyer', 'Create group'],
  notifications: [NotificationsPage, 'any', 'Notifications'],
  'b-dash': [BuilderDashboard, 'builder', 'Dashboard'],
  'b-verify': [BuilderVerificationPage, 'builder', 'Verification'],
  'b-projects': [BuilderProjectsPage, 'builder', 'Projects'],
  'b-project': [BuilderProjectPage, 'builder', 'Project'],
  'b-inventory': [BuilderInventoryPage, 'builder', 'Inventory'],
  'b-media': [BuilderMediaPage, 'builder', 'Media'],
  'b-pricing': [BuilderPricingPage, 'builder', 'Pricing'],
  'b-offers': [BuilderOffersPage, 'builder', 'Group offers'],
  'b-offer-edit': [BuilderOfferEditor, 'builder', 'Group offer'],
  'b-interests': [BuilderInterestsPage, 'builder', 'Enquiries'],
  'b-groups': [BuilderGroupsPage, 'builder', 'Groups'],
  'b-visits': [BuilderVisitsPage, 'builder', 'Site visits'],
  'b-analytics': [BuilderAnalyticsPage, 'builder', 'Analytics'],
  'b-profile': [BuilderProfilePage, 'builder', 'Profile'],
  'a-overview': [AdminOverview, 'admin', 'Overview'],
  'a-buyers': [AdminBuyers, 'admin', 'Buyers'],
  'a-builders': [AdminBuilders, 'admin', 'Builders'],
  'a-verify': [AdminVerification, 'admin', 'Verification'],
  'a-projects': [AdminProjects, 'admin', 'Projects'],
  'a-listings': [AdminListings, 'admin', 'Listing approvals'],
  'a-categories': [AdminCategories, 'admin', 'Categories'],
  'a-campaigns': [AdminGroups, 'admin', 'Campaigns'],
  'a-offers': [AdminPricing, 'admin', 'Pricing offers'],
  'a-monitor': [AdminGroupMonitor, 'admin', 'Group monitoring'],
  'a-bookings': [AdminBookings, 'admin', 'Bookings'],
  'a-transactions': [AdminTransactions, 'admin', 'Transactions'],
  'a-complaints': [AdminComplaints, 'admin', 'Complaints'],
  'a-notifs': [AdminNotifications, 'admin', 'Notifications'],
  'a-reports': [AdminReports, 'admin', 'Reports'],
  'a-audit': [AdminAudit, 'admin', 'Audit logs'],
  'a-settings': [AdminSettings, 'admin', 'Settings'],
};
const AUTH_PAGES = ['login', 'register', 'verify', 'forgot', 'reset'];
const HOME_BY_ROLE = {
  buyer: 'dashboard',
  builder: 'b-dash',
  admin: 'a-overview',
};
const BUILDER_NAV = [
  [
    'Overview',
    [
      ['b-dash', 'grid', 'Dashboard'],
      ['b-analytics', 'chart', 'Analytics'],
    ],
  ],
  [
    'Inventory',
    [
      ['b-projects', 'building', 'Projects'],
      ['b-inventory', 'layers', 'Inventory'],
      ['b-pricing', 'wallet', 'Pricing'],
      ['b-media', 'image', 'Media'],
    ],
  ],
  [
    'Group buying',
    [
      ['b-offers', 'tag', 'Group offers'],
      ['b-groups', 'users', 'Groups'],
    ],
  ],
  [
    'Buyers',
    [
      ['b-interests', 'inbox', 'Buyer interests'],
      ['b-visits', 'cal', 'Site visits'],
    ],
  ],
  [
    'Account',
    [
      ['b-verify', 'shieldok', 'Verification'],
      ['notifications', 'bell', 'Notifications'],
    ],
  ],
];
const ADMIN_NAV = [
  [
    'Overview',
    [
      ['a-overview', 'grid', 'Overview'],
      ['a-reports', 'chart', 'Reports'],
    ],
  ],
  [
    'Users',
    [
      ['a-buyers', 'users', 'Buyers'],
      ['a-builders', 'building', 'Builders'],
      ['a-verify', 'shieldok', 'Builder verification'],
    ],
  ],
  [
    'Catalogue',
    [
      ['a-projects', 'layers', 'Projects'],
      ['a-listings', 'file', 'Listing approvals'],
      ['a-categories', 'grid', 'Categories'],
    ],
  ],
  [
    'Group buying',
    [
      ['a-campaigns', 'tag', 'Campaigns'],
      ['a-offers', 'wallet', 'Pricing offers'],
      ['a-monitor', 'eye', 'Group monitoring'],
    ],
  ],
  [
    'Operations',
    [
      ['a-bookings', 'file', 'Bookings'],
      ['a-transactions', 'wallet', 'Transactions'],
      ['a-complaints', 'flag', 'Complaints'],
      ['a-notifs', 'bell', 'Notifications'],
    ],
  ],
  [
    'System',
    [
      ['a-audit', 'list', 'Audit logs'],
      ['a-settings', 'settings', 'Settings'],
    ],
  ],
];
const BUYER_NAV = [
  ['dashboard', 'grid', 'Dashboard'],
  [
    'groups',
    'users',
    'My groups',
    {
      tab: 'mine',
    },
  ],
  ['saved', 'heart', 'Saved'],
  ['compare', 'columns', 'Compare'],
  ['visits', 'cal', 'Site visits'],
  ['bookings', 'file', 'Bookings & documents'],
  ['notifications', 'bell', 'Notifications'],
  ['profile', 'user', 'Profile'],
];
const BUYER_PAGES = [
  'dashboard',
  'saved',
  'compare',
  'visits',
  'bookings',
  'notifications',
  'profile',
];
export default function App() {
  var Xl, Zl, eu, tu, nu;
  let { s: e, a: t, sel, toast, toasts } = useApp(),
    [i, s] = useState({
      page: 'home',
      params: {},
    }),
    [o, l] = useState([]),
    [m, h] = useState(null),
    [c, w] = useState(window.innerWidth),
    [C, x] = useState(false),
    [p, N] = useState(false),
    [f, v] = useState(false),
    g = useRef(null);
  useEffect(() => {
    let Q = () => w(window.innerWidth);
    return (window.addEventListener('resize', Q), () => window.removeEventListener('resize', Q));
  }, []);
  let S = c < 760,
    I = m ? m === 'mobile' : S,
    R = I && !S,
    M = useCallback(
      (Q, lt = {}) => {
        (l((Yt) => [...Yt.slice(-30), i]),
          s({
            page: Q,
            params: lt,
          }),
          x(false),
          v(false),
          requestAnimationFrame(() => g.current && (g.current.scrollTop = 0)));
      },
      [i],
    ),
    U = () => {
      let Q = [...o],
        lt = Q.pop();
      (l(Q),
        s(
          lt || {
            page: e.session ? HOME_BY_ROLE[e.session.role] : 'home',
            params: {},
          },
        ));
    },
    z = (Xl = e.session) == null ? void 0 : Xl.role,
    q = (Q, lt) => {
      if (z === 'buyer') return Q();
      if (!z)
        return M('login', {
          next: i.page,
          nextParams: i.params,
          reason: lt || 'Please sign in as a buyer to continue.',
        });
      toast('This action is for buyer accounts. Switch role in the prototype controls.', 'info');
    },
    re = (Q) => {
      (Q === 'guest'
        ? (e.session && t.logout(),
          s({
            page: 'home',
            params: {},
          }))
        : (t.loginAs(Q),
          s({
            page: HOME_BY_ROLE[Q],
            params: {},
          })),
        l([]),
        N(false));
    },
    [Re, D, Be] = ROUTES[i.page] || [
      () => <EmptyState title="Page not found" />,
      null,
      'Not found',
    ],
    tt;
  D && D !== 'any' && !z
    ? (tt = <SignInRequired go={M} route={i} />)
    : D === 'any' && !z
      ? (tt = <SignInRequired go={M} route={i} />)
      : D && D !== 'any' && D !== z
        ? (tt = <AccessRestricted need={D} role={z} go={M} switchRole={re} />)
        : (tt = <Re key={i.page + JSON.stringify(i.params)} go={M} params={i.params} />);
  let Wt =
      e.session && e.session.fromApi && z === 'builder'
        ? (e.builderNotes || []).filter((Q) => !Q.read).length
        : z && !(e.session && e.session.fromApi)
          ? e.notifs[z].filter((Q) => !Q.read).length
          : 0,
    Kt = AUTH_PAGES.includes(i.page),
    ws = {
      go: M,
      route: i,
      requireBuyer: q,
      back: U,
    },
    wn =
      z === 'builder'
        ? [
            ['b-dash', 'grid', 'Dashboard'],
            ['b-projects', 'building', 'Projects'],
            ['b-groups', 'users', 'Groups'],
            ['b-interests', 'inbox', 'Enquiries'],
            ['b-profile', 'user', 'Profile'],
          ]
        : z === 'admin'
          ? null
          : [
              [z === 'buyer' ? 'dashboard' : 'home', 'home', 'Home'],
              ['explore', 'search', 'Explore'],
              ['groups', 'users', 'Groups'],
              ['saved', 'heart', 'Saved'],
              [z === 'buyer' ? 'profile' : 'login', 'user', z === 'buyer' ? 'Profile' : 'Sign in'],
            ],
    Ui = wn ? wn.some((Q) => Q[0] === i.page) : i.page === 'a-overview',
    Ue = (
      <div className={cx('app-root m', R && 'framed')}>
        {!Kt && (
          <header className="m-header">
            {z === 'admin' ? (
              <IconButton n="menu" label="Menu" onClick={() => x(true)} />
            ) : Ui ? (
              <div className="logo sm">
                <img src={ekatraLogo} alt="Ekatra" className="logo-img" />
              </div>
            ) : (
              <IconButton n="left" label="Back" onClick={U} />
            )}
            <b className="m-header-title">{i.page === 'home' ? '' : Be}</b>
            <div className="row gap4">
              {z && (
                <IconButton
                  n="bell"
                  label="Notifications"
                  badge={Wt || null}
                  onClick={() => M('notifications')}
                />
              )}
              {!z && i.page !== 'login' && (
                <Button size="sm" v="ghost" onClick={() => M('login')}>
                  Sign in
                </Button>
              )}
              <IconButton n="settings" label="Prototype controls" onClick={() => N(true)} />
            </div>
          </header>
        )}
        {Kt && (
          <header className="m-header clear">
            <IconButton n="left" label="Back" onClick={U} />
            <span />
            <IconButton n="settings" label="Prototype controls" onClick={() => N(true)} />
          </header>
        )}
        <main className={cx('scroll', wn && !Kt && 'with-tabs')} ref={g}>
          <div
            key={i.page + (((Zl = i.params) == null ? void 0 : Zl.id) || '')}
            className="page-anim"
          >
            {tt}
          </div>
        </main>
        {wn && !Kt && (
          <nav className="tabbar">
            {wn.map(([Q, lt, Yt]) => (
              <button
                key={Yt}
                className={cx(i.page === Q && 'on')}
                onClick={() => {
                  (l([]),
                    s({
                      page: Q,
                      params: {},
                    }),
                    g.current && (g.current.scrollTop = 0));
                }}
              >
                <Icon
                  n={lt}
                  s={22}
                  fill={i.page === Q && lt === 'heart' ? 'currentColor' : void 0}
                />
                <span>{Yt}</span>
                {Q === 'saved' && e.favs.length > 0 && <em>{e.favs.length}</em>}
              </button>
            ))}
          </nav>
        )}
        {C && (
          <div
            className="overlay overlay-left"
            onMouseDown={(Q) => Q.target === Q.currentTarget && x(false)}
          >
            <aside className="m-drawer">
              <div className="drawer-head">
                <div className="logo light">
                  <img src={ekatraLogo} alt="Ekatra" className="logo-img" />
                </div>
                <span className="xs muted-light">Admin console</span>
              </div>
              <SideNav groups={ADMIN_NAV} route={i} go={M} />
            </aside>
          </div>
        )}
        <PrototypeControls
          open={p}
          onClose={() => N(false)}
          role={z}
          switchRole={re}
          force={m}
          setForce={h}
          realMobile={S}
          go={M}
        />
        <Toasts items={toasts} />
      </div>
    ),
    Ft = z === 'builder' || z === 'admin',
    hf =
      Ft &&
      (i.page.startsWith('b-') ||
        i.page.startsWith('a-') ||
        i.page === 'notifications' ||
        (['group'].includes(i.page) && Ft)),
    yf = (
      <div className="app-root d">
        <PrototypeBar role={z} switchRole={re} force={m} setForce={h} />
        {hf ? (
          <div className="portal">
            <aside className="sidebar">
              <div className="logo light" onClick={() => M(HOME_BY_ROLE[z])}>
                <img src={ekatraLogo} alt="Ekatra" className="logo-img" />
              </div>
              <span className="side-sub">
                {z === 'builder' ? 'Builder portal' : 'Admin console'}
              </span>
              <SideNav groups={z === 'builder' ? BUILDER_NAV : ADMIN_NAV} route={i} go={M} />
              <div className="side-foot">
                <Avatar name={e.session.name} size={32} />
                <div className="flex1 minw0">
                  <b className="small ellipsis">{e.session.name}</b>
                  <span className="xs muted-light">
                    {z === 'builder'
                      ? (eu = sel.me()) == null
                        ? void 0
                        : eu.name
                      : 'Platform admin'}
                  </span>
                </div>
                <IconButton n="logout" label="Sign out" onClick={() => re('guest')} />
              </div>
            </aside>
            <div className="portal-main">
              <header className="topbar">
                <div className="search-input topsearch">
                  <Icon n="search" s={16} />
                  <input
                    placeholder={
                      z === 'admin'
                        ? 'Search users, listings, groups\u2026'
                        : 'Search projects, buyers, groups\u2026'
                    }
                    onKeyDown={(Q) => {
                      Q.key === 'Enter' && M(z === 'admin' ? 'a-campaigns' : 'b-groups');
                    }}
                  />
                </div>
                <div className="row gap8">
                  <Button v="ghost" size="sm" icon="globe" onClick={() => M('home')}>
                    View marketplace
                  </Button>
                  <IconButton
                    n="bell"
                    label="Notifications"
                    badge={Wt || null}
                    onClick={() => M('notifications')}
                  />
                </div>
              </header>
              <main className="scroll" ref={g}>
                <div
                  key={i.page + (((tu = i.params) == null ? void 0 : tu.id) || '')}
                  className="portal-content page-anim"
                >
                  {tt}
                </div>
              </main>
            </div>
          </div>
        ) : (
          <>
            {!Kt && (
              <header className="site-header">
                <div className="wrapx row between">
                  <div className="row gap32">
                    <div className="logo" onClick={() => M(z === 'buyer' ? 'dashboard' : 'home')}>
                      <img src={ekatraLogo} alt="Ekatra" className="logo-img" />
                    </div>
                    <nav className="site-nav">
                      {[
                        ['explore', 'Explore'],
                        ['groups', 'Group buying'],
                        ['how', 'How it works'],
                        ['list-property', 'For builders'],
                        ['about', 'About'],
                        ['contact', 'Contact'],
                      ].map(([Q, lt]) => (
                        <a key={Q} className={i.page === Q ? 'on' : ''} onClick={() => M(Q)}>
                          {lt}
                        </a>
                      ))}
                    </nav>
                  </div>
                  <div className="row gap8">
                    {z === 'buyer' ? (
                      <>
                        <IconButton
                          n="heart"
                          label="Saved"
                          badge={e.favs.length || null}
                          onClick={() => M('saved')}
                        />
                        <IconButton
                          n="bell"
                          label="Notifications"
                          badge={Wt || null}
                          onClick={() => M('notifications')}
                        />
                        <div className="menu-wrap">
                          <button className="user-btn" onClick={() => v(!f)}>
                            <Avatar name={e.session.name} size={32} />
                            <span className="small">{e.session.name.split(' ')[0]}</span>
                            <Icon n="down" s={14} />
                          </button>
                          {f && (
                            <div className="menu">
                              {BUYER_NAV.map(([Q, lt, Yt, Ns]) => (
                                <button key={Yt} onClick={() => M(Q, Ns)}>
                                  <Icon n={lt} s={16} />
                                  {Yt}
                                </button>
                              ))}
                              <button onClick={() => re('guest')} className="text-red">
                                <Icon n="logout" s={16} />
                                Sign out
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    ) : Ft ? (
                      <Button size="sm" onClick={() => M(HOME_BY_ROLE[z])}>
                        {'Back to '}
                        {z === 'builder' ? 'builder portal' : 'admin console'}
                      </Button>
                    ) : (
                      <>
                        <Button v="ghost" onClick={() => M('login')}>
                          Sign in
                        </Button>
                        <Button onClick={() => M('register')}>Get started</Button>
                      </>
                    )}
                  </div>
                </div>
              </header>
            )}
            <main className="scroll" ref={g}>
              {z === 'buyer' && BUYER_PAGES.includes(i.page) ? (
                <div className="wrapx buyer-shell">
                  <aside className="buyer-side card">
                    <div className="row gap8 bs-user">
                      <Avatar name={e.session.name} size={40} />
                      <div>
                        <b className="small">{e.session.name}</b>
                        <div className="xs muted">Buyer account</div>
                      </div>
                    </div>
                    {BUYER_NAV.map(([Q, lt, Yt, Ns]) => (
                      <button
                        key={Yt}
                        className={cx(i.page === Q && Q !== 'groups' && 'on')}
                        onClick={() => M(Q, Ns)}
                      >
                        <Icon n={lt} s={17} />
                        {Yt}
                        {Q === 'notifications' && Wt > 0 && <em>{Wt}</em>}
                      </button>
                    ))}
                  </aside>
                  <div key={i.page} className="flex1 minw0 page-anim">
                    {tt}
                  </div>
                </div>
              ) : (
                <div
                  key={i.page + (((nu = i.params) == null ? void 0 : nu.id) || '')}
                  className={cx(
                    !['home', 'how', 'about', 'contact', 'list-property'].includes(i.page) &&
                      !Kt &&
                      'wrapx',
                    'page-anim',
                  )}
                >
                  {tt}
                </div>
              )}
            </main>
          </>
        )}
        <Toasts items={toasts} />
      </div>
    );
  return (
    <LayoutContext.Provider
      value={{
        mobile: I,
      }}
    >
      <NavContext.Provider value={ws}>
        {R ? (
          <div className="frame-stage">
            <PrototypeBar role={z} switchRole={re} force={m} setForce={h} />
            <div className="frame-wrap">
              <div className="phone">
                <div className="notch" />
                {Ue}
              </div>
              <div className="frame-note">
                <b>Mobile app preview</b>
                <p className="small muted">
                  Same URL, mobile-first layout: bottom tab bar, bottom sheets, sticky CTAs. Open on
                  a phone for the native-size experience.
                </p>
                <p className="xs muted">
                  {'Role: '}
                  {z || 'guest'}
                  {' \xB7 use the bar above to switch.'}
                </p>
              </div>
            </div>
          </div>
        ) : I ? (
          Ue
        ) : (
          yf
        )}
      </NavContext.Provider>
    </LayoutContext.Provider>
  );
}
function SideNav({ groups, route, go }) {
  return (
    <nav className="sidenav">
      {groups.map(([r, a]) => (
        <div key={r}>
          <span className="side-h">{r}</span>
          {a.map(([i, s, o]) => (
            <button
              key={i}
              className={cx(
                route.page === i ||
                  (route.page === 'b-project' && i === 'b-projects') ||
                  (route.page === 'b-offer-edit' && i === 'b-offers')
                  ? 'on'
                  : '',
              )}
              onClick={() => go(i)}
            >
              <Icon n={s} s={17} />
              {o}
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}
function PrototypeBar({ role, switchRole, force, setForce }) {
  return (
    <div className="protobar">
      <span className="pb-tag">PROTOTYPE</span>
      <span className="pb-l">View as</span>
      <div className="seg dark">
        {[
          ['guest', 'Guest'],
          ['buyer', 'Buyer'],
          ['builder', 'Builder'],
          ['admin', 'Admin'],
        ].map(([a, i]) => (
          <button
            key={a}
            className={(role || 'guest') === a ? 'on' : ''}
            onClick={() => switchRole(a)}
          >
            {i}
          </button>
        ))}
      </div>
      <span className="pb-l">Layout</span>
      <div className="seg dark">
        <button className={force !== 'mobile' ? 'on' : ''} onClick={() => setForce(null)}>
          <Icon n="monitor" s={14} />
          Desktop
        </button>
        <button className={force === 'mobile' ? 'on' : ''} onClick={() => setForce('mobile')}>
          <Icon n="mobile" s={14} />
          Mobile
        </button>
      </div>
      <span className="pb-note">Simulated data · no real auth, payments or messages</span>
    </div>
  );
}
function PrototypeControls({ open: e, onClose: t, role, switchRole, force, setForce, realMobile }) {
  return (
    <Modal
      open={e}
      onClose={t}
      title="Prototype controls"
      sub={'Simulated data \u2014 no real authentication, payments or messages.'}
    >
      <b className="small">View as</b>
      <div className="role-grid mt8">
        {[
          ['guest', 'globe', 'Guest'],
          ['buyer', 'home', 'Buyer'],
          ['builder', 'building', 'Builder'],
          ['admin', 'shield', 'Admin'],
        ].map(([o, l, m]) => (
          <button
            key={o}
            className={cx('role-card sm', (role || 'guest') === o && 'on')}
            onClick={() => switchRole(o)}
          >
            <Icon n={l} s={18} />
            <b>{m}</b>
          </button>
        ))}
      </div>
      {!realMobile && (
        <>
          <b className="small mt16 block">Layout</b>
          <div className="row gap8 mt8">
            <Button
              v={force === 'mobile' ? 'outline' : 'primary'}
              size="sm"
              icon="monitor"
              onClick={() => {
                (setForce(null), t());
              }}
            >
              Desktop
            </Button>
            <Button
              v={force === 'mobile' ? 'primary' : 'outline'}
              size="sm"
              icon="mobile"
              onClick={() => setForce('mobile')}
            >
              Mobile
            </Button>
          </div>
        </>
      )}
      <p className="xs muted mt16">
        Sample roles in this bar stay in the browser. Sign-in uses the account API.
      </p>
    </Modal>
  );
}
function SignInRequired({ go, route }) {
  return (
    <div className="page narrow">
      <EmptyState
        icon="lock"
        title="Please sign in to continue"
        sub="This page is part of your account."
        action={
          <div className="row gap8 center">
            <Button
              onClick={() =>
                go('login', {
                  next: route.page,
                  nextParams: route.params,
                })
              }
            >
              Sign in
            </Button>
            <Button v="outline" onClick={() => go('register')}>
              Create account
            </Button>
          </div>
        }
      />
    </div>
  );
}
function AccessRestricted({ need, role, go, switchRole }) {
  return (
    <div className="page narrow">
      <EmptyState
        icon="ban"
        title="Access restricted"
        sub={`This page is only available to ${need} accounts. You are signed in as a ${role}.`}
        action={
          <div className="row gap8 center">
            <Button onClick={() => go(HOME_BY_ROLE[role])}>
              {'Go to my '}
              {role === 'buyer' ? 'dashboard' : role === 'builder' ? 'portal' : 'console'}
            </Button>
            <Button v="outline" onClick={() => switchRole(need)}>
              {'Switch to '}
              {need}
              {' (prototype)'}
            </Button>
          </div>
        }
      />
    </div>
  );
}
