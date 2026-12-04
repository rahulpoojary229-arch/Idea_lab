import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Sparkles } from 'lucide-react';
import PixelCat from './PixelCat';
import PixelFrame from './PixelFrame';

/**
 * Interactive pixel-art stage where Mint Cat patrols, blinks, wags its tail,
 * and hops playfully when clicked.
 */
export default function RoamingCatStage() {
  const [isPlaying, setIsPlaying] = useState(true);
  const [posX, setPosX] = useState(0); // -42 to +42 px patrol offset
  const [posY, setPosY] = useState(0);
  const [facingLeft, setFacingLeft] = useState(false);
  const [walkStep, setWalkStep] = useState(0); // 0 = walk1, 1 = walk2
  const [isResting, setIsResting] = useState(false);
  const [isHopping, setIsHopping] = useState(false);
  const [moodPop, setMoodPop] = useState(false);

  const stateRef = useRef({
    x: -24,
    dir: 1,
    phaseTicks: 0,
    resting: false,
  });

  // Walk cycle & patrol animation loop
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      const s = stateRef.current;
      s.phaseTicks += 1;

      if (s.resting) {
        // Rest and blink/wag tail for ~1.4 seconds, then resume walking
        if (s.phaseTicks >= 7) {
          s.resting = false;
          s.phaseTicks = 0;
          setIsResting(false);
        }
        setWalkStep((prev) => (prev + 1) % 2);
        return;
      }

      const speed = 3.8;
      let nextX = s.x + s.dir * speed;

      if (nextX >= 32) {
        nextX = 32;
        s.dir = -1;
        s.resting = true;
        s.phaseTicks = 0;
        setIsResting(true);
        setFacingLeft(true);
      } else if (nextX <= -32) {
        nextX = -32;
        s.dir = 1;
        s.resting = true;
        s.phaseTicks = 0;
        setIsResting(true);
        setFacingLeft(false);
      }

      s.x = nextX;
      setPosX(Math.round(nextX));
      setWalkStep((prev) => {
        const next = (prev + 1) % 2;
        setPosY(next === 0 ? -3 : 0);
        return next;
      });
    }, 175);

    return () => clearInterval(interval);
  }, [isPlaying]);

  const handleCatClick = () => {
    setIsHopping(true);
    setMoodPop(true);
    setTimeout(() => setIsHopping(false), 380);
    setTimeout(() => setMoodPop(false), 900);
  };

  const motionFrame = !isPlaying || isResting ? (walkStep === 0 ? 'idle' : 'tailUp') : walkStep === 0 ? 'walk1' : 'walk2';

  return (
    <PixelFrame className="hero-pixel-frame roaming-stage" label="150 × 150">
      <div className="roaming-arena">
        {/* Subtle pixel studio floor */}
        <div className="roaming-grid-bg" aria-hidden="true" />
        <div className="roaming-floor-line" aria-hidden="true" />

        <button
          type="button"
          className={`roaming-cat-mover ${isHopping ? 'hopping' : ''}`}
          style={{
            transform: `translate3d(${posX}px, ${posY}px, 0)`,
          }}
          onClick={handleCatClick}
          title="Click Mint Cat to jump!"
          aria-label="Animated mint-green pixel cat walking across the studio canvas"
        >
          {moodPop && (
            <span className="cat-sparkle-pop" aria-hidden="true">
              <Sparkles size={14} />
            </span>
          )}
          <PixelCat
            size={243}
            tight
            motionFrame={motionFrame}
            flipX={facingLeft}
            variant={moodPop ? 'happy' : 'classic'}
            title="Animated mint-green pixel-art cat"
          />
        </button>

        {/* Ground shadow moving along with the cat */}
        <div
          className="roaming-cat-shadow"
          style={{
            transform: `translate3d(${posX}px, 0, 0) scale(${isHopping ? 0.78 : 1})`,
          }}
          aria-hidden="true"
        />
      </div>

      <div className="roaming-controls-row">
        <div className="hero-cat-caption">
          <span className="mint-dot" />
          <span>{isPlaying ? (isResting ? 'Resting · Blink' : 'Walking · 150×150') : 'Paused'}</span>
        </div>

        <button
          type="button"
          className="motion-toggle-btn"
          onClick={() => setIsPlaying((prev) => !prev)}
          aria-label={isPlaying ? 'Pause cat animation' : 'Play cat animation'}
        >
          {isPlaying ? <Pause size={12} /> : <Play size={12} />}
          <span>{isPlaying ? 'Pause' : 'Play'}</span>
        </button>
      </div>
    </PixelFrame>
  );
}
