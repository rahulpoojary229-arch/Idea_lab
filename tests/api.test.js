import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStudioServer } from '../server/app.js';

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  return `http://127.0.0.1:${address.port}`;
}

async function close(server) {
  if (!server.listening) return;
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

async function request(baseUrl, path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  const body = await response.json().catch(() => null);
  return { response, body };
}

test('HTTP API exposes health, full state, journal CRUD, favourites, and error responses', async () => {
  const server = createStudioServer(':memory:');
  const baseUrl = await listen(server);

  try {
    const health = await request(baseUrl, '/api/health');
    assert.equal(health.response.status, 200);
    assert.deepEqual(health.body, {
      ok: true,
      backend: 'node',
      database: 'sqlite',
      persistence: true,
    });

    const initial = await request(baseUrl, '/api/state');
    assert.equal(initial.response.status, 200);
    assert.ok(Array.isArray(initial.body.entries));
    assert.ok(Array.isArray(initial.body.galleryItems));
    assert.ok(Array.isArray(initial.body.activities));
    assert.ok(initial.body.entries.length > 0);

    const createdResponse = await request(baseUrl, '/api/journal', {
      method: 'POST',
      body: JSON.stringify({ title: 'API title-only note', content: '', tag: 'Daily' }),
    });
    assert.equal(createdResponse.response.status, 201);
    const created = createdResponse.body.entries.find((entry) => entry.title === 'API title-only note');
    assert.ok(created);
    assert.equal(created.content, 'API title-only note');

    const contentOnlyResponse = await request(baseUrl, '/api/journal', {
      method: 'POST',
      body: JSON.stringify({ title: '', content: 'API content-only note', tag: 'Idea' }),
    });
    const contentOnly = contentOnlyResponse.body.entries.find((entry) => entry.content === 'API content-only note');
    assert.ok(contentOnly);
    assert.equal(contentOnly.title, 'Untitled Pixel Note');

    const emptyResponse = await request(baseUrl, '/api/journal', {
      method: 'POST',
      body: JSON.stringify({ title: ' ', content: ' ', tag: 'Daily' }),
    });
    assert.equal(emptyResponse.response.status, 400);
    assert.ok(emptyResponse.body.error);

    const invalidTagResponse = await request(baseUrl, '/api/journal', {
      method: 'POST',
      body: JSON.stringify({ title: 'Valid', content: '', tag: 'Other' }),
    });
    assert.equal(invalidTagResponse.response.status, 400);

    const malformedResponse = await fetch(`${baseUrl}/api/journal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    });
    assert.equal(malformedResponse.status, 400);
    assert.ok((await malformedResponse.json()).error);

    const target = createdResponse.body.galleryItems.find((item) => !item.liked) ||
      createdResponse.body.galleryItems[0];
    assert.ok(target);
    const originalLiked = target.liked;
    const originalLikes = target.likes;
    const likedResponse = await request(baseUrl, `/api/gallery/${encodeURIComponent(target.id)}/toggle-like`, {
      method: 'POST',
    });
    assert.equal(likedResponse.response.status, 200);
    const liked = likedResponse.body.galleryItems.find((item) => item.id === target.id);
    assert.ok(liked);
    assert.equal(liked.liked, !originalLiked);
    assert.equal(liked.likes, originalLikes + (originalLiked ? -1 : 1));

  const updatedResponse = await request(baseUrl, `/api/journal/${encodeURIComponent(created.id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ title: 'API edited note', content: 'Edited content', tag: 'Design' }),
  });
  assert.equal(updatedResponse.response.status, 200);
  const updated = updatedResponse.body.entries.find((entry) => entry.id === created.id);
  assert.ok(updated);
  assert.equal(updated.title, 'API edited note');
  assert.equal(updated.content, 'Edited content');
  assert.equal(updated.tag, 'Design');

  const invalidUpdateResponse = await request(baseUrl, `/api/journal/${encodeURIComponent(created.id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ title: '', content: '', tag: 'Daily' }),
  });
  assert.equal(invalidUpdateResponse.response.status, 400);

  const missingUpdate = await request(baseUrl, '/api/journal/not-real', {
    method: 'PATCH',
    body: JSON.stringify({ title: 'Valid', content: 'Valid' }),
  });
  assert.equal(missingUpdate.response.status, 404);

  const deletedResponse = await request(baseUrl, `/api/journal/${encodeURIComponent(created.id)}`, {
    method: 'DELETE',
  });
    assert.equal(deletedResponse.response.status, 200);
    assert.ok(!deletedResponse.body.entries.some((entry) => entry.id === created.id));

    const missingDelete = await request(baseUrl, `/api/journal/${encodeURIComponent(created.id)}`, {
      method: 'DELETE',
    });
    assert.equal(missingDelete.response.status, 404);

    const missingLike = await request(baseUrl, '/api/gallery/not-real/toggle-like', { method: 'POST' });
    assert.equal(missingLike.response.status, 404);

    const unknownRoute = await request(baseUrl, '/api/not-real');
    assert.equal(unknownRoute.response.status, 404);
  } finally {
    await close(server);
  }
});

test('API-backed SQLite state persists across backend restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'pixel-cat-api-'));
  const databasePath = join(directory, 'studio.sqlite');
  let server;

  try {
    server = createStudioServer(databasePath);
    let baseUrl = await listen(server);
    const createdResponse = await request(baseUrl, '/api/journal', {
      method: 'POST',
      body: JSON.stringify({ title: 'Restart note', content: 'Still here', tag: 'Pixel Art' }),
    });
    const created = createdResponse.body.entries.find((entry) => entry.title === 'Restart note');
    assert.ok(created);
    await close(server);
    server = null;

    server = createStudioServer(databasePath);
    baseUrl = await listen(server);
    const restored = await request(baseUrl, '/api/state');
    assert.ok(restored.body.entries.some((entry) => entry.id === created.id));
    await close(server);
    server = null;
  } finally {
    if (server) await close(server);
    rmSync(directory, { recursive: true, force: true });
  }
});
