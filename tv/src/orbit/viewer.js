// The Inventory aerial as a 360° turn (render pack `aerial.orbit`): N photos of the project, one
// every (360 / N)°, shown "cover" over the whole stage, with each tower's outline — traced in the
// Experience Center on a few angles and filled in between (../orbit.js) — drawn and tappable on
// every frame — or, when the turn was solved (`camera`) and a tower has a `block`, its box drawn
// in 3D on every frame: roof and the sides facing the camera. A drag turns the project (light frames while moving, the sharp frame once it
// rests); `focus` zooms into one tower, and keeps it framed as the turn moves.
//
// Smooth turning: every angle is decoded once per page, small (≤ ~200 MB in all), into an ImageBitmap; while
// the turn moves the frame is drawn from those on a canvas, so a turn never waits on a decode. When
// it rests the full light frame (an <img>, decoded before it is swapped in) and then the sharp one
// replace it. A follower (the TV) steps through the angles between the presenter's updates instead
// of jumping. The SVG and pins change in the same frame as the canvas, so a hardware-layer WebView
// (which repaints only on DOM changes) still shows every canvas update. Used directly by the TV app and, bundled as orbit.js
// (scripts/build-orbit-bundle.mjs), by the tablet in a WebView.
import { blockAt, blockOk, bounds, cameraOk, frameAfterDrag, hitBlock, hitTower, labelAt, shapeAt, zoomTo } from '../orbit.js';

const CSS = `
.ob-stage { position: absolute; inset: 0; overflow: hidden; background: #17191C; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.ob-world { position: absolute; will-change: transform; }
.ob-world.ease { transition: transform 750ms cubic-bezier(.22,.8,.24,1); }
.ob-world img, .ob-world canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; -webkit-user-drag: none; }
.ob-world canvas { visibility: hidden; }
.ob-world canvas.on { visibility: visible; }
.ob-sharp { opacity: 0; }
.ob-sharp.on { opacity: 1; transition: opacity 220ms ease; }
.ob-world svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.ob-pin { position: absolute; transform-origin: 50% 100%; pointer-events: none; display: flex; flex-direction: column; align-items: center; }
.ob-pin .card { padding: calc(6px * var(--ob-label, 1)) calc(11px * var(--ob-label, 1)) calc(7px * var(--ob-label, 1)); border-radius: 8px; background: rgba(23,25,28,.84); color: #F5F4F0; white-space: nowrap; text-align: center;
  font: 600 calc(13px * var(--ob-label, 1))/1.2 'Plus Jakarta Sans', system-ui, sans-serif; box-shadow: 0 6px 18px rgba(0,0,0,.35); }
.ob-pin .card small { display: block; margin-top: 2px; font-weight: 500; font-size: calc(11px * var(--ob-label, 1)); color: #B8862A; }
.ob-pin .stem { width: 2px; height: 16px; background: rgba(245,244,240,.85); }
.ob-pin.on .card { background: #94690B; color: #FFFFFF; }
.ob-pin.on .card small { color: rgba(255,255,255,.85); }
`;
let styled = false;

const mod = (a, n) => ((a % n) + n) % n;

// One turn's frames, decoded small for turning, kept for the page's life (one turn at a time): a
// viewer made again — the TV makes a new one each time the presenter reconnects or comes back to
// Inventory — turns at once instead of fetching and decoding every frame again. Frames nearest the
// angle on screen are decoded first, a few at a time.
let turn = null; // { key, bits: ImageBitmap[], pending: Set<number>, active, near: () => number }
function turnFor(frames, size, near) {
  const key = JSON.stringify([frames, size]);
  if (turn && turn.key === key) { turn.near = near; pump(turn, frames, size); return turn; }
  turn?.bits.forEach((b) => b?.close?.());
  turn = { key, bits: [], pending: new Set(frames.map((_, i) => i)), fails: [], active: 0, near };
  pump(turn, frames, size);
  return turn;
}
function pump(t, frames, [W, H]) {
  if (typeof createImageBitmap !== 'function') return;
  const n = frames.length;
  // At most ~200 MB of pixels for the whole turn, and never wider than 1280.
  const tw = Math.round(Math.min(1280, Math.sqrt((200e6 / 4 / n) * (W / H))));
  const th = Math.round(tw * H / W);
  while (t.active < 6 && t.pending.size && turn === t) {
    const at = mod(t.near(), n); let f = -1; let best = Infinity;
    for (const i of t.pending) { const d = Math.min(mod(i - at, n), mod(at - i, n)); if (d < best) { best = d; f = i; } }
    t.pending.delete(f);
    t.active++;
    const im = new Image(); im.decoding = 'async';
    const done = () => { t.active--; if (turn === t) pump(t, frames, [W, H]); };
    im.onload = () => {
      if (turn !== t) return;
      createImageBitmap(im, { resizeWidth: tw, resizeHeight: th, resizeQuality: 'medium' })
        .then((b) => { if (turn === t) t.bits[f] = b; else b.close?.(); })
        .catch(() => {}).then(done);
    };
    im.onerror = () => { if ((t.fails[f] = (t.fails[f] || 0) + 1) < 3) t.pending.add(f); done(); }; // a network blip: try again later
    im.src = frames[f];
  }
}

/**
 * @param {HTMLElement} root
 * @param {{ interactive?: boolean, onEvent?: (e: object) => void, pxPerFrame?: number }} opts
 *   onEvent gets {t:'frame', frame, end?}, {t:'tower', id} (a tower's cover), {t:'label', id} (a tower's name pin), {t:'miss'}.
 */
export function createOrbit(root, { interactive = false, onEvent = () => {}, pxPerFrame = 9, labelScale = 1 } = {}) {
  if (!styled) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); styled = true; }
  const stage = document.createElement('div'); stage.className = 'ob-stage';
  const world = document.createElement('div'); world.className = 'ob-world';
  world.style.setProperty('--ob-label', String(labelScale)); // the TV is read from across the room
  const bufs = [document.createElement('img'), document.createElement('img')];
  const motion = document.createElement('canvas');
  const sharp = document.createElement('img'); sharp.className = 'ob-sharp';
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg'); svg.setAttribute('preserveAspectRatio', 'none');
  const pins = document.createElement('div');
  bufs.forEach((b) => { b.alt = ''; b.decoding = 'sync'; world.appendChild(b); });
  bufs[1].style.visibility = 'hidden';
  world.append(motion, sharp, svg, pins);
  stage.appendChild(world);
  root.appendChild(stage);

  let data = null; // { frames, sharp, size: [W, H], camera?, towers: [{ id, name, sub, keys, block?, color }] }
  const st = { frame: 0, focus: null, selected: null, area: null, labels: true };
  let view = { vw: 0, vh: 0, base: 1, ww: 0, wh: 0, left: 0, top: 0 };
  let zoom = { scale: 1, tx: 0, ty: 0 };
  let front = 0; let wantLight = ''; let sharpTimer = 0; let dragging = false; let lastFocus = null;
  let cache = null; // this turn's small decoded frames (shared, see turnFor)
  const bit = (f) => cache?.bits[f];
  let drawn = -1; let settled = -1; let settleTimer = 0; // the frame on screen; the wait before the full frame replaces the turning one
  let target = null; let tween = 0; // a follower's frame to step towards
  // While the turn moves the tower covers are hidden (only the labels stay); they come back once it rests.
  let moving = false; let movingTimer = 0; let lastShown = null; let nudge = false;
  function markMoving(f) {
    if (lastShown === null || lastShown === f) { lastShown = f; return; }
    lastShown = f; moving = true;
    clearTimeout(movingTimer);
    movingTimer = setTimeout(function rest() {
      if (dragging || tween) { movingTimer = setTimeout(rest, 150); return; }
      moving = false; render(false);
    }, interactive ? 200 : 400);
  }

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

  function showLight(url, shown = () => {}) {
    wantLight = url;
    const back = bufs[1 - front];
    const swap = () => {
      if (wantLight !== url) return; // stale
      if (bufs[front] !== back) { back.style.visibility = 'visible'; bufs[front].style.visibility = 'hidden'; front = 1 - front; }
      shown();
    };
    if (bufs[front].getAttribute('src') === url) { shown(); return; }
    // Swap only once the new frame is decoded, so a turn never flashes a half-drawn image.
    const ready = () => (back.decode ? back.decode().then(swap, swap) : swap());
    if (back.getAttribute('src') !== url) { back.onload = ready; back.setAttribute('src', url); }
    else if (back.complete && back.naturalWidth) ready();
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

  const solved = () => cameraOk(data.camera, data.frames.length);
  /** Per tower on the current frame: its box (when solved) and its outline (the box's, else the traced one). */
  const views = () => {
    const n = data.frames.length; const cam = solved();
    return data.towers.map((t) => {
      const box = cam && blockOk(t.block) ? blockAt(data.camera, t.block, st.frame) : null;
      return { box, outline: box ? box.hull : shapeAt(t.keys, st.frame, n) };
    });
  };
  const shapes = () => views().map((v) => v.outline);

  function poly(points, fill, fillOpacity, stroke, width) {
    const el = document.createElementNS(svgNS, 'polygon');
    el.setAttribute('points', points.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' '));
    el.setAttribute('fill', fill);
    el.setAttribute('fill-opacity', String(fillOpacity));
    el.setAttribute('stroke', stroke);
    el.setAttribute('stroke-opacity', '0.95');
    el.setAttribute('vector-effect', 'non-scaling-stroke');
    el.setAttribute('stroke-width', String(width));
    el.setAttribute('stroke-linejoin', 'round');
    return el;
  }

  /** The full frames for f, once the turn has rested a moment: the light one, then the sharp one. */
  function settle(f) {
    if (settled === f) return;
    clearTimeout(settleTimer);
    if (dragging || tween) return;
    settleTimer = setTimeout(() => {
      if (!data || dragging || tween || mod(st.frame, data.frames.length) !== f) return;
      settled = f;
      showLight(data.frames[f], () => motion.classList.remove('on'));
      showSharp(f);
    }, motion.classList.contains('on') ? 120 : 0);
  }

  /** Shows frame f: from the decoded turning frames when it moved and they have it, else the <img>s. */
  function showFrame(f) {
    if (f !== drawn && bit(f)) {
      drawn = f; settled = -1;
      clearTimeout(sharpTimer); sharp.classList.remove('on');
      wantLight = ''; // a full frame still decoding is stale now
      const bmp = bit(f);
      if (motion.width !== bmp.width || motion.height !== bmp.height) { motion.width = bmp.width; motion.height = bmp.height; }
      motion.getContext('2d').drawImage(bmp, 0, 0);
      motion.classList.add('on');
    } else if (f !== drawn) {
      drawn = f; settled = dragging ? -1 : f;
      motion.classList.remove('on');
      showLight(data.frames[f]);
      showSharp(f);
      return;
    }
    settle(f);
  }

  function render(ease) {
    if (!data || !view.vw) return;
    const n = data.frames.length;
    const f = mod(st.frame, n);
    showFrame(f);
    markMoving(f);
    const vs = views();
    const sh = vs.map((v) => v.outline);
    // Soft fill on every tower; when one is focused only that one. A tower with a box is drawn as
    // one: farther towers first, each its sides then its roof, lit by how squarely they face us.
    svg.textContent = '';
    const order = data.towers.map((_, i) => i).sort((a, b) => (vs[b].box?.depth ?? 0) - (vs[a].box?.depth ?? 0));
    // A hardware-layer WebView repaints only on DOM changes: touch the SVG so the turning canvas still shows.
    nudge = !nudge; svg.style.opacity = nudge ? '1' : '0.999';
    for (const i of (moving ? [] : order)) {
      const t = data.towers[i]; const v = vs[i];
      if (!v.outline) continue;
      const focused = st.focus != null && t.id === st.focus;
      if (st.focus != null && !focused) continue;
      const on = focused || (st.selected != null && t.id === st.selected);
      // No green covers on the aerial: towers are found by their labels. Only the picked tower is
      // outlined, in gold. (Taps on a tower still hit it: hit-testing uses the shapes, not the SVG.)
      if (!on) continue;
      const color = '#c9a45c';
      const edge = '#e8c77e';
      if (v.box) {
        const g = document.createElementNS(svgNS, 'g');
        // Sides shaded by how squarely they face us, the roof lighter: reads as a solid block.
        const k = focused ? 0.5 : on ? 1.5 : 1;
        for (const fc of v.box.faces.filter((x) => x.kind === 'side')) g.appendChild(poly(fc.points, color, (0.12 + 0.2 * fc.facing) * k, edge, on ? 2.6 : 2));
        for (const fc of v.box.faces.filter((x) => x.kind === 'roof')) g.appendChild(poly(fc.points, on ? '#f1d899' : '#b9f5d2', focused ? 0.3 : on ? 0.7 : 0.55, edge, on ? 3 : 2.2));
        svg.appendChild(g);
      } else {
        svg.appendChild(poly(v.outline, color, focused ? 0.10 : on ? 0.34 : 0.16, edge, on ? 3 : 1.6));
      }
    }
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
        el.dataset.id = String(t.id);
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

  /** The turn's small decoded frames: made once per page and turn (turnFor), nearest this view's angle first. */
  function preload() {
    cache = data ? turnFor(data.frames, data.size, () => st.frame) : null;
  }

  /** A follower steps through the angles between two of the presenter's updates (shorter way round). */
  function stepTowards() {
    tween = 0;
    if (!data || target == null) return;
    const n = data.frames.length;
    let d = mod(target - st.frame, n); if (d > n / 2) d -= n;
    if (!d) { target = null; render(false); return; }
    // Far, or frames not decoded yet: jump. Else a few frames per paint, faster when further behind.
    const far = Math.abs(d) > n / 4 || !bit(target);
    const step = far ? d : Math.sign(d) * Math.ceil(Math.abs(d) / 6);
    st.frame = mod(st.frame + step, n);
    if (st.frame !== target) tween = requestAnimationFrame(stepTowards);
    else target = null;
    render(false);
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
      if (!end && now - lastEmit < 50) return;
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
        // A tower's label: enter that tower.
        for (const el of pins.children) {
          const r = el.firstChild.getBoundingClientRect();
          if (el.dataset.id != null && e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8) {
            onEvent({ t: 'label', id: Number(el.dataset.id) });
            return;
          }
        }
        const [x, y] = toImage(e.clientX, e.clientY);
        const vs = views();
        const i = vs.some((v) => v.box) ? hitBlock(vs.map((v) => v.box || (v.outline ? { hull: v.outline, depth: Infinity } : null)), x, y) : hitTower(vs.map((v) => v.outline), x, y);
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
    /** frames: light URLs (one per angle); sharp: full-size URLs (same order) or null; size: the frames' pixel size, the outlines' coordinate space; camera: the solved turn (orbit.ts OrbitCamera) or null. */
    setData(next) {
      data = next && next.frames?.length ? { ...next, towers: next.towers || [] } : null;
      cancelAnimationFrame(tween); tween = 0; target = null; drawn = -1; settled = -1; lastShown = null;
      if (data) { st.frame = mod(st.frame, data.frames.length); layout(); preload(); }
    },
    /** frame, focus (tower id | null), selected (tower id | null), area ({x,y,w,h} fractions of the stage left free beside panels), labels. */
    setState(next) {
      if (!next) return;
      const focusChanged = 'focus' in next && next.focus !== lastFocus;
      const shownBefore = st.frame;
      Object.assign(st, next);
      if (focusChanged) lastFocus = st.focus;
      if (dragging && 'frame' in next) return; // the presenter's own drag leads
      if (!interactive && 'frame' in next && data) {
        // Follow the presenter's turn smoothly: keep the frame on screen and step towards theirs.
        target = mod(next.frame, data.frames.length); st.frame = shownBefore;
        if (!tween) tween = requestAnimationFrame(stepTowards);
      }
      render(focusChanged || ('area' in next && st.focus != null));
    },
    /** Updates just the towers' names / colours / outlines (e.g. live availability). */
    setTowers(towers) { if (data) { data.towers = towers || []; render(false); } },
    frame: () => st.frame,
    destroy() { ro.disconnect(); clearTimeout(sharpTimer); clearTimeout(movingTimer); clearTimeout(settleTimer); cancelAnimationFrame(tween); if (cache) cache.near = () => 0; cache = null; stage.remove(); },
  };
}
