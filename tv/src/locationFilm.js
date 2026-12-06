/** The chapter the tablet is on, or null when no film is playing or the index is stale. */
export function filmChapter(s, data) {
  const i = s?.film?.chapter;
  return Number.isInteger(i) ? data?.location_film?.chapters?.[i] ?? null : null;
}

/** "https://www.example.gov/a" → "example.gov". */
export function sourceName(url) {
  const m = /^https?:\/\/(?:www\.)?([^/?#]+)/i.exec(String(url ?? '').trim());
  return m ? m[1] : '';
}

/** A saved road (polyline6) as [lng, lat] pairs for the map. */
export function decodeLine(line) {
  const out = [];
  let i = 0; let lat = 0; let lng = 0;
  const next = () => {
    let shift = 0; let result = 0; let b;
    do {
      if (i >= line.length) return null;
      b = line.charCodeAt(i++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (i < String(line ?? '').length) {
    const dLat = next(); const dLng = next();
    if (dLat == null || dLng == null) break;
    lat += dLat; lng += dLng;
    out.push([lng / 1e6, lat / 1e6]);
  }
  return out;
}

/** The line on screen: the Hindi one while Hindi narration is on, when the chapter has one. */
export const filmSubtitle = (chapter, lang) => (lang === 'hi' && chapter.subtitle_hi?.trim() ? chapter.subtitle_hi : chapter.subtitle);

const key5 = (lat, lng) => `${Number(lat).toFixed(5)},${Number(lng).toFixed(5)}`;
/**
 * The road from the site to a place, as the tablet draws it when the place is picked: the road
 * measured in the CRM (only when it was measured for this site and pin), else a straight line with
 * an estimate (road ≈ 1.3 × straight; walk under 1.5 km). Nothing is fetched.
 * @returns {{ coords: [number, number][], km: number, min: number, mode: 'foot' | 'car', ok: boolean, text: string } | null}
 */
export function placeRoad(site, p, haversineKm, kmText) {
  if (!site || !p || p.upcoming) return null;
  const r = p.route;
  if (r && !r.failed && r.line && r.from === key5(site.lat, site.lng) && r.to === key5(p.lat, p.lng)) {
    const coords = decodeLine(r.line);
    if (coords.length > 1 && Number.isFinite(Number(r.km)) && Number.isFinite(Number(r.min))) {
      const mode = r.mode === 'foot' ? 'foot' : 'car';
      return { coords, km: Number(r.km), min: Number(r.min), mode, ok: true, text: `${kmText(Number(r.km))} · ${Number(r.min)} min ${mode === 'foot' ? 'walk' : 'drive'}` };
    }
  }
  const km = haversineKm(site, p);
  const walk = km < 1.5;
  const min = Math.max(1, Math.round(walk ? (km * 1.3 / 4.8) * 60 : (km * 1.3 / 22) * 60));
  return { coords: [[site.lng, site.lat], [p.lng, p.lat]], km, min, mode: walk ? 'foot' : 'car', ok: false, text: `About ${kmText(km)} · ${min} min ${walk ? 'walk' : 'drive'}` };
}
