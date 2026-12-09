import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  INITIAL_ACTIVITIES,
  INITIAL_GALLERY_ITEMS,
  INITIAL_JOURNAL_ENTRIES,
} from '../src/data/initialData.js';

export const ALLOWED_TAGS = ['Pixel Art', 'Design', 'Idea', 'Daily'];

const MAX_TITLE_LENGTH = 120;
const MAX_CONTENT_LENGTH = 5000;

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.name = 'NotFoundError';
  }
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS journal_entries (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    tag TEXT NOT NULL,
    created_at TEXT NOT NULL,
    CHECK (length(trim(title)) > 0),
    CHECK (length(trim(content)) > 0)
  );

  CREATE TABLE IF NOT EXISTS gallery_items (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    variant TEXT NOT NULL,
    badge TEXT NOT NULL,
    palette_tag TEXT NOT NULL,
    description TEXT NOT NULL,
    liked INTEGER NOT NULL DEFAULT 0 CHECK (liked IN (0, 1)),
    likes INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0)
  );

  CREATE TABLE IF NOT EXISTS activities (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    text TEXT NOT NULL,
    timestamp TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS journal_entries_created_at_idx
    ON journal_entries (created_at DESC);
  CREATE INDEX IF NOT EXISTS activities_timestamp_idx
    ON activities (timestamp DESC);
`;

function runTransaction(db, operation) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = operation();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
    }
    throw error;
  }
}

function readMeta(db, key) {
  return db.prepare('SELECT value FROM app_meta WHERE key = ?').get(key)?.value;
}

function writeMeta(db, key, value) {
  db.prepare(`
    INSERT INTO app_meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, value);
}

function seedOnce(db, key, seed) {
  if (readMeta(db, key)) return;

  runTransaction(db, () => {
    seed();
    writeMeta(db, key, '1');
  });
}

function countRows(db, table) {
  return db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count;
}

function insertActivity(db, type, text) {
  db.prepare(`
    INSERT INTO activities (id, type, text, timestamp)
    VALUES (?, ?, ?, ?)
  `).run(`act-${randomUUID()}`, type, text, new Date().toISOString());
}

function insertJournalEntry(db, entry) {
  db.prepare(`
    INSERT INTO journal_entries (id, title, content, tag, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(entry.id, entry.title, entry.content, entry.tag, entry.createdAt);
}

function insertGalleryItem(db, item) {
  db.prepare(`
    INSERT INTO gallery_items (
      id, title, subtitle, variant, badge, palette_tag, description, liked, likes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    item.id,
    item.title,
    item.subtitle,
    item.variant,
    item.badge,
    item.paletteTag,
    item.description,
    item.liked ? 1 : 0,
    item.likes
  );
}

function requiredString(value, field) {
  if (value == null) return '';
  if (typeof value !== 'string') {
    throw new ValidationError(`${field} must be a string.`);
  }
  return value.trim();
}

export class StudioDatabase {
  constructor(databasePath = ':memory:') {
    this.databasePath = databasePath;

    if (databasePath !== ':memory:') {
      mkdirSync(dirname(resolve(databasePath)), { recursive: true });
    }

    this.db = new DatabaseSync(databasePath);
    this.db.exec('PRAGMA busy_timeout = 5000');
    this.db.exec('PRAGMA foreign_keys = ON');
    if (databasePath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL');
    }

    try {
      this.db.exec(SCHEMA);
      this.seed();
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  seed() {
    seedOnce(this.db, 'seed.journal', () => {
      if (countRows(this.db, 'journal_entries') > 0) return;
      for (const entry of INITIAL_JOURNAL_ENTRIES) insertJournalEntry(this.db, entry);
    });

    seedOnce(this.db, 'seed.gallery', () => {
      if (countRows(this.db, 'gallery_items') > 0) return;
      for (const item of INITIAL_GALLERY_ITEMS) insertGalleryItem(this.db, item);
    });

    seedOnce(this.db, 'seed.activities', () => {
      if (countRows(this.db, 'activities') > 0) return;
      for (const activity of INITIAL_ACTIVITIES) {
        this.db.prepare(`
          INSERT INTO activities (id, type, text, timestamp)
          VALUES (?, ?, ?, ?)
        `).run(activity.id, activity.type, activity.text, activity.timestamp);
      }
    });
  }

  getState() {
    const entries = this.db.prepare(`
      SELECT id, title, content, tag, created_at AS createdAt
      FROM journal_entries
      ORDER BY created_at DESC, rowid DESC
    `).all();

    const galleryItems = this.db.prepare(`
      SELECT
        id,
        title,
        subtitle,
        variant,
        badge,
        palette_tag AS paletteTag,
        description,
        liked,
        likes
      FROM gallery_items
      ORDER BY rowid
    `).all().map((item) => ({ ...item, liked: item.liked === 1 }));

    const activities = this.db.prepare(`
      SELECT id, type, text, timestamp
      FROM activities
      ORDER BY timestamp DESC, rowid DESC
    `).all();

    return { entries, galleryItems, activities };
  }

  addJournalEntry(input = {}) {
    if (input == null || typeof input !== 'object' || Array.isArray(input)) {
      throw new ValidationError('Journal entry must be an object.');
    }

    const rawTitle = requiredString(input.title, 'Title');
    const rawContent = requiredString(input.content, 'Content');
    if (!rawTitle && !rawContent) {
      throw new ValidationError('Add a title or note body.');
    }
    if (rawTitle.length > MAX_TITLE_LENGTH) {
      throw new ValidationError(`Title must be ${MAX_TITLE_LENGTH} characters or fewer.`);
    }
    if (rawContent.length > MAX_CONTENT_LENGTH) {
      throw new ValidationError(`Content must be ${MAX_CONTENT_LENGTH} characters or fewer.`);
    }

    const tag = input.tag == null || input.tag === '' ? 'Pixel Art' : input.tag;
    if (typeof tag !== 'string' || !ALLOWED_TAGS.includes(tag)) {
      throw new ValidationError('Unsupported journal tag.');
    }

    const entry = {
      id: `entry-${randomUUID()}`,
      title: rawTitle || 'Untitled Pixel Note',
      content: rawContent || rawTitle,
      tag,
      createdAt: new Date().toISOString(),
    };

    runTransaction(this.db, () => {
      insertJournalEntry(this.db, entry);
      insertActivity(this.db, 'journal', `Added note "${entry.title}"`);
    });

    return this.getState();
  }

  updateJournalEntry(entryId, input = {}) {
    if (typeof entryId !== 'string' || !entryId.trim()) {
      throw new ValidationError('A journal entry id is required.');
    }
    if (input == null || typeof input !== 'object' || Array.isArray(input)) {
      throw new ValidationError('Journal entry must be an object.');
    }

    const rawTitle = requiredString(input.title, 'Title');
    const rawContent = requiredString(input.content, 'Content');
    if (!rawTitle && !rawContent) {
      throw new ValidationError('Add a title or note body.');
    }
    if (rawTitle.length > MAX_TITLE_LENGTH) {
      throw new ValidationError(`Title must be ${MAX_TITLE_LENGTH} characters or fewer.`);
    }
    if (rawContent.length > MAX_CONTENT_LENGTH) {
      throw new ValidationError(`Content must be ${MAX_CONTENT_LENGTH} characters or fewer.`);
    }

    const tag = input.tag == null || input.tag === '' ? 'Pixel Art' : input.tag;
    if (typeof tag !== 'string' || !ALLOWED_TAGS.includes(tag)) {
      throw new ValidationError('Unsupported journal tag.');
    }

    const title = rawTitle || 'Untitled Pixel Note';
    const content = rawContent || rawTitle;

    runTransaction(this.db, () => {
      const target = this.db.prepare(`
        SELECT id FROM journal_entries WHERE id = ?
      `).get(entryId);
      if (!target) throw new NotFoundError('Journal entry not found.');

      this.db.prepare(`
        UPDATE journal_entries SET title = ?, content = ?, tag = ? WHERE id = ?
      `).run(title, content, tag, entryId);
      insertActivity(this.db, 'journal', `Edited note "${title}"`);
    });

    return this.getState();
  }

  deleteJournalEntry(entryId) {
    if (typeof entryId !== 'string' || !entryId.trim()) {
      throw new ValidationError('A journal entry id is required.');
    }

    runTransaction(this.db, () => {
      const target = this.db.prepare(`
        SELECT id, title FROM journal_entries WHERE id = ?
      `).get(entryId);
      if (!target) throw new NotFoundError('Journal entry not found.');

      this.db.prepare('DELETE FROM journal_entries WHERE id = ?').run(entryId);
      insertActivity(this.db, 'journal', `Deleted note "${target.title}"`);
    });

    return this.getState();
  }

  toggleGalleryLike(artId) {
    if (typeof artId !== 'string' || !artId.trim()) {
      throw new ValidationError('A gallery artwork id is required.');
    }

    runTransaction(this.db, () => {
      const target = this.db.prepare(`
        SELECT id, title, liked, likes FROM gallery_items WHERE id = ?
      `).get(artId);
      if (!target) throw new NotFoundError('Gallery artwork not found.');

      const wasLiked = target.liked === 1;
      const nextLiked = wasLiked ? 0 : 1;
      const nextLikes = target.likes + (wasLiked ? -1 : 1);

      this.db.prepare(`
        UPDATE gallery_items SET liked = ?, likes = ? WHERE id = ?
      `).run(nextLiked, nextLikes, artId);

      insertActivity(
        this.db,
        'gallery',
        wasLiked
          ? `Removed "${target.title}" from favourites`
          : `Favourited "${target.title}" in Gallery`
      );
    });

    return this.getState();
  }

  close() {
    this.db.close();
  }
}
