import React from 'react';
import {
  BookOpen,
  Image,
  Clock,
  ArrowRight,
  Plus,
  Heart,
  Sparkles,
} from 'lucide-react';
import RoamingCatStage from '../components/RoamingCatStage';
import {
  formatLocalTime,
  formatLocalDate,
  formatEntryTimestamp,
} from '../utils/timeTheme';

export default function HomePage({
  theme,
  now,
  entries,
  galleryItems,
  activities,
  onNavigate,
  onOpenQuickNote,
}) {
  const likedCount = galleryItems.filter((item) => item.liked).length;
  const latestEntry = entries[0];

  return (
    <div className="page-container">
      {/* Hero Dashboard Card */}
      <section className="studio-card home-hero" aria-label="Studio overview">
        <div className="home-hero-copy">
          <div className="home-meta-row">
            <span className="accent-badge">
              <Sparkles size={13} />
              {theme.label} · {theme.accentName} Theme
            </span>
            <span className="time-pill">
              <Clock size={13} className="accent-text" />
              <span>{formatLocalTime(now)}</span>
              <span style={{ color: 'var(--text-muted)' }}>·</span>
              <span style={{ color: 'var(--text-secondary)' }}>
                {formatLocalDate(now)}
              </span>
            </span>
          </div>

          <h2 className="home-greeting">
            {theme.greeting}, <span className="accent-text">Creator</span>
          </h2>

          <p className="home-message">{theme.message}</p>

          <div className="home-hero-actions">
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => onNavigate('journal')}
            >
              <BookOpen size={16} />
              Open Journal
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onNavigate('gallery')}
            >
              <Image size={16} />
              Explore Gallery
            </button>
          </div>
        </div>

        <div className="home-cat-stage">
          <RoamingCatStage />
        </div>
      </section>

      {/* Overview Cards */}
      <section className="home-overview-grid" aria-label="Studio statistics">
        <div className="studio-card studio-card-interactive overview-card">
          <div className="overview-card-head">
            <div>
              <div className="overview-stat">{entries.length}</div>
              <div className="overview-label">Journal Entries</div>
            </div>
            <div className="overview-icon-box">
              <BookOpen size={20} />
            </div>
          </div>
          <div className="overview-footer">
            <span>
              {latestEntry
                ? `Latest: ${latestEntry.title}`
                : 'No notes recorded yet'}
            </span>
            <button
              type="button"
              className="text-link-btn"
              onClick={() => onNavigate('journal')}
            >
              View notes <ArrowRight size={14} />
            </button>
          </div>
        </div>

        <div className="studio-card studio-card-interactive overview-card">
          <div className="overview-card-head">
            <div>
              <div className="overview-stat">{galleryItems.length}</div>
              <div className="overview-label">Gallery Artworks</div>
            </div>
            <div className="overview-icon-box">
              <Image size={20} />
            </div>
          </div>
          <div className="overview-footer">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Heart size={13} className="accent-text" />
              {likedCount} {likedCount === 1 ? 'favourite' : 'favourites'} saved
            </span>
            <button
              type="button"
              className="text-link-btn"
              onClick={() => onNavigate('gallery')}
            >
              Open gallery <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Recent Activity */}
      <section className="studio-card activity-card" aria-label="Recent activity">
        <div className="section-header-row">
          <h3 className="section-title">Recent Activity</h3>
          <span className="accent-badge">{activities.length} updates</span>
        </div>

        <ul className="activity-list">
          {activities.slice(0, 5).map((activity) => (
            <li key={activity.id} className="activity-item">
              <div className="activity-left">
                <span className="activity-pixel-dot" aria-hidden="true" />
                <span className="activity-text">{activity.text}</span>
              </div>
              <span className="activity-time">
                {formatEntryTimestamp(activity.timestamp)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Floating Add Button */}
      <button
        type="button"
        className="fab-add"
        onClick={onOpenQuickNote}
        aria-label="Create quick journal note"
        title="Quick Note"
      >
        <Plus size={24} strokeWidth={2.5} />
      </button>
    </div>
  );
}
