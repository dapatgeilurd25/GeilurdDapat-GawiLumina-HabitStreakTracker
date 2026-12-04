import { useEffect, useState } from 'react';
import './App.css';
import { api } from './api';
import { Icon } from './components/icons';
import { Avatar, Toasts } from './components/ui';
import Login from './components/Login';
import Habits from './components/Habits';
import Checkins from './components/Checkins';
import Reminders from './components/Reminders';
import Users from './components/Users';
import Templates from './components/Templates';

// [key, label, icon, component]
const PAGES = {
  user: [
    ['habits', 'Habits', 'bulb', Habits],
    ['checkins', 'Check-ins', 'calendar', Checkins],
    ['reminders', 'Reminders', 'bell', Reminders],
  ],
  admin: [
    ['users', 'Users', 'users', Users],
    ['templates', 'Templates', 'list', Templates],
  ],
};

function Brand() {
  return (
    <div className="brand">
      <span className="logo">
        <Icon name="bulb" size={20} />
      </span>
      <span className="wordmark">GawiLumina</span>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState('');

  const start = (u) => {
    setUser(u);
    setPage(PAGES[u.role][0][0]);
  };

  // Is there already a session? (page refresh)
  useEffect(() => {
    api('auth.php')
      .then((d) => start(d.user))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  // Any 401 from the API sends the person back to the login page.
  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener('unauthorized', out);
    return () => window.removeEventListener('unauthorized', out);
  }, []);

  async function logout() {
    try {
      await api('auth.php', { method: 'DELETE' });
    } catch {
      /* ignore */
    }
    setUser(null);
  }

  if (!ready) return <p className="center muted">Loading…</p>;
  if (!user)
    return (
      <>
        <Login onLogin={start} />
        <Toasts />
      </>
    );

  const pages = PAGES[user.role];
  const Current = (pages.find((p) => p[0] === page) || pages[0])[3];

  return (
    <>
      <header className="topbar">
        <Brand />
        <nav className="tabs" aria-label="Main">
          {pages.map(([key, label, icon]) => (
            <button key={key} className={'tab' + (page === key ? ' active' : '')} aria-current={page === key ? 'page' : undefined} onClick={() => setPage(key)}>
              <Icon name={icon} size={18} />
              {label}
            </button>
          ))}
        </nav>
        <div className="me">
          <Avatar name={user.name} />
          <div className="me-text">
            <b>{user.name}</b>
            <small>{user.role}</small>
          </div>
          <button className="icon-btn" onClick={logout} aria-label="Log out" title="Log out">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </header>

      <main className="main">
        <Current user={user} />
      </main>

      <nav className="tabbar" aria-label="Main">
        {pages.map(([key, label, icon]) => (
          <button key={key} className={page === key ? 'active' : ''} aria-current={page === key ? 'page' : undefined} onClick={() => setPage(key)}>
            <Icon name={icon} size={22} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <Toasts />
    </>
  );
}