import { useEffect, useState } from 'react';
import { api } from '../api';
import { Icon } from './icons';

/* ---------- small helpers ---------- */
export const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
export const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const todayIndex = () => (new Date().getDay() + 6) % 7; // Monday = 0

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function prettyDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  const t = new Date(today() + 'T00:00:00');
  const diff = Math.round((t - d) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

/* ---------- toasts (confirm an action) ---------- */
export function toast(message, type = 'ok') {
  window.dispatchEvent(new CustomEvent('toast', { detail: { message, type } }));
}

export function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const on = (e) => {
      const id = Date.now() + Math.random();
      setItems((l) => [...l, { id, ...e.detail }]);
      setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 4200);
    };
    window.addEventListener('toast', on);
    return () => window.removeEventListener('toast', on);
  }, []);
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={'toast ' + t.type}>
          <Icon name={t.type === 'error' ? 'x' : 'check'} size={18} />
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- data hooks ---------- */
export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

// Loads a list endpoint ({data, pagination}) again whenever the params change.
export function useList(path, params) {
  const [state, setState] = useState({ rows: [], pagination: null, loading: true, error: '' });
  const [tick, setTick] = useState(0);
  const key = JSON.stringify(params);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    api(path, { params })
      .then((d) => live && setState({ rows: d.data, pagination: d.pagination, loading: false, error: '' }))
      .catch((e) => live && setState((s) => ({ ...s, loading: false, error: e.message })));
    return () => {
      live = false;
    };
  }, [path, key, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}

// The person's own habits, for dropdowns.
export function useMyHabits() {
  const [habits, setHabits] = useState([]);
  useEffect(() => {
    api('habits.php', { params: { per_page: 50 } })
      .then((d) => setHabits(d.data))
      .catch(() => {});
  }, []);
  return habits;
}

// Shared submit logic for the add/edit forms.
export function useSubmit(action, onDone) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onDone(await action());
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return { error, busy, submit };
}

/* ---------- the string of lights (the signature element) ---------- */
export function Bulb({ lit, today: isToday, future, letter, delay }) {
  const cls = 'bulb' + (lit ? ' lit' : '') + (isToday ? ' today' : '') + (future ? ' future' : '');
  return (
    <div className={cls} style={delay != null ? { '--d': delay + 'ms' } : undefined}>
      <span className="stem" />
      <span className="glass" />
      {letter && <small>{letter}</small>}
    </div>
  );
}

// week = array of 7 booleans (Monday first). sag = how far the wire hangs in px.
export function Wire({ week = [], sag = 0, big = false, animate = false, plain = false }) {
  const t = todayIndex();
  const H = sag + 18;
  const c = sag ? (200 * sag) / H : 0;
  const count = week.filter(Boolean).length;
  return (
    <div className={'wire' + (big ? ' big' : '') + (animate ? ' animate' : '')}>
      <svg className="wire-line" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ height: H }} aria-hidden="true">
        <path d={`M0 0 Q50 ${c} 100 0`} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="wire-bulbs" role="img" aria-label={`${count} of 7 days lit this week`}>
        {LETTERS.map((l, i) => {
          const u = (i + 0.5) / 7;
          return (
            <div className="slot" key={i} style={{ marginTop: 4 * sag * u * (1 - u) }}>
              <Bulb
                lit={!!week[i]}
                today={!plain && i === t}
                future={!plain && i > t}
                letter={plain ? null : l}
                delay={animate ? 350 + i * 230 : null}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- layout pieces ---------- */
export function PageHead({ title, sub, children }) {
  return (
    <div className="pagehead">
      <div>
        <h1>{title}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="search">
      <Icon name="search" size={18} />
      <input type="search" value={value} onChange={onChange} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

// options = [[value, label], ...]
export function Segmented({ options, value, onChange }) {
  return (
    <div className="seg" role="group">
      {options.map(([v, label]) => (
        <button key={v} type="button" className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon = 'bulb', title, text, children }) {
  return (
    <div className="empty">
      <Icon name={icon} size={30} />
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export function Loading({ n = 3 }) {
  return (
    <div className="rows" aria-busy="true" aria-label="Loading">
      {Array.from({ length: n }, (_, i) => (
        <div className="skeleton" key={i} />
      ))}
    </div>
  );
}

export function Alert({ type = 'error', children }) {
  if (!children) return null;
  return (
    <div className={'alert ' + type} role="alert">
      {children}
    </div>
  );
}

// Appears only when there is more than one page (20 records per page).
export function Pager({ pagination, onPage }) {
  if (!pagination || (pagination.total_pages <= 1 && pagination.page <= 1)) return null;
  const { page, total_pages, total } = pagination;
  return (
    <div className="pager">
      <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span>
        Page {page} of {total_pages}, {total} records
      </span>
      <button className="btn" disabled={page >= total_pages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="row between">
          <h2>{title}</h2>
          <IconButton icon="x" label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}

// Delete confirmation: const [ask, confirmUI] = useConfirm(); ask('Delete X?', 'Delete habit', doIt)
export function useConfirm() {
  const [st, setSt] = useState(null);
  const ask = (title, message, yes, onYes) => setSt({ title, message, yes, onYes });
  const ui = st && (
    <Modal title={st.title} onClose={() => setSt(null)}>
      <p className="confirm-text">{st.message}</p>
      <div className="row gap end">
        <button className="btn" onClick={() => setSt(null)}>
          Cancel
        </button>
        <button
          className="btn danger-solid"
          onClick={async () => {
            const f = st.onYes;
            setSt(null);
            await f();
          }}
        >
          {st.yes}
        </button>
      </div>
    </Modal>
  );
  return [ask, ui];
}

export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

// 1 to 7 buttons
export function DaysPicker({ value, onChange }) {
  return (
    <div className="days-pick" role="radiogroup" aria-label="Days per week">
      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={n === value} className={n === value ? 'on' : ''} onClick={() => onChange(n)}>
          {n}
        </button>
      ))}
    </div>
  );
}

export function IconButton({ icon, label, onClick, danger = false }) {
  return (
    <button type="button" className={'icon-btn' + (danger ? ' danger' : '')} onClick={onClick} aria-label={label} title={label}>
      <Icon name={icon} size={18} />
    </button>
  );
}

export function Toggle({ on, onClick, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={'switch' + (on ? ' on' : '')} onClick={onClick}>
      <span />
    </button>
  );
}

export function Avatar({ name }) {
  return <span className="avatar">{initials(name)}</span>;
}