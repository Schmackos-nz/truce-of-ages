// Host-authoritative simulation. Runs at 10 ticks per game second, headless-safe (no DOM).
import { UNITS, BUILDINGS, TECHS, TECH_IDS, RACES, RACE_IDS, AGES, RES, isMil } from './data.js';
import { fullMoon, World, unitStats, unitCost, bldCost, techCost, ageCost, canPay, pay, bldHp, bldArms, bldName, popOf, gm, techState, milestones, rectOf, rectDist, marketRate, tierOf, LAND } from './rules.js';
import { makeMap, rng } from './mapgen.js';
import { Pathfinder } from './path.js';
import { Diplomacy } from './diplo.js';
import { AI } from './ai.js';

export const DT = .1;
const RATE = { berry: .42, farm: .44, meat: .48, tree: .52, gold: .44, ore: .44, fish: .6, aether: .4 };
export const YIELD = { berry: 'food', farm: 'food', meat: 'food', fish: 'food', tree: 'wood', gold: 'gold', ore: 'ore', aether: 'aether' };
const GKEY = { berry: 'gather_food', farm: 'gather_farm', meat: 'gather_food', fish: 'gather_fish', tree: 'gather_wood', gold: 'gather_gold', ore: 'gather_ore', aether: 'gather_aether' };
const START_RES = { low: [200, 200, 100, 200], standard: [300, 300, 150, 200], high: [1000, 1000, 700, 600], lavish: [4000, 4000, 3000, 3000] };
const PSPD = { hex: 9, fire: 8, arrow: 11, bullet: 26, shell: 13, stone: 7, bomb: 5, rocket: 10, laser: 40, pulse: 22 };
const near2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Sim extends World {
  constructor(opts, saved) {
    super();
    this.opts = opts; this.fx = []; this.tick = 0; this.nextId = 1; this.proj = []; this.over = null;
    if (saved) return this.load(saved);
    const n = opts.slots.length, m = makeMap({ seed: opts.seed, size: opts.size, type: opts.map, count: n });
    this.setMap(m); this.R = rng(opts.seed + 5); this.pf = new Pathfinder(this);
    this.market = { food: 100, wood: 100, ore: 130, aether: 420 };
    const sr = START_RES[opts.res] || START_RES.standard;
    let team = 1;
    opts.slots.forEach((s, i) => {
      const race = s.race === 'random' || !RACES[s.race] ? RACE_IDS[Math.floor(this.R() * RACE_IDS.length)] : s.race;
      const p = { i, name: s.name, race, color: s.color ?? i, team: s.human ? 0 : team++, human: !!s.human, lvl: s.lvl ?? 1, age: opts.age || 0, res: { food: sr[0], wood: sr[1], gold: sr[2], ore: sr[3], aether: 0 }, techs: [], tier: {}, busy: {}, pop: 0, cap: 0, relics: 0, dead: false, tb: [], mil: 0, score: 0, gather: 0, kills: 0, lost: 0, raz: 0, tradeInc: 0, start: m.starts[i], bell: 0 };
      if (!s.human) p.name = RACES[race].leader[Math.floor(this.R() * 3)];
      if (p.age) {
        for (let pass = 0; pass < 8; pass++) for (const id of TECH_IDS) { const t = TECHS[id]; if (t.age < p.age && !t.race && !p.techs.includes(id) && (!t.prev || p.techs.includes(t.prev))) p.techs.push(id); }
        for (const id of p.techs) if (TECHS[id].up) p.tier[TECHS[id].up[0]] = TECHS[id].up[1];
      }
      this.players.push(p);
    });
    for (const [t, x, y, amt] of m.res) this.add({ id: this.nextId++, k: 'r', t, x: x + .5, y: y + .5, amt });
    for (const [t, x, y] of m.animals) if (this.pass(x, y, 'land', -1)) this.spawn(t, -1, x, y);
    for (const p of this.players) {
      const [sx, sy] = p.start;
      this.makeBld('tc', p.i, sx - 2, sy - 2, true);
      const v = 4 + (p.age ? 4 : 0) + (p.lvl > 2 && !p.human ? 2 : 0);
      for (let k = 0; k < v; k++) this.spawn('villager', p.i, sx - 2.6 + k * .75, sy + 2.8);
      this.spawn('scout', p.i, sx + 3.2, sy);
      if (p.age > 1) for (let k = 0; k < 4; k++) this.spawn('infantry', p.i, sx - 2 + k * .8, sy - 3);
    }
    this.dipl = new Diplomacy(this); this.ai = new AI(this);
    this.dipl.init(); this.second();
  }
  // ------------------------------------------------------------ save / load
  save() { return { v: 1, opts: this.opts, map: { N: this.N, W: this.W, H: this.H, mx: this.mx, terr: [...this.terr].join('') }, time: this.time, tick: this.tick, nextId: this.nextId, players: this.players, dip: this.dip, counts: this.counts, asks: this.asks, market: this.market, proj: this.proj, over: this.over, aim: this.ai.mem, ents: [...this.ents.values()] }; }
  load(s) {
    s = JSON.parse(JSON.stringify(s)); s.map.terr = Uint8Array.from(s.map.terr, Number); this.setMap(s.map);
    for (const k of ['opts', 'time', 'tick', 'nextId', 'players', 'dip', 'counts', 'asks', 'market', 'proj', 'over']) this[k] = s[k];
    for (const e of s.ents) this.add(e);
    this.R = rng(this.tick + 1); this.pf = new Pathfinder(this); this.dipl = new Diplomacy(this); this.ai = new AI(this, s.aim); this.second();
  }
  // ------------------------------------------------------------ helpers
  emit(e) { this.fx.push(e); }
  msg(team, txt, c = '', x, y) { this.emit({ k: 'msg', to: team, txt, c, x, y }); }
  P(e) { return e.o < 0 ? null : this.players[e.o]; }
  stats(u) { return unitStats(this.P(u), u.t); }
  spawn(t, o, x, y) {
    const p = o < 0 ? null : this.players[o], s = unitStats(p, t);
    const u = { id: this.nextId++, k: 'u', t, o, x, y, f: this.R() * 6.28, hp: s.hp, mh: s.hp, a: 0, ord: null, oq: [], cd: 0, st: 0 };
    if (s.cap) u.gar = [];
    this.add(u); if (p) p.pop += s.pop; return u;
  }
  makeBld(t, o, tx, ty, done) {
    const b = BUILDINGS[t], p = this.players[o], hp = bldHp(p, t);
    const e = { id: this.nextId++, k: 'b', t, o, tx, ty, x: tx + b.size / 2, y: ty + b.size / 2, hp: done ? hp : Math.max(1, hp * .05), mh: hp, pr: done ? 1 : 0, q: [], gar: [], cd: 0, bw: 0, bn: 0 };
    if (t === 'farm') e.amt = 200 + gm(p, 'farmfood').v;
    if (t === 'beacon') e.ch = 0;
    this.add(e);
    if (!b.flat) for (const u of this.units.values()) if (!u.in && this.stats(u).dom !== 'air' && u.x > tx - .1 && u.y > ty - .1 && u.x < tx + b.size + .1 && u.y < ty + b.size + .1) { const q = this.freeNear(u.x, u.y, this.stats(u).dom, this.teamOf(u.o)); if (q) { u.x = q[0]; u.y = q[1]; u.path = null; } }
    return e;
  }
  freeNear(x, y, dom, team, max = 9) {
    for (let r = 0; r <= max; r++) { let b = null, bd = 1e9; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const X = Math.floor(x) + dx + .5, Y = Math.floor(y) + dy + .5; if (this.pass(X, Y, dom, team)) { const d = Math.hypot(X - x, Y - y); if (d < bd) { bd = d; b = [X, Y]; } } } if (b) return b; }
    return null;
  }
  setOrd(u, ord, queue) {
    if (queue && u.ord) { if (u.oq.length < 12) u.oq.push(ord); return; }
    if (u.ord && u.ord.k === 'gather') { const f = this.blds.get(u.ord.id); if (f && f.wk === u.id) f.wk = 0; }
    if (u.ord && u.ord.k === 'build') { const f = this.ents.get(u.ord.id); if (!f) u.bb = 0; }
    u.ord = ord; u.idl = 0; u.stay = 0; u.oq = []; u.path = null; u.tgt = 0; u.cv = 0; u.pw = 0; u.a = 0; u.home = null;
  }
  next(u) { u.path = null; u.tgt = 0; u.a = 0; u.ord = u.oq.shift() || null; u.home = null; }
  // ------------------------------------------------------------ main tick
  step() {
    if (this.over) return;
    this.tick++; this.time = this.tick * DT; this.budget = 26000;
    const cs = 4, hw = this.hw = Math.ceil(this.W / cs), h = this.hash = this.hash || new Map(); h.clear();
    for (const u of this.units.values()) { if (u.in) continue; const c = Math.floor(u.y / cs) * hw + Math.floor(u.x / cs); const l = h.get(c); if (l) l.push(u); else h.set(c, [u]); }
    this.projectiles();
    for (const u of [...this.units.values()]) if (this.units.has(u.id)) this.unit(u);
    for (const b of [...this.blds.values()]) if (this.blds.has(b.id)) this.building(b);
    if (this.tick % 10 === 0) this.second();
    if (this.tick % 10 === 5) this.dipl.second();
    for (const p of this.players) if (!p.human && !p.dead && this.tick % 10 === p.i % 10) this.ai.think(p);
  }
  *around(x, y, r) {
    const cs = 4, x0 = Math.max(0, Math.floor((x - r) / cs)), x1 = Math.min(this.hw - 1, Math.floor((x + r) / cs)), y0 = Math.max(0, Math.floor((y - r) / cs)), y1 = Math.floor((y + r) / cs);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const l = this.hash.get(cy * this.hw + cx); if (l) for (const u of l) if (!u.in && u.hp > 0) yield u; }
  }
  second() {
    const moon = fullMoon(this); if (moon && !this.moon) { this.msg(-1, 'The full moon rises. The werewolves are changing.', 'big'); this.emit({ k: 'howl' }); } this.moon = moon;
    for (const p of this.players) { p.pop = 0; p.cap = 0; p.mil = 0; p.vil = 0; p.idle = 0; p.relics = 0; }
    let relicsOut = 0;
    for (const u of this.units.values()) {
      if (u.relic) relicsOut++;
      if (u.o < 0) continue; const p = this.players[u.o], s = this.stats(u); p.pop += s.pop;
      if (u.t === 'villager') { p.vil++; if (!u.ord && !u.in) p.idle++; }
      if (isMil(s.cls) && s.atk) p.mil += (s.pop * 60 + s.hp * .4 + s.atk * 4) * (.5 + .5 * u.hp / s.hp) * (1 + s.age * .12);
      const rg = gm(p, 'regen').v + (this.moon && isMil(s.cls) && gm(p, 'moon').v ? 1 : 0); if (rg && u.hp < s.hp) u.hp = Math.min(s.hp, u.hp + rg * (1 + s.hp / 200));
    }
    for (const b of this.blds.values()) if (b.pr >= 1) { const p = this.players[b.o]; p.cap += popOf(p, b.t); if (b.relics) p.relics += b.relics; }
    let total = 0; for (const r of this.ress.values()) if (r.t === 'relic') total++;
    total += relicsOut;
    for (const p of this.players) {
      total += p.relics; p.cap = Math.min(p.cap, this.opts.pop); if (p.dead) continue;
      p.res.gold += p.relics * .5 * gm(p, 'relicgold').m;
      p.score = Math.round(p.gather / 10 + p.kills * 12 + p.raz * 25 + p.age * 150 + p.techs.length * 15 + p.mil / 20 + p.relics * 60);
      if (this.time > 5 && this.tick % 20 === 0) this.checkDead(p);
    }
    this.relicTotal = total;
    if (this.tick % 10 === 0) for (const r in this.market) { const base = { food: 100, wood: 100, ore: 130, aether: 420 }[r]; this.market[r] += (base - this.market[r]) * .0015; }
    if (this.time > 5) this.victory();
  }
  checkDead(p) {
    for (const b of this.blds.values()) if (b.o === p.i && !BUILDINGS[b.t].wall && b.t !== 'farm' && b.t !== 'house') return;
    for (const u of this.units.values()) if (u.o === p.i && (u.t === 'villager' || isMil(this.stats(u).cls)) && u.t !== 'fisher') { return; }
    this.eliminate(p, 'has fallen');
  }
  eliminate(p, how) {
    if (p.dead) return; p.dead = true;
    for (const e of [...this.ents.values()]) if (e.o === p.i) this.kill(e, null, true);
    this.msg(-1, `${p.name} of the ${RACES[p.race].name} ${how}.`, 'big'); this.emit({ k: 'horn' });
    this.asks = this.asks.filter(a => a.from !== p.i);
  }
  victory() {
    const alive = new Set(this.players.filter(p => !p.dead).map(p => p.team)), W = this.opts.win || {};
    const win = (team, kind) => { this.over = { team, kind, time: this.time }; this.emit({ k: 'over' }); };
    if (!alive.has(0) && this.players.some(p => p.team === 0)) { const best = [...alive].sort((a, b) => this.dipl.power(b) - this.dipl.power(a))[0]; return win(best ?? -1, 'conquest'); }
    if (alive.size === 1) return win([...alive][0], 'conquest');
    const want = [];
    if (W.wonder !== false) for (const b of this.blds.values()) if (b.t === 'wonder' && b.pr >= 1) want.push([this.teamOf(b.o), 'wonder', 600]);
    if (W.relic !== false && this.relicTotal > 2) for (const t of alive) { let r = 0; for (const p of this.players) if (p.team === t) r += p.relics; if (r >= this.relicTotal) want.push([t, 'relic', 600]); }
    if (W.concord !== false) { const l = [...alive]; if (l.every(a => l.every(b => a === b || this.dip.st[a][b] === 2)) && alive.has(0)) want.push([0, 'concord', 300]); }
    for (const [team, kind, dur] of want) if (!this.counts.some(c => c.team === team && c.kind === kind)) {
      this.counts.push({ team, kind, end: this.time + dur });
      const who = this.dipl.teamName(team);
      this.msg(-1, { wonder: `${who} completed a Wonder! It must fall within 10 minutes.`, relic: `${who} holds every relic. 10 minutes until victory.`, concord: 'Every living realm is allied. Keep the Concord for 5 minutes to win together.' }[kind], 'big'); this.emit({ k: 'horn' });
      if (kind === 'wonder') this.dipl.wonder(team);
    }
    this.counts = this.counts.filter(c => want.some(w => w[0] === c.team && w[1] === c.kind));
    for (const c of this.counts) if (this.time >= c.end) return win(c.team, c.kind);
    if (W.time && this.time >= W.time * 60) { let b = 0, bs = -1; for (const t of alive) { const s = Math.max(...this.players.filter(p => p.team === t).map(p => p.score)); if (s > bs) { bs = s; b = t; } } win(b, 'time'); }
  }
  // ------------------------------------------------------------ combat
  bonusOf(st, cls) { return st.bonus[cls] || 0; }
  damage(st, tgt) {
    if (tgt.k === 'b') {
      const p = this.players[tgt.o], a = p ? p.age : 0, soft = BUILDINGS[tgt.t].wall && tgt.t !== 'palisade' ? 1.5 : 1;
      const arm = !st.proj ? 1 + a * .5 : { arrow: 8, bullet: 5 + a, laser: 3 + a * .7, pulse: 3 + a * .7 }[st.proj] ?? 3;
      return Math.max(1, st.atk - arm * soft) + (st.bonus.bld || 0);
    }
    const s = this.stats(tgt), arm = !st.proj ? s.am : st.proj === 'laser' || st.proj === 'pulse' ? Math.min(s.am, s.ap) : s.ap;
    return Math.max(1, st.atk - arm) + this.bonusOf(st, s.cls);
  }
  canHit(st, tgt) {
    if (!st.atk) return false;
    if (tgt.k === 'b') return tgt.t !== 'farm' || true;
    if (st.only === 'bld') return false;
    const d = this.stats(tgt).dom; return d === 'air' ? st.canAir : true;
  }
  hurt(tgt, dmg, srcO, src) {
    if (tgt.hp <= 0 || !this.ents.has(tgt.id)) return;
    if (tgt.o >= 0) {
      const p = this.players[tgt.o];
      for (const b of p.sh || []) { const g = this.blds.get(b); if (g && g.pr >= 1 && Math.hypot(g.x - tgt.x, g.y - tgt.y) < 9) { dmg *= .6; if (this.R() < .3) this.emit({ k: 'shield', x: tgt.x, y: tgt.y }); break; } }
      if (srcO >= 0 && (!p.al || this.time - p.al > 12 || Math.hypot(p.ax - tgt.x, p.ay - tgt.y) > 25)) { p.al = this.time; p.ax = tgt.x; p.ay = tgt.y; this.emit({ k: 'alert', o: tgt.o, x: tgt.x, y: tgt.y, b: tgt.k === 'b' }); }
      p.hitBy = srcO; p.hitT = this.time; p.hx = tgt.x; p.hy = tgt.y;
    }
    if (src && src.k === 'u' && src.hp > 0) {
      if (src.t === 'uq_morrowen' && tgt.k === 'u') tgt.slow = this.tick + 30;
      const dr = src.o >= 0 && gm(this.players[src.o], 'drain').v, s = dr && this.stats(src); if (dr && (s.cls === 'inf' || s.cls === 'cav')) src.hp = Math.min(s.hp, src.hp + Math.min(dmg, tgt.hp) * dr);
    }
    tgt.hp -= dmg; tgt.ht = this.tick;
    if (tgt.hp <= 0) { this.kill(tgt, srcO); return; }
    if (tgt.k === 'u' && src && src.k === 'u' && !tgt.tgt && this.ents.has(src.id) && this.war(tgt.o, src.o)) {
      const s = this.stats(tgt); if (isMil(s.cls) && (!tgt.ord || tgt.ord.k === 'amove') && this.canHit(s, src) && tgt.st !== 1) { tgt.tgt = src.id; if (!tgt.home) tgt.home = [tgt.x, tgt.y]; }
    }
  }
  kill(e, by, quiet) {
    if (!this.ents.has(e.id)) return;
    e.hp = 0;
    if (e.gar) for (const id of [...e.gar]) { const u = this.ents.get(id); if (!u) continue; if (e.k === 'b' && !quiet) this.eject(e, u); else this.kill(u, by, true); }
    if (e.k === 'b' && e.relics) for (let i = 0; i < e.relics; i++) this.dropRelic(e.x, e.y);
    if (e.relic) this.dropRelic(e.x, e.y);
    if (e.k === 'b' && e.o >= 0) while (e.q.length) this.cancel(this.players[e.o], e, 0);
    if (e.k === 'b' && e.pr < 1 && !quiet && by == null) { const p = this.players[e.o]; pay(p, bldCost(p, e.t), -(1 - e.pr)); }
    const st = e.k === 'u' ? this.stats(e) : null;
    this.del(e); this.emit({ k: 'die', x: e.x, y: e.y, e: e.k, t: e.t, o: e.o, id: e.id, s: e.k === 'b' ? BUILDINGS[e.t].size : st.cls, air: st?.dom === 'air' });
    if (e.o >= 0) { const p = this.players[e.o]; if (e.k === 'b' && e.t === 'shield') this.shields(p); p.lost++; if (by >= 0 && by != null && by !== e.o) { const q = this.players[by]; if (e.k === 'b') q.raz++; else q.kills++; const pl = gm(q, 'plunder').v; if (pl) q.res.gold += pl; this.dipl.killed(q.team, p.team, e); } if (e.k === 'u') p.pop -= st.pop; }
  }
  dropRelic(x, y) { const q = this.freeNear(x, y, 'land', -1, 14) || [x, y]; this.add({ id: this.nextId++, k: 'r', t: 'relic', x: q[0], y: q[1], amt: 1 }); }
  shields(p) { p.sh = []; for (const b of this.blds.values()) if (b.o === p.i && b.t === 'shield' && b.pr >= 1) p.sh.push(b.id); }
  fire(src, st, tgt, n = 1) {
    const d = Math.hypot(tgt.x - src.x, tgt.y - src.y), fly = st.proj ? Math.max(.1, d / PSPD[st.proj]) : 0;
    if (this.moon && src.k === 'u' && gm(this.players[src.o], 'moon').v) n *= 1.3;
    const dmg = this.damage(st, tgt) * n;
    if (st.proj) {
      this.emit({ k: 'shot', p: st.proj, x: src.x, y: src.y, tx: tgt.x, ty: tgt.y, d: fly, s: src.id, g: tgt.id, big: st.splash > 1 ? 1 : 0 });
      this.proj.push({ at: this.time + fly, id: tgt.id, x: tgt.x, y: tgt.y, dmg, o: src.o, s: src.id, sp: st.splash, st: st.splash ? { atk: st.atk, proj: st.proj, bonus: st.bonus, canAir: st.canAir } : null });
    } else { this.emit({ k: 'hit', x: tgt.x, y: tgt.y, b: tgt.k === 'b' ? 1 : 0, s: src.id }); this.hurt(tgt, dmg, src.o, src); }
  }
  projectiles() {
    if (!this.proj.length) return; const keep = [];
    for (const p of this.proj) {
      if (p.at > this.time) { keep.push(p); continue; }
      const t = this.ents.get(p.id), src = this.ents.get(p.s) || null;
      if (p.sp) {
        const cx = t && near2(t, p) < 1.4 ? t.x : p.x, cy = t && near2(t, p) < 1.4 ? t.y : p.y;
        if (t && near2(t, { x: cx, y: cy }) < 3) this.hurt(t, p.dmg, p.o, src);
        for (const u of [...this.around(cx, cy, p.sp)]) if (u.id !== p.id && this.war(p.o, u.o)) { const d = Math.hypot(u.x - cx, u.y - cy); if (d < p.sp && (this.stats(u).dom !== 'air' || p.st.canAir)) this.hurt(u, this.damage(p.st, u) * (1 - .5 * d / p.sp), p.o, src); }
        this.emit({ k: 'boom', x: cx, y: cy, r: p.sp, p: p.st.proj });
      } else if (t && near2(t, p) < 3.5) this.hurt(t, p.dmg, p.o, src);
    }
    this.proj = keep;
  }
  strike(b, x, y) { // pulsar beacon
    b.ch = 0; this.emit({ k: 'strike', x, y });
    const o = b.o, st = { atk: 700, proj: 'pulse', bonus: { bld: 900 }, splash: 5 };
    for (const e of [...this.ents.values()]) if ((e.k === 'u' || e.k === 'b') && !e.in && this.war(o, e.o)) { const d = rectDist(x, y, rectOf(e)); if (d < 5) this.hurt(e, this.damage(st, e) * (1 - .1 * d), o, null); }
  }
  acquire(u, st, r) {
    let best = null, bs = 1e9;
    if (st.only !== 'bld') for (const v of this.around(u.x, u.y, r)) {
      if (!this.war(u.o, v.o)) continue; const d = near2(u, v); if (d > r || d < st.minr) continue; const vs = this.stats(v);
      if (vs.dom === 'air' && !st.canAir) continue;
      if (vs.dom === 'water' && st.dom === 'land' && st.rng < 3) continue;
      if (st.dom === 'water' && vs.dom === 'land' && st.rng < 3) continue;
      const s = d - (st.bonus[vs.cls] ? 2.5 : 0) + (isMil(vs.cls) ? 0 : 3); if (s < bs) { bs = s; best = v; }
    }
    if (!best || st.only === 'bld') { let bd = r; for (const b of this.blds.values()) if (this.war(u.o, b.o)) { const d = rectDist(u.x, u.y, rectOf(b)) + (BUILDINGS[b.t].wall ? 6 : 0); if (d < bd) { bd = d; best = b; } } }
    return best;
  }
  // ------------------------------------------------------------ movement
  /** 1 arrived within r of rect, 0 travelling, -1 cannot get there. */
  approach(u, st, rect, r) {
    const d = rectDist(u.x, u.y, rect), gx = (rect[0] + rect[2]) / 2, gy = (rect[1] + rect[3]) / 2, rg = this.region(u.x), rt = this.region(gx);
    if (d <= r + .02 && rg === rt) { u.path = null; return 1; }
    if (rg !== rt) {
      if (st.dom === 'air' && st.space && rt >= 0) { u.in = -1; u.tr = [this.time + 5, gx + (this.R() - .5) * 5, gy + (this.R() - .5) * 5]; u.path = null; this.emit({ k: 'launch', x: u.x, y: u.y, o: u.o, t: u.t }); return 0; }
      return -1;
    }
    if (st.dom === 'air') { const L = Math.hypot(gx - u.x, gy - u.y), s = Math.min(st.spd * DT, L); u.f = Math.atan2(gx - u.x, gy - u.y); u.x += (gx - u.x) / L * s; u.y += (gy - u.y) / L * s; u.a = 1; return 0; }
    if (!u.path || Math.hypot(u.gx - gx, u.gy - gy) > .7 + d * .12) {
      if (this.tick < (u.pw || 0) || this.budget <= 0) return 0;
      const res = this.pf.find(st.dom, this.teamOf(u.o), u.x, u.y, rect, Math.max(r, .88), this.pf.compAt(st.dom, u.x, u.y) === this.pf.compNear(st.dom, gx, gy, Math.ceil(r) + 1) ? 9000 : 1500);
      this.budget -= res.n; u.path = res.path; u.pi = 0; u.pok = res.ok; u.gx = gx; u.gy = gy; u.pw = this.tick + 8;
      if (res.ok && rect[0] === rect[2] && r < .5) u.path.push(gx, gy);
    }
    let left = st.spd * DT * (u.slow > this.tick ? .6 : 1) * (this.moon && isMil(st.cls) && u.o >= 0 && gm(this.players[u.o], 'moon').v ? 1.12 : 1);
    while (left > 1e-4 && u.pi < u.path.length) {
      const wx = u.path[u.pi], wy = u.path[u.pi + 1], L = Math.hypot(wx - u.x, wy - u.y);
      if (L < .12) { u.pi += 2; continue; }
      const s = Math.min(left, L), nx = u.x + (wx - u.x) / L * s, ny = u.y + (wy - u.y) / L * s;
      if ((Math.floor(nx) !== Math.floor(u.x) || Math.floor(ny) !== Math.floor(u.y)) && !this.pass(nx, ny, st.dom, this.teamOf(u.o)) && this.pass(u.x, u.y, st.dom, this.teamOf(u.o))) { u.path = null; u.pw = this.tick + 3; return 0; }
      u.f = Math.atan2(wx - u.x, wy - u.y); u.x = nx; u.y = ny; left -= s; u.a = 1;
      if (rectDist(u.x, u.y, rect) <= r) { u.path = null; return 1; }
    }
    if (u.pi >= u.path.length) { const ok = u.pok; u.path = null; u.pw = this.tick + 12; if (!ok) return -1; if (rectDist(u.x, u.y, rect) <= r + .75) return 1; }
    return 0;
  }
  separate(u, st, rect) { // rect: a working unit may shuffle but must stay within reach of it
    let px = 0, py = 0;
    for (const v of this.around(u.x, u.y, st.rad + 1)) {
      if (v === u || v.o < 0) continue; const vs = this.stats(v); if (vs.dom !== st.dom) continue;
      const dx = u.x - v.x, dy = u.y - v.y, m = (st.rad + vs.rad) * .92, d = Math.hypot(dx, dy); if (d >= m) continue;
      const k = (m - d) / m * .5, a = d > .01 ? 0 : u.id * 2.4; px += (d > .01 ? dx / d : Math.cos(a)) * k; py += (d > .01 ? dy / d : Math.sin(a)) * k;
    }
    if (px || py) { const l = Math.hypot(px, py), s = Math.min(l, 1) * .13 / l, nx = u.x + px * s, ny = u.y + py * s; if (this.pass(nx, ny, st.dom, this.teamOf(u.o)) && this.region(nx) === this.region(u.x) && (!rect || rectDist(nx, ny, rect) <= .88)) { u.x = nx; u.y = ny; } }
  }
  // ------------------------------------------------------------ units
  unit(u) {
    const st = this.stats(u);
    if (u.mh !== st.hp) { u.hp = Math.min(st.hp, u.hp * st.hp / u.mh); u.mh = st.hp; }
    if (u.cd > 0) u.cd -= DT;
    if (u.in) {
      if (u.in === -1 && this.time >= u.tr[0]) { u.in = 0; const lo = this.region(u.tr[1]) ? this.mx + .5 : .5, hi = this.region(u.tr[1]) ? this.W - .5 : this.N - .5; u.x = Math.min(hi, Math.max(lo, u.tr[1])); u.y = Math.min(this.H - .5, Math.max(.5, u.tr[2])); u.tr = null; this.emit({ k: 'land', x: u.x, y: u.y }); }
      else if (u.in > 0) { const c = this.ents.get(u.in); if (!c) { u.in = 0; return; } u.x = c.x; u.y = c.y; if (c.k === 'b' && u.hp < st.hp) u.hp = Math.min(st.hp, u.hp + st.hp * .001); }
      return;
    }
    u.a = 0;
    if (u.o < 0) return this.animal(u, st);
    const o = u.ord;
    if (!o) this.idle(u, st); else this.order(u, st, o);
    if (this.units.has(u.id) && !u.in && (this.tick + u.id) % 2 === 0) { const wk = o && o.k === 'gather' && u.a === 2 ? this.ents.get(o.id) : null; if (!wk) this.separate(u, st); else if (wk.t !== 'farm' && wk.t !== 'fish') this.separate(u, st, rectOf(wk)); }
  }
  animal(u, st) {
    if ((this.tick + u.id * 7) % 20 === 0) {
      if (u.t === 'sheep') for (const v of this.around(u.x, u.y, 3.5)) if (v.o >= 0 && !this.players[v.o].dead) { u.o = v.o; this.emit({ k: 'baa', x: u.x, y: u.y, o: v.o }); return; }
      if (this.R() < .12) { const a = this.R() * 6.28, d = 1 + this.R() * 2; const x = u.x + Math.cos(a) * d, y = u.y + Math.sin(a) * d; if (this.pass(x, y, 'land', -1)) u.wp = [x, y]; }
    }
    if (u.wp) { const d = Math.hypot(u.wp[0] - u.x, u.wp[1] - u.y); if (d < .2) u.wp = null; else { const s = .5 * DT, nx = u.x + (u.wp[0] - u.x) / d * s, ny = u.y + (u.wp[1] - u.y) / d * s; if (this.pass(nx, ny, 'land', -1)) { u.f = Math.atan2(nx - u.x, ny - u.y); u.x = nx; u.y = ny; u.a = 1; } else u.wp = null; } }
  }
  fight(u, st, t) { // returns false when the target is lost or unreachable
    if (!t || t.hp <= 0 || t.in || !this.ents.has(t.id) || !this.war(u.o, t.o) || !this.canHit(st, t)) return false;
    const rect = rectOf(t), rad = t.k === 'u' ? this.stats(t).rad : 0, reach = st.rng ? st.rng + rad : t.k === 'u' ? st.rad + rad + .3 : st.rad + .75, d = rectDist(u.x, u.y, rect);
    if (d > reach || (st.dom === 'air' && this.region(u.x) !== this.region(t.x))) {
      if (u.st === 1 && !u.ord) return false;
      const r = this.approach(u, st, rect, reach * (st.rng ? .96 : 1)); if (r < 0) return this.breach(u, st); if (r === 0) return true;
    }
    if (st.minr && d < st.minr && t.k === 'u') return false;
    u.f = Math.atan2(t.x - u.x, t.y - u.y); u.a = 2; u.path = null;
    if (u.cd <= 0) { u.cd = st.rof; this.fire(u, st, t); }
    return true;
  }
  breach(u, st) { // path is walled off: chew through the nearest hostile building
    let b = null, bd = 7 + st.rng; if (st.dom === 'land') for (const e of this.blds.values()) if (this.war(u.o, e.o) && e.t !== 'farm') { const d = rectDist(u.x, u.y, rectOf(e)); if (d < bd) { bd = d; b = e; } }
    if (!b || bd > (st.rng || 1.3) + 1) return false;
    u.tgt = b.id; return true;
  }
  /** Villagers and fishers of human players look for work after standing idle. Stop (u.stay) or the setting (p.noauto) keeps them put. */
  selfWork(u) {
    const p = this.P(u); if (!p.human || p.noauto || u.stay || p.bell) return; u.idl = (u.idl || 0) + DT; if (u.idl < 12) return; u.idl = 8;
    const go = (ord, e) => { this.setOrd(u, ord); this.emit({ k: 'auto', o: u.o, id: e.id, u: u.id, x: e.x, y: e.y }); };
    if (u.t === 'fisher') { const f = this.resNear(u.x, u.y, ['fish'], 24); if (f && this.dropFor(u, 'food')) go({ k: 'gather', id: f.id, t: 'fish' }, f); return; }
    const c = this.pf.compAt('land', u.x, u.y); let site = null, sd = 18; for (const b of this.blds.values()) if (b.o === u.o && b.pr < 1 && this.region(b.x) === this.region(u.x)) { const d = near2(b, u); if (d < sd) { sd = d; site = b; } }
    if (site) return go({ k: 'build', id: site.id }, site);
    // nobody wanders into a neighbour's town: that would sour relations
    const foreign = e => { for (const b of this.blds.values()) if (!this.ally(u.o, b.o) && near2(b, e) < 12) return true; return false; };
    let best = null, bs = 1e9; const consider = (e, t, res) => { const d = near2(e, u), h = this.dropFor(u, res); if (!h || d > 24) return; const s = d + near2(e, h) * 1.5 + p.res[res] / 25 - (u.ca > 1 && u.cr === res ? 20 : 0); if (s < bs && !foreign(e)) { bs = s; best = [e, t]; } };
    const near = {}; for (const e of this.ress.values()) { if (!YIELD[e.t] || e.t === 'fish') continue; const d = near2(e, u); if (d < 24 && (!near[e.t] || d < near[e.t][1]) && this.pf.compAt('land', e.x, e.y) === c) near[e.t] = [e, d]; } for (const t in near) consider(near[t][0], t, YIELD[t]);
    for (const v of this.around(u.x, u.y, 14)) if (UNITS[v.t].meat && v.o === u.o) consider(v, 'meat', 'food'); const f = this.farmFor(u, u.x, u.y); if (f) consider(f, 'farm', 'food');
    if (best) go({ k: 'gather', id: best[0].id, t: best[1] }, best[0]);
  }
  idle(u, st) {
    if (u.t === 'villager' || u.t === 'fisher') return this.selfWork(u);
    if (u.t === 'monk') return this.healer(u, st);
    if (!st.atk || !isMil(st.cls)) { return; }
    let t = u.tgt && this.ents.get(u.tgt);
    if (t) { if (u.home && Math.hypot(u.home[0] - u.x, u.home[1] - u.y) > 12) t = null; else if (this.fight(u, st, t)) return; u.tgt = 0; }
    if ((this.tick + u.id) % 5 === 0) { const r = u.st === 1 ? Math.max(st.rng, 1.4) : Math.max(st.rng + 1, Math.min(st.los, 7)); const n = this.acquire(u, st, r); if (n && (n.k === 'u' || st.only === 'bld' || rectDist(u.x, u.y, rectOf(n)) <= st.rng)) { u.tgt = n.id; if (!u.home) u.home = [u.x, u.y]; return; } }
    if (u.home) { if (Math.hypot(u.home[0] - u.x, u.home[1] - u.y) < .8 || this.approach(u, st, [...u.home, ...u.home], .4)) u.home = null; }
  }
  healer(u, st) {
    if ((this.tick + u.id) % 5 === 0) { let b = null, m = 1; for (const v of this.around(u.x, u.y, 7)) if (v !== u && this.ally(u.o, v.o)) { const s = this.stats(v); if (['inf', 'arch', 'cav', 'vil', 'monk'].includes(s.cls) && v.hp / s.hp < m - .01) { m = v.hp / s.hp; b = v; } } u.tgt = b ? b.id : 0; }
    const t = u.tgt && this.ents.get(u.tgt); if (t && !t.in && near2(t, u) < 7.5) { u.a = 2; u.f = Math.atan2(t.x - u.x, t.y - u.y); t.hp = Math.min(this.stats(t).hp, t.hp + 2.6 * (1 + st.age * .25) * DT * gm(this.P(u), 'heal').m); if (this.tick % 10 === 0) this.emit({ k: 'heal', x: t.x, y: t.y }); }
  }
  order(u, st, o) {
    const pt = o.x != null ? [o.x, o.y, o.x, o.y] : null, e = o.id ? this.ents.get(o.id) : null;
    switch (o.k) {
      case 'move': if (this.approach(u, st, pt, .25)) this.next(u); return;
      case 'amove': case 'patrol': {
        const t = u.tgt && this.ents.get(u.tgt);
        if (t) { if (this.fight(u, st, t)) return; u.tgt = 0; }
        if ((this.tick + u.id) % 4 === 0) { const n = this.acquire(u, st, Math.max(st.rng + 1.5, Math.min(st.los, 8))); if (n) { u.tgt = n.id; return; } }
        const r = this.approach(u, st, pt, 1); if (r === 1) { if (o.k === 'patrol') { const a = [o.x, o.y]; o.x = o.fx; o.y = o.fy; o.fx = a[0]; o.fy = a[1]; } else this.next(u); }
        else if (r < 0 && !this.breach(u, st)) { o.f = (o.f || 0) + 1; if (o.f > 2) this.next(u); }
        return;
      }
      case 'attack': { const w = u.tgt && this.ents.get(u.tgt); if (w && w !== e) { if (this.fight(u, st, w)) return; u.tgt = 0; } if (!this.fight(u, st, e)) this.next(u); return; }
      case 'explore': { if (!pt || this.approach(u, st, pt, 2)) { o.n = (o.n || 0) + 1; const s = this.players[u.o].start, a = o.n * 2.4 + u.id, r = Math.min(this.N * .75, 9 + o.n * 1.9); o.x = Math.min(this.N - 3, Math.max(2, s[0] + Math.cos(a) * r)); o.y = Math.min(this.H - 3, Math.max(2, s[1] + Math.sin(a) * r)); u.path = null; if (o.n > 70) this.next(u); } return; }
      case 'gather': return this.gather(u, st, o, e);
      case 'drop': { if (!e || !u.ca) return this.next(u); const r = this.approach(u, st, rectOf(e), .95); if (r === 1) { this.deposit(u); this.next(u); } else if (r < 0) this.next(u); return; }
      case 'build': return this.build(u, st, o, e);
      case 'enter': {
        if (!e || e.hp <= 0) return this.next(u); const r = this.approach(u, st, rectOf(e), e.k === 'u' ? this.stats(e).rad + 1.3 : .95); if (r < 0) return this.next(u); if (!r) return;
        if (u.relic && e.t === 'monastery' && e.o === u.o) { u.relic = 0; e.relics = (e.relics || 0) + 1; this.msg(-1, `${this.P(u).name} secured a relic.`, '', e.x, e.y); return this.next(u); }
        if (this.canEnter(e, u)) { e.gar.push(u.id); u.in = e.id; u.ord = null; u.oq = []; u.path = null; u.tgt = 0; u.wait = o.back || null; } else this.next(u);
        return;
      }
      case 'unload': { const r = this.approach(u, st, pt, st.dom === 'air' ? .4 : 2.2); if (r === 0) return; this.unload(u, o.x, o.y); this.next(u); return; }
      case 'convert': {
        if (!e || e.k !== 'u' || !this.war(u.o, e.o) || e.in || ['veh', 'siege', 'ship', 'air', 'space', 'trade'].includes(this.stats(e).cls)) return this.next(u);
        const r = this.approach(u, st, rectOf(e), st.rng); if (r < 0) return this.next(u); if (!r) return;
        u.f = Math.atan2(e.x - u.x, e.y - u.y); u.a = 2; if (u.cd > 0) return;
        u.cv = (u.cv || 0) + DT * gm(this.P(u), 'convert').m; if (this.tick % 10 === 0) this.emit({ k: 'heal', x: e.x, y: e.y, c: 1 });
        if (u.cv > 5 && this.R() < .06) { const was = this.players[e.o]; was.lost++; this.setOrd(e, null); e.o = u.o; u.cv = 0; u.cd = 25; this.emit({ k: 'convert', x: e.x, y: e.y }); this.next(u); }
        return;
      }
      case 'relic': { if (!e || u.relic) return this.next(u); const r = this.approach(u, st, rectOf(e), 1); if (r === 1) { this.del(e); u.relic = 1; this.next(u); let m = null, d = 1e9; for (const b of this.blds.values()) if (b.o === u.o && b.t === 'monastery' && b.pr >= 1 && near2(b, u) < d) { d = near2(b, u); m = b; } if (m) this.setOrd(u, { k: 'enter', id: m.id }); } else if (r < 0) this.next(u); return; }
      case 'trade': {
        const h = this.blds.get(o.h); if (!e || !h || this.war(u.o, e.o)) return this.next(u);
        const t = o.b ? h : e, r = this.approach(u, st, rectOf(t), 1.1); if (r < 0) return this.next(u); if (!r) return;
        if (o.b) { const p = this.P(u), g = Math.hypot(h.x - e.x, h.y - e.y) * .85 * gm(p, 'trade').m * (this.dip.tr[p.team][this.teamOf(e.o)] ? 1.25 : 1); p.res.gold += g; p.tradeInc += g; const q = this.players[e.o]; q.res.gold += g * .2; this.emit({ k: 'coin', x: u.x, y: u.y, v: Math.round(g), o: u.o }); if (q.team !== p.team) this.dipl.traded(p.team, q.team); }
        o.b = o.b ? 0 : 1; u.path = null; return;
      }
      case 'follow': { if (!e) return this.next(u); this.approach(u, st, rectOf(e), 2); return; }
      default: this.next(u);
    }
  }
  canEnter(e, u) {
    if (!e.gar || !this.ally(e.o, u.o)) return false; const s = this.stats(u);
    if (e.k === 'u') { const c = this.stats(e); return c.cap > e.gar.length && s.dom === 'land'; }
    const g = BUILDINGS[e.t].gar; if (!g || e.pr < 1 || e.gar.length >= g || s.dom !== 'land') return false;
    return e.t === 'tower' ? ['inf', 'arch', 'vil', 'monk'].includes(s.cls) : !['siege', 'veh', 'trade'].includes(s.cls);
  }
  eject(c, u) {
    const i = c.gar.indexOf(u.id); if (i >= 0) c.gar.splice(i, 1);
    const q = this.freeNear(c.x + (this.R() - .5) * 2, c.y + (c.k === 'b' ? BUILDINGS[c.t].size / 2 + .5 : 0), 'land', this.teamOf(u.o), 7) || [c.x, c.y];
    u.in = 0; u.x = q[0]; u.y = q[1]; u.path = null; if (u.wait) { u.ord = u.wait; u.wait = null; }
  }
  unload(c, x, y) {
    for (const id of [...c.gar]) {
      const u = this.units.get(id); if (!u) { c.gar.splice(c.gar.indexOf(id), 1); continue; }
      const q = this.freeNear(x + (this.R() - .5) * 2, y + (this.R() - .5) * 2, 'land', this.teamOf(u.o), 4); if (!q || Math.hypot(q[0] - c.x, q[1] - c.y) > 7) return;
      c.gar.splice(c.gar.indexOf(id), 1); u.in = 0; u.x = q[0]; u.y = q[1]; u.path = null; u.ord = null;
    }
  }
  // ------------------------------------------------------------ economy
  dropFor(u, res) { let b = null, bd = 1e9; for (const e of this.blds.values()) if (e.o === u.o && e.pr >= 1 && BUILDINGS[e.t].drop?.includes(res) && this.region(e.x) === this.region(u.x) && (u.t === 'fisher') === (e.t === 'dock')) { const d = near2(e, u); if (d < bd) { bd = d; b = e; } } return b; }
  deposit(u) { const p = this.P(u); p.res[u.cr] += u.ca; p.gather += u.ca; u.ca = 0; }
  farmFor(u, x, y) { let b = null, bd = 14; for (const e of this.blds.values()) if (e.o === u.o && e.t === 'farm' && e.pr >= 1 && (!e.wk || e.wk === u.id || !this.units.has(e.wk) || this.units.get(e.wk).ord?.id !== e.id)) { const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; b = e; } } return b; }
  resNear(x, y, kinds, r, u) { let b = null, bd = r; const c = u && this.stats(u).dom === 'land' ? this.pf.compAt('land', u.x, u.y) : 0; for (const e of this.ress.values()) if (kinds.includes(e.t)) { const d = Math.hypot(e.x - x, e.y - y); if (d < bd && (!c || this.pf.compAt('land', e.x, e.y) === c)) { bd = d; b = e; } } return b; }
  gather(u, st, o, e) {
    const p = this.P(u);
    if (o.ret) {
      let d = this.blds.get(o.d); if (!d || d.o !== u.o) { d = this.dropFor(u, u.cr); if (!d) { u.a = 0; return; } o.d = d.id; u.path = null; }
      const r = this.approach(u, st, rectOf(d), u.t === 'fisher' ? 1.3 : .95); if (r < 0) { o.d = 0; o.nf = (o.nf || 0) + 1; if (o.nf > 4) this.next(u); return; }
      if (r) { this.deposit(u); o.ret = 0; o.d = 0; o.nf = 0; u.path = null; if (u.oq.length) this.next(u); }
      return;
    }
    // livestock must be butchered first
    if (e && e.k === 'u' && UNITS[e.t].meat) { if (e.o >= 0 && e.o !== u.o) return this.next(u); const r = this.approach(u, st, rectOf(e), .9); if (r < 0) return this.next(u); if (r) { this.del(e); const m = this.add({ id: this.nextId++, k: 'r', t: 'meat', x: e.x, y: e.y, amt: UNITS[e.t].meat, an: e.t }); o.id = m.id; } return; }
    const farm = e && e.k === 'b' && e.t === 'farm';
    if (e && !farm && e.k !== 'r') return this.next(u);
    if (!e || (farm && (e.o !== u.o || (e.wk && e.wk !== u.id && this.units.has(e.wk) && this.units.get(e.wk).ord?.id === e.id)))) {
      const kind = o.t || (farm ? 'farm' : null), x = o.lx ?? u.x, y = o.ly ?? u.y; let n = null;
      if (kind === 'farm') n = this.farmFor(u, x, y);
      else if (kind === 'meat') { n = this.resNear(x, y, ['meat'], 8, u); if (!n) for (const v of this.around(x, y, 10)) if (UNITS[v.t].meat && (v.o === u.o || v.o < 0)) { n = v; break; } if (!n) n = this.resNear(x, y, ['berry'], 12, u) || this.farmFor(u, x, y); }
      else if (kind) n = this.resNear(x, y, [kind], 11, u) || (kind === 'berry' ? this.farmFor(u, x, y) : null);
      if (n) { o.id = n.id; o.t = n.k === 'b' ? 'farm' : n.k === 'u' ? 'meat' : n.t; u.path = null; return; }
      if (u.ca > 0 && !o.end) { o.ret = 1; o.end = 1; return; }
      return this.next(u);
    }
    const kind = farm ? 'farm' : e.t, res = YIELD[kind]; if (!res || (kind === 'fish') !== (u.t === 'fisher')) return this.next(u);
    o.t = kind; o.lx = e.x; o.ly = e.y; if (farm) e.wk = u.id;
    const cap = 10 + gm(p, 'carry').v + (u.t === 'fisher' ? 5 : 0);
    if (u.cr === res && u.ca >= cap) { o.ret = 1; u.path = null; return; }
    const r = farm ? this.approach(u, st, [e.x - 1, e.y - 1, e.x + 1, e.y + 1], .2) : this.approach(u, st, rectOf(e), kind === 'fish' ? 1.1 : .9);
    if (r < 0) { o.nf = (o.nf || 0) + 1; if (o.nf > 3) this.next(u); else { const n = [...this.ress.values()].filter(q => q.t === kind && q !== e && near2(q, e) < 7); if (n.length) o.id = n[Math.floor(this.R() * n.length)].id; } return; }
    if (!r) return;
    if (u.cr !== res) { u.cr = res; u.ca = 0; }
    u.a = 2; if (!farm) u.f = Math.atan2(e.x - u.x, e.y - u.y);
    else { // farmers work their way round the field
      const j = Math.floor((this.tick + u.id * 37) / 70) + u.id, gx = e.x + ((j * 7) % 5 - 2) * .5, gy = e.y + ((j * 11) % 5 - 2) * .5, dx = gx - u.x, dy = gy - u.y, d = Math.hypot(dx, dy); if (d > .12) { const s = Math.min(d, st.spd * .4 * DT); u.x += dx / d * s; u.y += dy / d * s; u.f = Math.atan2(dx, dy); u.a = 1; }
    }
    const n = Math.min(e.amt, RATE[kind] * DT * gm(p, GKEY[kind]).m * (p.human ? 1 : [.75, 1, 1.25, 1.6][p.lvl]), cap - u.ca + .001);
    u.ca += n; e.amt -= n;
    if (e.amt <= .01) { if (farm) { if (p.res.wood >= 40) { p.res.wood -= 40; e.amt = 200 + gm(p, 'farmfood').v; } else e.amt = .02; } else { this.del(e); this.emit({ k: 'gone', t: e.t, x: e.x, y: e.y }); } }
  }
  build(u, st, o, e) {
    if (!e || !this.ally(e.o, u.o)) { u.bb = 0; return this.afterBuild(u, o); }
    const full = e.k === 'b' ? e.mh : this.stats(e).hp;
    if (e.k === 'b' ? e.pr >= 1 && e.hp >= full : e.hp >= full || ['inf', 'arch', 'cav', 'vil', 'monk', 'animal'].includes(this.stats(e).cls)) return this.afterBuild(u, o, e);
    const r = this.approach(u, st, rectOf(e), e.k === 'u' ? 1.4 : e.t === 'dock' ? 1.8 : .95); if (r < 0) { o.nf = (o.nf || 0) + 1; if (o.nf > 3) this.next(u); return; } if (!r) return;
    u.a = 2; u.f = Math.atan2(e.x - u.x, e.y - u.y); const p = this.P(u), sp = gm(p, 'build').m;
    if (e.k === 'b' && e.pr < 1) { e.bn++; const d = DT / BUILDINGS[e.t].time * sp * 3 / ((e.bw || 1) + 2); e.pr += d; e.hp = Math.min(full, e.hp + full * d * .96); if (e.pr >= 1) { e.pr = 1; e.hp = Math.max(e.hp, full * .98); this.built(e); this.afterBuild(u, o, e); } }
    else { const h = full * .012 * DT * sp * (e.k === 'u' ? 1.6 : 1); if (p.res.wood < 1) return this.next(u); p.res.wood -= h / full * 40; e.hp = Math.min(full, e.hp + h); }
  }
  built(e) {
    const p = this.players[e.o]; if (e.t === 'shield') this.shields(p); this.emit({ k: 'built', o: e.o, t: e.t, x: e.x, y: e.y });
    if (e.t === 'tc' || e.t === 'castle') this.dipl.expansion(e);
  }
  afterBuild(u, o, e) {
    if (u.oq.length) return this.next(u);
    let n = null, bd = 12; for (const b of this.blds.values()) if (b.o === u.o && b.pr < 1) { const d = near2(b, u); if (d < bd) { bd = d; n = b; } }
    if (n) return this.setOrd(u, { k: 'build', id: n.id, back: o.back });
    if (e && e.o === u.o && e.k === 'b') {
      if (e.t === 'farm') { const f = this.farmFor(u, e.x, e.y); if (f) return this.setOrd(u, { k: 'gather', id: f.id, t: 'farm' }); }
      const kinds = { lumber: ['tree'], mining: ['gold', 'ore', 'aether'], mill: ['berry'], habitat: ['aether'] }[e.t]; if (kinds) { const r = this.resNear(e.x, e.y, kinds, 9, u); if (r) return this.setOrd(u, { k: 'gather', id: r.id, t: r.t }); }
    }
    if (o.back) { const b = o.back; return this.setOrd(u, { ...b, ret: 0 }); }
    this.next(u);
  }
  // ------------------------------------------------------------ buildings
  building(b) {
    const p = this.players[b.o], mh = bldHp(p, b.t); if (mh !== b.mh) { b.hp *= mh / b.mh; b.mh = mh; }
    b.bw = b.bn; b.bn = 0; if (b.pr < 1) return;
    if (b.cd > 0) b.cd -= DT;
    const arms = bldArms(p, b.t);
    if (arms && b.cd <= 0 && (this.tick + b.id) % 3 === 0) {
      let t = b.tg && this.units.get(b.tg); const half = BUILDINGS[b.t].size / 2;
      if (!t || t.in || near2(t, b) > arms.rng + half || !this.war(b.o, t.o)) { t = null; let bd = arms.rng + half; for (const v of this.around(b.x, b.y, bd)) if (this.war(b.o, v.o)) { const d = near2(v, b); if (d < bd) { bd = d; t = v; } } b.tg = t ? t.id : 0; }
      if (t) { let n = b.t === 'castle' ? 3 : 1; for (const id of b.gar) { const g = this.units.get(id); if (g && ['vil', 'arch', 'inf'].includes(this.stats(g).cls)) n += .5; } if (b.t === 'tc' && !b.gar.length) n = .8; b.cd = arms.rof; this.fire(b, arms, t, Math.min(n, 9)); }
    }
    if (b.ch != null && b.ch < 180) b.ch = Math.min(180, b.ch + DT);
    const q = b.q[0]; if (!q) return;
    if (q.k === 'u') {
      if (q.t > 0) q.t -= DT * gm(p, 'train_' + b.t).m * (p.human ? 1 : [.8, 1, 1.15, 1.35][p.lvl]);
      if (q.t <= 0) {
        const s = unitStats(p, q.id); if (p.pop + s.pop > p.cap) { q.t = 0; b.hold = 1; return; } b.hold = 0;
        const half = BUILDINGS[b.t].size / 2, ra = b.ral ? Math.atan2(b.ral.y - b.y, b.ral.x - b.x) : Math.PI / 2, pos = s.dom === 'air' ? [b.x, b.y] : this.freeNear(b.x + Math.cos(ra) * (half + .6), b.y + Math.sin(ra) * (half + .6), s.dom, p.team, 8);
        if (!pos) return; const u = this.spawn(q.id, b.o, pos[0], pos[1]); b.q.shift(); this.emit({ k: 'trained', o: b.o, t: q.id, x: u.x, y: u.y, id: u.id });
        if (b.ral) { const t = b.ral.id && this.ents.get(b.ral.id); if (t) this.smart(u, t, b.ral.x, b.ral.y); else this.setOrd(u, { k: 'move', x: b.ral.x, y: b.ral.y }); }
      }
    } else {
      q.t -= DT * (q.k === 'a' ? 1 : gm(p, 'techtime').m); if (q.t > 0) return; b.q.shift();
      if (q.k === 'a') { p.age++; p.busy.age = 0; this.msg(-1, `${p.name} has reached the ${AGES[p.age].name}.`, p.human ? 'big' : ''); this.emit({ k: 'age', o: p.i, a: p.age }); }
      else { p.techs.push(q.id); delete p.busy[q.id]; const t = TECHS[q.id]; if (t.up) p.tier[t.up[0]] = Math.max(p.tier[t.up[0]] || 0, t.up[1]); if (t.effs.some(f => f.g === 'farmfood')) for (const f of this.blds.values()) if (f.o === p.i && f.t === 'farm') f.amt += 90; this.emit({ k: 'tech', o: p.i, id: q.id }); }
    }
  }
  /** Context order on an entity, as a right click would give. */
  smart(u, e, x, y, q) {
    const st = this.stats(u), S = o => this.setOrd(u, o, q);
    if (e && e.k === 'r') { if (e.t === 'relic') return u.t === 'monk' ? S({ k: 'relic', id: e.id }) : S({ k: 'move', x, y }); if (u.t === 'villager' ? e.t !== 'fish' : u.t === 'fisher' && e.t === 'fish') return S({ k: 'gather', id: e.id, t: e.t }); return S({ k: 'move', x, y }); }
    if (e && (e.k === 'u' || e.k === 'b')) {
      if (e.k === 'u' && UNITS[e.t].meat && u.t === 'villager' && (e.o < 0 || e.o === u.o)) return S({ k: 'gather', id: e.id, t: 'meat' });
      if (this.war(u.o, e.o)) return u.t === 'monk' && e.k === 'u' ? S({ k: 'convert', id: e.id }) : S({ k: 'attack', id: e.id });
      if (u.t === 'trader' && e.t === 'market' && e.o !== u.o && e.pr >= 1) { let h = null, d = 1e9; for (const b of this.blds.values()) if (b.o === u.o && b.t === 'market' && b.pr >= 1 && near2(b, u) < d) { d = near2(b, u); h = b; } if (h) return S({ k: 'trade', id: e.id, h: h.id, b: 0 }); }
      if (this.ally(u.o, e.o)) {
        if (u.t === 'villager' && e.k === 'b' && (e.pr < 1 || (e.hp < e.mh - 1 && !(u.ca && BUILDINGS[e.t].drop?.includes(u.cr))))) return S({ k: 'build', id: e.id });
        if (u.t === 'villager' && e.t === 'farm' && e.o === u.o) return S({ k: 'gather', id: e.id, t: 'farm' });
        if (u.ca && e.k === 'b' && e.o === u.o && BUILDINGS[e.t].drop?.includes(u.cr)) return S({ k: 'drop', id: e.id });
        if (u.relic && e.t === 'monastery') return S({ k: 'enter', id: e.id });
        if (this.canEnter(e, u)) return S({ k: 'enter', id: e.id });
        if (u.t === 'villager' && e.k === 'u' && ['veh', 'siege', 'ship', 'air', 'space', 'trade'].includes(this.stats(e).cls) && e.hp < this.stats(e).hp) return S({ k: 'build', id: e.id });
        if (e.k === 'u' && e !== u) return S({ k: 'follow', id: e.id });
      }
    }
    if (st.cap && u.gar.length && (st.dom === 'air' ? e && 0 : !this.pass(x, y, 'water', 0))) return S({ k: 'unload', x, y });
    S({ k: 'move', x, y });
  }
  formation(us, x, y, fn) {
    if (us.length === 1) return fn(us[0], x, y);
    const g = us.map(u => ({ u, s: this.stats(u) })).sort((a, b) => (a.s.rng - b.s.rng) || a.u.id - b.u.id), big = Math.max(...g.map(a => a.s.rad)), sp = Math.max(.75, big * 2.05), cols = Math.ceil(Math.sqrt(g.length * 1.7));
    let cx = 0, cy = 0; for (const a of g) { cx += a.u.x; cy += a.u.y; } cx /= g.length; cy /= g.length; const an = Math.atan2(y - cy, x - cx), fx = Math.cos(an), fy = Math.sin(an);
    g.forEach((a, i) => { const r = Math.floor(i / cols), n = Math.min(cols, g.length - r * cols), c = i % cols - (n - 1) / 2; let X = x - fx * r * sp - fy * c * sp, Y = y - fy * r * sp + fx * c * sp; if (!this.pass(X, Y, a.s.dom, this.teamOf(a.u.o)) || this.region(X) !== this.region(x)) { X = x; Y = y; } fn(a.u, X, Y); });
  }
  // ------------------------------------------------------------ player commands
  cmd(pid, c) {
    const p = this.players[pid]; if (!p || p.dead || this.over) return;
    const us = (c.ids || []).map(i => this.units.get(i)).filter(u => u && u.o === pid && !u.in), b = c.b && this.blds.get(c.b), mine = b && b.o === pid;
    const no = t => this.emit({ k: 'no', o: pid, txt: t });
    switch (c.c) {
      case 'smart': { const e = c.id ? this.ents.get(c.id) : null; if (e) for (const u of us) this.smart(u, e, c.x, c.y, c.q); else { const far = us.filter(u => this.region(u.x) !== this.region(c.x) && !this.stats(u).space); if (far.length) no('Only spacecraft can fly between worlds. Load ground units into a Dropship.'); this.formation(us.filter(u => !far.includes(u)), c.x, c.y, (u, x, y) => this.smart(u, null, x, y, c.q)); } break; }
      case 'amove': this.formation(us, c.x, c.y, (u, x, y) => this.setOrd(u, { k: 'amove', x, y }, c.q)); break;
      case 'patrol': for (const u of us) this.setOrd(u, { k: 'patrol', x: c.x, y: c.y, fx: u.x, fy: u.y }); break;
      case 'stop': for (const u of us) { this.setOrd(u, null); u.stay = 1; } break;
      case 'auto': p.noauto = c.v ? 0 : 1; break;
      case 'stance': for (const u of us) u.st = c.v ? 1 : 0; break;
      case 'explore': for (const u of us) this.setOrd(u, { k: 'explore' }); break;
      case 'unload': if (c.x != null) for (const u of us) { if (u.gar) this.setOrd(u, { k: 'unload', x: c.x, y: c.y }); } else if (mine) for (const id of [...b.gar]) { const u = this.units.get(id); if (u) this.eject(b, u); } break;
      case 'kill': for (const u of us) this.kill(u, null); if (mine) this.kill(b, null); break;
      case 'place': this.place(p, c, us, no); break;
      case 'train': if (mine) this.train(p, b, c.t, c.n || 1, no); break;
      case 'tech': if (mine) this.research(p, b, c.t, no); break;
      case 'age': if (mine) this.ageUp(p, b, no); break;
      case 'cancel': if (mine && b.q[c.i]) this.cancel(p, b, c.i); break;
      case 'rally': if (mine) b.ral = c.x == null ? null : { x: c.x, y: c.y, id: c.id || 0 }; break;
      case 'bell': this.bell(p); break;
      case 'strike': if (mine && b.ch >= 180) this.strike(b, c.x, c.y); break;
      case 'market': { if (!this.has(p, 'market')) return no('You need a market.'); if (!(c.r in this.market)) return; const m = marketRate(p, this, c.r); if (c.v > 0) { if (p.res.gold < m.buy) return no('Not enough gold.'); p.res.gold -= m.buy; p.res[c.r] += 100; this.market[c.r] *= 1.03; } else { if (p.res[c.r] < 100) return no(`Not enough ${c.r}.`); p.res[c.r] -= 100; p.res.gold += m.sell; this.market[c.r] *= .97; } break; }
      case 'send': { const t = this.players[c.to]; const a = Math.min(p.res[c.r] || 0, Math.max(0, c.v | 0)); if (!t || t.dead || t === p || !a) return; p.res[c.r] -= a; const fee = gm(p, 'tributefee').v < 0 ? 1 : .8; t.res[c.r] += a * fee; this.msg(t.team, `${p.name} sent ${t.name} ${Math.round(a * fee)} ${c.r}.`, ''); if (t.team !== p.team) this.dipl.gift(p.team, t.team, a * (c.r === 'gold' ? 1.3 : c.r === 'aether' ? 4 : 1)); break; }
      case 'dip': this.dipl.request(p, c.to, c.a, no, c); break;
      case 'answer': this.dipl.answer(p, c.id, c.i, no); break;
      case 'chat': this.emit({ k: 'chat', p: pid, txt: String(c.txt).slice(0, 200) }); break;
      case 'ping': this.emit({ k: 'ping', p: pid, x: c.x, y: c.y }); break;
      case 'resign': this.eliminate(p, 'has resigned'); break;
    }
  }
  has(p, t) { for (const b of this.blds.values()) if (b.o === p.i && b.t === t && b.pr >= 1) return b; return null; }
  place(p, c, us, no) {
    const B = BUILDINGS[c.t]; if (!B || B.age > p.age) return; const vs = us.filter(u => u.t === 'villager'), made = [];
    const spots = B.wall ? (c.tiles || []).slice(0, 60) : [[c.x, c.y]];
    for (const [x, y] of spots) { if (!this.canPlace(c.t, x, y)) { if (!B.wall) no('Cannot build there.'); continue; } const cost = bldCost(p, c.t); if (!canPay(p, cost)) { no('Not enough resources.'); break; } pay(p, cost); made.push(this.makeBld(c.t, p.i, x, y)); }
    if (!made.length) return;
    for (const u of vs) { const back = u.ord && u.ord.k === 'gather' && ['house', 'palisade', 'wall', 'gate', 'tower'].includes(c.t) ? { ...u.ord } : u.ord?.back; made.forEach((m, i) => { if (i === 0) this.setOrd(u, { k: 'build', id: m.id, back }, c.q); else if (i < 12) u.oq.push({ k: 'build', id: m.id, back }); }); }
    if (B.size > 1 && c.t !== 'farm' && c.t !== 'house') this.dipl.expansion(made[0]);
    return made[0];
  }
  train(p, b, t, n, no = () => {}) {
    const u = UNITS[t]; if (!u || b.pr < 1 || !(u.at === b.t || (b.t === 'habitat' && t === 'villager')) || (u.race && u.race !== p.race) || u.tiers[0].age > p.age) return false; let ok = false;
    for (let i = 0; i < n && b.q.length < 15; i++) { const c = unitCost(p, t); if (!canPay(p, c)) { no('Not enough resources.'); break; } pay(p, c); b.q.push({ k: 'u', id: t, t: u.time, T: u.time }); ok = true; }
    return ok;
  }
  research(p, b, id, no = () => {}) {
    const t = TECHS[id]; if (!t || t.b !== b.t || b.pr < 1 || techState(p, id) !== 'ok' || b.q.length >= 15) return false; const c = techCost(p, id); if (!canPay(p, c)) { no('Not enough resources.'); return false; }
    pay(p, c); p.busy[id] = 1; b.q.push({ k: 't', id, t: t.time, T: t.time }); return true;
  }
  ageUp(p, b, no = () => {}) {
    if (b.t !== 'tc' || b.pr < 1 || p.busy.age || p.age >= AGES.length - 1) return false; if (milestones(this, p) < 2) { no(`Complete two advances of the ${AGES[p.age].name} first.`); return false; }
    const c = ageCost(p); if (!canPay(p, c)) { no('Not enough resources.'); return false; } pay(p, c); p.busy.age = 1; b.q.push({ k: 'a', id: 'age', t: AGES[p.age + 1].time, T: AGES[p.age + 1].time }); return true;
  }
  cancel(p, b, i) { const q = b.q.splice(i, 1)[0]; pay(p, q.k === 'u' ? unitCost(p, q.id) : q.k === 'a' ? ageCost(p) : techCost(p, q.id), -1); if (q.k === 't') delete p.busy[q.id]; if (q.k === 'a') p.busy.age = 0; }
  bell(p) {
    p.bell = p.bell ? 0 : 1; this.emit({ k: 'bell', o: p.i });
    if (!p.bell) { for (const b of this.blds.values()) if (b.o === p.i) for (const id of [...b.gar]) { const u = this.units.get(id); if (u && u.t === 'villager') this.eject(b, u); } return; }
    const room = new Map(); for (const u of this.units.values()) if (u.o === p.i && u.t === 'villager' && !u.in) { let t = null, d = 30; for (const b of this.blds.values()) if (b.o === p.i && b.pr >= 1 && BUILDINGS[b.t].gar) { const f = room.get(b.id) ?? BUILDINGS[b.t].gar - b.gar.length; if (f > 0 && near2(b, u) < d) { d = near2(b, u); t = b; room.set(b.id, f); } } if (t) { room.set(t.id, room.get(t.id) - 1); const back = u.ord; this.setOrd(u, { k: 'enter', id: t.id, back }); } }
  }
}
