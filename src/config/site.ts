/**
 * Site-wide switches. Facts about Varun live in src/content, not here.
 */
export const site = {
  title: 'Varun Solanki',
  description:
    'Varun Solanki is a data analyst in Bengaluru who builds scrapers, CRM tools, scoring engines and dashboards that give messy data a shape.',

  contact: {
    /**
     * Optional: a form endpoint that accepts a JSON POST (Formspree, Basin,
     * your own API). Leave empty and the form opens the visitor's email app
     * with everything filled in.
     */
    formEndpoint: '',
  },

  audio: {
    /** Starting volume, 0 to 1. Nothing plays until the visitor asks for sound. */
    volume: 0.55,
  },

  game: {
    seconds: 60,
  },
} as const

/** Order here is the order of the bars at the bottom of the screen. */
export const nav = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'journey', label: 'Journey' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
  { id: 'results', label: 'Results' },
  { id: 'play', label: 'Play' },
  { id: 'contact', label: 'Contact' },
] as const

export type SectionId = (typeof nav)[number]['id']
