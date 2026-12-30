// Pure rules shared by the host simulation, network clients and the UI.
import { UNITS, BUILDINGS, TECHS, RACES, AGES, RES } from './data.js';

const TEAM_EFFS = {
  aurelian: { g: 'tributefee', v: -1 }, khazrin: { g: 'towerrng', v: 1 }, thalen: { g: 'gather_wood', m: 1.05 }, gorrak: { s: 'spd', c: ['inf'], m: 1.05 },
  nerai: { g: 'train_dock', m: 1.15 }, zephyri: { s: 'los', c: ['air'], v: 3 }, cogborn: { g: 'techtime', m: 1.1 }, umbran: { g: 'heal', m: 1.25 }, morrowen: { g: 'heal', m: 1.15 }, varkhul: { s: 'los', c: ['inf'], v: 2 }, sangrel: { g: 'relicgold', m: 1.15 }, drakhan: { g: 'bldhp', m: 1.05 },
};
/** The full moon is up for the last minute of every four, in matches with a werewolf realm. */
export const fullMoon = w => w.time % 240 >= 180 && w.players.some(p => p.race === 'varkhul' && !p.dead);
const cache = new WeakMap();
function entry(p) {
  const k = p.techs.length + '|' + p.age + '|' + (p.tb || []).join();
  let e = cache.get(p);
  if (!e || e.k !== k) {
    const list = [...RACES[p.race].effs];
    for (const id of p.techs) list.push(...TECHS[id].effs);
    for (const r of p.tb || []) list.push(TEAM_EFFS[r]);
    cache.set(p, e = { k, list, g: {}, u: {} });
  }
  return e;
}
/** Realm-wide modifier: returns {m, v}. */
export function gm(p, key) {
  const e = entry(p);
  if (!e.g[key]) { let m = 1, v = 0; for (const f of e.list) if (f.g === key && !f.c) { m *= f.m || 1; v += f.v || 0; } e.g[key] = { m, v }; }
  return e.g[key];
}
export function tierOf(p, line) {
  const u = UNITS[line];
  if (!p) return 0;
  if (u.autoTier) { let i = 0; u.tiers.forEach((t, j) => { if (t.age <= p.age) i = j; }); return i; }
  return p.tier[line] || 0;
}
export function unitStats(p, line) {
  const u = UNITS[line], ti = tierOf(p, line), key = line + ti, e = p && entry(p);
  if (e && e.u[key]) return e.u[key];
  const t = u.tiers[ti], cls = t.cls || u.cls;
  const s = { line, tier: ti, age: t.age, name: t.name, cls, dom: u.dom || 'land', hp: t.hp, atk: t.atk, rng: t.rng, rof: t.rof, am: t.am, ap: t.ap, spd: t.spd, los: u.los, proj: t.proj, splash: t.splash || 0, space: t.space || 0, cap: u.cap || 0, minr: u.minr || 0, only: u.only, ground: u.ground, bonus: { ...(u.bonus || {}), ...(u.bonusBy ? u.bonusBy(t.age) : {}), ...(t.bonus || {}) }, pop: u.meat ? 0 : (u.pop || 1 )};
  if (e) {
    const hit = f => f.s && (f.c === '*' || f.c.includes(cls) || f.c.includes(line));
    for (const f of e.list) if (hit(f) && f.v && !(f.s === 'atk' && !s.atk) && !(f.s === 'rng' && !s.rng)) s[f.s] += f.v;
    for (const f of e.list) if (hit(f) && f.m) s[f.s] *= f.m;
    s.hp = Math.round(s.hp);
  }
  s.rad = { inf: .28, arch: .28, vil: .25, monk: .28, cav: .42, veh: .6, siege: .6, ship: .85, air: .6, space: .9, trade: .5, animal: .3 }[cls];
  if (line === 'dreadstar') s.rad = 1.8;
  s.canAir = s.atk > 0 && !s.ground && !s.only && (s.rng >= 3 || s.dom === 'air');
  if (e) e.u[key] = s;
  return s;
}
const scale = (cost, m) => { const o = {}; for (const r in cost) { const v = Math.round(cost[r] * m); if (v) o[r] = v; } return o; };
export function unitCost(p, line) {
  const u = UNITS[line], s = unitStats(p, line); let m = 1;
  for (const f of entry(p).list) if (f.g === 'cost' && f.c && f.c.includes(s.cls)) m *= f.m;
  return scale(u.late && s.age >= 5 ? u.late : u.cost, m);
}
export const bldCost = (p, b) => BUILDINGS[b].cost;
export const techCost = (p, id) => scale(TECHS[id].cost, gm(p, 'techcost').m * (TECHS[id].up && TECHS[id].age < p.age ? .5 : 1));
export const ageCost = p => p.age + 1 < AGES.length ? scale(AGES[p.age + 1].cost, gm(p, 'agecost').m) : {};
export const canPay = (p, c) => RES.every(r => (c[r] || 0) <= p.res[r]);
export const pay = (p, c, k = 1) => { for (const r in c) p.res[r] -= c[r] * k; };

const AGEHP = [1, 1, 1.15, 1.35, 1.7, 2.2, 2.8, 3.5];
export const bldHp = (p, b) => Math.round(BUILDINGS[b].hp * (p ? AGEHP[p.age] * gm(p, 'bldhp').m : 1));
export const bldName = (p, b) => (p && p.age >= 4 ? BUILDINGS[b].late : BUILDINGS[b].name);
export const popOf = (p, b) => (BUILDINGS[b].pop || 0) * (b === 'house' && p.age >= 5 ? 2 : 1);
export function bldArms(p, b) {
  const k = BUILDINGS[b].arms; if (!k) return null;
  const a = p.age;
  return { atk: [5, 5, 6, 8, 14, 21, 31, 45][a] * [0, 1, 1.25, 2][k] + gm(p, 'toweratk').v, rng: [6, 6, 7, 7.5, 8, 9, 10, 11][a] + (k === 3 ? 1 : 0) + gm(p, 'towerrng').v, rof: 2 * gm(p, 'towerrof').m, proj: ['arrow', 'arrow', 'arrow', 'arrow', 'bullet', 'bullet', 'laser', 'pulse'][a], bonus: { air: a >= 4 ? 8 * (a - 3) : 0, ship: 4 + a * 2 }, splash: 0 };
}

export function techState(p, id) {
  const t = TECHS[id];
  if (t.race && t.race !== p.race) return 'no';
  if (p.techs.includes(id)) return 'done';
  if (p.busy && p.busy[id]) return 'busy';
  if (t.prev && !p.techs.includes(t.prev)) return 'prev';
  return t.age > p.age ? 'age' : 'ok';
}
/** Milestones of the current age: distinct finished building types plus technologies. */
export function milestones(w, p) {
  const got = new Set();
  for (const b of w.blds.values()) if (b.o === p.i && b.pr >= 1 && BUILDINGS[b.t].age === p.age && !BUILDINGS[b.t].wall && b.t !== 'farm' && b.t !== 'house' && b.t !== 'tower') got.add(b.t);
  for (const id of p.techs) if (TECHS[id].age === p.age) got.add(id);
  return got.size;
}

export const LAND = [1, 1, 1, 0, 1, 1, 0, 0], WATER = [0, 0, 0, 1, 1, 0, 0, 0], BUILDABLE = [1, 1, 1, 0, 0, 1, 0, 0];

/** Entity container with occupancy grids. The host's Sim and the client's mirror both extend it. */
export class World {
  constructor() { this.ents = new Map(); this.units = new Map(); this.blds = new Map(); this.ress = new Map(); this.players = []; this.time = 0; this.counts = []; this.asks = []; this.gridVer = 0; }
  setMap(m) {
    Object.assign(this, { N: m.N, W: m.W, H: m.H, mx: m.mx, terr: m.terr });
    const n = m.W * m.H; this.occ = new Int32Array(n); this.bocc = new Int32Array(n);
  }
  region(x) { return x < this.N ? 0 : x >= this.mx ? 1 : -1; }
  tiles(e, fn) {
    if (e.k === 'b') { const s = BUILDINGS[e.t].size; for (let y = e.ty; y < e.ty + s; y++) for (let x = e.tx; x < e.tx + s; x++) fn(y * this.W + x); }
    else if (e.k === 'r') fn(Math.floor(e.y) * this.W + Math.floor(e.x));
  }
  add(e) {
    this.ents.set(e.id, e);
    if (e.k === 'u') { this.units.set(e.id, e); return e; }
    (e.k === 'b' ? this.blds : this.ress).set(e.id, e); this.gridVer++;
    const solid = e.k === 'b' ? !BUILDINGS[e.t].flat : !['fish', 'relic', 'meat'].includes(e.t);
    this.tiles(e, i => { if (solid) this.occ[i] = e.id; if (e.t !== 'meat') this.bocc[i] = e.id; });
    return e;
  }
  del(e) {
    this.ents.delete(e.id);
    if (e.k === 'u') { this.units.delete(e.id); return; }
    (e.k === 'b' ? this.blds : this.ress).delete(e.id); this.gridVer++;
    this.tiles(e, i => { if (this.occ[i] === e.id) this.occ[i] = 0; if (this.bocc[i] === e.id) this.bocc[i] = 0; });
  }
  teamOf(o) { return o < 0 ? -1 : this.players[o].team; }
  st(a, b) { return this.dip.st[a][b]; }
  war(oa, ob) { if (oa < 0 || ob < 0) return false; const a = this.players[oa].team, b = this.players[ob].team; return a !== b && this.dip.st[a][b] === 1; }
  ally(oa, ob) { if (oa < 0 || ob < 0) return false; const a = this.players[oa].team, b = this.players[ob].team; return a === b || this.dip.st[a][b] === 2; }
  gateOpen(id, team) { const g = this.blds.get(id); if (!g || !BUILDINGS[g.t].gate || g.pr < 1) return false; const t = this.players[g.o].team; return t === team || this.dip.st[t][team] === 2 || (this.dip.tr[t][team] && this.dip.st[t][team] !== 1); }
  pass(x, y, dom, team) {
    if (x < 0 || y < 0 || x >= this.W || y >= this.H) return false;
    const i = Math.floor(y) * this.W + Math.floor(x), t = this.terr[i];
    if (dom === 'air') return t !== 7;
    if (!(dom === 'water' ? WATER : LAND)[t]) return false;
    const o = this.occ[i]; return !o || this.gateOpen(o, team);
  }
  canPlace(type, tx, ty) {
    const b = BUILDINGS[type], s = b.size; let shore = false;
    for (let y = ty; y < ty + s; y++) for (let x = tx; x < tx + s; x++) {
      if (x < 1 || y < 1 || x >= this.W - 1 || y >= this.H - 1) return false;
      const i = y * this.W + x, t = this.terr[i];
      if (this.bocc[i]) return false;
      if (b.water ? t !== 3 : !BUILDABLE[t]) return false;
      if (b.moon && t !== 5) return false;
      if (type === 'farm' && t === 5) return false;
    }
    if (b.water) {
      for (let k = -1; k <= s; k++) for (const [x, y] of [[tx + k, ty - 1], [tx + k, ty + s], [tx - 1, ty + k], [tx + s, ty + k]]) if (LAND[this.terr[y * this.W + x]]) shore = true;
      return shore;
    }
    return true;
  }
}
/** Rectangle an entity fills, for distance checks: [x0,y0,x1,y1]. */
export function rectOf(e) {
  if (e.k === 'b') { const s = BUILDINGS[e.t].size; return [e.tx, e.ty, e.tx + s, e.ty + s]; }
  if (e.k === 'r' && e.t !== 'fish' && e.t !== 'relic' && e.t !== 'meat') { const x = Math.floor(e.x), y = Math.floor(e.y); return [x, y, x + 1, y + 1]; }
  return [e.x, e.y, e.x, e.y];
}
export const rectDist = (x, y, r) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - y, 0, y - r[3]));

/** Lines a building can train for a realm right now or later. */
export function trainable(p, b) {
  const out = [];
  for (const id in UNITS) { const u = UNITS[id]; if ((u.at === b || (b === 'habitat' && id === 'villager')) && (!u.race || u.race === p.race)) out.push(id); }
  return out;
}
export const marketRate = (p, w, r) => { const base = w.market[r], fee = .3 + gm(p, 'mfee').v; return { buy: Math.round(base * (1 + fee)), sell: Math.round(base * (1 - fee)) }; };
