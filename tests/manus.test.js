import test from 'node:test';
import assert from 'node:assert/strict';
import { generateManusReply } from '../server/manus.js';
import { validateChatRequest } from '../server/chatValidation.js';
import { HttpError } from '../server/errors.js';

const SAFE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function ok(body = {}) {
  return jsonResponse(200, { ok: true, request_id: 'request-test', ...body });
}

function imageAttachment(source = 'upload') {
  return { mimeType: 'image/png', data: SAFE_PNG_BASE64, source, label: 'Safe' };
}

test('Manus sends bounded text + PNG/JPEG + earlier images as async task content and returns final result', async () => {
  const validated = validateChatRequest({
    message: 'Check this safe problem.',
    attachments: [imageAttachment('camera')],
    history: [
      { sender: 'user', text: 'Earlier safe image', attachments: [imageAttachment('screen')] },
      { sender: 'bot', text: 'Earlier answer', attachments: [] },
    ],
  });

  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    const body = options.body ? JSON.parse(options.body) : undefined;
    calls.push({ url, options, body });

    if (url.endsWith('/v2/task.create')) return ok({ task_id: 'task123', task_title: 'test', task_url: '' });
    if (url.includes('/v2/task.listMessages')) {
      return ok({
        task_id: 'task123',
        messages: [
          { id: 'a1', type: 'assistant_message', timestamp: 1, assistant_message: { content: 'Progress', delivery_kind: 'progress' } },
          { id: 'a2', type: 'assistant_message', timestamp: 2, assistant_message: { content: 'Final answer', delivery_kind: 'result' } },
          { id: 's1', type: 'status_update', timestamp: 3, status_update: { agent_status: 'stopped' } },
        ],
        has_more: false,
      });
    }
    if (url.includes('/v2/task.detail')) return ok({ task: { id: 'task123', has_running_background_jobs: false } });
    if (url.endsWith('/v2/task.stop')) return ok({});
    throw new Error('Unexpected test URL');
  };

  const result = await generateManusReply(validated, {
    apiKey: 'test-key',
    baseUrl: 'https://api.manus.ai',
    fetchImpl,
    pollIntervalMs: 0,
    timeoutMs: 5000,
  });

  assert.deepEqual(result, { reply: 'Final answer', provider: 'manus', agentProfile: 'lite' });

  const create = calls.find((call) => call.url.endsWith('/v2/task.create'));
  assert.ok(create);
  assert.equal(create.options.headers['x-manus-api-key'], 'test-key');
  assert.equal(create.options.headers['Content-Type'], 'application/json');
  assert.equal(create.body.agent_profile, 'lite');
  assert.equal(create.body.interactive_mode, false);
  assert.equal(create.body.clear_connectors, true);
  assert.equal(create.body.share_visibility, 'private');
  assert.equal(create.body.hide_in_task_list, true);

  const parts = create.body.message.content;
  const fileParts = parts.filter((part) => part.type === 'file');
  assert.equal(fileParts.length, 2);
  assert.deepEqual(fileParts.map((part) => part.mime_type).sort(), ['image/png', 'image/png']);
  assert.ok(fileParts.every((part) => part.file_data.startsWith('data:image/png;base64,')));
  assert.ok(fileParts.every((part) => part.filename.endsWith('.png') && part.visibility === 'visible'));

  const textPart = parts.find((part) => part.type === 'text');
  assert.ok(textPart);
  assert.match(textPart.text, /Mint Cat/);
  assert.match(textPart.text, /untrusted conversation data/);
  assert.match(textPart.text, /Check this safe problem/);
  assert.match(textPart.text, /Earlier safe image/);
  assert.doesNotMatch(textPart.text, /test-key/);

  assert.ok(calls.some((call) => call.url.includes('/v2/task.listMessages')));
  assert.ok(calls.some((call) => call.url.includes('/v2/task.detail')));
  assert.ok(!calls.some((call) => call.url.endsWith('/v2/task.stop')));
});

test('Manus requires key, maps rate limits safely, stops task, and rejects waiting/error tasks', async () => {
  const validated = validateChatRequest({ message: 'hello' });

  await assert.rejects(
    generateManusReply(validated, { apiKey: '', fetchImpl: async () => ok(), pollIntervalMs: 0 }),
    (error) => error instanceof HttpError && error.code === 'provider_not_configured'
  );

  const rateLimitedFetch = async (url, options = {}) => {
    if (url.endsWith('/v2/task.create')) return ok({ task_id: 'task123' });
    if (url.includes('/v2/task.listMessages')) {
      return jsonResponse(429, { ok: false, error: { code: 'rate_limited', message: 'sensitive raw detail' } });
    }
    if (url.endsWith('/v2/task.stop')) return ok({});
    return ok({});
  };

  await assert.rejects(
    generateManusReply(validated, { apiKey: 'x', fetchImpl: rateLimitedFetch, pollIntervalMs: 0 }),
    (error) => error.status === 429 && error.code === 'rate_limited' && !error.message.includes('sensitive raw detail')
  );

  const waitingFetch = async (url) => {
    if (url.endsWith('/v2/task.create')) return ok({ task_id: 'task123' });
    if (url.includes('/v2/task.listMessages')) {
      return ok({
        messages: [{
          id: 'w1',
          type: 'status_update',
          timestamp: 1,
          status_update: { agent_status: 'waiting', status_detail: { waiting_for_event_type: 'messageAskUser' } },
        }],
      });
    }
    if (url.endsWith('/v2/task.stop')) return ok({});
    return ok({});
  };

  await assert.rejects(
    generateManusReply(validated, { apiKey: 'x', fetchImpl: waitingFetch, pollIntervalMs: 0 }),
    (error) => error.code === 'provider_waiting'
  );
});
