// GENERATED from briq-experience-controller/src/core/orbit.ts (types stripped) — edit there, then regenerate:
//   ../BriQUI/experience-client/node_modules/.bin/esbuild ../briq-experience-controller/src/core/orbit.ts --format=esm  (from briq-experience-pi-display)
const RESAMPLE = 32;
const mod = (a, n) => (a % n + n) % n;
function signedArea(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i];
    const [x2, y2] = p[(i + 1) % p.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}
const polyArea = (p) => Math.abs(signedArea(p));
function resample(p, n = RESAMPLE) {
  if (p.length < 2) return p.slice();
  const segs = [];
  let total = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push(d);
    total += d;
  }
  if (!total) return Array.from({ length: n }, () => [p[0][0], p[0][1]]);
  const out = [];
  let seg = 0;
  let into = 0;
  for (let k = 0; k < n; k++) {
    let want = k / n * total - into;
    while (seg < segs.length - 1 && want > segs[seg]) {
      want -= segs[seg];
      into += segs[seg];
      seg++;
    }
    const a = p[seg];
    const b = p[(seg + 1) % p.length];
    const t = segs[seg] ? Math.min(1, want / segs[seg]) : 0;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}
function align(a, b) {
  let bb = b;
  if (Math.sign(signedArea(a)) !== Math.sign(signedArea(b))) bb = b.slice().reverse();
  let best = 0;
  let bestCost = Infinity;
  for (let s = 0; s < bb.length; s++) {
    let c = 0;
    for (let i = 0; i < a.length; i++) {
      const q = bb[(i + s) % bb.length];
      c += (a[i][0] - q[0]) ** 2 + (a[i][1] - q[1]) ** 2;
    }
    if (c < bestCost) {
      bestCost = c;
      best = s;
    }
  }
  return a.map((_, i) => bb[(i + best) % bb.length]);
}
function blend(a, b, t) {
  let A = a;
  let B = b;
  if (A.length !== B.length) {
    A = resample(a);
    B = align(A, resample(b));
  }
  return A.map((p, i) => [p[0] + (B[i][0] - p[0]) * t, p[1] + (B[i][1] - p[1]) * t]);
}
function shapeAt(keys, f, n) {
  if (!keys || !keys.length || n <= 0) return null;
  const frame = mod(Math.round(f), n);
  const ks = keys.filter((k) => k && Number.isFinite(k.f)).map((k) => ({ f: mod(Math.round(k.f), n), points: k.points && k.points.length >= 3 ? k.points : null })).sort((x, y) => x.f - y.f);
  if (!ks.length) return null;
  const exact = ks.find((k) => k.f === frame);
  if (exact) return exact.points;
  if (ks.length === 1) return ks[0].points;
  let next = ks.findIndex((k) => k.f > frame);
  if (next < 0) next = 0;
  const prev = mod(next - 1, ks.length);
  const a = ks[prev];
  const b = ks[next];
  const span = mod(b.f - a.f, n) || n;
  const t = mod(frame - a.f, n) / span;
  if (!a.points || !b.points) return (t < 0.5 ? a : b).points;
  return blend(a.points, b.points, t);
}
function pointInPolygon(x, y, p) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i];
    const [xj, yj] = p[j];
    if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi || 1e-9) + xi) inside = !inside;
  }
  return inside;
}
function hitTower(shapes, x, y) {
  let best = -1;
  let bestArea = Infinity;
  shapes.forEach((s, i) => {
    if (!s || s.length < 3 || !pointInPolygon(x, y, s)) return;
    const a = polyArea(s);
    if (a < bestArea) {
      bestArea = a;
      best = i;
    }
  });
  return best;
}
function bounds(p) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of p) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function labelAt(p) {
  const b = bounds(p);
  return [b.x + b.w / 2, b.y];
}
function zoomTo(box, img, vw, vh, area = { x: 0, y: 0, w: 1, h: 1 }, fill = 0.8, max = 3.2) {
  const base = Math.max(vw / img[0], vh / img[1]);
  const bx = (box.x - img[0] / 2) * base;
  const by = (box.y - img[1] / 2) * base;
  const bw = box.w * base;
  const bh = box.h * base;
  const aw = area.w * vw;
  const ah = area.h * vh;
  const scale = Math.max(1, Math.min(max, Math.min(ah * fill / (bh || 1), aw * 0.9 / (bw || 1))));
  const cx = (bx + bw / 2) * scale;
  const cy = (by + bh / 2) * scale;
  const ax = (area.x + area.w / 2) * vw - vw / 2;
  const ay = (area.y + area.h / 2) * vh - vh / 2;
  return { scale, tx: ax - cx, ty: ay - cy };
}
function frameAfterDrag(start, dx, n, pxPerFrame) {
  return mod(Math.round(start - dx / pxPerFrame), n);
}
const cameraOk = (c, n) => !!c && Number.isFinite(c.f) && Array.isArray(c.poses) && c.poses.length === n && c.poses.every((p) => Array.isArray(p) && p.length === 12);
const blockOk = (b) => Array.isArray(b) && b.length === 8 && b.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite));
function toCam(p, X) {
  return [p[0] * X[0] + p[1] * X[1] + p[2] * X[2] + p[9], p[3] * X[0] + p[4] * X[1] + p[5] * X[2] + p[10], p[6] * X[0] + p[7] * X[1] + p[8] * X[2] + p[11]];
}
function toImage(c, x) {
  const u = x[0] / x[2];
  const v = x[1] / x[2];
  const d = 1 + (c.k1 || 0) * (u * u + v * v);
  return [c.f * u * d + c.cx, c.f * v * d + c.cy];
}
function camCentre(p) {
  return [-(p[0] * p[9] + p[3] * p[10] + p[6] * p[11]), -(p[1] * p[9] + p[4] * p[10] + p[7] * p[11]), -(p[2] * p[9] + p[5] * p[10] + p[8] * p[11])];
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mean = (ps) => ps.reduce((s, p) => [s[0] + p[0] / ps.length, s[1] + p[1] / ps.length, s[2] + p[2] / ps.length], [0, 0, 0]);
function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [];
  const hi = [];
  for (const q of p) {
    while (lo.length >= 2 && turn(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (hi.length >= 2 && turn(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop();
    hi.push(q);
  }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
function blockAt(c, block, f) {
  const p = c.poses[mod(Math.round(f), c.poses.length)];
  const cam = block.map((X) => toCam(p, X));
  if (cam.some((x) => x[2] <= 0)) return null;
  const img = cam.map((x) => toImage(c, x));
  const C = camCentre(p);
  const mid = mean(block);
  const faces = [];
  const quads = [[[4, 5, 6, 7], "roof"], [[0, 1, 5, 4], "side"], [[1, 2, 6, 5], "side"], [[2, 3, 7, 6], "side"], [[3, 0, 4, 7], "side"]];
  for (const [q, kind] of quads) {
    const P = q.map((i) => block[i]);
    const ctr = mean(P);
    let n = cross(sub(P[1], P[0]), sub(P[3], P[0]));
    if (dot(n, sub(ctr, mid)) < 0) n = [-n[0], -n[1], -n[2]];
    const toCamera = sub(C, ctr);
    const s = dot(n, toCamera) / (Math.hypot(...n) * Math.hypot(...toCamera) || 1);
    if (s > 0.02) faces.push({ kind, points: q.map((i) => img[i]), facing: s });
  }
  return { faces, hull: hull(img), depth: Math.hypot(...sub(mean(block), C)) };
}
function hitBlock(views, x, y) {
  let best = -1;
  let near = Infinity;
  views.forEach((v, i) => {
    if (!v || !pointInPolygon(x, y, v.hull)) return;
    if (v.depth < near) {
      near = v.depth;
      best = i;
    }
  });
  return best;
}
export {
  blend,
  blockAt,
  blockOk,
  bounds,
  cameraOk,
  frameAfterDrag,
  hitBlock,
  hitTower,
  hull,
  labelAt,
  pointInPolygon,
  polyArea,
  resample,
  shapeAt,
  zoomTo
};
