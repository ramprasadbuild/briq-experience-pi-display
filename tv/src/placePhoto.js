/**
 * The picture for a tapped place: the builder's own photo when the CRM has one, otherwise (online,
 * with a Mapbox token) a satellite view centred on the place itself. Nearby places come from
 * Mapbox Search, which has no photos.
 */
export function placePhoto(place, token, { width = 480, height = 260 } = {}) {
  if (place?.photo) return place.photo;
  const lat = Number(place?.lat);
  const lng = Number(place?.lng);
  if (!token || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const pin = `pin-l+c9a45c(${lng.toFixed(5)},${lat.toFixed(5)})`;
  return `https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/static/${pin}/${lng.toFixed(5)},${lat.toFixed(5)},16.5,0/${width}x${height}@2x?attribution=false&logo=false&access_token=${encodeURIComponent(token)}`;
}
