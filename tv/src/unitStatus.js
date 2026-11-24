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

/** Shown to buyers instead of Sold and Booked when the builder hides Sold homes. */
export const UNAVAILABLE = 'unavailable';
const HIDDEN_WHEN_SOLD_HIDDEN = ['sold', 'booked'];

/**
 * The project's units as buyers may see them: with `hide_sold` on, a sold or booked home becomes
 * "unavailable" (neutral colour, no Sold count anywhere).
 */
export function forBuyers(data) {
  if (!data?.hide_sold || !Array.isArray(data.towers)) return data;
  const towers = data.towers.map((t) => ({
    ...t,
    units: (t.units ?? []).map((u) => (HIDDEN_WHEN_SOLD_HIDDEN.includes(u.status) ? { ...u, status: UNAVAILABLE } : u)),
  }));
  return { ...data, towers };
}

/**
 * Legend order: the usual three always, Booked and Blocked only when a unit has them. With Sold
 * hidden, neither Sold nor Booked (nor the neutral "unavailable") gets a row or a count.
 */
export function legendStatuses(units, { hideSold = false } = {}) {
  const present = new Set((units ?? []).filter((u) => u.status !== UNAVAILABLE).map((u) => normalizeUnitStatus(u.status)));
  return UNIT_STATUSES.filter((st) => (ALWAYS_IN_LEGEND.includes(st) || present.has(st)) && !(hideSold && HIDDEN_WHEN_SOLD_HIDDEN.includes(st)));
}
