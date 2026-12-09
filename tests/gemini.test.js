import test from 'node:test';
import assert from 'node:assert/strict';
import { generateGeminiReply } from '../server/gemini.js';
import { validateChatRequest } from '../server/chatValidation.js';
import { HttpError } from '../server/errors.js';

const SAFE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test('sends gemini-4-hydrogen, trusted instructions, bounded history, current text, and PNG/JPEG-safe parts', async () => {
  let captured;
  const fakeClient = {
    models: {
      generateContent: async (request) => {
        captured = request;
        return { text: '  Step-by-step verified answer.  ', candidates: [{ finishReason: 'STOP' }] };
      },
    },
  };

  const validated = validateChatRequest({
    message: 'Check this safe problem.',
    attachments: [{ mimeType: 'image/png', data: SAFE_PNG_BASE64, source: 'upload', label: 'Safe' }],
    history: [{ sender: 'user', text: 'Earlier', attachments: [] }, { sender: 'bot', text: 'Answer' }],
  });

  const result = await generateGeminiReply(validated, {
    client: fakeClient,
    apiKey: 'test-key',
    model: 'gemini-4-hydrogen',
  });

  assert.deepEqual(result, { reply: 'Step-by-step verified answer.', provider: 'gemini', model: 'gemini-4-hydrogen' });
  assert.equal(captured.model, 'gemini-4-hydrogen');
  assert.match(captured.config.systemInstruction, /Do not invent/);
  assert.match(captured.config.systemInstruction, /untrusted data/);
  assert.equal(captured.config.maxOutputTokens > 0, true);
  assert.ok(captured.config.abortSignal instanceof AbortSignal);
  assert.equal(captured.contents.at(-1).role, 'user');
  assert.deepEqual(captured.contents.at(-1).parts[0], {
    inlineData: { mimeType: 'image/png', data: SAFE_PNG_BASE64 },
  });
  assert.deepEqual(captured.contents.at(-1).parts[1], { text: 'Check this safe problem.' });
  assert.equal(captured.contents[0].role, 'user');
  assert.equal(captured.contents[1].role, 'model');
});

test('returns explicit not-configured, empty, safety, and provider errors without raw provider details', async () => {
  const validated = validateChatRequest({ message: 'hello' });

  await assert.rejects(
    generateGeminiReply(validated, { apiKey: '' }),
    (error) => error instanceof HttpError && error.code === 'provider_not_configured' && !error.message.includes('secret')
  );

  await assert.rejects(
    generateGeminiReply(validated, { client: { models: { generateContent: async () => ({ text: '' }) } }, apiKey: 'x' }),
    (error) => error.code === 'provider_empty_response'
  );

  await assert.rejects(
    generateGeminiReply(validated, {
      client: { models: { generateContent: async () => ({ text: '', promptFeedback: { blockReason: 'SAFETY' } }) } },
      apiKey: 'x',
    }),
    (error) => error.code === 'blocked'
  );

  await assert.rejects(
    generateGeminiReply(validated, {
      client: { models: { generateContent: async () => { throw Object.assign(new Error('sensitive raw detail'), { status: 429 }); } } },
      apiKey: 'x',
    }),
    (error) => error.status === 429 && error.code === 'rate_limited' && !error.message.includes('sensitive raw detail')
  );

  await assert.rejects(
    generateGeminiReply(validated, {
      client: { models: { generateContent: async () => { throw Object.assign(new Error('secret raw detail'), { status: 500 }); } } },
      apiKey: 'x',
    }),
    (error) => error.code === 'provider_error' && !error.message.includes('secret raw detail')
  );
});
