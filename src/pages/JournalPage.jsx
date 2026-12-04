import React, { useState } from 'react';
import { ArrowLeft, Plus, Trash2, CalendarClock, BookOpen } from 'lucide-react';
import PixelCat from '../components/PixelCat';
import { formatEntryTimestamp } from '../utils/timeTheme';

const TAGS = ['Pixel Art', 'Design', 'Idea', 'Daily'];

export default function JournalPage({
  entries,
  onAddEntry,
  onDeleteEntry,
  onNavigateHome,
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tag, setTag] = useState('Pixel Art');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;

    onAddEntry({
      title: title.trim() || 'Untitled Pixel Note',
      content: content.trim() || title.trim(),
      tag,
    });

    setTitle('');
    setContent('');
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
                required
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
              Frontend State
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
              <article key={entry.id} className="studio-card journal-entry-card">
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
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
