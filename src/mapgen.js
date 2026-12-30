// Terrain codes: 0 grass, 1 dry earth, 2 sand, 3 water, 4 ford, 5 moon rock, 6 void, 7 wall between worlds
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function noise(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const s = t => t * t * (3 - 2 * t);
  const v = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = s(x - X), w = s(y - Y); return (h(X, Y) * (1 - u) + h(X + 1, Y) * u) * (1 - w) + (h(X, Y + 1) * (1 - u) + h(X + 1, Y + 1) * u) * w; };
  return (x, y) => v(x, y) * .55 + v(x * 2.1 + 9, y * 2.1 + 4) * .3 + v(x * 4.3 + 3, y * 4.3 + 8) * .15;
}
export function makeMap({ seed, size, type, count }) {
  const N = size, M = 72, W = N + 4 + M, H = N, mx = N + 4, R = rng(seed), n1 = noise(seed), n2 = noise(seed + 77), n3 = noise(seed + 191);
  const terr = new Uint8Array(W * H), starts = [], res = [], used = new Uint8Array(W * H), at = (x, y) => y * W + x;
  // --- start positions
  const c = N / 2, a0 = R() * 6.28;
  for (let i = 0; i < count; i++) {
    if (type === 'coast') {
      const side = i % 2 ? 1 : -1, per = Math.ceil((count - (i % 2 ? 0 : 0)) / 2), k = Math.floor(i / 2), v = (k + .5) / per;
      starts.push([Math.round(c + side * N * (per > 2 && k % 2 ? .36 : .3)), Math.round(N * (.13 + .74 * v))]);
    } else { const a = a0 + i / count * Math.PI * 2, r = N * .355; starts.push([Math.round(c + Math.cos(a) * r), Math.round(c + Math.sin(a) * r)]); }
  }
  const near = (x, y) => Math.min(...starts.map(s => Math.hypot(s[0] - x, s[1] - y)));
  const isleR = Math.min(21, Math.max(15, 2 * Math.PI * N * .355 / count * .38));
  // --- terrain
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let t;
    if (x < N) {
      const e = n1(x / 14, y / 14), d = near(x, y), edge = Math.min(x, y, N - 1 - x, N - 1 - y);
      if (type === 'isles') {
        const mid = Math.hypot(x - c, y - c), land = Math.max(isleR - d, N * .11 - mid) + (e - .5) * 6;
        t = Math.min(land, edge - 3) > 1.4 ? 0 : Math.min(land, edge - 3) > 0 ? 2 : 3;
      } else {
        let w = 3;
        if (type === 'coast') { const m = Math.abs(x - c - Math.sin(y / N * 7 + seed % 7) * N * .05); w = m - 6 - e * 7; } else if (d > 15) w = (e - .335) * 40;
        w = Math.min(w, edge - 1.5 - e * 5 + (d < 14 ? 6 : 0), (edge - 3) * .8);
        t = w > 1.2 ? 0 : w > 0 ? 2 : 3;
        if (type === 'coast' && t === 3 && edge > 9 && [.27, .52, .77].some(f => Math.abs(y - N * f) < 2.6)) t = 4;
      }
      if (t === 0 && n2(x / 11, y / 11) > .6) t = 1;
    } else if (x < mx) t = 7;
    else {
      const u = x - mx, e = n3(x / 9, y / 9), ed = Math.min(u, y, M - 1 - u, H - 1 - y);
      t = e + Math.min(0, (ed - 5) * .05) > .47 ? 5 : 6;
    }
    terr[at(x, y)] = t;
  }
  // moon: join the pieces with land bridges through the centre column and two rows
  for (let y = 6; y < H - 6; y++) for (let k = 0; k < 4; k++) terr[at(Math.round(mx + M / 2 + Math.sin(y / 8) * 7) + k, y)] = 5;
  for (const f of [.25, .5, .75]) for (let x = mx + 7; x < W - 7; x++) for (let k = 0; k < 4; k++) terr[at(x, Math.round(H * f + Math.sin(x / 7) * 4) + k)] = 5;
  // --- resources
  const okLand = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && !used[at(x, y)] && [0, 1, 2, 5].includes(terr[at(x, y)]);
  const put = (t, x, y, amt) => { used[at(x, y)] = 1; res.push([t, x, y, amt]); };
  const clump = (t, cx, cy, n, amt) => { let done = 0; for (let r = 0; r < 5 && done < n; r++) for (let dy = -r; dy <= r && done < n; dy++) for (let dx = -r; dx <= r && done < n; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && Math.hypot(dx, dy) < r + .5 && okLand(cx + dx, cy + dy)) { put(t, cx + dx, cy + dy, amt); done++; } };
  const animals = [];
  for (const [sx, sy] of starts) for (let dy = -4; dy < 5; dy++) for (let dx = -4; dx < 5; dx++) used[at(sx + dx, sy + dy)] = 2;
  starts.forEach(([sx, sy]) => {
    const spot = (r0, r1) => { for (let k = 0; k < 300; k++) { const a = R() * 6.283, r = r0 + R() * (r1 - r0) + k * .01, x = Math.round(sx + Math.cos(a) * r), y = Math.round(sy + Math.sin(a) * r); let ok = x > 2 && y > 2 && x < N - 3 && y < N - 3; for (let j = -2; ok && j < 3; j++) for (let i = -2; i < 3; i++) if (!okLand(x + i, y + j)) { ok = false; break; } if (ok) return [x, y]; } return null; };
    const lay = (t, r0, r1, n, amt) => { const s = spot(r0, r1); if (s) clump(t, s[0], s[1], n, amt); };
    lay('berry', 7, 9, 6, 125); lay('gold', 8.5, 11, 7, 800); lay('ore', 9, 12, 5, 700);
    for (let k = 0; k < 4; k++) lay('tree', 9, 14, 14, 120);
    lay('gold', 14, 22, 5, 800); lay('ore', 14, 22, 5, 700);
    for (let k = 0; k < 6; k++) { const a = R() * 6.28; animals.push(['sheep', sx + Math.cos(a) * (k < 4 ? 5.5 : 9), sy + Math.sin(a) * (k < 4 ? 5.5 : 9), k < 4]); }
    const d = spot(13, 19); if (d) for (let k = 0; k < 3; k++) animals.push(['deer', d[0] + k * .7, d[1] + (k % 2) * .8]);
  });
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < N - 1; x++) if ([0, 1].includes(terr[at(x, y)]) && near(x, y) > 11.5 && !used[at(x, y)] && n2(x / 8 + 40, y / 8 + 11) > .605 && R() < .86) put('tree', x, y, 120);
  for (let k = 0, m = Math.round(N * N / 1100); k < m; k++) { const x = 4 + Math.floor(R() * (N - 8)), y = 4 + Math.floor(R() * (N - 8)); if (near(x, y) > 17 && okLand(x, y)) clump(k % 5 < 3 ? 'gold' : 'ore', x, y, 5, 800); }
  for (let k = 0, m = Math.round(N * N / 130); k < m; k++) { const x = 3 + Math.floor(R() * (N - 6)), y = 3 + Math.floor(R() * (N - 6)); if (terr[at(x, y)] === 3 && !used[at(x, y)]) put('fish', x, y, 300); }
  let rel = 0; for (let k = 0; k < 900 && rel < 5; k++) { const x = 5 + Math.floor(R() * (N - 10)), y = 5 + Math.floor(R() * (N - 10)); if (near(x, y) > (type === 'isles' && k < 700 ? 0 : 18) && okLand(x, y) && res.every(r => r[0] !== 'relic' || Math.hypot(r[1] - x, r[2] - y) > N / 7)) { put('relic', x, y, 1); rel++; } }
  let ae = 0; for (let k = 0; k < 2000 && ae < 11; k++) { const x = mx + 5 + Math.floor(R() * (M - 10)), y = 5 + Math.floor(R() * (H - 10)); if (okLand(x, y) && okLand(x + 1, y + 1) && okLand(x - 1, y - 1) && res.every(r => r[0] !== 'aether' || Math.hypot(r[1] - x, r[2] - y) > 9)) { clump('aether', x, y, 4, 900); ae++; } }
  for (let k = 0; k < 9; k++) { const x = mx + 5 + Math.floor(R() * (M - 10)), y = 5 + Math.floor(R() * (H - 10)); if (okLand(x, y)) clump(k % 2 ? 'gold' : 'ore', x, y, 4, 1200); }
  return { N, W, H, mx, terr, starts, res, animals };
}
