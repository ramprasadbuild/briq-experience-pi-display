// The Inventory aerial as a 360° turn (render pack `aerial.orbit`): N photos of the project, one
// every (360 / N)°, shown "cover" over the whole stage, with each tower's outline — traced in the
// Experience Center on a few angles and filled in between (../orbit.js) — drawn and tappable on
// every frame. A drag turns the project (light frames while moving, the sharp frame once it
// rests); `focus` zooms into one tower, and keeps it framed as the turn moves.
//
// Plain DOM (two <img> buffers, an SVG, a few divs), no canvas: canvas-only updates can freeze in
// the tablet's hardware-layer WebView. Used directly by the TV app and, bundled as orbit.js
// (scripts/build-orbit-bundle.mjs), by the tablet in a WebView.
import { bounds, frameAfterDrag, hitTower, labelAt, shapeAt, zoomTo } from '../orbit.js';

const CSS = `
.ob-stage { position: absolute; inset: 0; overflow: hidden; background: #1a1c1f; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.ob-world { position: absolute; will-change: transform; }
.ob-world.ease { transition: transform 750ms cubic-bezier(.22,.8,.24,1); }
.ob-world img { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; -webkit-user-drag: none; }
.ob-sharp { opacity: 0; transition: opacity 220ms ease; }
.ob-sharp.on { opacity: 1; }
.ob-world svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.ob-world polygon { transition: fill-opacity 200ms ease, stroke-opacity 200ms ease; }
.ob-pin { position: absolute; transform-origin: 50% 100%; pointer-events: none; display: flex; flex-direction: column; align-items: center; }
.ob-pin .card { padding: 6px 11px 7px; border-radius: 8px; background: rgba(14,13,12,.82); color: #f4efe6; white-space: nowrap; text-align: center;
  font: 600 13px/1.2 Manrope, Jost, system-ui, sans-serif; box-shadow: 0 6px 18px rgba(0,0,0,.35); }
.ob-pin .card small { display: block; margin-top: 2px; font-weight: 500; font-size: 11px; color: #d8b56a; }
.ob-pin .stem { width: 2px; height: 16px; background: rgba(244,239,230,.85); }
.ob-pin.on .card { background: #c9a45c; color: #17130c; }
.ob-pin.on .card small { color: #3a2d12; }
`;
let styled = false;

const mod = (a, n) => ((a % n) + n) % n;

/**
 * @param {HTMLElement} root
 * @param {{ interactive?: boolean, onEvent?: (e: object) => void, pxPerFrame?: number }} opts
 *   onEvent gets {t:'frame', frame, end?}, {t:'tower', id}, {t:'miss'}.
 */
export function createOrbit(root, { interactive = false, onEvent = () => {}, pxPerFrame = 9 } = {}) {
  if (!styled) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); styled = true; }
  const stage = document.createElement('div'); stage.className = 'ob-stage';
  const world = document.createElement('div'); world.className = 'ob-world';
  const bufs = [document.createElement('img'), document.createElement('img')];
  const sharp = document.createElement('img'); sharp.className = 'ob-sharp';
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('preserveAspectRatio', 'none');
  const pins = document.createElement('div');
  bufs.forEach((b) => { b.alt = ''; b.decoding = 'sync'; world.appendChild(b); });
  bufs[1].style.visibility = 'hidden';
  world.append(sharp, svg, pins);
  stage.appendChild(world);
  root.appendChild(stage);

  let data = null; // { frames, sharp, size: [W, H], towers: [{ id, name, sub, keys, color }] }
  const st = { frame: 0, focus: null, selected: null, area: null, labels: true };
  let view = { vw: 0, vh: 0, base: 1, ww: 0, wh: 0, left: 0, top: 0 };
  let zoom = { scale: 1, tx: 0, ty: 0 };
  let front = 0; let wantLight = ''; let sharpTimer = 0; let dragging = false; let lastFocus = null;
  const keep = []; // preloaded frames, held so the browser keeps them decoded

  function layout() {
    if (!data) return;
    const vw = stage.clientWidth; const vh = stage.clientHeight;
    const [W, H] = data.size;
    const base = Math.max(vw / W, vh / H);
    const ww = W * base; const wh = H * base;
    view = { vw, vh, base, ww, wh, left: (vw - ww) / 2, top: (vh - wh) / 2 };
    Object.assign(world.style, { width: `${ww}px`, height: `${wh}px`, left: `${view.left}px`, top: `${view.top}px`, transformOrigin: `${vw / 2 - view.left}px ${vh / 2 - view.top}px` });
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    render(false);
  }

  function showLight(url) {
    wantLight = url;
    const back = bufs[1 - front];
    const swap = () => {
      if (wantLight !== url) return;
      back.style.visibility = 'visible'; bufs[front].style.visibility = 'hidden'; front = 1 - front;
    };
    if (bufs[front].getAttribute('src') === url) return;
    if (back.getAttribute('src') !== url) { back.onload = swap; back.setAttribute('src', url); }
    if (back.complete && back.naturalWidth) swap();
  }

  function showSharp(f) {
    clearTimeout(sharpTimer);
    sharp.classList.remove('on');
    const url = data?.sharp?.[f];
    if (!url || dragging) return;
    sharpTimer = setTimeout(() => {
      sharp.onload = () => { if (st.frame === f && !dragging) sharp.classList.add('on'); };
      if (sharp.getAttribute('src') !== url) sharp.setAttribute('src', url);
      else if (sharp.complete && sharp.naturalWidth) sharp.classList.add('on');
    }, 160);
  }

  const shapes = () => data.towers.map((t) => shapeAt(t.keys, st.frame, data.frames.length));

  function render(ease) {
    if (!data || !view.vw) return;
    const n = data.frames.length;
    const f = mod(st.frame, n);
    showLight(data.frames[f]);
    showSharp(f);
    const sh = shapes();
    // Outlines: soft fill on every tower; when one is focused only that one, outlined.
    svg.textContent = '';
    data.towers.forEach((t, i) => {
      const p = sh[i];
      if (!p) return;
      const focused = st.focus != null && t.id === st.focus;
      if (st.focus != null && !focused) return;
      const on = focused || (st.selected != null && t.id === st.selected);
      const poly = document.createElementNS(svgNS, 'polygon');
      poly.setAttribute('points', p.map((q) => q.join(',')).join(' '));
      poly.setAttribute('fill', t.color || '#35d07f');
      poly.setAttribute('fill-opacity', focused ? '0.10' : on ? '0.34' : '0.16');
      poly.setAttribute('stroke', on ? '#e8c77e' : (t.color || '#35d07f'));
      poly.setAttribute('stroke-opacity', '0.95');
      poly.setAttribute('vector-effect', 'non-scaling-stroke');
      poly.setAttribute('stroke-width', on ? '3' : '1.6');
      poly.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(poly);
    });
    // The zoom: the focused tower's box filling the free area.
    const fi = st.focus == null ? -1 : data.towers.findIndex((t) => t.id === st.focus);
    const fp = fi >= 0 ? sh[fi] : null;
    zoom = fp ? zoomTo(bounds(fp), data.size, view.vw, view.vh, st.area || undefined, 0.78, 3.2) : { scale: 1, tx: 0, ty: 0 };
    world.classList.toggle('ease', !!ease);
    world.style.transform = `translate(${zoom.tx}px, ${zoom.ty}px) scale(${zoom.scale})`;
    // Name pins above each tower (counter-scaled so they keep their size when zoomed).
    pins.textContent = '';
    if (st.labels) {
      const k = view.base;
      data.towers.forEach((t, i) => {
        const p = sh[i];
        if (!p || (st.focus != null && t.id !== st.focus)) return;
        const [x, y] = labelAt(p);
        const el = document.createElement('div');
        el.className = `ob-pin${(st.focus === t.id || st.selected === t.id) ? ' on' : ''}`;
        el.innerHTML = '<div class="card"></div><div class="stem"></div>';
        el.firstChild.textContent = t.name || '';
        if (t.sub) { const s = document.createElement('small'); s.textContent = t.sub; el.firstChild.appendChild(s); }
        el.style.left = `${x * k}px`; el.style.top = `${y * k}px`;
        el.style.transform = `translate(-50%, -100%) scale(${1 / zoom.scale})`;
        pins.appendChild(el);
      });
    }
  }

  function preload() {
    if (!data) return;
    keep.length = 0;
    const n = data.frames.length;
    // Outward from the current frame, a few at a time, so turning either way is ready first.
    const order = [];
    for (let d = 0; d <= n / 2; d++) { order.push(mod(st.frame + d, n)); if (d) order.push(mod(st.frame - d, n)); }
    const queue = [...new Set(order)];
    let active = 0;
    const next = () => {
      while (active < 4 && queue.length) {
        const f = queue.shift();
        const im = new Image(); im.decoding = 'async';
        active++;
        im.onload = im.onerror = () => { active--; next(); };
        im.src = data.frames[f];
        keep[f] = im;
      }
    };
    next();
  }

  // ---- interaction (tablet) -----------------------------------------------------------------
  function toImage(clientX, clientY) {
    const r = stage.getBoundingClientRect();
    const vx = clientX - r.left - view.vw / 2; const vy = clientY - r.top - view.vh / 2;
    const px = (vx - zoom.tx) / zoom.scale + view.vw / 2 - view.left;
    const py = (vy - zoom.ty) / zoom.scale + view.vh / 2 - view.top;
    return [px / view.base, py / view.base];
  }

  if (interactive) {
    let down = null; let lastEmit = 0; let inertia = 0;
    const emitFrame = (end) => {
      const now = Date.now();
      if (!end && now - lastEmit < 80) return;
      lastEmit = now;
      onEvent({ t: 'frame', frame: st.frame, end: !!end });
    };
    stage.addEventListener('pointerdown', (e) => {
      if (!data) return;
      cancelAnimationFrame(inertia);
      down = { x: e.clientX, y: e.clientY, frame: st.frame, moves: [[e.clientX, performance.now()]] };
      stage.setPointerCapture?.(e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (!dragging && Math.abs(dx) > 7) dragging = true;
      if (!dragging) return;
      down.moves.push([e.clientX, performance.now()]);
      if (down.moves.length > 6) down.moves.shift();
      const f = frameAfterDrag(down.frame, dx, data.frames.length, pxPerFrame);
      if (f !== st.frame) { st.frame = f; render(false); emitFrame(false); }
    });
    const up = (e) => {
      if (!down) return;
      const d = down; down = null;
      if (!dragging) {
        const [x, y] = toImage(e.clientX, e.clientY);
        const i = hitTower(shapes(), x, y);
        onEvent(i >= 0 ? { t: 'tower', id: data.towers[i].id } : { t: 'miss' });
        return;
      }
      // A flick keeps turning and slows down.
      const [a, b] = [d.moves[0], d.moves[d.moves.length - 1]];
      let v = b[1] > a[1] ? (b[0] - a[0]) / (b[1] - a[1]) : 0; // px per ms
      let acc = 0; let prev = performance.now();
      const step = (now) => {
        const dt = now - prev; prev = now;
        acc += v * dt; v *= Math.pow(0.994, dt);
        const whole = Math.trunc(acc / pxPerFrame);
        if (whole) { acc -= whole * pxPerFrame; st.frame = mod(st.frame - whole, data.frames.length); render(false); emitFrame(false); }
        if (Math.abs(v) > 0.02) inertia = requestAnimationFrame(step);
        else { dragging = false; render(false); emitFrame(true); }
      };
      if (Math.abs(v) > 0.15) inertia = requestAnimationFrame(step);
      else { dragging = false; render(false); emitFrame(true); }
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
  }

  const ro = new ResizeObserver(() => layout());
  ro.observe(stage);

  return {
    /** frames: light URLs (one per angle); sharp: full-size URLs (same order) or null; size: the frames' pixel size, the outlines' coordinate space. */
    setData(next) {
      data = next && next.frames?.length ? { ...next, towers: next.towers || [] } : null;
      if (data) { st.frame = mod(st.frame, data.frames.length); layout(); preload(); }
    },
    /** frame, focus (tower id | null), selected (tower id | null), area ({x,y,w,h} fractions of the stage left free beside panels), labels. */
    setState(next) {
      if (!next) return;
      const focusChanged = 'focus' in next && next.focus !== lastFocus;
      Object.assign(st, next);
      if (focusChanged) lastFocus = st.focus;
      if (dragging && 'frame' in next) return; // the presenter's own drag leads
      render(focusChanged || ('area' in next && st.focus != null));
    },
    /** Updates just the towers' names / colours / outlines (e.g. live availability). */
    setTowers(towers) { if (data) { data.towers = towers || []; render(false); } },
    frame: () => st.frame,
    destroy() { ro.disconnect(); clearTimeout(sharpTimer); stage.remove(); },
  };
}
