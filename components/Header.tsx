'use client';

import { useEffect, useState } from 'react';
import type { Section } from '@/lib/types';
import { useApp } from './Providers';
import { Menu, Moon, Sun, X } from './Icons';

/** Tracks which section is currently in the reading area of the viewport. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join('|');

  useEffect(() => {
    const els = key
      .split('|')
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    if (!els.length) return;

    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        // First section (in page order) inside the band wins
        setActive(els.find((el) => visible.has(el.id))?.id ?? null);
      },
      // A band from 30% to 45% down the viewport
      { rootMargin: '-30% 0px -55% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [key]);

  return active;
}

export default function Header({ name, role, sections }: { name: string; role?: string; sections: Section[] }) {
  const { t, tr, lang, theme, toggleLang, toggleTheme } = useApp();
  const initial = name.trim().charAt(0) || '·';
  const links = [...sections.map((s) => ({ id: s.id, label: tr(s.title) })), { id: 'contact', label: t('contact_nav') }];
  const active = useActiveSection(links.map((l) => l.id));
  // Phone-size screens show the sections in a drop-down menu
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    const wide = window.matchMedia('(min-width: 761px)');
    const onWide = () => wide.matches && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => {
      window.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
    };
  }, [menuOpen]);

  return (
    <header className={`site-header${menuOpen ? ' menu-open' : ''}`}>
      {/* Phones: tapping outside the open menu closes it */}
      {menuOpen && <button type="button" className="nav-scrim" tabIndex={-1} aria-hidden="true" onClick={() => setMenuOpen(false)} />}
      <div className="header-inner">
        <a href="#top" className="brand">
          <span className="brand-mark" aria-hidden="true">
            {initial}
          </span>
          <span className="brand-text">
            <span className="brand-name">{name}</span>
            {role && <span className="brand-role">{role}</span>}
          </span>
        </a>
        <nav id="site-nav" className="main-nav" aria-label={lang === 'ar' ? 'أقسام الصفحة' : 'Page sections'}>
          {links.map((l, n) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              className={[l.id === 'contact' && 'nav-cta', active === l.id && 'active'].filter(Boolean).join(' ') || undefined}
              style={{ '--n': n } as React.CSSProperties}
              aria-current={active === l.id ? 'location' : undefined}
              onClick={() => setMenuOpen(false)}
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="header-controls">
          <button type="button" className="icon-btn lang-btn" onClick={toggleLang} aria-label={t('toggle_lang')} title={t('toggle_lang')}>
            <span key={lang} lang={lang === 'ar' ? 'en' : 'ar'}>
              {lang === 'ar' ? 'EN' : 'ع'}
            </span>
          </button>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={t('toggle_theme')} title={t('toggle_theme')}>
            <span key={theme} className="theme-icon">
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </span>
          </button>
          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="site-nav"
            aria-label={t(menuOpen ? 'close' : 'menu')}
            title={t(menuOpen ? 'close' : 'menu')}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}
