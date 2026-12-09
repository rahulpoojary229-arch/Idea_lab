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
  createJournalEntry,
  deleteJournalEntry,
  loadStudioState,
  toggleGalleryLike,
  updateJournalEntry,
} from './utils/studioApi';

export default function App() {
  const [activePage, setActivePage] = useState('home');
  const [now, setNow] = useState(() => new Date());
  const [entries, setEntries] = useState([]);
  const [galleryItems, setGalleryItems] = useState([]);
  const [activities, setActivities] = useState([]);
  const [isQuickNoteOpen, setIsQuickNoteOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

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

  const applyState = (state) => {
    setEntries(state.entries || []);
    setGalleryItems(state.galleryItems || []);
    setActivities(state.activities || []);
  };

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const state = await loadStudioState();
        if (!cancelled) applyState(state);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load saved data.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddEntry = async ({ title, content, tag }) => {
    try {
      setError('');
      const state = await createJournalEntry({ title, content, tag });
      applyState(state);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save journal note.');
      return false;
    }
  };

  const handleUpdateEntry = async (entryId, updates) => {
    try {
      setError('');
      const state = await updateJournalEntry(entryId, updates);
      applyState(state);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update journal note.');
      return false;
    }
  };

  const handleDeleteEntry = async (entryId) => {
    try {
      setError('');
      const state = await deleteJournalEntry(entryId);
      applyState(state);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete journal note.');
      return false;
    }
  };

  const handleToggleLike = async (artId) => {
    try {
      setError('');
      const state = await toggleGalleryLike(artId);
      applyState(state);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update favourite.');
      return false;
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
        {error && (
          <div className="studio-card" role="alert" style={{ marginBottom: 16 }}>
            {error}
          </div>
        )}
        {isLoading && !error ? (
          <div className="studio-card" role="status">
            Loading saved studio…
          </div>
        ) : (
          <>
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
                onUpdateEntry={handleUpdateEntry}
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
          </>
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
