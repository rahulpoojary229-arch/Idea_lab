import React from 'react';
import { Home, BookOpen, Image, Settings, Clock, MessageSquareText } from 'lucide-react';
import PixelCat from './PixelCat';
import { formatLocalTime } from '../utils/timeTheme';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'gallery', label: 'Gallery', icon: Image },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({
  activePage,
  onNavigate,
  theme,
  now,
  isChatOpen,
  onToggleChat,
}) {
  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <div className="sidebar-top">
        <div className="brand-lockup">
          <div className="brand-avatar">
            <PixelCat size={34} tight autoIdle title="Pixel Cat Studio mascot" />
          </div>
          <div>
            <h1 className="brand-title">Pixel Cat</h1>
            <p className="brand-subtitle">Studio · 150×150</p>
          </div>
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`nav-item ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon size={18} strokeWidth={2} />
                <span>{label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onToggleChat}
            className={`nav-item ${isChatOpen ? 'active' : ''}`}
            aria-expanded={isChatOpen}
          >
            <MessageSquareText size={18} strokeWidth={2} />
            <span>Doubt Chat</span>
          </button>
        </nav>
      </div>

      <div className="sidebar-footer">
        <div className="sidebar-clock-row">
          <span className="accent-badge">
            <Clock size={12} />
            {theme.label}
          </span>
          <span className="sidebar-clock-value">{formatLocalTime(now)}</span>
        </div>
        <p className="sidebar-theme-hint">
          Auto accent: <strong className="accent-text">{theme.accentName}</strong>
        </p>
      </div>
    </aside>
  );
}
