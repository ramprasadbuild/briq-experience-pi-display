import { lazy, Suspense, useMemo, useState } from 'react';
import { haversineKm, kmText } from '../format.js';
import { decodeLine, filmChapter, filmSubtitle, placeRoad, sourceName } from '../locationFilm.js';
import { dayRoute } from '../locationDay.js';
import { mapView } from '../locationView.js';
import { tripText,
  changing, compareAreas, compareSides, distText, inRing, nearestOfEach, PERSONA_TABS, ringGroups, roadText, STAGES, STAGE_IDS,
} from '../neighbourhood.js';
import { placePhoto } from '../placePhoto.js';
import { mapcat, vcat } from '../tokens.js';
import { Empty } from '../ui/Chrome.jsx';
import './Location.css';

const MapboxMap = lazy(() => import('../ui/MapboxMap.jsx'));

/**
 * Chapter 06 · AV Location on the TV, in the Neighbourhood Intelligence look (light street map,
 * paper panels, a serif for names). It follows the tablet's `location` slice: poi, is_3d,
 * measuring, map_cam, category, full, day, film — and the open view: `mode` (nearby / compare /
 * changing), `radius`, `area` and `lens`. The numbers come from tv/src/neighbourhood.js, the same
 * logic the tablet runs. Offline (or if Mapbox fails) an offline schematic plots the site and places.
 */
export default function Location({ data, s, status }) {
  const [mapFailed, setMapFailed] = useState(false);
  const site = data.lat != null && data.lng != null ? { lat: Number(data.lat), lng: Number(data.lng), name: data.name } : null;
  const places = useMemo(() => (data.vicinity ?? [])
    .map((v, i) => ({ ...v, i }))
    .filter((v) => v.lat != null && v.lng != null)
    .map((v) => ({
      ...v,
      lat: Number(v.lat),
      lng: Number(v.lng),
      color: mapcat(v.category).color,
      icon: mapcat(v.category).icon,
      upcoming: v.status === 'upcoming',
      distance: v.distance || (site ? kmText(haversineKm(site, { lat: Number(v.lat), lng: Number(v.lng) })) : undefined),
    })), [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const cmp = data.map_config?.compare ?? null;
  const areas = useMemo(() => compareAreas(cmp, site), [data]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!site && places.length === 0) {
    return <Empty title="No location yet" icon="map-pin">No coordinates published for this project yet.</Empty>;
  }

  const chapter = filmChapter(s, data);
  const filmIds = chapter ? new Set(chapter.place_ids) : null;
  const poi = chapter || s.poi == null ? null : Number(s.poi);
  const category = !chapter && s.category ? s.category : null;
  const full = !chapter && !!s.full;
  const day = chapter ? null : s.day ?? null;
  const mode = chapter || day || full ? null : s.mode ?? null;
  const radius = Number(s.radius) || 5;
  const area = mode === 'compare' ? (areas.find((a) => a.id === s.area) ?? areas[0] ?? null) : null;
  const lens = s.lens ?? 'family';
  const view = mapView(places, filmIds, category, poi);
  const dayCoords = day ? dayRoute(day) : null;
  const focus = poi != null ? places[poi] ?? null : null;
  // The road to the picked place, as the tablet draws it (the CRM's measured road, else an estimate).
  const road = focus && !filmIds ? placeRoad(site, focus, haversineKm, kmText) : null;
  const live = !!status?.mapbox_token && navigator.onLine && !mapFailed;
  const overlays = !chapter && !full && !day;
  const areaPins = area ? areas.map((a) => ({ id: a.id, name: a.name, lat: a.lat, lng: a.lng, sub: roadText(a, site) })) : null;
  const cats = Object.entries(places.reduce((acc, p) => { if (!p.upcoming) acc[p.category] = (acc[p.category] ?? 0) + 1; return acc; }, {}));
  const city = (data.location ?? '').split(',').map((x) => x.trim()).filter(Boolean).pop() ?? '';

  return (
    <div className="loc">
      <div className="loc-map">
        {live ? (
          <Suspense fallback={<Schematic site={site} places={view.places} poi={view.poi} />}>
            <MapboxMap token={status.mapbox_token} site={site} places={places} poi={poi} is3d={!!s.is_3d} cam={chapter ? chapter.camera : day ? null : s.map_cam} onFail={() => setMapFailed(true)} category={category}
              routeKey={day ? String(day.step) : ''} frame={day ? (dayCoords.length ? dayCoords : day.to ? [[day.to.lng, day.to.lat]] : null) : null}
              link={road} filmIds={filmIds} filmRoutes={day ? [dayCoords] : chapter ? places.filter((p) => filmIds.has(p.id) && p.route?.line && !p.route.failed).map((p) => decodeLine(p.route.line)) : null}
              radius={mode === 'nearby' && site ? radius : null} areas={areaPins} areaId={area?.id ?? null} changing={mode === 'changing'} logo={data.org?.logo_url ?? null} />
          </Suspense>
        ) : (
          <Schematic site={site} places={view.places} poi={view.poi} />
        )}
      </div>

      {chapter ? (
        <div className="nb-card loc-film">
          <div className="nb-kick">{`Chapter ${s.film.chapter + 1} of ${data.location_film.chapters.length}`}</div>
          <div className="nb-title">{chapter.title}</div>
          {filmSubtitle(chapter, s.film?.lang) ? <div className="loc-film-sub">{filmSubtitle(chapter, s.film?.lang)}</div> : null}
          {chapter.cards?.length ? (
            <div className="loc-film-cards">
              {chapter.cards.slice(0, 4).map((c, i) => (
                <div key={`${c.text}-${i}`} className="loc-film-card">
                  <div>{c.text}</div>
                  <small>{[c.status, sourceName(c.source_url) && `Source: ${sourceName(c.source_url)}`].filter(Boolean).join(' · ')}</small>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      {day ? (
        <div className="nb-card loc-film">
          <div className="nb-kick">{day.time}</div>
          <div className="nb-title">{day.title}</div>
          <div className="loc-film-sub">{day.body}</div>
          {day.trip ? <div className="loc-film-card">{day.trip}</div> : null}
        </div>
      ) : null}

      {overlays && mode !== 'compare' ? (
        <div className="nb-card nb-brand">
          {data.org?.logo_url ? <img src={data.org.logo_url} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : null}
          <div className="nb-brand-name">{data.name}</div>
          <div className="nb-kick">{data.location ?? data.address ?? 'The address'}</div>
        </div>
      ) : null}

      {overlays && !mode && cats.length > 1 ? (
        <div className="nb-card nb-chips">
          {cats.map(([key, n]) => (
            <div key={key} className={`nb-chip ${category === key ? 'on' : ''}`} style={category === key ? { background: mapcat(key).color } : undefined}>
              <i style={{ background: category === key ? '#fff' : mapcat(key).color }} />
              <span>{vcat(key).label.toUpperCase()}</span><em>{n}</em>
            </div>
          ))}
        </div>
      ) : null}

      {overlays && s.measuring ? <div className="nb-card nb-readout">Measuring distances between places</div> : null}

      {overlays && focus ? (
        <div className="nb-card nb-place">
          {placePhoto(focus, live ? status.mapbox_token : null) ? <img key={focus.i} src={placePhoto(focus, live ? status.mapbox_token : null)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : null}
          <div className="nb-place-body">
            <div className="nb-kick" style={{ color: focus.upcoming ? STAGES[focus.stage]?.color ?? STAGES.planned.color : mapcat(focus.category).color }}>
              {focus.upcoming ? `${(STAGES[focus.stage] ?? STAGES.planned).label}${focus.eta ? ` · due ${focus.eta}` : ''}` : vcat(focus.category).label}
            </div>
            <div className="nb-place-name">{focus.name}</div>
            <div className="nb-place-facts">{focus.upcoming ? [focus.note, focus.by].filter(Boolean).join(' · ') : road ? `${road.text} from the project` : focus.distance ? `${focus.distance} from the project` : ''}</div>
          </div>
        </div>
      ) : null}

      {overlays && mode === 'nearby' && site ? <NearbySheet site={site} name={data.name} places={places} radius={radius} poi={poi} /> : null}
      {overlays && mode === 'changing' ? <ChangingSheet site={site} name={data.name} city={city} places={places} poi={poi} /> : null}
      {overlays && mode === 'compare' && site && area ? (
        <CompareCards site={site} name={data.name} sub={data.location ?? data.address ?? ''} cfg={cmp} area={area} lens={lens} places={places} />
      ) : null}
    </div>
  );
}

function Sheet({ kicker, title, sub, lead, children }) {
  return (
    <div className="nb-card nb-sheet">
      <div className="nb-kick">{kicker}</div>
      <div className="nb-title">{title}</div>
      {sub ? <div className="nb-sub">{sub}</div> : null}
      {lead ? <div className="nb-lead">{lead}</div> : null}
      {children}
    </div>
  );
}

function NearbySheet({ site, name, places, radius, poi }) {
  const count = inRing(site, places, radius).length;
  return (
    <Sheet kicker="Around the project" title="What’s nearby" sub={`From your door · ${name}`}>
      <div className="nb-radius">
        <div className="nb-seg">{[2, 5, 10].map((k) => <span key={k} className={k === radius ? 'on' : ''}>{k} km</span>)}</div>
        <div className="nb-count"><b>{count}</b> places within {radius} km</div>
      </div>
      <div className="nb-fine">Distance in a straight line, as the ring is drawn · time by road (walk under 1.5 km)</div>
      <div className="nb-scroll">
        <div className="nb-grid">
          {nearestOfEach(site, places, radius).slice(0, 6).map((n) => (
            <div key={n.category} className={`nb-near ${n.beyond ? 'beyond' : ''} ${poi === n.i ? 'on' : ''}`}>
              <div className="nb-kick">{`Nearest ${vcat(n.category).label}`}</div>
              <div className="nb-near-name">{places[n.i].name}</div>
              <div className="nb-near-meta">{distText(n.km)}{n.min != null ? <em> · {tripText(n)}</em> : null}</div>
              {n.beyond ? <div className="nb-fine">Beyond {radius} km</div> : null}
            </div>
          ))}
        </div>
        {ringGroups(site, places, radius).map((g) => (
          <div key={g.category}>
            <div className="nb-group"><span className="nb-kick">{vcat(g.category).label}</span><span>{g.items.length}</span></div>
            {g.items.slice(0, 6).map((n) => (
              <div key={n.i} className={`nb-row ${poi === n.i ? 'on' : ''}`}>
                <i style={{ background: mapcat(g.category).color }} />
                <div className="nb-row-name">{places[n.i].name}</div>
                <div className="nb-row-km">{distText(n.km)}{n.min != null ? <small>{tripText(n)}</small> : null}</div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Sheet>
  );
}

function ChangingSheet({ site, name, city, places, poi }) {
  const list = changing(site, places);
  return (
    <Sheet kicker="Around the city" title="What’s changing" sub={`Measured from ${name}`}
      lead={`Infrastructure under way or planned around ${city || 'the project'}, and how certain each one is.`}>
      <div className="nb-legend">
        {STAGE_IDS.map((id) => <span key={id}><i style={{ background: STAGES[id].color }} />{STAGES[id].label} — {STAGES[id].means}</span>)}
      </div>
      <div className="nb-scroll">
        {list.map((c) => {
          const p = places[c.i];
          const st = STAGES[c.stage];
          const detail = [p.note, p.eta ? `due ${p.eta}` : null, p.by].filter(Boolean).join(' · ');
          return (
            <div key={c.i} className={`nb-change ${poi === c.i ? 'on' : ''}`}>
              <i style={{ background: st.color }} />
              <div className="nb-change-body">
                <div className="nb-change-name">{p.name}</div>
                <div className="nb-change-sub"><b style={{ color: st.color }}>{st.label}</b>{detail ? ` · ${detail}` : ''}</div>
              </div>
              {c.km != null ? <div className="nb-row-km">{distText(c.km)}</div> : null}
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

function CompareBody({ sections }) {
  return (
    <div className="nb-scroll">
      {sections.map((sec) => (
        <div key={sec.key} className="nb-cmp-sec">
          <div className="nb-group"><span className="nb-kick">{sec.title}</span><span className="nb-kick">{sec.unit}</span></div>
          {sec.rows.map((r) => (
            <div key={r.key} className="nb-cmp-row">
              <div><div className="nb-cmp-label">{r.label}</div>{r.sub ? <div className="nb-fine">{r.sub}</div> : null}</div>
              <div className="nb-cmp-val"><b className={r.value == null ? 'none' : ''}>{r.text}</b>{r.wins ? <small>▲ better</small> : null}</div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function CompareCards({ site, name, sub, cfg, area, lens, places }) {
  const sides = compareSides(lens, site, area, cfg, places);
  const tabs = <div className="nb-tabs">{PERSONA_TABS.map((t) => <span key={t.id} className={t.id === lens ? 'on' : ''}>{t.label}</span>)}</div>;
  return (
    <>
      <div className="nb-card nb-cmp left">
        <div className="nb-kick" style={{ color: '#17191C' }}><i className="dot" style={{ background: '#17191C' }} />This project</div>
        <div className="nb-title">{name}</div>
        <div className="nb-sub">{sub}</div>
        {tabs}
        <CompareBody sections={sides.project} />
      </div>
      <div className="nb-card nb-cmp right">
        <div className="nb-kick" style={{ color: '#c0392b' }}><i className="dot" style={{ background: '#c0392b' }} />Compare with</div>
        <div className="nb-title">{area.name}</div>
        <div className="nb-sub">{[area.sub, `${roadText(area, site)} from the project`].filter(Boolean).join(' · ')}</div>
        {tabs}
        <CompareBody sections={sides.area} />
      </div>
    </>
  );
}

/** Offline map: equirectangular plot around the site with 1/2/5 km rings. */
function Schematic({ site, places, poi }) {
  const W = 1920;
  const H = 1080;
  const area = { x0: 80, x1: 1280, y0: 200, y1: 1020 };
  const pts = [site, ...places].filter(Boolean);
  const lat0 = site?.lat ?? pts.reduce((a, p) => a + p.lat, 0) / pts.length;
  const kx = Math.cos((lat0 * Math.PI) / 180);
  const xs = pts.map((p) => p.lng * kx);
  const ys = pts.map((p) => -p.lat);
  const cx0 = site ? site.lng * kx : (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy0 = site ? -site.lat : (Math.min(...ys) + Math.max(...ys)) / 2;
  const halfX = Math.max(0.002, ...xs.map((x) => Math.abs(x - cx0)));
  const halfY = Math.max(0.002, ...ys.map((y) => Math.abs(y - cy0)));
  const scale = Math.min((area.x1 - area.x0) / 2 / halfX, (area.y1 - area.y0) / 2 / halfY) * 0.86;
  const ox = (area.x0 + area.x1) / 2;
  const oy = (area.y0 + area.y1) / 2;
  const px = (p) => [ox + (p.lng * kx - cx0) * scale, oy + (-p.lat - cy0) * scale];
  const kmPx = scale / 111;
  const focus = poi != null ? places[poi] : null;

  return (
    <svg className="loc-schematic" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
      <rect width={W} height={H} fill="#E6E4DE" />
      {site ? [1, 2, 5].map((km) => (
        <g key={km}>
          <circle cx={ox} cy={oy} r={km * kmPx} fill="none" stroke="#94690B" strokeOpacity="0.55" strokeDasharray="6 10" strokeWidth="1.5" />
          <text x={ox + km * kmPx * 0.707 + 8} y={oy - km * kmPx * 0.707} fill="#737883" fontSize="20" fontFamily="'Plus Jakarta Sans', sans-serif">{km} km</text>
        </g>
      )) : null}
      {site && focus ? (() => { const [a, b] = px(site); const [c, d] = px(focus); return <line x1={a} y1={b} x2={c} y2={d} stroke="#17191C" strokeWidth="3" strokeDasharray="14 10" strokeLinecap="round" />; })() : null}
      {places.map((p, i) => {
        const [x, y] = px(p);
        const on = poi === i;
        return (
          <g key={i} transform={`translate(${x} ${y})`} opacity={poi != null && !on ? 0.55 : 1}>
            <circle r={on ? 24 : 17} fill={p.upcoming ? '#fff' : p.color} stroke={p.upcoming ? p.color : '#fff'} strokeWidth="3" strokeDasharray={p.upcoming ? '5 4' : undefined} />
            {on ? <g><rect x="32" y="-22" width={p.name.length * 13 + 28} height="44" rx="10" fill="#F5F4F0" /><text x="46" dy="8" fontSize="24" fill="#17191C" fontFamily="'Plus Jakarta Sans', sans-serif">{p.name}</text></g> : null}
          </g>
        );
      })}
      {site ? (() => {
        const [x, y] = px(site);
        return (
          <g transform={`translate(${x} ${y})`}>
            <circle r="30" fill="#17191C" opacity="0.18" />
            <circle r="16" fill="#17191C" stroke="#fff" strokeWidth="4" />
            <text y="-40" textAnchor="middle" fontSize="28" fill="#17191C" fontFamily="'Plus Jakarta Sans', sans-serif" fontWeight="600">{site.name}</text>
          </g>
        );
      })() : null}
    </svg>
  );
}

