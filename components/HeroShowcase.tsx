'use client';

import { useEffect, useRef, useState } from 'react';
import type { Entry, Stat } from '@/lib/types';
import { useApp } from './Providers';
import { posterOf } from './DemoPeek';

/** How long each app stays on the phone (ms) */
const SLIDE_MS = 7000;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The hero waits for the intro animation; so should anything that starts on view */
const introDelay = () => (document.documentElement.hasAttribute('data-intro') ? 2900 : 150);

/** Calls back with whether [ref] is on screen. */
function useOnScreen<T extends Element>(threshold: number) {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, on] as const;
}

/** A phone in the hero that cycles through the mobile apps' demos. */
export function HeroShowcase({ items }: { items: Entry[] }) {
  const { t, tr } = useApp();
  const [i, setI] = useState(0);
  const [still, setStill] = useState(false);
  const [ref, onScreen] = useOnScreen<HTMLDivElement>(0.2);
  const video = useRef<HTMLVideoElement>(null);
  const item = items[i % items.length];

  useEffect(() => setStill(reducedMotion()), []);

  // Next app after a while, only while it's being watched
  useEffect(() => {
    if (!onScreen || still || items.length < 2) return;
    const id = window.setTimeout(() => setI((n) => (n + 1) % items.length), SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [i, onScreen, still, items.length]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (onScreen && !still) v.play().catch(() => {});
    else v.pause();
  }, [onScreen, still, i]);

  if (!item?.preview) return null;

  return (
    <div className="showcase" ref={ref} aria-label={t('showcase_label')} role="group">
      <a className="device device-phone showcase-phone" href={`#p-${item.id}`} aria-label={`${t('showcase_open')}: ${tr(item.title)}`}>
        <span className="device-screen">
          <video
            key={item.id}
            ref={video}
            className="showcase-video"
            src={item.preview}
            poster={posterOf(item.preview)}
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
          />
        </span>
      </a>

      <div className="showcase-meta">
        <p className="showcase-caption" aria-live="polite">
          <span className="showcase-live" aria-hidden="true" />
          <strong key={item.id}>{tr(item.title)}</strong>
        </p>
        {items.length > 1 && (
          <div className="showcase-dots">
            {items.map((it, n) => (
              <button
                key={it.id}
                type="button"
                className={`showcase-dot${n === i ? ' is-active' : ''}${n === i && onScreen && !still ? ' is-running' : ''}`}
                style={{ '--slide': `${SLIDE_MS}ms` } as React.CSSProperties}
                onClick={() => setI(n)}
                aria-label={`${t('showcase_show')}: ${tr(it.title)}`}
                aria-current={n === i}
              >
                <span />
              </button>
            ))}
          </div>
        )}
        <p className="showcase-note">{t('showcase_note')}</p>
      </div>
    </div>
  );
}

/** "960+" → counts 0…960, keeping what comes before and after the number. */
function CountUp({ value, run }: { value: string; run: boolean }) {
  const m = value.match(/^(\D*)(\d+(?:[.,]\d+)?)(.*)$/);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (!m || !run) return;
    const [, pre, num, post] = m;
    const target = parseFloat(num.replace(',', '.'));
    const decimals = num.includes('.') || num.includes(',') ? num.split(/[.,]/)[1].length : 0;
    if (reducedMotion()) return setShown(value);
    setShown(`${pre}0${post}`);
    let raf = 0;
    const timer = window.setTimeout(() => {
      const t0 = performance.now();
      const dur = 1300;
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - k, 3);
        setShown(`${pre}${(target * e).toFixed(decimals)}${post}`);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, introDelay());
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, run]);

  return <>{shown}</>;
}

export function HeroStats({ stats }: { stats: Stat[] }) {
  const { tr } = useApp();
  const [ref, onScreen] = useOnScreen<HTMLUListElement>(0.4);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (onScreen) setSeen(true);
  }, [onScreen]);

  const real = stats.filter((s) => s.value.trim());
  if (!real.length) return null;
  return (
    <ul className="hero-stats" ref={ref}>
      {real.map((s, n) => (
        <li key={n}>
          <strong>
            <bdi>
              <CountUp value={s.value} run={seen} />
            </bdi>
          </strong>
          <span>{tr(s.label)}</span>
        </li>
      ))}
    </ul>
  );
}
