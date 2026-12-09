const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export function dataUrlToInlineImage(dataUrl) {
  if (typeof dataUrl !== 'string') throw new Error('Image data is invalid.');
  const match = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=\r\n]+)$/.exec(dataUrl);
  if (!match) throw new Error('Only valid PNG/JPEG data URLs are supported.');
  return { mimeType: match[1], data: match[2].replace(/\s/g, '') };
}

export function serializeAttachment(attachment) {
  const image = dataUrlToInlineImage(attachment.dataUrl);
  return {
    ...image,
    source: attachment.source,
    label: attachment.label || 'Image',
  };
}

export async function sendChatMessage({ message, attachments = [], history = [] }, { signal } = {}) {
  const response = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, attachments, history }),
    signal,
  });

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(result?.error || `Chat request failed with status ${response.status}.`);
    error.code = result?.code;
    error.retryAfter = result?.retryAfter;
    error.retryable = [429, 503, 504].includes(response.status);
    error.status = response.status;
    throw error;
  }

  return result;
}
