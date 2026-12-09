const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.error || `Request failed with status ${response.status}.`);
  }
  return result;
}

export function loadStudioState() {
  return request('/state');
}

export function createJournalEntry(entry) {
  return request('/journal', {
    method: 'POST',
    body: JSON.stringify(entry),
  });
}

export function updateJournalEntry(entryId, entry) {
  return request(`/journal/${encodeURIComponent(entryId)}`, {
    method: 'PATCH',
    body: JSON.stringify(entry),
  });
}

export function deleteJournalEntry(entryId) {
  return request(`/journal/${encodeURIComponent(entryId)}`, {
    method: 'DELETE',
  });
}

export function toggleGalleryLike(artId) {
  return request(`/gallery/${encodeURIComponent(artId)}/toggle-like`, {
    method: 'POST',
  });
}
