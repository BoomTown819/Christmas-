'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export type HomeTab = 'christmas' | 'birthday';
const COOKIE = 'oc-home-tab';

/**
 * The homepage switch between Christmas and Birthday. Tap a side, or swipe left and right.
 * Remembers the last one picked (a cookie, so the page opens on it with no flash).
 */
export function HomeSwitcher({ initial, christmas, birthday }: { initial: HomeTab; christmas: ReactNode; birthday: ReactNode }) {
  const [tab, setTab] = useState<HomeTab>(initial);
  const [slide, setSlide] = useState<'' | 'from-left' | 'from-right'>('');
  const start = useRef<{ x: number; y: number; ok: boolean } | null>(null);

  const pick = (t: HomeTab) => {
    if (t === tab) return;
    setSlide(t === 'birthday' ? 'from-right' : 'from-left');
    setTab(t);
    try { document.cookie = `${COOKIE}=${t}; path=/; max-age=31536000; samesite=lax`; } catch { /* */ }
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* */ }
  };

  useEffect(() => { if (!slide) return; const t = setTimeout(() => setSlide(''), 400); return () => clearTimeout(t); }, [slide]);

  // Swipe anywhere on the page, except inside things that scroll sideways themselves, forms and pop-ups.
  const onStart = (e: React.TouchEvent) => {
    const el = e.target as HTMLElement;
    const ok = !el.closest('input, textarea, select, [role="dialog"], .modal, .bd-modal, [data-noswipe], .family-tabs, .accounts-tabs, .fchips');
    start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, ok };
  };
  const onEnd = (e: React.TouchEvent) => {
    const s = start.current; start.current = null;
    if (!s || !s.ok) return;
    const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    pick(dx < 0 ? 'birthday' : 'christmas');
  };

  return (
    <div className="home-switch" onTouchStart={onStart} onTouchEnd={onEnd}>
      <div className="home-switch-bar">
        <div className="home-switch-pill" role="tablist" aria-label="Christmas or birthday">
          <span className={`home-switch-glider${tab === 'birthday' ? ' is-right' : ''}`} aria-hidden="true" />
          <button type="button" role="tab" aria-selected={tab === 'christmas'} className={`home-switch-tab${tab === 'christmas' ? ' is-on' : ''}`} onClick={() => pick('christmas')}>🎄 Christmas</button>
          <button type="button" role="tab" aria-selected={tab === 'birthday'} className={`home-switch-tab${tab === 'birthday' ? ' is-on' : ''}`} onClick={() => pick('birthday')}>🎂 Birthday</button>
        </div>
        <span className="home-switch-hint" aria-hidden="true">Swipe or tap to switch</span>
      </div>
      <div className={`home-switch-panel ${slide}`} role="tabpanel">
        <div hidden={tab !== 'christmas'}>{christmas}</div>
        <div hidden={tab !== 'birthday'}>{birthday}</div>
      </div>
    </div>
  );
}
