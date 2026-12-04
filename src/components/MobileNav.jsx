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

export default function MobileNav({
  activePage,
  onNavigate,
  theme,
  now,
  isChatOpen,
  onToggleChat,
}) {
  return (
    <>
      <header className="mobile-header">
        <div className="mobile-brand">
          <div className="brand-avatar" style={{ width: 36, height: 36 }}>
            <PixelCat size={32} tight autoIdle title="Pixel Cat Studio" />
          </div>
          <span className="mobile-brand-name">Pixel Cat Studio</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="accent-badge"
            onClick={onToggleChat}
            aria-expanded={isChatOpen}
            aria-label="Toggle Doubt Chatbot"
          >
            <MessageSquareText size={12} />
            Chat
          </button>
          <span className="accent-badge">
            <Clock size={12} />
            {formatLocalTime(now)}
          </span>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activePage === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              className={`mobile-nav-btn ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={19} strokeWidth={2} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
