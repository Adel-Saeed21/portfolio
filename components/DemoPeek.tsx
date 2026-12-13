'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Entry } from '@/lib/types';
import { useApp } from './Providers';
import { ArrowUpRight, X } from './Icons';

/** How long a press must last before the preview opens (ms). */
const HOLD_MS = 380;
/** A press that drifts further than this (px) is a scroll or a drag, not a hold. */
const MOVE_TOLERANCE = 10;

export type Peek = {
  entry: Entry;
  /** Where the card is, so the device grows out of it */
  from: DOMRect;
  /** Opened by a click or a cancelled touch: stays open until dismissed */
  sticky: boolean;
};

export const posterOf = (video: string) => video.replace(/\.[a-z0-9]+(\?.*)?$/i, '.webp');

/**
 * Press-and-hold on a card to peek at its demo. A short press still works as
 * a normal click; once the preview has opened, the click that follows the
 * release is swallowed so the link chooser doesn't open behind it.
 */
export function useHoldToPeek() {
  const [peek, setPeek] = useState<Peek | null>(null);
  const timer = useRef<number>();
  const start = useRef<{ x: number; y: number } | null>(null);
  const swallowClick = useRef(false);

  const cancel = useCallback(() => {
    window.clearTimeout(timer.current);
    start.current = null;
  }, []);

  const close = useCallback(() => {
    setPeek(null);
    // The release that closed the peek is followed by a click; let it pass first.
    window.setTimeout(() => (swallowClick.current = false), 400);
  }, []);

  const bind = (entry: Entry) => {
    if (!entry.preview) return {};
    return {
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        if (e.button !== 0 || (e.target as HTMLElement).closest('a, .peek-btn')) return;
        const card = e.currentTarget;
        start.current = { x: e.clientX, y: e.clientY };
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          swallowClick.current = true;
          start.current = null;
          navigator.vibrate?.(8);
          setPeek({ entry, from: card.getBoundingClientRect(), sticky: false });
        }, HOLD_MS);
      },
      onPointerMove: (e: React.PointerEvent) => {
        const s = start.current;
        if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_TOLERANCE) cancel();
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onPointerLeave: cancel,
      // No "copy / open in new tab" menu on a long press
      onContextMenu: (e: React.MouseEvent) => {
        if (swallowClick.current || start.current) e.preventDefault();
      },
      onClickCapture: (e: React.MouseEvent) => {
        if (!swallowClick.current) return;
        e.preventDefault();
        e.stopPropagation();
      },
    };
  };

  const openSticky = (entry: Entry, el: HTMLElement) => {
    const card = el.closest('.card') ?? el;
    setPeek({ entry, from: card.getBoundingClientRect(), sticky: true });
  };

  return { peek, setPeek, bind, openSticky, close };
}

export function DemoPeek({ peek, onClose, onStick }: { peek: Peek; onClose: () => void; onStick: () => void }) {
  const { t, tr } = useApp();
  const { entry, from, sticky } = peek;
  // The full recording: the first link that isn't to the code
  const fullDemo = entry.links?.find((l) => l.url.trim() && !/github\.com/i.test(l.url))?.url;
  const device = entry.previewDevice ?? 'phone';
  const video = entry.preview!;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const stickRef = useRef(onStick);
  stickRef.current = onStick;
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    // While held: releasing closes it. If the browser takes the touch over
    // (pointercancel), keep the preview open until it's tapped away.
    const onUp = () => !sticky && closeRef.current();
    const onCancel = () => !sticky && stickRef.current();
    // Stop the page scrolling under a held finger
    const noScroll = (e: TouchEvent) => e.cancelable && e.preventDefault();
    document.addEventListener('keydown', onKey);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('touchmove', noScroll, { passive: false });
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (sticky) closeBtn.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('touchmove', noScroll);
      document.body.style.overflow = prev;
    };
  }, [sticky]);

  // Grow out of the card: start offset from the viewport centre to the card's centre
  const style = {
    '--from-x': `${from.left + from.width / 2 - window.innerWidth / 2}px`,
    '--from-y': `${from.top + from.height / 2 - window.innerHeight / 2}px`,
  } as React.CSSProperties;

  return createPortal(
    <div
      className={`peek${sticky ? ' is-sticky' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={tr(entry.title)}
      onClick={() => sticky && onClose()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {sticky && (
        <button ref={closeBtn} type="button" className="icon-btn peek-close" onClick={onClose} aria-label={t('close')}>
          <X />
        </button>
      )}
      <div className="peek-stage" style={style}>
        <div className={`device device-${device}`}>
          {device === 'desktop' && (
            <div className="device-bar" aria-hidden="true">
              <i />
              <i />
              <i />
              <span>{tr(entry.title)}</span>
            </div>
          )}
          <div className="device-screen">
            <video src={video} poster={posterOf(video)} autoPlay muted loop playsInline preload="auto" aria-label={tr(entry.title)} />
          </div>
        </div>
        <div className="peek-caption">
          <strong>{tr(entry.title)}</strong>
          {tr(entry.subtitle) && <span>{tr(entry.subtitle)}</span>}
        </div>
        <p className="peek-note">{t('peek_note')}</p>
        {sticky && fullDemo && (
          <a className="btn-solid peek-full" href={fullDemo} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
            {t('peek_full')}
            <ArrowUpRight size={16} />
          </a>
        )}
        <p className="peek-hint">{sticky ? t('peek_close') : t('peek_release')}</p>
      </div>
    </div>,
    document.body,
  );
}
