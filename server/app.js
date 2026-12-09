import { createServer } from 'node:http';
import {
  NotFoundError,
  StudioDatabase,
  ValidationError,
} from './db.js';
import { HttpError } from './errors.js';
import { validateChatRequest } from './chatValidation.js';
import { generateGeminiReply, generateLocalReply } from './gemini.js';
import { generateManusReply } from './manus.js';

const JSON_BODY_LIMIT = 1024 * 1024;

function positiveInteger(value, fallback) {
  const numeric = Number(value);
  return Number.isSafeInteger(numeric) && numeric > 0 ? numeric : fallback;
}

const chatBodyLimit = positiveInteger(
  process.env.CHATBOT_MAX_REQUEST_BYTES,
  Math.ceil(
    positiveInteger(process.env.CHATBOT_MAX_TOTAL_IMAGE_BYTES, 12 * 1024 * 1024) * (4 / 3) +
      positiveInteger(process.env.CHATBOT_MAX_HISTORY_CHARS, 24_000) +
      positiveInteger(process.env.CHATBOT_MAX_MESSAGE_CHARS, 4000) +
      1024 * 1024
  )
);

export { HttpError };

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': process.env.CORS_ORIGIN || 'http://localhost:5173',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    Vary: 'Origin',
  });
  res.end(body);
}

function sendError(res, error) {
  if (res.headersSent) {
    res.end();
    return;
  }

  let status = 500;
  let message = 'An unexpected server error occurred.';
  let code = 'internal_error';

  if (error instanceof ValidationError || error instanceof SyntaxError) {
    status = 400;
    message = error.message;
    code = 'invalid_request';
  } else if (error instanceof NotFoundError) {
    status = 404;
    message = error.message;
    code = 'not_found';
  } else if (error instanceof HttpError) {
    status = error.status;
    message = error.message;
    code = error.code;
  }

  if (status === 500) {
    console.error('Unexpected server error', error?.name || 'Error');
  }

  sendJson(res, status, {
    error: message,
    code,
    ...(error instanceof HttpError && error.retryAfter != null
      ? { retryAfter: error.retryAfter }
      : {}),
  });
}

async function readJsonBody(req, limit = JSON_BODY_LIMIT) {
  const contentLength = Number(req.headers['content-length']);
  if (Number.isFinite(contentLength) && contentLength > limit) {
    throw new HttpError(413, 'Request body is too large.', 'request_too_large');
  }

  const chunks = [];
  let received = 0;

  for await (const chunk of req) {
    received += chunk.length;
    if (received > limit) {
      throw new HttpError(413, 'Request body is too large.', 'request_too_large');
    }
    chunks.push(chunk);
  }

  if (received === 0) return {};

  let parsed;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ValidationError('Request body must be valid JSON.');
  }

  if (parsed == null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ValidationError('Request body must be a JSON object.');
  }

  return parsed;
}

function decodePathSegment(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new ValidationError('Invalid URL encoding.');
  }
}

async function handleRequest(req, res, database) {
  const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = requestUrl.pathname;
  const method = req.method || 'GET';

  if (method === 'OPTIONS') {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (method === 'GET' && pathname === '/api/health') {
    database.db.prepare('SELECT 1 AS ok').get();
    sendJson(res, 200, {
      ok: true,
      backend: 'node',
      database: 'sqlite',
      persistence: true,
    });
    return;
  }

  if (method === 'GET' && pathname === '/api/state') {
    sendJson(res, 200, database.getState());
    return;
  }

  if (method === 'POST' && pathname === '/api/chat') {
    const body = await readJsonBody(req, chatBodyLimit);
    const validated = validateChatRequest(body);
    const provider = process.env.CHATBOT_PROVIDER || 'gemini';
    let result;

    if (provider === 'local') {
      result = generateLocalReply(validated);
    } else if (provider === 'gemini') {
      result = await generateGeminiReply(validated);
    } else if (provider === 'manus') {
      result = await generateManusReply(validated);
    } else {
      throw new HttpError(503, 'Chatbot provider is not configured.', 'provider_not_configured');
    }

    sendJson(res, 200, result);
    return;
  }

  if (method === 'POST' && pathname === '/api/journal') {
    const body = await readJsonBody(req);
    sendJson(res, 201, database.addJournalEntry(body));
    return;
  }

  const journalMatch = pathname.match(/^\/api\/journal\/([^/]+)$/);
  if (method === 'PATCH' && journalMatch) {
    const body = await readJsonBody(req);
    sendJson(res, 200, database.updateJournalEntry(decodePathSegment(journalMatch[1]), body));
    return;
  }

  if (method === 'DELETE' && journalMatch) {
    sendJson(res, 200, database.deleteJournalEntry(decodePathSegment(journalMatch[1])));
    return;
  }

  const galleryMatch = pathname.match(/^\/api\/gallery\/([^/]+)\/toggle-like$/);
  if (method === 'POST' && galleryMatch) {
    sendJson(res, 200, database.toggleGalleryLike(decodePathSegment(galleryMatch[1])));
    return;
  }

  throw new HttpError(404, 'API route not found.');
}

export function createStudioServer(databasePath = ':memory:') {
  const database = new StudioDatabase(databasePath);
  const server = createServer((req, res) => {
    handleRequest(req, res, database).catch((error) => sendError(res, error));
  });

  server.database = database;
  server.on('close', () => {
    if (database.db.isOpen) database.close();
  });

  return server;
}
