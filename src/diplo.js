// Relations between realms. Nobody starts as an enemy: opinion moves, and opinion makes wars.
import { RACES, BUILDINGS, isMil } from './data.js';
import { gm } from './rules.js';
import { INCIDENTS, QUARRELS } from './incidents.js';

export const MOODS = {
  calm: { name: 'Calm', base: 14, grace: 900, inc: 230, amb: .6, desc: 'Wars are rare and usually earned.' },
  uneasy: { name: 'Uneasy', base: 5, grace: 480, inc: 160, amb: 1, desc: 'Peace holds until something happens. Something will.' },
  volatile: { name: 'Volatile', base: -8, grace: 240, inc: 95, amb: 1.6, desc: 'Short tempers and frequent incidents.' },
  war: { name: 'War from the start', base: -15, grace: 240, inc: 160, amb: 1.4, desc: 'Every AI realm begins at war with you.' },
};
export const teamPlayers = (w, t) => w.players.filter(p => p.team === t);
export const leaderOf = (w, t) => teamPlayers(w, t).find(p => !p.dead) || teamPlayers(w, t)[0];
export const powerOf = (w, t) => 60 + teamPlayers(w, t).reduce((s, p) => s + (p.dead ? 0 : p.mil + p.age * 120 + (p.vil || 0) * 8), 0);
const ratio = (w, a, b) => powerOf(w, b) / powerOf(w, a);
const wars = (w, t) => w.dip.st[t].map((s, i) => s === 1 ? i : -1).filter(i => i >= 0 && teamPlayers(w, i).some(p => !p.dead));

/** Standing reasons that pull team a's opinion of team b up or down. */
export function factors(w, a, b) {
  const d = w.dip, A = leaderOf(w, a), ai = RACES[A.race].ai, m = MOODS[w.opts.mood] || MOODS.uneasy, f = [];
  const add = (txt, v) => { v = Math.round(v); if (v) f.push({ txt, v }); };
  add('General mood', m.base);
  add('Your reputation', teamPlayers(w, b).reduce((s, p) => s + gm(p, 'opinion').v, 0));
  add('Your embassies', teamPlayers(w, b).reduce((s, p) => s + gm(p, 'charm').v, 0) * 320);
  if (d.st[a][b] === 1) add('At war', -60);
  if (d.st[a][b] === 2) add('Allied', 40);
  if (d.tr[a][b]) add('Trade pact', 18);
  const foe = wars(w, a).filter(t => d.st[b][t] === 1).length; if (foe) add('Shared enemies', 22 * foe);
  const pals = d.st[a].filter((s, t) => s === 2 && t !== b && d.st[b][t] === 1).length; if (pals) add('You fight their ally', -30 * pals);
  if (d.fr[a][b]) add('Your buildings crowd their land', -Math.min(40, d.fr[a][b] * 6));
  if (d.tp[a][b] && d.st[a][b] !== 2) add('Your soldiers on their land', -Math.min(35, 6 + d.tp[a][b] * 3));
  const r = ratio(w, a, b); if (r > 1.6) add('Afraid of your strength', -Math.min(25, (r - 1.6) * 14) * m.amb);
  if (w.counts.some(c => c.team === b && c.kind !== 'concord')) add('You are about to win', -45);
  add('Their ambition', -ai.aggr * 5 * A.age * m.amb);
  if (d.trust[b] < 0) add('Your broken word', d.trust[b]);
  return f;
}
/** Would team a accept `act` from team b? Score above zero means yes. */
export function appraise(w, a, b, act, x = {}) {
  const d = w.dip, A = leaderOf(w, a), ai = RACES[A.race].ai, op = d.op[a][b], r = [], add = (t, v) => { r.push({ txt: t, v: Math.round(v) }); };
  add('Opinion of you', act === 'peace' ? op * .25 : act === 'demand' ? 0 : op);
  if (act === 'trade') { add('Love of profit', ai.greed * 25); add('Caution', -12); }
  if (act === 'ally') { add('The weight of an oath', -52 - ai.aggr * 12); if (!d.tr[a][b]) add('No trade pact yet', -25); const e = wars(w, a).filter(t => d.st[b][t] === 1).length; if (e) add('Shared enemies', e * 22); const n = d.st[b].filter(s => s === 2).length; if (n) add('Your other alliances', -n * 12); if (w.time < 300) add('Too early to say', -30); }
  if (act === 'peace') { const q = ratio(w, a, b); add(q > 1 ? 'Your strength' : 'Your weakness', Math.max(-45, Math.min(55, (q - 1) * 45))); add('War weariness', Math.min(45, (w.time - d.since[a][b]) / 60 * 4)); add('Pride', -22 - ai.aggr * 14); if (x.v) add('Your gold', x.v / 9); }
  if (act === 'join') { const t = x.t; add('Their view of the target', -d.op[a][t] * .8); add('Risk', -28 - Math.min(40, ratio(w, a, t) * 16)); if (d.st[a][b] === 2) add('Alliance', 38); if (d.st[a][t] === 2) add('The target is their ally', -80); add('Appetite for war', ai.aggr * 22); }
  if (act === 'demand') { add('Fear of you', Math.min(60, (ratio(w, a, b) - 1.5) * 45)); add('Honour', -ai.honor * 30); }
  if (act === 'withdraw') { add('Goodwill', 12); }
  return { score: r.reduce((s, q) => s + q.v, 0), why: r };
}

export class Diplomacy {
  constructor(w) { this.w = w; }
  init() {
    const w = this.w, n = Math.max(...w.players.map(p => p.team)) + 1, M = v => Array.from({ length: n }, () => Array(n).fill(v)), m = MOODS[w.opts.mood] || MOODS.uneasy;
    w.dip = { n, st: M(0), op: M(0), tr: M(0), till: M(0), since: M(0), fr: M(0), tp: M(0), warn: M(-999), log: Array.from({ length: n }, () => Array.from({ length: n }, () => [])), trust: Array(n).fill(0), cd: {}, next: m.inc * .8, nid: 1 };
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b) { w.dip.op[a][b] = m.base + (w.R() - .5) * 16; if (w.opts.mood === 'war' && (a === 0 || b === 0)) { w.dip.st[a][b] = 1; w.dip.op[a][b] = -50; } }
    this.bonuses();
  }
  bonuses() { for (const p of this.w.players) p.tb = this.w.players.filter(q => q !== p && !q.dead && this.w.ally(p.i, q.i)).map(q => q.race); }
  power(t) { return powerOf(this.w, t); }
  teamName(t) { const l = teamPlayers(this.w, t); return t === 0 && l.length > 1 ? 'Your league' : leaderOf(this.w, t).name; }
  race(t) { return RACES[leaderOf(this.w, t).race].name; }
  alive(t) { return teamPlayers(this.w, t).some(p => !p.dead); }
  say(from, to, txt, mood = '') { this.w.emit({ k: 'say', p: leaderOf(this.w, from).i, to, txt, m: mood }); }
  shift(a, b, v, why) { const d = this.w.dip; if (a === b || !this.alive(a)) return; d.op[a][b] = Math.max(-100, Math.min(100, d.op[a][b] + v)); if (why && Math.abs(v) >= 1) { d.log[a][b].unshift({ t: Math.round(this.w.time), txt: why, v: Math.round(v) }); d.log[a][b].length = Math.min(6, d.log[a][b].length); } }
  // ------------------------------------------------------------ events from the simulation
  killed(a, b, e) { if (a !== b) this.shift(b, a, e.k === 'b' ? -2 : -.5); }
  gift(a, b, v) { if (b === 0 && a !== 0) return; this.shift(b, a, Math.min(30, v / 14), 'You sent a gift'); this.say(b, a, v > 150 ? 'A generous hand is remembered here.' : 'We thank you for the gesture.', 'good'); }
  traded(a, b) { this.shift(b, a, .6); this.shift(a, b, .6); }
  wonder(t) { for (let a = 1; a < this.w.dip.n; a++) if (a !== t && this.alive(a)) { this.shift(a, t, -20, 'You built a Wonder'); if (t === 0 && this.w.dip.st[a][t] !== 1) this.say(a, 0, 'A Wonder? You mean to stand above us all. We shall see.', 'bad'); } }
  expansion(e) {
    const w = this.w, b = w.teamOf(e.o); let near = null, bd = 17;
    for (const t of w.blds.values()) if (t.t === 'tc' && w.teamOf(t.o) !== b) { const d = Math.hypot(t.x - e.x, t.y - e.y); if (d < bd) { bd = d; near = t; } }
    if (!near) return; const a = w.teamOf(near.o); if (w.dip.st[a][b] === 2) return;
    this.shift(a, b, ['castle', 'tower', 'barracks', 'tc'].includes(e.t) ? -16 : -8, `You raised a ${BUILDINGS[e.t].name} on their doorstep`);
    if (b === 0 && a > 0 && w.dip.st[a][b] !== 1) this.say(a, 0, `Your ${BUILDINGS[e.t].name} stands on our land. Think about that.`, 'bad');
  }
  // ------------------------------------------------------------ state changes
  setSt(a, b, v) { const d = this.w.dip; d.st[a][b] = d.st[b][a] = v; d.since[a][b] = d.since[b][a] = this.w.time; if (v === 1) d.tr[a][b] = d.tr[b][a] = 0; this.bonuses(); this.w.gridVer++; }
  war(a, b, why, just) {
    const w = this.w, d = w.dip; if (a === b || d.st[a][b] === 1 || !this.alive(a) || !this.alive(b)) return;
    const wasAlly = d.st[a][b] === 2, broke = wasAlly || w.time < d.till[a][b];
    const palsB = d.st[b].map((s, t) => s === 2 && t !== a ? t : -1).filter(t => t >= 0);
    this.setSt(a, b, 1); d.op[a][b] = Math.min(d.op[a][b], -40); this.shift(b, a, -45, 'You declared war');
    w.msg(-1, `${this.teamName(a)} declared war on ${this.teamName(b)}${why ? `: ${why}` : '.'}`, 'war'); w.emit({ k: 'war', a, b });
    if (broke) { d.trust[a] = Math.max(-40, d.trust[a] - 22); w.msg(-1, `${this.teamName(a)} broke ${wasAlly ? 'an alliance' : 'a truce'}. The other realms take note.`, 'war'); }
    for (let t = 1; t < d.n; t++) if (t !== a && t !== b && this.alive(t)) this.shift(t, a, broke ? -20 : just ? -2 : -9, broke ? 'You broke your word' : 'You started a war');
    for (const t of palsB) {
      if (!this.alive(t)) continue;
      if (t === 0) { this.ask(b, 0, 'Call to Arms', `${this.teamName(a)} has attacked your ally ${this.teamName(b)}. They call on your oath.`, [['Join the war', `War with ${this.teamName(a)}`], ['Stay out of it', 'Your ally will not forget']], 'call', { foe: a }); continue; }
      if (d.st[t][a] === 2) { this.shift(t, a, -40, 'You attacked their ally'); this.setSt(t, a, 0); } else if (d.op[t][b] > 45 || w.R() < .6) this.war(t, a, 'honouring an alliance', true);
    }
    w.asks = w.asks.filter(q => !(q.to === 0 && [a, b].includes(q.from) && [a, b].includes(0) && q.kind !== 'call'));
  }
  peace(a, b) { const w = this.w; this.setSt(a, b, 0); w.dip.till[a][b] = w.dip.till[b][a] = w.time + 300; w.dip.op[a][b] = Math.max(w.dip.op[a][b], -20); w.dip.op[b][a] = Math.max(w.dip.op[b][a], -20); for (const u of w.units.values()) { u.tgt = 0; } w.msg(-1, `${this.teamName(a)} and ${this.teamName(b)} have made peace. A five minute truce holds.`, 'good'); w.emit({ k: 'peace' }); }
  pact(a, b) { const d = this.w.dip; d.tr[a][b] = d.tr[b][a] = 1; this.shift(a, b, 6, 'Signed a trade pact'); this.shift(b, a, 6, 'Signed a trade pact'); this.w.msg(-1, `${this.teamName(a)} and ${this.teamName(b)} signed a trade pact.`, 'good'); this.w.gridVer++; }
  allyUp(a, b) { this.setSt(a, b, 2); this.shift(a, b, 10, 'Swore an alliance'); this.shift(b, a, 10, 'Swore an alliance'); this.w.msg(-1, `${this.teamName(a)} and ${this.teamName(b)} are now allies.`, 'good'); this.w.emit({ k: 'peace' }); }
  // ------------------------------------------------------------ requests made by human players
  request(p, to, act, no, x) {
    const w = this.w, d = w.dip, b = p.team, a = to; if (a === b || a == null || !d.st[a] || !this.alive(a)) return;
    const s = d.st[a][b];
    if (act === 'war') { if (s !== 1) this.war(b, a, '', d.op[a][b] < -35); return; }
    if (act === 'break') { if (s === 2) { this.setSt(a, b, 0); this.shift(a, b, -35, 'You ended the alliance'); } else if (d.tr[a][b]) { d.tr[a][b] = d.tr[b][a] = 0; this.shift(a, b, -14, 'You ended the trade pact'); } w.msg(-1, `${this.teamName(b)} ended an agreement with ${this.teamName(a)}.`); return; }
    if (act === 'praise' || act === 'insult') { if (this.cool(a, b, 'talk', 120)) return no('They have heard enough from you for now.'); if (act === 'praise') { this.shift(a, b, 4, 'You praised them'); this.say(a, b, 'Flattery. Go on.', 'good'); } else { this.shift(a, b, -18, 'You insulted them'); for (let t = 1; t < d.n; t++) if (d.st[t][a] === 1) this.shift(t, b, 6, 'You insulted their enemy'); this.say(a, b, 'I will remember that word for word.', 'bad'); } return; }
    if (this.cool(a, b, act, 75)) return no('They need time before hearing that again.');
    if ((act === 'trade' && (d.tr[a][b] || s === 1)) || (act === 'ally' && s !== 0) || (act === 'peace' && s !== 1) || (act === 'demand' && s !== 0)) return;
    if (act === 'peace' && x.v && p.res.gold < x.v) return no('Not enough gold.');
    const { score } = appraise(w, a, b, act, x);
    if (score > 0) {
      if (act === 'trade') { this.pact(a, b); this.say(a, b, 'Good. Let the carts roll.', 'good'); }
      if (act === 'ally') { this.allyUp(a, b); this.say(a, b, 'Then our enemies share a border with us both. Agreed.', 'good'); }
      if (act === 'peace') { if (x.v) { p.res.gold -= x.v; leaderOf(w, a).res.gold += x.v; } this.peace(a, b); this.say(a, b, 'Enough graves. Peace, then.', 'good'); }
      if (act === 'join') { this.say(a, b, 'We were waiting for someone to ask.', 'good'); this.war(a, x.t, `at the urging of ${this.teamName(b)}`, true); }
      if (act === 'demand') { const L = leaderOf(w, a), g = Math.round(Math.min(L.res.gold, 150 + L.age * 60)); L.res.gold -= g; p.res.gold += g; this.shift(a, b, -20, 'You extorted tribute'); this.say(a, b, 'Take it. We will not forget who asked.', 'bad'); w.msg(b, `${L.name} paid you ${g} gold.`, 'good'); }
    } else {
      if (act === 'demand') this.shift(a, b, -14, 'You demanded tribute');
      this.say(a, b, { trade: 'Not yet. Trust first, then trade.', ally: 'An alliance is a heavy word. Earn it.', peace: 'You started counting your dead too late. No.', join: 'That is your quarrel, not ours.', demand: 'You want gold? Come and ask for it in person.' }[act] || 'No.', act === 'demand' ? 'bad' : '');
    }
  }
  cool(a, b, k, s) { const c = this.w.dip.cd, i = `${a}.${b}.${k}`; if (c[i] > this.w.time) return true; c[i] = this.w.time + s; return false; }
  // ------------------------------------------------------------ questions put to the human team
  ask(from, to, title, text, opts, kind, data = {}, dur = 60) { const w = this.w; if (w.asks.filter(q => q.to === to).length > 2) return; w.asks.push({ id: w.dip.nid++, from, to, title, text, opts, kind, data, exp: w.time + dur }); w.emit({ k: 'ask', to, from: leaderOf(w, from).i, txt: text }); }
  answer(p, id, i, no) {
    const w = this.w, d = w.dip, q = w.asks.find(z => z.id === id); if (!q || q.to !== p.team || !q.opts[i]) return; const a = q.from, b = q.to;
    const kill = () => { w.asks = w.asks.filter(z => z !== q); };
    if (q.kind === 'inc') {
      const e = INCIDENTS[q.data.n].opts[i][1], L = this.teamName(a);
      for (const r in e.res || {}) if (e.res[r] < 0 && p.res[r] < -e.res[r]) return no(`That takes ${-e.res[r]} ${r}.`);
      for (const r in e.res || {}) p.res[r] += e.res[r];
      let op = e.op || 0; if (e.luck) { if (w.R() > e.luck[0]) { op = e.luck[1]; w.msg(b, e.luck[2].replace('{L}', L), 'war'); } else if (!op) op = 2; }
      this.shift(a, b, op, q.title); if (e.others) for (let t = 1; t < d.n; t++) if (t !== a) this.shift(t, b, e.others, q.title);
      this.say(a, b, op >= 15 ? 'You have made a friend today.' : op > 0 ? 'Fair enough. We will speak again.' : op > -10 ? 'I see.' : 'So that is how it will be.', op > 0 ? 'good' : op < -9 ? 'bad' : ''); return kill();
    }
    if (q.kind === 'ult') { if (i === 0) { if (p.res.gold < q.data.g) return no('Not enough gold.'); p.res.gold -= q.data.g; leaderOf(w, a).res.gold += q.data.g; this.shift(a, b, 22, 'You paid their price'); this.say(a, b, 'Wise. The spears go back on the wall.', ''); } else { kill(); this.war(a, b, 'an ultimatum was refused', true); this.say(a, b, 'Then steel will settle it.', 'bad'); } }
    else if (q.kind === 'call') { if (i === 0) this.war(b, q.data.foe, 'honouring an alliance', true); else { this.shift(a, b, -35, 'You ignored a call to arms'); } }
    else if (q.kind === 'join') { if (i === 0) { this.shift(a, b, 25, 'You joined their war'); this.war(b, q.data.foe, `at the side of ${this.teamName(a)}`, true); } else this.shift(a, b, -6, 'You stayed out of their war'); }
    else if (i === 0) { if (q.kind === 'trade' && d.st[a][b] !== 1) this.pact(a, b); if (q.kind === 'ally' && d.st[a][b] === 0) this.allyUp(a, b); if (q.kind === 'peace' && d.st[a][b] === 1) { if (q.data.g) { const L = leaderOf(w, a), g = Math.min(L.res.gold, q.data.g); L.res.gold -= g; p.res.gold += g; } this.peace(a, b); } }
    else this.shift(a, b, -4, 'You turned them down');
    kill();
  }
  // ------------------------------------------------------------ once per game second
  second() {
    const w = this.w, d = w.dip, m = MOODS[w.opts.mood] || MOODS.uneasy, T = w.time, sec = Math.floor(T);
    for (const q of [...w.asks]) if (T > q.exp) { const def = q.kind === 'inc' ? -1 : q.opts.length - 1; if (def < 0) { this.shift(q.from, q.to, -7, 'You never replied'); w.asks = w.asks.filter(z => z !== q); } else { const p = leaderOf(w, q.to); this.answer(p, q.id, def, () => {}); w.asks = w.asks.filter(z => z !== q); } }
    if (sec % 4 === 0) this.borders();
    for (let t = 0; t < d.n; t++) if (d.trust[t] < 0) d.trust[t] = Math.min(0, d.trust[t] + .015);
    for (let a = 1; a < d.n; a++) {
      if (!this.alive(a)) continue; const A = leaderOf(w, a), ai = RACES[A.race].ai, myWars = wars(w, a);
      for (let b = 0; b < d.n; b++) {
        if (a === b || !this.alive(b)) continue; const s = d.st[a][b];
        const goal = factors(w, a, b).reduce((x, f) => x + f.v, 0); d.op[a][b] += (Math.max(-100, Math.min(100, goal)) - d.op[a][b]) * .0032;
        if (d.tp[a][b] && s === 0) { d.op[a][b] -= Math.min(.25, d.tp[a][b] * .03); if (b === 0 && T - d.warn[a][b] > 100) { d.warn[a][b] = T; this.say(a, 0, 'Your soldiers are at our gates. Call them home.', 'bad'); } }
        const op = d.op[a][b], r = ratio(w, a, b);
        if (s === 0 && T > m.grace && T > d.till[a][b] && myWars.length < (ai.aggr > .6 ? 2 : 1)) {
          const angry = op < -42 + ai.honor * -6 && r < 2.2, prey = ai.aggr > .55 && r < .55 && op < 5;
          if ((angry && w.R() < .02) || (prey && w.R() < .0016 * m.amb)) {
            if (b === 0 && !w.asks.some(q => q.from === a) && !this.cool(a, 0, 'ult', 240)) { const g = 120 + A.age * 90; this.ask(a, 0, 'Ultimatum', angry ? `${A.name} has run out of patience. Pay ${g} gold for the wrongs done to the ${this.race(a)}, or meet their army.` : `${A.name} has counted your spears and found them few. ${g} gold buys another season of peace.`, [['Pay', `${g} gold`], ['Refuse', 'They will declare war']], 'ult', { g }); }
            else if (b !== 0) this.war(a, b, angry ? 'old grudges' : 'conquest', angry);
          }
        }
        if (s === 2 && op < 5 && w.R() < .02) { this.setSt(a, b, 0); w.msg(-1, `${this.teamName(a)} ended its alliance with ${this.teamName(b)}.`, 'war'); }
        if (sec % 20 === (a * 3) % 20) {
          if (s === 1 && T - d.since[a][b] > 150) { const mine = appraise(w, a, b, 'peace').score; if (mine > 0) { if (b === 0) { if (!this.cool(a, 0, 'po', 150)) { const g = r > 1.8 ? 100 + A.age * 60 : 0; this.ask(a, 0, 'An Offer of Peace', `${A.name} asks to end the war${g ? ` and offers ${g} gold` : ''}.`, [['Accept peace', 'Five minute truce'], ['Fight on', '']], 'peace', { g }); } } else if (appraise(w, b, a, 'peace').score > 0) this.peace(a, b); } }
          if (s === 0 && b === 0) {
            if (!d.tr[a][b] && op > 18 && T > 150 && !this.cool(a, 0, 'to', 300)) this.ask(a, 0, 'A Trade Pact', `${A.name} proposes open gates and lower tolls between your peoples.`, [['Agree', 'Traders earn 25% more'], ['Decline', '']], 'trade');
            else if (d.tr[a][b] && op > 62 && T > 420 && !this.cool(a, 0, 'ao', 400)) this.ask(a, 0, 'An Alliance', `${A.name} offers an alliance: shared sight, shared wars.`, [['Swear it', 'You may be called to war'], ['Decline', '']], 'ally');
            else if (myWars.length && op > 25 && d.st[0][myWars[0]] === 0 && !this.cool(a, 0, 'jo', 300)) this.ask(a, 0, 'Join Our War', `${A.name} is at war with ${this.teamName(myWars[0])} and asks for your help.`, [['Join them', `War with ${this.teamName(myWars[0])}`], ['Stay neutral', '']], 'join', { foe: myWars[0] });
          }
          if (s === 0 && b > a) { if (!d.tr[a][b] && op > 14 && d.op[b][a] > 14) this.pact(a, b); else if (op > 60 && d.op[b][a] > 60 && w.R() < .25) this.allyUp(a, b); }
        }
      }
    }
    if (T > d.next) { d.next = T + m.inc * (.6 + w.R() * .8); this.incident(); }
  }
  borders() {
    const w = this.w, d = w.dip, seats = [...w.blds.values()].filter(b => (b.t === 'tc' || b.t === 'castle' || b.t === 'habitat') && b.pr >= 1).map(b => ({ x: b.x, y: b.y, t: w.teamOf(b.o), r: b.t === 'habitat' ? 9 : 15 }));
    for (const r of d.fr) r.fill(0); for (const r of d.tp) r.fill(0);
    for (const b of w.blds.values()) if (!BUILDINGS[b.t].wall && b.t !== 'farm') { const t = w.teamOf(b.o); let own = 1e9; for (const s of seats) if (s.t === t) own = Math.min(own, Math.hypot(s.x - b.x, s.y - b.y)); for (const s of seats) if (s.t !== t) { const q = Math.hypot(s.x - b.x, s.y - b.y); if (q < s.r + 1 && q < own) d.fr[s.t][t]++; } }
    for (const u of w.units.values()) if (u.o >= 0 && !u.in) { const st = w.stats(u); if (!isMil(st.cls) || !st.atk || u.t === 'scout') continue; const t = w.teamOf(u.o); for (const s of seats) if (s.t !== t && Math.hypot(s.x - u.x, s.y - u.y) < s.r - 1) { d.tp[s.t][t]++; break; } }
  }
  incident() {
    const w = this.w, d = w.dip, ais = []; for (let t = 1; t < d.n; t++) if (this.alive(t)) ais.push(t); if (!ais.length) return;
    const pick = l => l[Math.floor(w.R() * l.length)], can = ais.filter(t => d.st[t][0] === 0 && !w.asks.some(q => q.from === t));
    if (this.alive(0) && can.length && (w.R() < .68 || ais.length < 2)) {
      const a = pick(can), age = Math.max(leaderOf(w, 0).age, leaderOf(w, a).age), used = d.used = d.used || [], pool = INCIDENTS.map((x, n) => n).filter(n => INCIDENTS[n].a[0] <= age && INCIDENTS[n].a[1] >= age); let l = pool.filter(n => !used.includes(n)); if (!l.length) { d.used = []; l = pool; } if (!l.length) return;
      const n = pick(l), I = INCIDENTS[n], fill = s => s.replaceAll('{L}', this.teamName(a)).replaceAll('{R}', this.race(a)); (d.used = d.used || []).push(n);
      this.ask(a, 0, I.title, fill(I.text), I.opts.map(([t, e]) => [fill(t), [...Object.entries(e.res || {}).map(([r, v]) => `${v > 0 ? '+' : '−'}${Math.abs(v)} ${r}`), e.luck ? 'a gamble' : (e.op > 0 ? 'relations up' : e.op < 0 ? 'relations down' : '')].filter(Boolean).join(', ')]), 'inc', { n }, 75);
    } else if (ais.length > 1) { const a = pick(ais), b = pick(ais.filter(t => t !== a)); if (d.st[a][b] === 1) return; const [t, v] = pick(QUARRELS); this.shift(a, b, v); this.shift(b, a, v); w.msg(-1, `${this.teamName(a)} and ${this.teamName(b)} ${t}.`); }
  }
}
