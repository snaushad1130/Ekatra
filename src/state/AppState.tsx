// App-wide state kept in memory and filled from the live API.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getBuilderNotifications } from '../api/builder';
import { getAdminNotifications } from '../api/admin';
import { getNotifications } from '../api/notifications';
import { getAccount, logoutAccount, toSession } from '../api/identity';
import { getCompare, getSaved, putCompare, putSaved } from '../api/listings';
import { cancelVisit, createVisit, getVisits, rescheduleVisit } from '../api/visits';
const categoryKind = (name) => {
  let value = String(name || '').toLowerCase();
  if (value.includes('villa')) return 'villa';
  if (value.includes('house')) return 'house';
  if (value.includes('farmhouse')) return 'farmhouse';
  if (value.includes('farm')) return 'farm';
  if (value.includes('agri')) return 'agri';
  if (value.includes('plot')) return 'plot';
  if (value.includes('office')) return 'office';
  if (value.includes('retail') || value.includes('shop')) return 'retail';
  if (value.includes('warehouse') || value.includes('industrial')) return 'warehouse';
  if (value.includes('flat')) return 'flat';
  return 'apartment';
};
const categoryGroup = (name) => {
  let kind = categoryKind(name);
  if (['plot', 'agri', 'farm', 'farmhouse'].includes(kind)) return 'Land';
  if (['office', 'retail', 'commercial-plot'].includes(kind)) return 'Commercial';
  if (kind === 'warehouse') return 'Industrial';
  return 'Residential';
};
const noteWhen = (value) => {
  if (!value) return '';
  let then = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(then.getTime())) return '';
  let seconds = (Date.now() - then.getTime()) / 1000;
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  if (seconds < 172800) return 'Yesterday';
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
  return then.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};
export const asBuilderNote = (row) => ({
  id: row.id,
  icon: row.icon,
  title: row.title,
  body: row.body,
  when: noteWhen(row.created_at),
  read: !!row.read,
  to: row.page_id ? [row.page, row.page_id] : [row.page],
  fromStore: true,
});
const loadInboxNotes = (update, role) => {
  let load =
    role === 'builder'
      ? getBuilderNotifications
      : role === 'admin'
        ? getAdminNotifications
        : getNotifications;
  load()
    .then((data) => {
      update((state) => {
        state.builderNotes = (data.notifications || []).map(asBuilderNote);
      });
    })
    .catch(() => {
      update((state) => {
        state.builderNotes = [];
      });
    });
};
const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
const accountVisits = (rows, refId) =>
  (rows || []).map((row) => ({
    id: String(row.id),
    buyerId: refId,
    propertyId: row.propertyId,
    propertyTitle: row.propertyTitle || '',
    projectName: row.projectName || '',
    locality: row.locality || '',
    city: row.city || '',
    builderName: row.builderName || '',
    date: row.date,
    slot: row.slot,
    status: row.status,
    note: row.note || '',
  }));
const deepClone = (e) =>
  typeof structuredClone == 'function' ? structuredClone(e) : JSON.parse(JSON.stringify(e));
export const maxTierTarget = (e) => (e.tiers.length ? e.tiers[e.tiers.length - 1].n : e.maxBuyers);
export const minTierTarget = (e) => (e.tiers.length ? e.tiers[0].n : 1);
export const reachedTierIndex = (e) => {
  let t = -1;
  return (
    e.tiers.forEach((n, r) => {
      e.counts.verified >= n.n && (t = r);
    }),
    t
  );
};
export const nextTier = (e) => e.tiers.find((t) => e.counts.verified < t.n) || null;
export const approvedTierIndex = (e) => {
  let t = reachedTierIndex(e),
    n = -1;
  for (let r = 0; r <= t; r++) e.tiers[r].approved && (n = r);
  return n;
};
export const currentPrice = (e) => {
  let t = approvedTierIndex(e);
  return t >= 0 ? e.tiers[t].price : e.regular;
};
export const maxSaving = (e) =>
  e.tiers.length ? e.regular - e.tiers[e.tiers.length - 1].price : 0;
export const tierDiscount = (e, t) => (e && e.regular && t ? (e.regular - t.price) / e.regular : 0);
export const isGroupLive = (e) =>
  [
    'Open',
    'Interest received',
    'Minimum target reached',
    'Offer pending builder confirmation',
    'Offer confirmed',
  ].includes(e.status);
const MANUAL_STATUSES = [
  'Draft',
  'Offer pending builder confirmation',
  'Offer confirmed',
  'Booking in progress',
  'Completed',
  'Expired',
  'Cancelled',
];
const recomputeGroupStatus = (e) => (
  MANUAL_STATUSES.includes(e.status) ||
    (e.status =
      e.counts.verified >= minTierTarget(e)
        ? 'Minimum target reached'
        : e.counts.interested > 0
          ? 'Interest received'
          : 'Open'),
  e
);
export const costBreakdown = (e, t, rates) => {
  let stored = t && t.pricing,
    charges = stored
      ? Math.round((Number(stored.parking) || 0) + (Number(stored.club) || 0) + (Number(stored.other) || 0))
      : 0,
    residential = categoryGroup(t && t.category) === 'Residential',
    underConstruction = t && t.status === 'Under construction',
    gstPct = !rates
      ? 0
      : underConstruction
        ? residential
          ? Number(rates.gst_residential_uc) || 0
          : Number(rates.gst_other_uc) || 0
        : Number(rates.gst_ready) || 0,
    stampPct =
      stored && stored.reg != null && stored.reg !== ''
        ? Number(stored.reg) || 0
        : rates
          ? Number(rates.stamp_duty_pct) || 0
          : 0,
    gstRate = gstPct / 100,
    stampRate = stampPct / 100,
    gst = Math.round(e * gstRate),
    stamp = Math.round(e * stampRate);
  return {
    base: e,
    charges,
    gst,
    gstRate,
    stamp,
    stampRate,
    total: e + charges + gst + stamp,
  };
};
let idCounter = 100;
const setUserFlag = (e, t, n, r) => {
  var i;
  let a = (i = e.session) == null ? void 0 : i.refId;
  a && ((e[t][a] = e[t][a] || {}), r ? (e[t][a][n] = true) : delete e[t][a][n]);
};
const nextId = (e) => e + ++idCounter;
export function AppStateProvider({ children }) {
  var x;
  let [t, n] = useState(() => ({
      builders: [],
      projects: [],
      properties: [],
      groups: [],
      buyers: [],
      users: [],
      enquiries: [],
      visits: [],
      bookings: [],
      complaints: [],
      audit: [],
      notifs: { buyer: [], builder: [], admin: [] },
      builderNotes: null,
      categories: [],
      settings: {
        maxGroupDays: 90,
        minTierGap: 2,
        requirePhone: true,
        autoExpire: true,
        platformFee: 0.5,
        moderation: true,
      },
      session: null,
      guestHome: null,
      favs: [],
      compare: [],
      recent: [],
      joinedBy: {},
      acceptedBy: {},
    })),
    [r, a] = useState([]),
    droppedVisits = useRef(new Set()),
    i = useCallback(
      (p) =>
        n((N) => {
          let f = deepClone(N);
          return (p(f), f);
        }),
      [],
    ),
    s = useCallback((p, N = 'ok') => {
      let f = Math.random();
      (a((v) => [
        ...v,
        {
          id: f,
          msg: p,
          tone: N,
        },
      ]),
        setTimeout(() => a((v) => v.filter((g) => g.id !== f)), 3200));
    }, []),
    o = (p, N, f, v) =>
      p.audit.unshift({
        id: nextId('a'),
        t: new Date().toISOString().slice(0, 16).replace('T', ' '),
        actor: N,
        action: f,
        target: v,
      }),
    l = (p, N, f, v, g, S) =>
      p.notifs[N].unshift({
        id: nextId('n'),
        icon: f,
        title: v,
        body: g,
        when: 'Just now',
        read: false,
        to: S,
      }),
    m = (p) =>
      p.session
        ? `${p.session.name} (${p.session.role[0].toUpperCase() + p.session.role.slice(1)})`
        : 'Guest',
    h = {
      login(p, N) {
        let f = t.users.find((v) => v.email.toLowerCase() === p.trim().toLowerCase());
        return f
          ? f.password !== N
            ? 'Email or password is incorrect.'
            : (i((v) => {
                v.session = {
                  ...f,
                };
              }),
              null)
          : 'No account found with this email.';
      },
      loginAs(p) {
        let N = t.users.find((f) => f.role === p);
        if (!N) return;
        i((f) => {
          f.session = {
            ...N,
          };
          f.recent = [];
          f.compare = [];
          f.visits = [];
          f.builderNotes = null;
        });
      },
      logout() {
        t.session && t.session.fromApi && void logoutAccount();
        i((p) => {
          p.session = null;
          p.compare = [];
          p.visits = [];
          p.builderNotes = null;
        });
        s('Signed out', 'info');
      },
      expireSession() {
        t.session && t.session.fromApi && void logoutAccount();
        i((p) => {
          p.session = null;
          p.compare = [];
          p.visits = [];
          p.builderNotes = null;
        });
      },
      adoptSession(p) {
        let session = toSession(p);
        i((N) => {
          N.session = session;
          if (session.role === 'buyer') N.recent = [];
        });
        if (session.role === 'builder' || session.role === 'buyer' || session.role === 'admin')
          loadInboxNotes(i, session.role);
        if (session.role === 'buyer') {
          getSaved()
            .then((ids) => {
              if (!ids) return;
              i((N) => {
                N.favs = ids;
              });
            })
            .catch(() => undefined);
          getCompare()
            .then((ids) => {
              if (!ids) return;
              i((N) => {
                N.compare = ids;
              });
            })
            .catch(() => undefined);
          getVisits()
            .then((rows) => {
              if (!rows) return;
              i((N) => {
                N.visits = accountVisits(rows, session.refId);
              });
            })
            .catch(() => {
              i((N) => {
                N.visits = [];
              });
            });
        }
      },
      emailExists: (p) => t.users.some((N) => N.email.toLowerCase() === p.toLowerCase()),
      register(p) {
        i((N) => {
          let f;
          p.role === 'buyer'
            ? ((f = nextId('b')),
              N.buyers.unshift({
                id: f,
                name: p.name,
                email: p.email,
                phone: p.phone,
                city: '',
                verified: true,
                joined: '2026-11-22',
                status: 'Active',
                budget: [5e6, 1e7],
                prefs: [],
                cities: [],
              }))
            : ((f = nextId('bd')),
              N.builders.push({
                id: f,
                name: p.company || p.name + ' Developers',
                contact: p.name,
                email: p.email,
                phone: p.phone,
                city: '',
                since: 2026,
                projectsDelivered: 0,
                verification: 'Not submitted',
                rera: '\u2014',
                gst: '\u2014',
                reg: '\u2014',
                website: '\u2014',
                rating: null,
                status: 'Pending',
                logoTone: 2,
              }));
          let v = {
            email: p.email,
            password: p.password,
            role: p.role,
            refId: f,
            name: p.name,
          };
          (N.users.push(v),
            (N.session = {
              ...v,
            }),
            o(N, p.name, 'Registered', p.role + ' account'));
        });
      },
      googleSignIn(p, N) {
        let f = t.users.find((v) => v.email === N.email);
        if (f) {
          i((v) => {
            v.session = {
              ...f,
            };
          });
          return;
        }
        h.register({
          role: p,
          name: N.name,
          email: N.email,
          phone: '+91 90000 00000',
          password: 'google-simulated',
        });
      },
      toggleFav(p) {
        let N = t.favs.includes(p);
        let signedIn = t.session && t.session.fromApi && t.session.role === 'buyer';
        if (signedIn) {
          i((f) => {
            f.favs = N ? f.favs.filter((v) => v !== p) : f.favs.includes(p) ? f.favs : [...f.favs, p];
          });
          putSaved(p, !N)
            .then((ids) => {
              i((f) => {
                f.favs = ids;
              });
              s(N ? 'Removed from saved' : 'Saved to your shortlist', N ? 'info' : 'ok');
            })
            .catch(() => {
              i((f) => {
                let has = f.favs.includes(p);
                f.favs = N ? (has ? f.favs : [...f.favs, p]) : f.favs.filter((v) => v !== p);
              });
              s('Could not update your saved properties', 'err');
            });
          return;
        }
        (i((f) => {
          f.favs = N ? f.favs.filter((v) => v !== p) : [...f.favs, p];
        }),
          s(N ? 'Removed from saved' : 'Saved to your shortlist', N ? 'info' : 'ok'));
      },
      toggleCompare(p) {
        let N = t.compare.includes(p);
        if (!N && t.compare.length >= 4) {
          s('You can compare up to 4 properties', 'err');
          return;
        }
        let signedIn = t.session && t.session.fromApi && t.session.role === 'buyer';
        i((f) => {
          f.compare = N
            ? f.compare.filter((v) => v !== p)
            : f.compare.includes(p)
              ? f.compare
              : [...f.compare, p];
        });
        if (!signedIn) {
          s(N ? 'Removed from compare' : 'Added to compare', 'info');
          return;
        }
        putCompare(p, !N)
          .then((ids) => {
            i((f) => {
              f.compare = ids;
            });
            s(N ? 'Removed from compare' : 'Added to compare', 'info');
          })
          .catch((err) => {
            i((f) => {
              let has = f.compare.includes(p);
              f.compare = N ? (has ? f.compare : [...f.compare, p]) : f.compare.filter((v) => v !== p);
            });
            s((err && err.message) || 'Could not update your comparison', 'err');
          });
      },
      viewed(p) {
        t.recent[0] !== p &&
          i((N) => {
            N.recent = [p, ...N.recent.filter((f) => f !== p)].slice(0, 6);
          });
      },
      joinGroup(p, N) {
        i((f) => {
          var I, R;
          let v = f.groups.find((M) => M.id === p),
            g = reachedTierIndex(v);
          (v.counts.interested++,
            v.counts.verified++,
            setUserFlag(f, 'joinedBy', p, true),
            (I = f.session) != null &&
              I.refId &&
              !v.members.includes(f.session.refId) &&
              v.members.push(f.session.refId),
            recomputeGroupStatus(v));
          let S = reachedTierIndex(v);
          (v.feed.unshift({
            id: nextId('f'),
            type: 'progress',
            who: 'Ekatra',
            text: `A new verified buyer joined. ${v.counts.verified} verified of ${maxTierTarget(v)} target.`,
            when: 'Just now',
          }),
            S > g &&
              (v.feed.unshift({
                id: nextId('f'),
                type: 'offer',
                who: 'Ekatra',
                text: `Tier ${S + 1} threshold reached (${v.tiers[S].n} verified buyers). ${v.tiers[S].approved ? 'Builder-approved price applies once buyers accept.' : 'Awaiting builder confirmation.'}`,
                when: 'Just now',
              }),
              l(f, 'buyer', 'sparkle', 'A new pricing tier has been unlocked', v.name, [
                'group',
                p,
              ])),
            l(f, 'builder', 'users', 'New expression of interest', `${N.name} \xB7 ${v.name}`, [
              'b-interests',
            ]),
            f.enquiries.unshift({
              id: nextId('e'),
              buyerId: ((R = f.session) == null ? void 0 : R.refId) || 'b1',
              propertyId: v.propertyId,
              groupId: p,
              date: '2026-11-22',
              msg: N.note || 'Joined group via expression of interest.',
              status: 'New',
              follow: '\u2014',
              verified: true,
              consent: N.share,
            }),
            o(f, m(f), 'Joined group', v.name));
        });
      },
      leaveGroup(p) {
        (i((N) => {
          let f = N.groups.find((v) => v.id === p);
          ((f.counts.interested = Math.max(0, f.counts.interested - 1)),
            (f.counts.verified = Math.max(0, f.counts.verified - 1)),
            setUserFlag(N, 'joinedBy', p, false),
            setUserFlag(N, 'acceptedBy', p, false),
            (f.members = f.members.filter((v) => {
              var g;
              return v !== ((g = N.session) == null ? void 0 : g.refId);
            })),
            MANUAL_STATUSES.includes(f.status) || recomputeGroupStatus(f));
        }),
          s('You have withdrawn your interest', 'info'));
      },
      acceptOffer(p) {
        (i((N) => {
          let f = N.groups.find((v) => v.id === p);
          (f.counts.accepted++,
            setUserFlag(N, 'acceptedBy', p, true),
            f.feed.unshift({
              id: nextId('f'),
              type: 'progress',
              who: 'Ekatra',
              text: `A member accepted the builder-approved offer (${f.counts.accepted} accepted).`,
              when: 'Just now',
            }));
        }),
          s('Offer accepted. You can now submit a booking request.'));
      },
      requestConfirmation(p) {
        (i((N) => {
          let f = N.groups.find((v) => v.id === p);
          ((f.status = 'Offer pending builder confirmation'),
            f.feed.unshift({
              id: nextId('f'),
              type: 'offer',
              who: 'Ekatra',
              text: 'Minimum target reached. Builder has been asked to confirm the offer conditions.',
              when: 'Just now',
            }),
            l(N, 'builder', 'alert', 'Group awaiting your confirmation', f.name, ['b-groups']));
        }),
          s('Builder notified to confirm the offer'));
      },
      requestBooking(p, N) {
        (i((f) => {
          let v = f.groups.find((g) => g.id === p);
          (v.counts.bookingReq++,
            f.bookings.unshift({
              id: nextId('bk'),
              buyerId: f.session.refId,
              propertyId: v.propertyId,
              groupId: p,
              unit: N || 'To be allotted',
              price: currentPrice(v),
              status: 'Awaiting builder',
              date: '2026-11-22',
              steps: [
                'Booking requested',
                'Agreement for sale',
                'Booking confirmed',
              ],
              step: 0,
            }),
            v.status === 'Offer confirmed' && (v.status = 'Booking in progress'),
            l(f, 'builder', 'file', 'New booking request', `${f.session.name} \xB7 ${v.name}`, [
              'b-groups',
            ]),
            o(f, m(f), 'Booking requested', v.name));
        }),
          s('Booking request submitted to the builder. No payment has been taken.'));
      },
      createGroup(p) {
        let N = nextId('g');
        return (
          i((f) => {
            let v = f.groups.find(
                (I) => I.propertyId === p.propertyId && I.tiers.length && I.type === 'Public',
              ),
              g = f.properties.find((I) => I.id === p.propertyId),
              S = v
                ? deepClone(v.tiers)
                : [
                    {
                      n: 3,
                      price: Math.round(g.price * 0.98),
                      benefit: '',
                      approved: false,
                    },
                    {
                      n: Math.max(5, Math.round(p.target / 2)),
                      price: Math.round(g.price * 0.96),
                      benefit: '',
                      approved: false,
                    },
                    {
                      n: +p.target,
                      price: Math.round(g.price * 0.94),
                      benefit: '',
                      approved: false,
                    },
                  ];
            (f.groups.unshift({
              id: N,
              name: p.name,
              propertyId: g.id,
              projectId: g.projectId,
              builderId: g.builderId,
              type: p.type,
              creatorId: f.session.refId,
              regular: g.price,
              tiers: S,
              maxBuyers: +p.target,
              counts: {
                interested: 1,
                verified: 1,
                accepted: 0,
                bookingReq: 0,
                confirmed: 0,
              },
              status: 'Interest received',
              expiry: p.closing,
              closing: p.closing,
              created: '2026-11-22',
              members: [f.session.refId],
              desc: p.desc,
              conditions: v
                ? v.conditions
                : 'Tier prices are requested from the builder and are not yet approved.',
              config: p.config,
              invites: [],
              feed: [
                {
                  id: nextId('f'),
                  type: 'progress',
                  who: 'Ekatra',
                  text: `${f.session.name} created this ${p.type.toLowerCase()} group.${v ? ' Builder-approved tiers from the public offer apply.' : ' Tier pricing has been requested from the builder.'}`,
                  when: 'Just now',
                },
              ],
            }),
              setUserFlag(f, 'joinedBy', N, true),
              l(f, 'builder', 'users', 'A buyer created a group on your project', p.name, [
                'b-groups',
              ]),
              o(f, m(f), 'Created group', p.name));
          }),
          N
        );
      },
      invite(p, N, f) {
        (i((v) => {
          let g = v.groups.find((S) => S.id === p);
          ((g.invites = g.invites || []),
            g.invites.unshift({
              to: N,
              via: f,
              status: 'Sent',
            }));
        }),
          s(`Invitation prepared for ${f} (simulated)`));
      },
      post(p, N, f = 'question', v) {
        i((g) => {
          g.groups
            .find((I) => I.id === p)
            .feed.unshift({
              id: nextId('f'),
              type: f,
              who: v || 'You',
              text: N,
              when: 'Just now',
            });
        });
      },
      requestVisit(p, N, f, key) {
        let signedIn = t.session && t.session.fromApi && t.session.role === 'buyer';
        if (!signedIn) {
          i((v) => {
            (v.visits.unshift({
              id: nextId('v'),
              buyerId: v.session.refId,
              propertyId: p,
              date: N,
              slot: f,
              status: 'Requested',
              note: '',
            }),
              l(v, 'builder', 'cal', 'Site visit requested', `${v.session.name} \xB7 ${N}, ${f}`, [
                'b-visits',
              ]));
          });
          s('Site visit requested. The builder will confirm the slot.');
          return;
        }
        let tempId = `new-${Date.now()}`;
        let refId = t.session.refId;
        i((v) => {
          v.visits.unshift({
            id: tempId,
            buyerId: refId,
            propertyId: p,
            date: N,
            slot: f,
            status: 'Requested',
            note: '',
          });
        });
        return createVisit(p, N, f, key)
          .then((rows) => {
            let cancelNow = droppedVisits.current.has(tempId);
            droppedVisits.current.delete(tempId);
            if (!cancelNow) {
              i((v) => {
                v.visits = accountVisits(rows, refId);
              });
              s('Site visit requested. The builder will confirm the slot.');
              return;
            }
            let created = rows.find(
              (row) => row.propertyId === p && row.date === N && row.slot === f && row.status === 'Requested',
            );
            if (!created) {
              i((v) => {
                v.visits = accountVisits(rows, refId);
              });
              return;
            }
            return cancelVisit(created.id).then((next) => {
              i((v) => {
                v.visits = accountVisits(next, refId);
              });
              s('Site visit cancelled', 'info');
            });
          })
          .catch((err) => {
            droppedVisits.current.delete(tempId);
            i((v) => {
              v.visits = v.visits.filter((row) => row.id !== tempId);
            });
            s((err && err.message) || 'Could not request the visit', 'err');
            throw err;
          });
      },
      setVisit(p, N) {
        let signedIn = t.session && t.session.fromApi && t.session.role === 'buyer';
        if (!signedIn) {
          i((f) => {
            (Object.assign(
              f.visits.find((v) => v.id === p),
              N,
            ),
              N.status === 'Confirmed' &&
                l(f, 'buyer', 'cal', 'Site visit confirmed', 'Your visit slot is confirmed.', [
                  'visits',
                ]));
          });
          return;
        }
        if (String(p).startsWith('new-')) {
          if (N.status === 'Cancelled') droppedVisits.current.add(p);
          i((f) => {
            let row = f.visits.find((v) => v.id === p);
            row && Object.assign(row, N);
          });
          return;
        }
        let previous = t.visits.find((v) => v.id === p);
        let snapshot = previous ? { ...previous } : null;
        i((f) => {
          let row = f.visits.find((v) => v.id === p);
          row && Object.assign(row, N);
        });
        let save =
          N.status === 'Cancelled'
            ? cancelVisit(p)
            : rescheduleVisit(p, N.date, N.slot);
        return save
          .then((rows) => {
            i((f) => {
              f.visits = accountVisits(rows, f.session.refId);
            });
            s(N.status === 'Cancelled' ? 'Site visit cancelled' : 'Site visit rescheduled', 'info');
          })
          .catch((err) => {
            i((f) => {
              let row = f.visits.find((v) => v.id === p);
              if (row && snapshot) Object.assign(row, snapshot);
              else if (snapshot) f.visits.unshift(snapshot);
            });
            s((err && err.message) || 'Could not update the visit', 'err');
            throw err;
          });
      },
      enquire(p, N) {
        (i((f) => {
          (f.enquiries.unshift({
            id: nextId('e'),
            buyerId: f.session.refId,
            propertyId: p,
            groupId: null,
            date: '2026-11-22',
            msg: N,
            status: 'New',
            follow: '\u2014',
            verified: true,
            consent: true,
          }),
            l(f, 'builder', 'chat', 'New enquiry', N.slice(0, 60), ['b-interests']));
        }),
          s('Enquiry sent to the builder'));
      },
      updateProfile(p) {
        (i((N) => {
          Object.assign(
            N.buyers.find((f) => f.id === N.session.refId),
            p,
          );
        }),
          s('Profile updated'));
      },
      rememberBuilderNotes(rows) {
        i((state) => {
          state.builderNotes = rows;
        });
      },
      markRead(p, N) {
        i((f) => {
          f.notifs[p].forEach((v) => {
            (!N || v.id === N) && (v.read = true);
          });
        });
      },
      setEnquiry(p, N) {
        (i((f) => {
          Object.assign(
            f.enquiries.find((v) => v.id === p),
            N,
          );
        }),
          s('Enquiry updated'));
      },
      submitVerification(p, N) {
        (i((f) => {
          let v = f.builders.find((g) => g.id === p);
          ((v.verification = 'Submitted'),
            (v.docs = N),
            l(f, 'admin', 'shield', 'Builder verification submitted', v.name, ['a-verify']),
            o(f, m(f), 'Submitted verification', v.name));
        }),
          s('Documents submitted for verification'));
      },
      updateBuilder(p, N) {
        (i((f) => {
          Object.assign(
            f.builders.find((v) => v.id === p),
            N,
          );
        }),
          s('Company profile saved'));
      },
      createProject(p) {
        let N = nextId('pj');
        return (
          i((f) => {
            (f.projects.unshift({
              id: N,
              ...p,
              availableUnits: +p.totalUnits,
              seed: idCounter % 13,
              kind: categoryKind(p.category),
              status: 'Pending approval',
            }),
              o(f, m(f), 'Created project', p.name),
              l(f, 'admin', 'building', 'New project submitted', p.name, ['a-projects']));
          }),
          s('Project created and sent for admin approval'),
          N
        );
      },
      addProperty(p) {
        let N = nextId('p');
        return (
          i((f) => {
            let v = f.projects.find((g) => g.id === p.projectId);
            (f.properties.unshift({
              id: N,
              views: 0,
              listingStatus: 'Pending approval',
              city: v.city,
              locality: v.locality,
              builderId: v.builderId,
              possession: v.possession,
              status: v.construction === 'Ready to move' ? 'Ready to move' : 'Under construction',
              seed: idCounter % 30,
              desc: p.desc || 'New listing.',
              facing: 'East',
              parking: '\u2014',
              furnishing: '\u2014',
              ...p,
              price: +p.price,
              area: +p.area || +p.plotArea || 0,
              inventory: +p.inventory || 1,
            }),
              l(f, 'admin', 'building', 'Listing awaiting approval', p.title, ['a-listings']),
              o(f, m(f), 'Added listing', p.title));
          }),
          s('Listing added \u2014 pending admin approval'),
          N
        );
      },
      setPrice(p, N) {
        (i((f) => {
          (Object.assign(
            f.properties.find((v) => v.id === p),
            N,
          ),
            o(f, m(f), 'Updated pricing', p));
        }),
          s('Pricing saved'));
      },
      saveOffer(p, N) {
        (i((f) => {
          if (N) {
            let v = f.groups.find((g) => g.id === N);
            (Object.assign(v, p),
              (v.regular = f.properties.find((g) => g.id === v.propertyId).price),
              recomputeGroupStatus(v),
              o(f, m(f), 'Updated group offer', v.name));
          } else {
            let v = f.properties.find((g) => g.id === p.propertyId);
            (f.groups.unshift({
              id: nextId('g'),
              type: 'Public',
              creatorId: f.session.refId,
              builderId: v.builderId,
              projectId: v.projectId,
              regular: v.price,
              counts: {
                interested: 0,
                verified: 0,
                accepted: 0,
                bookingReq: 0,
                confirmed: 0,
              },
              status: p.publish ? 'Open' : 'Draft',
              created: '2026-11-22',
              members: [],
              feed: [],
              desc: p.desc || 'Builder group offer',
              ...p,
            }),
              o(f, m(f), 'Created group offer', p.name),
              p.publish && l(f, 'admin', 'tag', 'New group offer published', p.name, ['a-offers']));
          }
        }),
          s(N ? 'Group offer updated' : p.publish ? 'Group offer published' : 'Saved as draft'));
      },
      confirmOffer(p) {
        (i((N) => {
          let f = N.groups.find((g) => g.id === p),
            v = reachedTierIndex(f);
          for (let g = 0; g <= v; g++) f.tiers[g].approved = true;
          ((f.status = 'Offer confirmed'),
            f.feed.unshift({
              id: nextId('f'),
              type: 'offer',
              who: N.builders.find((g) => g.id === f.builderId).name,
              text: `Offer confirmed: \u20B9${(f.tiers[v].price / 1e5).toFixed(1)} L per unit for accepting verified buyers.`,
              when: 'Just now',
            }),
            l(N, 'buyer', 'check', 'Builder approved the group offer', f.name, ['group', p]),
            o(N, m(N), 'Confirmed group offer', f.name));
        }),
          s('Offer confirmed and members notified'));
      },
      approveTier(p, N) {
        i((f) => {
          let v = f.groups.find((g) => g.id === p);
          v.tiers[N].approved = !v.tiers[N].approved;
        });
      },
      builderPost(p, N) {
        (i((f) => {
          let v = f.groups.find((g) => g.id === p);
          (v.feed.unshift({
            id: nextId('f'),
            type: 'builder',
            who: f.builders.find((g) => g.id === v.builderId).name,
            text: N,
            when: 'Just now',
          }),
            l(f, 'buyer', 'chat', 'Builder posted a group update', v.name, ['group', p]));
        }),
          s('Update posted to group'));
      },
      setGroupStatus(p, N) {
        (i((f) => {
          let v = f.groups.find((g) => g.id === p);
          ((v.status = N), o(f, m(f), 'Group status \u2192 ' + N, v.name));
        }),
          s('Group marked ' + N.toLowerCase()));
      },
      advanceBooking(p) {
        (i((N) => {
          let f = N.bookings.find((v) => v.id === p);
          if (
            (f.step === 0
              ? ((f.step = 1), (f.status = 'Agreement pending'))
              : f.step === 1 && ((f.step = 2), (f.status = 'Confirmed')),
            f.step === 2)
          ) {
            let v = N.groups.find((g) => g.id === f.groupId);
            v && v.counts.confirmed++;
          }
          (l(N, 'buyer', 'file', 'Booking status changed', `Unit ${f.unit}: ${f.status}`, [
            'bookings',
          ]),
            o(N, m(N), 'Booking advanced', f.unit + ' \u2192 ' + f.status));
        }),
          s('Booking updated'));
      },
      verifyBuilder(p, N) {
        (i((f) => {
          let v = f.builders.find((g) => g.id === p);
          ((v.verification = N),
            N === 'Approved' && (v.status = 'Active'),
            o(f, m(f), 'Builder verification \u2192 ' + N, v.name));
        }),
          s(`Builder ${N === 'Approved' ? 'approved' : N.toLowerCase()}`));
      },
      setListing(p, N) {
        (i((f) => {
          let v = f.properties.find((g) => g.id === p);
          ((v.listingStatus = N),
            o(f, m(f), N + ' listing', v.title),
            l(
              f,
              'builder',
              N === 'Published' ? 'check' : 'alert',
              `Listing ${N.toLowerCase()}`,
              v.title,
              ['b-projects'],
            ));
        }),
          s(N === 'Published' ? 'Listing approved and published' : 'Listing ' + N.toLowerCase()));
      },
      setProject(p, N) {
        (i((f) => {
          let v = f.projects.find((g) => g.id === p);
          ((v.status = N), o(f, m(f), 'Project \u2192 ' + N, v.name));
        }),
          s('Project ' + N.toLowerCase()));
      },
      setUser(p, N, f) {
        (i((v) => {
          let g = v[p].find((S) => S.id === N);
          ((g.status = f), o(v, m(v), 'Account \u2192 ' + f, g.name));
        }),
          s('Account ' + f.toLowerCase()));
      },
      flagGroup(p, N) {
        (i((f) => {
          let v = f.groups.find((g) => g.id === p);
          ((v.flagged = N), o(f, m(f), N ? 'Flagged group' : 'Unflagged group', v.name));
        }),
          s(N ? 'Campaign flagged for review' : 'Flag removed', N ? 'err' : 'ok'));
      },
      approveGroup(p) {
        (i((N) => {
          let f = N.groups.find((v) => v.id === p);
          ((f.adminApproved = true),
            f.status === 'Draft' && (f.status = 'Open'),
            o(N, m(N), 'Approved group campaign', f.name));
        }),
          s('Group campaign approved'));
      },
      setComplaint(p, N) {
        (i((f) => {
          ((f.complaints.find((v) => v.id === p).status = N),
            o(f, m(f), 'Complaint \u2192 ' + N, p));
        }),
          s('Complaint ' + N.toLowerCase()));
      },
      toggleCategory(p) {
        i((N) => {
          let f = N.categories.find((v) => v.id === p);
          f.enabled = !f.enabled;
        });
      },
      addCategory(p) {
        (i((N) => {
          N.categories.push({
            id: p,
            icon: 'layers',
            kind: 'building',
            group: 'Commercial',
            enabled: true,
          });
        }),
          s('Category added'));
      },
      setSetting(p, N) {
        i((f) => {
          ((f.settings[p] = N), o(f, m(f), 'Updated platform setting', p + ' \u2192 ' + N));
        });
      },
      adoptGuestHome(p) {
        i((f) => {
          f.guestHome = p;
        });
      },
      adoptMemberships(ids) {
        i((f) => {
          if (!f.session || !f.session.fromApi || f.session.role !== 'buyer') return;
          let next = {};
          (ids || []).forEach((id) => {
            next[id] = true;
          });
          f.joinedBy[f.session.refId] = next;
        });
      },
      adoptAcceptances(ids) {
        i((f) => {
          if (!f.session || !f.session.fromApi || f.session.role !== 'buyer') return;
          let next = {};
          (ids || []).forEach((id) => {
            next[id] = true;
          });
          f.acceptedBy[f.session.refId] = next;
        });
      },
      markAccepted(id) {
        i((f) => {
          if (!f.session || !f.session.fromApi || f.session.role !== 'buyer') return;
          let next = { ...(f.acceptedBy[f.session.refId] || {}) };
          next[id] = true;
          f.acceptedBy[f.session.refId] = next;
        });
      },
      adoptBookings(rows) {
        i((f) => {
          if (!f.session || !f.session.fromApi || f.session.role !== 'buyer') return;
          let mine = f.session.refId;
          f.bookings = f.bookings.filter((row) => row.buyerId !== mine).concat(rows || []);
        });
      },
      rememberGroupStatus(id, status) {
        i((f) => {
          let home = f.guestHome;
          if (!home || !home.groups || !home.groups[id] || !status) return;
          home.groups[id] = { ...home.groups[id], status };
        });
      },
    },
    guestRow = (kind, id) => {
      let bag = t.guestHome && t.guestHome[kind];
      return bag ? bag[id] : undefined;
    },
    preferGuest = (kind, rows, id) => {
      let row = guestRow(kind, id),
        seed = rows.find((N) => N.id === id);
      return row ? { ...seed, ...row } : seed;
    },
    c = {
      prop: (p) => preferGuest('properties', t.properties, p),
      proj: (p) => preferGuest('projects', t.projects, p),
      builder: (p) => preferGuest('builders', t.builders, p),
      group: (p) => preferGuest('groups', t.groups, p),
      buyer: (p) => t.buyers.find((N) => N.id === p),
      me: () =>
        t.session &&
        (t.session.fromApi
          ? t.session
          : t.session.role === 'buyer'
            ? t.buyers.find((p) => p.id === t.session.refId)
            : t.session.role === 'builder'
              ? t.builders.find((p) => p.id === t.session.refId)
              : {
                  name: t.session.name,
                }),
      publicProps: () => t.properties.filter((p) => p.listingStatus === 'Published'),
    },
    w = ((x = t.session) == null ? void 0 : x.role) === 'buyer',
    C = {
      ...t,
      joined: w ? t.joinedBy[t.session.refId] || {} : {},
      accepted: w ? t.acceptedBy[t.session.refId] || {} : {},
    };
  useEffect(() => {
    let live = true;
    getAccount()
      .then((account) => {
        if (!live || !account) return;
        i((state) => {
          state.session = toSession(account);
          if (account.role === 'buyer') state.recent = [];
        });
        if (account.role === 'builder' || account.role === 'admin') {
          loadInboxNotes(i, account.role);
          return;
        }
        if (account.role !== 'buyer') return;
        loadInboxNotes(i, 'buyer');
        getSaved()
          .then((ids) => {
            if (!live || !ids) return;
            i((state) => {
              state.favs = ids;
            });
          })
          .catch(() => undefined);
        getCompare()
          .then((ids) => {
            if (!live || !ids) return;
            i((state) => {
              state.compare = ids;
            });
          })
          .catch(() => undefined);
        getVisits()
          .then((rows) => {
            if (!live || !rows) return;
            i((state) => {
              state.visits = accountVisits(rows, `api-${account.id}`);
            });
          })
          .catch(() => {
            if (!live) return;
            i((state) => {
              state.visits = [];
            });
          });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [i]);
  return (
    <AppContext.Provider
      value={{
        s: C,
        a: h,
        sel: c,
        toast: s,
        toasts: r,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
