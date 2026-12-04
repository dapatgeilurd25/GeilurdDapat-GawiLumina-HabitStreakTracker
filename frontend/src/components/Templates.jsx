import { useState } from 'react';
import { api } from '../api';
import { Icon } from './icons';
import { Alert, DaysPicker, Empty, Field, IconButton, Loading, Modal, PageHead, Pager, SearchBox, Wire, toast, useConfirm, useDebounced, useList, useSubmit } from './ui';

function TemplateForm({ template, onClose, onSaved }) {
  const [f, setF] = useState({
    name: template?.name || '',
    description: template?.description || '',
    suggested_target_days: template?.suggested_target_days || 7,
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const { error, busy, submit } = useSubmit(
    () => {
      const body = { ...f, suggested_target_days: Number(f.suggested_target_days) };
      return template ? api('templates.php?id=' + template.id, { method: 'PUT', body }) : api('templates.php', { method: 'POST', body });
    },
    () => onSaved(template ? 'Template saved' : 'Template added')
  );

  return (
    <Modal title={template ? 'Edit template' : 'New template'} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        <Field label="Name">
          <input value={f.name} onChange={set('name')} maxLength={100} required />
        </Field>
        <Field label="Description (optional)">
          <input value={f.description} onChange={set('description')} maxLength={255} />
        </Field>
        <div className="field">
          <span>Suggested days per week</span>
          <DaysPicker value={Number(f.suggested_target_days)} onChange={(n) => setF({ ...f, suggested_target_days: n })} />
        </div>
        <div className="row gap end">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save template'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Templates() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { rows, pagination, loading, error, reload } = useList('templates.php', { q: dq, page });
  const [form, setForm] = useState(null);
  const [ask, confirmUI] = useConfirm();

  async function remove(t) {
    try {
      await api('templates.php?id=' + t.id, { method: 'DELETE' });
      toast('Template deleted');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <section>
      <PageHead title="Habit templates" sub="Suggestions that students can pick when they add a habit.">
        <button className="btn primary" onClick={() => setForm({})}>
          <Icon name="plus" size={18} /> New template
        </button>
      </PageHead>

      <div className="toolbar">
        <SearchBox
          value={q}
          placeholder="Search templates"
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
      </div>

      <Alert>{error}</Alert>
      {loading && <Loading />}
      {!loading && !error && rows.length === 0 && <Empty icon="list" title="No templates found" text="Add a template to give students ideas." />}

      {rows.length > 0 && (
        <ul className="rows">
          {rows.map((t) => (
            <li className="trow" key={t.id}>
              <div className="tinfo">
                <h3>{t.name}</h3>
                {t.description && <p className="muted">{t.description}</p>}
              </div>
              <div className="ttarget">
                <Wire week={Array.from({ length: 7 }, (_, i) => i < t.suggested_target_days)} plain />
                <small className="muted">{t.suggested_target_days} days a week</small>
              </div>
              <div className="actions">
                <IconButton icon="edit" label={`Edit ${t.name}`} onClick={() => setForm(t)} />
                <IconButton
                  icon="trash"
                  label={`Delete ${t.name}`}
                  danger
                  onClick={() => ask('Delete this template?', `"${t.name}" will no longer be suggested. Habits already created from it are not affected.`, 'Delete template', () => remove(t))}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <Pager pagination={pagination} onPage={setPage} />
      {confirmUI}

      {form && (
        <TemplateForm
          template={form.id ? form : null}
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