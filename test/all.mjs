// Runs every part of the rules suite side by side.
import { spawn } from 'node:child_process';
const parts = ['data', 'economy', 'idle', 'races', 'peace', 'incident', 'upgrade', 'space', 'sea', 'save', 'win', 'match-heartland', 'match-isles', 'match-coast'];
let bad = 0, queue = [...parts];
const next = () => { const p = queue.shift(); if (!p) return; return new Promise(r => { let out = ''; const c = spawn(process.execPath, ['test/sim.mjs', p]); c.stdout.on('data', d => out += d); c.stderr.on('data', d => out += d); c.on('close', k => { if (k) bad++; console.log(`--- ${p}\n${out.trim()}`); r(next()); }); }); };
await Promise.all([1, 2, 3, 4].map(next));
console.log(bad ? `${bad} part(s) failed` : 'all parts passed'); process.exit(bad ? 1 : 0);
