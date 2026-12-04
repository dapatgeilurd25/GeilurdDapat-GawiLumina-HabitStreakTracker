import { useState } from 'react';
import { api } from '../api';
import { Icon } from './icons';
import { Alert, Avatar, Empty, Field, IconButton, Loading, Modal, PageHead, Pager, SearchBox, toast, useConfirm, useDebounced, useList, useSubmit } from './ui';

function UserForm({ user, onClose, onSaved }) {
  const [f, setF] = useState({
    name: user?.name || '',
    email: user?.email || '',
    password: '',
    role: user?.role || 'user',
    status: user?.status || 'active',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const { error, busy, submit } = useSubmit(
    () => {
      const body = { ...f };
      if (user && body.password === '') delete body.password; // keep the old password
      return user ? api('users.php?id=' + user.id, { method: 'PUT', body }) : api('users.php', { method: 'POST', body });
    },
    () => onSaved(user ? 'User saved' : 'User added')
  );

  return (
    <Modal title={user ? 'Edit user' : 'New user'} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{error}</Alert>
        <Field label="Name">
          <input value={f.name} onChange={set('name')} maxLength={100} required />
        </Field>
        <Field label="Email">
          <input type="email" value={f.email} onChange={set('email')} maxLength={150} required />
        </Field>
        <Field label={user ? 'New password (leave blank to keep the current one)' : 'Password (at least 8 characters)'}>
          <input type="password" value={f.password} onChange={set('password')} minLength={user ? undefined : 8} required={!user} autoComplete="new-password" />
        </Field>
        <div className="grid2">
          <Field label="Role">
            <select value={f.role} onChange={set('role')}>
              <option>user</option>
              <option>admin</option>
            </select>
          </Field>
          <Field label="Status">
            <select value={f.status} onChange={set('status')}>
              <option>active</option>
              <option>disabled</option>
            </select>
          </Field>
        </div>
        <div className="row gap end">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save user'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Users() {
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { rows, pagination, loading, error, reload } = useList('users.php', { q: dq, role, status, page });
  const [form, setForm] = useState(null);
  const [ask, confirmUI] = useConfirm();

  const reset = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  async function remove(u) {
    try {
      await api('users.php?id=' + u.id, { method: 'DELETE' });
      toast('User deleted');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <section>
      <PageHead title="User accounts" sub="Create accounts, change roles, or disable someone who should not log in.">
        <button className="btn primary" onClick={() => setForm({})}>
          <Icon name="plus" size={18} /> New user
        </button>
      </PageHead>

      <div className="toolbar">
        <SearchBox value={q} placeholder="Search name or email" onChange={reset(setQ)} />
        <select value={role} onChange={reset(setRole)} aria-label="Filter by role">
          <option value="">All roles</option>
          <option>user</option>
          <option>admin</option>
        </select>
        <select value={status} onChange={reset(setStatus)} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option>active</option>
          <option>disabled</option>
        </select>
      </div>

      <Alert>{error}</Alert>
      {loading && <Loading />}
      {!loading && !error && rows.length === 0 && <Empty icon="users" title="No users found" text="Try a different search or filter." />}

      {rows.length > 0 && (
        <div className="table-wrap">
          <table className="rt">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>
                  <span className="sr">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td data-label="Name">
                    <div className="row gap">
                      <Avatar name={u.name} />
                      <b>{u.name}</b>
                    </div>
                  </td>
                  <td data-label="Email">{u.email}</td>
                  <td data-label="Role">
                    <span className={'tag ' + (u.role === 'admin' ? 'admin' : '')}>{u.role}</span>
                  </td>
                  <td data-label="Status">
                    <span className={'tag ' + (u.status === 'active' ? 'active' : 'archived')}>{u.status}</span>
                  </td>
                  <td className="actions">
                    <IconButton icon="edit" label={`Edit ${u.name}`} onClick={() => setForm(u)} />
                    <IconButton
                      icon="trash"
                      label={`Delete ${u.name}`}
                      danger
                      onClick={() => ask('Delete this user?', `${u.name} and all of their habits, check-ins and reminders will be deleted.`, 'Delete user', () => remove(u))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager pagination={pagination} onPage={setPage} />
      {confirmUI}

      {form && (
        <UserForm
          user={form.id ? form : null}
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