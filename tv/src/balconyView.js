const BANDS = ['lower', 'middle', 'upper'];
const LABEL = { lower: 'Lower', middle: 'Middle', upper: 'Upper' };

/** The tower split into thirds, matching the tablet. */
export function floorBand(floor, totalFloors) {
  const total = Math.max(Number(totalFloors) || 1, 1);
  const f = Math.min(Math.max(Number(floor) || 1, 1), total);
  return BANDS[Math.min(2, Math.floor(((f - 1) * 3) / total))];
}

const facingKey = (facing) => (facing == null ? '' : String(facing).trim().replace(/\s+/g, ' ').toLowerCase());

/** The render the tablet has picked. `url` is null when this band has none: no other view stands in. */
export function balconyView(s, data, tower, unit) {
  const band = BANDS.includes(s?.balcony_band) ? s.balcony_band : floorBand(unit?.floor, tower?.total_floors);
  const views = data?.balcony_views?.[String(tower?.id)]?.[facingKey(unit?.facing)];
  return { band, label: LABEL[band], url: views?.[band] ?? null };
}
