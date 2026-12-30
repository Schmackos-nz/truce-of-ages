// Computer opponents: economy, ages, armies, sea and moon expeditions.
import { UNITS, BUILDINGS, TECHS, TECH_IDS, AGES, RACES, isMil } from './data.js';
import { unitStats, unitCost, bldCost, techCost, ageCost, canPay, techState, milestones, trainable, rectDist, rectOf, gm, marketRate, WATER, LAND } from './rules.js';
import { YIELD } from './sim.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export class AI {
  constructor(w, mem) { this.w = w; this.mem = mem || {}; }
  think(p) {
    const w = this.w, m = this.mem[p.i] || (this.mem[p.i] = { atkT: 0, moon: 0, t: 0 }); m.t++;
    const v = [], mil = [], ships = [], traders = [], monks = [], fish = [], moonV = [], trans = [], drops = [];
    for (const u of w.units.values()) if (u.o === p.i && !u.in) {
      const s = w.stats(u), r = w.region(u.x);
      if (u.t === 'villager') (r ? moonV : v).push(u); else if (u.t === 'fisher') fish.push(u); else if (u.t === 'transport') trans.push(u); else if (u.t === 'dropship') drops.push(u);
      else if (s.cls === 'ship') ships.push(u); else if (u.t === 'trader') traders.push(u); else if (u.t === 'monk') monks.push(u); else if (isMil(s.cls)) mil.push(u);
    }
    const B = {}, own = []; for (const b of w.blds.values()) if (b.o === p.i) { own.push(b); (B[b.t] = B[b.t] || []).push(b); }
    const tcs = (B.tc || []).filter(b => b.pr >= 1), home = tcs.find(b => w.region(b.x) === 0) || (B.tc || [])[0] || (v[0] ? v[0] : null);
    if (!v.length && !moonV.length && !tcs.length && !fish.length && mil.length < 3) return w.eliminate(p, 'has collapsed');
    if (!home) return;
    const c = { p, m, v, mil, ships, traders, monks, fish, moonV, trans, drops, B, own, tcs, home, comp: w.pf.compNear('land', home.x, home.y, 5) };
    c.foes = w.players.filter(q => !q.dead && w.war(p.i, q.i)); c.lvl = p.lvl;
    c.done = t => (B[t] || []).some(b => b.pr >= 1); c.count = t => (B[t] || []).length; c.pending = t => (B[t] || []).filter(b => b.pr < 1).length;
    // saving for the next age
    const need = [17, 25, 33, 40, 45, 50, 55][p.age] * [.8, .9, 1, 1][p.lvl]; c.vilCap = Math.min([34, 50, 66, 80][p.lvl], Math.floor(w.opts.pop * .6));
    c.save = p.age < 7 && !p.busy.age && v.length >= Math.min(need, c.vilCap - 2) ? ageCost(p) : null;
    const spare = cost => { for (const r in cost) if (p.res[r] - (c.save?.[r] || 0) < cost[r]) return false; return true; }; c.spare = spare;
    this.economy(c); this.construct(c); this.tech(c); this.trainArmy(c); this.command(c); this.sea(c); this.moon(c);
  }
  near(c, x, y, n) { return c.v.filter(u => !u.ord || u.ord.k === 'gather' && !u.ord.ret).sort((a, b) => ((a.x - x) ** 2 + (a.y - y) ** 2) - ((b.x - x) ** 2 + (b.y - y) ** 2)).slice(0, n); }
  spot(c, type, x, y, r0, r1, margin = 1) {
    const w = this.w, s = BUILDINGS[type].size, comp = BUILDINGS[type].water ? 0 : w.pf.compNear('land', x, y, 5);
    for (let r = r0; r <= r1; r++) {
      const l = []; for (let k = -r; k <= r; k++) l.push([k, -r], [k, r], [-r, k], [r, k]);
      const off = Math.floor(w.R() * l.length);
      for (let i = 0; i < l.length; i++) {
        const [dx, dy] = l[(i + off) % l.length], tx = Math.round(x + dx - s / 2), ty = Math.round(y + dy - s / 2); if (!w.canPlace(type, tx, ty)) continue;
        if (comp && w.pf.compAt('land', tx + s / 2, ty + s / 2) !== comp) continue;
        let ok = true; if (margin) for (let j = -1; j <= s && ok; j++) for (let q = -1; q <= s; q++) if (j < 0 || q < 0 || j === s || q === s) { const id = w.occ[(ty + j) * w.W + tx + q]; if (id && w.blds.has(id)) { ok = false; break; } }
        if (ok) return [tx, ty];
      }
    }
    return null;
  }
  raise(c, type, x, y, r0 = 4, r1 = 18, n = 3, margin = 1) {
    if (BUILDINGS[type].age > c.p.age || !canPay(c.p, bldCost(c.p, type))) return false; const q = this.spot(c, type, x, y, r0, r1, margin); if (!q) return false;
    const us = this.near(c, q[0], q[1], n); if (!us.length) return false; return !!this.w.place(c.p, { t: type, x: q[0], y: q[1] }, us, () => {});
  }
  // ------------------------------------------------------------ economy
  economy(c) {
    const { p, m, v, tcs, home } = c, w = this.w;
    for (const t of tcs) if (t.q.length < (p.age > 1 ? 2 : 1) && v.length < c.vilCap && p.cap > p.pop && (!c.save || c.spare({ food: 50 }) || milestones(w, p) < 2)) w.train(p, t, 'villager', 1);
    const scout = c.mil.find(u => u.t === 'scout'); if (scout && !scout.ord && !m.scouted) { m.scouted = 1; w.setOrd(scout, { k: 'explore' }); }
    // unfinished foundations with nobody on them
    for (const b of c.own) if (b.pr < 1 && !b.bw && w.region(b.x) === 0 && (m.t + b.id) % 6 === 0 && !v.some(u => u.ord?.k === 'build' && u.ord.id === b.id)) for (const u of this.near(c, b.x, b.y, 2)) w.setOrd(u, { k: 'build', id: b.id });
    if (p.hitT && w.time - p.hitT < 4 && Math.hypot(p.hx - home.x, p.hy - home.y) < 16 && c.mil.length < 3 && !p.bell && p.lvl) { w.bell(p); m.bellT = w.time; }
    if (p.bell && w.time - (p.hitT || 0) > 12) w.bell(p);
    const want = { food: .46, wood: .34, gold: .14, ore: .06 }; if (p.age === 0) Object.assign(want, { food: .6, wood: .38, gold: .02, ore: .0001 }); if (p.age >= 2) Object.assign(want, { food: .4, wood: .24, gold: .24, ore: .12 }); if (p.age >= 4) Object.assign(want, { food: .36, wood: .22, gold: .24, ore: .18 });
    for (const r in want) { const goal = (c.save?.[r] || 0) + (r === 'ore' ? 250 : 350); want[r] *= Math.max(.2, Math.min(1.7, 1.7 - p.res[r] / goal)); }
    const cur = { food: 0, wood: 0, gold: 0, ore: 0 }, sum = Object.values(want).reduce((a, b) => a + b); let n = 0;
    for (const u of v) if (u.ord?.k === 'gather') { const r = YIELD[u.ord.t]; if (r in cur) { cur[r]++; n++; } }
    const send = (u, not) => { const l = Object.keys(want).sort((a, b) => (want[b] / sum * (n + 1) - cur[b]) - (want[a] / sum * (n + 1) - cur[a])); for (const r of l) if (r !== not && this.work(c, u, r)) { cur[r]++; n++; return; } };
    for (const u of v) if (!u.ord) send(u);
    if (m.t % 8 === 0) { const d = r => cur[r] - want[r] / sum * n, l = Object.keys(want).sort((a, b) => d(b) - d(a)); if (d(l[0]) > 1.5) { const g = v.filter(u => u.ord?.k === 'gather' && YIELD[u.ord.t] === l[0] && !u.ca).slice(0, 3); for (const u of g) { cur[l[0]]--; n--; send(u, l[0]); } } }
    // drop-off camps beside whatever is nearest and still unserved
    if (m.t % 7 === 0) for (const [kind, type] of [['tree', 'lumber'], ['berry', 'mill'], ['gold', 'mining'], ['ore', 'mining']]) {
      if (c.pending(type) || (type === 'mining' && p.age === 0 && v.length < 14) || (kind === 'ore' && p.age < 1)) continue;
      const r = w.resNear(home.x, home.y, [kind], 45, home.k === 'u' ? home : v[0]); if (!r) continue; const drop = BUILDINGS[type].drop[0];
      if (![...(c.B[type] || []), ...(c.B.tc || [])].some(b => D(b, r) < 6.5) && canPay(p, { wood: 100 })) this.raise(c, type, r.x, r.y, 1, 5, 2, 0);
    }
    if (c.done('market')) {
      const sell = r => w.cmd(p.i, { c: 'market', r, v: -1 }), buy = r => w.cmd(p.i, { c: 'market', r, v: 1 });
      if (m.t % 5 === 0) { const rich = ['food', 'wood', 'ore'].filter(r => p.res[r] > 1200 + (c.save?.[r] || 0))[0]; if (rich && p.res.gold < 900 + (c.save?.gold || 0)) sell(rich); if (p.res.gold > 700 + (c.save?.gold || 0)) for (const r of ['food', 'wood', 'ore']) if (p.res[r] < 150 + (c.save?.[r] || 0)) { buy(r); break; } if (p.age === 6 && p.res.aether < 420 && p.res.gold > 1400) buy('aether'); }
      const pal = w.players.filter(q => q !== p && !q.dead && !w.war(p.i, q.i) && w.dip.tr[p.team][q.team] !== 0 || q !== p && q.team === p.team).map(q => w.has(q, 'market')).filter(b => b && w.pf.compNear('land', b.x, b.y) === c.comp)[0];
      if (pal) { if (c.traders.length < 2 + p.age && c.spare({ wood: 150, gold: 150 }) && !c.B.market[0].q.length) w.train(p, c.B.market.find(b => b.pr >= 1), 'trader', 1); for (const u of c.traders) if (!u.ord) w.smart(u, pal, pal.x, pal.y); }
    }
    const mon = (c.B.monastery || []).find(b => b.pr >= 1); if (mon) { const rel = [...w.ress.values()].find(r => r.t === 'relic' && w.pf.compAt('land', r.x, r.y) === c.comp && !c.monks.some(u => u.ord?.id === r.id)); if (rel) { const u = c.monks.find(u => !u.ord && !u.relic); if (u) w.setOrd(u, { k: 'relic', id: rel.id }); else if (c.monks.length < 2 && !mon.q.length && c.spare({ gold: 100 })) w.train(p, mon, 'monk', 1); } for (const u of c.monks) if (u.relic && !u.ord) w.setOrd(u, { k: 'enter', id: mon.id }); }
  }
  work(c, u, res) {
    const w = this.w, { p, home } = c, go = e => { w.setOrd(u, { k: 'gather', id: e.id, t: e.k === 'b' ? 'farm' : e.k === 'u' ? 'meat' : e.t }); return true; };
    if (res === 'food') {
      const meat = w.resNear(home.x, home.y, ['meat'], 12, u); if (meat) return go(meat);
      let s = null, d = 14; for (const a of w.around(home.x, home.y, 14)) if (UNITS[a.t].meat && (a.o < 0 || a.o === p.i) && D(a, home) < d) { d = D(a, home); s = a; } if (s) return go(s);
      const mill = (c.B.mill || []).find(b => b.pr >= 1); if (mill) { const b = w.resNear(mill.x, mill.y, ['berry'], 8, u); if (b && c.v.filter(x => x.ord?.t === 'berry').length < 6) return go(b); }
      const f = w.farmFor(u, home.x, home.y) || (mill && w.farmFor(u, mill.x, mill.y)); if (f) return go(f);
      if (canPay(p, { wood: 60 }) && c.count('farm') < c.vilCap * .5) { const at = c.count('farm') > 9 && mill ? mill : home, q = this.spot(c, 'farm', at.x, at.y, 3, 14, 0); if (q) return !!w.place(p, { t: 'farm', x: q[0], y: q[1] }, [u], () => {}); }
      return false;
    }
    const kind = { wood: 'tree', gold: 'gold', ore: 'ore' }[res], camps = (c.B[res === 'wood' ? 'lumber' : 'mining'] || []).filter(b => b.pr >= 1 && w.region(b.x) === 0); let best = null, bd = 1e9;
    for (const b of camps) { const r = w.resNear(b.x, b.y, [kind], 9, u); if (r && D(r, u) < bd) { bd = D(r, u); best = r; } }
    if (!best && res !== 'ore') best = w.resNear(home.x, home.y, [kind], res === 'wood' ? 30 : 13, u);
    if (!best) return false; const opts = [...w.ress.values()].filter(r => r.t === kind && D(r, best) < 3.5 && w.pf.compAt('land', r.x, r.y) === c.comp); return go(opts[Math.floor(w.R() * opts.length)] || best);
  }
  // ------------------------------------------------------------ buildings
  construct(c) {
    const { p, v, home, m } = c, w = this.w; if (v.length < 4) return;
    if (p.cap < w.opts.pop && p.cap - p.pop < 4 + p.age * 2 && c.pending('house') < 1 + (p.age > 2)) { if (this.raise(c, 'house', home.x, home.y, 5, 22, 1 + (p.age > 1))) return; }
    if (m.t % 3 || c.own.filter(b => b.pr < 1 && b.t !== 'farm').length > 2) return;
    const mid = { x: home.x + (w.N / 2 - home.x) * .18, y: home.y + (w.H / 2 - home.y) * .18 }, put = (t, r0 = 5, r1 = 22, n = 3) => this.raise(c, t, mid.x, mid.y, r0, r1, n);
    const war = c.foes.length > 0, short = milestones(w, p) < 2, wish = [];
    if (!c.tcs.length && !c.pending('tc')) wish.push(['tc', 1]);
    if (!c.count('barracks') && v.length >= 11) wish.push(['barracks', 1]);
    if (p.age >= 1) { if (!c.count('smith')) wish.push(['smith', 1]); if (!c.count('market')) wish.push(['market', 1]); if (!c.count('range')) wish.push(['range', war || short]); if (!c.count('stable')) wish.push(['stable', war || short]); }
    if (p.age >= 2) { if (!c.count('university')) wish.push(['university', 1]); if (!c.count('monastery')) wish.push(['monastery', short]); if (!c.count('siege')) wish.push(['siege', war]); if (!c.count('castle')) wish.push(['castle', 0]); if (c.count('tc') < Math.min(3, 1 + p.lvl) && v.length > 28) wish.push(['tc', 0]); }
    if (p.age >= 5 && !c.count('airfield')) wish.push(['airfield', 1]);
    if (p.age >= 6 && !c.count('launchpad')) wish.push(['launchpad', 1]); if (p.age >= 6 && !c.count('shield')) wish.push(['shield', 0]); if (p.age >= 7 && !c.count('beacon')) wish.push(['beacon', 0]);
    if (p.age >= 2 && p.res.wood > 600 && c.count('barracks') + c.count('range') + c.count('stable') < 3 + p.lvl + p.age * .7) wish.push([['barracks', 'range', 'stable'][Math.floor(m.t / 3) % 3], 0]);
    if (p.age >= 1 && c.count('tower') < p.age && p.res.ore > 500) wish.push(['tower', 0]);
    if (p.age >= 6 && p.lvl > 1 && !c.count('wonder') && p.res.wood > 2200 && p.res.gold > 2600 && p.res.ore > 2400) wish.push(['wonder', 0]);
    for (const [t, must] of wish) { if (BUILDINGS[t].age > p.age) continue; const cost = bldCost(p, t); if (must ? canPay(p, cost) : c.spare(cost)) { if (put(t, t === 'tower' ? 9 : 5, 24, t === 'castle' || t === 'wonder' ? 7 : 3)) return; } }
  }
  tech(c) {
    const { p, m, tcs } = c, w = this.w;
    if (c.save) for (const t of tcs) if (w.ageUp(p, t)) return;
    if (m.t % ([9, 5, 3, 2][p.lvl])) return;
    const short = milestones(w, p) < 2, l = [];
    for (const id of TECH_IDS) { const t = TECHS[id]; if (t.age > p.age || techState(p, id) !== 'ok') continue; const b = (c.B[t.b] || []).find(b => b.pr >= 1 && b.q.length < 1 + (t.b === 'tc')); if (!b) continue; const cost = techCost(p, id); if (!(short && t.age === p.age ? canPay(p, cost) : c.spare(cost))) continue;
      const eco = ['wood', 'farm', 'mine', 'haul'].some(k => id.startsWith(k)), have = t.up && c.mil.filter(u => u.t === t.up[0]).length; l.push([id, b, (eco ? 5 : 2) + (short && t.age === p.age ? 6 : 0) + (t.up ? have * .8 - 1 + (t.age < p.age ? 2 : 0) : 0) + w.R() * 2]); }
    l.sort((a, b) => b[2] - a[2]); if (l[0]) w.research(p, l[0][1], l[0][0]);
  }
  // ------------------------------------------------------------ military
  trainArmy(c) {
    const { p, m, mil } = c, w = this.w, war = c.foes.length > 0, warm = w.dip.op[p.team].some((o, t) => t !== p.team && o < -20 && w.dipl.alive(t));
    const size = mil.length + c.ships.length, goal = war ? Math.max(12, w.opts.pop - c.vilCap - 8) : Math.round((3 + p.age * 4) * (warm ? 1.8 : 1) * [.6, .85, 1, 1.2][p.lvl]); if (size >= goal) return;
    const free = war && (size < 8 + p.age * 2 || w.time - (p.hitT || -99) < 20) ? cost => canPay(p, cost) : c.spare;
    for (const at of ['barracks', 'range', 'stable', 'castle', 'siege', 'airfield', 'launchpad']) for (const b of c.B[at] || []) {
      if (b.pr < 1 || b.q.length >= (war ? 2 : 1)) continue;
      const l = trainable(p, at).filter(t => UNITS[t].tiers[0].age <= p.age && t !== 'dropship' && t !== 'scout'); if (!l.length) continue;
      if (at === 'siege' && mil.filter(u => w.stats(u).cls === 'siege').length > 2 + p.age) continue; if (at === 'launchpad' && mil.filter(u => w.stats(u).cls === 'space').length > 5) continue;
      const foeCls = {}; for (const f of c.foes) for (const u of w.units.values()) if (u.o === f.i) { const k = w.stats(u).cls; foeCls[k] = (foeCls[k] || 0) + 1; }
      let best = null, bs = -1; for (const t of l) { const s = unitStats(p, t); let v = 1 + w.R() * 1.6; for (const k in foeCls) v += Math.min(1, (s.bonus[k] || 0) / (8 + p.age * 4)) * foeCls[k] * .12; if (t.startsWith('uq_')) v += 1; if (free(unitCost(p, t)) && v > bs) { bs = v; best = t; } }
      if (best) w.train(p, b, best, 1);
    }
  }
  command(c) {
    const { p, m, mil, home } = c, w = this.w; if (!mil.length) { m.atk = null; return; }
    const here = mil.filter(u => w.region(u.x) === 0), go = (us, x, y) => { if (us.length) w.formation(us, x, y, (u, X, Y) => w.setOrd(u, { k: 'amove', x: X, y: Y })); };
    // defend self and allies
    let alarm = w.time - (p.hitT || -99) < 5 ? p : null; if (!alarm) for (const q of w.players) if (q !== p && !q.dead && w.ally(p.i, q.i) && w.time - (q.hitT || -99) < 5 && c.foes.some(f => f.i === q.hitBy) && w.pf.compNear('land', q.hx, q.hy) === c.comp) alarm = q;
    if (alarm && m.t % 3 === 0) { const far = w.region(alarm.hx) ? mil.filter(u => w.stats(u).space) : here.filter(u => w.stats(u).dom === 'air' || w.pf.compAt('land', u.x, u.y) === w.pf.compNear('land', alarm.hx, alarm.hy)); if (!m.atk || Math.hypot(alarm.hx - home.x, alarm.hy - home.y) < 25) { go(far.filter(u => !u.tgt && D(u, { x: alarm.hx, y: alarm.hy }) > 5 && (!m.atk || D(u, home) < 30)), alarm.hx, alarm.hy); } }
    if (!c.foes.length) { if (m.atk) { m.atk = null; } const post = { x: home.x + Math.sign(w.N / 2 - home.x) * 6, y: home.y + Math.sign(w.H / 2 - home.y) * 6 }; if (m.t % 10 === 0) for (const u of here) if (u.t !== 'scout' && (!u.ord || u.ord.k === 'amove') && D(u, post) > 11) w.setOrd(u, { k: 'amove', x: post.x + (w.R() - .5) * 5, y: post.y + (w.R() - .5) * 5 }); return; }
    const army = here.filter(u => u.t !== 'scout' || p.age > 1);
    if (m.atk) {
      if (army.length < m.atk.n * .3) { m.atk = null; m.atkT = w.time + 70; go(army, home.x + 5, home.y + 5); return; }
      if (m.t % 6 === 0) { const t = this.target(c, army); if (!t) { m.atk = null; return; } m.atk.x = t.x; m.atk.y = t.y; go(army.filter(u => !u.tgt && (!u.ord || u.ord.k === 'amove' && Math.hypot(u.ord.x - t.x, u.ord.y - t.y) > 9)), t.x, t.y); }
      return;
    }
    const enough = Math.round((7 + p.age * 3.5) * [1.3, 1.1, 1, .85][p.lvl]);
    if (army.length >= Math.min(enough, w.opts.pop * .3) && w.time > m.atkT && !m.ex) {
      const t = this.target(c, army); if (t) { m.atk = { n: army.length, x: t.x, y: t.y }; go(army, t.x, t.y); return; }
      this.invade(c, army.filter(u => w.stats(u).dom === 'land'));
    }
    if (m.t % 12 === 0) { const sp = mil.filter(u => w.stats(u).space && !u.ord), mb = sp.length > 2 && [...w.blds.values()].find(b => w.region(b.x) === 1 && w.war(p.i, b.o)); if (mb) for (const u of sp) w.setOrd(u, { k: 'amove', x: mb.x + (w.R() - .5) * 5, y: mb.y + (w.R() - .5) * 5 }); }
  }
  target(c, army) { // nearest hostile building this army can actually walk or fly to
    const w = this.w, air = army.every(u => u.k === 'u' && w.stats(u).dom === 'air'); let b = null, bd = 1e9; const cx = army.reduce((s, u) => s + u.x, 0) / army.length, cy = army.reduce((s, u) => s + u.y, 0) / army.length;
    for (const e of w.blds.values()) if (w.war(c.p.i, e.o) && w.region(e.x) === 0 && !BUILDINGS[e.t].wall) { if (!air && w.pf.compNear('land', e.x, e.y, 4) !== c.comp) continue; const d = Math.hypot(e.x - cx, e.y - cy) + (e.t === 'farm' ? 12 : e.t === 'house' ? 6 : 0); if (d < bd) { bd = d; b = e; } } return b;
  }
  shore(x, y, land, water, r = 26) { // nearest water tile touching the given landmass
    const w = this.w; let b = null, bd = 1e9; for (let Y = Math.max(1, Math.floor(y - r)); Y < Math.min(w.H - 1, y + r); Y++) for (let X = Math.max(1, Math.floor(x - r)); X < Math.min(w.N - 1, x + r); X++) { const i = Y * w.W + X; if (w.terr[i] !== 3 || w.occ[i] || w.pf.comp.water[i] !== water) continue; const d = Math.hypot(X - x, Y - y); if (d >= bd) continue; for (const j of [i - 1, i + 1, i - w.W, i + w.W]) if (w.pf.comp.land[j] === land && !w.occ[j]) { bd = d; b = { wx: X + .5, wy: Y + .5, lx: j % w.W + .5, ly: Math.floor(j / w.W) + .5 }; break; } } return b;
  }
  invade(c, land) {
    const w = this.w, { p, m } = c, dock = (c.B.dock || []).find(b => b.pr >= 1); if (!dock || land.length < 6) return; const wc = w.pf.compNear('water', dock.x, dock.y, 3);
    const f = c.foes.map(q => w.has(q, 'tc') || [...w.blds.values()].find(b => b.o === q.i)).filter(Boolean).sort((a, b) => D(a, dock) - D(b, dock))[0]; if (!f) return;
    const load = this.shore(dock.x, dock.y, c.comp, wc, 14), land2 = this.shore(f.x, f.y, w.pf.compNear('land', f.x, f.y, 5), wc); if (!load || !land2) { m.atkT = w.time + 60; return; }
    const n = Math.min(3, Math.ceil(land.length / 15)); if (c.trans.length < n) { if (!dock.q.some(q => q.id === 'transport')) w.train(p, dock, 'transport', 1); return; }
    m.ex = { s: 'load', ships: c.trans.slice(0, n).map(u => u.id), units: land.slice(0, n * 15).map(u => u.id), load, to: land2, t: w.time, foe: [f.x, f.y] };
    m.ex.ships.forEach((id, i) => w.setOrd(w.units.get(id), { k: 'move', x: load.wx, y: load.wy }));
  }
  sea(c) {
    const { p, m, home } = c, w = this.w;
    if (!c.count('dock') && m.t % 15 === 0 && (p.age >= 1 || w.opts.map === 'isles') && c.v.length > 12 && canPay(p, { wood: 150 })) { const q = this.dockSpot(c); if (q) w.place(p, { t: 'dock', x: q[0], y: q[1] }, this.near(c, q[0], q[1], 3), () => {}); }
    const dock = (c.B.dock || []).find(b => b.pr >= 1), ex = m.ex;
    if (dock) {
      const fishy = w.resNear(dock.x, dock.y, ['fish'], 24); if (fishy && c.fish.length < 5 && !dock.q.length && c.spare({ wood: 75 })) w.train(p, dock, 'fisher', 1);
      for (const u of c.fish) if (!u.ord) { const f = w.resNear(u.x, u.y, ['fish'], 30); if (f) w.setOrd(u, { k: 'gather', id: f.id, t: 'fish' }); }
      if (c.foes.length && p.age >= 1 && dock.q.length < 2) { const reach = this.target(c, [home]); if ((!reach || w.opts.map !== 'heartland') && c.ships.length < 3 + p.age * 1.5 && c.spare(unitCost(p, 'galley'))) w.train(p, dock, p.age >= 3 && w.R() < .35 ? 'bombard' : 'galley', 1); }
      if (c.foes.length && c.ships.length > 3 && m.t % 8 === 0) { const wc = w.pf.compAt('water', c.ships[0].x, c.ships[0].y); let t = null, bd = 1e9; for (const b of w.blds.values()) if (w.war(p.i, b.o) && w.region(b.x) === 0) { const d = D(b, c.ships[0]); if (d < bd) { bd = d; t = b; } } if (t) { const s = this.shore(t.x, t.y, w.pf.compNear('land', t.x, t.y, 5), wc, 22); if (s) for (const u of c.ships) if (!u.tgt && !u.ord) w.setOrd(u, { k: 'amove', x: s.wx + w.R() - .5, y: s.wy + w.R() - .5 }); } }
    }
    if (!ex) return; const ships = ex.ships.map(i => w.units.get(i)).filter(Boolean), us = ex.units.map(i => w.units.get(i)).filter(Boolean);
    if (!ships.length || !us.length || w.time - ex.t > 260) { m.ex = null; m.atkT = w.time + 60; return; }
    if (ex.s === 'load') {
      let i = 0; for (const u of us) if (!u.in) { const s = ships[i++ % ships.length]; if (D(s, { x: ex.load.wx, y: ex.load.wy }) < 4 && u.ord?.k !== 'enter') w.setOrd(u, { k: 'enter', id: s.id }); }
      const inn = us.filter(u => u.in).length; if (inn === us.length || (w.time - ex.t > 75 && inn > 4)) { ex.s = 'sail'; for (const s of ships) w.setOrd(s, { k: 'unload', x: ex.to.lx, y: ex.to.ly }); }
    } else {
      const out = us.filter(u => !u.in); if (ships.every(s => !s.gar.length) && out.length) { w.formation(out, ex.foe[0], ex.foe[1], (u, x, y) => w.setOrd(u, { k: 'amove', x, y })); for (const s of ships) w.setOrd(s, { k: 'move', x: ex.load.wx, y: ex.load.wy }); m.ex = null; m.atkT = w.time + 90; }
      else for (const s of ships) if (s.gar.length && !s.ord) w.setOrd(s, { k: 'unload', x: ex.to.lx, y: ex.to.ly });
    }
  }
  dockSpot(c) { const w = this.w, { home } = c; let b = null, bd = w.opts.map === 'isles' ? 30 : 24; for (let y = 2; y < w.H - 5; y++) for (let x = 2; x < w.N - 5; x++) { const d = Math.hypot(x + 1.5 - home.x, y + 1.5 - home.y); if (d < bd && w.terr[(y + 1) * w.W + x + 1] === 3 && w.canPlace('dock', x, y) && w.pf.compNear('land', x + 1.5, y + 1.5, 2) === c.comp && this.big(x + 1, y + 1)) { bd = d; b = [x, y]; } } return b; }
  big(x, y) { const w = this.w, id = w.pf.compAt('water', x, y); w.pf.sz = w.pf.sz || {}; if (!w.pf.sz[id]) { let n = 0; for (const c of w.pf.comp.water) if (c === id) n++; w.pf.sz[id] = n; } return w.pf.sz[id] > 120; }
  // ------------------------------------------------------------ the moon
  moon(c) {
    const { p, m, moonV, home } = c, w = this.w; if (p.age < 6) return;
    const hab = (c.B.habitat || [])[0], pad = (c.B.launchpad || []).find(b => b.pr >= 1);
    for (const u of moonV) if (!u.ord) {
      if (!hab) { const r = w.resNear(u.x, u.y, ['aether'], 25, u) || u; if (canPay(p, bldCost(p, 'habitat'))) { const q = this.spot(c, 'habitat', r.x, r.y, 2, 7, 0); if (q) w.place(p, { t: 'habitat', x: q[0], y: q[1] }, moonV, () => {}); } break; }
      if (hab.pr < 1) w.setOrd(u, { k: 'build', id: hab.id }); else { const r = w.resNear(hab.x, hab.y, ['aether'], 14, u) || w.resNear(hab.x, hab.y, ['gold', 'ore'], 18, u); if (r) w.setOrd(u, { k: 'gather', id: r.id, t: r.t }); }
    }
    if (hab && hab.pr >= 1 && moonV.length < 8 && !hab.q.length) w.train(p, hab, 'villager', 1);
    if (hab || moonV.length || !pad) return;
    const ship = [...w.units.values()].find(u => u.o === p.i && u.t === 'dropship'); if (!ship) { if (!pad.q.some(q => q.id === 'dropship')) w.train(p, pad, 'dropship', 1); return; }
    if (ship.in) return; const load = ship.gar.length;
    if (load >= 4 || (load && w.time - m.moon > 60)) { if (ship.ord?.k !== 'unload') { const l = [...w.ress.values()].filter(r => r.t === 'aether' && ![...w.blds.values()].some(b => b.t === 'habitat' && D(b, r) < 10)); const r = l[Math.floor(w.R() * l.length)]; if (r) w.setOrd(ship, { k: 'unload', x: r.x, y: r.y }); } return; }
    if (!m.moon || w.time - m.moon > 90) { m.moon = w.time; for (const u of this.near(c, ship.x, ship.y, 5)) w.setOrd(u, { k: 'enter', id: ship.id }); }
  }
}
