import { useEffect, useRef, useState } from 'react';
import { api, MAX_UPLOAD_MB, SUPPORTED_IMPORTS } from '../api.js';
import { navigate } from '../nav.js';

const formatDate = (iso) =>
  new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function DocList() {
  const [docs, setDocs] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInput = useRef(null);

  const load = () =>
    api('/documents').then(setDocs).catch((err) => setError(err.message));

  useEffect(() => { load(); }, []);

  async function createDoc() {
    setBusy(true);
    try {
      const { document } = await api('/documents', { method: 'POST', body: {} });
      navigate(`#/doc/${document.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function importFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ext = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase() : '';
    if (!SUPPORTED_IMPORTS.includes(ext)) {
      setError(`"${file.name}" isn't supported. Upload a .txt, .md or .docx file.`);
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setError(`"${file.name}" is larger than ${MAX_UPLOAD_MB} MB.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const { document } = await api('/documents/import', { method: 'POST', form });
      navigate(`#/doc/${document.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function deleteDoc(doc) {
    if (!window.confirm(`Delete "${doc.title}"? This also removes access for everyone it is shared with.`)) return;
    try {
      await api(`/documents/${doc.id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="list-page">
      <section className="actions">
        <button className="new-doc" onClick={createDoc} disabled={busy}>
          <span className="plus">+</span>
          <span>Blank document</span>
        </button>
        <button className="new-doc" onClick={() => fileInput.current.click()} disabled={busy}>
          <span className="plus">⇪</span>
          <span>Import file</span>
          <span className="muted small">.txt, .md or .docx · max {MAX_UPLOAD_MB} MB</span>
        </button>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept={SUPPORTED_IMPORTS.join(',')}
          onChange={importFile}
          data-testid="import-input"
        />
      </section>

      {error && (
        <div className="error banner" role="alert">
          {error} <button className="link" onClick={() => setError('')}>Dismiss</button>
        </div>
      )}
      {!docs && !error && <p className="muted">Loading documents…</p>}

      {docs && (
        <div className="doc-sections">
          <DocSection
            title="Owned by me"
            empty="You don't own any documents yet. Create one or import a file."
            docs={docs.owned}
            render={(d) => (
              <>
                <span className="badge owner">Owner</span>
                {d.share_count > 0 && <span className="muted small">Shared with {d.share_count}</span>}
                <span className="muted small">Edited {formatDate(d.updated_at)}</span>
                <button className="link danger" onClick={(e) => { e.preventDefault(); deleteDoc(d); }}>Delete</button>
              </>
            )}
          />
          <DocSection
            title="Shared with me"
            empty="Nothing has been shared with you yet."
            docs={docs.shared}
            render={(d) => (
              <>
                <span className={`badge ${d.role}`}>{d.role === 'editor' ? 'Can edit' : 'View only'}</span>
                <span className="muted small">from {d.owner_name}</span>
                <span className="muted small">Edited {formatDate(d.updated_at)}</span>
              </>
            )}
          />
        </div>
      )}
    </main>
  );
}

function DocSection({ title, empty, docs, render }) {
  return (
    <section className="doc-section">
      <h2>{title} <span className="count">{docs.length}</span></h2>
      {docs.length === 0 ? (
        <p className="muted empty">{empty}</p>
      ) : (
        <ul className="doc-list">
          {docs.map((d) => (
            <li key={d.id}>
              <a href={`#/doc/${d.id}`} className="doc-row">
                <span className="doc-icon" aria-hidden>▤</span>
                <span className="doc-title">{d.title}</span>
                <span className="doc-meta">{render(d)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
