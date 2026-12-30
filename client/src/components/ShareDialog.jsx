import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function ShareDialog({ doc, onClose, onChange }) {
  const isOwner = doc.role === 'owner';
  const [shares, setShares] = useState(null);
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('editor');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/documents/${doc.id}/shares`).then((r) => setShares(r.shares)).catch((e) => setError(e.message));
    if (isOwner) api('/users').then((r) => setUsers(r.users)).catch(() => {});
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc.id, isOwner, onClose]);

  async function mutate(request) {
    setBusy(true);
    setError('');
    try {
      const r = await request();
      setShares(r.shares);
      onChange?.(r.shares);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function share(e) {
    e.preventDefault();
    const ok = await mutate(() => api(`/documents/${doc.id}/shares`, { method: 'PUT', body: { email, role } }));
    if (ok) setEmail('');
  }

  const sharedIds = new Set((shares ?? []).map((s) => s.user_id));
  const suggestions = users.filter((u) => !sharedIds.has(u.id));

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal card" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <h2 id="share-title">Share “{doc.title}”</h2>

        {isOwner ? (
          <form className="share-form" onSubmit={share}>
            <input
              type="email"
              list="share-users"
              placeholder="Add people by email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
            <datalist id="share-users">
              {suggestions.map((u) => <option key={u.id} value={u.email}>{u.name}</option>)}
            </datalist>
            <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Access level">
              <option value="editor">Can edit</option>
              <option value="viewer">Can view</option>
            </select>
            <button className="btn primary" disabled={busy}>Share</button>
          </form>
        ) : (
          <p className="muted small">Only the owner can change who has access.</p>
        )}
        {isOwner && suggestions.length > 0 && (
          <p className="muted small">
            Try: {suggestions.map((u) => (
              <button key={u.id} type="button" className="link" onClick={() => setEmail(u.email)}>{u.email}</button>
            ))}
          </p>
        )}
        {error && <div className="error" role="alert">{error}</div>}

        <h3>People with access</h3>
        <ul className="share-list">
          <li>
            <span className="avatar">{doc.owner_name[0]}</span>
            <span className="grow">{doc.owner_name}<br /><span className="muted small">{doc.owner_email}</span></span>
            <span className="badge owner">Owner</span>
          </li>
          {shares === null && <li className="muted">Loading…</li>}
          {shares?.map((s) => (
            <li key={s.user_id}>
              <span className="avatar">{s.name[0]}</span>
              <span className="grow">{s.name}<br /><span className="muted small">{s.email}</span></span>
              {isOwner ? (
                <>
                  <select
                    value={s.role}
                    disabled={busy}
                    aria-label={`Access for ${s.name}`}
                    onChange={(e) => mutate(() => api(`/documents/${doc.id}/shares`, {
                      method: 'PUT', body: { email: s.email, role: e.target.value },
                    }))}
                  >
                    <option value="editor">Can edit</option>
                    <option value="viewer">Can view</option>
                  </select>
                  <button
                    className="link danger"
                    disabled={busy}
                    onClick={() => mutate(() => api(`/documents/${doc.id}/shares/${s.user_id}`, { method: 'DELETE' }))}
                  >
                    Remove
                  </button>
                </>
              ) : (
                <span className={`badge ${s.role}`}>{s.role === 'editor' ? 'Can edit' : 'View only'}</span>
              )}
            </li>
          ))}
        </ul>
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
