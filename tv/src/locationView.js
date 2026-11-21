/**
 * The places on the map for the film chapter or category the tablet has picked, with the focused
 * place's index moved to match the shorter list.
 */
export function mapView(all, filmIds, category, poi) {
  const places = filmIds ? all.filter((p) => filmIds.has(p.id))
    : category ? all.filter((p) => p.category === category) : all;
  const focus = poi == null ? null : all[poi];
  const at = focus ? places.indexOf(focus) : -1;
  return { places, poi: at >= 0 ? at : null };
}
