import { useState } from 'react';
import { api } from '../api';
import { Icon } from './icons';
import { Alert, Wire } from './ui';

const DEMO = [
  ['Admin', 'admin@gawilumina.test', 'Admin@12345'],
  ['User (Aldrin)', 'maria@gawilumina.test', 'User@12345'],
  ['User (Bensoy)', 'juan@gawilumina.test', 'User@12345'],
];

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const d = await api('auth.php', { method: 'POST', body: { email, password } });
      onLogin(d.user);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <section className="auth-art">
        <div className="brand">
          <span className="logo">
            <Icon name="bulb" size={20} />
          </span>
          <span className="wordmark">GawiLumina</span>
        </div>
        <div className="auth-copy">
          <h1>Check in every day. Keep the streak lit.</h1>
          <p>GawiLumina counts your current and longest streak for each habit, so you can see your progress week after week.</p>
        </div>
        <Wire week={[true, true, true, true, false, false, false]} sag={22} big animate plain />
      </section>

      <section className="auth-form">
        <form onSubmit={submit}>
          <h2>Log in</h2>
          <p className="sub">Use your GawiLumina account.</p>
          <Alert>{error}</Alert>
          <label className="field">
            <span>Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
          </label>
          <label className="field">
            <span>Password</span>
            <div className="pw">
              <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
              <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
                <Icon name={show ? 'eyeoff' : 'eye'} size={18} />
              </button>
            </div>
          </label>
          <button className="btn primary block" disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </button>
        </form>

        <div className="demo">
          <h3>Demo accounts</h3>
          <p className="muted">Sample data only. Tap one to fill in the form.</p>
          {DEMO.map(([label, em, pw]) => (
            <button
              type="button"
              className="demo-item"
              key={em}
              onClick={() => {
                setEmail(em);
                setPassword(pw);
              }}
            >
              <b>{label}</b>
              <span>{em}</span>
              <span>{pw}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}