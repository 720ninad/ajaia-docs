import { useState } from 'react';
import { api } from '../api.js';

const TEAM_ACCOUNTS = [
  { email: 'priya.sharma@ajaia.dev', name: 'Priya Sharma', hint: 'Product Manager · owns the Q1 roadmap' },
  { email: 'arjun.mehta@ajaia.dev', name: 'Arjun Mehta', hint: 'Engineering Lead · edits the roadmap' },
  { email: 'ananya.iyer@ajaia.dev', name: 'Ananya Iyer', hint: 'Design Lead · nothing shared with her yet' },
  { email: 'rohan.deshmukh@ajaia.dev', name: 'Rohan Deshmukh', hint: 'QA Lead · edits the sprint retrospective' },
  { email: 'kavya.nair@ajaia.dev', name: 'Kavya Nair', hint: 'Marketing Manager · view-only on the roadmap' },
];
const TEAM_PASSWORD = 'Ajaia@2026';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function signIn(e, creds = { email, password }) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      onLogin(await api('/auth/login', { method: 'POST', body: creds }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="card login" onSubmit={signIn}>
        <h1><span className="logo" aria-hidden>▤</span> Ajaia Docs</h1>
        <p className="muted">Lightweight collaborative documents.</p>

        <div className="demo-users">
          <div className="label">Quick sign-in (team accounts)</div>
          {TEAM_ACCOUNTS.map((u) => (
            <button
              key={u.email}
              type="button"
              className="demo-user"
              disabled={busy}
              onClick={() => signIn(null, { email: u.email, password: TEAM_PASSWORD })}
            >
              <span className="avatar">{u.name[0]}</span>
              <span>
                <strong>{u.name}</strong> <span className="muted small">{u.email}</span>
                <br />
                <span className="muted small">{u.hint}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="divider"><span>or sign in manually</span></div>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="muted small">All team accounts use the password <code>{TEAM_PASSWORD}</code>.</p>
      </form>
    </div>
  );
}
