import { decodeLine } from './locationFilm.js';

/** The road for this step of My Day: the stored one, else a straight line for an estimate. */
export function dayRoute(day) {
  if (!day?.to) return [];
  if (day.line) {
    const road = decodeLine(day.line);
    if (road.length > 1) return road;
  }
  return day.from ? [[day.from.lng, day.from.lat], [day.to.lng, day.to.lat]] : [];
}
