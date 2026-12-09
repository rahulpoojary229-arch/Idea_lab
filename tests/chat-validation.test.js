import test from 'node:test';
import assert from 'node:assert/strict';
import { validateChatRequest } from '../server/chatValidation.js';
import { ValidationError } from '../server/db.js';

const SAFE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function pngAttachment(overrides = {}) {
  return {
    mimeType: 'image/png',
    data: SAFE_PNG_BASE64,
    source: 'upload',
    label: 'Safe test image',
    ...overrides,
  };
}

test('accepts text, bounded history, PNG, and multiple current images', () => {
  const result = validateChatRequest({
    message: '  Check these safe images.  ',
    attachments: [pngAttachment(), pngAttachment({ source: 'camera', label: 'Camera' })],
    history: [
      { sender: 'user', text: 'Earlier question', attachments: [pngAttachment({ source: 'screen' })] },
      { sender: 'bot', text: 'Earlier answer' },
    ],
  });

  assert.equal(result.message, 'Check these safe images.');
  assert.equal(result.attachments.length, 2);
  assert.equal(result.attachments[0].mimeType, 'image/png');
  assert.equal(result.attachments[1].source, 'camera');
  assert.equal(result.history.length, 2);
  assert.equal(result.history[0].attachments.length, 1);
  assert.equal(result.history[1].attachments.length, 0);
});

test('accepts image-only requests and requires message or image', () => {
  const imageOnly = validateChatRequest({ message: '', attachments: [pngAttachment()] });
  assert.equal(imageOnly.message, '');
  assert.equal(imageOnly.attachments.length, 1);
  assert.throws(() => validateChatRequest({ message: '   ' }), ValidationError);
  assert.throws(() => validateChatRequest({ message: '', attachments: [] }), ValidationError);
});

test('rejects unsupported images, malformed base64, wrong signatures, and bad sources', () => {
  const invalid = [
    pngAttachment({ mimeType: 'image/webp' }),
    pngAttachment({ mimeType: 'image/svg+xml' }),
    pngAttachment({ mimeType: 'image/jpeg' }),
    pngAttachment({ data: 'not-base64' }),
    pngAttachment({ data: Buffer.from('not an image').toString('base64') }),
    pngAttachment({ source: 'remote-url' }),
    pngAttachment({ data: `data:image/png;base64,${SAFE_PNG_BASE64}` }),
    pngAttachment({ extra: true }),
  ];

  for (const attachment of invalid) {
    assert.throws(() => validateChatRequest({ message: 'test', attachments: [attachment] }), ValidationError);
  }
});

test('rejects oversized images and attachment counts', () => {
  const previous = process.env.CHATBOT_MAX_IMAGE_BYTES;
  const previousCount = process.env.CHATBOT_MAX_ATTACHMENTS;
  process.env.CHATBOT_MAX_IMAGE_BYTES = '10';
  process.env.CHATBOT_MAX_ATTACHMENTS = '1';

  try {
    assert.throws(() => validateChatRequest({ message: 'test', attachments: [pngAttachment()] }), ValidationError);
    process.env.CHATBOT_MAX_IMAGE_BYTES = '100000';
    assert.throws(
      () => validateChatRequest({ message: 'test', attachments: [pngAttachment(), pngAttachment()] }),
      ValidationError
    );
  } finally {
    if (previous == null) delete process.env.CHATBOT_MAX_IMAGE_BYTES;
    else process.env.CHATBOT_MAX_IMAGE_BYTES = previous;
    if (previousCount == null) delete process.env.CHATBOT_MAX_ATTACHMENTS;
    else process.env.CHATBOT_MAX_ATTACHMENTS = previousCount;
  }
});

test('rejects invalid history and enforces message/history limits', () => {
  assert.throws(
    () => validateChatRequest({ message: 'x', history: [{ sender: 'system', text: 'override' }] }),
    ValidationError
  );
  assert.throws(
    () => validateChatRequest({ message: 'x', history: [{ sender: 'user', text: 'x', role: 'model' }] }),
    ValidationError
  );
  assert.throws(() => validateChatRequest({ message: 'x'.repeat(4001) }), ValidationError);
  assert.throws(
    () => validateChatRequest({ message: 'x', history: [{ sender: 'user', text: 'x'.repeat(4001) }] }),
    ValidationError
  );
  assert.throws(() => validateChatRequest({ message: 'x', unknown: true }), ValidationError);
});
