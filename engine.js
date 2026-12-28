// Shot finder. Pure functions over a small RGBA frame, so it can be tested without a camera.
// All boxes are {x,y,w,h} as fractions of the frame.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const bell = (d, s) => Math.exp(-((d / s) ** 2));

function integral(src, w, h) {
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += src[y * w + x];
      I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row;
    }
  }
  return I;
}
const sum = (I, w, x0, y0, x1, y1) =>
  I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];

function boxMean(I, w, h, r) {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      out[y * w + x] = sum(I, w, x0, y0, x1, y1) / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}

export function toGray(px, w, h) {
  const g = new Float32Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255;
  return { g, w, h };
}

// What draws the eye: colour and brightness that differ from their surroundings, plus detail.
export function readScene(px, w, h) {
  const n = w * h, L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n);
  let mean = 0, dark = 0, bright = 0;
  for (let i = 0; i < n; i++) {
    const r = px[i * 4] / 255, g = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255;
    L[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    A[i] = r - g; B[i] = (r + g) / 2 - b;
    mean += L[i]; if (L[i] < 0.04) dark++; if (L[i] > 0.97) bright++;
  }
  const sal = new Float32Array(n), far = Math.round(Math.max(w, h) / 5);
  for (const [ch, k] of [[L, 1], [A, 1.6], [B, 1.2]]) {
    const I = integral(ch, w, h), near = boxMean(I, w, h, 2), wide = boxMean(I, w, h, far);
    for (let i = 0; i < n; i++) sal[i] += k * Math.abs(near[i] - wide[i]);
  }
  const rows = new Float32Array(h), tilt = new Float32Array(61);
  for (let y = 1; y < h - 1; y++) {
    let signed = 0;
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, gx = L[i + 1] - L[i - 1], gy = L[i + w] - L[i - w], m = Math.hypot(gx, gy);
      sal[i] += 0.3 * m; signed += gy;
      if (m > 0.12) {
        let a = Math.atan2(gy, gx) * 180 / Math.PI;       // edges near level or plumb vote on the tilt
        a = ((a + 45) % 90 + 90) % 90 - 45;
        if (Math.abs(a) <= 15) tilt[Math.round(a * 2) + 30] += m;
      }
    }
    rows[y] = Math.abs(signed) / w;
  }
  const S0 = boxMean(integral(sal, w, h), w, h, 1), sorted = Float32Array.from(S0).sort();
  const lo = sorted[Math.floor(n * 0.35)], hi = Math.max(lo + 0.08, sorted[Math.floor(n * 0.985)]);
  for (let i = 0; i < n; i++) sal[i] = clamp((S0[i] - lo) / (hi - lo), 0, 1) ** 1.3;

  let hy = 0, hv = 0;
  for (let y = Math.round(h * 0.12); y < h * 0.88; y++) if (rows[y] > hv) { hv = rows[y]; hy = y; }

  let tp = 30, tt = 0;
  const sm = tilt.map((v, i) => v + (tilt[i - 1] || 0) + (tilt[i + 1] || 0));
  sm.forEach((v, i) => { tt += tilt[i]; if (v > sm[tp]) tp = i; });
  const sure = tt > n * 0.004 && sm[tp] > tt * 0.22;
  return {
    w, h, sal, I: integral(sal, w, h), IL: integral(L, w, h), L,
    horizon: hv > 0.1 ? hy / h : null, tilt: sure ? (tp - 30) / 2 : 0, sure,
    mean: mean / n, dark: dark / n, bright: bright / n
  };
}

// With no recognised object, take the strongest connected patch of the attention map.
function patch(s) {
  const { w, h, sal } = s, m = boxMean(s.I, w, h, 4);
  let best = 0, at = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = m[y * w + x] * (0.65 + 0.35 * bell(Math.hypot(x / w - 0.5, y / h - 0.5), 0.45));
    if (v > best) { best = v; at = y * w + x; }
  }
  if (best < 0.12) return null;
  const cut = m[at] * 0.36, seen = new Uint8Array(w * h), q = [at];
  let x0 = w, x1 = 0, y0 = h, y1 = 0; seen[at] = 1;
  while (q.length) {
    const i = q.pop(), x = i % w, y = (i / w) | 0;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < w - 1], [i - w, y > 0], [i + w, y < h - 1]])
      if (ok && !seen[j] && m[j] > cut) { seen[j] = 1; q.push(j); }
  }
  const b = { x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h };
  return b.w * b.h > 0.55 || b.w * b.h < 0.002 ? null : { ...b, name: 'detail', kind: 'thing', weight: 0.6 };
}

const LIVING = new Set(['person', 'cat', 'dog', 'bird', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe']);
const DULL = new Set(['dining table', 'bed', 'couch', 'toilet', 'tv', 'refrigerator', 'sink']);

export function pickSubject(scene, objects = [], faces = []) {
  const list = objects.filter(o => o.score > 0.35).map(o => ({
    ...o, kind: o.name === 'person' ? 'person' : LIVING.has(o.name) ? 'animal' : 'thing',
    weight: o.score * (LIVING.has(o.name) ? 1.5 : DULL.has(o.name) ? 0.25 : 0.9)
  }));
  for (const f of faces) {
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    const p = list.find(o => o.kind === 'person' && cx > o.x && cx < o.x + o.w && cy > o.y && cy < o.y + o.h);
    if (p) { if (!p.face || f.w > p.face.w) p.face = f; }
    else list.push({ x: clamp(f.x - f.w, 0, 1), y: clamp(f.y - f.h * 0.5, 0, 1), w: f.w * 3, h: Math.min(1 - f.y, f.h * 5), name: 'person', kind: 'person', face: f, score: f.score, weight: 1.4 });
  }
  const rank = o => o.weight * Math.sqrt(o.w * o.h) ** 1.1 * (0.6 + 0.4 * bell(Math.hypot(o.x + o.w / 2 - 0.5, o.y + o.h / 2 - 0.5), 0.5));
  list.sort((a, b) => rank(b) - rank(a));
  let main = list[0];
  if (main && main.weight < 0.35) main = null;
  if (main && main.kind === 'person') {
    const group = list.filter(o => o.kind === 'person' && o.w * o.h > main.w * main.h * 0.4);
    if (group.length > 1) {
      const x = Math.min(...group.map(o => o.x)), y = Math.min(...group.map(o => o.y));
      main = { x, y, w: Math.max(...group.map(o => o.x + o.w)) - x, h: Math.max(...group.map(o => o.y + o.h)) - y, name: 'group', kind: 'group', weight: 1.5, members: group };
    }
  }
  return { main: main || patch(scene), list };
}

export function scoreCrop(c, scene, subj, full) {
  const { w, h, I } = scene, m = subj.main, zoom = c.w / full.w, why = {};
  const x0 = Math.round(c.x * w), y0 = Math.round(c.y * h), x1 = Math.min(w, Math.round((c.x + c.w) * w)), y1 = Math.min(h, Math.round((c.y + c.h) * h));
  const area = Math.max(1, (x1 - x0) * (y1 - y0)), all = sum(I, w, x0, y0, x1, y1), total = sum(I, w, 0, 0, w, h) + 1e-6;
  const b = Math.max(1, Math.round(Math.min(x1 - x0, y1 - y0) * 0.07));
  const inner = sum(I, w, x0 + b, y0 + b, Math.max(x0 + b, x1 - b), Math.max(y0 + b, y1 - b));
  const inArea = Math.max(1, (x1 - x0 - 2 * b) * (y1 - y0 - 2 * b));
  const edge = (all - inner) / Math.max(1, area - inArea), mid = inner / inArea;

  let s = 0;
  s += 0.5 * (all / total);                                            // keep what matters
  s += 0.45 * clamp((all / area) / (total / (w * h)) - 1, -0.5, 1.2);  // drop what does not
  why.clean = 1 - clamp(edge / (mid + 0.05), 0, 1.4) / 1.4;            // quiet edges
  s += 0.7 * why.clean;

  if (m) {
    const ix = Math.max(0, Math.min(c.x + c.w, m.x + m.w) - Math.max(c.x, m.x)) / m.w;
    const top = m.y >= c.y - 0.004, seen = clamp((c.y + c.h - m.y) / m.h, 0, 1);
    const iy = Math.max(0, Math.min(c.y + c.h, m.y + m.h) - Math.max(c.y, m.y)) / m.h;
    let whole = ix * iy;
    if (m.kind === 'person' && top && seen < 0.97) {
      // Cropping a person is fine at the chest, waist or thigh, never at a joint.
      const good = seen > 0.3 && seen < 0.68 ? 0.97 : 0.55;
      whole = ix * good;
    }
    s += 1.9 * (whole - 1) + 0.6;
    const px = m.face ? m.face.x + m.face.w / 2 : m.x + m.w / 2;
    const py = m.face ? m.face.y + m.face.h * 0.4 : m.kind === 'person' ? m.y + m.h * 0.1 : m.y + m.h / 2;
    const rx = (px - c.x) / c.w, ry = (py - c.y) / c.h;
    const third = Math.max(bell(rx - 1 / 3, 0.075), bell(rx - 2 / 3, 0.075));
    const centre = (m.kind === 'group' || m.w / c.w > 0.45 ? 1.05 : 0.72) * bell(rx - 0.5, 0.06);
    why.place = third > centre ? (rx < 0.5 ? 'left' : 'right') : 'centre';
    s += 0.95 * Math.max(third, centre);
    const ty = m.kind === 'person' || m.kind === 'group' ? bell(ry - 0.34, 0.11) : Math.max(bell(ry - 0.36, 0.1), bell(ry - 0.64, 0.1), 0.9 * bell(ry - 0.5, 0.1));
    s += 0.55 * ty;
    const vis = ix * m.w * iy * m.h / (c.w * c.h);
    s += 0.9 * bell(Math.log((vis + 1e-4) / (m.kind === 'person' ? 0.33 : 0.27)), 1.1);
    why.fill = vis;
    // Breathing room on every side that is not deliberately cropped.
    const room = Math.min((m.x - c.x) / c.w, (c.x + c.w - m.x - m.w) / c.w, (m.y - c.y) / c.h, m.kind === 'person' && seen < 0.97 ? 1 : (c.y + c.h - m.y - m.h) / c.h);
    s += 0.5 * clamp(room / 0.06, -1, 1);
  }
  for (const o of subj.list) {
    if (o === m || (m && m.members && m.members.includes(o))) continue;
    const ov = Math.max(0, Math.min(c.x + c.w, o.x + o.w) - Math.max(c.x, o.x)) * Math.max(0, Math.min(c.y + c.h, o.y + o.h) - Math.max(c.y, o.y)) / (o.w * o.h);
    if (ov > 0.08 && ov < 0.92) s -= 0.22 * Math.min(1, o.score || 0.5) * (1 - Math.abs(ov - 0.5));
  }
  if (scene.horizon != null) {
    const r = (scene.horizon - c.y) / c.h;
    if (r > 0.08 && r < 0.92) {
      const t = Math.max(bell(r - 1 / 3, 0.07), bell(r - 2 / 3, 0.07));
      s += 0.35 * t - 0.12 * bell(r - 0.5, 0.05);
      if (t > 0.6) why.horizon = r < 0.5 ? 'upper' : 'lower';
    }
  }
  if (zoom > 0.96) s -= 0.12;
  if (zoom < 0.5) s -= (0.5 - zoom) * 3;                           // too few pixels left
  return { score: s, why };
}

export function fullCrop(scene, ratio) {                               // ratio = width / height in pixels
  const r = ratio * scene.h / scene.w;
  return r >= 1 ? { w: 1, h: 1 / r } : { w: r, h: 1 };
}
export const iou = (a, b) => {
  const i = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return i / (a.w * a.h + b.w * b.h - i);
};

export function findShots(scene, subj, ratio, count = 3) {
  const full = fullCrop(scene, ratio), out = [], m = subj.main;
  const add = (x, y, z) => {
    const w = full.w * z, h = full.h * z;
    const c = { x: clamp(x, 0, 1 - w), y: clamp(y, 0, 1 - h), w, h };
    out.push({ ...c, ...scoreCrop(c, scene, subj, full) });
  };
  for (const z of [1, 0.88, 0.77, 0.67, 0.58, 0.5, 0.42, 0.35]) {
    const fx = 1 - full.w * z, fy = 1 - full.h * z, nx = Math.ceil(fx / 0.07), ny = Math.ceil(fy / 0.07);
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) add(nx ? fx * i / nx : 0, ny ? fy * j / ny : 0, z);
    if (m) {
      const px = m.face ? m.face.x + m.face.w / 2 : m.x + m.w / 2, py = m.face ? m.face.y + m.face.h * 0.4 : m.kind === 'person' ? m.y + m.h * 0.1 : m.y + m.h / 2;
      for (const a of [1 / 3, 0.5, 2 / 3]) for (const b of [0.34, 0.5, 0.64]) add(px - a * full.w * z, py - b * full.h * z, z);
    }
  }
  out.sort((a, b) => b.score - a.score);
  const picks = [];
  for (const c of out) {
    if (picks.every(p => iou(p, c) < 0.55)) picks.push(c);
    if (picks.length === count) break;
  }
  return picks.map(c => ({ ...c, ...explain(c, scene, subj, full) }));
}

function explain(c, scene, subj, full) {
  const m = subj.main, z = 1 / (c.w / full.w), notes = [];
  const name = !m ? 'The whole view' : m.name === 'detail' ? 'The standout detail' : m.name === 'group' ? 'The group' : 'The ' + m.name;
  if (m && c.why.fill > 0.7) notes.push('filling the frame');
  else if (m && c.why.place) notes.push(c.why.place === 'centre' ? 'centred' : `on the ${c.why.place} third`);
  if (c.why.horizon) notes.push(`horizon on the ${c.why.horizon} third`);
  if (c.why.clean > 0.62) notes.push('clean edges');
  if (m && m.kind === 'person' && c.y + c.h < m.y + m.h * 0.97) notes.push('cropped above the knee');
  return { title: name, note: notes.slice(0, 2).join(', ') || 'the most going on', zoom: z, kind: m ? m.kind : 'view' };
}

// One piece of advice about the light, the background or the moment, read from the picture itself.
export function coachTip(s, c, kind) {
  const X = v => clamp(Math.round(v * s.w), 0, s.w), Y = v => clamp(Math.round(v * s.h), 0, s.h);
  const part = (I, m) => { const a = X(c.x + c.w * m), b = Y(c.y + c.h * m), d = Math.max(a + 1, X(c.x + c.w * (1 - m))), e = Math.max(b + 1, Y(c.y + c.h * (1 - m))); return [sum(I, s.w, a, b, Math.min(s.w, d), Math.min(s.h, e)), (d - a) * (e - b)]; };
  const [li, ni] = part(s.IL, 0.28), [la, na] = part(s.IL, 0), mid = li / ni, rim = (la - li) / Math.max(1, na - ni), [ei, en] = part(s.I, 0.12), [ea, eN] = part(s.I, 0), edge = (ea - ei) / Math.max(1, eN - en), core = ei / en;
  if (s.mean < 0.16) return 'It’s dark. Brace your elbows and hold still';
  if (rim - mid > 0.2) return kind === 'person' || kind === 'group' ? 'Light is behind them. Turn them toward it, or keep the silhouette' : 'Light is behind it. Step around to the bright side, or keep the silhouette';
  if (s.bright > 0.12) return 'Some areas are very bright. Turn a little away from the light';
  if (edge > core * 0.9 && edge > 0.18) return 'Busy background. Step sideways for something plainer';
  if (mid - rim > 0.18) return 'Good light on your subject. Take it now';
  if (kind === 'person') return 'Wait for a real smile or a glance away';
  if (kind === 'group') return 'Ask them to look at each other, not at you';
  if (kind === 'animal') return 'Get down to eye level if you can';
  return s.horizon != null ? 'Keep the horizon level and wait for something to enter' : 'Try it from lower down too';
}

// Follows a locked frame as the phone moves, by matching it against how it looked when locked.
export class Tracker {
  constructor(gray, box) { this.N = 22; this.box = { ...box }; this.ref = this.sample(gray, box); this.bad = 0; this.fresh = true; }
  sample(G, b) {
    const N = this.N, v = new Float32Array(N * N), ok = new Uint8Array(N * N);
    let m = 0, c = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = ((b.x + b.w * (i + 0.5) / N) * G.w) | 0, y = ((b.y + b.h * (j + 0.5) / N) * G.h) | 0, k = j * N + i;
      if (b.x + b.w * (i + 0.5) / N < 0 || b.y + b.h * (j + 0.5) / N < 0 || x >= G.w || y >= G.h) continue;
      ok[k] = 1; v[k] = G.g[y * G.w + x]; m += v[k]; c++;
    }
    return { v, ok, c, m: m / (c || 1) };
  }
  match(G, b) {
    const s = this.sample(G, b), r = this.ref, n = s.v.length;
    if (s.c < n * 0.55) return -1;
    let ab = 0, aa = 0, bb = 0, am = 0, bm = 0, c = 0;
    for (let i = 0; i < n; i++) if (s.ok[i] && r.ok[i]) { am += s.v[i]; bm += r.v[i]; c++; }
    am /= c; bm /= c;
    for (let i = 0; i < n; i++) if (s.ok[i] && r.ok[i]) { const a = s.v[i] - am, d = r.v[i] - bm; ab += a * d; aa += a * a; bb += d * d; }
    return ab / (Math.sqrt(aa * bb) + 0.02);
  }
  step(G) {
    const b0 = this.box, px = 1 / G.w, py = 1 / G.h;
    let best = { v: -2, b: b0 };
    const t = (dx, dy, k, from = b0) => {
      const w = from.w * k, h = from.h * k, b = { w, h, x: from.x + (from.w - w) / 2 + dx * px, y: from.y + (from.h - h) / 2 + dy * py };
      const v = this.match(G, b) - 0.0012 * Math.hypot(dx, dy) * (from === b0 ? 1 : 0);
      if (v > best.v) best = { v, b };
    };
    const R = this.fresh || this.bad > 2 ? 48 : 18, q = R > 20 ? 4 : 3;
    for (let dy = -R; dy <= R; dy += q) for (let dx = -R; dx <= R; dx += q) t(dx, dy, 1);
    for (const [r, st] of [[2, 1]]) { const f = best.b; for (let dy = -r; dy <= r; dy += st) for (let dx = -r; dx <= r; dx += st) t(dx, dy, 1, f); }
    const f = best.b;
    for (const k of [0.95, 0.98, 1.02, 1.05]) t(0, 0, k, f);
    this.quality = best.v;
    if (best.v > 0.5) { this.box = best.b; this.bad = 0; this.fresh = false; } else this.bad++;
    return best.v > 0.5;
  }
}
