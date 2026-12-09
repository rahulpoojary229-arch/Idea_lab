import test from 'node:test';
import assert from 'node:assert/strict';
import { createStudioServer } from '../server/app.js';

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  return `http://127.0.0.1:${address.port}`;
}

async function close(server) {
  if (!server.listening) return;
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}

test('POST /api/chat uses explicitly selected local provider and validates requests', async () => {
  const previousProvider = process.env.CHATBOT_PROVIDER;
  process.env.CHATBOT_PROVIDER = 'local';
  const server = createStudioServer(':memory:');
  const baseUrl = await listen(server);

  try {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Check my math solution', attachments: [], history: [] }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.provider, 'local');
    assert.match(body.reply, /math/i);

    const invalid = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '', attachments: [] }),
    });
    assert.equal(invalid.status, 400);
    assert.ok((await invalid.json()).error);

    const malformed = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad',
    });
    assert.equal(malformed.status, 400);

    const unknownRoute = await fetch(`${baseUrl}/api/not-real`);
    assert.equal(unknownRoute.status, 404);
  } finally {
    await close(server);
    if (previousProvider == null) delete process.env.CHATBOT_PROVIDER;
    else process.env.CHATBOT_PROVIDER = previousProvider;
  }
});

test('POST /api/chat routes CHATBOT_PROVIDER=manus and requires Manus key', async () => {
  const previousProvider = process.env.CHATBOT_PROVIDER;
  const previousKey = process.env.MANUS_API_KEY;
  process.env.CHATBOT_PROVIDER = 'manus';
  process.env.MANUS_API_KEY = '';
  const server = createStudioServer(':memory:');
  const baseUrl = await listen(server);

  try {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'hello' }),
    });
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.code, 'provider_not_configured');
    assert.ok(!JSON.stringify(body).includes('test-key'));
  } finally {
    await close(server);
    if (previousProvider == null) delete process.env.CHATBOT_PROVIDER;
    else process.env.CHATBOT_PROVIDER = previousProvider;
    if (previousKey == null) delete process.env.MANUS_API_KEY;
    else process.env.MANUS_API_KEY = previousKey;
  }
});

test('POST /api/chat returns explicit provider-not-configured when Gemini key is absent', async () => {
  const previousProvider = process.env.CHATBOT_PROVIDER;
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.CHATBOT_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = '';
  const server = createStudioServer(':memory:');
  const baseUrl = await listen(server);

  try {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'hello' }),
    });
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.code, 'provider_not_configured');
    assert.ok(!JSON.stringify(body).includes('test-key'));
  } finally {
    await close(server);
    if (previousProvider == null) delete process.env.CHATBOT_PROVIDER;
    else process.env.CHATBOT_PROVIDER = previousProvider;
    if (previousKey == null) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});
