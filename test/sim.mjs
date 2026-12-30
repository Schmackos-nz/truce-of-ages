// Headless rules tests: no browser, no sound.
import { Sim } from '../src/sim.js';
import { AGES, UNITS, BUILDINGS, TECHS, RACE_IDS, VOICE } from '../src/data.js';
import { unitStats, unitCost } from '../src/rules.js';
let bad = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) bad++; };
const mk = (o = {}) => new Sim({ seed: 7, size: 96, map: 'heartland', mood: 'uneasy', pop: 100, res: 'standard', age: 0, win: {}, slots: [{ name: 'You', human: true, race: 'aurelian' }, { race: 'gorrak', lvl: 2 }, { race: 'thalen', lvl: 2 }], ...o });
const run = (s, sec) => { for (let i = 0; i < sec * 10; i++) { s.step(); s.fx.length = 0; } };
const of = (s, o, t) => [...s.ents.values()].filter(e => e.o === o && e.t === t);
const only = process.argv[2];
const T = (n, f) => { if (!only || n.includes(only)) f(); };

T('data', () => { for (const id in UNITS) { if (UNITS[id].at && !VOICE[UNITS[id].voice]) ok(false, 'voice ' + id); } for (const r of RACE_IDS) for (let a = 0; a < 8; a++) for (const id in UNITS) { const p = { race: r, age: a, techs: [], tier: {}, tb: [] }; UNITS[id].tiers.forEach((_, i) => { p.tier[id] = i; const s = unitStats(p, id); if (![s.hp, s.atk, s.spd, s.rof].every(Number.isFinite) || !s.hp) ok(false, `stats ${id} ${i}`); }); } ok(true, 'data is complete'); });
T('economy', () => {
  const s = mk(), v = of(s, 0, 'villager').map(u => u.id), tree = s.resNear(...s.players[0].start, ['tree'], 40), sheep = of(s, 0, 'sheep')[0] || of(s, -1, 'sheep')[0];
  s.cmd(0, { c: 'smart', ids: v.slice(0, 2), id: tree.id, x: tree.x, y: tree.y }); s.cmd(0, { c: 'smart', ids: v.slice(2), id: sheep.id, x: sheep.x, y: sheep.y });
  run(s, 12); { const l = v.map(i => s.units.get(i)); ok(Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) > .1, 'workers on one tree do not stack'); } ok(s.players[0].pop === 5, 'sheep do not use up population'); const w0 = s.players[0].res.wood; run(s, 90); ok(s.players[0].res.wood > w0, 'villagers bring in wood'); ok(s.players[0].gather > 40, 'and food from sheep');
  const tc = of(s, 0, 'tc')[0]; s.cmd(0, { c: 'train', b: tc.id, t: 'villager' }); run(s, 30); ok(of(s, 0, 'villager').length === 5, 'town centre trains a villager');
  const q = s.ai.spot({}, 'house', tc.x, tc.y, 5, 12); s.cmd(0, { c: 'place', ids: v, t: 'house', x: q[0], y: q[1] }); run(s, 40); ok(of(s, 0, 'house')[0]?.pr === 1, 'house gets built'); ok(s.players[0].cap === 15, 'pop cap rises');
  s.players[0].res.wood = 999; const f = s.ai.spot({}, 'farm', tc.x, tc.y, 3, 12, 0); s.cmd(0, { c: 'place', ids: [v[0]], t: 'farm', x: f[0], y: f[1] }); run(s, 25); const g = s.players[0].gather; run(s, 60); ok(s.players[0].gather > g + 10 && s.units.get(v[0]).ord.t === 'farm', 'farmer works the new farm');
});
T('idle', () => {
  const s = mk(), v = of(s, 0, 'villager'); s.cmd(0, { c: 'stop', ids: [v[0].id] }); run(s, 9); ok(v.every(u => !u.ord), 'nobody rushes off at once'); run(s, 6); ok(!v[0].ord && v.slice(1).every(u => u.ord?.k === 'gather'), 'idle villagers find work, stopped ones stay'); run(s, 60); ok(s.players[0].gather > 20, 'and it pays');
  const q = mk(); q.cmd(0, { c: 'auto', v: false }); run(q, 30); ok(of(q, 0, 'villager').every(u => !u.ord), 'the setting turns it off'); const h = q.ai.spot({}, 'house', ...q.players[0].start, 5, 12), b = q.makeBld('house', 0, h[0], h[1], false); q.cmd(0, { c: 'auto', v: true }); run(q, 50); ok(b.pr >= 1, 'idle villagers finish a waiting building first');
});
T('races', () => {
  const s = mk({ mood: 'war', slots: ['morrowen', 'varkhul', 'sangrel', 'drakhan'].map((race, i) => ({ race, lvl: 1, human: i === 0 })) }), duel = (a, b, k = 3) => { const x = s.spawn(a, +a.at || 0, 40, 40); return x; };
  const w = s.spawn('uq_morrowen', 0, 48, 48), t = s.spawn('knight', 1, 51, 48); s.hurt(t, 1, 0, w); ok(t.slow > s.tick, 'hexes slow the target'); const v = s.spawn('infantry', 2, 48, 52); v.hp = 10; s.hurt(t, 20, 2, v); ok(Math.abs(v.hp - 13) < .01, 'vampires heal from damage dealt'); const f = s.spawn('uq_varkhul', 1, 60, 60), dummy = s.spawn('knight', 0, 61, 60), hit = () => { const h = dummy.hp; s.fire(f, s.stats(f), dummy); return h - dummy.hp; }, a = hit(); s.moon = true; const b = hit(); ok(Math.abs(b / a - 1.3) < .01, 'full moon strengthens werewolves'); s.time = 179; s.tick = 1790; s.moon = false; run(s, 3); ok(s.moon, 'the moon rises on schedule');
});
T('peace', () => {
  const s = mk(); run(s, 5); ok(!s.war(0, 1) && !s.war(1, 2), 'nobody starts at war');
  const a = s.spawn('infantry', 0, 30, 60), b = s.spawn('infantry', 1, 31, 60); run(s, 8); ok(a.hp === b.hp && a.hp === s.stats(a).hp || !s.war(0, 1) && a.hp > 0, 'peaceful soldiers do not fight');
  s.cmd(0, { c: 'dip', to: 1, a: 'war' }); ok(s.war(0, 1), 'war can be declared'); a.x = b.x + 1; a.y = b.y; run(s, 30); ok(!s.units.has(a.id) || !s.units.has(b.id) || a.hp < a.mh, 'and then they fight');
  s.dip.op[2][0] = 80; s.cmd(0, { c: 'dip', to: 2, a: 'trade' }); ok(s.dip.tr[0][2] === 1, 'friendly realm signs a trade pact'); s.time = 400; s.dip.op[2][0] = 95; s.cmd(0, { c: 'dip', to: 2, a: 'ally' }); ok(s.ally(0, 2), 'and then an alliance');
  const w = mk({ mood: 'war' }); ok(w.war(0, 1) && w.war(0, 2) && !w.war(1, 2), 'war-from-the-start option works');
});
T('incident', () => { const s = mk(); s.dipl.incident(); while (!s.asks.length) s.dipl.incident(); const q = s.asks[0]; ok(q.opts.length === 3, 'incident asks a question: ' + q.title); s.players[0].res = { food: 999, wood: 999, gold: 999, ore: 999, aether: 99 }; const o = s.dip.op[q.from][0]; s.cmd(0, { c: 'answer', id: q.id, i: 0 }); ok(!s.asks.includes(q) && s.dip.op[q.from][0] !== o, 'answer changes opinion'); });
T('upgrade', () => {
  const s = mk({ age: 2 }), p = s.players[0]; p.res = { food: 9999, wood: 9999, gold: 9999, ore: 9999, aether: 999 }; const b = s.makeBld('barracks', 0, p.start[0] + 5, p.start[1] + 5, true), u = s.spawn('infantry', 0, p.start[0], p.start[1] + 4), h = s.stats(u).hp;
  ok(s.stats(u).name === 'Man-at-Arms', 'starting in Castle Age grants earlier upgrades'); s.cmd(0, { c: 'tech', b: b.id, t: 'up_infantry_2' }); run(s, 45); ok(s.stats(u).name === 'Longswordsman' && s.stats(u).hp > h && u.hp === s.stats(u).hp, 'line upgrade lifts existing units');
  s.makeBld('university', 0, p.start[0] - 9, p.start[1] + 5, true); s.makeBld('siege', 0, p.start[0] - 9, p.start[1] - 9, true); const tc = of(s, 0, 'tc')[0]; s.cmd(0, { c: 'age', b: tc.id }); run(s, 95); ok(p.age === 3, 'age advances to ' + AGES[p.age].name);
});
T('space', () => {
  const s = mk({ age: 6 }), p = s.players[0]; p.res = { food: 9999, wood: 9999, gold: 9999, ore: 9999, aether: 999 }; const d = s.spawn('dropship', 0, p.start[0] + 6, p.start[1]), v = of(s, 0, 'villager').slice(0, 4); s.cmd(0, { c: 'smart', ids: v.map(u => u.id), id: d.id, x: d.x, y: d.y }); run(s, 15); ok(d.gar.length === 4, 'villagers board the dropship');
  const r = [...s.ress.values()].find(r => r.t === 'aether'); s.cmd(0, { c: 'unload', ids: [d.id], x: r.x, y: r.y }); run(s, 40); ok(d.gar.length === 0 && s.region(v[0].x) === 1, 'and land on the moon');
  const q = s.ai.spot({}, 'habitat', r.x, r.y, 2, 9, 0); s.cmd(0, { c: 'place', ids: v.map(u => u.id), t: 'habitat', x: q[0], y: q[1] }); run(s, 60); ok(of(s, 0, 'habitat')[0]?.pr === 1, 'habitat built on the moon'); const a0 = p.res.aether; run(s, 60); ok(p.res.aether > a0, 'aether mined: ' + Math.round(p.res.aether - a0));
  const f = s.spawn('frigate', 0, p.start[0], p.start[1]); s.cmd(0, { c: 'smart', ids: [f.id], x: r.x, y: r.y }); run(s, 25); ok(s.region(f.x) === 1, 'frigate flies to the moon'); s.cmd(0, { c: 'dip', to: 1, a: 'war' }); const e = s.spawn('frigate', 1, f.x + 4, f.y); run(s, 30); ok(!s.units.has(e.id) || e.hp < e.mh || f.hp < f.mh, 'and fights there');
  const bc = s.makeBld('beacon', 0, p.start[0] + 8, p.start[1] + 8, true); bc.ch = 180; const t = of(s, 1, 'tc')[0], hp = t.hp; s.cmd(0, { c: 'strike', b: bc.id, x: t.x, y: t.y }); ok(t.hp < hp, 'pulsar beacon strikes a distant town');
});
T('sea', () => { const s = mk({ map: 'isles', age: 2, seed: 11 }), p = s.players[0]; p.res.wood = 9999; p.res.gold = 9999; const c = { home: of(s, 0, 'tc')[0], comp: s.pf.compNear('land', ...p.start, 4) }, q = s.ai.dockSpot(c); ok(!!q, 'dock spot exists'); const d = s.makeBld('dock', 0, q[0], q[1], true); for (let i = 0; i < 3; i++) s.makeBld('house', 0, p.start[0] - 8 + i * 3, p.start[1] - 8, true); s.cmd(0, { c: 'train', b: d.id, t: 'transport' }); s.cmd(0, { c: 'train', b: d.id, t: 'galley' }); s.cmd(0, { c: 'train', b: d.id, t: 'fisher' }); run(s, 110); ok(of(s, 0, 'galley').length === 1, 'galley launched'); const f = of(s, 0, 'fisher')[0], r = s.resNear(f.x, f.y, ['fish'], 60); s.cmd(0, { c: 'smart', ids: [f.id], id: r.id, x: r.x, y: r.y }); const g = p.gather; run(s, 120); ok(p.gather > g, 'fishing pays'); });
T('save', () => { const s = mk(); run(s, 60); const j = JSON.parse(JSON.stringify(s.save())), t = new Sim(j.opts, j); ok(t.ents.size === s.ents.size && t.time === s.time, 'save and load round-trip'); run(t, 20); ok(t.time > s.time, 'loaded game keeps running'); });
T('win', () => { const s = mk(); run(s, 6); s.cmd(1, { c: 'resign' }); s.cmd(2, { c: 'resign' }); run(s, 3); ok(s.over && s.over.team === 0 && s.over.kind === 'conquest', 'last realm standing wins'); const w = mk({ age: 3 }); const p = w.players[0]; w.makeBld('wonder', 0, p.start[0] + 6, p.start[1] + 6, true); run(w, 8); ok(w.counts.some(c => c.kind === 'wonder'), 'wonder starts a countdown'); w.counts[0].end = w.time + 1; run(w, 3); ok(w.over?.kind === 'wonder', 'wonder victory'); const c = mk(); run(c, 6); c.dip.st = c.dip.st.map(r => r.map(() => 2)); run(c, 2); ok(c.counts.some(x => x.kind === 'concord'), 'universal alliance starts the Concord'); });
for (const [map, mood, mins, age] of [['heartland', 'volatile', 45, 0], ['isles', 'war', 25, 3], ['coast', 'uneasy', 22, 5]]) T('match-' + map, () => {
    const s = mk({ map, mood, age, slots: [{ name: 'You', human: true, race: 'aurelian' }, { race: 'gorrak', lvl: 2 }, { race: 'thalen', lvl: 2 }, { race: 'cogborn', lvl: 3 }] }); s.players[0].human = false; s.players[0].lvl = 2; const seen = new Set(), ex = new Set(); let worst = 0; const t0 = performance.now();
    for (let i = 0; i < mins * 600 && !s.over; i++) { const a = performance.now(); s.step(); worst = Math.max(worst, performance.now() - a); for (const f of s.fx) if (f.k === 'msg' && f.c) seen.add(`${Math.floor(s.time / 60)}m ${f.txt}`); else if (f.k === 'launch') ex.add('launch'); s.fx.length = 0; for (const k in s.ai.mem) if (s.ai.mem[k].ex?.s === 'sail') ex.add('sail'); if (i % 6000 === 5999) console.log(`  ${map} ${(i + 1) / 600}m`, s.players.map(p => `${p.dead ? 'X' : ''}${p.race.slice(0, 3)} a${p.age} v${p.vil} pop${p.pop}/${p.cap} mil${Math.round(p.mil)} idle${p.idle} ${Object.values(p.res).map(Math.round)}`).join(' | ')); }
    console.log('  ' + [...seen].slice(0, 40).join('\n  ')); console.log(`  avg tick ${((performance.now() - t0) / s.tick).toFixed(2)}ms worst ${worst.toFixed(0)}ms`, [...ex], s.over);
    ok(s.players.some(p => p.age > age), `${map}: AI advances (best age ${Math.max(...s.players.map(p => p.age))})`);
});
process.exit(bad ? 1 : 0);
