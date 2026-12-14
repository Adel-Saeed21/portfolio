'use client';

import type { Entry, Profile } from '@/lib/types';
import { useApp } from './Providers';
import { HeroShowcase, HeroStats } from './HeroShowcase';
import { ArrowUpRight, Download, Github, Linkedin, Mail, Pencil, Phone, Pin, Trophy } from './Icons';

export default function Hero({
  profile,
  showcase,
  editMode,
  onEdit,
}: {
  profile: Profile;
  /** Projects whose phone demo plays in the hero */
  showcase: Entry[];
  editMode: boolean;
  onEdit: () => void;
}) {
  const { t, tr } = useApp();
  const name = tr(profile.name);
  const location = tr(profile.location);

  return (
    <section className="hero" id="top">
      <div className={`hero-inner${editMode ? ' is-editable' : ''}${showcase.length ? ' has-showcase' : ''}`}>
        {editMode && (
          <button type="button" className="tool-btn hero-edit" onClick={onEdit}>
            <Pencil size={16} /> {t('edit_profile')}
          </button>
        )}

        <div className="hero-grid">
          <div className="hero-text">
            <div className="hero-badges">
              {tr(profile.availability) && (
                <a className="eyebrow avail-badge" href="#contact">
                  <span className="avail-dot" aria-hidden="true" />
                  <span>{tr(profile.availability)}</span>
                </a>
              )}
              <p className="eyebrow">
                <span className="status-dot" aria-hidden="true" />
                <span>{tr(profile.role)}</span>
                {location && (
                  <>
                    <span className="eyebrow-sep" aria-hidden="true">
                      /
                    </span>
                    <span className="eyebrow-loc">
                      <Pin size={14} />
                      {location}
                    </span>
                  </>
                )}
              </p>
              {tr(profile.highlight) && (
                <p className="eyebrow highlight-badge">
                  <Trophy size={15} />
                  <span>{tr(profile.highlight)}</span>
                </p>
              )}
            </div>

            <h1 className="hero-name">{name}</h1>

            {tr(profile.tagline) && <p className="hero-tagline">{tr(profile.tagline)}</p>}

            <div className="hero-actions">
              {profile.cv && (
                <a className="btn-solid" href={profile.cv} download>
                  <Download size={18} />
                  {t('download_cv')}
                </a>
              )}
              {profile.email && (
                <a className="btn-ghost" href={`mailto:${profile.email}`}>
                  <Mail size={18} />
                  <bdi>{profile.email}</bdi>
                </a>
              )}
            </div>

            <ul className="hero-contacts">
              {/* Phones: the email button above becomes a tile here */}
              {profile.email && (
                <li className="hc-mail">
                  <a className="contact-link" href={`mailto:${profile.email}`}>
                    <Mail size={16} />
                    <span className="hc-short">{t('email_short')}</span>
                  </a>
                </li>
              )}
              {profile.phone && (
                <li>
                  <a className="contact-link" href={`tel:${profile.phone.replace(/\s/g, '')}`}>
                    <Phone size={16} />
                    <bdi className="hc-full">{profile.phone}</bdi>
                    <span className="hc-short">{t('call')}</span>
                  </a>
                </li>
              )}
              {profile.github && (
                <li>
                  <a className="contact-link" href={profile.github} target="_blank" rel="noreferrer">
                    <Github size={16} />
                    GitHub
                    <ArrowUpRight size={14} className="contact-arrow" />
                  </a>
                </li>
              )}
              {profile.linkedin && (
                <li>
                  <a className="contact-link" href={profile.linkedin} target="_blank" rel="noreferrer">
                    <Linkedin size={16} />
                    LinkedIn
                    <ArrowUpRight size={14} className="contact-arrow" />
                  </a>
                </li>
              )}
            </ul>
          </div>
          {showcase.length > 0 && <HeroShowcase items={showcase} />}
        </div>
        {profile.stats && <HeroStats stats={profile.stats} />}
      </div>
    </section>
  );
}
