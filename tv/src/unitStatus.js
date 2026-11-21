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
export function withUnitStatuses(data) {
  if (!Array.isArray(data?.towers)) return data;
  return { ...data, towers: data.towers.map((t) => ({ ...t, units: (t.units ?? []).map((u) => ({ ...u, status: unitStatusOf(u) })) })) };
}

/** Legend order: the usual three always, Booked and Blocked only when a unit has them. */
export function legendStatuses(units) {
  const present = new Set((units ?? []).map((u) => normalizeUnitStatus(u.status)));
  return UNIT_STATUSES.filter((st) => ALWAYS_IN_LEGEND.includes(st) || present.has(st));
}
