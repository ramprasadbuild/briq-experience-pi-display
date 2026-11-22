// Master-plan packs — a port of the controller's src/masterplan/index.ts; keep the two in step.
// The site model the Master Plan chapter shows and how its buildings group into zones. The payload
// carries no site model yet, so every project gets the township shipped in tv/public/models.
//
// A zone claims every top-level node of the model whose name starts with `match`; zones are toured
// in the order listed, and `masterplan.tour` on the wire is an index into this list.

import { AMBIENT } from './ambient.js';

const tower = { one: 'tower', many: 'towers' };

const TOWNSHIP = {
  id: 'township',
  model: 'models/township.glb',
  // Cars on the roads and birds overhead (masterplan/ambient.js).
  ambient: AMBIENT.township,
  zones: [
    { id: 'r3', match: 'R3_', name: 'Sector R3', kind: 'towers', unit: tower, blurb: 'The first address past the main gate: a row of towers along the entrance avenue, with their own landscaped podium and courts.' },
    { id: 'villas', match: 'Villas_', name: 'The Villas', kind: 'villas', unit: { one: 'villa', many: 'villas' }, blurb: 'Low-rise streets of villas filling the ring road, wrapped around the track at the heart of the township.' },
    { id: 'club', match: 'Clubhouse', name: 'Clubhouse', kind: 'amenity', blurb: 'The clubhouse and pavilion sit on the edge of the track, a short walk from every villa street.' },
    { id: 'track', match: 'TRACK_', name: 'Trackside Towers', kind: 'towers', unit: tower, blurb: 'Three towers standing inside the ring, looking straight down onto the track and its green.' },
    { id: 'temple', match: 'Temple', name: 'Temple', kind: 'landmark', blurb: 'The township temple, set just outside the ring road beside the lake.' },
    { id: 'r9', match: 'R09_', name: 'Sector R9', kind: 'towers', unit: tower, blurb: 'A cluster of towers on the north-east boulevard, with gardens and a pool deck at their feet.' },
    { id: 'r10', match: 'R10_', name: 'Sector R10', kind: 'towers', unit: tower, blurb: 'The far end of the north-east boulevard: three towers around a shared amenity court.' },
    { id: 'r11', match: 'R11_', name: 'Sector R11', kind: 'towers', unit: tower, blurb: 'A long line of towers on the western edge, facing a linear park and the canal.' },
  ],
};


const UNITS = { towers: tower, villas: { one: 'villa', many: 'villas' }, plots: { one: 'plot', many: 'plots' } };

/** The project's own master plan when ops has set one up, else the bundled sample township. */
export function masterPlanFor(data) {
  const cfg = data?.masterplan;
  if (!cfg?.zones?.length) return TOWNSHIP;
  return {
    id: 'project',
    model: cfg.model_url || TOWNSHIP.model,
    ambient: cfg.model_url ? null : TOWNSHIP.ambient,
    zones: cfg.zones.map((z) => ({ ...z, unit: UNITS[z.kind] })),
  };
}

export const zonesInPhase = (zones, showFuture) => zones.filter((z) => showFuture || z.phase !== 'future');
export const hiddenZoneIds = (zones, showFuture) => (showFuture ? [] : zones.filter((z) => z.phase === 'future').map((z) => z.id));
/** A bundled model sits under the app's base path; a project's own is a full URL or a local path. */
export const modelUrl = (model, base) => (/^(https?:|file:|blob:|\/)/i.test(model) ? model : `${base}${model}`);

/** Pune, for a project that has no pin on the map yet. */
const DEFAULT_SITE = { lat: 18.5204, lng: 73.8567, place: 'Pune' };

/** Where the globe opening lands — a port of the tablet's globeSiteFor (src/masterplan/index.ts). */
export function globeSiteFor(data) {
  const lat = Number(data?.lat); const lng = Number(data?.lng);
  const has = data?.lat != null && data?.lng != null && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
  const parts = String(data?.location ?? '').split(',').map((p) => p.trim()).filter(Boolean);
  const f = (v, p, n) => `${Math.abs(v).toFixed(2)}° ${v >= 0 ? p : n}`;
  if (!has) return { lat: DEFAULT_SITE.lat, lng: DEFAULT_SITE.lng, place: DEFAULT_SITE.place, sub: `${f(DEFAULT_SITE.lat, 'N', 'S')} · ${f(DEFAULT_SITE.lng, 'E', 'W')}` };
  const place = parts.length ? parts[parts.length - 1] : data.name;
  return { lat, lng, place, sub: parts.length > 1 ? parts.join(' · ') : `${f(lat, 'N', 'S')} · ${f(lng, 'E', 'W')}` };
}

export const ZONE_KIND_LABEL = { towers: 'Residences', villas: 'Villas', plots: 'Plots', amenity: 'Amenity', landmark: 'Landmark' };

/** "5 towers", "1 villa"; empty for a zone that is a single landmark. */
export function zoneCountText(zone, count) {
  if (!zone.unit || !(count > 0)) return '';
  return `${count} ${count === 1 ? zone.unit.one : zone.unit.many}`;
}
