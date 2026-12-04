import { useState } from 'react';
import { api } from '../api';
import { Icon } from './icons';
import { Alert, DAYS, Empty, Field, IconButton, LETTERS, Loading, Modal, PageHead, Pager, Toggle, toast, useConfirm, useList, useMyHabits, useSubmit } from './ui';

function DayLetters({ days }) {
  const set = new Set(days.split(','));
  return (
    <div className="dl" aria-label={days.split(',').join(', ')}>
      {DAYS.map((d, i) => (
        <span key={d} className={set.has(d) ? 'on' : ''}>
          {LETTERS[i]}
        </span>
      ))}
    </div>
  );
}

function ReminderForm({ reminder, habits, onClose, onSaved }) {
  const [f, setF] = useState({
    habit_id: reminder?.habit_id ?? habits[0]?.id ?? '',
    remind_time: reminder ? reminder.remind_time.slice(0, 5) : '19:00',
    days: reminder ? reminder.days_of_week.split(',') : [...DAYS],
    is_active: reminder ? !!reminder.is_active : true,
  });
  const toggleDay = (d) => setF({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] });

  const { error, busy, submit } = useSubmit(
    () => {
      const body = { remind_time: f.remind_time, days_of_week: f.days, is_active: f.is_active };
      return reminder
        ? api('reminders.php?id=' + reminder.id, { method: 'PUT', body })
        : api('reminders.php', { method: 'POST', body: { ...body, habit_id: Number(f.habit_id) } });
    },
    () => onSaved(reminder ? 'Reminder saved' : 'Reminder added')
  );

  return (
    <Modal title={reminder ? 'Edit reminder' : 'New reminder'} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        <Field label="Habit">
          <select value={f.habit_id} onChange={(e) => setF({ ...f, habit_id: e.target.value })} disabled={!!reminder} required>
            {habits.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Time">
          <input type="time" value={f.remind_time} onChange={(e) => setF({ ...f, remind_time: e.target.value })} required />
        </Field>
        <div className="field">
          <span>Days</span>
          <div className="chips">
            {DAYS.map((d) => (
              <button type="button" key={d} className={'chip' + (f.days.includes(d) ? ' on' : '')} aria-pressed={f.days.includes(d)} onClick={() => toggleDay(d)}>
                {d}
              </button>
            ))}
          </div>
        </div>
        <label className="inline">
          <input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> Reminder is on
        </label>
        <div className="row gap end">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save reminder'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Reminders() {
  const habits = useMyHabits();
  const [page, setPage] = useState(1);
  const { rows, pagination, loading, error, reload } = useList('reminders.php', { page });
  const [form, setForm] = useState(null);
  const [ask, confirmUI] = useConfirm();

  async function toggle(r) {
    try {
      await api('reminders.php?id=' + r.id, { method: 'PUT', body: { is_active: !r.is_active } });
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  async function remove(r) {
    try {
      await api('reminders.php?id=' + r.id, { method: 'DELETE' });
      toast('Reminder deleted');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <section>
      <PageHead title="Reminders" sub="Pick a time and the days you want a nudge for each habit.">
        <button className="btn primary" onClick={() => setForm({})} disabled={habits.length === 0}>
          <Icon name="plus" size={18} /> New reminder
        </button>
      </PageHead>

      <Alert>{error}</Alert>
      {loading && <Loading />}
      {!loading && !error && rows.length === 0 && (
        <Empty icon="bell" title="No reminders yet" text="Add a reminder so you do not forget to check in." />
      )}

      {rows.length > 0 && (
        <ul className="rows">
          {rows.map((r) => (
            <li className={'rrow' + (r.is_active ? '' : ' off')} key={r.id}>
              <div className="rtime">{r.remind_time.slice(0, 5)}</div>
              <div className="rinfo">
                <b>{r.habit_name}</b>
                <DayLetters days={r.days_of_week} />
              </div>
              <Toggle on={!!r.is_active} label={`${r.habit_name} reminder`} onClick={() => toggle(r)} />
              <div className="actions">
                <IconButton icon="edit" label="Edit reminder" onClick={() => setForm(r)} />
                <IconButton
                  icon="trash"
                  label="Delete reminder"
                  danger
                  onClick={() => ask('Delete this reminder?', `The ${r.remind_time.slice(0, 5)} reminder for ${r.habit_name} will be deleted.`, 'Delete reminder', () => remove(r))}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pager pagination={pagination} onPage={setPage} />
      {confirmUI}

      {form && (
        <ReminderForm
          reminder={form.id ? form : null}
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