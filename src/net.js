// Peer-to-peer play: the host runs the match, friends send commands and receive changes.
import { Peer } from 'peerjs';
import { World } from './rules.js';
export const PROTO = 2, PREFIX = 'truce-of-ages-v1-';
const r2 = v => Math.round(v * 100) / 100;
export function enc(e) {
  if (e.k === 'u') return ['u', e.id, e.t, e.o, r2(e.x), r2(e.y), Math.round(e.f * 20) / 20, Math.ceil(e.hp), e.a, e.in || 0, e.relic || 0, e.cr || 0, Math.floor(e.ca || 0), e.ord ? e.ord.k : 0, e.ord?.t || 0, e.st || 0, e.gar || 0, e.oq?.length || 0, e.ord?.id || 0];
  if (e.k === 'b') return ['b', e.id, e.t, e.o, e.tx, e.ty, Math.ceil(e.hp), Math.round(e.mh), Math.floor(e.pr * 100) / 100, e.q.map(q => [q.k, q.id, Math.round(q.t * 2) / 2, q.T]), e.gar, e.ral || 0, e.ch == null ? -1 : Math.floor(e.ch), e.relics || 0, e.hold || 0, e.amt ? Math.round(e.amt / 10) * 10 : 0];
  return ['r', e.id, e.t, e.x, e.y, e.t === 'relic' ? 1 : Math.ceil(e.amt / 20) * 20];
}
export class Mirror extends World { // a client's copy of the match
  constructor(s) { super(); this.isMirror = true; this.opts = s.opts; s.map.terr = Uint8Array.from(s.map.terr, Number); this.setMap(s.map); this.head(s.head); for (const a of s.ents) this.put(a); }
  head(h) { Object.assign(this, h); }
  put(a) {
    let e = this.ents.get(a[1]); const fresh = !e; if (fresh) e = { k: a[0], id: a[1] };
    if (a[0] === 'u') { [, , e.t, e.o, e.x, e.y, e.f, e.hp, e.a, e.in, e.relic, e.cr, e.ca] = a; e.ord = a[13] ? { k: a[13], t: a[14], id: a[18] } : null; e.st = a[15]; e.gar = a[16] || undefined; e.oq = Array(a[17]).fill(0); }
    else if (a[0] === 'b') { [, , e.t, e.o, e.tx, e.ty, e.hp, e.mh, e.pr] = a; e.q = a[9].map(q => ({ k: q[0], id: q[1], t: q[2], T: q[3] })); e.gar = a[10]; e.ral = a[11] || null; if (a[12] >= 0) e.ch = a[12]; e.relics = a[13]; e.hold = a[14]; e.amt = a[15]; }
    else[, , e.t, e.x, e.y, e.amt] = a;
    if (fresh) { if (e.k === 'b') { const s = this.size(e.t); e.x = e.tx + s / 2; e.y = e.ty + s / 2; } this.add(e); }
  }
  size(t) { return this.B[t].size; }
}
import { BUILDINGS } from './data.js'; Mirror.prototype.B = BUILDINGS;
export const headOf = s => ({ players: s.players, dip: s.dip, counts: s.counts, asks: s.asks, market: s.market, time: s.time, over: s.over, relicTotal: s.relicTotal });

export class Host {
  constructor(on) { this.on = on; this.conns = []; this.last = new Map(); }
  open() {
    return new Promise((ok, no) => {
      const code = Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join(''), p = this.peer = new Peer(PREFIX + code); let done = false;
      p.on('open', () => { done = true; this.code = code; ok(code); }); p.on('error', e => { if (e.type === 'unavailable-id' && !done) { p.destroy(); this.open().then(ok, no); } else if (!done) no(e); }); p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { try { p.reconnect(); } catch { } }, 2000); });
      p.on('connection', c => { c.on('data', m => { try { m = JSON.parse(m); } catch { return; } this.on(c, m); }); const bye = () => { if (this.conns.includes(c)) { this.conns = this.conns.filter(q => q !== c); this.on(c, { t: 'bye' }); } }; c.on('close', bye); c.on('error', bye); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') bye(); }); });
    });
  }
  send(c, m) { if (c.open) c.send(JSON.stringify(m)); }
  all(m, only) { const s = JSON.stringify(m); for (const c of this.conns) if (c.open && (!only || only(c))) c.send(s); }
  full(sim, c) { for (const e of sim.ents.values()) if (!this.last.has(e.id)) this.last.set(e.id, JSON.stringify(enc(e))); this.send(c, { t: 'start', you: c.pid, s: { opts: sim.opts, map: { N: sim.N, W: sim.W, H: sim.H, mx: sim.mx, terr: [...sim.terr].join('') }, head: headOf(sim), ents: [...sim.ents.values()].map(enc) } }); }
  snap(sim, fx, head) {
    if (!this.conns.length) return; const up = [], gone = [];
    for (const e of sim.ents.values()) { if (e.k === 'r') { const q = Math.ceil(e.amt / 20); if (e.nq === q && this.last.has(e.id)) continue; e.nq = q; } const s = JSON.stringify(enc(e)); if (this.last.get(e.id) !== s) { this.last.set(e.id, s); up.push(s); } }
    for (const id of this.last.keys()) if (!sim.ents.has(id)) { this.last.delete(id); gone.push(id); }
    const m = `{"t":"s","g":${JSON.stringify(gone)},"u":[${up.join()}],"f":${JSON.stringify(fx)}${head ? `,"h":${JSON.stringify(headOf(sim))}` : ''}}`; for (const c of this.conns) if (c.open && c.live) c.send(m);
  }
  close() { this.peer?.destroy(); this.conns = []; }
}
export class Client {
  constructor(on) { this.on = on; }
  join(code) {
    return new Promise((ok, no) => {
      const p = this.peer = new Peer(); const t = setTimeout(() => no(new Error('timeout')), 20000); p.on('error', e => { clearTimeout(t); no(e); });
      p.on('open', () => { const c = this.c = p.connect(PREFIX + code.toUpperCase().trim(), { reliable: true }); c.on('open', () => { clearTimeout(t); ok(); }); c.on('data', m => this.on(JSON.parse(m))); c.on('close', () => this.on({ t: 'bye' })); });
    });
  }
  send(m) { if (this.c?.open) this.c.send(JSON.stringify(m)); }
  close() { this.peer?.destroy(); }
}
export function apply(w, m) { for (const id of m.g) { const e = w.ents.get(id); if (e) w.del(e); } if (m.h) w.head(m.h); for (const a of m.u) w.put(a); }
