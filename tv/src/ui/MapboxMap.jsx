import 'mapbox-gl/dist/mapbox-gl.css';
import mapboxgl from 'mapbox-gl';
import { useEffect, useRef } from 'react';
import { STAGES, stageOf } from '../neighbourhood.js';

/**
 * Live Mapbox map for the Location chapter, display-only, in the Neighbourhood Intelligence look:
 * a light street map, teardrop pins drawn by the GPU (a symbol layer — DOM markers with a CSS
 * transform transition trailed behind the camera while it followed the tablet), the What's nearby
 * ring, the compare areas as circles, and the upcoming projects coloured by stage.
 *
 * Loaded lazily and only when the box is online with a token; reports `onFail` (no tiles within
 * 12 s, style error) so the chapter can fall back to the offline schematic.
 */
const SITE_INK = '#27306b';
const INK = '#1d2433';
const ICONS = {
  'briefcase': '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  'book-open': '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  'heart': '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  'navigation': '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
  'shopping-bag': '<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  'smile': '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
  'coffee': '<path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/>',
  'activity': '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  'layers': '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  'star': '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  'home': '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  'clock': '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
};
const TEAR = 'M20 47 C20 47 5 31 5 19.5 A15 15 0 1 1 35 19.5 C35 31 20 47 20 47 Z';
function pinSvg(color, icon, hollow) {
  const body = hollow
    ? `<path d="${TEAR}" fill="#fff" stroke="${color}" stroke-width="2.6" stroke-dasharray="4 3"/>`
    : `<path d="${TEAR}" fill="${color}" stroke="#fff" stroke-width="2.4"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="100" viewBox="0 0 40 50"><defs><filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.6" flood-color="#141828" flood-opacity=".38"/></filter></defs><g filter="url(#s)">${body}</g><g transform="translate(12.2 11.7) scale(0.65)" fill="none" stroke="${hollow ? color : '#fff'}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONS[icon] || ICONS.star}</g></svg>`;
}
const imgId = (p) => `pin|${p.color}|${p.icon}|${p.upcoming ? 'u' : 'b'}`;
const stageImg = (p) => `stage|${stageOf(p)}`;

function circle(center, km) {
  const dLat = km / 110.574;
  const dLng = km / (111.32 * Math.cos((center.lat * Math.PI) / 180));
  const pts = [];
  for (let k = 0; k <= 96; k++) { const t = (k / 96) * 2 * Math.PI; pts.push([center.lng + dLng * Math.cos(t), center.lat + dLat * Math.sin(t)]); }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [pts] } };
}
const EMPTY = { type: 'FeatureCollection', features: [] };
const toRad = (d) => (d * Math.PI) / 180;
const distKm = (a, b) => { const s = Math.sin(toRad(b.lat - a.lat) / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(toRad(b.lng - a.lng) / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(s)); };

/**
 * The reference's warm look on the light streets style (fast on the tablet, unlike Standard):
 * beige land, olive greens, muted water, brown highways, white streets, violet rail, few POIs.
 */
/* Same as the tablet's (src/ui/InteractiveMap.tsx) — keep the two in step. */
function warmStreets(map) {
  var W = { land: '#ece4d5', green: '#cddbb0', wood: '#c3d4a3', water: '#a9c7d8', building: '#e0d5c4',
    motorway: '#c39a72', trunk: '#d5b48c', primary: '#efe2cb', street: '#fbf8f1', rail: '#b23bc4', label: '#3b3329' };
  var set = function (id, prop, v) { try { map.setPaintProperty(id, prop, v); } catch (e) { /* not in this style */ } };
  (map.getStyle().layers || []).forEach(function (l) {
    var id = l.id;
    if (l.type === 'background') set(id, 'background-color', W.land);
    else if (id === 'land' || id === 'landcover' || id === 'hillshade') { if (l.type === 'fill') set(id, 'fill-color', id === 'landcover' ? W.wood : W.land); if (l.type === 'background') set(id, 'background-color', W.land); }
    else if (/national-park|landuse|pitch|park/.test(id) && l.type === 'fill') set(id, 'fill-color', ['match', ['get', 'class'], ['park', 'grass', 'pitch', 'cemetery', 'national_park', 'wood', 'scrub', 'agriculture'], W.green, ['hospital', 'school', 'commercial_area', 'industrial'], '#e6dccb', W.land]);
    else if (/^water/.test(id) && l.type === 'fill') set(id, 'fill-color', W.water);
    else if (/^waterway/.test(id) && l.type === 'line') set(id, 'line-color', W.water);
    else if (/^building/.test(id) && l.type === 'fill') set(id, 'fill-color', W.building);
    else if (l.type === 'line' && /^(road|bridge|tunnel)-/.test(id) && !/label|shield|rail|path|steps|pedestrian|case|casing|oneway/.test(id)) {
      set(id, 'line-color', /motorway/.test(id) ? W.motorway : /trunk/.test(id) ? W.trunk : /primary/.test(id) ? W.primary : W.street);
    }
    else if (l.type === 'line' && /rail/.test(id) && !/label/.test(id)) { try { map.setLayoutProperty(id, 'visibility', 'none'); } catch (e) { /* ignore */ } }
    else if (l.type === 'symbol' && /poi-label/.test(id)) {
      // Only the bigger landmarks, like the reference; our own pins carry the rest.
      try { map.setFilter(id, ['all', ['<=', ['get', 'filterrank'], 1], ['match', ['get', 'class'], ['park_like', 'education', 'medical', 'landmark', 'historic', 'religion', 'sport_and_leisure', 'arts_and_entertainment'], true, false]]); } catch (e) { /* ignore */ }
    }
    else if (l.type === 'symbol' && /transit-label|airport-label/.test(id) === false && /settlement|place|road-label|natural/.test(id)) set(id, 'text-color', W.label);
  });
  if (!map.getLayer('rail')) {
    map.addLayer({ id: 'rail', type: 'line', source: 'composite', 'source-layer': 'road',
      filter: ['match', ['get', 'class'], ['major_rail', 'minor_rail'], true, false],
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': W.rail, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.2, 14, 2.6, 17, 4], 'line-opacity': 0.85 } },
      (map.getStyle().layers.find(function (x) { return x.type === 'symbol'; }) || {}).id);
  }
}


export default function MapboxMap({ token, site, places, poi, is3d, cam, onFail, filmIds, filmRoutes, category, routeKey = '', frame, radius = null, areas = null, areaId = null, changing = false, logo = null }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const ready = useRef(false);
  const bounds = useRef(null);
  const extras = useRef({ areaMarkers: [], ringLabel: null, site: null });
  const camRef = useRef(cam);
  camRef.current = cam;

  const whenLoaded = (fn) => { const map = mapRef.current; if (!map) return; if (ready.current) fn(map); else map.once('pins-ready', () => fn(map)); };

  useEffect(() => {
    mapboxgl.accessToken = token;
    let failed = false;
    const fail = (why) => { if (!failed) { failed = true; onFail?.(why); } };
    const center = site ? [site.lng, site.lat] : [places[0].lng, places[0].lat];
    let map;
    try {
      map = new mapboxgl.Map({ container: el.current, style: 'mapbox://styles/mapbox/streets-v12', center, zoom: 13.5, interactive: false, attributionControl: false, fadeDuration: 0, antialias: false, renderWorldCopies: false });
    } catch (e) {
      fail(String(e?.message ?? e));
      return undefined;
    }
    mapRef.current = map;
    const timer = setTimeout(() => { if (!map.loaded()) fail('timeout'); }, 12_000);
    map.on('error', (e) => { if (!map.loaded()) fail(e?.error?.message ?? 'map error'); });

    const b = new mapboxgl.LngLatBounds();
    if (site) {
      const d = document.createElement('div');
      d.className = 'mb-site';
      d.innerHTML = `<svg viewBox="0 0 52 62"><path d="M26 60 C26 60 4 39 4 24 A22 22 0 1 1 48 24 C48 39 26 60 26 60 Z" fill="${SITE_INK}" stroke="#fff" stroke-width="2.5"/></svg><div class="mb-disc">${logo ? `<img src="${String(logo).replace(/"/g, '')}" alt="">` : `<svg viewBox="0 0 24 24" fill="none" stroke="${SITE_INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS.home}</svg>`}</div><div class="mb-site-tag"><small>THIS PROJECT</small><b></b></div>`;
      d.querySelector('.mb-site-tag b').textContent = site.name;
      extras.current.site = d;
      new mapboxgl.Marker({ element: d, anchor: 'bottom', occludedOpacity: 1 }).setLngLat([site.lng, site.lat]).addTo(map);
      b.extend([site.lng, site.lat]);
    }
    places.forEach((p) => b.extend([p.lng, p.lat]));
    bounds.current = b;

    map.on('load', () => {
      clearTimeout(timer);
      warmStreets(map);
      const labelLayer = (map.getStyle().layers || []).find((l) => l.type === 'symbol' && l.layout && l.layout['text-field']);
      map.addLayer({
        id: '3d-buildings', source: 'composite', 'source-layer': 'building', filter: ['==', 'extrude', 'true'], type: 'fill-extrusion', minzoom: 14,
        layout: { visibility: 'none' },
        paint: { 'fill-extrusion-color': '#e0d5c4', 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-base': ['get', 'min_height'], 'fill-extrusion-opacity': 0.85 },
      }, labelLayer?.id);
      map.addSource('ring', { type: 'geojson', data: EMPTY });
      map.addLayer({ id: 'ring-fill', type: 'fill', source: 'ring', paint: { 'fill-color': '#fdf1e2', 'fill-opacity': 0.7 } }, labelLayer?.id);
      map.addLayer({ id: 'ring-line', type: 'line', source: 'ring', paint: { 'line-color': '#b08a3e', 'line-width': 2 } });
      map.addSource('cmp-ring', { type: 'geojson', data: EMPTY });
      map.addLayer({ id: 'cmp-ring', type: 'line', source: 'cmp-ring', paint: { 'line-color': '#8a8f9c', 'line-width': 1.5, 'line-dasharray': [3, 3] } });
      map.addSource('film-routes', { type: 'geojson', data: EMPTY });
      map.addLayer({ id: 'film-routes-casing', type: 'line', source: 'film-routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 9 } });
      map.addLayer({ id: 'film-routes', type: 'line', source: 'film-routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': SITE_INK, 'line-width': 5 } });
      map.addSource('link', { type: 'geojson', data: EMPTY });
      map.addLayer({ id: 'link', type: 'line', source: 'link', layout: { 'line-cap': 'round' }, paint: { 'line-color': INK, 'line-width': 3, 'line-opacity': 0.8, 'line-dasharray': [1.6, 1.4] } });

      const loads = [];
      const add = (id, svg) => {
        if (map.hasImage(id)) return;
        loads.push(new Promise((res) => {
          const img = new Image(80, 100);
          img.onload = () => { if (!map.hasImage(id)) map.addImage(id, img, { pixelRatio: 2 }); res(); };
          img.onerror = () => res();
          img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        }));
      };
      places.forEach((p) => {
        add(imgId(p), pinSvg(p.color, p.icon, p.upcoming));
        if (p.upcoming) add(stageImg(p), pinSvg(STAGES[stageOf(p)].color, 'clock', false));
      });
      map.addSource('places', { type: 'geojson', data: EMPTY });
      const layout = {
        'icon-image': ['get', 'img'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
        'text-field': ['get', 'eta'], 'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'], 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, 0.3], 'text-optional': true,
      };
      map.addLayer({ id: 'places', type: 'symbol', source: 'places', layout: { ...layout, 'icon-size': 1.15 }, paint: { 'text-color': INK, 'text-halo-color': '#fff', 'text-halo-width': 1.8 } });
      map.addLayer({ id: 'places-on', type: 'symbol', source: 'places', filter: ['in', ['get', 'i'], ['literal', []]], layout: { ...layout, 'icon-size': 1.5, 'text-field': '' } });
      Promise.all(loads).then(() => {
        ready.current = true;
        map.fire('pins-ready');
        if (!camRef.current && !b.isEmpty()) map.fitBounds(b, { padding: 140, maxZoom: 15, duration: 0 });
      });
    });
    return () => { clearTimeout(timer); map.remove(); mapRef.current = null; ready.current = false; };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Which pins show, which is picked, and which image they wear (category, or stage in What's changing).
  const viewKey = `${filmIds ? [...filmIds].join(',') : ''}|${category ?? ''}|${radius ?? ''}|${changing ? 1 : 0}|${poi ?? ''}|${areas ? 1 : 0}`;
  useEffect(() => {
    whenLoaded((map) => {
      const visible = places.map((p, i) => ({ p, i })).filter(({ p }) => {
        if (filmIds) return filmIds.has(p.id);
        if (areas) return false; // Compare areas: just the circles, like the reference.
        if (category && p.category !== category) return false;
        if (changing && !p.upcoming) return false;
        if (radius != null && (p.upcoming || !site || distKm(site, p) > radius)) return false;
        return true;
      }).map(({ i }) => i);
      map.getSource('places')?.setData({
        type: 'FeatureCollection',
        features: places.map((p, i) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { i, img: changing && p.upcoming ? stageImg(p) : imgId(p), eta: p.upcoming ? (p.eta || '') : '' } })),
      });
      map.setFilter('places', ['in', ['get', 'i'], ['literal', visible]]);
      map.setFilter('places-on', ['in', ['get', 'i'], ['literal', poi != null && visible.includes(poi) ? [poi] : []]]);
      const p = poi != null ? places[poi] : null;
      map.getSource('link')?.setData(site && p && !filmIds ? { type: 'Feature', geometry: { type: 'LineString', coordinates: [[site.lng, site.lat], [p.lng, p.lat]] } } : EMPTY);
    });
  }, [viewKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Without a streamed camera (tablet idle), frame what the view is about.
  useEffect(() => {
    if (cam) return;
    whenLoaded((map) => {
      const p = poi != null ? places[poi] : null;
      if (radius != null && site) {
        const c = circle(site, radius).geometry.coordinates[0];
        map.fitBounds([[Math.min(...c.map((x) => x[0])), Math.min(...c.map((x) => x[1]))], [Math.max(...c.map((x) => x[0])), Math.max(...c.map((x) => x[1]))]], { padding: { top: 120, bottom: 120, left: 120, right: 760 }, duration: 800 });
      } else if (p && site) map.fitBounds(new mapboxgl.LngLatBounds([site.lng, site.lat], [site.lng, site.lat]).extend([p.lng, p.lat]), { padding: 200, maxZoom: 15.4, duration: 700 });
      else if (bounds.current && !bounds.current.isEmpty()) map.fitBounds(bounds.current, { padding: 140, maxZoom: 15, duration: 600 });
    });
  }, [poi, radius]); // eslint-disable-line react-hooks/exhaustive-deps

  // The What's nearby ring, with its size written at the bottom edge.
  useEffect(() => {
    whenLoaded((map) => {
      extras.current.ringLabel?.remove();
      extras.current.ringLabel = null;
      map.getSource('ring')?.setData(radius != null && site ? { type: 'FeatureCollection', features: [circle(site, radius)] } : EMPTY);
      if (radius != null && site) {
        const d = document.createElement('div');
        d.className = 'mb-ring-label';
        d.textContent = `${radius} km`;
        extras.current.ringLabel = new mapboxgl.Marker({ element: d, occludedOpacity: 1 }).setLngLat([site.lng, site.lat - radius / 110.574]).addTo(map);
      }
    });
  }, [radius]); // eslint-disable-line react-hooks/exhaustive-deps

  // Compare areas: the candidate circles, the chosen one in red, and the project's 5 km ring.
  const areasKey = areas ? `${areas.map((a) => `${a.id}:${a.sub}`).join(',')}|${areaId}` : '';
  useEffect(() => {
    whenLoaded((map) => {
      extras.current.areaMarkers.forEach((m) => m.remove());
      extras.current.areaMarkers = [];
      extras.current.site?.classList.toggle('tagged', !!areas);
      map.getSource('cmp-ring')?.setData(areas && site ? { type: 'FeatureCollection', features: [circle(site, 5)] } : EMPTY);
      if (!areas) return;
      const bb = new mapboxgl.LngLatBounds();
      if (site) bb.extend([site.lng, site.lat]);
      areas.forEach((a) => {
        const d = document.createElement('div');
        d.className = `mb-area${a.id === areaId ? ' on' : ''}`;
        d.innerHTML = '<b></b><small></small>';
        d.querySelector('b').textContent = a.name;
        d.querySelector('small').textContent = a.sub || '';
        extras.current.areaMarkers.push(new mapboxgl.Marker({ element: d, occludedOpacity: 1 }).setLngLat([a.lng, a.lat]).addTo(map));
        bb.extend([a.lng, a.lat]);
      });
      if (!camRef.current && !bb.isEmpty()) map.fitBounds(bb, { padding: { top: 140, bottom: 140, left: 560, right: 560 }, maxZoom: 13.5, duration: 900 });
    });
  }, [areasKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !cam || !Number.isFinite(Number(cam.lng)) || !Number.isFinite(Number(cam.lat))) return;
    map.easeTo({ center: [Number(cam.lng), Number(cam.lat)], zoom: Number(cam.zoom) || map.getZoom(), bearing: Number(cam.bearing) || 0, pitch: Number(cam.pitch) || 0, duration: 160, easing: (t) => t });
  }, [cam]);

  // Film and My Day: their saved roads. Nothing is fetched during a meeting.
  const routesKey = `${filmIds ? [...filmIds].join(',') : ''}|${routeKey}|${(filmRoutes ?? []).length}`;
  useEffect(() => {
    whenLoaded((map) => map.getSource('film-routes')?.setData({
      type: 'FeatureCollection',
      features: (filmRoutes ?? []).filter((c) => c.length > 1).map((coordinates) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } })),
    }));
  }, [routesKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // My Day: frame this step's trip; when the day ends, go back to the whole area.
  const wasDay = useRef(false);
  useEffect(() => {
    if (!routeKey && !wasDay.current) return;
    wasDay.current = !!routeKey;
    whenLoaded((map) => {
      if (frame?.length > 1) map.fitBounds(frame.reduce((acc, c) => acc.extend(c), new mapboxgl.LngLatBounds(frame[0], frame[0])), { padding: 180, maxZoom: 16, duration: 800 });
      else if (frame?.length === 1) map.flyTo({ center: frame[0], zoom: 15.2, duration: 900 });
      else if (bounds.current && !bounds.current.isEmpty()) map.fitBounds(bounds.current, { padding: 140, maxZoom: 15, duration: 600 });
    });
  }, [routeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    whenLoaded((map) => { if (map.getLayer('3d-buildings')) map.setLayoutProperty('3d-buildings', 'visibility', is3d ? 'visible' : 'none'); });
  }, [is3d]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={el} className="loc-mapbox" />;
}
