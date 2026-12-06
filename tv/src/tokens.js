// BRIQS design tokens (Brand Kit) — the controller's src/ui/xc.ts, verbatim values — plus the label/colour
// maps that hang off them (unit status, vicinity categories) and the branding rule. The same
// colours are declared as CSS variables in styles.css for the stylesheets; `xc` is for SVG and
// inline styles. Text formatters live in format.js.
export const xc = {
  bg: '#17191C', // Obsidian
  bg2: '#1F2226', // Surface Raised
  glass: 'rgba(245,244,240,0.05)',
  glass2: 'rgba(23,25,28,0.86)',
  glassHi: 'rgba(245,244,240,0.10)',
  line: 'rgba(245,244,240,0.12)',
  lineGold: 'rgba(148,105,11,0.55)',
  text: '#F5F4F0', // Porcelain
  textDim: '#A3A8B1', // Slate Muted
  textFaint: '#737883', // Slate
  gold: '#B8862A', // Gold Text: text, icons, strokes, markers on dark
  gold2: '#B8862A',
  goldFill: '#94690B', // BRIQS Gold: buttons, pills, badges (white text on it)
  goldDim: 'rgba(184,134,42,0.16)',
  onGold: '#FFFFFF',
  sage: '#A9C5B8',
  onSage: '#17191C',
  // Unit status: a sage-hued green strong enough to read in grids, bars and dots (pure Sage reads grey there).
  available: '#5FB98E',
  hold: '#E8843A',
  sold: '#e06868',
  booked: '#4f83e6',
  blocked: '#9a7fd1',
  // Sold/booked when the builder hides Sold from buyers: a neutral, not a sales colour.
  unavailable: '#737883',
  live: '#e0574f',
};

/** Vicinity (Location chapter) categories. Unknown categories fall back to `work`. */
export const VCAT = {
  work: { label: 'Work & IT', color: '#6f9cff' },
  education: { label: 'Education', color: '#b08cff' },
  healthcare: { label: 'Healthcare', color: '#ff7a72' },
  transit: { label: 'Transit', color: '#f0b64a' },
  shopping: { label: 'Shopping', color: '#e29a6e' },
  leisure: { label: 'Leisure', color: '#5fbf84' },
  dining: { label: 'Cafes & Dining', color: '#f08a4b' },
  fitness: { label: 'Fitness', color: '#3fb8b0' },
  infrastructure: { label: 'Infrastructure', color: '#4fc3d9' },
  landmark: { label: 'Landmark', color: '#B8862A' },
};
export const vcat = (c) => VCAT[c ?? ''] ?? VCAT.work;

/**
 * The same categories on the light street map (Neighbourhood Intelligence reference): deeper tones
 * for pins and the paper panels, and the Feather icon drawn in each pin. Mirrors the tablet's
 * MAPCAT / VCAT icons (src/ui/xc.ts).
 */
export const MAPCAT = {
  work: { color: '#7a4a3a', icon: 'briefcase' }, education: { color: '#c4861b', icon: 'book-open' },
  healthcare: { color: '#c8352e', icon: 'heart' }, transit: { color: '#4a5568', icon: 'navigation' },
  shopping: { color: '#2f4f8f', icon: 'shopping-bag' }, leisure: { color: '#2f6b55', icon: 'smile' },
  dining: { color: '#a8542a', icon: 'coffee' }, fitness: { color: '#1f7a78', icon: 'activity' },
  landmark: { color: '#6e2236', icon: 'star' }, infrastructure: { color: '#23818a', icon: 'layers' },
};
export const mapcat = (c) => MAPCAT[c ?? ''] ?? MAPCAT.work;

export const STATUS_LABEL = { available: 'Available', hold: 'Hold', booked: 'Booked', sold: 'Sold', blocked: 'Blocked', unavailable: 'Not available' };
export const statusColor = (st) => xc[st] ?? xc.blocked;

/** What the TV shows when it doesn't know whose showroom it is. Never our own name. */
export const NEUTRAL_BRAND = 'Experience Center';

/**
 * The brand a presented project carries (the client's, never ours): the project's builder first,
 * then the org's Brand Settings name, else the neutral label. Same rule as the tablet.
 */
export function brandName(data) {
  const builder = typeof data?.builder === 'string' ? data.builder.trim() : '';
  if (builder) return builder;
  const org = typeof data?.org?.name === 'string' ? data.org.name.trim() : '';
  return org || NEUTRAL_BRAND;
}
