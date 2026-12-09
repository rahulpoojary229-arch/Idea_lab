import { test, expect } from '@playwright/test';
import { DatabaseSync } from 'node:sqlite';

function databaseQuery(sql, ...parameters) {
  const databasePath = process.env.PLAYWRIGHT_DATABASE_PATH;
  assertDatabasePath(databasePath);
  const db = new DatabaseSync(databasePath);
  try {
    return db.prepare(sql).get(...parameters);
  } finally {
    db.close();
  }
}

function assertDatabasePath(databasePath) {
  if (!databasePath) throw new Error('PLAYWRIGHT_DATABASE_PATH was not configured.');
}

async function openPage(page, name) {
  await page.locator('.sidebar').getByRole('button', { name, exact: true }).click();
}

test('verifies live UI, backend API, and SQLite persistence', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  const healthResponse = await page.request.get('http://127.0.0.1:3001/api/health');
  expect(healthResponse.status()).toBe(200);
  expect(await healthResponse.json()).toMatchObject({
    ok: true,
    database: 'sqlite',
    persistence: true,
  });

  await page.goto('/');
  await expect(page.getByText('Loading saved studio…')).toHaveCount(0);
  await expect(page.locator('.sidebar').getByRole('button', { name: 'Journal', exact: true })).toBeVisible();

  await openPage(page, 'Journal');
  await expect(page.getByRole('heading', { name: 'Studio Journal' })).toBeVisible();

  await page.getByRole('button', { name: 'Add Journal Note' }).click();
  await expect(page.getByRole('alert')).toContainText('Add a title or note body.');

  const noteTitle = `E2E pixel note ${Date.now()}`;
  await page.getByLabel('Entry Title').fill(noteTitle);
  await page.getByLabel('Notes', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Add Journal Note' }).click();

  let note = page.locator('.journal-entry-card').filter({ hasText: noteTitle });
  await expect(note).toBeVisible();
  await expect(note.locator('.journal-entry-body')).toHaveText(noteTitle);
  await expect(page.getByLabel('Entry Title')).toHaveValue('');
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue('');

  let savedRow = databaseQuery(
    'SELECT id, title, content, tag FROM journal_entries WHERE title = ?',
    noteTitle
  );
  expect(savedRow).toMatchObject({ title: noteTitle, content: noteTitle });
  const savedId = savedRow.id;

  await page.reload();
  await openPage(page, 'Journal');
  note = page.locator('.journal-entry-card').filter({ hasText: noteTitle });
  await expect(note).toBeVisible();

  await note.getByRole('button', { name: `Edit note ${noteTitle}` }).click();
  const editedTitle = `${noteTitle} edited`;
  await page.locator(`#journal-edit-title-${savedId}`).fill(editedTitle);
  await page.locator(`#journal-edit-content-${savedId}`).fill('Edited and persisted');
  await page.getByRole('button', { name: 'Save Changes' }).click();

  note = page.locator('.journal-entry-card').filter({ hasText: editedTitle });
  await expect(note).toBeVisible();
  await expect(note.locator('.journal-entry-body')).toHaveText('Edited and persisted');
  expect(databaseQuery(
    'SELECT title, content FROM journal_entries WHERE id = ?',
    savedId
  )).toMatchObject({ title: editedTitle, content: 'Edited and persisted' });

  await page.reload();
  await openPage(page, 'Journal');
  note = page.locator('.journal-entry-card').filter({ hasText: editedTitle });
  await expect(note).toBeVisible();

  await note.getByRole('button', { name: `Delete note ${editedTitle}` }).click();
  await expect(note).toHaveCount(0);
  expect(databaseQuery('SELECT id FROM journal_entries WHERE id = ?', savedId)).toBeUndefined();

  await page.reload();
  await openPage(page, 'Journal');
  await expect(page.locator('.journal-entry-card').filter({ hasText: editedTitle })).toHaveCount(0);

  await page.getByRole('button', { name: 'Back to Home' }).click();
  await page.getByRole('button', { name: 'Create quick journal note' }).click();
  const quickTitle = `E2E quick note ${Date.now()}`;
  await page.getByLabel('Note Title').fill(quickTitle);
  await page.getByLabel('Note', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Save Note' }).click();
  await expect(page.getByRole('dialog', { name: 'Quick Note' })).toHaveCount(0);

  await openPage(page, 'Journal');
  let quickNote = page.locator('.journal-entry-card').filter({ hasText: quickTitle });
  await expect(quickNote).toBeVisible();
  await quickNote.getByRole('button', { name: `Delete note ${quickTitle}` }).click();
  await expect(quickNote).toHaveCount(0);

  await page.getByRole('button', { name: 'Back to Home' }).click();
  await openPage(page, 'Gallery');
  await expect(page.getByRole('heading', { name: 'Pixel Cat Gallery' })).toBeVisible();

  const artwork = page.locator('.gallery-card').first();
  await expect(artwork).toBeVisible();
  const artworkTitle = await artwork.locator('.gallery-card-title').innerText();
  const likeButton = artwork.getByRole('button', { name: `Favourite ${artworkTitle}` });
  const wasLiked = (await likeButton.getAttribute('aria-pressed')) === 'true';
  const originalCount = Number(await likeButton.locator('span').innerText());
  const originalDatabaseCount = databaseQuery(
    'SELECT likes FROM gallery_items ORDER BY rowid LIMIT 1'
  ).likes;
  expect(originalDatabaseCount).toBe(originalCount);

  await likeButton.click();
  await expect(likeButton).toHaveAttribute('aria-pressed', String(!wasLiked));
  await expect(likeButton.locator('span')).toHaveText(String(originalCount + (wasLiked ? -1 : 1)));

  await page.reload();
  await openPage(page, 'Gallery');
  const restoredArtwork = page.locator('.gallery-card').filter({ hasText: artworkTitle }).first();
  const restoredLikeButton = restoredArtwork.getByRole('button', { name: `Favourite ${artworkTitle}` });
  await expect(restoredLikeButton).toHaveAttribute('aria-pressed', String(!wasLiked));
  await expect(restoredLikeButton.locator('span')).toHaveText(String(originalCount + (wasLiked ? -1 : 1)));

  await restoredArtwork.getByRole('button', { name: 'Inspect' }).click();
  await expect(page.getByRole('dialog', { name: artworkTitle })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: artworkTitle })).toHaveCount(0);

  await restoredLikeButton.click();
  await expect(restoredLikeButton).toHaveAttribute('aria-pressed', String(wasLiked));
  await expect(restoredLikeButton.locator('span')).toHaveText(String(originalCount));
  expect(databaseQuery(
    'SELECT likes FROM gallery_items ORDER BY rowid LIMIT 1'
  ).likes).toBe(originalCount);

  await page.locator('.sidebar').getByRole('button', { name: 'Doubt Chat' }).click();
  const chat = page.locator('.chatbot-panel');
  await expect(chat).toBeVisible();
  let chatRequest = null;
  await page.route('**/api/chat', async (route) => {
    chatRequest = route.request().postDataJSON();
    await route.fulfill({
      json: { reply: 'Mocked Gemini verified response', provider: 'gemini', model: 'gemini-4-hydrogen' },
    });
  });
  await chat.getByPlaceholder('Ask your doubt or describe the photo...').fill('Check my math solution');
  await chat.getByRole('button', { name: 'Send doubt' }).click();
  await expect(chat.locator('.chat-bubble.user').filter({ hasText: 'Check my math solution' })).toBeVisible();
  await expect(chat.locator('.chat-bubble.bot').filter({ hasText: 'Mocked Gemini verified response' })).toBeVisible();
  expect(chatRequest.message).toBe('Check my math solution');
  expect(chatRequest.attachments).toEqual([]);
  expect(chatRequest.history.some((item) => item.text.includes('Check my math solution'))).toBe(false);
  await chat.getByRole('button', { name: 'Clear chat history' }).click();
  await chat.getByRole('button', { name: 'Close chatbot panel' }).click();

  expect(pageErrors).toEqual([]);
});

test('Doubt Chat renders Manus provider responses', async ({ page }) => {
  await page.route('**/api/chat', async (route) => {
    await route.fulfill({ json: { reply: 'Manus answer', provider: 'manus', agentProfile: 'lite' } });
  });

  await page.goto('/');
  await page.locator('.sidebar').getByRole('button', { name: 'Doubt Chat' }).click();
  const chat = page.locator('.chatbot-panel');
  await chat.getByPlaceholder('Ask your doubt or describe the photo...').fill('hello');
  await chat.getByRole('button', { name: 'Send doubt' }).click();
  await expect(chat.locator('.chat-bubble.bot').filter({ hasText: 'Manus answer' })).toBeVisible();
});

test('removes pre-composer prompts/privacy lines and explains backend network failures', async ({ page }) => {
  await page.route('**/api/chat', async (route) => route.abort());

  await page.goto('/');
  await page.locator('.sidebar').getByRole('button', { name: 'Doubt Chat' }).click();
  const chat = page.locator('.chatbot-panel');
  await expect(chat).toBeVisible();

  await expect(chat.getByRole('button', { name: 'Explain this step-by-step' })).toHaveCount(0);
  await expect(chat.getByRole('button', { name: 'Check my math solution' })).toHaveCount(0);
  await expect(chat.getByRole('button', { name: 'Debug this code error' })).toHaveCount(0);
  await expect(chat.getByText(/PNG\/JPEG images are sent to Gemini only when you press Send/)).toHaveCount(0);
  await expect(chat.getByText(/Free-tier content \+ responses may improve Google products/)).toHaveCount(0);

  await chat.getByPlaceholder('Ask your doubt or describe the photo...').fill('hello');
  await chat.getByRole('button', { name: 'Send doubt' }).click();
  await expect(chat.getByRole('alert').filter({ hasText: 'Could not reach chatbot backend.' })).toBeVisible();
  await expect(chat.getByRole('alert').filter({ hasText: '/api/health' })).toBeVisible();
});

test('shows provider errors and retries without duplicating the user message', async ({ page }) => {
  let attempts = 0;
  await page.route('**/api/chat', async (route) => {
    attempts++;
    if (attempts === 1) {
      await route.fulfill({ status: 429, json: { error: 'Free-tier rate limit reached.', code: 'rate_limited' } });
      return;
    }
    await route.fulfill({ json: { reply: 'Retry succeeded', provider: 'gemini', model: 'gemini-4-hydrogen' } });
  });

  await page.goto('/');
  await page.locator('.sidebar').getByRole('button', { name: 'Doubt Chat' }).click();
  const chat = page.locator('.chatbot-panel');
  await chat.getByPlaceholder('Ask your doubt or describe the photo...').fill('Retry test');
  await chat.getByRole('button', { name: 'Send doubt' }).click();

  await expect(chat.getByRole('alert').filter({ hasText: 'Free-tier rate limit reached.' })).toBeVisible();
  await expect(chat.getByRole('button', { name: 'Retry' })).toBeVisible();
  await chat.getByRole('button', { name: 'Retry' }).click();
  await expect(chat.locator('.chat-bubble.bot').filter({ hasText: 'Retry succeeded' })).toBeVisible();
  await expect(chat.locator('.chat-bubble.user').filter({ hasText: 'Retry test' })).toHaveCount(1);
});

test('captures safe camera and screen snapshots and sends them as PNG/JPEG attachments', async ({ page }) => {
  await page.addInitScript(() => {
    const streams = [];
    const canvases = [];
    window.__testStreams = streams;
    window.__testCanvases = canvases;

    function makeStream() {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#000';
      ctx.fillRect(8, 8, 16, 16);
      const stream = canvas.captureStream();
      streams.push(stream);
      canvases.push(canvas);
      return stream;
    }

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: async () => makeStream(),
        getDisplayMedia: async () => makeStream(),
      },
    });
  });

  let chatRequest = null;
  await page.route('**/api/chat', async (route) => {
    chatRequest = route.request().postDataJSON();
    await route.fulfill({ json: { reply: 'Captured images received', provider: 'gemini', model: 'gemini-4-hydrogen' } });
  });

  await page.goto('/');
  await page.locator('.sidebar').getByRole('button', { name: 'Doubt Chat' }).click();
  const chat = page.locator('.chatbot-panel');

  await chat.getByRole('button', { name: 'Take Photo' }).click();
  await page.waitForFunction(() => document.querySelector('.media-preview-video')?.videoWidth > 0);
  await chat.getByRole('button', { name: 'Capture Photo' }).click();
  await expect(chat.locator('.pending-thumb-img')).toHaveCount(1);

  await chat.getByRole('button', { name: 'Screen Share' }).click();
  await page.waitForFunction(() => document.querySelector('.media-preview-video')?.videoWidth > 0);
  await chat.getByRole('button', { name: 'Snap Screen' }).click();
  await expect(chat.locator('.pending-thumb-img')).toHaveCount(2);

  await chat.getByPlaceholder('Ask your doubt or describe the photo...').fill('Check these safe snapshots.');
  await chat.getByRole('button', { name: 'Send doubt' }).click();
  await expect(chat.locator('.chat-bubble.bot').filter({ hasText: 'Captured images received' })).toBeVisible();

  expect(chatRequest.attachments.map((attachment) => attachment.source)).toEqual(['camera', 'screen']);
  expect(chatRequest.attachments.map((attachment) => attachment.mimeType)).toEqual(['image/png', 'image/png']);
  expect(chatRequest.attachments.every((attachment) => attachment.data)).toBe(true);

  await chat.getByRole('button', { name: 'Stop Share' }).click();
  await expect.poll(async () => page.evaluate(() =>
    window.__testStreams.every((stream) => stream.getTracks().every((track) => track.readyState === 'ended'))
  )).toBe(true);
});

test('sends multiple PNG + JPEG images and bounded earlier-image multi-turn history in memory', async ({ page }) => {
  const safePng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64'
  );
  const jpegDataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 20;
    canvas.height = 20;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 20, 20);
    return canvas.toDataURL('image/jpeg', 0.9);
  });
  const safeJpeg = Buffer.from(jpegDataUrl.split(',')[1], 'base64');

  const requests = [];
  await page.route('**/api/chat', async (route) => {
    const body = route.request().postDataJSON();
    requests.push(body);
    await route.fulfill({
      json: { reply: `Answer ${requests.length}`, provider: 'gemini', model: 'gemini-4-hydrogen' },
    });
  });

  await page.goto('/');
  await page.locator('.sidebar').getByRole('button', { name: 'Doubt Chat' }).click();
  const chat = page.locator('.chatbot-panel');
  const input = chat.getByPlaceholder('Ask your doubt or describe the photo...');
  const send = chat.getByRole('button', { name: 'Send doubt' });

  await input.fill('Remember this safe image.');
  await chat.locator('input[type="file"]').setInputFiles([
    { name: 'safe.png', mimeType: 'image/png', buffer: safePng },
    { name: 'safe.jpg', mimeType: 'image/jpeg', buffer: safeJpeg },
  ]);
  await expect(chat.locator('.pending-thumb-img')).toHaveCount(2);
  await expect(send).toBeEnabled();
  await send.click();
  await expect(chat.locator('.chat-bubble.bot').filter({ hasText: 'Answer 1' })).toBeVisible();

  expect(requests[0].attachments).toHaveLength(2);
  expect(requests[0].attachments.map((attachment) => attachment.mimeType).sort()).toEqual(['image/jpeg', 'image/png']);
  expect(requests[0].attachments.every((attachment) => attachment.source === 'upload' && attachment.data)).toBe(true);

  await input.fill('What was in my image?');
  await send.click();
  await expect(chat.locator('.chat-bubble.bot').filter({ hasText: 'Answer 2' })).toBeVisible();

  expect(requests[1].attachments).toEqual([]);
  const firstUserTurn = requests[1].history.find((item) => item.text === 'Remember this safe image.');
  expect(firstUserTurn).toBeTruthy();
  expect(firstUserTurn.attachments.map((attachment) => attachment.mimeType).sort()).toEqual(['image/jpeg', 'image/png']);
  expect(requests[1].history.some((item) => item.sender === 'bot' && item.text === 'Answer 1')).toBe(true);

  await page.reload();
  await expect(chat).toHaveCount(0);
});

test('verifies live mobile navigation and responsive rendering', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.mobile-header')).toBeVisible();
  await expect(page.locator('.mobile-bottom-nav')).toBeVisible();

  await page.locator('.mobile-bottom-nav').getByRole('button', { name: 'Journal' }).click();
  await expect(page.getByRole('heading', { name: 'Studio Journal' })).toBeVisible();

  await page.locator('.mobile-bottom-nav').getByRole('button', { name: 'Gallery' }).click();
  await expect(page.getByRole('heading', { name: 'Pixel Cat Gallery' })).toBeVisible();

  await page.locator('.mobile-bottom-nav').getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Studio Settings' })).toBeVisible();
});
