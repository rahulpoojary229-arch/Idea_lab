import React from 'react';

/**
 * Pixel-art-inspired decorative frame with crisp corner notches.
 */
export default function PixelFrame({
  children,
  className = '',
  label,
  accentCorners = true,
}) {
  return (
    <div className={`pixel-frame ${className}`}>
      {accentCorners && (
        <>
          <span className="pixel-corner pixel-corner-tl" aria-hidden="true" />
          <span className="pixel-corner pixel-corner-tr" aria-hidden="true" />
          <span className="pixel-corner pixel-corner-bl" aria-hidden="true" />
          <span className="pixel-corner pixel-corner-br" aria-hidden="true" />
        </>
      )}
      {label && <span className="pixel-frame-label">{label}</span>}
      {children}
    </div>
  );
}
