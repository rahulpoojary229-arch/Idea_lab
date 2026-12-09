import React, { useState } from 'react';
import { X, Plus } from 'lucide-react';

const TAGS = ['Pixel Art', 'Design', 'Idea', 'Daily'];

export default function QuickNoteModal({ isOpen, onClose, onAddEntry }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tag, setTag] = useState('Daily');
  const [formError, setFormError] = useState('');

  if (!isOpen) return null;

  const resetForm = () => {
    setTitle('');
    setContent('');
    setTag('Daily');
    setFormError('');
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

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
      resetForm();
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-note-title"
      onClick={handleClose}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="quick-note-title" className="modal-title">
            Quick Note
          </h2>
          <button
            type="button"
            className="icon-close-btn"
            onClick={handleClose}
            aria-label="Close quick note modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="quick-title" className="form-label">
              Note Title
            </label>
            <input
              id="quick-title"
              type="text"
              className="form-input"
              placeholder="e.g. Mint Cat ear shading study"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>

          <div className="form-field">
            <label htmlFor="quick-content" className="form-label">
              Note
            </label>
            <textarea
              id="quick-content"
              className="form-textarea"
              placeholder="Write a quick thought for your studio journal..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </div>

          <div className="form-field">
            <span className="form-label">Tag</span>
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
            <p role="alert" style={{ marginTop: 0 }}>
              {formError}
            </p>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={handleClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-accent">
              <Plus size={16} />
              Save Note
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
