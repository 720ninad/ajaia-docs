import path from 'node:path';
import sanitizeHtml from 'sanitize-html';
import mammoth from 'mammoth';
import { marked } from 'marked';
import { HttpError } from './errors.js';

export const MAX_CONTENT_BYTES = 1_000_000;
export const MAX_TITLE_LENGTH = 200;
export const SUPPORTED_IMPORTS = ['.txt', '.md', '.markdown', '.docx'];

// Mirrors what the editor (TipTap StarterKit) can represent; anything else is dropped.
const SANITIZE_OPTIONS = {
  allowedTags: [
    'p', 'br', 'h1', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u', 's', 'code', 'pre',
    'blockquote', 'ul', 'ol', 'li', 'hr', 'a',
  ],
  allowedAttributes: { a: ['href', 'target', 'rel'], ol: ['start'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: {
    h4: 'h3', h5: 'h3', h6: 'h3',
    a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' }),
  },
};

export const sanitizeContent = (html) => sanitizeHtml(html ?? '', SANITIZE_OPTIONS);

export function validateTitle(title) {
  if (typeof title !== 'string') throw new HttpError(400, 'Title must be a string');
  const trimmed = title.trim();
  if (!trimmed) throw new HttpError(400, 'Title cannot be empty');
  if (trimmed.length > MAX_TITLE_LENGTH) {
    throw new HttpError(400, `Title must be at most ${MAX_TITLE_LENGTH} characters`);
  }
  return trimmed;
}

export function validateContent(content) {
  if (typeof content !== 'string') throw new HttpError(400, 'Content must be a string');
  if (Buffer.byteLength(content) > MAX_CONTENT_BYTES) {
    throw new HttpError(413, 'Document is too large (max 1 MB)');
  }
  return sanitizeContent(content);
}

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function textToHtml(text) {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .filter((block) => block.trim())
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** Converts an uploaded file into { title, content } for a new document. */
export async function fileToDocument(originalName, buffer) {
  const ext = path.extname(originalName || '').toLowerCase();
  if (!SUPPORTED_IMPORTS.includes(ext)) {
    throw new HttpError(400, `Unsupported file type "${ext || 'unknown'}". Supported: .txt, .md, .docx`);
  }

  let html;
  if (ext === '.docx') {
    try {
      html = (await mammoth.convertToHtml({ buffer })).value;
    } catch {
      throw new HttpError(400, 'Could not read this .docx file. Is it a valid Word document?');
    }
  } else {
    const text = buffer.toString('utf8');
    html = ext === '.txt' ? textToHtml(text) : await marked.parse(text);
  }

  const content = sanitizeContent(html);
  if (Buffer.byteLength(content) > MAX_CONTENT_BYTES) {
    throw new HttpError(413, 'Imported document is too large (max 1 MB of content)');
  }
  const base = path.basename(originalName, path.extname(originalName)).trim();
  const title = (base || 'Imported document').slice(0, MAX_TITLE_LENGTH);
  return { title, content };
}
