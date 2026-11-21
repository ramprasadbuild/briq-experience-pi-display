// The five inventory statuses (PRD 4.2). The API may send the older three, or a CRM status such as
// `eoi`. Anything unrecognised becomes `blocked`, so a unit is never shown as sellable by accident.
export const UNIT_STATUSES = ['available', 'hold', 'booked', 'sold', 'blocked'];
const ALWAYS_IN_LEGEND = ['available', 'hold', 'sold'];

export function normalizeUnitStatus(raw) {
  const st = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (st === 'eoi') return 'hold';
  return UNIT_STATUSES.includes(st) ? st : 'blocked';
}

/** The unit's exact status when the API sends one, otherwise its public status. */
export const unitStatusOf = (u) => normalizeUnitStatus(u?.display_status ?? u?.status);

/** A copy of the project with every unit's status normalised. */
export function withUnitStatuses(data, live = null) {
  if (!Array.isArray(data?.towers)) return data;
  const has = (no) => !!live && Object.prototype.hasOwnProperty.call(live, String(no));
  const towers = data.towers.map((t) => {
    const units = (t.units ?? []).map((u) => ({ ...u, status: has(u.unit_no) ? normalizeUnitStatus(live[String(u.unit_no)]) : unitStatusOf(u) }));
    return { ...t, units, available: live ? units.filter((u) => u.status === 'available').length : t.available };
  });
  if (!live) return { ...data, towers };
  const all = towers.flatMap((t) => t.units);
  return { ...data, towers, availability: { ...data.availability, available: all.filter((u) => u.status === 'available').length } };
}

/** Legend order: the usual three always, Booked and Blocked only when a unit has them. */
export function legendStatuses(units) {
  const present = new Set((units ?? []).map((u) => normalizeUnitStatus(u.status)));
  return UNIT_STATUSES.filter((st) => ALWAYS_IN_LEGEND.includes(st) || present.has(st));
}
