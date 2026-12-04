import { useEffect, useState } from 'react';
import { api } from '../api';
import { Icon } from './icons';
import {
  Alert, DaysPicker, Empty, Field, IconButton, Loading, Modal, PageHead, Pager, SearchBox, Segmented, Wire,
  greeting, toast, useConfirm, useDebounced, useList, useSubmit,
} from './ui';

const STATUSES = ['active', 'paused', 'archived'];
const FILTERS = [['', 'All'], ['active', 'Active'], ['paused', 'Paused'], ['archived', 'Archived']];

function streakMessage(n) {
  if (n === 1) return 'Streak started';
  if (n === 7) return 'A full week';
  if (n > 1 && n % 10 === 0) return `${n} days in a row`;
  return `${n}-day streak`;
}

function HabitForm({ habit, templates, onClose, onSaved }) {
  const [f, setF] = useState({
    name: habit?.name || '',
    description: habit?.description || '',
    target_days_per_week: habit?.target_days_per_week || 7,
    status: habit?.status || 'active',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const { error, busy, submit } = useSubmit(
    () => {
      const body = { ...f, target_days_per_week: Number(f.target_days_per_week) };
      return habit ? api('habits.php?id=' + habit.id, { method: 'PUT', body }) : api('habits.php', { method: 'POST', body });
    },
    () => onSaved(habit ? 'Habit saved' : 'Habit added')
  );

  return (
    <Modal title={habit ? 'Edit habit' : 'New habit'} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        {!habit && templates.length > 0 && (
          <div className="field">
            <span>Need an idea? Tap a suggestion</span>
            <div className="chips">
              {templates.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  className="chip"
                  onClick={() => setF({ ...f, name: t.name, description: t.description || '', target_days_per_week: t.suggested_target_days })}
                >
                  {t.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <Field label="Habit name">
          <input value={f.name} onChange={set('name')} maxLength={100} required />
        </Field>
        <Field label="Description (optional)">
          <input value={f.description} onChange={set('description')} maxLength={255} />
        </Field>
        <div className="field">
          <span>Days per week you want to do it</span>
          <DaysPicker value={Number(f.target_days_per_week)} onChange={(n) => setF({ ...f, target_days_per_week: n })} />
        </div>
        <Field label="Status">
          <select value={f.status} onChange={set('status')}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <div className="row gap end">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save habit'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Habits({ user }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { rows, pagination, loading, error, reload } = useList('habits.php', { q: dq, status, page });
  const [form, setForm] = useState(null); // null = closed, {} = new, habit = edit
  const [templates, setTemplates] = useState([]);
  const [flash, setFlash] = useState(0);
  const [ask, confirmUI] = useConfirm();

  useEffect(() => {
    api('templates.php', { params: { per_page: 50 } })
      .then((d) => setTemplates(d.data))
      .catch(() => {});
  }, []);

  async function checkIn(h) {
    try {
      const d = await api('checkins.php', { method: 'POST', body: { habit_id: h.id } });
      toast(`Checked in: ${h.name}. ${streakMessage(d.streak.current_streak)}.`);
      setFlash(h.id);
      setTimeout(() => setFlash(0), 1200);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function remove(h) {
    try {
      await api('habits.php?id=' + h.id, { method: 'DELETE' });
      toast('Habit deleted');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  // Header summary (based on the habits on this page)
  const active = rows.filter((h) => h.status === 'active');
  const done = active.filter((h) => h.checked_in_today).length;
  const anyWeek = Array.from({ length: 7 }, (_, i) => rows.some((h) => h.week?.[i]));
  const filtering = dq !== '' || status !== '';
  const first = (user?.name || '').split(' ')[0];

  let summary = 'Add a habit to start your first streak.';
  if (active.length > 0) summary = done === active.length ? 'Everything is checked in for today.' : `${active.length - done} left to check in today.`;

  return (
    <section>
      <div className="hero">
        <div className="hero-copy">
          <p className="hello">
            {greeting()}
            {first ? `, ${first}` : ''}
          </p>
          <h2>{active.length ? `${done} of ${active.length} habits done today` : 'No active habits yet'}</h2>
          <p>{summary}</p>
        </div>
        <Wire week={anyWeek} sag={22} big />
      </div>

      <PageHead title="Habits" sub="Check in once a day to keep each streak alive.">
        <button className="btn primary" onClick={() => setForm({})}>
          <Icon name="plus" size={18} /> New habit
        </button>
      </PageHead>

      <div className="toolbar">
        <SearchBox
          value={q}
          placeholder="Search habits"
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <Segmented
          options={FILTERS}
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        />
      </div>

      <Alert>{error}</Alert>
      {loading && <Loading />}
      {!loading && !error && rows.length === 0 && (
        <Empty
          title={filtering ? 'No habits match' : 'No habits yet'}
          text={filtering ? 'Try a different search or filter.' : 'Add one habit you want to do every day.'}
        >
          {!filtering && (
            <button className="btn primary" onClick={() => setForm({})}>
              Add habit
            </button>
          )}
        </Empty>
      )}

      {rows.length > 0 && (
        <ul className="rows">
          {rows.map((h) => (
            <li className={'hrow' + (flash === h.id ? ' flash' : '')} key={h.id}>
              <div className="hinfo">
                <div className="row gap wrap">
                  <h3>{h.name}</h3>
                  <span className={'tag ' + h.status}>{h.status}</span>
                </div>
                {h.description && <p className="muted">{h.description}</p>}
                <small className="muted">
                  This week: {h.checkins_this_week} of {h.target_days_per_week} days
                </small>
              </div>

              <div className="hwire">
                <Wire week={h.week} />
              </div>

              <div className="hstreak">
                <b>{h.current_streak}</b>
                <span>day streak</span>
                <small>Best: {h.longest_streak}</small>
              </div>

              <div className="hactions">
                {h.checked_in_today ? (
                  <button className="btn done" disabled>
                    <Icon name="check" size={18} /> Checked in
                  </button>
                ) : (
                  <button className="btn primary" onClick={() => checkIn(h)}>
                    Check in
                  </button>
                )}
                <IconButton icon="edit" label={`Edit ${h.name}`} onClick={() => setForm(h)} />
                <IconButton
                  icon="trash"
                  label={`Delete ${h.name}`}
                  danger
                  onClick={() => ask('Delete this habit?', `"${h.name}" and all of its check-ins and reminders will be deleted.`, 'Delete habit', () => remove(h))}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pager pagination={pagination} onPage={setPage} />
      {confirmUI}

      {form && (
        <HabitForm
          habit={form.id ? form : null}
          templates={templates}
          onClose={() => setForm(null)}
          onSaved={(msg) => {
            setForm(null);
            toast(msg);
            reload();
          }}
        />
      )}
    </section>
  );
}