export type Lang = 'ar' | 'en';
export type Theme = 'light' | 'dark';

/** A bilingual string */
export type Bi = { ar: string; en: string };

export type LinkItem = { label: Bi; url: string };

/** One entry inside a section (a job, a project, a skill group, a certificate…) */
export type Entry = {
  id: string;
  title: Bi;
  subtitle?: Bi;
  period?: Bi;
  description?: Bi;
  points?: Bi[];
  tags?: string[];
  links?: LinkItem[];
  /** Screenshot or cover image URL (cards only), e.g. /projects/nomad.png */
  image?: string;
  /** Short muted clip played inside a device frame while the card is held,
   *  e.g. /projects/previews/nomad-mobile.mp4 (a .webp beside it is its poster) */
  preview?: string;
  /** Frame drawn around the preview clip (default: phone) */
  previewDevice?: PreviewDevice;
};

export type PreviewDevice = 'phone' | 'desktop';

export type SectionType = 'text' | 'timeline' | 'cards' | 'chips' | 'list';

export type Section = {
  id: string;
  type: SectionType;
  title: Bi;
  visible: boolean;
  body?: Bi;
  items: Entry[];
};

export type Profile = {
  name: Bi;
  role: Bi;
  tagline: Bi;
  /** Short standout achievement shown as a badge in the hero */
  highlight?: Bi;
  location: Bi;
  email: string;
  phone: string;
  github: string;
  linkedin: string;
  cv: string;
  /** Key numbers shown under the hero, e.g. { value: '960+', label: 'automated tests' } */
  stats?: Stat[];
  /** "Open to work" badge in the hero, e.g. "Available for Flutter roles" */
  availability?: Bi;
  /** The tools that scroll past under the hero */
  stack?: string[];
};

export type Stat = { value: string; label: Bi };

export type Content = { profile: Profile; sections: Section[] };

export const SECTION_TYPES: SectionType[] = ['text', 'timeline', 'cards', 'chips', 'list'];

/** Which entry fields each section type uses */
export const TYPE_FIELDS: Record<
  SectionType,
  Partial<Record<'subtitle' | 'period' | 'description' | 'points' | 'tags' | 'links' | 'image' | 'preview', true>>
> = {
  text: {},
  timeline: { subtitle: true, period: true, description: true, points: true, links: true },
  cards: { subtitle: true, description: true, points: true, tags: true, links: true, image: true, preview: true },
  chips: { tags: true },
  list: { subtitle: true, links: true },
};
