import React, { useEffect, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import Sidebar from './components/Sidebar';
import MobileNav from './components/MobileNav';
import QuickNoteModal from './components/QuickNoteModal';
import ChatBotPanel from './components/ChatBotPanel';
import HomePage from './pages/HomePage';
import JournalPage from './pages/JournalPage';
import GalleryPage from './pages/GalleryPage';
import SettingsPage from './pages/SettingsPage';
import { getThemeForDate } from './utils/timeTheme';
import {
  INITIAL_JOURNAL_ENTRIES,
  INITIAL_GALLERY_ITEMS,
  INITIAL_ACTIVITIES,
} from './data/initialData';

export default function App() {
  const [activePage, setActivePage] = useState('home');
  const [now, setNow] = useState(() => new Date());
  const [entries, setEntries] = useState(INITIAL_JOURNAL_ENTRIES);
  const [galleryItems, setGalleryItems] = useState(INITIAL_GALLERY_ITEMS);
  const [activities, setActivities] = useState(INITIAL_ACTIVITIES);
  const [isQuickNoteOpen, setIsQuickNoteOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);

  const theme = getThemeForDate(now);

  // Live clock & automatic time-based theme updates every second
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Apply active theme attribute to root element for CSS variable switching
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme.id);
  }, [theme.id]);

  const pushActivity = (type, text) => {
    setActivities((prev) => [
      {
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type,
        text,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const handleAddEntry = ({ title, content, tag }) => {
    const newEntry = {
      id: `entry-${Date.now()}`,
      title,
      content,
      tag,
      createdAt: new Date().toISOString(),
    };
    setEntries((prev) => [newEntry, ...prev]);
    pushActivity('journal', `Added note "${title}"`);
  };

  const handleDeleteEntry = (entryId) => {
    const target = entries.find((item) => item.id === entryId);
    setEntries((prev) => prev.filter((item) => item.id !== entryId));
    if (target) {
      pushActivity('journal', `Deleted note "${target.title}"`);
    }
  };

  const handleToggleLike = (artId) => {
    const target = galleryItems.find((item) => item.id === artId);
    setGalleryItems((prev) =>
      prev.map((item) => {
        if (item.id !== artId) return item;
        const nextLiked = !item.liked;
        return {
          ...item,
          liked: nextLiked,
          likes: nextLiked ? item.likes + 1 : item.likes - 1,
        };
      })
    );
    if (target) {
      pushActivity(
        'gallery',
        target.liked
          ? `Removed "${target.title}" from favourites`
          : `Favourited "${target.title}" in Gallery`
      );
    }
  };

  const handleNavigate = (page) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-shell" data-theme={theme.id}>
      <Sidebar
        activePage={activePage}
        onNavigate={handleNavigate}
        theme={theme}
        now={now}
        isChatOpen={isChatOpen}
        onToggleChat={() => setIsChatOpen((prev) => !prev)}
      />

      <MobileNav
        activePage={activePage}
        onNavigate={handleNavigate}
        theme={theme}
        now={now}
        isChatOpen={isChatOpen}
        onToggleChat={() => setIsChatOpen((prev) => !prev)}
      />

      <main className="app-main">
        {activePage === 'home' && (
          <HomePage
            theme={theme}
            now={now}
            entries={entries}
            galleryItems={galleryItems}
            activities={activities}
            onNavigate={handleNavigate}
            onOpenQuickNote={() => setIsQuickNoteOpen(true)}
          />
        )}

        {activePage === 'journal' && (
          <JournalPage
            entries={entries}
            onAddEntry={handleAddEntry}
            onDeleteEntry={handleDeleteEntry}
            onNavigateHome={() => handleNavigate('home')}
          />
        )}

        {activePage === 'gallery' && (
          <GalleryPage
            galleryItems={galleryItems}
            onToggleLike={handleToggleLike}
          />
        )}

        {activePage === 'settings' && (
          <SettingsPage theme={theme} now={now} />
        )}
      </main>

      <QuickNoteModal
        isOpen={isQuickNoteOpen}
        onClose={() => setIsQuickNoteOpen(false)}
        onAddEntry={handleAddEntry}
      />

      {!isChatOpen && (
        <button
          type="button"
          className={`chatbot-launcher ${activePage !== 'home' ? 'on-subpage' : ''}`}
          onClick={() => setIsChatOpen(true)}
          aria-label="Open Mint Cat Doubt Chatbot"
        >
          <MessageSquareText size={16} className="accent-text" />
          <span>Ask Doubt</span>
        </button>
      )}

      <ChatBotPanel
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
      />
    </div>
  );
}
