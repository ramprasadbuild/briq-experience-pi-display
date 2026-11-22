// The presenter's pencil on the TV: live strokes from the tablet, in memory only. Points are flat
// [x1, y1, x2, y2, …] in 0..10000 of the screen (see the controller's src/core/ink.ts).
const MAX_INK_POINTS = 12_000;

const pointCount = (strokes) => strokes.reduce((n, s) => n + s.p.length / 2, 0);

function capped(strokes) {
  let out = strokes;
  while (out.length > 1 && pointCount(out) > MAX_INK_POINTS) out = out.slice(1);
  if (out.length === 1 && out[0].p.length / 2 > MAX_INK_POINTS) out = [{ ...out[0], p: out[0].p.slice(0, MAX_INK_POINTS * 2) }];
  return out;
}

const validPoints = (p) => Array.isArray(p) && p.length % 2 === 0 && p.every(Number.isFinite);
const validColor = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const validStroke = (s) => !!s && validPoints(s.p) && s.p.length > 0 && validColor(s.c) && Number.isFinite(s.w);

export function inkReducer(strokes, op) {
  switch (op?.ink) {
    case 'start':
      return validStroke(op) ? capped([...strokes, { id: op.id, c: op.c, w: op.w, p: op.p }]) : strokes;
    case 'add':
      return validPoints(op.p) ? capped(strokes.map((s) => (s.id === op.id ? { ...s, p: [...s.p, ...op.p] } : s))) : strokes;
    case 'undo':
      return strokes.slice(0, -1);
    case 'clear':
      return strokes.length ? [] : strokes;
    case 'sync':
      return Array.isArray(op.strokes) ? capped(op.strokes.filter(validStroke)) : strokes;
    default:
      return strokes;
  }
}

/** An SVG `points` string. A lone tap gets a tiny second point so it shows as a dot. */
export function inkPoints(p) {
  const parts = [];
  for (let i = 0; i + 1 < p.length; i += 2) parts.push(`${p[i]},${p[i + 1]}`);
  if (parts.length === 1) parts.push(`${p[0] + 0.01},${p[1]}`);
  return parts.join(' ');
}
