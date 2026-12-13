'use client';

import { useApp } from './Providers';

/** The tools, scrolling past in a loop under the hero. */
export default function TechMarquee({ stack }: { stack?: string[] }) {
  const { t } = useApp();
  const items = (stack ?? []).map((s) => s.trim()).filter(Boolean);
  if (!items.length) return null;
  return (
    <div className="marquee">
      {/* Two copies side by side: sliding by half the width loops seamlessly */}
      <ul className="marquee-track" aria-label={t('stack')}>
        {[...items, ...items].map((s, i) => (
          <li key={i} aria-hidden={i >= items.length || undefined}>
            <bdi>{s}</bdi>
          </li>
        ))}
      </ul>
    </div>
  );
}
