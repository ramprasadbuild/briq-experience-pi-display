// Inventory aerial · the 2D still in place of the 360° turn (the tablet's src/renders/aerial2d.ts, same
// shapes): one render of the project with the five tall towers traced, left to right, mapped to the
// project's towers in id order. Shown while the tablet has `aerial_2d` on. QA Test project only.
import { isTowerViewsProject } from './towerViews.js';

const SIZE = [1671, 941];
const IMAGE = `${import.meta.env.BASE_URL}demo/aerial-2d.jpg`;

const SHAPES = [
  { points: [[388, 252], [402, 238], [500, 212], [585, 217], [618, 232], [618, 495], [505, 555], [390, 560]], label: [500, 205] },
  { points: [[618, 232], [595, 208], [605, 188], [675, 172], [740, 185], [753, 202], [753, 445], [725, 480], [619, 492]], label: [675, 165] },
  { points: [[748, 168], [755, 155], [795, 150], [870, 150], [885, 162], [893, 175], [893, 410], [865, 430], [765, 445], [755, 440]], label: [820, 143] },
  { points: [[902, 155], [905, 142], [945, 137], [1040, 140], [1052, 152], [1058, 158], [1058, 380], [1040, 398], [945, 400], [902, 390]], label: [980, 130] },
  { points: [[1088, 162], [1090, 150], [1165, 145], [1215, 160], [1258, 162], [1265, 185], [1265, 410], [1250, 425], [1145, 420], [1090, 400]], label: [1175, 138] },
];

/** {image, size, towers: [{tower, points, label}]} for this project, or null when it has none. */
export function aerial2dFor(data, towers) {
  if (!isTowerViewsProject(data)) return null;
  const order = towers.filter((t) => t.id != null).sort((a, b) => Number(a.id) - Number(b.id));
  if (!order.length) return null;
  return { image: IMAGE, size: SIZE, towers: SHAPES.slice(0, order.length).map((s, i) => ({ tower: order[i], ...s })) };
}

export const centerOf = (pts) => [pts.reduce((n, p) => n + p[0], 0) / pts.length, pts.reduce((n, p) => n + p[1], 0) / pts.length];
