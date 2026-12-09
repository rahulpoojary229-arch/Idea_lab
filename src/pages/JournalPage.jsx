import React, { useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  CalendarClock,
  BookOpen,
  Pencil,
  Save,
} from 'lucide-react';
import PixelCat from '../components/PixelCat';
import { formatEntryTimestamp } from '../utils/timeTheme';

const TAGS = ['Pixel Art', 'Design', 'Idea', 'Daily'];

function JournalEntryCard({ entry, onUpdateEntry, onDeleteEntry }) {
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(entry.title);
  const [content, setContent] = useState(entry.content);
  const [tag, setTag] = useState(entry.tag || 'Pixel Art');
  const [formError, setFormError] = useState('');

  const titleInputId = `journal-edit-title-${entry.id}`;
  const contentInputId = `journal-edit-content-${entry.id}`;

  const startEditing = () => {
    setTitle(entry.title);
    setContent(entry.content);
    setTag(entry.tag || 'Pixel Art');
    setFormError('');
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setFormError('');
    setIsEditing(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!title.trim() && !content.trim()) {
      setFormError('Add a title or note body.');
      return;
    }

    setFormError('');
    const saved = await onUpdateEntry(entry.id, {
      title: title.trim(),
      content: content.trim(),
      tag,
    });
    if (saved) setIsEditing(false);
  };

  if (isEditing) {
    return (
      <article className="studio-card journal-entry-card">
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor={titleInputId} className="form-label">
              Entry Title
            </label>
            <input
              id={titleInputId}
              type="text"
              className="form-input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor={contentInputId} className="form-label">
              Notes
            </label>
            <textarea
              id={contentInputId}
              className="form-textarea"
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
          </div>

          <div className="form-field">
            <span className="form-label">Category</span>
            <div className="tag-selector">
              {TAGS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTag(item)}
                  className={`tag-chip ${tag === item ? 'selected' : ''}`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {formError && <p role="alert">{formError}</p>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={cancelEditing}>
              Cancel
            </button>
            <button type="submit" className="btn btn-accent">
              <Save size={16} />
              Save Changes
            </button>
          </div>
        </form>
      </article>
    );
  }

  return (
    <article className="studio-card journal-entry-card">
      <div className="journal-entry-top">
        <h4 className="journal-entry-title">{entry.title}</h4>
        <span className="accent-badge">{entry.tag}</span>
      </div>

      <p className="journal-entry-body">{entry.content}</p>

      <div className="journal-entry-meta">
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <CalendarClock size={14} className="accent-text" />
          {formatEntryTimestamp(entry.createdAt)}
        </span>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="text-link-btn"
            onClick={startEditing}
            aria-label={`Edit note ${entry.title}`}
          >
            <Pencil size={14} />
            Edit
          </button>
          <button
            type="button"
            className="delete-entry-btn"
            onClick={() => onDeleteEntry(entry.id)}
            aria-label={`Delete note ${entry.title}`}
          >
            <Trash2 size={14} />
            Delete
          </button>
        </div>
      </div>
    </article>
  );
}

export default function JournalPage({
  entries,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onNavigateHome,
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tag, setTag] = useState('Pixel Art');
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) {
      setFormError('Add a title or note body.');
      return;
    }

    setFormError('');
    const saved = await onAddEntry({
      title: title.trim(),
      content: content.trim(),
      tag,
    });

    if (saved) {
      setTitle('');
      setContent('');
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2 className="page-title">Studio Journal</h2>
          <p className="page-subtitle">
            Capture pixel-art notes, colour thoughts, and daily sketches.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-ghost"
          onClick={onNavigateHome}
        >
          <ArrowLeft size={16} />
          Back to Home
        </button>
      </div>

      <div className="journal-layout">
        {/* New Entry Form */}
        <section
          className="studio-card journal-composer"
          aria-label="New journal entry"
        >
          <h3 className="section-title" style={{ marginBottom: 16 }}>
            Write a New Entry
          </h3>

          <form onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="entry-title" className="form-label">
                Entry Title
              </label>
              <input
                id="entry-title"
                type="text"
                className="form-input"
                placeholder="e.g. Ear pixel proportions"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="entry-content" className="form-label">
                Notes
              </label>
              <textarea
                id="entry-content"
                className="form-textarea"
                placeholder="Write your thoughts..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>

            <div className="form-field">
              <span className="form-label">Category</span>
              <div className="tag-selector">
                {TAGS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setTag(item)}
                    className={`tag-chip ${tag === item ? 'selected' : ''}`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {formError && (
              <p role="alert" style={{ color: 'var(--text-primary)', marginTop: 0 }}>
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="btn btn-accent"
              style={{ width: '100%' }}
            >
              <Plus size={16} />
              Add Journal Note
            </button>
          </form>
        </section>

        {/* Entries List */}
        <section
          className="journal-entries-list"
          aria-label="Saved journal notes"
        >
          <div className="section-header-row" style={{ marginBottom: 4 }}>
            <h3 className="section-title">
              Saved Notes ({entries.length})
            </h3>
            <span className="accent-badge">
              <BookOpen size={12} />
              Database Persistence
            </span>
          </div>

          {entries.length === 0 ? (
            <div className="studio-card empty-state">
              <PixelCat size={90} variant="sleepy" title="Sleepy Mint Cat" />
              <div style={{ fontWeight: 600 }}>No journal notes yet</div>
              <p className="page-subtitle" style={{ margin: 0 }}>
                Use the composer to add your first note with Mint Cat.
              </p>
            </div>
          ) : (
            entries.map((entry) => (
              <JournalEntryCard
                key={entry.id}
                entry={entry}
                onUpdateEntry={onUpdateEntry}
                onDeleteEntry={onDeleteEntry}
              />
            ))
          )}
        </section>
      </div>
    </div>
  );
}
