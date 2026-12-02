// GENERATED from briq-experience-controller/src/core/neighbourhood.ts (types stripped) — edit there, then regenerate:
//   ../BriQUI/experience-client/node_modules/.bin/esbuild ../briq-experience-controller/src/core/neighbourhood.ts --format=esm  (from briq-experience-pi-display)
function distKm(a, b) {
  const toRad = (d) => d * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}
const distText = (km) => km < 1 ? `${Math.round(km * 1e3)} m` : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
const RADII = [2, 5, 10];
const driveMin = (p) => p.route && !p.route.failed && typeof p.route.min === "number" ? p.route.min : null;
const isWalk = (p) => p.route?.mode === "foot";
const tripText = (n) => n.min == null ? "" : `${n.min} min ${n.walk ? "walk" : "drive"}`;
function inRing(site, places, km) {
  return places.map((p, i) => ({ i, km: distKm(site, p), min: driveMin(p), walk: isWalk(p) })).filter((n) => !places[n.i].upcoming && n.km <= km).sort((a, b) => a.km - b.km);
}
const NEAREST_ORDER = ["healthcare", "education", "transit", "shopping", "work", "landmark", "leisure", "dining", "fitness", "infrastructure"];
function nearestOfEach(site, places, km) {
  const best = {};
  places.forEach((p, i) => {
    if (p.upcoming) return;
    const d = distKm(site, p);
    if (!best[p.category] || d < best[p.category].km) best[p.category] = { i, km: d, min: driveMin(p), walk: isWalk(p) };
  });
  const rank = (c) => {
    const r = NEAREST_ORDER.indexOf(c);
    return r < 0 ? 99 : r;
  };
  return Object.entries(best).sort(([a], [b]) => rank(a) - rank(b)).map(([category, n]) => ({ ...n, category, beyond: n.km > km }));
}
function ringGroups(site, places, km) {
  const groups = {};
  for (const n of inRing(site, places, km)) (groups[places[n.i].category] ||= []).push(n);
  const rank = (c) => {
    const r = NEAREST_ORDER.indexOf(c);
    return r < 0 ? 99 : r;
  };
  return Object.keys(groups).sort((a, b) => rank(a) - rank(b)).map((category) => ({ category, items: groups[category] }));
}
const STAGES = {
  underway: { label: "Underway", means: "being built", color: "#2f7d4f" },
  awarded: { label: "Awarded", means: "contract given", color: "#1f8a8a" },
  planned: { label: "Planned", means: "approved plan", color: "#b8862b" },
  proposed: { label: "Proposed", means: "announced only", color: "#7b8094" }
};
const STAGE_IDS = Object.keys(STAGES);
const stageOf = (p) => STAGE_IDS.includes(p.stage) ? p.stage : "planned";
function changing(site, places) {
  return places.map((p, i) => ({ i, p })).filter(({ p }) => p.upcoming).map(({ p, i }) => ({ i, km: site ? distKm(site, p) : null, stage: stageOf(p) })).sort((a, b) => STAGE_IDS.indexOf(a.stage) - STAGE_IDS.indexOf(b.stage) || (a.km ?? 0) - (b.km ?? 0));
}
const PERSONA_TABS = [
  { id: "family", label: "Family" },
  { id: "investor", label: "Investor" },
  { id: "nri", label: "NRI" }
];
const RING_KM = 5;
const HUBS = [
  { key: "airport", label: "Airport" },
  { key: "railway", label: "Railway station" },
  { key: "it_hub", label: "IT hub" }
];
function sideRows(point, facts, cfg, places) {
  const c = facts?.counts ?? {};
  const n = (v) => typeof v === "number" && Number.isFinite(v) ? v : null;
  const count = (key, label, v, sub) => ({ key, label, sub, value: v, text: v == null ? "\u2014" : String(v), better: "more" });
  const nh = facts?.nearest_hospital;
  const rows = {
    schools: count("schools", "Schools & colleges", n(c.schools)),
    hospitals: count("hospitals", "Hospitals", n(c.hospitals), nh ? `Nearest: ${nh.name}, ${distText(nh.m / 1e3)}` : void 0),
    shopping: count("shopping", "Shopping & dining", n(c.shopping))
  };
  for (const h of HUBS) {
    const hub = cfg?.hubs?.[h.key];
    const km = hub ? distKm(point, hub) : null;
    rows[h.key] = { key: h.key, label: h.label, sub: hub?.name, value: km, text: km == null ? "\u2014" : distText(km), better: "less" };
  }
  const coming = places.filter((p) => p.upcoming && distKm(point, p) <= RING_KM);
  rows.upcoming = { key: "upcoming", label: "Infrastructure projects", sub: coming.length ? coming.slice(0, 2).map((p) => p.name).join(", ") : void 0, value: coming.length, text: String(coming.length), better: "more" };
  const price = n(facts?.price_sqft);
  rows.price = { key: "price", label: "Average price", sub: "per sq.ft", value: price, text: price == null ? "Data needed" : `\u20B9${Math.round(price).toLocaleString("en-IN")}`, better: "less" };
  return rows;
}
const LAYOUT = {
  family: [
    { key: "needs", title: "Everyday needs", unit: `Within ${RING_KM} km`, rows: ["schools", "hospitals", "shopping"] },
    { key: "conn", title: "Connectivity", unit: "Straight-line", rows: ["airport", "railway", "it_hub"] },
    { key: "up", title: "Upcoming", unit: `Within ${RING_KM} km`, rows: ["upcoming"] },
    { key: "price", title: "Price", unit: "", rows: ["price"] }
  ],
  investor: [
    { key: "up", title: "Upcoming", unit: `Within ${RING_KM} km`, rows: ["upcoming"] },
    { key: "conn", title: "Connectivity", unit: "Straight-line", rows: ["it_hub", "airport", "railway"] },
    { key: "price", title: "Price", unit: "", rows: ["price"] },
    { key: "needs", title: "Everyday needs", unit: `Within ${RING_KM} km`, rows: ["schools", "hospitals", "shopping"] }
  ],
  nri: [
    { key: "conn", title: "Connectivity", unit: "Straight-line", rows: ["airport", "railway", "it_hub"] },
    { key: "needs", title: "Everyday needs", unit: `Within ${RING_KM} km`, rows: ["hospitals", "schools", "shopping"] },
    { key: "price", title: "Price", unit: "", rows: ["price"] },
    { key: "up", title: "Upcoming", unit: `Within ${RING_KM} km`, rows: ["upcoming"] }
  ]
};
function compareSides(persona, site, area, cfg, places) {
  const a = sideRows(site, cfg?.project, cfg, places);
  const b = sideRows(area, area, cfg, places);
  const wins = (x, y) => x.value != null && y.value != null && x.value !== y.value && (x.better === "more" ? x.value > y.value : x.value < y.value);
  const build = (mine, theirs) => LAYOUT[persona].map((sec) => ({
    key: sec.key,
    title: sec.title,
    unit: sec.unit,
    rows: sec.rows.filter((k) => k === "price" || mine[k].value != null || theirs[k].value != null).map((k) => ({ ...mine[k], wins: wins(mine[k], theirs[k]) }))
  })).filter((sec) => sec.rows.length);
  return { project: build(a, b), area: build(b, a) };
}
function compareAreas(cfg, site) {
  const list = (cfg?.areas ?? []).filter((x) => x && x.name && Number.isFinite(x.lat) && Number.isFinite(x.lng));
  const key = (x) => x.road?.km ?? (site ? distKm(site, x) * 1.3 : 0);
  return [...list].sort((p, q) => key(p) - key(q));
}
function roadText(area, site) {
  if (area.road && Number.isFinite(area.road.km)) return `${distText(area.road.km)} by road`;
  return site ? `~${distText(distKm(site, area))} away` : "";
}
export {
  NEAREST_ORDER,
  PERSONA_TABS,
  RADII,
  STAGES,
  STAGE_IDS,
  changing,
  compareAreas,
  compareSides,
  distKm,
  distText,
  driveMin,
  inRing,
  isWalk,
  nearestOfEach,
  ringGroups,
  roadText,
  sideRows,
  stageOf,
  tripText
};
