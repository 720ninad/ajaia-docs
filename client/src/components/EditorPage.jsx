import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { api } from '../api.js';
import { navigate } from '../nav.js';
import Toolbar from './Toolbar.jsx';
import ShareDialog from './ShareDialog.jsx';

const AUTOSAVE_DELAY_MS = 800;
const POLL_INTERVAL_MS = 5000;

export default function EditorPage({ docId }) {
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api(`/documents/${docId}`).then((r) => setDoc(r.document)).catch(setError);
  }, [docId]);

  if (error) {
    return (
      <main className="center">
        <div className="card narrow">
          <h2>{error.status === 404 ? 'Document not available' : 'Something went wrong'}</h2>
          <p className="muted">
            {error.status === 404
              ? "It doesn't exist, or it hasn't been shared with you. Ask the owner for access."
              : error.message}
          </p>
          <a className="btn primary" href="#/">Back to documents</a>
        </div>
      </main>
    );
  }
  if (!doc) return <div className="center muted">Opening document…</div>;
  return <DocEditor initialDoc={doc} onLostAccess={setError} />;
}

function DocEditor({ initialDoc, onLostAccess }) {
  const id = initialDoc.id;
  const [meta, setMeta] = useState(initialDoc);
  const [title, setTitle] = useState(initialDoc.title);
  const [titleError, setTitleError] = useState('');
  const [status, setStatus] = useState({ state: 'saved' });
  const [conflict, setConflict] = useState(null);
  const [notice, setNotice] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const canEdit = meta.role !== 'viewer';
  const closeShare = useCallback(() => setShareOpen(false), []);

  // Save pipeline state lives in refs so TipTap callbacks (bound once) always see current values.
  const editorRef = useRef(null);
  const versionRef = useRef(initialDoc.version);
  const titleRef = useRef(initialDoc.title);
  const savedTitleRef = useRef(initialDoc.title);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const pendingRef = useRef(false);
  const blockedRef = useRef(false); // true while a conflict is unresolved
  const timerRef = useRef(null);

  const save = useCallback(async () => {
    clearTimeout(timerRef.current);
    if (!dirtyRef.current || blockedRef.current || !editorRef.current) return;
    if (savingRef.current) {
      pendingRef.current = true;
      return;
    }
    savingRef.current = true;
    dirtyRef.current = false;
    setStatus({ state: 'saving' });

    const body = { version: versionRef.current, content: editorRef.current.getHTML() };
    const trimmed = titleRef.current.trim();
    if (trimmed && trimmed !== savedTitleRef.current) body.title = trimmed;

    try {
      const { document } = await api(`/documents/${id}`, { method: 'PATCH', body });
      versionRef.current = document.version;
      savedTitleRef.current = document.title;
      setMeta(document);
      setStatus(dirtyRef.current ? { state: 'dirty' } : { state: 'saved' });
    } catch (err) {
      dirtyRef.current = true;
      if (err.status === 409) {
        blockedRef.current = true;
        setConflict(err.body.document);
        setStatus({ state: 'conflict' });
      } else if (err.status === 403 || err.status === 404) {
        setStatus({ state: 'error', message: err.message });
        if (err.status === 404) onLostAccess(err);
        else setMeta((m) => ({ ...m, role: 'viewer' }));
      } else {
        setStatus({ state: 'error', message: err.message });
      }
    } finally {
      savingRef.current = false;
      if (pendingRef.current) {
        pendingRef.current = false;
        save();
      }
    }
  }, [id, onLostAccess]);

  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    if (!blockedRef.current) setStatus({ state: 'dirty' });
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(save, AUTOSAVE_DELAY_MS);
  }, [save]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, autolink: true },
      }),
    ],
    content: initialDoc.content,
    editable: initialDoc.role !== 'viewer',
    // Read-only editors can still change the doc locally (e.g. TipTap's TrailingNode appends a
    // paragraph after a final list or quote on the first click), so only real edits count as dirty.
    onUpdate: ({ editor: ed }) => { if (ed.isEditable) markDirty(); },
    editorProps: { attributes: { class: 'page-content', 'aria-label': 'Document body' } },
  });
  editorRef.current = editor;

  useEffect(() => { editor?.setEditable(canEdit, false); }, [editor, canEdit]);

  const applyServerDoc = useCallback((document) => {
    editorRef.current?.commands.setContent(document.content, { emitUpdate: false });
    versionRef.current = document.version;
    titleRef.current = document.title;
    savedTitleRef.current = document.title;
    setTitle(document.title);
    setMeta(document);
  }, []);

  // Lightweight collaboration: pick up other people's saves when we have no local edits.
  useEffect(() => {
    const interval = setInterval(async () => {
      if (document.hidden || dirtyRef.current || savingRef.current || blockedRef.current) return;
      try {
        const { document: latest } = await api(`/documents/${id}`);
        if (latest.version === versionRef.current && latest.role === meta.role) return;
        if (dirtyRef.current || savingRef.current) return;
        if (latest.version !== versionRef.current) {
          applyServerDoc(latest);
          setNotice(`Updated by ${latest.updated_by_name ?? 'a collaborator'}`);
          setTimeout(() => setNotice(''), 4000);
        } else {
          setMeta(latest);
        }
      } catch (err) {
        if (err.status === 404) onLostAccess(err);
      }
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [id, meta.role, applyServerDoc, onLostAccess]);

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (dirtyRef.current || savingRef.current) e.preventDefault();
    };
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('keydown', onKey);
      save(); // flush pending edits when navigating away inside the app
    };
  }, [save]);

  function onTitleChange(value) {
    setTitle(value);
    titleRef.current = value;
    if (!value.trim()) {
      setTitleError("Title can't be empty");
      return;
    }
    setTitleError(value.trim().length > 200 ? 'Title must be at most 200 characters' : '');
    if (value.trim().length <= 200) markDirty();
  }

  function onTitleBlur() {
    if (!title.trim() || title.trim().length > 200) {
      setTitle(savedTitleRef.current);
      titleRef.current = savedTitleRef.current;
      setTitleError('');
    }
  }

  function resolveConflict(keepMine) {
    blockedRef.current = false;
    if (keepMine) {
      versionRef.current = conflict.version;
      setConflict(null);
      dirtyRef.current = true;
      save();
    } else {
      dirtyRef.current = false;
      applyServerDoc(conflict);
      setConflict(null);
      setStatus({ state: 'saved' });
    }
  }

  async function goBack(e) {
    e.preventDefault();
    await save();
    navigate('#/');
  }

  return (
    <main className="editor-page">
      <div className="doc-header">
        <a href="#/" className="back" onClick={goBack} title="All documents">←</a>
        <div className="title-block">
          <input
            className="title-input"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            onBlur={onTitleBlur}
            onKeyDown={(e) => e.key === 'Enter' && editor?.commands.focus('start')}
            readOnly={!canEdit}
            aria-label="Document title"
            maxLength={250}
          />
          <div className="doc-sub">
            <RoleBadge role={meta.role} owner={meta.owner_name} />
            <SaveStatus status={status} onRetry={() => { dirtyRef.current = true; save(); }} />
            {notice && <span className="notice">{notice}</span>}
            {titleError && <span className="error-text">{titleError}</span>}
          </div>
        </div>
        <button className="btn primary" onClick={() => setShareOpen(true)}>
          {meta.role === 'owner' ? 'Share' : 'Access'}
        </button>
      </div>

      {conflict && (
        <div className="banner warn" role="alert">
          <strong>{conflict.updated_by_name ?? 'Someone'} saved a newer version</strong> while you were editing.
          <span className="banner-actions">
            <button className="btn" onClick={() => resolveConflict(false)}>Load their version</button>
            <button className="btn" onClick={() => resolveConflict(true)}>Overwrite with mine</button>
          </span>
        </div>
      )}
      {!canEdit && (
        <div className="banner info">You have view-only access. Ask {meta.owner_name} for edit access.</div>
      )}

      {canEdit && editor && <Toolbar editor={editor} />}
      <div className="page-scroll">
        <div className="page">
          <EditorContent editor={editor} />
        </div>
      </div>

      {shareOpen && <ShareDialog doc={meta} onClose={closeShare} />}
    </main>
  );
}

function RoleBadge({ role, owner }) {
  if (role === 'owner') return <span className="badge owner">Owner</span>;
  return (
    <span className={`badge ${role}`}>
      {role === 'editor' ? 'Can edit' : 'View only'} · shared by {owner}
    </span>
  );
}

function SaveStatus({ status, onRetry }) {
  switch (status.state) {
    case 'saving': return <span className="status">Saving…</span>;
    case 'dirty': return <span className="status">Unsaved changes</span>;
    case 'conflict': return <span className="status error-text">Not saved — conflict</span>;
    case 'error':
      return (
        <span className="status error-text">
          Couldn't save: {status.message} <button className="link" onClick={onRetry}>Retry</button>
        </span>
      );
    default: return <span className="status">✓ All changes saved</span>;
  }
}
