# Truce of Ages

- `src/sim.js` is the host-run simulation (10 ticks per game second, no DOM). `rules.js` is shared with network clients and the UI. Keep simulation state plain JSON: saving is `JSON.stringify`.
- `src/data.js` holds all content; unit lines upgrade every existing unit when a tier is researched. `incidents.js` holds diplomatic events.
- Both worlds share one grid: the moon starts at `mx`, `region(x)` says which world. Only `space` units cross.
- All human players are team 0. Opinions are per team in `dip.op[a][b]`; `factors()` gives the reasons shown in the UI.
- Models are built in code (`models.js`); no asset files.
- Run `npm run build` before committing: GitHub Pages serves `game.js` from main. Bump `PROTO` in `net.js` when messages or rules change.
- Tests must stay muted (`?mute`) and never lock the pointer. Both suites run their parts in parallel; pass a part name to run one.
