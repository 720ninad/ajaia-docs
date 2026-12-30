import { useCallback, useEffect, useState } from 'react';
import { api, getToken, onUnauthorized, setToken } from './api.js';
import { navigate } from './nav.js';
import Login from './components/Login.jsx';
import DocList from './components/DocList.jsx';
import EditorPage from './components/EditorPage.jsx';

function parseHash() {
  const match = window.location.hash.match(/^#\/doc\/(\d+)/);
  return match ? { page: 'doc', id: Number(match[1]) } : { page: 'list' };
}

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(Boolean(getToken()));
  const [route, setRoute] = useState(parseHash);

  const signOut = useCallback(async ({ remote = true } = {}) => {
    if (remote) await api('/auth/logout', { method: 'POST' }).catch(() => {});
    setToken(null);
    setUser(null);
    navigate('#/');
  }, []);

  useEffect(() => {
    onUnauthorized(() => signOut({ remote: false }));
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [signOut]);

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then(({ user }) => setUser(user))
      .catch(() => setToken(null))
      .finally(() => setBooting(false));
  }, []);

  if (booting) return <div className="center muted">Loading…</div>;
  if (!user) {
    return (
      <Login
        onLogin={({ token, user }) => {
          setToken(token);
          setUser(user);
        }}
      />
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#/">
          <span className="logo" aria-hidden>▤</span> Ajaia Docs
        </a>
        <div className="topbar-user">
          <span className="avatar" title={user.email}>{user.name[0]}</span>
          <span className="user-name">{user.name}</span>
          <button className="btn ghost" onClick={() => signOut()}>Switch user</button>
        </div>
      </header>
      {route.page === 'doc' ? (
        <EditorPage key={`${route.id}-${user.id}`} docId={route.id} user={user} />
      ) : (
        <DocList key={user.id} user={user} />
      )}
    </div>
  );
}
