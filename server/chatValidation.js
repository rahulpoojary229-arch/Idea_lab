import { ValidationError } from './db.js';

export const SUPPORTED_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg'];
export const SUPPORTED_SOURCES = ['camera', 'upload', 'screen'];

function integerEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

export function getChatLimits() {
  const maxAttachments = integerEnv('CHATBOT_MAX_ATTACHMENTS', 4);
  return {
    maxMessageChars: integerEnv('CHATBOT_MAX_MESSAGE_CHARS', 4000),
    maxAttachments,
    maxImageBytes: integerEnv('CHATBOT_MAX_IMAGE_BYTES', 4 * 1024 * 1024),
    maxTotalImageBytes: integerEnv('CHATBOT_MAX_TOTAL_IMAGE_BYTES', 12 * 1024 * 1024),
    maxImageDimension: integerEnv('CHATBOT_MAX_IMAGE_DIMENSION', 2048),
    maxImagePixels: integerEnv('CHATBOT_MAX_IMAGE_PIXELS', 4_000_000),
    maxHistoryMessages: integerEnv('CHATBOT_MAX_HISTORY_MESSAGES', 20),
    maxHistoryChars: integerEnv('CHATBOT_MAX_HISTORY_CHARS', 24_000),
  };
}

function requireObject(value, field) {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    throw new ValidationError(`${field} must be an object.`);
  }
  return value;
}

function requireString(value, field, { trim = true } = {}) {
  if (value == null) return '';
  if (typeof value !== 'string') throw new ValidationError(`${field} must be a string.`);
  return trim ? value.trim() : value;
}

function requireKnownFields(value, allowed, field) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) throw new ValidationError(`Unknown ${field} field.`);
  }
}

function decodeBase64(value, field) {
  if (!value || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    throw new ValidationError(`${field} must contain valid base64.`);
  }

  const buffer = Buffer.from(value, 'base64');
  const original = value.replace(/=+$/, '');
  const roundTrip = buffer.toString('base64').replace(/=+$/, '');
  if (original !== roundTrip) throw new ValidationError(`${field} must contain valid base64.`);
  return buffer;
}

function validatePng(buffer, limits) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length < 33 || !buffer.subarray(0, 8).equals(signature)) return null;
  if (buffer.toString('ascii', 12, 16) !== 'IHDR') throw new ValidationError('PNG image header is invalid.');

  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  if (!width || !height) throw new ValidationError('PNG image dimensions are invalid.');
  if (buffer.lastIndexOf(Buffer.from('IEND')) === -1) throw new ValidationError('PNG image is truncated.');
  return { width, height };
}

function validateJpeg(buffer) {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  if (buffer[buffer.length - 2] !== 0xff || buffer[buffer.length - 1] !== 0xd9) {
    throw new ValidationError('JPEG image is truncated.');
  }

  const startOfFrame = new Set([
    0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7,
    0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
  ]);
  let offset = 2;

  while (offset + 3 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset++;
      continue;
    }

    let markerOffset = offset + 1;
    while (buffer[markerOffset] === 0xff) markerOffset++;
    const marker = buffer[markerOffset];
    offset = markerOffset + 1;

    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (marker === 0xd9 || marker === 0xda) break;
    if (offset + 2 > buffer.length) break;

    const segmentLength = buffer.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > buffer.length) {
      throw new ValidationError('JPEG image is truncated.');
    }

    if (startOfFrame.has(marker)) {
      if (offset + 7 > buffer.length) throw new ValidationError('JPEG dimensions are invalid.');
      const height = buffer.readUInt16BE(offset + 3);
      const width = buffer.readUInt16BE(offset + 5);
      if (!width || !height) throw new ValidationError('JPEG dimensions are invalid.');
      return { width, height };
    }

    offset += segmentLength;
  }

  throw new ValidationError('JPEG dimensions could not be read.');
}

function validateImageDimensions(dimensions, limits) {
  if (!dimensions) throw new ValidationError('Image contents do not match declared PNG/JPEG type.');
  const { width, height } = dimensions;
  if (Math.max(width, height) > limits.maxImageDimension) {
    throw new ValidationError(`Image dimensions must not exceed ${limits.maxImageDimension} px.`);
  }
  if (width * height > limits.maxImagePixels) {
    throw new ValidationError(`Image must not exceed ${limits.maxImagePixels} pixels.`);
  }
}

function validateAttachment(attachment, field, limits) {
  requireObject(attachment, field);
  requireKnownFields(attachment, ['mimeType', 'data', 'source', 'label'], field);

  const mimeType = requireString(attachment.mimeType, `${field}.mimeType`);
  if (!SUPPORTED_IMAGE_MIME_TYPES.includes(mimeType)) {
    throw new ValidationError('Only PNG and JPEG images are supported.');
  }

  const source = requireString(attachment.source, `${field}.source`);
  if (!SUPPORTED_SOURCES.includes(source)) throw new ValidationError('Unsupported image source.');

  const data = requireString(attachment.data, `${field}.data`, { trim: false });
  const buffer = decodeBase64(data, `${field}.data`);
  if (buffer.length === 0 || buffer.length > limits.maxImageBytes) {
    throw new ValidationError(`Image must not exceed ${limits.maxImageBytes} bytes.`);
  }

  const dimensions = mimeType === 'image/png' ? validatePng(buffer, limits) : validateJpeg(buffer);
  if (dimensions == null && mimeType === 'image/jpeg') {
    throw new ValidationError('Image contents do not match declared PNG/JPEG type.');
  }
  validateImageDimensions(dimensions, limits);

  const label = requireString(attachment.label, `${field}.label`).slice(0, 200);
  return { mimeType, data, source, label, byteLength: buffer.length };
}

function publicAttachment(attachment) {
  return {
    mimeType: attachment.mimeType,
    data: attachment.data,
    source: attachment.source,
    label: attachment.label,
  };
}

function selectRecentHistoryImages(history, currentImages, limits) {
  let totalImages = currentImages.length;
  let totalImageBytes = currentImages.reduce((sum, attachment) => sum + attachment.byteLength, 0);
  const selected = new Map();

  if (totalImageBytes > limits.maxTotalImageBytes) {
    throw new ValidationError('Total image data is too large.');
  }

  for (let messageIndex = history.length - 1; messageIndex >= 0; messageIndex--) {
    if (totalImages >= limits.maxAttachments) break;
    const rawAttachments = history[messageIndex].rawAttachments || [];
    for (let attachmentIndex = rawAttachments.length - 1; attachmentIndex >= 0; attachmentIndex--) {
      if (totalImages >= limits.maxAttachments) break;

      let attachment;
      try {
        attachment = validateAttachment(
          rawAttachments[attachmentIndex],
          `history[${messageIndex}].attachments[${attachmentIndex}]`,
          limits
        );
      } catch {
        continue;
      }

      if (totalImageBytes + attachment.byteLength > limits.maxTotalImageBytes) continue;
      selected.set(`${messageIndex}:${attachmentIndex}`, attachment);
      totalImages++;
      totalImageBytes += attachment.byteLength;
    }
  }

  return selected;
}

export function validateChatRequest(input = {}) {
  requireObject(input, 'Chat request');
  requireKnownFields(input, ['message', 'attachments', 'history'], 'chat request');
  const limits = getChatLimits();

  const message = requireString(input.message, 'message');
  if (message.length > limits.maxMessageChars) {
    throw new ValidationError(`Message must be ${limits.maxMessageChars} characters or fewer.`);
  }

  const rawAttachments = input.attachments == null ? [] : input.attachments;
  if (!Array.isArray(rawAttachments)) throw new ValidationError('attachments must be an array.');
  if (rawAttachments.length > limits.maxAttachments) {
    throw new ValidationError(`No more than ${limits.maxAttachments} images per message are allowed.`);
  }

  const currentImages = rawAttachments.map((attachment, index) =>
    validateAttachment(attachment, `attachments[${index}]`, limits)
  );

  const currentImageBytes = currentImages.reduce((sum, attachment) => sum + attachment.byteLength, 0);
  if (currentImageBytes > limits.maxTotalImageBytes) {
    throw new ValidationError('Total image data is too large.');
  }

  if (!message && currentImages.length === 0) throw new ValidationError('Add a message or image.');

  const rawHistory = input.history == null ? [] : input.history;
  if (!Array.isArray(rawHistory)) throw new ValidationError('history must be an array.');
  if (rawHistory.length > limits.maxHistoryMessages) {
    throw new ValidationError(`History must contain no more than ${limits.maxHistoryMessages} messages.`);
  }

  let historyChars = 0;
  const history = rawHistory.map((item, index) => {
    requireObject(item, `history[${index}]`);
    requireKnownFields(item, ['sender', 'text', 'attachments'], `history[${index}]`);
    const sender = requireString(item.sender, `history[${index}].sender`);
    if (sender !== 'user' && sender !== 'bot') throw new ValidationError('Unsupported history sender.');

    const text = requireString(item.text, `history[${index}].text`);
    if (text.length > limits.maxMessageChars) {
      throw new ValidationError(`History message exceeds ${limits.maxMessageChars} characters.`);
    }
    historyChars += text.length;
    if (historyChars > limits.maxHistoryChars) throw new ValidationError('History is too long.');

    const attachments = item.attachments == null ? [] : item.attachments;
    if (!Array.isArray(attachments)) throw new ValidationError(`history[${index}].attachments must be an array.`);
    if (attachments.length > limits.maxAttachments) {
      throw new ValidationError(`Too many images in history message ${index}.`);
    }

    return { sender, text, rawAttachments: attachments, index };
  });

  const selectedHistoryImages = selectRecentHistoryImages(history, currentImages, limits);
  const providerHistory = history.map((item) => {
    const attachments = (item.rawAttachments || [])
      .map((_, attachmentIndex) => selectedHistoryImages.get(`${item.index}:${attachmentIndex}`))
      .filter(Boolean)
      .map(publicAttachment);

    return { sender: item.sender, text: item.text, attachments };
  });

  return {
    message,
    attachments: currentImages.map(publicAttachment),
    history: providerHistory,
    limits,
    totalImageBytes:
      currentImageBytes +
      [...selectedHistoryImages.values()].reduce((sum, attachment) => sum + attachment.byteLength, 0),
  };
}
