// Compare 2 to 4 units (PRD 4.2). Runs on the values the TV actually shows, so a hidden price can
// never be inferred from a row appearing or disappearing.
export const MAX_COMPARE = 4;

/** With "differences only" on, drops rows where every unit shows the same value. One unit keeps all rows. */
export function compareRows(rows, cols, differencesOnly) {
  if (!differencesOnly || cols.length < 2) return rows;
  return rows.filter(([, value]) => new Set(cols.map(value)).size > 1);
}
