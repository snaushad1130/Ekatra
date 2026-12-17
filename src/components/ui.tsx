// @ts-nocheck
// Shared UI primitives, formatters and illustrations.
import { createContext, useContext, useRef, useState } from 'react';
import { buildingPhoto } from '../data/photos';
export const formatINR = (e) => '\u20B9' + Math.round(e).toLocaleString('en-IN');
export const formatPrice = (e) =>
  e >= 1e7
    ? '\u20B9' + (e / 1e7).toFixed(e % 1e7 === 0 ? 0 : 2).replace(/\.?0+$/, '') + ' Cr'
    : e >= 1e5
      ? '\u20B9' + (e / 1e5).toFixed(e % 1e5 === 0 ? 0 : 1).replace(/\.0$/, '') + ' L'
      : formatINR(e);
export const formatDate = (e) =>
  new Date(e).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
export const daysUntil = (e) => Math.ceil((new Date(e) - new Date('2026-11-22')) / 864e5);
export const cx = (...e) => e.filter(Boolean).join(' ');
export const LayoutContext = createContext({
  mobile: false,
});
export const useIsMobile = () => useContext(LayoutContext).mobile;
const ICON_PATHS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3',
  users:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  heart:
    'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  building:
    'M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  pin: 'M12 22s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  cal: 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM16 2v4M8 2v4M3 10h18',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  chart: 'M3 3v18h18M7 15l4-4 3 3 6-6',
  bars: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  check: 'M20 6 9 17l-5-5',
  x: 'M18 6 6 18M6 6l12 12',
  plus: 'M12 5v14M5 12h14',
  right: 'm9 18 6-6-6-6',
  left: 'm15 18-6-6 6-6',
  down: 'm6 9 6 6 6-6',
  filter: 'M22 3H2l8 9.5V19l4 2v-8.5z',
  share: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13',
  copy: 'M9 9h11v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
  phone:
    'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z',
  chat: 'M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7A8.4 8.4 0 0 1 12.5 3 8.5 8.5 0 0 1 21 11.5z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  shieldok: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  menu: 'M3 6h18M3 12h18M3 18h18',
  columns: 'M12 3v18M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  tag: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8zM7 7h.01',
  star: 'm12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  flag: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7',
  ban: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM4.9 4.9l14.2 14.2',
  lock: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM7 11V7a5 5 0 0 1 10 0v4',
  image:
    'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21',
  video: 'M23 7l-7 5 7 5zM3 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
  layers: 'm12 2 10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5',
  inbox:
    'M22 12h-6l-2 3h-4l-2-3H2M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z',
  trend: 'M23 6l-9.5 9.5-5-5L1 18M17 6h6v6',
  alert:
    'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
  edit: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z',
  trash: 'M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4h6v2',
  bed: 'M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9',
  bath: 'M4 12h16a1 1 0 0 1 1 1v3a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-3a1 1 0 0 1 1-1zM6 12V5a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2',
  area: 'M3 3h18v18H3zM3 9h18M9 21V9',
  key: 'M21 2l-2 2m-7.6 7.6a5.5 5.5 0 1 1-7.8 7.8 5.5 5.5 0 0 1 7.8-7.8zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4',
  sparkle: 'M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  globe:
    'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 4 10 15 15 0 0 1-4 10 15 15 0 0 1-4-10 15 15 0 0 1 4-10z',
  monitor: 'M3 4h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 21h8M12 17v4',
  mobile: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 18h.01',
  wallet: 'M20 7H5a2 2 0 0 1 0-4h13v4M3 5v14a2 2 0 0 0 2 2h15V7M16 14h.01',
  dots: 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM19 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  send: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  play: 'M5 3l14 9-14 9z',
};
export const Icon = ({ n, s = 18, c, w = 1.8, fill: a, style: i }) => (
  <svg
    width={s}
    height={s}
    viewBox="0 0 24 24"
    fill={a || 'none'}
    stroke={c || 'currentColor'}
    strokeWidth={w}
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{
      flexShrink: 0,
      ...i,
    }}
    aria-hidden="true"
  >
    <path d={ICON_PATHS[n] || ICON_PATHS.info} />
  </svg>
);
export const GoogleIcon = ({ s = 18 }) => (
  <svg width={s} height={s} viewBox="0 0 48 48" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.7 17.7 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"
    />
    <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.8-6a24 24 0 0 0 0 21.4z" />
    <path
      fill="#34A853"
      d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.8 6C6.6 42.6 14.6 48 24 48z"
    />
  </svg>
);
export const Button = ({
  v = 'primary',
  size,
  icon,
  iconR,
  children,
  className: i,
  block,
  ...o
}) => (
  <button className={cx('btn', 'btn-' + v, size && 'btn-' + size, block && 'btn-block', i)} {...o}>
    {icon && <Icon n={icon} s={size === 'sm' ? 15 : 17} />}
    {children}
    {iconR && <Icon n={iconR} s={16} />}
  </button>
);
export const IconButton = ({ n: e, label, onClick: n, active, className: a, badge }) => (
  <button
    className={cx('iconbtn', active && 'active', a)}
    onClick={n}
    aria-label={label}
    title={label}
  >
    <Icon n={e} s={19} fill={active && e === 'heart' ? 'currentColor' : void 0} />
    {badge ? <span className="dot-badge">{badge}</span> : null}
  </button>
);
const STATUS_TONES = {
  Draft: 'grey',
  Open: 'blue',
  'Interest received': 'blue',
  'Minimum target reached': 'emerald',
  'Offer pending builder confirmation': 'amber',
  'Offer confirmed': 'emerald',
  'Booking in progress': 'navy',
  Completed: 'emerald',
  Expired: 'grey',
  Cancelled: 'red',
  Approved: 'emerald',
  Published: 'emerald',
  Verified: 'emerald',
  Confirmed: 'emerald',
  Active: 'emerald',
  Resolved: 'emerald',
  Success: 'emerald',
  Accepted: 'emerald',
  Uploaded: 'emerald',
  Pending: 'amber',
  'Pending approval': 'amber',
  'Under review': 'amber',
  Submitted: 'blue',
  Requested: 'amber',
  'In review': 'amber',
  'Pending verification': 'amber',
  'Awaiting builder': 'amber',
  'Token pending': 'amber',
  New: 'blue',
  Contacted: 'blue',
  'Follow-up': 'amber',
  'Open ticket': 'amber',
  Investigating: 'amber',
  Rescheduled: 'blue',
  Rejected: 'red',
  Suspended: 'red',
  Deactivated: 'red',
  Flagged: 'red',
  Failed: 'red',
  Escalated: 'red',
  'Not submitted': 'grey',
  'Additional information required': 'amber',
  Closed: 'grey',
  Lost: 'grey',
  Refunded: 'grey',
  Public: 'blue',
  Private: 'navy',
  'Friends & family': 'gold',
  'RERA registered': 'emerald',
  'Ready to move': 'emerald',
  'Under construction': 'gold',
};
export const Badge = ({ children, tone, icon, className: r }) => (
  <span className={cx('badge', 'tone-' + (tone || STATUS_TONES[children] || 'grey'), r)}>
    {icon && <Icon n={icon} s={12} w={2.2} />}
    {children}
  </span>
);
export const Card = ({ children, className: t, pad = true, onClick: r, style: a }) => (
  <div className={cx('card', pad && 'card-pad', r && 'card-click', t)} onClick={r} style={a}>
    {children}
  </div>
);
export const SectionHead = ({ title, sub, action, eyebrow }) => (
  <div className="section-head">
    <div>
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <h2>{title}</h2>
      {sub && <p className="muted">{sub}</p>}
    </div>
    {action}
  </div>
);
export const PageHead = ({ title, sub, crumbs, actions, go }) => {
  let i = useIsMobile();
  return (
    <div className="page-head">
      {!i && crumbs && (
        <div className="crumbs">
          {crumbs.map((s, o) => (
            <span key={o}>
              {o > 0 && <Icon n="right" s={13} />}
              {s.to ? <a onClick={() => go(s.to, s.params)}>{s.label}</a> : <b>{s.label}</b>}
            </span>
          ))}
        </div>
      )}
      <div className="page-head-row">
        <div>
          <h1>{title}</h1>
          {sub && <p className="muted">{sub}</p>}
        </div>
        {actions && <div className="row gap8 wrap">{actions}</div>}
      </div>
    </div>
  );
};
export const Field = ({ label: e, error, hint, children, req }) => (
  <label className={cx('field', error && 'has-error')}>
    {e && (
      <span className="field-label">
        {e}
        {req && <i className="req">*</i>}
      </span>
    )}
    {children}
    {error ? (
      <span className="field-err">
        <Icon n="alert" s={13} />
        {error}
      </span>
    ) : hint ? (
      <span className="field-hint">{hint}</span>
    ) : null}
  </label>
);
export const Input = ({ label: e, error: t, hint: n, req: r, ...a }) => (
  <Field label={e} error={t} hint={n} req={r}>
    <input className="input" {...a} />
  </Field>
);
export const Textarea = ({ label: e, error: t, hint: n, req: r, ...a }) => (
  <Field label={e} error={t} hint={n} req={r}>
    <textarea className="input" rows={3} {...a} />
  </Field>
);
export const Select = ({ label: e, options, error: n, hint: r, req: a, ...i }) => (
  <Field label={e} error={n} hint={r} req={a}>
    <select className="input" {...i}>
      {options.map((s) =>
        typeof s == 'string' ? (
          <option key={s} value={s}>
            {s}
          </option>
        ) : (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ),
      )}
    </select>
  </Field>
);
export const Toggle = ({ on, onChange, label }) => (
  <button
    type="button"
    className={cx('toggle', on && 'on')}
    onClick={() => onChange(!on)}
    role="switch"
    aria-checked={on}
  >
    <span />
    <em>{label}</em>
  </button>
);
export const Chips = ({ options, value, onChange, multi }) => (
  <div className="chips">
    {options.map((a) => {
      let i = typeof a == 'string' ? a : a.value,
        s = typeof a == 'string' ? a : a.label,
        o = multi ? value.includes(i) : value === i;
      return (
        <button
          key={i}
          type="button"
          className={cx('chip', o && 'on')}
          onClick={() =>
            onChange(
              multi
                ? o
                  ? value.filter((l) => l !== i)
                  : [...value, i]
                : o && !a.required
                  ? ''
                  : i,
            )
          }
        >
          {s}
        </button>
      );
    })}
  </div>
);
export const Tabs = ({ tabs, value, onChange }) => (
  <div className="tabs" role="tablist">
    {tabs.map((r) => {
      let a = typeof r == 'string' ? r : r.value,
        i = typeof r == 'string' ? r : r.label;
      return (
        <button
          key={a}
          role="tab"
          aria-selected={value === a}
          className={cx('tab', value === a && 'on')}
          onClick={() => onChange(a)}
        >
          {i}
          {r.count != null && <span className="tab-count">{r.count}</span>}
        </button>
      );
    })}
  </div>
);
export const ProgressBar = ({ value, max, tone = 'emerald', marks, h = 8 }) => (
  <div
    className="progress"
    style={{
      height: h,
    }}
  >
    <div
      className={'progress-fill bg-' + tone}
      style={{
        width: Math.min(100, (value / max) * 100) + '%',
      }}
    />
    {marks &&
      marks.map((i) => (
        <span
          key={i}
          className={cx('progress-mark', value >= i && 'hit')}
          style={{
            left: (i / max) * 100 + '%',
          }}
        />
      ))}
  </div>
);
export const StatCard = ({ label, value, sub, icon, tone = 'navy', trend }) => (
  <div className="stat card card-pad">
    <div className="row between">
      <span className="stat-label">{label}</span>
      {icon && (
        <span className={'stat-ic ic-' + tone}>
          <Icon n={icon} s={17} />
        </span>
      )}
    </div>
    <div className="stat-value">{value}</div>
    {(sub || trend) && (
      <div className="stat-sub">
        {trend && (
          <span className={trend > 0 ? 'up' : 'dn'}>
            {trend > 0 ? '\u25B2' : '\u25BC'} {Math.abs(trend)}%
          </span>
        )}{' '}
        {sub}
      </div>
    )}
  </div>
);
export const EmptyState = ({ icon = 'inbox', title, sub, action }) => (
  <div className="empty">
    <span className="empty-ic">
      <Icon n={icon} s={26} />
    </span>
    <h3>{title}</h3>
    {sub && <p className="muted">{sub}</p>}
    {action}
  </div>
);
export const Avatar = ({ name, size = 34, tone }) => {
  let r = name
      .split(' ')
      .map((i) => i[0])
      .slice(0, 2)
      .join(''),
    a = [...name].reduce((i, s) => i + s.charCodeAt(0), 0) % 5;
  return (
    <span
      className={'avatar av' + (tone != null ? tone : a)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
      }}
    >
      {r}
    </span>
  );
};
export const Notice = ({ tone = 'info', icon, children, title }) => (
  <div className={'notice notice-' + tone}>
    <Icon n={icon || (tone === 'warn' ? 'alert' : tone === 'ok' ? 'check' : 'info')} s={17} />
    <div>
      {title && <b>{title}</b>}
      {children}
    </div>
  </div>
);
export const Steps = ({ steps, current }) => (
  <div className="steps">
    {steps.map((n, r) => (
      <div key={n} className={cx('step', r < current && 'done', r === current && 'cur')}>
        <span className="step-n">{r < current ? <Icon n="check" s={13} w={2.6} /> : r + 1}</span>
        <span className="step-l">{n}</span>
      </div>
    ))}
  </div>
);
export const Spinner = () => <span className="spinner" aria-label="Loading" />;
export const Skeleton = ({ h = 16, w = '100%', r = 6 }) => (
  <span
    className="skeleton"
    style={{
      height: h,
      width: w,
      borderRadius: r,
    }}
  />
);
export const Modal = ({ open, onClose, title, children, footer, wide, sub }) => {
  let o = useIsMobile();
  return open ? (
    <div
      className={cx('overlay', o && 'overlay-sheet')}
      onMouseDown={(l) => l.target === l.currentTarget && onClose()}
    >
      <div
        className={cx(o ? 'sheet' : 'modal', wide && 'modal-wide')}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {o && <span className="sheet-grip" />}
        <div className="modal-head">
          <div>
            <h3>{title}</h3>
            {sub && <p className="muted small">{sub}</p>}
          </div>
          <IconButton n="x" label="Close" onClick={onClose} />
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  ) : null;
};
export const ConfirmDialog = ({
  open: e,
  title: t,
  body,
  confirmLabel = 'Confirm',
  tone = 'primary',
  onConfirm,
  onClose: s,
}) => (
  <Modal
    open={e}
    onClose={s}
    title={t}
    footer={
      <>
        <Button v="ghost" onClick={s}>
          Cancel
        </Button>
        <Button
          v={tone}
          onClick={() => {
            (onConfirm(), s());
          }}
        >
          {confirmLabel}
        </Button>
      </>
    }
  >
    <p className="muted">{body}</p>
  </Modal>
);
export const DataTable = ({ cols, rows, onRow, empty, mobileCard }) => {
  let i = useIsMobile();
  return rows.length ? (
    i ? (
      <div className="mlist">
        {rows.map((s, o) => (
          <div key={s.id || o} className="mlist-item" onClick={onRow ? () => onRow(s) : void 0}>
            {mobileCard
              ? mobileCard(s)
              : cols.slice(0, 4).map((l, m) => (
                  <div key={m} className={m === 0 ? 'mlist-title' : 'mlist-row'}>
                    {m > 0 && <span className="muted">{l.label}</span>}
                    <span>{l.render ? l.render(s) : s[l.key]}</span>
                  </div>
                ))}
          </div>
        ))}
      </div>
    ) : (
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {cols.map((s, o) => (
                <th
                  key={o}
                  style={{
                    width: s.w,
                    textAlign: s.right ? 'right' : void 0,
                  }}
                >
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s, o) => (
              <tr
                key={s.id || o}
                onClick={onRow ? () => onRow(s) : void 0}
                className={onRow ? 'clickable' : ''}
              >
                {cols.map((l, m) => (
                  <td
                    key={m}
                    style={{
                      textAlign: l.right ? 'right' : void 0,
                    }}
                  >
                    {l.render ? l.render(s) : s[l.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  ) : (
    <EmptyState title={empty || 'Nothing here yet'} sub="Try changing your filters." />
  );
};
export const BarChart = ({ data, h = 180, color = 'var(--navy)', fmt = (i) => i, label }) => {
  let [i, s] = useState(null),
    o = Math.max(...data.map((m) => m.v)) * 1.15 || 1,
    l = 100 / data.length;
  return (
    <div
      className="chart"
      style={{
        height: h + 28,
      }}
      aria-label={label}
    >
      <div
        className="chart-plot"
        style={{
          height: h,
        }}
      >
        {[0.25, 0.5, 0.75].map((m) => (
          <span
            key={m}
            className="gridline"
            style={{
              bottom: m * 100 + '%',
            }}
          />
        ))}
        {data.map((m, h) => (
          <div
            key={h}
            className="bar-col"
            style={{
              left: h * l + '%',
              width: l + '%',
            }}
            onMouseEnter={() => s(h)}
            onMouseLeave={() => s(null)}
          >
            <div
              className="bar"
              style={{
                height: (m.v / o) * 100 + '%',
                background: color,
                opacity: i == null || i === h ? 1 : 0.45,
              }}
            />
            {i === h && (
              <div
                className="tip"
                style={{
                  bottom: (m.v / o) * 100 + '%',
                }}
              >
                <b>{fmt(m.v)}</b>
                <span>{m.l}</span>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="chart-x">
        {data.map((m, h) => (
          <span
            key={h}
            style={{
              width: l + '%',
            }}
          >
            {m.l}
          </span>
        ))}
      </div>
    </div>
  );
};
export const LineChart = ({ series, labels, h: n = 180, fmt = (a) => a }) => {
  let [a, i] = useState(null),
    s = series.flatMap((c) => c.data),
    o = Math.max(...s) * 1.15 || 1,
    l = labels.length,
    m = (c) => (c / (l - 1)) * 100,
    h = (c) => 100 - (c / o) * 100;
  return (
    <div
      className="chart"
      style={{
        height: n + 28 + (series.length > 1 ? 26 : 0),
      }}
    >
      {series.length > 1 && (
        <div className="legend">
          {series.map((c) => (
            <span key={c.name}>
              <i
                style={{
                  background: c.color,
                }}
              />
              {c.name}
            </span>
          ))}
        </div>
      )}
      <div
        className="chart-plot"
        style={{
          height: n,
        }}
        onMouseLeave={() => i(null)}
        onMouseMove={(c) => {
          let w = c.currentTarget.getBoundingClientRect();
          i(Math.round(((c.clientX - w.left) / w.width) * (l - 1)));
        }}
      >
        {[0.25, 0.5, 0.75].map((c) => (
          <span
            key={c}
            className="gridline"
            style={{
              bottom: c * 100 + '%',
            }}
          />
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="line-svg">
          {series.map((c) => (
            <polyline
              key={c.name}
              fill="none"
              stroke={c.color}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              points={c.data.map((w, C) => m(C) + ',' + h(w)).join(' ')}
            />
          ))}
          {a != null && (
            <line
              x1={m(a)}
              x2={m(a)}
              y1="0"
              y2="100"
              stroke="#C4B8A6"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
              strokeDasharray="3 3"
            />
          )}
        </svg>
        {a != null &&
          series.map((c) => (
            <span
              key={c.name}
              className="line-dot"
              style={{
                left: m(a) + '%',
                top: h(c.data[a]) + '%',
                borderColor: c.color,
              }}
            />
          ))}
        {a != null && (
          <div
            className="tip tip-line"
            style={{
              left: `clamp(60px, ${m(a)}%, calc(100% - 60px))`,
            }}
          >
            <span>{labels[a]}</span>
            {series.map((c) => (
              <b key={c.name}>
                <i
                  style={{
                    background: c.color,
                  }}
                />
                {c.name}
                {': '}
                {fmt(c.data[a])}
              </b>
            ))}
          </div>
        )}
      </div>
      <div className="chart-x">
        {labels.map((c, w) => (
          <span
            key={w}
            style={{
              width: 100 / l + '%',
            }}
          >
            {c}
          </span>
        ))}
      </div>
    </div>
  );
};
export const Funnel = ({ steps }) => {
  let t = steps[0].v || 1;
  return (
    <div className="funnel">
      {steps.map((n, r) => (
        <div key={n.l} className="funnel-row">
          <span className="funnel-l">{n.l}</span>
          <div className="funnel-bar">
            <div
              style={{
                width: Math.max(4, (n.v / t) * 100) + '%',
              }}
            />
          </div>
          <b className="funnel-v">{n.v}</b>
          <span className="funnel-p muted">
            {r ? (steps[r - 1].v ? Math.round((n.v / steps[r - 1].v) * 100) + '%' : '\u2014') : ''}
          </span>
        </div>
      ))}
    </div>
  );
};
const SKY_COLORS = {
  day: ['#CFE3F5', '#EEF4FA'],
  dusk: ['#2A3A5E', '#E8A87C'],
  dawn: ['#F6D8C2', '#FBF1E8'],
  night: ['#0B1F3A', '#33507A'],
  haze: ['#DCE6EE', '#F7F4EE'],
};
const seededRandom = (e) => {
  let t = e * 9301 + 49297;
  return () => (t = (t * 9301 + 49297) % 233280) / 233280;
};
export const PropertyArt = ({
  kind = 'apartment',
  seed = 1,
  view = 'ext',
  sky,
  className: a,
  style: i,
  label,
}) => {
  const photo = buildingPhoto(kind, view, sky, seed);
  if (photo)
    return (
      <div className={cx('pimg', a)} style={i} role="img" aria-label={label || kind + ' photograph'}>
        <img src={photo} alt="" className="pimg-photo" />
      </div>
    );
  let o = seededRandom(seed),
    l = sky || ['day', 'dusk', 'dawn', 'haze'][seed % 4],
    [m, h] = SKY_COLORS[l],
    c = l === 'dusk' || l === 'night',
    w = 'g' + seed + kind + view + l,
    C = ['#E9E4DA', '#D9DEE5', '#EDE7DD', '#CDD6E0'][seed % 4],
    x = c ? '#F3C979' : '#8FA9C4',
    p = null;
  if (view === 'interior')
    p = (
      <g>
        <rect width="400" height="250" fill="#EFE9E0" />
        <rect y="180" width="400" height="70" fill="#C9B79C" />
        <rect
          x="40"
          y="40"
          width="150"
          height="120"
          fill={`url(#${w})`}
          stroke="#fff"
          strokeWidth="6"
        />
        <line x1="115" y1="40" x2="115" y2="160" stroke="#fff" strokeWidth="4" />
        <rect x="215" y="135" width="150" height="45" rx="8" fill="#2D3E57" />
        <rect x="225" y="115" width="130" height="30" rx="10" fill="#3B4E6B" />
        <rect x="235" y="122" width="34" height="20" rx="5" fill="#B8893B" />
        <rect x="60" y="190" width="120" height="8" rx="3" fill="#8A7458" />
        <rect x="60" y="198" width="6" height="20" fill="#8A7458" />
        <rect x="174" y="198" width="6" height="20" fill="#8A7458" />
        <circle cx="330" cy="60" r="18" fill="#F7E6C0" />
        <line x1="330" y1="20" x2="330" y2="42" stroke="#555" />
        <rect x="380" y="90" width="4" height="90" fill="#6B8F71" />
        <circle cx="382" cy="85" r="16" fill="#6B8F71" />
      </g>
    );
  else if (view === 'pool')
    p = (
      <g>
        <rect y="150" width="400" height="100" fill="#E7E1D6" />
        <path d="M40 175 L360 175 L390 235 L10 235Z" fill="#4FA3C7" />
        <path d="M60 185 L340 185" stroke="#BFE3F1" strokeWidth="3" opacity=".7" />
        <path d="M40 205 L360 205" stroke="#BFE3F1" strokeWidth="2" opacity=".5" />
        {[0, 1, 2, 3].map((f) => (
          <rect
            key={f}
            x={50 + f * 85}
            y={60 + (f % 2) * 20}
            width="60"
            height={95 - (f % 2) * 20}
            fill={C}
            stroke="#B9B3A8"
          />
        ))}
        {[0, 1, 2, 3, 4, 5].map((f) => (
          <circle key={f} cx={20 + f * 75} cy="148" r="14" fill="#5E8B63" />
        ))}
      </g>
    );
  else if (view === 'plan')
    p = (
      <g>
        <rect width="400" height="250" fill="#F8FAFC" />
        <g fill="none" stroke="#0B1F3A" strokeWidth="3">
          <rect x="60" y="30" width="280" height="190" />
          <line x1="190" y1="30" x2="190" y2="140" />
          <line x1="60" y1="140" x2="250" y2="140" />
          <line x1="250" y1="140" x2="250" y2="220" />
          <line x1="270" y1="30" x2="270" y2="100" />
        </g>
        <g fontSize="11" fill="#64748B" fontFamily="Manrope, sans-serif">
          <text x="95" y="90">
            Master bed
          </text>
          <text x="210" y="70">
            Bed 2
          </text>
          <text x="285" y="70">
            Bath
          </text>
          <text x="120" y="185">
            Living / Dining
          </text>
          <text x="275" y="185">
            Kitchen
          </text>
          <text x="205" y="115">
            Bed 3
          </text>
        </g>
      </g>
    );
  else if (kind === 'apartment' || kind === 'flat') {
    let f = 3 + (seed % 2);
    p = (
      <g>
        {Array.from({
          length: f,
        }).map((v, g) => {
          let S = 62 + o() * 18,
            I = 30 + g * (330 / f) + o() * 10,
            R = 120 + o() * 80;
          return (
            <g key={g}>
              <rect x={I} y={215 - R} width={S} height={R} fill={g % 2 ? C : '#F4F1EC'} />
              <rect x={I - 3} y={215 - R - 6} width={S + 6} height="7" fill="#9AA5B1" />
              {Array.from({
                length: Math.floor(R / 16),
              }).map((M, U) => (
                <g key={U}>
                  {[0, 1, 2].map((z) => (
                    <rect
                      key={z}
                      x={I + 8 + z * ((S - 16) / 3)}
                      y={215 - R + 8 + U * 16}
                      width={(S - 16) / 3 - 5}
                      height="9"
                      fill={o() > (c ? 0.45 : 0.2) ? x : '#5C708A'}
                      opacity={c ? 0.95 : 0.8}
                    />
                  ))}
                  <rect
                    x={I + 4}
                    y={215 - R + 18 + U * 16}
                    width={S - 8}
                    height="1.5"
                    fill="#B9B3A8"
                  />
                </g>
              ))}
            </g>
          );
        })}
      </g>
    );
  } else
    kind === 'villa' || kind === 'house' || kind === 'farmhouse'
      ? (p = (
          <g>
            {[0, 1, 2].map((f) => {
              let v = 25 + f * 125,
                g = 110,
                S = 130 + (f % 2) * 10;
              return (
                <g key={f}>
                  <rect x={v} y={S} width={g} height={215 - S} fill={f === 1 ? '#F4F1EC' : C} />
                  <path
                    d={`M${v - 8} ${S} L${v + g / 2} ${S - 42} L${v + g + 8} ${S}Z`}
                    fill={kind === 'farmhouse' ? '#9C5B3B' : '#3B4A5E'}
                  />
                  <rect x={v + 14} y={S + 18} width="30" height="28" fill={x} opacity=".85" />
                  <rect x={v + 62} y={S + 18} width="30" height="28" fill={x} opacity=".85" />
                  <rect x={v + 42} y={S + 52} width="24" height={215 - S - 52} fill="#7A5A3C" />
                </g>
              );
            })}
            {[0, 1, 2, 3, 4, 5, 6].map((f) => (
              <circle
                key={f}
                cx={10 + f * 64}
                cy={212 - (f % 3) * 3}
                r={12 + (f % 2) * 5}
                fill="#5E8B63"
              />
            ))}
          </g>
        ))
      : kind === 'plot' || kind === 'commercial-plot'
        ? (p = (
            <g>
              <path d="M0 170 Q200 150 400 168 L400 250 L0 250Z" fill="#C8B48A" />
              <path
                d="M70 185 L330 180 L370 235 L30 240Z"
                fill="#D9C79F"
                stroke="#fff"
                strokeWidth="2"
                strokeDasharray="6 4"
              />
              {[
                [70, 185],
                [330, 180],
                [370, 235],
                [30, 240],
                [200, 182],
              ].map(([f, v], g) => (
                <rect key={g} x={f - 2} y={v - 14} width="4" height="14" fill="#F4F1EC" />
              ))}
              {[0, 1, 2, 3, 4, 5, 6, 7].map((f) => (
                <g key={f}>
                  <rect
                    x={15 + f * 52}
                    y={150 - (f % 3) * 4}
                    width="3"
                    height="18"
                    fill="#6B5135"
                  />
                  <circle cx={16 + f * 52} cy={146 - (f % 3) * 4} r={11} fill="#5E8B63" />
                </g>
              ))}
              <path d="M0 250 L180 205 L220 205 L120 250Z" fill="#8C8C8C" opacity=".6" />
            </g>
          ))
        : kind === 'agri' || kind === 'farm'
          ? (p = (
              <g>
                {Array.from({
                  length: 8,
                }).map((f, v) => (
                  <path
                    key={v}
                    d={`M0 ${160 + v * 12} Q200 ${150 + v * 13} 400 ${158 + v * 12} L400 ${170 + v * 12} Q200 ${162 + v * 13} 0 ${172 + v * 12}Z`}
                    fill={v % 2 ? '#7FA36B' : '#9BBB7E'}
                  />
                ))}
                <rect x="300" y="120" width="60" height="40" fill="#F4F1EC" />
                <path d="M292 120 L330 92 L368 120Z" fill="#9C5B3B" />
                <circle cx="60" cy="140" r="22" fill="#4E7A53" />
                <rect x="58" y="140" width="4" height="22" fill="#6B5135" />
              </g>
            ))
          : kind === 'office' || kind === 'building'
            ? (p = (
                <g>
                  <rect x="120" y="30" width="110" height="185" fill="#5C7896" />
                  <rect x="235" y="80" width="90" height="135" fill="#7E97B0" />
                  <rect x="60" y="110" width="60" height="105" fill={C} />
                  {Array.from({
                    length: 22,
                  }).map((f, v) => (
                    <rect
                      key={v}
                      x="124"
                      y={36 + v * 8}
                      width="102"
                      height="4"
                      fill={c ? '#F3C979' : '#A9C1D8'}
                      opacity=".7"
                    />
                  ))}
                  {Array.from({
                    length: 16,
                  }).map((f, v) => (
                    <rect
                      key={v}
                      x="239"
                      y={86 + v * 8}
                      width="82"
                      height="4"
                      fill={c ? '#F3C979' : '#C5D5E4'}
                      opacity=".6"
                    />
                  ))}
                </g>
              ))
            : kind === 'retail'
              ? (p = (
                  <g>
                    <rect x="20" y="110" width="360" height="105" fill={C} />
                    {[0, 1, 2, 3, 4].map((f) => (
                      <g key={f}>
                        <path
                          d={`M${28 + f * 71} 140 h64 l-6 16 h-52z`}
                          fill={['#0B1F3A', '#B8893B', '#0E9F6E', '#0B1F3A', '#B8893B'][f]}
                        />
                        <rect
                          x={34 + f * 71}
                          y="158"
                          width="52"
                          height="57"
                          fill={x}
                          opacity=".8"
                        />
                      </g>
                    ))}
                    <rect x="20" y="100" width="360" height="12" fill="#3B4A5E" />
                  </g>
                ))
              : (p = (
                  <g>
                    <rect x="40" y="120" width="320" height="95" fill="#C9CFD6" />
                    <path d="M30 120 L200 80 L370 120Z" fill="#8D99A6" />
                    {[0, 1, 2, 3].map((f) => (
                      <rect key={f} x={70 + f * 75} y="160" width="50" height="55" fill="#6E7B88" />
                    ))}
                    <rect y="215" width="400" height="35" fill="#9AA0A6" />
                  </g>
                ));
  let N = !['interior', 'plan'].includes(view);
  return (
    <div
      className={cx('pimg', a)}
      style={i}
      role="img"
      aria-label={label || `${kind} illustration`}
    >
      <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
        <defs>
          <linearGradient id={w} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={m} />
            <stop offset="1" stopColor={h} />
          </linearGradient>
        </defs>
        {N && (
          <>
            <rect width="400" height="250" fill={`url(#${w})`} />
            {c ? (
              <circle cx="330" cy="50" r="10" fill="#F7E6C0" opacity=".8" />
            ) : (
              <circle cx={60 + ((seed * 37) % 280)} cy="48" r="20" fill="#FFF6DD" opacity=".75" />
            )}
            <path
              d="M0 200 Q100 185 200 195 T400 190 L400 250 L0 250Z"
              fill={c ? '#1C2B45' : '#A9B8A0'}
              opacity=".55"
            />
          </>
        )}
        {p}
        {N && view !== 'pool' && (
          <rect y="215" width="400" height="35" fill={c ? '#1A2639' : '#7D8B76'} opacity=".55" />
        )}
      </svg>
    </div>
  );
};
export const Toasts = ({ items }) => (
  <div className="toasts">
    {items.map((t) => (
      <div key={t.id} className={'toast toast-' + (t.tone || 'ok')}>
        <Icon n={t.tone === 'err' ? 'alert' : t.tone === 'info' ? 'info' : 'check'} s={17} />
        {t.msg}
      </div>
    ))}
  </div>
);
export const OtpInput = ({ value: e, onChange: t }) => {
  let n = useRef([]),
    r = e.padEnd(6, ' ').split('');
  return (
    <div className="otp">
      {r.map((a, i) => (
        <input
          key={i}
          ref={(s) => (n.current[i] = s)}
          inputMode="numeric"
          maxLength={1}
          value={a.trim()}
          aria-label={'Digit ' + (i + 1)}
          onChange={(s) => {
            var m;
            let o = s.target.value.replace(/\D/g, '').slice(-1),
              l = e.padEnd(6, ' ').split('');
            ((l[i] = o || ' '),
              t(l.join('').trimEnd()),
              o && i < 5 && ((m = n.current[i + 1]) == null || m.focus()));
          }}
          onKeyDown={(s) => {
            var o;
            s.key === 'Backspace' &&
              !a.trim() &&
              i > 0 &&
              ((o = n.current[i - 1]) == null || o.focus());
          }}
        />
      ))}
    </div>
  );
};
