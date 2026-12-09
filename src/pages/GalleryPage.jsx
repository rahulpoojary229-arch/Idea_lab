import React, { useEffect, useState } from 'react';
import { Heart, Maximize2, X } from 'lucide-react';
import PixelCat from '../components/PixelCat';
import PixelFrame from '../components/PixelFrame';

export default function GalleryPage({ galleryItems, onToggleLike }) {
  const [filter, setFilter] = useState('all');
  const [selectedArtId, setSelectedArtId] = useState(null);

  const visibleItems =
    filter === 'favourites'
      ? galleryItems.filter((item) => item.liked)
      : galleryItems;

  const likedCount = galleryItems.filter((item) => item.liked).length;
  const selectedArt = galleryItems.find((item) => item.id === selectedArtId);

  useEffect(() => {
    if (!selectedArtId) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSelectedArtId(null);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedArtId]);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2 className="page-title">Pixel Cat Gallery</h2>
          <p className="page-subtitle">
            150×150 mint-green pixel studies and cozy scenes.
          </p>
        </div>

        <span className="accent-badge">
          <Heart size={13} />
          {likedCount} Favourites
        </span>
      </div>

      <div className="gallery-toolbar">
        <div className="filter-tabs" role="tablist" aria-label="Filter gallery">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All Artworks ({galleryItems.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'favourites'}
            className={`filter-tab ${filter === 'favourites' ? 'active' : ''}`}
            onClick={() => setFilter('favourites')}
          >
            Favourites ({likedCount})
          </button>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="studio-card empty-state">
          <PixelCat size={90} variant="classic" title="Mint Cat" />
          <div style={{ fontWeight: 600 }}>No favourites selected yet</div>
          <p className="page-subtitle" style={{ margin: 0 }}>
            Tap the heart on any Mint Cat study to save it here.
          </p>
          <button
            type="button"
            className="btn btn-accent"
            onClick={() => setFilter('all')}
          >
            Show All Artworks
          </button>
        </div>
      ) : (
        <div className="gallery-grid">
          {visibleItems.map((item) => (
            <article
              key={item.id}
              className="studio-card studio-card-interactive gallery-card"
            >
              <div className="gallery-art-stage">
                <span className="gallery-badge">{item.badge}</span>
                <PixelCat
                  variant={item.variant}
                  size={200}
                  tightScene
                  showGridBg
                  autoIdle
                  title={`${item.title} pixel art`}
                />
              </div>

              <div className="gallery-card-body">
                <h3 className="gallery-card-title">{item.title}</h3>
                <p className="gallery-card-subtitle">{item.subtitle}</p>
              </div>

              <div className="gallery-card-footer">
                <button
                  type="button"
                  className={`like-btn ${item.liked ? 'liked' : ''}`}
                  onClick={() => onToggleLike(item.id)}
                  aria-pressed={item.liked}
                  aria-label={`Favourite ${item.title}`}
                >
                  <Heart
                    size={14}
                    fill={item.liked ? 'currentColor' : 'none'}
                  />
                  <span>{item.likes}</span>
                </button>

                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => setSelectedArtId(item.id)}
                >
                  <Maximize2 size={13} />
                  Inspect
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Inspect Modal */}
      {selectedArt && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-art-title"
          onClick={() => setSelectedArtId(null)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 id="inspect-art-title" className="modal-title">
                  {selectedArt.title}
                </h3>
                <p className="page-subtitle" style={{ marginTop: 2 }}>
                  {selectedArt.subtitle} · {selectedArt.paletteTag}
                </p>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setSelectedArtId(null)}
                aria-label="Close artwork preview"
              >
                <X size={18} />
              </button>
            </div>

            <PixelFrame
              label="150×150 CANVAS"
              className=""
              accentCorners
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  padding: '12px 0',
                }}
              >
                <PixelCat
                  variant={selectedArt.variant}
                  size={255}
                  tightScene
                  showGridBg
                  autoIdle
                  title={selectedArt.title}
                />
              </div>
            </PixelFrame>

            <p
              style={{
                margin: '16px 0',
                fontSize: 14,
                color: 'var(--text-secondary)',
              }}
            >
              {selectedArt.description}
            </p>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <button
                type="button"
                className={`like-btn ${selectedArt.liked ? 'liked' : ''}`}
                onClick={() => onToggleLike(selectedArt.id)}
              >
                <Heart
                  size={15}
                  fill={selectedArt.liked ? 'currentColor' : 'none'}
                />
                <span>
                  {selectedArt.liked ? 'Favourited' : 'Favourite'} (
                  {selectedArt.likes})
                </span>
              </button>

              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setSelectedArtId(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
