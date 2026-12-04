import { useState } from 'react';
import { api } from '../api';
import { Icon } from './icons';
import { Alert, Empty, Field, IconButton, Loading, Modal, PageHead, Pager, prettyDate, today, toast, useConfirm, useList, useMyHabits, useSubmit } from './ui';

function CheckinForm({ checkin, habits, onClose, onSaved }) {
  const [f, setF] = useState({
    habit_id: checkin?.habit_id ?? habits[0]?.id ?? '',
    checkin_date: checkin?.checkin_date || today(),
    note: checkin?.note || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const { error, busy, submit } = useSubmit(
    () =>
      checkin
        ? api('checkins.php?id=' + checkin.id, { method: 'PUT', body: { checkin_date: f.checkin_date, note: f.note } })
        : api('checkins.php', { method: 'POST', body: { ...f, habit_id: Number(f.habit_id) } }),
    (d) => onSaved(`Check-in saved. Current streak: ${d.streak.current_streak}, longest: ${d.streak.longest_streak}.`)
  );

  return (
    <Modal title={checkin ? 'Edit check-in' : 'New check-in'} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        <Field label="Habit">
          <select value={f.habit_id} onChange={set('habit_id')} disabled={!!checkin} required>
            {habits.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date">
          <input type="date" value={f.checkin_date} max={today()} onChange={set('checkin_date')} required />
        </Field>
        <Field label="Note (optional)">
          <input value={f.note} onChange={set('note')} maxLength={255} />
        </Field>
        <div className="row gap end">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save check-in'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Checkins() {
  const habits = useMyHabits();
  const [habitId, setHabitId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const { rows, pagination, loading, error, reload } = useList('checkins.php', { habit_id: habitId, from, to, page });
  const [form, setForm] = useState(null);
  const [ask, confirmUI] = useConfirm();

  async function remove(c) {
    try {
      const d = await api('checkins.php?id=' + c.id, { method: 'DELETE' });
      toast(`Check-in deleted. Current streak: ${d.streak.current_streak}.`);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  const reset = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  // group the (date sorted) rows by day
  const groups = [];
  rows.forEach((c) => {
    const g = groups[groups.length - 1];
    if (g && g.date === c.checkin_date) g.items.push(c);
    else groups.push({ date: c.checkin_date, items: [c] });
  });

  return (
    <section>
      <PageHead title="Check-ins" sub="Every day you showed up, newest first.">
        <button className="btn primary" onClick={() => setForm({})} disabled={habits.length === 0}>
          <Icon name="plus" size={18} /> New check-in
        </button>
      </PageHead>

      <div className="toolbar">
        <select value={habitId} onChange={reset(setHabitId)} aria-label="Filter by habit">
          <option value="">All habits</option>
          {habits.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
        <label className="inline">
          From <input type="date" value={from} onChange={reset(setFrom)} />
        </label>
        <label className="inline">
          To <input type="date" value={to} onChange={reset(setTo)} />
        </label>
      </div>

      <Alert>{error}</Alert>
      {loading && <Loading />}
      {!loading && !error && rows.length === 0 && (
        <Empty icon="calendar" title="No check-ins found" text="Check in on the Habits page, or add a past day here." />
      )}

      <div className="timeline">
        {groups.map((g) => (
          <section className="tl-group" key={g.date}>
            <h2 className="tl-date">
              {prettyDate(g.date)} <small>{g.date}</small>
            </h2>
            <ul>
              {g.items.map((c) => (
                <li className="tl-item" key={c.id}>
                  <span className="tl-bulb" aria-hidden="true" />
                  <div className="tl-text">
                    <b>{c.habit_name}</b>
                    {c.note && <p className="muted">{c.note}</p>}
                  </div>
                  <div className="actions">
                    <IconButton icon="edit" label="Edit check-in" onClick={() => setForm(c)} />
                    <IconButton
                      icon="trash"
                      label="Delete check-in"
                      danger
                      onClick={() => ask('Delete this check-in?', `${c.habit_name} on ${c.checkin_date} will be removed and the streak recalculated.`, 'Delete check-in', () => remove(c))}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <Pager pagination={pagination} onPage={setPage} />
      {confirmUI}

      {form && (
        <CheckinForm
          checkin={form.id ? form : null}
          habits={habits}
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