import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  NotFoundError,
  StudioDatabase,
  ValidationError,
} from '../server/db.js';

function temporaryDirectory() {
  return mkdtempSync(join(tmpdir(), 'pixel-cat-db-'));
}

test('creates schema, seeds data once, and preserves persisted changes across restart', () => {
  const directory = temporaryDirectory();
  const databasePath = join(directory, 'studio.sqlite');

  try {
    let database = new StudioDatabase(databasePath);
    const initialState = database.getState();
    assert.ok(initialState.entries.length > 0);
    assert.ok(initialState.galleryItems.length > 0);
    assert.ok(initialState.activities.length > 0);

    const createdState = database.addJournalEntry({
      title: 'Persistent pixel note',
      content: 'This must survive a restart.',
      tag: 'Design',
    });
    const created = createdState.entries.find((entry) => entry.title === 'Persistent pixel note');
    assert.ok(created);
    assert.equal(created.content, 'This must survive a restart.');
    assert.equal(created.tag, 'Design');
    assert.ok(created.id);
    assert.ok(created.createdAt);

    const actualRow = database.db.prepare(`
      SELECT id, title, content, tag, created_at FROM journal_entries WHERE id = ?
    `).get(created.id);
    assert.ok(actualRow);
    assert.equal(actualRow.title, created.title);
    assert.equal(actualRow.content, created.content);

    database.close();
    database = new StudioDatabase(databasePath);
    assert.ok(database.getState().entries.some((entry) => entry.id === created.id));

    database.deleteJournalEntry(created.id);
    database.close();
    database = new StudioDatabase(databasePath);
    assert.ok(!database.getState().entries.some((entry) => entry.id === created.id));
    database.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('accepts title-only and content-only notes and applies safe content/title fallbacks', () => {
  const database = new StudioDatabase(':memory:');

  try {
    const titleOnlyState = database.addJournalEntry({ title: '  Title only  ', content: '', tag: 'Daily' });
    const titleOnly = titleOnlyState.entries.find((entry) => entry.title === 'Title only');
    assert.ok(titleOnly);
    assert.equal(titleOnly.content, 'Title only');

    const contentOnlyState = database.addJournalEntry({ title: '', content: '  Content only  ', tag: 'Idea' });
    const contentOnly = contentOnlyState.entries.find((entry) => entry.content === 'Content only');
    assert.ok(contentOnly);
    assert.equal(contentOnly.title, 'Untitled Pixel Note');

    const activities = database.getState().activities;
    assert.ok(activities.some((activity) => activity.text === 'Added note "Title only"'));
    assert.ok(activities.some((activity) => activity.text === 'Added note "Untitled Pixel Note"'));
  } finally {
    database.close();
  }
});

test('rejects empty, invalid, and oversized notes without adding activity', () => {
  const database = new StudioDatabase(':memory:');

  try {
    const activityCount = database.getState().activities.length;
    const invalidInputs = [
      { title: '', content: '   ', tag: 'Daily' },
      { title: 'x'.repeat(121), content: '', tag: 'Daily' },
      { title: 'Valid', content: 'x'.repeat(5001), tag: 'Daily' },
      { title: 'Valid', content: '', tag: 'Unsupported' },
      { title: 42, content: '', tag: 'Daily' },
    ];

    for (const input of invalidInputs) {
      assert.throws(() => database.addJournalEntry(input), ValidationError);
    }
    assert.equal(database.getState().activities.length, activityCount);
  } finally {
    database.close();
  }
});

test('edits journal entries transactionally, persists changes, and preserves data on invalid updates', () => {
  const database = new StudioDatabase(':memory:');

  try {
    const created = database.addJournalEntry({
      title: 'Original title',
      content: 'Original content',
      tag: 'Pixel Art',
    });
    const entry = created.entries.find((item) => item.title === 'Original title');
    assert.ok(entry);
    const activityCount = created.activities.length;

    const updated = database.updateJournalEntry(entry.id, {
      title: 'Edited title',
      content: 'Edited content',
      tag: 'Design',
    });
    const edited = updated.entries.find((item) => item.id === entry.id);
    assert.ok(edited);
    assert.deepEqual({ ...edited }, { ...entry, title: 'Edited title', content: 'Edited content', tag: 'Design' });
    assert.equal(updated.activities.length, activityCount + 1);
    assert.ok(updated.activities.some((activity) => activity.text === 'Edited note "Edited title"'));

    const actualRow = database.db.prepare(`
      SELECT title, content, tag, created_at FROM journal_entries WHERE id = ?
    `).get(entry.id);
    assert.equal(actualRow.title, 'Edited title');
    assert.equal(actualRow.content, 'Edited content');
    assert.equal(actualRow.tag, 'Design');
    assert.equal(actualRow.created_at, entry.createdAt);

    const savedState = database.getState();
    const invalidInputs = [
      { title: '', content: '   ', tag: 'Daily' },
      { title: 'x'.repeat(121), content: '', tag: 'Daily' },
      { title: 'Valid', content: 'x'.repeat(5001), tag: 'Daily' },
      { title: 'Valid', content: '', tag: 'Unsupported' },
      { title: 42, content: '', tag: 'Daily' },
    ];
    for (const input of invalidInputs) {
      assert.throws(() => database.updateJournalEntry(entry.id, input), ValidationError);
    }
    assert.throws(() => database.updateJournalEntry('missing-id', { title: 'Valid' }), NotFoundError);

    const afterFailures = database.getState();
    const unchanged = afterFailures.entries.find((item) => item.id === entry.id);
    assert.ok(unchanged);
    assert.deepEqual({ ...unchanged }, { ...edited });
    assert.equal(afterFailures.activities.length, savedState.activities.length);
  } finally {
    database.close();
  }
});

test('records journal additions/deletions and rejects unknown ids transactionally', () => {
  const database = new StudioDatabase(':memory:');

  try {
    const initialCount = database.getState().activities.length;
    const created = database.addJournalEntry({ title: 'Activity check', tag: 'Pixel Art' });
    const entry = created.entries.find((item) => item.title === 'Activity check');
    assert.ok(entry);
    assert.equal(database.getState().activities.length, initialCount + 1);

    assert.throws(() => database.deleteJournalEntry('missing-id'), NotFoundError);
    assert.equal(database.getState().activities.length, initialCount + 1);

    const deleted = database.deleteJournalEntry(entry.id);
    assert.ok(!deleted.entries.some((item) => item.id === entry.id));
    assert.equal(database.getState().activities.length, initialCount + 2);
    assert.ok(deleted.activities.some((activity) => activity.text === 'Deleted note "Activity check"'));
  } finally {
    database.close();
  }
});

test('persists favourites, adjusts counts once, records activity, and survives restart', () => {
  const directory = temporaryDirectory();
  const databasePath = join(directory, 'gallery.sqlite');

  try {
    let database = new StudioDatabase(databasePath);
    const target = database.getState().galleryItems.find((item) => !item.liked);
    assert.ok(target);
    const originalLikes = target.likes;
    const originalActivityCount = database.getState().activities.length;

    let state = database.toggleGalleryLike(target.id);
    let updated = state.galleryItems.find((item) => item.id === target.id);
    assert.ok(updated);
    assert.equal(updated.liked, true);
    assert.equal(updated.likes, originalLikes + 1);
    assert.equal(state.activities.length, originalActivityCount + 1);

    const actualLiked = database.db.prepare(`
      SELECT liked, likes FROM gallery_items WHERE id = ?
    `).get(target.id);
    assert.equal(actualLiked.liked, 1);
    assert.equal(actualLiked.likes, originalLikes + 1);

    database.close();
    database = new StudioDatabase(databasePath);
    updated = database.getState().galleryItems.find((item) => item.id === target.id);
    assert.ok(updated);
    assert.equal(updated.liked, true);
    assert.equal(updated.likes, originalLikes + 1);

    state = database.toggleGalleryLike(target.id);
    updated = state.galleryItems.find((item) => item.id === target.id);
    assert.ok(updated);
    assert.equal(updated.liked, false);
    assert.equal(updated.likes, originalLikes);
    assert.ok(state.activities.some((activity) => activity.text === `Removed "${target.title}" from favourites`));
    assert.throws(() => database.toggleGalleryLike('missing-art'), NotFoundError);
    database.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
