import { LAND, WATER, rectDist } from './rules.js';
/** A* over the tile grid. Returns the best reachable path even if the goal is shut off. */
export class Pathfinder {
  constructor(w) {
    this.w = w; const n = w.W * w.H;
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Uint32Array(n); this.shut = new Uint32Array(n); this.run = 0;
    this.hi = new Int32Array(n * 4); this.hf = new Float32Array(n * 4); this.label();
  }
  label() { // connected bodies of land and water, ignoring buildings
    const { W, H, terr } = this.w, n = W * H, st = new Int32Array(n);
    this.comp = {};
    for (const [dom, ok] of [['land', LAND], ['water', WATER]]) {
      const c = new Int16Array(n); let id = 0;
      for (let i = 0; i < n; i++) if (!c[i] && ok[terr[i]]) {
        let sp = 0; st[sp++] = i; c[i] = ++id;
        while (sp) { const j = st[--sp], x = j % W; for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) if (k >= 0 && k < n && !c[k] && ok[terr[k]]) { c[k] = id; st[sp++] = k; } }
      }
      this.comp[dom] = c;
    }
  }
  compAt(dom, x, y) { return this.comp[dom][Math.floor(y) * this.w.W + Math.floor(x)] || 0; }
  /** Component of the first matching ground within r tiles, 0 if none. */
  compNear(dom, x, y, r = 3) { for (let k = 0; k <= r; k++) for (let dy = -k; dy <= k; dy++) for (let dx = -k; dx <= k; dx++) { const X = Math.floor(x) + dx, Y = Math.floor(y) + dy; if (X < 0 || Y < 0 || X >= this.w.W || Y >= this.w.H) continue; const c = this.comp[dom][Y * this.w.W + X]; if (c) return c; } return 0; }
  find(dom, team, sx, sy, rect, r, cap = 9000) {
    const w = this.w, W = w.W, H = w.H, ok = dom === 'water' ? WATER : LAND, { g, from, mark, shut, hi, hf } = this, run = ++this.run, occ = w.occ, terr = w.terr;
    const free = i => ok[terr[i]] && (occ[i] === 0 || w.gateOpen(occ[i], team));
    const X0 = Math.floor(sx), Y0 = Math.floor(sy), s = Y0 * W + X0;
    const h = (x, y) => { const dx = Math.max(rect[0] - x - .5, 0, x + .5 - rect[2]), dy = Math.max(rect[1] - y - .5, 0, y + .5 - rect[3]); return Math.max(dx, dy) + .414 * Math.min(dx, dy); };
    let hn = 0, n = 0, best = s, bh = h(X0, Y0), done = false;
    const push = (i, f) => { let c = hn++; while (c) { const p = c - 1 >> 1; if (hf[p] <= f) break; hf[c] = hf[p]; hi[c] = hi[p]; c = p; } hf[c] = f; hi[c] = i; };
    const pop = () => { const top = hi[0], f = hf[--hn], v = hi[hn]; let c = 0; for (;;) { let k = c * 2 + 1; if (k >= hn) break; if (k + 1 < hn && hf[k + 1] < hf[k]) k++; if (hf[k] >= f) break; hf[c] = hf[k]; hi[c] = hi[k]; c = k; } hf[c] = f; hi[c] = v; return top; };
    g[s] = 0; from[s] = -1; mark[s] = run; push(s, bh);
    while (hn && n < cap) {
      const i = pop(); if (shut[i] === run) continue; shut[i] = run; n++;
      const x = i % W, y = (i - x) / W, hh = h(x, y);
      if (rectDist(x + .5, y + .5, rect) <= r && (i !== s || free(i))) { best = i; done = true; break; }
      if (hh < bh) { bh = hh; best = i; }
      const l = x > 0 && free(i - 1), rt = x < W - 1 && free(i + 1), u = y > 0 && free(i - W), d = y < H - 1 && free(i + W);
      const add = (j, c) => { if (shut[j] === run) return; const v = g[i] + c; if (mark[j] !== run || v < g[j] - 1e-4) { mark[j] = run; g[j] = v; from[j] = i; const jx = j % W; push(j, v + h(jx, (j - jx) / W) * 1.02); } };
      if (l) add(i - 1, 1); if (rt) add(i + 1, 1); if (u) add(i - W, 1); if (d) add(i + W, 1);
      if (l && u && free(i - W - 1)) add(i - W - 1, 1.414); if (rt && u && free(i - W + 1)) add(i - W + 1, 1.414);
      if (l && d && free(i + W - 1)) add(i + W - 1, 1.414); if (rt && d && free(i + W + 1)) add(i + W + 1, 1.414);
    }
    const raw = []; for (let i = best; i !== -1; i = from[i]) raw.push(i % W + .5, Math.floor(i / W) + .5);
    const pts = []; for (let i = raw.length - 2; i >= 0; i -= 2) pts.push([raw[i], raw[i + 1]]);
    pts[0] = [sx, sy];
    const out = []; let a = 0;
    while (a < pts.length - 1) { let b = Math.min(pts.length - 1, a + 14); while (b > a + 1 && !this.clear(pts[a], pts[b], free)) b--; out.push(pts[b][0], pts[b][1]); a = b; }
    return { path: out, ok: done, n };
  }
  clear(p, q, free) {
    const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy), k = Math.ceil(d / .25), ox = -dy / d * .3, oy = dx / d * .3, W = this.w.W;
    for (let i = 1; i <= k; i++) { const x = p[0] + dx * i / k, y = p[1] + dy * i / k; if (!free(Math.floor(y + oy) * W + Math.floor(x + ox)) || !free(Math.floor(y - oy) * W + Math.floor(x - ox))) return false; }
    return true;
  }
}
