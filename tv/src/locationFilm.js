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
