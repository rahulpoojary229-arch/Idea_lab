import React from 'react';
import { Clock, Palette, Sparkles, Info, CheckCircle2 } from 'lucide-react';
import PixelCat from '../components/PixelCat';
import {
  TIME_THEMES,
  formatLocalTime,
  formatLocalDate,
} from '../utils/timeTheme';

export default function SettingsPage({ theme, now }) {
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2 className="page-title">Studio Settings</h2>
          <p className="page-subtitle">
            Automatic time-of-day colour system and studio details.
          </p>
        </div>

        <span className="accent-badge">
          <Clock size={13} />
          Automatic Sync Active
        </span>
      </div>

      <div className="settings-grid">
        {/* Current Active Theme */}
        <section className="studio-card settings-card" aria-label="Active theme">
          <div className="active-theme-banner">
            <div>
              <span className="accent-badge" style={{ marginBottom: 10 }}>
                <Sparkles size={12} />
                Current Active Theme
              </span>
              <h3 className="section-title" style={{ fontSize: 22 }}>
                {theme.label} ·{' '}
                <span className="accent-text">{theme.accentName} Accent</span>
              </h3>
              <p className="page-subtitle">
                Local device time:{' '}
                <strong style={{ color: 'var(--text-primary)' }}>
                  {formatLocalTime(now)}
                </strong>{' '}
                ({formatLocalDate(now)}) · Window: {theme.rangeLabel}
              </p>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-pixel-well)',
                border: '1px solid var(--mint-border)',
              }}
            >
              <PixelCat size={60} title="Mint-green pixel cat" />
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                  Mint Cat Coat
                </div>
                <div
                  style={{
                    fontSize: 11.5,
                    color: 'var(--mint-primary)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  #B8F2DF (Locked)
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Time-Based Theme Schedule & Previews */}
        <section
          className="studio-card settings-card"
          aria-label="Time-based colour previews"
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginBottom: 8,
            }}
          >
            <Palette size={18} className="accent-text" />
            <h3 className="section-title">Time-Based Colour System</h3>
          </div>
          <p className="page-subtitle" style={{ marginTop: 0 }}>
            Accents transition automatically via CSS variables using your local
            device clock (`Date`), without requiring a page refresh.
          </p>

          <div className="theme-preview-grid">
            {TIME_THEMES.map((item) => {
              const isCurrent = item.id === theme.id;
              return (
                <div
                  key={item.id}
                  className={`theme-swatch-card ${isCurrent ? 'current' : ''}`}
                >
                  <div
                    className="swatch-color-bar"
                    style={{ backgroundColor: item.accentColor }}
                  />
                  <div className="swatch-title-row">
                    <span className="swatch-title">
                      {item.label} ({item.accentName})
                    </span>
                    {isCurrent && (
                      <CheckCircle2
                        size={16}
                        style={{ color: item.accentColor, flexShrink: 0 }}
                      />
                    )}
                  </div>
                  <div className="swatch-range">{item.rangeLabel}</div>
                  <p className="swatch-desc">{item.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Automatic Switching & App Info */}
        <section
          className="studio-card settings-card"
          aria-label="Application information"
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginBottom: 8,
            }}
          >
            <Info size={18} className="accent-text" />
            <h3 className="section-title">Application Information</h3>
          </div>
          <p className="page-subtitle" style={{ marginTop: 0 }}>
            Pixel Cat Studio saves journal notes, favourites, and activity to
            SQLite through a local backend. Live clock detection uses your device.
            Chat stays in browser memory. When enabled, text + attached PNG/JPEG
            images are sent to Gemini or Manus only after you press Send.
            No app login/paywall. Provider quota, privacy, region, eligibility,
            credit, Free-tier, and data-use terms apply. No sensitive information.
          </p>

          <div className="app-info-grid">
            <div className="info-tile">
              <div className="info-tile-label">Application</div>
              <div className="info-tile-value">Pixel Cat Studio v1.0</div>
            </div>
            <div className="info-tile">
              <div className="info-tile-label">Theme Engine</div>
              <div className="info-tile-value">Automatic Local Date</div>
            </div>
            <div className="info-tile">
              <div className="info-tile-label">Character Canvas</div>
              <div className="info-tile-value">150 × 150 Crisp Pixel SVG</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
