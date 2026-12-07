// Floor level · 3D floor renders and single-flat plans (the tablet's src/renders/floorViews.ts,
// same rule): bundled for now and attached to the QA Test project. Each tower gets one floor set in
// tower-id order (towerA4, towerA8, refuge, towerA4 …); a floor's flats map onto the set's flat
// plans in position order, wrapping when the floor has more flats than the set.
import { isTowerViewsProject } from './towerViews.js';

const BASE = `${import.meta.env.BASE_URL}demo/floor-views/`;
const SETS = [
  { key: 'towerA4', flats: 4 },
  { key: 'towerA8', flats: 6 },
  { key: 'refuge', flats: 4 },
];

const position = (u) => { const m = String(u.unit_no ?? '').match(/(\d{2})$/); return m ? Number(m[1]) : 0; };

/** The flats of one floor of `tower`, in position order. */
export function floorFlats(tower, floor) {
  if (floor == null) return [];
  return (tower.units ?? [])
    .filter((u) => Number(u.floor) === Number(floor))
    .sort((a, b) => position(a) - position(b) || String(a.unit_no).localeCompare(String(b.unit_no), undefined, { numeric: true }));
}

/** { floor: url, flatPlan(unit) } for the tower, or null when the project has no floor views. */
export function floorViewFor(data, towers, tower) {
  if (!tower || !isTowerViewsProject(data)) return null;
  const order = towers.map((t) => t.id).sort((a, b) => Number(a) - Number(b));
  const i = order.findIndex((id) => String(id) === String(tower.id));
  if (i < 0) return null;
  const set = SETS[i % SETS.length];
  return {
    key: set.key,
    floor: `${BASE}${set.key}/floor.webp`,
    flatPlan: (unit) => {
      if (!unit) return null;
      const at = Math.max(0, floorFlats(tower, unit.floor).findIndex((u) => String(u.unit_no) === String(unit.unit_no)));
      return `${BASE}${set.key}/flat${String((at % set.flats) + 1).padStart(2, '0')}.webp`;
    },
  };
}
