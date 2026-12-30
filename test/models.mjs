// Builds every model once and reports broken geometry.
import { UNITS, BUILDINGS, RACE_IDS } from '../src/data.js';
import { unitModel, bldModel, resModel } from '../src/models.js';
let n = 0, tri = 0, max = ['', 0], bad = 0;
const see = (k, g) => { const p = g.attributes.position; n++; tri += p.count / 3; if (p.count / 3 > max[1]) max = [k, p.count / 3]; if (!p.count || !p.array.every(Number.isFinite)) { bad++; console.log('FAIL', k); } };
for (const r of RACE_IDS) { for (const u in UNITS) if (!UNITS[u].race || UNITS[u].race === r) UNITS[u].tiers.forEach((_, i) => see(`${u}${i}${r}`, unitModel(u, i, r))); for (const l of ['vill0,axe', 'vill1,pick', 'vill2,hoe', 'vill3,hammer', 'vill0,']) see(l + r, unitModel('villager', 0, r, l)); for (const b in BUILDINGS) for (let e = 0; e < 5; e++) see(b + e + r, bldModel(b, e, r)); }
for (const k of ['tree.0', 'tree.1', 'tree.2', 'tree.3', 'tree.4', 'gold.0', 'ore.0', 'aether.0', 'berry.0', 'fish.0', 'meat.0', 'relic.0', 'tuft.0', 'rock.0']) see(k, resModel(k));
console.log(bad ? 'FAIL' : 'ok  ', n, 'models, average', Math.round(tri / n), 'triangles, largest', ...max); process.exit(bad ? 1 : 0);
