// @ts-nocheck
// Public marketing pages and authentication screens.
import { useEffect, useRef, useState } from 'react';
import ekatraLogo from '../assets/ekatra-logo.png';
import { heroSlides } from '../data/photos';
import { useApp } from '../state/AppState';
import { sendContact } from '../api/contact';
import { getMyComplaints, raiseComplaint } from '../api/complaints';
import { getHome } from '../api/home';
import { getCatalog } from '../api/catalog';
import { googleClientId } from '../config';
import {
  ApiError,
  loadGoogleScript,
  loginAccount,
  requestPasswordReset,
  resetAccountPassword,
  signInWithGoogle,
  verifyMobileOtp,
} from '../api/identity';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  GoogleIcon,
  Icon,
  Input,
  Modal,
  Notice,
  OtpInput,
  SectionHead,
  Select,
  Spinner,
  Textarea,
  cx,
  formatPrice,
  useIsMobile,
} from '../components/ui';
import { GroupCard, PropertyCard, PropertyImage } from '../components/cards';
export function HomePage({ go: e }) {
  let { s: t, sel, a: actions } = useApp(),
    r = useIsMobile(),
    [home, setHome] = useState(null),
    [homeFailed, setHomeFailed] = useState(false),
    [a, i] = useState({
      city: '',
      category: '',
      budget: '',
    }),
    cities = home ? home.cities : [],
    categories = home ? home.categories : [],
    liveGroups = home ? home.groups : [],
    featured = home ? home.properties : [],
    builders = home ? home.builders : [],
    projects = home ? home.projects : [],
    quotes = home ? home.testimonials : [],
    savings = home ? home.kpis.estimatedSavings : 0,
    liveCount = home ? home.kpis.liveGroups : 0,
    interestedTotal = home ? home.kpis.interestedBuyers : 0,
    offersConfirmed = home ? home.kpis.offersConfirmed : 0,
    verifiedBuilders = home ? home.kpis.verifiedBuilders : 0,
    m = () =>
      e('explore', {
        filters: {
          city: a.city,
          category: a.category,
          maxBudget: a.budget,
        },
      }),
    [slide, setSlide] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const timer = window.setInterval(() => setSlide((n) => (n + 1) % heroSlides.length), 6000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let live = true;
    getHome()
      .then((data) => {
        if (!live) return;
        actions.adoptGuestHome(data.lookups);
        setHome(data);
      })
      .catch(() => {
        if (live) setHomeFailed(true);
      });
    return () => {
      live = false;
    };
  }, []);
  if (!home && !homeFailed)
    return (
      <div className="page-public">
        <div className="wrapx sec">
          <Spinner />
        </div>
      </div>
    );
  return (
    <div className="page-public">
      <section className="hero">
        <div className="hero-slides" aria-hidden="true">
          {heroSlides.map((src, n) => (
            <img key={src} src={src} alt="" className={cx('hero-slide', n === slide && 'on')} />
          ))}
        </div>
        <div className="hero-shade" />
        <div className="hero-inner wrapx">
          <Badge tone="gold" icon="sparkle">
            Collective property buying
          </Badge>
          <h1 className="display">
            Your Dream Property.
            <br />A Better Price. Together.
          </h1>
          <p className="hero-sub">
            Discover premium properties, connect with like-minded buyers and unlock exclusive group
            buying opportunities.
          </p>
          <div className="hero-ctas">
            <Button size="lg" v="emerald" onClick={() => e('explore')} iconR="right">
              Explore Properties
            </Button>
            <Button size="lg" v="glass" onClick={() => e('list-property')}>
              List Your Property
            </Button>
          </div>
          <div className="searchbar">
            <label>
              <span>City</span>
              <select
                value={a.city}
                onChange={(h) =>
                  i({
                    ...a,
                    city: h.target.value,
                  })
                }
              >
                {cities.map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Property type</span>
              <select
                value={a.category}
                onChange={(h) =>
                  i({
                    ...a,
                    category: h.target.value,
                  })
                }
              >
                <option value="">All types</option>
                {categories.map((h) => (
                  <option key={h.id}>{h.id}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Max budget</span>
              <select
                value={a.budget}
                onChange={(h) =>
                  i({
                    ...a,
                    budget: h.target.value,
                  })
                }
              >
                <option value="">Any</option>
                <option value="5000000">₹50 L</option>
                <option value="10000000">₹1 Cr</option>
                <option value="20000000">₹2 Cr</option>
                <option value="50000000">₹5 Cr</option>
              </select>
            </label>
            <Button v="primary" icon="search" onClick={m}>
              {r ? 'Search properties' : 'Search'}
            </Button>
          </div>
        </div>
      </section>
      <section className="wrapx sec">
        <SectionHead title="Browse by category" eyebrow="Property types" />
        <div className="cat-grid">
          {categories.slice(0, r ? 8 : 14).map((h) => (
            <button
              key={h.id}
              className="cat-tile"
              onClick={() =>
                e('explore', {
                  filters: {
                    category: h.id,
                  },
                })
              }
            >
              <span className="cat-ic">
                <Icon n={h.icon} s={20} />
              </span>
              <span>{h.id}</span>
              <em>
                {h.count}
                {' listings'}
              </em>
            </button>
          ))}
        </div>
      </section>
      <section className="sec band">
        <div className="wrapx">
          <SectionHead
            eyebrow="How group buying works"
            title="Four steps to a better price"
            sub="Pricing tiers are set by each builder. Final prices and purchases depend on builder-approved terms."
            action={
              !r && (
                <Button v="outline" onClick={() => e('how')}>
                  Learn more
                </Button>
              )
            }
          />
          <HowSteps />
        </div>
      </section>
      <section className="wrapx sec">
        <SectionHead
          eyebrow="Active campaigns"
          title="Group buying opportunities"
          sub="Join a group to register interest. You commit to nothing until you accept a builder-confirmed offer."
          action={
            <Button v="ghost" iconR="right" onClick={() => e('groups')}>
              View all
            </Button>
          }
        />
        <div className={r ? 'hscroll' : 'grid3'}>
          {liveGroups.map((h) => (
            <GroupCard key={h.id} g={h} go={e} />
          ))}
        </div>
      </section>
      <section className="wrapx">
        <div className="savings-strip">
          <div>
            <span className="eyebrow light">Savings opportunities</span>
            <h3>
              {'Up to '}
              {formatPrice(savings)}
              {' in combined estimated savings across '}
              {liveCount}
              {' live groups'}
            </h3>
            <p>
              Estimated against regular base prices at the highest tier of each group. Not
              guaranteed.
            </p>
          </div>
          <div className="savings-kpis">
            <div>
              <b>{interestedTotal}</b>
              <span>buyers interested</span>
            </div>
            <div>
              <b>{offersConfirmed}</b>
              <span>offers confirmed</span>
            </div>
            <div>
              <b>{verifiedBuilders}</b>
              <span>verified builders</span>
            </div>
          </div>
        </div>
      </section>
      <section className="wrapx sec">
        <SectionHead
          eyebrow="Handpicked"
          title="Featured properties"
          action={
            <Button v="ghost" iconR="right" onClick={() => e('explore')}>
              Explore all
            </Button>
          }
        />
        <div className={r ? 'stack16' : 'grid4'}>
          {featured.map((h) => (
              <PropertyCard key={h.id} p={h} go={e} />
            ))}
        </div>
      </section>
      <section className="wrapx sec">
        <SectionHead eyebrow="Trusted partners" title="Verified builders" />
        <div className="builder-row">
          {builders.map((h) => (
              <div key={h.id} className="builder-chip">
                <Avatar name={h.name} size={42} tone={h.logoTone} />
                <div>
                  <b>{h.name}</b>
                  <span className="xs muted">
                    {'Since '}
                    {h.since}
                    {' \xB7 '}
                    {h.projectsDelivered}
                    {' projects'}
                  </span>
                </div>
                <Icon n="shieldok" s={16} c="var(--emerald)" />
              </div>
            ))}
        </div>
      </section>
      <section className="wrapx sec">
        <SectionHead eyebrow="New on Ekatra" title="Recently added projects" />
        <div className={r ? 'hscroll' : 'grid3'}>
          {projects.map((h) => (
              <Card
                key={h.id}
                pad={false}
                className="proj-card card-click"
                onClick={() => {
                  let c = s.find((w) => w.projectId === h.id);
                  c
                    ? e('property', {
                        id: c.id,
                      })
                    : e('explore');
                }}
              >
                <PropertyImage p={{ ...h, title: h.name }} className="proj-img" />
                <div className="card-pad">
                  <div className="eyebrow">{sel.builder(h.builderId).name}</div>
                  <h3>{h.name}</h3>
                  <p className="muted small">
                    {h.locality}
                    {', '}
                    {h.city}
                    {' \xB7 '}
                    {h.construction}
                    {' \xB7 Possession '}
                    {h.possession}
                  </p>
                </div>
              </Card>
            ))}
        </div>
      </section>
      <section className="sec band">
        <div className="wrapx">
          <SectionHead
            eyebrow="What people say"
            title="Testimonials"
            sub={
              quotes.length ? 'Quotes stored from verified buyers.' : 'No testimonials stored yet.'
            }
          />
          <div className={r ? 'stack16' : 'grid3'}>
            {quotes.map((h) => (
              <Card key={h.name}>
                <Icon n="chat" s={22} c="var(--gold)" />
                <p className="quote">{h.text}</p>
                <div className="row gap8">
                  <Avatar name={h.name} size={32} />
                  <div>
                    <b className="small">{h.name}</b>
                    <div className="xs muted">{h.role}</div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>
      <section className="wrapx sec">
        <TrustSection />
      </section>
      <section className="wrapx sec">
        <Faq />
      </section>
      <Footer go={e} />
    </div>
  );
}
const HowSteps = () => (
  <div className="how-steps">
    {[
      [
        'search',
        'Discover your preferred property',
        'Browse verified listings and see which projects have group offers.',
      ],
      [
        'users',
        'Join an existing group or create one',
        'Register interest in a public group, or start a private or family group.',
      ],
      [
        'share',
        'Invite more interested buyers',
        'Share invites by WhatsApp, email or link. Every verified buyer moves the group forward.',
      ],
      [
        'shieldok',
        'Unlock builder-approved group offers',
        'When a tier is reached, the builder confirms its terms. You decide whether to accept and book.',
      ],
    ].map(([e, t, n], r) => (
      <div key={t} className="how-step">
        <span className="how-n">{r + 1}</span>
        <span className="how-ic">
          <Icon n={e} s={22} />
        </span>
        <h4>{t}</h4>
        <p className="muted small">{n}</p>
      </div>
    ))}
  </div>
);
const TrustSection = () => (
  <div className="trust">
    <div>
      <span className="eyebrow">{'Trust & safety'}</span>
      <h2>Transparent by design</h2>
      <p className="muted">
        Ekatra is a marketplace that connects buyers and builders. We verify builders and moderate
        listings, but we do not guarantee legal title, construction quality, financing or purchase
        completion. Always do your own due diligence.
      </p>
    </div>
    <div className="trust-grid">
      {[
        [
          'shieldok',
          'Verified builders',
          'Company registration, RERA and GST documents are reviewed before listings go live.',
        ],
        [
          'lock',
          'Private by default',
          'Member contact details are never shown publicly in groups.',
        ],
        [
          'file',
          'Builder-approved pricing',
          'Only tiers a builder confirms become offers. Estimates are always labelled.',
        ],
        [
          'wallet',
          'No payment to join',
          "Joining a group is free and non-binding. Bookings follow the builder's process.",
        ],
      ].map(([e, t, n]) => (
        <div key={t} className="trust-item">
          <Icon n={e} s={20} c="var(--emerald)" />
          <b>{t}</b>
          <p className="muted small">{n}</p>
        </div>
      ))}
    </div>
  </div>
);
const FAQ_ITEMS = [
  [
    'Is joining a group a commitment to buy?',
    "No. Joining records an expression of interest. You commit only if you later accept a builder-confirmed offer and complete the builder's booking process.",
  ],
  [
    'Who sets the group prices?',
    'Builders configure tiers (for example 5, 10 and 20 buyers). A tier becomes an approved offer only after the builder confirms its conditions.',
  ],
  [
    'Why are interested and confirmed buyers counted separately?',
    'Interest is not a purchase. We separately track interested, verified, offer-accepted, booking-requested and confirmed buyers so that progress is never overstated.',
  ],
  [
    'What happens if a group does not reach its target?',
    'The group expires on its closing date. No one is charged and members can join other groups.',
  ],
  [
    'Does Ekatra guarantee the property?',
    'No. We verify builders and moderate listings, but we do not guarantee title, quality, financing or completion. Please verify documents and RERA details independently.',
  ],
];
const Faq = () => {
  let [e, t] = useState(0);
  return (
    <div>
      <SectionHead eyebrow="FAQ" title="Frequently asked questions" />
      <div className="faq">
        {FAQ_ITEMS.map(([n, r], a) => (
          <div key={n} className={cx('faq-item', e === a && 'open')}>
            <button onClick={() => t(e === a ? -1 : a)}>
              <span>{n}</span>
              <Icon n="down" s={18} />
            </button>
            {e === a && <p className="muted">{r}</p>}
          </div>
        ))}
      </div>
    </div>
  );
};
function Footer({ go }) {
  let t = useIsMobile();
  return (
    <footer className="footer">
      <div className="wrapx footer-grid">
        <div>
          <div className="logo light">
            <img src={ekatraLogo} alt="Ekatra" className="logo-img" />
          </div>
          <p className="muted-light small">Buy Together. Save Together.</p>
          <p className="muted-light xs">
            Group buying for verified buyers and builders.
          </p>
        </div>
        {!t && (
          <>
            <div>
              <b>Explore</b>
              <a onClick={() => go('explore')}>Properties</a>
              <a onClick={() => go('groups')}>Group buying</a>
              <a onClick={() => go('compare')}>Compare</a>
            </div>
            <div>
              <b>Company</b>
              <a onClick={() => go('about')}>About us</a>
              <a onClick={() => go('how')}>How it works</a>
              <a onClick={() => go('contact')}>Contact</a>
            </div>
            <div>
              <b>For builders</b>
              <a onClick={() => go('list-property')}>List your property</a>
              <a
                onClick={() =>
                  go('register', {
                    role: 'builder',
                  })
                }
              >
                Builder registration
              </a>
            </div>
          </>
        )}
      </div>
      <div className="wrapx footer-bottom xs">
        © 2026 Ekatra · Terms · Privacy · Grievance redressal
      </div>
    </footer>
  );
}
export function HowItWorksPage({ go: e }) {
  return (
    <div className="page-public">
      <section className="wrapx sec">
        <div className="center-head">
          <span className="eyebrow">How it works</span>
          <h1 className="display-sm">Buying property, together</h1>
          <p className="muted">
            Ekatra brings interested buyers together so builders can offer volume pricing
            transparently.
          </p>
        </div>
        <HowSteps />
        <div className="grid2 mt32">
          <Card>
            <h3>What a group tracks</h3>
            <p className="muted small">
              Each group separately counts buyers at every stage, so progress is never overstated.
            </p>
            <ol className="olist">
              <li>
                <b>Interested</b>
                {' \u2014 expressed interest'}
              </li>
              <li>
                <b>Verified</b>
                {' \u2014 phone or email verified'}
              </li>
              <li>
                <b>Accepted offer</b>
                {' \u2014 accepted builder-confirmed terms'}
              </li>
              <li>
                <b>Booking requests</b>
                {' \u2014 submitted a booking request'}
              </li>
              <li>
                <b>Confirmed bookings</b>
                {' \u2014 confirmed by the builder'}
              </li>
            </ol>
          </Card>
          <Card>
            <h3>Group lifecycle</h3>
            <div className="lifecycle">
              {[
                'Draft',
                'Open',
                'Interest received',
                'Minimum target reached',
                'Offer pending builder confirmation',
                'Offer confirmed',
                'Booking in progress',
                'Completed',
              ].map((t, n) => (
                <span key={t}>
                  <Badge>{t}</Badge>
                  {n < 7 && <Icon n="right" s={14} c="var(--muted)" />}
                </span>
              ))}
            </div>
            <p className="muted small mt12">
              {'A group can also end as '}
              <Badge>Expired</Badge>
              {' (target not met by the closing date) or '}
              <Badge>Cancelled</Badge>.
            </p>
          </Card>
        </div>
        <Notice tone="warn" title="Important">
          Final pricing and purchases depend on builder-approved terms. Savings shown before builder
          confirmation are estimates. Ekatra does not guarantee legal title, property quality,
          financing or purchase completion.
        </Notice>
        <div className="row center gap12 mt24">
          <Button onClick={() => e('groups')}>Browse group offers</Button>
          <Button v="outline" onClick={() => e('explore')}>
            Explore properties
          </Button>
        </div>
      </section>
      <Footer go={e} />
    </div>
  );
}
export function AboutPage({ go: e }) {
  return (
    <div className="page-public">
      <section className="wrapx sec">
        <div className="grid2 align-center">
          <div>
            <span className="eyebrow">About us</span>
            <h1 className="display-sm">Collective buying power for home buyers</h1>
            <p className="muted">
              Individually, most buyers have little room to negotiate. Builders, meanwhile, spend
              heavily to find qualified buyers one at a time. Ekatra lets both sides meet in the
              middle: buyers pool interest, builders offer transparent volume pricing.
            </p>
            <div className="grid2 mt24">
              {[
                [
                  'Mission',
                  'Make property pricing fairer and more transparent through collective demand.',
                ],
                [
                  'For buyers',
                  'Better visibility, verified builders and builder-approved group offers.',
                ],
                ['For builders', 'Qualified, verified demand and faster inventory movement.'],
                ['Our stance', 'We facilitate. We never present estimates as guarantees.'],
              ].map(([t, n]) => (
                <div key={t}>
                  <b>{t}</b>
                  <p className="muted small">{n}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="about-img prop-empty">
            <span>Buy Together. Save Together.</span>
          </div>
        </div>
      </section>
      <Footer go={e} />
    </div>
  );
}
export function ContactPage({ go: e }) {
  let { toast, s: app } = useApp(),
    session = app.session,
    signed = !!(session && session.fromApi && (session.role === 'buyer' || session.role === 'builder')),
    ownView = !!(session && session.fromApi && (session.role === 'buyer' || session.role === 'builder')),
    [n, r] = useState({
      name: signed ? session.name : '',
      email: '',
      topic: 'Buying a property',
      against: '',
      subject: '',
      priority: 'Medium',
      msg: '',
    }),
    [a, i] = useState({}),
    [s, o] = useState(false),
    [l, m] = useState(false),
    [mine, setMine] = useState(null),
    [contact, setContact] = useState({ email: '', phone: '', hours: '', address: '' }),
    concern = n.topic === 'Report a concern';
  useEffect(() => {
    let live = true;
    getCatalog()
      .then((data) => {
        if (live) setContact(data.contact || { email: '', phone: '', hours: '', address: '' });
      })
      .catch(() => {
        if (live) setContact({ email: '', phone: '', hours: '', address: '' });
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!ownView) return undefined;
    let current = true;
    getMyComplaints()
      .then((data) => {
        if (current) setMine(data.complaints || []);
      })
      .catch(() => {
        if (current) setMine([]);
      });
    return () => {
      current = false;
    };
  }, [ownView]);
  let h = (c) => {
      c.preventDefault();
      let w = {};
      if (concern) {
        if (!signed && !n.name.trim()) w.name = 'Please enter your name';
        if (!n.against.trim()) w.against = 'Please say who this is against';
        if (!n.subject.trim()) w.subject = 'Please enter a subject';
        if (n.msg.trim().length < 10) w.msg = 'Please add a few more details (10+ characters)';
      } else {
        if (!n.name.trim()) w.name = 'Please enter your name';
        if (!/^\S+@\S+\.\S+$/.test(n.email)) w.email = 'Enter a valid email address';
        if (n.msg.trim().length < 10) w.msg = 'Please add a few more details (10+ characters)';
      }
      i(w);
      if (Object.keys(w).length) return;
      m(true);
      let send = concern
        ? raiseComplaint({
            name: signed ? session.name : n.name,
            against: n.against,
            subject: n.subject,
            priority: n.priority,
            details: n.msg,
          }).then(() => {
            if (!ownView) return;
            return getMyComplaints().then((data) => setMine(data.complaints || []));
          })
        : sendContact(n);
      send
        .then(() => {
          o(true);
          toast(concern ? 'Complaint stored' : 'Message sent');
        })
        .catch((err) => {
          toast((err && err.message) || (concern ? 'Could not store the complaint' : 'Could not send your message'), 'error');
        })
        .finally(() => m(false));
    };
  return (
    <div className="page-public">
      <section className="wrapx sec">
        <div className="grid2">
          <div>
            <span className="eyebrow">Contact us</span>
            <h1 className="display-sm">We're here to help</h1>
            <p className="muted">
              Questions about a group, a listing or becoming a builder partner.
            </p>
            <div className="stack12 mt24">
              {[
                ['mail', contact.email],
                ['phone', contact.phone],
                ['clock', contact.hours],
                ['pin', contact.address],
              ]
                .filter(([, w]) => w)
                .map(([c, w]) => (
                <div key={c} className="row gap12">
                  <span className="stat-ic ic-navy">
                    <Icon n={c} s={17} />
                  </span>
                  {w}
                </div>
              ))}
              {!contact.email && !contact.phone && !contact.hours && !contact.address && (
                <p className="xs muted">Support contact details are not stored yet.</p>
              )}
            </div>
          </div>
          <Card>
            {s ? (
              <div className="success-block">
                <span className="success-ic">
                  <Icon n="check" s={28} w={2.4} />
                </span>
                <h3>
                  {concern ? 'Complaint stored' : 'Thanks, ' + n.name.split(' ')[0]}
                </h3>
                <p className="muted">
                  {concern
                    ? 'Your complaint was stored.'
                    : 'We received your message and will reply by email.'}
                </p>
                <Button
                  v="outline"
                  onClick={() => {
                    (o(false),
                      r({
                        name: signed ? session.name : '',
                        email: '',
                        topic: 'Buying a property',
                        against: '',
                        subject: '',
                        priority: 'Medium',
                        msg: '',
                      }));
                  }}
                >
                  Send another
                </Button>
              </div>
            ) : (
              <form onSubmit={h} className="stack16" noValidate={true}>
                {!(concern && signed) && (
                  <Input
                    label="Full name"
                    req={true}
                    value={n.name}
                    error={a.name}
                    onChange={(c) =>
                      r({
                        ...n,
                        name: c.target.value,
                      })
                    }
                  />
                )}
                {!concern && (
                  <Input
                    label="Email"
                    req={true}
                    type="email"
                    value={n.email}
                    error={a.email}
                    onChange={(c) =>
                      r({
                        ...n,
                        email: c.target.value,
                      })
                    }
                  />
                )}
                <Select
                  label="Topic"
                  value={n.topic}
                  onChange={(c) =>
                    r({
                      ...n,
                      topic: c.target.value,
                    })
                  }
                  options={[
                    'Buying a property',
                    'A group I joined',
                    'Listing as a builder',
                    'Report a concern',
                    'Other',
                  ]}
                />
                {concern && (
                  <>
                    <Input
                      label="Against"
                      req={true}
                      value={n.against}
                      error={a.against}
                      onChange={(c) =>
                        r({
                          ...n,
                          against: c.target.value,
                        })
                      }
                    />
                    <Input
                      label="Subject"
                      req={true}
                      value={n.subject}
                      error={a.subject}
                      onChange={(c) =>
                        r({
                          ...n,
                          subject: c.target.value,
                        })
                      }
                    />
                    <Select
                      label="Priority"
                      value={n.priority}
                      onChange={(c) =>
                        r({
                          ...n,
                          priority: c.target.value,
                        })
                      }
                      options={['High', 'Medium', 'Low']}
                    />
                  </>
                )}
                <Textarea
                  label={concern ? 'Details' : 'Message'}
                  req={true}
                  value={n.msg}
                  error={a.msg}
                  onChange={(c) =>
                    r({
                      ...n,
                      msg: c.target.value,
                    })
                  }
                />
                <Button type="submit" disabled={l}>
                  {l ? <Spinner /> : concern ? 'Submit complaint' : 'Send message'}
                </Button>
              </form>
            )}
          </Card>
        </div>
        {ownView && (
          <div className="mt24">
            <h2 className="display-sm">Your complaints</h2>
            {mine == null ? null : mine.length ? (
              <Card pad={false} className="mt16">
                {mine.map((row) => (
                  <div key={row.id} className="doc-row">
                    <span className="flex1 small">
                      {row.subject}
                      {' · '}
                      {row.against}
                    </span>
                    <Badge>{row.status}</Badge>
                  </div>
                ))}
              </Card>
            ) : (
              <p className="xs muted mt8">No complaints stored yet.</p>
            )}
          </div>
        )}
      </section>
      <Footer go={e} />
    </div>
  );
}
export function ForBuildersPage({ go: e }) {
  return (
    <div className="page-public">
      <section className="hero hero-sm">
        <div className="hero-bg prop-empty" />
        <div className="hero-shade" />
        <div className="hero-inner wrapx">
          <Badge tone="gold">{'For builders & developers'}</Badge>
          <h1 className="display">Reach verified buyers, in groups.</h1>
          <p className="hero-sub">
            List projects, configure transparent volume pricing and convert collective demand into
            bookings.
          </p>
          <div className="hero-ctas">
            <Button
              size="lg"
              v="emerald"
              onClick={() =>
                e('register', {
                  role: 'builder',
                })
              }
            >
              Register as a builder
            </Button>
            <Button size="lg" v="glass" onClick={() => e('login')}>
              Builder sign in
            </Button>
          </div>
        </div>
      </section>
      <section className="wrapx sec">
        <div className="grid3">
          {[
            [
              'users',
              'Qualified, verified demand',
              'Every group member verifies their phone or email before counting toward a tier.',
            ],
            [
              'tag',
              'You control pricing',
              'Set tiers, benefits and conditions. Nothing becomes an offer until you confirm it.',
            ],
            [
              'chart',
              'See the financial impact',
              'Model revenue and discount cost per tier before publishing an offer.',
            ],
            [
              'cal',
              'Site visits & enquiries',
              'Manage enquiries, visit calendars and follow-ups in one place.',
            ],
            [
              'file',
              'Booking workflow',
              'Accept booking requests and track each unit from request to confirmation.',
            ],
            [
              'shieldok',
              'Verified badge',
              'Approved builders get a verified badge across listings and groups.',
            ],
          ].map(([t, n, r]) => (
            <Card key={n}>
              <span className="stat-ic ic-emerald">
                <Icon n={t} s={18} />
              </span>
              <h3 className="mt12">{n}</h3>
              <p className="muted small">{r}</p>
            </Card>
          ))}
        </div>
        <Card className="mt24">
          <div className="row between wrap gap16">
            <div>
              <h3>Onboarding in three steps</h3>
              <p className="muted small">
                1. Register your company · 2. Submit verification documents · 3. Create projects and
                group offers
              </p>
            </div>
            <Button
              onClick={() =>
                e('register', {
                  role: 'builder',
                })
              }
              iconR="right"
            >
              Get started
            </Button>
          </div>
        </Card>
      </section>
      <Footer go={e} />
    </div>
  );
}
function AuthLayout({ children, title, sub, wide }) {
  let r = useIsMobile();
  return (
    <div className="auth">
      {!r && (
        <div className="auth-art">
          <div className="hero-bg prop-empty" />
          <div className="hero-shade" />
          <div className="auth-art-copy">
            <div className="logo light">
              <img src={ekatraLogo} alt="Ekatra" className="logo-img" />
            </div>
            <h2>
              Buy Together.
              <br />
              Save Together.
            </h2>
            <p>
              Join verified buyers and builders on India's collective property marketplace.
            </p>
          </div>
        </div>
      )}
      <div className="auth-form">
        <div className={cx('auth-card', wide && 'wide')}>
          <h1>{title}</h1>
          {sub && <p className="muted">{sub}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
function GoogleSignInButton({ role, label, onSuccess, onError }) {
  let hit = useRef(null);
  useEffect(() => {
    if (!googleClientId || !hit.current) return;
    let cancel = false;
    loadGoogleScript()
      .then(() => {
        if (cancel || !hit.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: (response) => {
            signInWithGoogle(response.credential, role).then(onSuccess, onError);
          },
        });
        hit.current.replaceChildren();
        window.google.accounts.id.renderButton(hit.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          width: hit.current.offsetWidth || 320,
        });
      })
      .catch(onError);
    return () => {
      cancel = true;
    };
  }, [role]);
  return (
    <div className="g-slot">
      <Button
        v="outline"
        block={true}
        className="g-btn"
        type="button"
        onClick={() => {
          if (!googleClientId) onError(new ApiError('google_not_configured', 'Google sign-in is not configured yet.'));
        }}
      >
        <GoogleIcon />
        {label}
      </Button>
      {googleClientId ? <div className="g-slot-hit" ref={hit} /> : null}
    </div>
  );
}
export function LoginPage({ go: e, params }) {
  let { a: n } = useApp(),
    [r, a] = useState({
      email: '',
      pw: '',
    }),
    [i, s] = useState(''),
    [o, l] = useState(false),
    [c, w] = useState(false),
    [mobile, setMobile] = useState({
      cc: '+91',
      number: '',
      code: '',
      asked: false,
    }),
    [otpError, setOtpError] = useState(''),
    [otpBusy, setOtpBusy] = useState(false),
    finish = (account) => {
      n.adoptSession(account);
      e(
        (params == null ? void 0 : params.next) ||
          (account.role === 'builder' ? 'b-dash' : account.role === 'admin' ? 'a-overview' : 'dashboard'),
        params == null ? void 0 : params.nextParams,
      );
    },
    C = async (x) => {
      if ((x.preventDefault(), !r.email || !r.pw)) {
        s('Enter your email and password.');
        return;
      }
      l(true);
      try {
        finish(await loginAccount(r.email, r.pw));
      } catch (err) {
        s(err.message || 'Sign in failed.');
      } finally {
        l(false);
      }
    },
    sendCode = (x) => {
      x.preventDefault();
      if (!/^\d{10}$/.test(mobile.number.replace(/\s/g, ''))) {
        setOtpError('Enter a 10-digit mobile number.');
        return;
      }
      setOtpError('');
      setMobile({
        ...mobile,
        asked: true,
        code: '',
      });
    },
    signInWithCode = async () => {
      setOtpBusy(true);
      try {
        finish(
          await verifyMobileOtp({
            purpose: 'login',
            phone: mobile.cc + ' ' + mobile.number,
            code: mobile.code,
          }),
        );
      } catch (err) {
        setOtpError(err.message || 'That code is incorrect.');
      } finally {
        setOtpBusy(false);
      }
    };
  return (
    <AuthLayout title="Welcome back" sub="Sign in to manage your groups, visits and bookings.">
      {(params == null ? void 0 : params.reason) && <Notice tone="info">{params.reason}</Notice>}
      {i && (
        <div className="form-err mb12">
          <Icon n="alert" s={15} />
          {i}
        </div>
      )}
      <GoogleSignInButton
        role="buyer"
        label="Continue with Google"
        onSuccess={finish}
        onError={(err) => s(err.message || 'Google sign-in failed.')}
      />
      <div className="divider">
        <span>or sign in with email</span>
      </div>
      <form onSubmit={C} className="stack16" noValidate={true}>
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          value={r.email}
          onChange={(x) =>
            a({
              ...r,
              email: x.target.value,
            })
          }
        />
        <Field label="Password">
          <div className="input-wrap">
            <input
              className="input"
              type={c ? 'text' : 'password'}
              value={r.pw}
              onChange={(x) =>
                a({
                  ...r,
                  pw: x.target.value,
                })
              }
              autoComplete="current-password"
            />
            <button type="button" className="input-addon" onClick={() => w(!c)}>
              {c ? 'Hide' : 'Show'}
            </button>
          </div>
        </Field>
        <div className="row between">
          <label className="check">
            <input type="checkbox" defaultChecked={true} />
            {' Keep me signed in'}
          </label>
          <a className="link" onClick={() => e('forgot')}>
            Forgot password?
          </a>
        </div>
        <Button type="submit" block={true} disabled={o}>
          {o ? <Spinner /> : 'Sign in'}
        </Button>
      </form>
      <div className="divider">
        <span>or sign in with mobile</span>
      </div>
      {otpError && (
        <div className="form-err mb12">
          <Icon n="alert" s={15} />
          {otpError}
        </div>
      )}
      {mobile.asked ? (
        <div className="stack16">
          <Notice tone="info">
            {'SMS is not connected. A code was not sent to '}
            {mobile.cc} {mobile.number}
            {'.'}
          </Notice>
          <OtpInput
            value={mobile.code}
            onChange={(x) => {
              setMobile({
                ...mobile,
                code: x,
              });
              setOtpError('');
            }}
          />
          <Button block={true} disabled={mobile.code.length < 6 || otpBusy} onClick={signInWithCode}>
            {otpBusy ? <Spinner /> : 'Sign in'}
          </Button>
          <p className="center small">
            <a
              className="link"
              onClick={() =>
                setMobile({
                  ...mobile,
                  asked: false,
                  code: '',
                })
              }
            >
              Change number
            </a>
          </p>
        </div>
      ) : (
        <form onSubmit={sendCode} className="stack16" noValidate={true}>
          <Field label="Mobile number">
            <div className="row gap8">
              <select
                className="input cc"
                value={mobile.cc}
                onChange={(x) =>
                  setMobile({
                    ...mobile,
                    cc: x.target.value,
                  })
                }
              >
                <option>+91</option>
                <option>+971</option>
                <option>+1</option>
                <option>+44</option>
                <option>+65</option>
              </select>
              <input
                className="input flex1"
                inputMode="numeric"
                value={mobile.number}
                onChange={(x) =>
                  setMobile({
                    ...mobile,
                    number: x.target.value,
                  })
                }
                placeholder="98480 12345"
                autoComplete="tel-national"
              />
            </div>
          </Field>
          <Button type="submit" block={true}>
            Send code
          </Button>
        </form>
      )}
      <p className="center small mt16">
        {'New to Ekatra? '}
        <a className="link" onClick={() => e('register')}>
          Create an account
        </a>
      </p>
    </AuthLayout>
  );
}
export function RegisterPage({ go: e, params }) {
  let { a: n } = useApp(),
    [r, a] = useState({
      role: (params == null ? void 0 : params.role) || 'buyer',
      name: '',
      company: '',
      email: '',
      cc: '+91',
      phone: '',
      password: '',
      confirm: '',
      terms: false,
    }),
    [i, s] = useState({}),
    m = [/.{8,}/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((w) => w.test(r.password)).length,
    h = (w) => {
      w.preventDefault();
      let C = {};
      (r.name.trim().length < 2 && (C.name = 'Enter your full name'),
        r.role === 'builder' && !r.company.trim() && (C.company = 'Enter your company name'),
        /^\S+@\S+\.\S+$/.test(r.email) || (C.email = 'Enter a valid email address'),
        /^\d{10}$/.test(r.phone.replace(/\s/g, '')) || (C.phone = 'Enter a 10-digit mobile number'),
        m < 3 && (C.password = 'Use 8+ characters with a capital letter and a number'),
        r.confirm !== r.password && (C.confirm = 'Passwords do not match'),
        r.terms || (C.terms = 'Please accept the terms to continue'));
      if ((s(C), Object.keys(C).length)) return;
      e('verify', {
        form: {
          ...r,
          phone: r.cc + ' ' + r.phone,
        },
      });
    },
    c = (w) => (C) =>
      a({
        ...r,
        [w]: C.target.value,
      });
  return (
    <AuthLayout
      wide={true}
      title="Create your account"
      sub="One account for buying or listing properties."
    >
      <div className="role-pick">
        {[
          ['buyer', 'home', 'I want to buy', 'Discover properties and join groups'],
          ['builder', 'building', 'I am a builder', 'List projects and create group offers'],
        ].map(([w, C, x, p]) => (
          <button
            key={w}
            type="button"
            className={cx('role-card', r.role === w && 'on')}
            onClick={() =>
              a({
                ...r,
                role: w,
              })
            }
          >
            <Icon n={C} s={20} />
            <b>{x}</b>
            <span className="xs muted">{p}</span>
            {r.role === w && (
              <span className="role-check">
                <Icon n="check" s={12} w={3} />
              </span>
            )}
          </button>
        ))}
      </div>
      <GoogleSignInButton
        role={r.role}
        label="Sign up with Google"
        onSuccess={(account) => {
          n.adoptSession(account);
          e(account.role === 'builder' ? 'b-verify' : 'dashboard');
        }}
        onError={(err) =>
          s({
            email: err.message,
          })
        }
      />
      <div className="divider">
        <span>or use email</span>
      </div>
      <form onSubmit={h} className="reg-grid" noValidate={true}>
        <div className={r.role === 'builder' ? '' : 'span2'}>
          <Input
            label="Full name"
            req={true}
            value={r.name}
            onChange={c('name')}
            error={i.name}
            autoComplete="name"
          />
        </div>
        {r.role === 'builder' && (
          <Input
            label="Company name"
            req={true}
            value={r.company}
            onChange={c('company')}
            error={i.company}
          />
        )}
        <div className="span2">
          <Input
            label="Email address"
            req={true}
            type="email"
            value={r.email}
            onChange={c('email')}
            error={i.email}
            autoComplete="email"
          />
        </div>
        <div className="span2">
          <Field label="Mobile number" req={true} error={i.phone}>
            <div className="row gap8">
              <select className="input cc" value={r.cc} onChange={c('cc')}>
                <option>+91</option>
                <option>+971</option>
                <option>+1</option>
                <option>+44</option>
                <option>+65</option>
              </select>
              <input
                className="input flex1"
                inputMode="numeric"
                value={r.phone}
                onChange={c('phone')}
                placeholder="98480 12345"
                autoComplete="tel-national"
              />
            </div>
          </Field>
        </div>
        <Input
          label="Password"
          req={true}
          type="password"
          value={r.password}
          onChange={c('password')}
          error={i.password}
          autoComplete="new-password"
        />
        <Input
          label="Confirm password"
          req={true}
          type="password"
          value={r.confirm}
          onChange={c('confirm')}
          error={i.confirm}
          autoComplete="new-password"
        />
        {r.password && (
          <div className="pw-meter span2">
            <div>
              {[0, 1, 2, 3].map((w) => (
                <span key={w} className={w < m ? 'on s' + m : ''} />
              ))}
            </div>
            <span className="xs muted">{['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][m]}</span>
          </div>
        )}
        <label className={cx('check span2', i.terms && 'text-red')}>
          <input
            type="checkbox"
            checked={r.terms}
            onChange={(w) =>
              a({
                ...r,
                terms: w.target.checked,
              })
            }
          />
          {' I agree to the Terms of Use and Privacy Policy'}
        </label>
        <Button type="submit" block={true} className="span2">
          Continue
        </Button>
      </form>
      <p className="center small mt12">
        {'Already have an account? '}
        <a className="link" onClick={() => e('login')}>
          Sign in
        </a>
      </p>
    </AuthLayout>
  );
}
export function VerifyPage({ go, params }) {
  let { a: n, toast } = useApp(),
    a = params == null ? void 0 : params.form,
    [o, l] = useState(''),
    [m, h] = useState(''),
    [c, w] = useState(false);
  if (!a)
    return (
      <AuthLayout title="Nothing to verify">
        <Button onClick={() => go('register')}>Start registration</Button>
      </AuthLayout>
    );
  let C = async () => {
    w(true);
    try {
      let account = await verifyMobileOtp({
        purpose: 'register',
        phone: a.phone,
        code: o,
        role: a.role,
        name: a.name.trim(),
        email: a.email.trim(),
        password: a.password,
        company: a.company.trim(),
      });
      n.adoptSession(account);
      toast('Phone verified \u2014 welcome to Ekatra!');
      go(a.role === 'builder' ? 'b-verify' : 'dashboard');
    } catch (err) {
      h(err.message || 'That code is incorrect.');
    } finally {
      w(false);
    }
  };
  return (
    <AuthLayout
      title="Verify your phone"
      sub={`Enter the code sent by SMS to ${a.phone}.`}
    >
      <div className="steps-mini">
        <span className="on">1 Details</span>
        <span className="cur">2 Phone</span>
      </div>
      <Notice tone="info">
        {'Phone verification uses the existing register code. No email code is required.'}
      </Notice>
      <OtpInput
        value={o}
        onChange={(x) => {
          (l(x), h(''));
        }}
      />
      {m && (
        <div className="form-err">
          <Icon n="alert" s={15} />
          {m}
        </div>
      )}
      <Button block={true} onClick={C} disabled={o.length < 6 || c}>
        {c ? <Spinner /> : 'Verify'}
      </Button>
      <p className="center small mt12">
        {"Didn't get it? "}
        <a className="link" onClick={() => toast('Code re-sent (simulated)', 'info')}>
          Resend code
        </a>
      </p>
      <p className="center small">
        <a className="link" onClick={() => go('login')}>
          Back to sign in
        </a>
      </p>
    </AuthLayout>
  );
}
export function ForgotPasswordPage({ go }) {
  let [t, n] = useState(''),
    [r, a] = useState(false),
    [i, s] = useState(''),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState('');
  return (
    <AuthLayout
      title={r ? 'Check your inbox' : 'Forgot password'}
      sub={
        r
          ? done || 'If an account exists for that email, a reset link will be sent.'
          : 'Enter your email and we will send you a reset link. The link expires in 10 minutes.'
      }
    >
      {r ? (
        <>
          <Notice tone="info">
            The reset link expires in 10 minutes. If it expires, request a fresh token.
          </Notice>
          <Button v="ghost" block={true} onClick={() => go('login')}>
            Back to sign in
          </Button>
        </>
      ) : (
        <form
          className="stack16"
          onSubmit={async (o) => {
            if ((o.preventDefault(), !/^\S+@\S+\.\S+$/.test(t))) {
              s('Enter a valid email address');
              return;
            }
            setBusy(true);
            try {
              setDone(await requestPasswordReset(t.trim()));
              a(true);
            } catch (err) {
              s((err && err.message) || 'Could not send a reset link.');
            } finally {
              setBusy(false);
            }
          }}
          noValidate={true}
        >
          <Input
            label="Email address"
            type="email"
            value={t}
            error={i}
            onChange={(o) => {
              (n(o.target.value), s(''));
            }}
          />
          <Button type="submit" block={true} disabled={busy}>
            {busy ? 'Sending…' : 'Send reset link'}
          </Button>
          <a className="link center small" onClick={() => go('login')}>
            Back to sign in
          </a>
        </form>
      )}
    </AuthLayout>
  );
}
export function ResetPasswordPage({ go, params }) {
  let token = ((params == null ? void 0 : params.token) || '').trim(),
    [n, r] = useState({
      p: '',
      c: '',
    }),
    [a, i] = useState({}),
    [s, o] = useState(false),
    [busy, setBusy] = useState(false),
    [formErr, setFormErr] = useState('');
  if (!token)
    return (
      <AuthLayout
        title="Request a fresh token"
        sub="This reset link is missing or no longer valid. Request a fresh token to continue."
      >
        <Button block={true} onClick={() => go('forgot')}>
          Request a fresh token
        </Button>
        <Button v="ghost" block={true} onClick={() => go('login')}>
          Back to sign in
        </Button>
      </AuthLayout>
    );
  let l = async (m) => {
    m.preventDefault();
    let h = {};
    ((n.p.length < 8 || !/[0-9]/.test(n.p) || !/[A-Z]/.test(n.p)) &&
      (h.p = 'Use 8+ characters with a capital letter and a number'),
      n.c !== n.p && (h.c = 'Passwords do not match'),
      i(h));
    if (Object.keys(h).length) return;
    setBusy(true);
    setFormErr('');
    try {
      await resetAccountPassword(token, n.p);
      o(true);
    } catch (err) {
      setFormErr((err && err.message) || 'This reset link is no longer valid. Request a fresh token.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthLayout
      title={s ? 'Password updated' : 'Set a new password'}
      sub={s ? 'You can now sign in with your new password.' : 'The reset link expires 10 minutes after it is sent.'}
    >
      {s ? (
        <>
          <div className="success-block">
            <span className="success-ic">
              <Icon n="check" s={28} w={2.4} />
            </span>
          </div>
          <Button block={true} onClick={() => go('login')}>
            Go to sign in
          </Button>
        </>
      ) : (
        <form className="stack16" onSubmit={l} noValidate={true}>
          {formErr && (
            <div className="form-err">
              <Icon n="alert" s={15} />
              {formErr}
            </div>
          )}
          <Input
            label="New password"
            type="password"
            value={n.p}
            error={a.p}
            onChange={(m) =>
              r({
                ...n,
                p: m.target.value,
              })
            }
          />
          <Input
            label="Confirm new password"
            type="password"
            value={n.c}
            error={a.c}
            onChange={(m) =>
              r({
                ...n,
                c: m.target.value,
              })
            }
          />
          <Button type="submit" block={true} disabled={busy}>
            {busy ? 'Updating…' : 'Update password'}
          </Button>
          {formErr && (
            <Button v="ghost" block={true} onClick={() => go('forgot')}>
              Request a fresh token
            </Button>
          )}
        </form>
      )}
    </AuthLayout>
  );
}
