// Tower level · 2D facade views (the tablet's src/renders/towerViews.ts, same geometry and maths):
// four renders of one tower with a section per flat — one row per floor, one column per position.
// Bundled for now and attached to the first tower of the QA TV project.
import geometry from './demo/tower-views.json';

const BASE = `${import.meta.env.BASE_URL}demo/tower-views/`;

export const isTowerViewsProject = (data) => !!data && /qa[\s_-]*(tv|test)/i.test(`${data.name ?? ''} ${data.slug ?? ''}`);

const position = (u) => { const m = String(u.unit_no ?? '').match(/(\d{2})$/); return m ? Number(m[1]) : 0; };

function lerpQuad(q, s, t) {
  const top = [q[0][0] + (q[1][0] - q[0][0]) * s, q[0][1] + (q[1][1] - q[0][1]) * s];
  const bot = [q[3][0] + (q[2][0] - q[3][0]) * s, q[3][1] + (q[2][1] - q[3][1]) * s];
  return [top[0] + (bot[0] - top[0]) * t, top[1] + (bot[1] - top[1]) * t];
}

export function facadeShapes(g, units) {
  if (!units.length) return {};
  const floors = [...new Set(units.map((u) => Number(u.floor)))].sort((a, b) => a - b);
  const lo = floors[0];
  const rows = floors[floors.length - 1] - lo + 1;
  const byFloor = new Map();
  for (const u of units) { const f = Number(u.floor); if (!byFloor.has(f)) byFloor.set(f, []); byFloor.get(f).push(u); }
  const cols = Math.max(...[...byFloor.values()].map((us) => us.length));
  const gap = 0.06;
  const out = {};
  for (const [f, us] of byFloor) {
    const sorted = us.slice().sort((a, b) => position(a) - position(b) || String(a.unit_no).localeCompare(String(b.unit_no), undefined, { numeric: true }));
    const t1 = 1 - (f - lo) / rows;
    const t0 = t1 - 1 / rows;
    const ti = (t1 - t0) * gap;
    sorted.forEach((u, i) => {
      const c = g.reverse ? cols - 1 - i : i;
      const s0 = c / cols;
      const s1 = (c + 1) / cols;
      const si = (s1 - s0) * gap;
      out[u.unit_no] = [lerpQuad(g.quad, s0 + si, t0 + ti), lerpQuad(g.quad, s1 - si, t0 + ti), lerpQuad(g.quad, s1 - si, t1 - ti), lerpQuad(g.quad, s0 + si, t1 - ti)];
    });
  }
  return out;
}

/** The four sides of `tower` ({key, label, image, size, units}), or null when it has none. */
export function towerViewsFor(data, towers, tower) {
  if (!tower || !isTowerViewsProject(data) || String(towers[0]?.id) !== String(tower.id)) return null;
  return geometry.views.map((v) => ({ key: v.key, label: v.label, image: `${BASE}${v.file}`, size: v.size, units: facadeShapes(v, tower.units ?? []) }));
}
