import {useCallback, useEffect, useRef, useState} from 'react';
import {BookOpen, Pause, Play, RotateCcw, Volume2, VolumeX} from 'lucide-react';
import {SkyMusicEngine} from './audio/skyMusic';
import {SkySceneRenderer} from './canvas/skyRenderer';
import {LetterOverlay} from './components/LetterOverlay';
import {
  CHAPTER_MARKS,
  FILM_DURATION,
  FINALE_CONTENT,
  OPENING_CONTENT,
  STORY_CUES,
} from './data/storyContent';

type AppPhase = 'intro' | 'playing' | 'paused' | 'ended';

function formatSeconds(sec: number): string {
  const clamped = Math.max(0, Math.min(FILM_DURATION, sec));
  const whole = Math.floor(clamped);
  const s = whole.toString().padStart(2, '0');
  return `00:${s}`;
}

function easeOutFade(time: number, start: number, duration: number): number {
  const linear = Math.min(1, Math.max(0, (time - start) / duration));
  return 1 - Math.pow(1 - linear, 3);
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<SkySceneRenderer | null>(null);
  const musicRef = useRef<SkyMusicEngine | null>(null);
  const timelineRef = useRef(0);
  const ambientRef = useRef(0);
  const phaseRef = useRef<AppPhase>('intro');
  const lastFrameRef = useRef<number | null>(null);
  const lastUiSyncRef = useRef(0);

  const [phase, setPhase] = useState<AppPhase>('intro');
  const [displayTime, setDisplayTime] = useState(0);
  const [muted, setMuted] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);

  // Sync phase ref cleanly for animation loop access
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Main high-DPI canvas & requestAnimationFrame loop
  useEffect(() => {
    if (!rendererRef.current) {
      rendererRef.current = new SkySceneRenderer();
    }
    if (!musicRef.current) {
      musicRef.current = new SkyMusicEngine();
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const rawDt = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;
      const dt = Math.min(rawDt, 0.05);

      ambientRef.current += dt;

      if (phaseRef.current === 'playing') {
        timelineRef.current = Math.min(FILM_DURATION, timelineRef.current + dt);
        musicRef.current?.update(timelineRef.current, true);

        if (timelineRef.current >= FILM_DURATION) {
          phaseRef.current = 'ended';
          setPhase('ended');
          setDisplayTime(FILM_DURATION);
        } else if (now - lastUiSyncRef.current > 55) {
          lastUiSyncRef.current = now;
          setDisplayTime(timelineRef.current);
        }
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      rendererRef.current?.render(
        ctx,
        w,
        h,
        timelineRef.current,
        ambientRef.current
      );

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Dispose audio context on unmount
  useEffect(() => {
    return () => {
      musicRef.current?.dispose();
    };
  }, []);

  const handleOpenLetter = useCallback(() => {
    musicRef.current?.unlock();
    musicRef.current?.reset();
    timelineRef.current = 0;
    setDisplayTime(0);
    phaseRef.current = 'playing';
    setPhase('playing');
    setLetterOpen(false);
  }, []);

  const handleReplay = useCallback(() => {
    musicRef.current?.unlock();
    musicRef.current?.reset();
    timelineRef.current = 0;
    setDisplayTime(0);
    phaseRef.current = 'playing';
    setPhase('playing');
    setLetterOpen(false);
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (phaseRef.current === 'intro') {
      handleOpenLetter();
      return;
    }
    if (phaseRef.current === 'ended') {
      handleReplay();
      return;
    }
    if (phaseRef.current === 'playing') {
      phaseRef.current = 'paused';
      setPhase('paused');
    } else {
      musicRef.current?.unlock();
      musicRef.current?.seekTo(timelineRef.current);
      phaseRef.current = 'playing';
      setPhase('playing');
    }
  }, [handleOpenLetter, handleReplay]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      musicRef.current?.unlock();
      musicRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleSeek = useCallback((nextTime: number) => {
    const clamped = Math.max(0, Math.min(FILM_DURATION, nextTime));
    timelineRef.current = clamped;
    setDisplayTime(clamped);
    musicRef.current?.unlock();
    musicRef.current?.seekTo(clamped);
    if (clamped < FILM_DURATION && phaseRef.current === 'ended') {
      phaseRef.current = 'playing';
      setPhase('playing');
    }
  }, []);

  // Keyboard shortcuts: Space to play/pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (letterOpen) return;
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault();
        handleTogglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, letterOpen]);

  // Compute smooth fade opacity for the active Vietnamese story subtitle
  const activeCue = STORY_CUES.find(
    (c) => displayTime >= c.start - 0.15 && displayTime <= c.end + 0.15
  );
  let cueOpacity = 0;
  if (phase !== 'intro' && activeCue) {
    const fadeIn = Math.min(1, Math.max(0, (displayTime - activeCue.start) / 0.75));
    const fadeOut = Math.min(1, Math.max(0, (activeCue.end - displayTime) / 0.75));
    cueOpacity = Math.min(fadeIn, fadeOut);
  }

  // Staggered cinematic reveal for Act V Finale greeting
  const kickerOpacity = phase === 'intro' ? 0 : easeOutFade(displayTime, 24.4, 1.0);
  const titleOpacity = phase === 'intro' ? 0 : easeOutFade(displayTime, 25.1, 1.15);
  const messageOpacity = phase === 'intro' ? 0 : easeOutFade(displayTime, 26.2, 1.2);
  const actionsOpacity = phase === 'intro' ? 0 : easeOutFade(displayTime, 28.0, 0.9);
  const showFinaleActions = phase === 'ended' || displayTime >= 28.0;

  const progressPct = (displayTime / FILM_DURATION) * 100;

  return (
    <main className="relative h-screen w-screen overflow-hidden select-none bg-[#080f24]">
      {/* Full-viewport animated painterly Sky canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full block"
        aria-label="Hoạt hình thiệp Giáng Sinh Sky dành tặng Quỳnh Ngô"
      />

      {/* Opening Curtain — Smoothly fades away like opening a lantern-lit film */}
      <div
        className={`absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center bg-[#070d22]/45 backdrop-blur-[2px] transition-opacity duration-700 ease-out ${
          phase === 'intro' ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={phase !== 'intro'}
      >
          {/* Hand-drawn minimal Sky candle SVG emblem */}
          <div className="mb-7 flex flex-col items-center" aria-hidden="true">
            <svg
              width="64"
              height="80"
              viewBox="0 0 64 80"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <g className="animate-flame">
                <ellipse cx="32" cy="21" rx="15" ry="19" fill="url(#flameHalo)" />
                <path
                  d="M32 6C32 6 39.5 15 39.5 22C39.5 26.5 36.2 30 32 30C27.8 30 24.5 26.5 24.5 22C24.5 15 32 6 32 6Z"
                  fill="#F5A65B"
                />
                <path
                  d="M32 10.5C32 10.5 37.2 17 37.2 22.2C37.2 25.4 34.9 28 32 28C29.1 28 26.8 25.4 26.8 22.2C26.8 17 32 10.5 32 10.5Z"
                  fill="#FBD37C"
                />
                <path
                  d="M32 16.5C32 16.5 34.6 19.9 34.6 22.6C34.6 24.3 33.4 25.5 32 25.5C30.6 25.5 29.4 24.3 29.4 22.6C29.4 19.9 32 16.5 32 16.5Z"
                  fill="#FFFBF0"
                />
              </g>
              <path d="M16 20L17 22.6L19.6 23.6L17 24.6L16 27.2L15 24.6L12.4 23.6L15 22.6L16 20Z" fill="#FFE6B3" fillOpacity="0.78" />
              <path d="M49 14L49.7 16L51.7 16.7L49.7 17.4L49 19.4L48.3 17.4L46.3 16.7L48.3 16L49 14Z" fill="#FFE6B3" fillOpacity="0.6" />
              <line x1="32" y1="30" x2="32" y2="35" stroke="#4D3B34" strokeWidth="1.5" strokeLinecap="round" />
              <rect x="25.5" y="35" width="13" height="32" rx="3" fill="url(#waxBody)" />
              <ellipse cx="32" cy="36.2" rx="6.5" ry="2.2" fill="#FFF9EC" />
              <path d="M27.5 37.5C27.5 37.5 27.5 43.2 28.8 43.2C30.1 43.2 30.1 38.2 30.1 38.2" fill="#FFF7E6" />
              <ellipse cx="32" cy="67.5" rx="12" ry="4" fill="#6F5B6D" />
              <ellipse cx="32" cy="66.2" rx="10" ry="2.8" fill="#D5AD76" />
              <ellipse cx="32" cy="72" rx="16" ry="5" fill="url(#baseGlow)" />
              <defs>
                <radialGradient id="flameHalo" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(32 21) rotate(90) scale(19 15)">
                  <stop stopColor="#FFD286" stopOpacity="0.7" />
                  <stop offset="1" stopColor="#FFD286" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="waxBody" x1="25.5" y1="35" x2="38.5" y2="67" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FFF8EA" />
                  <stop offset="0.55" stopColor="#F2DFBF" />
                  <stop offset="1" stopColor="#CEB08D" />
                </linearGradient>
                <radialGradient id="baseGlow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(32 72) scale(16 5)">
                  <stop stopColor="#F5C274" stopOpacity="0.4" />
                  <stop offset="1" stopColor="#F5C274" stopOpacity="0" />
                </radialGradient>
              </defs>
            </svg>
          </div>

          <p className="text-xs sm:text-sm tracking-[0.06em] text-[#f3cf8d]/90 mb-3">
            {OPENING_CONTENT.kicker}
          </p>

          <h1 className="font-display text-[clamp(2.85rem,7vw,5.25rem)] font-semibold leading-[1.06] tracking-tight text-[#fff7e8] text-balance drop-shadow-[0_4px_24px_rgba(7,12,30,0.55)]">
            {OPENING_CONTENT.title}
          </h1>

          <div className="mt-10 flex flex-col items-center gap-3.5">
            <button
              type="button"
              onClick={handleOpenLetter}
              disabled={phase !== 'intro'}
              className="px-9 py-3 rounded-full bg-[#f5cb82] text-[#11172f] text-sm sm:text-[15px] font-semibold tracking-wide hover:bg-[#fae0ad] active:scale-[0.98] transition-all duration-200 shadow-[0_8px_30px_rgba(245,203,130,0.28)] cursor-pointer whitespace-nowrap shrink-0"
            >
              {OPENING_CONTENT.cta}
            </button>
            <p className="text-xs text-[#e9dfce]/75">
              {OPENING_CONTENT.hint}
            </p>
          </div>
      </div>

      {/* Subtle top-right audio toggle visible during playback */}
      {phase !== 'intro' && (
        <div className="absolute top-5 right-5 sm:top-6 sm:right-7 z-30 flex items-center gap-4">
          <span className="hidden sm:inline text-xs text-[#f6e8ce]/75 whitespace-nowrap">
            Gửi Quỳnh Ngô
          </span>
          <button
            type="button"
            onClick={handleToggleMute}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#0c142d]/45 backdrop-blur-sm border border-[#fff4dd]/15 text-[#fff4dd]/90 hover:text-[#fff9ec] hover:bg-[#0c142d]/70 transition-colors cursor-pointer shrink-0"
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      )}

      {/* Filmic Vietnamese Subtitles (Acts I - IV) */}
      {phase !== 'intro' && activeCue && kickerOpacity < 0.05 && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-[88px] sm:bottom-[104px] z-20 flex flex-col items-center px-6 text-center"
          style={{
            opacity: cueOpacity,
            transform: `translateY(${(1 - cueOpacity) * 10}px)`,
          }}
        >
          <p className="font-display text-[clamp(1.7rem,3.6vw,2.7rem)] font-medium leading-[1.2] text-[#fff6e4] text-balance max-w-3xl drop-shadow-[0_2px_18px_rgba(4,8,22,0.85)]">
            {activeCue.headline}
          </p>
          {activeCue.subline && (
            <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-[#efe5d5]/90 max-w-xl text-balance drop-shadow-[0_2px_12px_rgba(4,8,22,0.9)]">
              {activeCue.subline}
            </p>
          )}
        </div>
      )}

      {/* Act V Finale Greeting resting calmly under the constellation tree & seated duo */}
      {kickerOpacity > 0.01 && (
        <div
          className="absolute inset-x-0 bottom-[76px] sm:bottom-[92px] z-20 flex flex-col items-center px-6 text-center"
          style={{
            pointerEvents: showFinaleActions ? 'auto' : 'none',
          }}
        >
          <p
            className="text-xs sm:text-[13px] tracking-[0.04em] text-[#f4cf8c]/90 mb-2 drop-shadow-[0_2px_10px_rgba(5,9,24,0.8)]"
            style={{
              opacity: kickerOpacity,
              transform: `translateY(${(1 - kickerOpacity) * 10}px)`,
            }}
          >
            {FINALE_CONTENT.kicker}
          </p>
          <h2
            className="font-display text-[clamp(2.3rem,5.4vw,4rem)] font-semibold leading-[1.08] text-[#fff8ea] text-balance drop-shadow-[0_4px_24px_rgba(5,9,24,0.85)]"
            style={{
              opacity: titleOpacity,
              transform: `translateY(${(1 - titleOpacity) * 14}px)`,
            }}
          >
            {FINALE_CONTENT.title}
          </h2>
          <p
            className="mt-3 text-sm sm:text-[15px] leading-[1.65] text-[#f2e8d7]/92 max-w-lg text-balance drop-shadow-[0_2px_14px_rgba(5,9,24,0.9)]"
            style={{
              opacity: messageOpacity,
              transform: `translateY(${(1 - messageOpacity) * 12}px)`,
            }}
          >
            {FINALE_CONTENT.message}
          </p>

          <div
            className="mt-5 flex flex-wrap items-center justify-center gap-3"
            style={{
              opacity: actionsOpacity,
              transform: `translateY(${(1 - actionsOpacity) * 10}px)`,
              pointerEvents: showFinaleActions ? 'auto' : 'none',
            }}
          >
            <button
              type="button"
              onClick={() => setLetterOpen(true)}
              disabled={!showFinaleActions}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#f5cb82] text-[#11172f] text-sm font-semibold hover:bg-[#fae0ad] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_24px_rgba(245,203,130,0.25)]"
            >
              <BookOpen className="w-4 h-4" />
              Đọc toàn bộ bức thư
            </button>
            <button
              type="button"
              onClick={handleReplay}
              disabled={!showFinaleActions}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0e1633]/65 backdrop-blur-sm border border-[#fff4dd]/22 text-[#fff5e2] text-sm font-medium hover:bg-[#1a254d]/75 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Xem lại
            </button>
          </div>
        </div>
      )}

      {/* Minimal Hairline Timeline & Playback Controls */}
      {phase !== 'intro' && (
        <div className="absolute inset-x-0 bottom-0 z-30 px-5 sm:px-8 pb-4 sm:pb-5 pt-3">
          <div className="mx-auto max-w-3xl flex flex-col gap-2">
            {/* Clickable scrubber bar with chapter ticks */}
            <div className="relative flex items-center h-5 group">
              <div className="w-full h-[2px] bg-[#fff5e4]/20 rounded-full relative overflow-visible">
                <div
                  className="h-full bg-[#f5cb82] rounded-full"
                  style={{width: `${progressPct}%`}}
                />
                {CHAPTER_MARKS.map((mark) => (
                  <span
                    key={mark.time}
                    className="absolute top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-[#fff5e4]/45"
                    style={{left: `${(mark.time / FILM_DURATION) * 100}%`}}
                    aria-hidden="true"
                  />
                ))}
                <span
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#ffe2a6] shadow-[0_0_10px_rgba(245,203,130,0.9)] transition-transform group-hover:scale-125"
                  style={{left: `${progressPct}%`}}
                  aria-hidden="true"
                />
              </div>
              <input
                type="range"
                min={0}
                max={FILM_DURATION}
                step={0.1}
                value={displayTime}
                onChange={(e) => handleSeek(parseFloat(e.target.value))}
                aria-label="Thanh thời gian hoạt hình"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-[#f2e8d7]/80">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-1.5 text-[#fff6e5]/90 hover:text-[#f5cb82] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 pr-2"
                  aria-label={
                    phase === 'playing'
                      ? 'Tạm dừng'
                      : phase === 'ended'
                      ? 'Xem lại'
                      : 'Phát'
                  }
                >
                  {phase === 'playing' ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : phase === 'ended' ? (
                    <RotateCcw className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {phase === 'playing'
                      ? 'Tạm dừng'
                      : phase === 'ended'
                      ? 'Xem lại'
                      : 'Phát'}
                  </span>
                </button>
              </div>

              <span className="tabular-nums text-[#f2e8d7]/75 whitespace-nowrap">
                {formatSeconds(displayTime)} / {formatSeconds(FILM_DURATION)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Optional Full Keepsake Vietnamese Letter Modal */}
      <LetterOverlay open={letterOpen} onClose={() => setLetterOpen(false)} />
    </main>
  );
}
