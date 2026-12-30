// All game content lives here: ages, races, unit lines, buildings, techs, voice lines.
export const RES = ['food', 'wood', 'gold', 'ore', 'aether'];
export const RES_NAME = { food: 'Food', wood: 'Wood', gold: 'Gold', ore: 'Ore', aether: 'Aether' };

export const AGES = [
  { name: 'Hearth Age', cost: {}, time: 0 },
  { name: 'Feudal Age', cost: { food: 500 }, time: 60 },
  { name: 'Castle Age', cost: { food: 800, gold: 200 }, time: 75 },
  { name: 'Imperial Age', cost: { food: 1000, gold: 800 }, time: 90 },
  { name: 'Industrial Age', cost: { food: 1200, gold: 900, ore: 400 }, time: 95 },
  { name: 'Modern Age', cost: { food: 1500, gold: 1200, ore: 700 }, time: 100 },
  { name: 'Orbital Age', cost: { food: 1800, gold: 1500, ore: 1000 }, time: 110 },
  { name: 'Pulsar Age', cost: { food: 2000, gold: 1800, ore: 1200, aether: 400 }, time: 120 },
];

// ---------------------------------------------------------------- races
// Effects: {s:stat, c:[classes or line ids]|'*', v:add, m:multiply} change units;
//          {g:key, v|m} change the whole realm.
export const RACES = {
  aurelian: {
    folk: 'Humans', name: 'Aurelians', kind: 'Humans of the river cities', skin: 0xd9a877, hair: 0x4a2f1c, tall: 1, wide: 1,
    leader: ['Consul Merova', 'Prefect Aldous Vane', 'Regent Isaura'],
    perks: ['Ages cost 15% less', 'Trade carts earn 25% more gold', 'Every realm starts 10 points friendlier'],
    team: 'Allies pay no tribute fee',
    effs: [{ g: 'agecost', m: .85 }, { g: 'trade', m: 1.25 }, { g: 'opinion', v: 10 }],
    voice: { pitch: 1, rate: 1 }, words: ['Salve!', 'Ave.', 'Concordia!', 'By the river.'],
    ai: { aggr: .35, greed: .6, honor: .7 },
    ut: ['Grand Treaties', 'Buildings 25% tougher, trade 25% richer', [{ g: 'bldhp', m: 1.25 }, { g: 'trade', m: 1.25 }]],
  },
  khazrin: {
    folk: 'Dwarves', name: 'Khazrin', kind: 'Dwarves of the deep halls', skin: 0xc98d68, hair: 0xb5491c, tall: .78, wide: 1.25, beard: 1,
    leader: ['Thane Borrik Coalbeard', 'High Smith Dunna', 'Lord Under-Hill Gromm'],
    perks: ['Mine gold and ore 25% faster', 'Buildings have 20% more hit points', 'Infantry carry +1 armour but walk 8% slower'],
    team: 'Allied towers have +1 range',
    effs: [{ g: 'gather_gold', m: 1.25 }, { g: 'gather_ore', m: 1.25 }, { g: 'bldhp', m: 1.2 }, { s: 'am', c: ['inf'], v: 1 }, { s: 'ap', c: ['inf'], v: 1 }, { s: 'spd', c: ['inf'], m: .92 }],
    voice: { pitch: .45, rate: .92 }, words: ['Dorgun!', 'Khaz-ruk.', 'Stone and beard!', 'Hrmph.'],
    ai: { aggr: .4, greed: .8, honor: .75 },
    ut: ['Runeforged Barrels', 'Siege and artillery +25% attack', [{ s: 'atk', c: ['siege'], m: 1.25 }]],
  },
  thalen: {
    folk: 'Elves', name: 'Thalen', kind: 'Elves of the long wood', skin: 0xeac9a8, hair: 0xe8dca0, tall: 1.12, wide: .85, ears: 1,
    leader: ['Lady Ysmerel', 'Warden Caelith', 'The Quiet Queen Orlaith'],
    perks: ['Chop wood 20% faster', 'Archer line has +1 range', 'All units see 2 tiles further'],
    team: 'Allied villagers chop 5% faster',
    effs: [{ g: 'gather_wood', m: 1.2 }, { s: 'rng', c: ['arch'], v: 1 }, { s: 'los', c: '*', v: 2 }],
    voice: { pitch: 1.45, rate: .95 }, words: ['Elen thal.', 'Sylá.', 'Under leaf.', 'Ae, noro.'],
    ai: { aggr: .25, greed: .3, honor: .85 },
    ut: ['Heartwood Bows', 'Archer line attacks 20% faster', [{ s: 'rof', c: ['arch'], m: .83 }]],
  },
  gorrak: {
    folk: 'Orcs', name: 'Gorrak', kind: 'Orc clans of the red steppe', skin: 0x6f9a4a, hair: 0x1c1c1c, tall: 1.08, wide: 1.3, tusks: 1,
    leader: ['Warchief Urgza', 'Old Mother Skarn', 'Khan Drogath'],
    perks: ['Infantry have 15% more hit points', 'Barracks and stables train 20% faster', 'Kills plunder 5 gold', 'Realms start 8 points warier'],
    team: 'Allied infantry move 5% faster',
    effs: [{ s: 'hp', c: ['inf'], m: 1.15 }, { g: 'train_barracks', m: 1.25 }, { g: 'train_stable', m: 1.25 }, { g: 'plunder', v: 5 }, { g: 'opinion', v: -8 }],
    voice: { pitch: .3, rate: .85 }, words: ['Lok-gar!', 'Grah!', 'Zug nakh.', 'Blood and dust!'],
    ai: { aggr: .8, greed: .5, honor: .45 },
    ut: ['Blood Oath', 'Infantry +20% attack', [{ s: 'atk', c: ['inf'], m: 1.2 }]],
  },
  nerai: {
    folk: 'Merfolk', name: 'Nerai', kind: 'Tide-folk of the reefs', skin: 0x4fa6a8, hair: 0x1f5e86, tall: 1.02, wide: .95, fins: 1,
    leader: ['Tidecaller Ooluma', 'Admiral Pel-Shii', 'The Pearl Matron'],
    perks: ['Ships cost 20% less', 'Ships have 15% more hit points', 'Fishing boats work 30% faster', 'Farms hold 50 more food'],
    team: 'Allied docks train 15% faster',
    effs: [{ g: 'cost', c: ['ship'], m: .8 }, { s: 'hp', c: ['ship'], m: 1.15 }, { g: 'gather_fish', m: 1.3 }, { g: 'farmfood', v: 50 }],
    voice: { pitch: 1.2, rate: .85 }, words: ['Shoolah.', 'With the tide.', 'Pel-pel!', 'Deep be kind.'],
    ai: { aggr: .35, greed: .5, honor: .65 },
    ut: ['Riptide Drills', 'Ships attack 20% faster and sail 10% faster', [{ s: 'rof', c: ['ship'], m: .83 }, { s: 'spd', c: ['ship'], m: 1.1 }]],
  },
  zephyri: {
    folk: 'Birdfolk', name: 'Zephyri', kind: 'Winged folk of the high crags', skin: 0xe2d2b0, hair: 0xc97a2b, tall: 1.05, wide: .85, beak: 1,
    leader: ['Skylord Kereek', 'Matriarch Aiyana Highwind', 'Talon-Prince Rukh'],
    perks: ['Mounted units and vehicles move 10% faster', 'Aircraft cost 20% less', 'Aircraft have 15% more hit points', 'Villagers walk 10% faster'],
    team: 'Allied aircraft see 3 tiles further',
    effs: [{ s: 'spd', c: ['cav', 'veh', 'vil'], m: 1.1 }, { g: 'cost', c: ['air'], m: .8 }, { s: 'hp', c: ['air'], m: 1.15 }],
    voice: { pitch: 1.75, rate: 1.15 }, words: ['Kree!', 'Skree-ah!', 'Wind take us.', 'High and swift.'],
    ai: { aggr: .5, greed: .35, honor: .6 },
    ut: ['Stormriders', 'Mounted units and aircraft +20% attack', [{ s: 'atk', c: ['cav', 'air'], m: 1.2 }]],
  },
  cogborn: {
    folk: 'Clockwork', name: 'Cogborn', kind: 'Clockwork minds that built themselves', skin: 0xb08d57, hair: 0x5a5148, tall: 1, wide: 1.1, robot: 1,
    leader: ['Prime Unit Tessel', 'Overseer 9-Gauge', 'The Grand Escapement'],
    perks: ['Vehicles and siege cost 15% less', 'Research is 20% cheaper', 'Units slowly repair themselves', 'Farm work is 10% slower'],
    team: 'Allied technology finishes 10% faster',
    effs: [{ g: 'cost', c: ['veh', 'siege'], m: .85 }, { g: 'techcost', m: .8 }, { g: 'regen', v: .25 }, { g: 'gather_farm', m: .9 }],
    voice: { pitch: .1, rate: 1.1 }, words: ['Acknowledged.', 'Tick. Tock.', 'Gears aligned.', 'Processing.'],
    ai: { aggr: .45, greed: .55, honor: .9 },
    ut: ['Perpetual Motion', 'Vehicles +20% hit points and faster self-repair', [{ s: 'hp', c: ['veh'], m: 1.2 }, { g: 'regen', v: .5 }]],
  },
  umbran: {
    folk: 'Star seers', name: 'Umbrans', kind: 'Star-touched seers who fell from the sky', skin: 0x7a62a8, hair: 0xd8d0ff, tall: 1.15, wide: .8, eyes: 1,
    leader: ['Oracle Nyxa', 'He Who Counts Stars', 'Speaker Vael of the Ninth Moon'],
    perks: ['Mine aether 30% faster', 'Spacecraft have 20% more hit points', 'Monks convert 30% faster', 'Relics yield double gold'],
    team: 'Allied monks heal 25% faster',
    effs: [{ g: 'gather_aether', m: 1.3 }, { s: 'hp', c: ['space'], m: 1.2 }, { g: 'convert', m: 1.3 }, { g: 'relicgold', m: 2 }],
    voice: { pitch: .8, rate: .75 }, words: ['We foresaw this.', 'Nyth-ora.', 'The stars lean closer.', 'It was written.'],
    ai: { aggr: .4, greed: .3, honor: .55 },
    ut: ['Event Horizon', 'Pulsar and laser troops +15% attack; spacecraft +1 range', [{ s: 'atk', c: ['inf', 'arch', 'space'], m: 1.15 }, { s: 'rng', c: ['space'], v: 1 }]],
  },
  morrowen: {
    folk: 'Witches', name: 'Morrowen', kind: 'Witches of the drowned forest', skin: 0xb7c79a, hair: 0x2c2238, tall: 1.03, wide: .88, hat: 1, bare: 1,
    leader: ['Grandmother Hesk', 'Mistress Ravenna Thorn', 'The Three Who Stir'],
    perks: ['Hexcasters slow whoever they hit', 'Gather berries and meat 30% faster', 'Monks convert 25% faster and heal 50% more', 'Infantry have 8% fewer hit points'],
    team: 'Allied monks heal 15% faster',
    effs: [{ g: 'gather_food', m: 1.3 }, { g: 'convert', m: 1.25 }, { g: 'heal', m: 1.5 }, { s: 'hp', c: ['inf'], m: .92 }],
    voice: { pitch: 1.5, rate: .88 }, words: ['Heh heh heh.', 'Bubble and bone.', 'A curse on it.', 'The cauldron knows.'],
    ai: { aggr: .4, greed: .45, honor: .4 },
    ut: ['Black Sabbath', 'Hexcasters and archers attack 20% faster', [{ s: 'rof', c: ['arch'], m: .83 }]],
  },
  varkhul: {
    folk: 'Werewolves', name: 'Varkhul', kind: 'Werewolf packs of the northern pines', skin: 0x6e5a48, hair: 0x4a3a2e, tall: 1.12, wide: 1.2, wolf: 1, bare: 1,
    leader: ['Alpha Hroth Greymane', 'Moonmother Ysolf', 'Old Fang Vesna'],
    perks: ['Under the full moon (1 minute in every 4) fighters hit 30% harder, run 12% faster and heal', 'Infantry walk 8% faster', 'All units see 1 tile further', 'Mine gold 10% slower'],
    team: 'Allied infantry see 2 tiles further',
    effs: [{ g: 'moon', v: 1 }, { s: 'spd', c: ['inf'], m: 1.08 }, { s: 'los', c: '*', v: 1 }, { g: 'gather_gold', m: .9 }],
    voice: { pitch: .25, rate: .95 }, words: ['Awooo!', 'Grrrah.', 'The pack hunts.', 'I smell them.'],
    ai: { aggr: .7, greed: .3, honor: .7 },
    ut: ['Blood Moon', 'Infantry +15% attack and +10% hit points', [{ s: 'atk', c: ['inf'], m: 1.15 }, { s: 'hp', c: ['inf'], m: 1.1 }]],
  },
  sangrel: {
    folk: 'Vampires', name: 'Sangrel', kind: 'Vampire houses of the pale valley', skin: 0xe4dcdc, hair: 0x17131a, tall: 1.08, wide: .92, collar: 1, bare: 1,
    leader: ['Count Valdemar Sangrel', 'Lady Carmine', 'The Sleepless Duke'],
    perks: ['Infantry and riders heal 15% of the damage they deal', 'Riders move 8% faster', 'Relics yield 50% more gold', 'Farm work is 15% slower'],
    team: 'Allied relics yield 15% more gold',
    effs: [{ g: 'drain', v: .15 }, { s: 'spd', c: ['cav'], m: 1.08 }, { g: 'relicgold', m: 1.5 }, { g: 'gather_farm', m: .85 }],
    voice: { pitch: .6, rate: .78 }, words: ['Good evening.', 'I thirst.', 'How delicious.', 'The night is young.'],
    ai: { aggr: .55, greed: .75, honor: .35 },
    ut: ['Crimson Pact', 'Fighters heal a further 10% of damage dealt', [{ g: 'drain', v: .1 }]],
  },
  drakhan: {
    folk: 'Dragonkin', name: 'Drakhan', kind: 'Dragonkin of the ember peaks', skin: 0xa8432e, hair: 0x5a1f18, tall: 1.12, wide: 1.15, horns: 1, bare: 1,
    leader: ['Emberlord Vhaurix', 'Matron Szarith', 'The Gilded Wyrm Ozzorak'],
    perks: ['Drakes breathe fire over a whole group', 'Everyone has +1 armour against arrows and bullets', 'Mine gold 12% faster', 'Units cost 5% more'],
    team: 'Allied buildings have 5% more hit points',
    effs: [{ s: 'ap', c: ['inf', 'arch', 'cav', 'vil', 'monk'], v: 1 }, { g: 'gather_gold', m: 1.12 }, { g: 'cost', c: ['inf', 'arch', 'cav', 'siege', 'veh', 'ship', 'air', 'space'], m: 1.05 }],
    voice: { pitch: .2, rate: .82 }, words: ['Sssarath.', 'Ash and gold.', 'Burn bright.', 'The hoard grows.'],
    ai: { aggr: .5, greed: .85, honor: .6 },
    ut: ['Dragonfire', 'Mounted units and drakes +20% attack', [{ s: 'atk', c: ['cav'], m: 1.2 }]],
  },
};
export const RACE_IDS = Object.keys(RACES);

// ---------------------------------------------------------------- unit lines
// tier: [age, name, hp, atk, range, reload, meleeArm, pierceArm, speed, model, projectile, extra]
const t = (age, name, hp, atk, rng, rof, am, ap, spd, model, proj, x) => ({ age, name, hp, atk, rng, rof, am, ap, spd, model, proj, ...x });
export const UNITS = {
  villager: {
    at: 'tc', cls: 'vil', cost: { food: 50 }, time: 22, voice: 'vill', los: 6, desc: 'Gathers, builds and repairs.',
    tiers: [t(0, 'Villager', 28, 3, 0, 2, 0, 0, 1.05, 'vill0')],
    looks: ['vill0', 'vill0', 'vill0', 'vill0', 'vill1', 'vill2', 'vill3', 'vill3'],
  },
  infantry: {
    at: 'barracks', cls: 'inf', cost: { food: 60, gold: 20 }, time: 20, voice: 'inf', los: 6, bonus: { bld: 2 }, desc: 'All-round front line. Trades swords for rifles from the Industrial Age.',
    tiers: [
      t(0, 'Militia', 42, 4, 0, 2, 0, 1, 1.05, 'club'), t(1, 'Man-at-Arms', 50, 6, 0, 2, 0, 1, 1.05, 'sword1'),
      t(2, 'Longswordsman', 62, 9, 0, 2, 1, 1, 1.05, 'sword2'), t(3, 'Champion', 78, 13, 0, 2, 1, 2, 1.05, 'sword3'),
      t(4, 'Line Rifleman', 80, 15, 5, 2.2, 1, 2, 1.05, 'musket', 'bullet'), t(5, 'Assault Trooper', 105, 9, 5.5, .9, 2, 3, 1.1, 'rifle', 'bullet'),
      t(6, 'Exo Trooper', 145, 13, 6, .9, 3, 5, 1.15, 'exo', 'laser'), t(7, 'Pulsar Legionary', 190, 19, 6.5, .9, 5, 7, 1.2, 'pulsar', 'pulse')],
  },
  spear: {
    at: 'barracks', cls: 'inf', cost: { food: 35, wood: 25 }, late: { food: 50, ore: 30 }, time: 20, voice: 'inf', los: 6, desc: 'Cheap answer to cavalry, and later to vehicles.',
    bonusBy: a => ({ cav: [0, 15, 22, 32, 36, 40, 45, 50][a], veh: [0, 0, 0, 10, 20, 34, 48, 65][a] }),
    tiers: [
      t(1, 'Spearman', 45, 3, 0, 2.8, 0, 0, 1.05, 'spear1'), t(2, 'Pikeman', 55, 4, 0, 2.8, 0, 0, 1.05, 'spear2'), t(3, 'Halberdier', 65, 6, 0, 2.8, 0, 1, 1.05, 'spear3'),
      t(4, 'Bayonet Guard', 75, 9, 4, 2.6, 1, 2, 1.05, 'bayonet', 'bullet'), t(5, 'Rocket Trooper', 85, 14, 6.5, 3, 1, 3, 1.05, 'rocket', 'rocket'),
      t(6, 'Arc Lancer', 115, 18, 6.5, 2.6, 2, 5, 1.1, 'arclance', 'laser'), t(7, 'Graviton Lancer', 150, 26, 7, 2.6, 4, 7, 1.15, 'gravlance', 'pulse')],
  },
  archer: {
    at: 'range', cls: 'arch', cost: { wood: 25, gold: 45 }, late: { food: 40, gold: 50 }, time: 27, voice: 'arch', los: 7, desc: 'Fragile, long range, strong against infantry.',
    bonusBy: a => ({ inf: [0, 0, 1, 2, 5, 9, 12, 16][a] }),
    tiers: [
      t(1, 'Archer', 32, 4, 4.5, 2, 0, 0, 1, 'bow1', 'arrow'), t(2, 'Crossbowman', 38, 5.5, 5.5, 2, 0, 0, 1, 'xbow', 'arrow'), t(3, 'Arbalester', 44, 7.5, 6, 2, 0, 1, 1, 'arbalest', 'arrow'),
      t(4, 'Sharpshooter', 54, 14, 7, 2.4, 0, 1, 1, 'longrifle', 'bullet'), t(5, 'Sniper', 65, 28, 9, 3.4, 0, 2, 1, 'sniper', 'bullet'),
      t(6, 'Railgunner', 88, 42, 9.5, 3.4, 1, 3, 1.05, 'railgun', 'laser'), t(7, 'Pulsar Marksman', 115, 60, 10, 3.4, 2, 5, 1.1, 'pulsesniper', 'pulse')],
  },
  skirm: {
    at: 'range', cls: 'arch', cost: { food: 25, wood: 35 }, late: { food: 40, ore: 40 }, time: 22, voice: 'arch', los: 7, desc: 'Counters archers. From the Modern Age, the main ground answer to aircraft.',
    bonusBy: a => ({ arch: [0, 3, 4, 5, 8, 10, 14, 18][a], air: [0, 0, 0, 2, 8, 30, 42, 60][a] }),
    tiers: [
      t(1, 'Skirmisher', 32, 2, 4.5, 2.6, 0, 3, 1, 'jav1', 'arrow'), t(2, 'Javelineer', 38, 3, 5, 2.6, 0, 4, 1, 'jav2', 'arrow'), t(4, 'Grenadier', 62, 12, 5, 2.8, 0, 5, 1, 'grenadier', 'stone', { splash: .8 }),
      t(5, 'Flak Gunner', 80, 12, 8, 1.8, 1, 6, 1, 'flak', 'shell'), t(6, 'Plasma Flak', 110, 17, 8.5, 1.7, 2, 8, 1.05, 'plasmaflak', 'laser'), t(7, 'Starfall Gunner', 145, 24, 9, 1.6, 3, 10, 1.1, 'starfall', 'pulse')],
  },
  scout: {
    at: 'stable', cls: 'cav', cost: { food: 80 }, late: { food: 80, ore: 20 }, time: 24, voice: 'cav', los: 10, bonus: { monk: 10, siege: 5 }, desc: 'Fast eyes of the realm. Great against monks and lone siege.',
    tiers: [
      t(0, 'Scout', 45, 3, 0, 2, 0, 2, 1.75, 'horse0'), t(2, 'Light Cavalry', 65, 7, 0, 2, 0, 2, 1.85, 'horse1'), t(3, 'Hussar', 80, 9, 0, 1.9, 1, 2, 1.9, 'horse2'),
      t(4, 'Dragoon', 90, 12, 4, 2, 1, 3, 1.9, 'dragoon', 'bullet'), t(5, 'Armoured Car', 140, 9, 5.5, .8, 3, 5, 2.1, 'car', 'bullet', { cls: 'veh' }),
      t(6, 'Hover Bike', 165, 14, 6, .8, 3, 6, 2.5, 'hoverbike', 'laser', { cls: 'veh' }), t(7, 'Phase Strider', 210, 20, 6, .8, 5, 8, 2.7, 'strider', 'pulse', { cls: 'veh' })],
  },
  knight: {
    at: 'stable', cls: 'cav', cost: { food: 60, gold: 75 }, late: { ore: 90, gold: 80 }, time: 30, voice: 'cav', los: 6, desc: 'Heavy shock cavalry that becomes the tank line.',
    tiers: [
      t(2, 'Knight', 105, 10, 0, 1.8, 2, 2, 1.6, 'knight1'), t(3, 'Paladin', 145, 14, 0, 1.8, 2, 3, 1.6, 'knight2'), t(4, 'Cuirassier', 170, 19, 0, 1.7, 4, 5, 1.65, 'knight3'),
      t(5, 'Battle Tank', 320, 38, 6.5, 2.6, 8, 11, 1.4, 'tank', 'shell', { cls: 'veh', splash: .7 }), t(6, 'Hover Tank', 410, 52, 7, 2.4, 9, 13, 1.65, 'hovertank', 'laser', { cls: 'veh' }),
      t(7, 'Pulsar Walker', 560, 75, 7.5, 2.3, 11, 15, 1.4, 'mech', 'pulse', { cls: 'veh', splash: .9 })],
  },
  ram: {
    at: 'siege', cls: 'siege', cost: { wood: 160, gold: 75 }, late: { ore: 160, gold: 90 }, time: 32, voice: 'siege', los: 5, desc: 'Wrecks buildings, shrugs off arrows and bullets.', only: 'bld',
    bonusBy: a => ({ bld: [0, 0, 110, 150, 200, 280, 370, 480][a] }),
    tiers: [
      t(2, 'Battering Ram', 180, 2, 0, 4, -2, 30, .75, 'ram1'), t(3, 'Siege Ram', 260, 4, 0, 4, -1, 40, .85, 'ram2'), t(4, 'Steam Crawler', 330, 8, 0, 3.6, 2, 42, .95, 'steamram'),
      t(5, 'Breacher', 420, 14, 0, 3.4, 6, 46, 1.15, 'breacher'), t(6, 'Siege Mech', 540, 22, 0, 3.2, 8, 50, 1.2, 'siegemech'), t(7, 'Titan', 720, 34, 0, 3, 10, 56, 1.2, 'titan')],
  },
  artillery: {
    at: 'siege', cls: 'siege', cost: { wood: 160, gold: 120 }, late: { ore: 150, gold: 130 }, time: 40, voice: 'siege', los: 8, ground: 1, minr: 2, desc: 'Splash damage from afar. Hurts your own cause if you let anyone reach it.',
    bonusBy: a => ({ bld: [0, 0, 30, 45, 70, 100, 135, 180][a] }),
    tiers: [
      t(2, 'Mangonel', 60, 34, 6.5, 6, 0, 6, .7, 'mangonel', 'stone', { splash: 1.1 }), t(3, 'Onager', 75, 46, 7.5, 6, 0, 7, .7, 'onager', 'stone', { splash: 1.3 }), t(4, 'Field Cannon', 90, 60, 9, 5.5, 1, 7, .8, 'cannon', 'shell', { splash: 1.2 }),
      t(5, 'Howitzer', 125, 78, 11, 5.5, 3, 8, .95, 'howitzer', 'shell', { splash: 1.6 }), t(6, 'Plasma Mortar', 165, 100, 12, 5.2, 4, 10, 1.1, 'plasmamortar', 'laser', { splash: 1.8 }), t(7, 'Pulsar Cannon', 220, 135, 13, 5, 5, 12, 1.15, 'pulsarcannon', 'pulse', { splash: 2.1 })],
  },
  trebuchet: {
    at: 'castle', cls: 'siege', cost: { wood: 200, gold: 200 }, late: { ore: 220, gold: 200 }, time: 45, voice: 'siege', los: 12, ground: 1, minr: 4, only: 'bld', desc: 'Outranges every fortress of its day.',
    bonusBy: a => ({ bld: [0, 0, 0, 160, 230, 320, 430, 560][a] }),
    tiers: [t(3, 'Trebuchet', 150, 20, 14, 9, 1, 40, .6, 'treb', 'stone', { splash: .8 }), t(5, 'Rocket Battery', 200, 40, 16, 8, 3, 40, .9, 'rocketbattery', 'rocket', { splash: 1.3 }), t(7, 'Meteor Driver', 280, 70, 18, 8, 5, 50, 1, 'meteor', 'pulse', { splash: 1.8 })],
  },
  monk: {
    at: 'monastery', cls: 'monk', cost: { gold: 100 }, time: 42, voice: 'monk', los: 9, heals: 1, desc: 'Heals, converts enemies and carries relics.',
    tiers: [t(2, 'Monk', 32, 0, 7, 1, 0, 0, .8, 'monk'), t(4, 'Chaplain', 50, 0, 8, 1, 0, 1, .95, 'chaplain'), t(5, 'Field Medic', 75, 0, 8, 1, 1, 3, 1.1, 'medic'), t(6, 'Mind Warden', 100, 0, 9, 1, 2, 5, 1.15, 'warden')],
  },
  trader: {
    at: 'market', cls: 'trade', cost: { wood: 100, gold: 50 }, late: { ore: 60, gold: 80 }, time: 36, voice: 'trade', los: 6, desc: "Earns gold trading with any market you're not at war with, and warms relations.",
    tiers: [t(1, 'Trade Cart', 75, 0, 0, 2, 0, 0, 1.2, 'cart'), t(5, 'Freight Truck', 140, 0, 0, 2, 2, 4, 1.8, 'truck'), t(6, 'Grav Hauler', 200, 0, 0, 2, 3, 6, 2.3, 'hauler')], autoTier: 1,
  },
  // ---- water
  fisher: { at: 'dock', cls: 'ship', dom: 'water', cost: { wood: 75 }, time: 28, voice: 'ship', los: 6, desc: 'Brings food from the sea.', autoTier: 1, tiers: [t(0, 'Fishing Boat', 60, 0, 0, 2, 0, 4, 1.2, 'fishboat'), t(4, 'Trawler', 120, 0, 0, 2, 2, 6, 1.4, 'trawler')] },
  transport: { at: 'dock', cls: 'ship', dom: 'water', cost: { wood: 125 }, time: 32, voice: 'ship', los: 6, cap: 15, desc: 'Carries 15 land units across water.', autoTier: 1, tiers: [t(1, 'Transport Ship', 150, 0, 0, 2, 0, 8, 1.6, 'transport'), t(4, 'Steam Ferry', 260, 0, 0, 2, 3, 10, 1.8, 'ferry'), t(6, 'Hovercraft', 380, 0, 0, 2, 5, 12, 2.2, 'hovercraft')] },
  galley: {
    at: 'dock', cls: 'ship', dom: 'water', cost: { wood: 90, gold: 30 }, late: { ore: 100, gold: 60 }, time: 36, voice: 'ship', los: 8, bonus: { ship: 4 }, desc: 'The main warship line. Can shoot aircraft.',
    tiers: [t(1, 'Galley', 125, 7, 5, 3, 0, 6, 1.5, 'galley', 'arrow'), t(2, 'War Galley', 145, 9, 6, 3, 0, 6, 1.5, 'galley2', 'arrow'), t(3, 'Galleon', 180, 13, 7, 3, 0, 8, 1.55, 'galleon', 'shell'), t(4, 'Ironclad', 260, 20, 7.5, 2.8, 4, 10, 1.5, 'ironclad', 'shell'), t(5, 'Destroyer', 340, 24, 8.5, 2, 5, 12, 1.9, 'destroyer', 'shell', { bonus: { air: 16, ship: 10 } }), t(6, 'Hydrofoil', 430, 31, 9, 1.8, 6, 14, 2.3, 'hydrofoil', 'laser', { bonus: { air: 22, ship: 14 } }), t(7, 'Pulsar Cruiser', 580, 42, 10, 1.8, 8, 16, 2.2, 'pcruiser', 'pulse', { bonus: { air: 30, ship: 20 } })],
  },
  bombard: {
    at: 'dock', cls: 'ship', dom: 'water', cost: { wood: 200, gold: 150 }, late: { ore: 220, gold: 170 }, time: 46, voice: 'ship', los: 10, ground: 1, minr: 2, desc: 'Shells the shore from out of reach.', pop: 2,
    bonusBy: a => ({ bld: [0, 0, 0, 90, 140, 200, 270, 360][a] }),
    tiers: [t(3, 'Cannon Galleon', 140, 35, 12, 9, 0, 6, 1.1, 'cgalleon', 'shell', { splash: 1 }), t(4, 'Monitor', 260, 50, 12.5, 8, 4, 10, 1.1, 'monitor', 'shell', { splash: 1.2 }), t(5, 'Battleship', 620, 70, 13.5, 7, 9, 14, 1.3, 'battleship', 'shell', { splash: 1.5 }), t(6, 'Rail Dreadnought', 780, 95, 14.5, 6.5, 11, 16, 1.4, 'dreadnought', 'laser', { splash: 1.5 }), t(7, 'Leviathan', 1050, 130, 15.5, 6, 13, 18, 1.4, 'leviathan', 'pulse', { splash: 2 })],
  },
  // ---- air and space
  fighter: {
    at: 'airfield', cls: 'air', dom: 'air', cost: { gold: 100, ore: 80 }, time: 32, voice: 'air', los: 11, bonusBy: a => ({ air: [0, 0, 0, 0, 0, 14, 22, 32][a] }), desc: 'Rules the sky. From the Orbital Age it can fly to the moon.',
    tiers: [t(5, 'Fighter', 130, 15, 5, 1, 2, 4, 3.2, 'fighter', 'bullet'), t(6, 'Void Interceptor', 180, 22, 6, 1, 3, 6, 3.6, 'interceptor', 'laser', { space: 1 }), t(7, 'Star Fighter', 250, 32, 6.5, 1, 5, 8, 4, 'starfighter', 'pulse', { space: 1 })],
  },
  bomber: {
    at: 'airfield', cls: 'air', dom: 'air', cost: { gold: 140, ore: 140 }, time: 42, voice: 'air', los: 8, ground: 1, pop: 2, desc: 'Flattens towns and columns. Helpless against fighters.',
    bonusBy: a => ({ bld: [0, 0, 0, 0, 0, 120, 170, 240][a] }),
    tiers: [t(5, 'Bomber', 230, 70, 2, 4.5, 2, 5, 2.3, 'bomber', 'bomb', { splash: 1.8 }), t(6, 'Strike Wing', 300, 95, 3, 4, 3, 7, 2.7, 'strikewing', 'bomb', { splash: 2 }), t(7, 'Orbital Bomber', 400, 130, 4, 4, 5, 9, 3, 'orbbomber', 'pulse', { splash: 2.4, space: 1 })],
  },
  dropship: { at: 'launchpad', cls: 'space', dom: 'air', cost: { gold: 120, ore: 150 }, time: 34, voice: 'space', los: 8, cap: 12, autoTier: 1, desc: 'Carries 12 ground units anywhere, including between worlds.', tiers: [t(6, 'Dropship', 380, 0, 0, 2, 5, 9, 2.6, 'dropship', null, { space: 1 })] },
  frigate: {
    at: 'launchpad', cls: 'space', dom: 'air', cost: { gold: 160, ore: 180 }, time: 44, voice: 'space', los: 10, pop: 2, bonusBy: a => ({ space: [0, 0, 0, 0, 0, 0, 14, 22][a] }), desc: 'Line warship of the void. Fights on both worlds.',
    tiers: [t(6, 'Void Corvette', 420, 34, 7, 1.6, 6, 10, 2.4, 'corvette', 'laser', { space: 1 }), t(7, 'Pulsar Frigate', 580, 50, 8, 1.6, 9, 13, 2.6, 'frigate', 'pulse', { space: 1 })],
  },
  dreadstar: { at: 'launchpad', cls: 'space', dom: 'air', cost: { gold: 500, ore: 500, aether: 200 }, time: 80, voice: 'space', los: 12, pop: 5, bonus: { bld: 180 }, desc: 'A pulsar-hearted capital ship. Expensive, slow, decisive.', tiers: [t(7, 'Dreadstar', 2200, 150, 10, 3, 14, 18, 1.5, 'dreadstar', 'pulse', { space: 1, splash: 2 })] },
  // ---- animals (no owner until found)
  sheep: { cls: 'animal', los: 3, cost: {}, time: 0, meat: 100, tiers: [t(0, 'Sheep', 7, 0, 0, 2, 0, 0, .6, 'sheep')] },
  deer: { cls: 'animal', los: 3, cost: {}, time: 0, meat: 140, tiers: [t(0, 'Deer', 5, 0, 0, 2, 0, 0, 1.3, 'deer')] },
};

// one unique line per race, trained at the castle and upgraded five times
const uq = (race, desc, cls, cost, names, base, x = {}) => {
  const [hp, atk, rng, rof, am, ap, spd] = base, ages = [2, 3, 4, 5, 7], k = [1, 1.35, 1.75, 2.6, 4.2];
  UNITS['uq_' + race] = {
    at: 'castle', race, cls, cost, time: 24, los: 7, voice: x.voice || (cls === 'cav' ? 'cav' : cls === 'arch' ? 'arch' : 'inf'), desc, bonus: x.bonus, dom: x.dom,
    tiers: names.map((n, i) => t(ages[i], n, Math.round(hp * k[i]), Math.round(atk * k[i] * (i > 2 && rng < 2 ? .8 : 1)), i > 2 && rng < 2 ? 4.5 : rng, rof, am + i * 1.5, ap + i * 1.5, spd, 'uq_' + race + i, i > 2 ? (i === 4 ? 'pulse' : rng < 2 || i === 3 ? 'bullet' : 'arrow') : x.proj || null, { splash: x.splash })),
  };
};
uq('aurelian', 'Disciplined shield-bearers, very hard to shoot down.', 'inf', { food: 65, gold: 35 }, ['Legionary', 'Praetorian', 'Praetorian Fusilier', 'Eagle Guard', 'Sol Praetorian'], [75, 11, 0, 2, 2, 5, 1]);
uq('khazrin', 'Hand-cannon dwarves with gunpowder two ages early.', 'arch', { food: 50, gold: 60 }, ['Thunderer', 'Master Thunderer', 'Boomwarden', 'Magma Gunner', 'Core-Breaker'], [70, 13, 5, 2.8, 2, 2, .9], { proj: 'bullet', bonus: { inf: 4 } });
uq('thalen', 'Longbows that outrange every other archer.', 'arch', { wood: 40, gold: 45 }, ['Leafblade Archer', 'Moonbow', 'Moonbow Ranger', 'Ghost of the Wood', 'Starbow'], [42, 8, 7, 1.9, 0, 1, 1.1], { proj: 'arrow' });
uq('gorrak', 'Two axes, no plan.', 'inf', { food: 70, gold: 25 }, ['Berserker', 'Blood Reaver', 'Gun Reaver', 'Chain Reaver', 'Pulse Reaver'], [80, 13, 0, 1.5, 1, 0, 1.25]);
uq('nerai', 'Trident guard who throw nets of barbed coral.', 'inf', { food: 60, wood: 40 }, ['Reef Guard', 'Abyssal Guard', 'Harpooner', 'Depth Marine', 'Tidal Sentinel'], [72, 10, 3, 2, 1, 3, 1.05], { proj: 'arrow', bonus: { cav: 10, veh: 14 } });
uq('zephyri', 'Lancers on great birds; quickest riders alive.', 'cav', { food: 70, gold: 60 }, ['Roc Rider', 'Storm Roc', 'Thunder Roc', 'Jet Roc', 'Solar Roc'], [90, 11, 0, 1.7, 1, 3, 2.1]);
uq('cogborn', 'Slow walking engines with a steam cannon.', 'siege', { ore: 90, gold: 70 }, ['Clockwork Golem', 'Brass Golem', 'Steam Colossus', 'Diesel Colossus', 'Quantum Colossus'], [150, 16, 3, 2.6, 5, 5, .85], { proj: 'bullet', bonus: { bld: 20 }, voice: 'siege' });
uq('umbran', 'Seers whose bolts ignore armour.', 'arch', { food: 40, gold: 75 }, ['Star Adept', 'Void Adept', 'Eclipse Adept', 'Nova Adept', 'Singularity Adept'], [48, 9, 5.5, 2, 0, 2, 1.05], { proj: 'laser', bonus: { inf: 3, cav: 3 } });
uq('morrowen', 'Curses bite and cling: anything hit is slowed for 3 seconds.', 'arch', { food: 45, gold: 65 }, ['Hexcaster', 'Coven Sister', 'Gaslight Witch', 'Broadcast Witch', 'Quantum Crone'], [46, 9, 5.5, 2, 0, 1, 1.05], { proj: 'hex' });
uq('varkhul', 'Claws, speed and very little patience.', 'inf', { food: 75, gold: 25 }, ['Packrunner', 'Dire Fang', 'Trench Wolf', 'Night Hunter', 'Lunar Alpha'], [82, 12, 0, 1.5, 0, 1, 1.45]);
uq('sangrel', 'Duellists who drink back what they lose.', 'inf', { food: 50, gold: 45 }, ['Blood Knight', 'Crimson Lord', 'Gaslight Count', 'Velvet Reaper', 'Eternal'], [70, 13, 0, 1.8, 2, 2, 1.15]);
uq('drakhan', 'A young drake whose fire spreads across a crowd.', 'cav', { food: 90, gold: 70 }, ['Drake', 'Elder Drake', 'Furnace Drake', 'Napalm Drake', 'Star Drake'], [120, 12, 3.2, 2.4, 2, 2, 1.45], { proj: 'fire', splash: 1.1 });

export const UNIT_IDS = Object.keys(UNITS);
export const isMil = c => !['vil', 'trade', 'animal', 'monk'].includes(c);

// ---------------------------------------------------------------- buildings
// late: name from the Industrial Age on
export const BUILDINGS = {
  house: { name: 'House', late: 'Apartments', size: 2, hp: 550, cost: { wood: 25 }, time: 20, age: 0, page: 0, pop: 5, desc: 'Room for 5 more people (10 from the Modern Age).' },
  mill: { name: 'Mill', late: 'Granary', size: 2, hp: 600, cost: { wood: 100 }, time: 28, age: 0, page: 0, drop: ['food'], desc: 'Drop-off for food. Researches farming.' },
  lumber: { name: 'Lumber Camp', late: 'Sawmill', size: 2, hp: 600, cost: { wood: 100 }, time: 28, age: 0, page: 0, drop: ['wood'], desc: 'Drop-off for wood. Researches forestry.' },
  mining: { name: 'Mining Camp', late: 'Refinery', size: 2, hp: 600, cost: { wood: 100 }, time: 28, age: 0, page: 0, drop: ['gold', 'ore', 'aether'], desc: 'Drop-off for gold, ore and aether. Researches mining.' },
  farm: { name: 'Farm', late: 'Agri-field', size: 3, hp: 240, cost: { wood: 60 }, time: 12, age: 0, page: 0, flat: 1, desc: 'Endless food for one villager; replants itself for wood.' },
  dock: { name: 'Dock', late: 'Harbour', size: 3, hp: 1600, cost: { wood: 150 }, time: 32, age: 0, page: 0, water: 1, drop: ['food'], desc: 'Builds ships. Must sit in water beside the shore.' },
  market: { name: 'Market', late: 'Exchange', size: 3, hp: 1600, cost: { wood: 175 }, time: 45, age: 1, page: 0, desc: 'Buy, sell, send tribute and train traders.' },
  smith: { name: 'Blacksmith', late: 'Arms Works', size: 3, hp: 1700, cost: { wood: 150 }, time: 36, age: 1, page: 0, desc: 'Researches weapons and armour.' },
  monastery: { name: 'Monastery', late: 'Academy of Mind', size: 3, hp: 1700, cost: { wood: 175 }, time: 38, age: 2, page: 0, desc: 'Trains monks and stores relics for steady gold.' },
  university: { name: 'University', late: 'Institute', size: 3, hp: 1700, cost: { wood: 200 }, time: 50, age: 2, page: 0, desc: 'Researches engineering and science.' },
  tc: { name: 'Town Center', late: 'City Hall', size: 4, hp: 2400, cost: { wood: 275, ore: 100 }, time: 110, age: 2, page: 0, pop: 10, drop: RES, gar: 15, arms: 1, desc: 'Heart of a town: trains villagers, shelters them, advances the age.' },
  wonder: { name: 'Wonder', late: 'Wonder', size: 5, hp: 4800, cost: { wood: 1000, gold: 1000, ore: 1000 }, time: 400, age: 3, page: 0, desc: 'Hold it for 10 minutes to win. Every other realm will notice.' },
  barracks: { name: 'Barracks', late: 'Garrison Hall', size: 3, hp: 1200, cost: { wood: 175 }, time: 42, age: 0, page: 1, desc: 'Trains infantry.' },
  range: { name: 'Archery Range', late: 'Marksman School', size: 3, hp: 1300, cost: { wood: 175 }, time: 42, age: 1, page: 1, desc: 'Trains archers and skirmishers.' },
  stable: { name: 'Stable', late: 'Vehicle Works', size: 3, hp: 1300, cost: { wood: 175 }, time: 42, age: 1, page: 1, desc: 'Trains cavalry, then vehicles.' },
  siege: { name: 'Siege Workshop', late: 'Artillery Park', size: 4, hp: 1500, cost: { wood: 200 }, time: 40, age: 2, page: 1, desc: 'Builds rams and artillery.' },
  castle: { name: 'Castle', late: 'Citadel', size: 4, hp: 4000, cost: { ore: 600 }, time: 140, age: 2, page: 1, gar: 20, arms: 3, pop: 20, desc: 'Fortress. Trains your unique unit and siege engines.' },
  palisade: { name: 'Palisade', late: 'Fence', size: 1, hp: 250, cost: { wood: 3 }, time: 5, age: 0, page: 1, wall: 1, desc: 'Drag to lay a line of stakes.' },
  wall: { name: 'Stone Wall', late: 'Blast Wall', size: 1, hp: 1200, cost: { ore: 5 }, time: 7, age: 1, page: 1, wall: 1, desc: 'Drag to lay a serious wall.' },
  gate: { name: 'Gate', late: 'Blast Gate', size: 1, hp: 1500, cost: { ore: 20 }, time: 20, age: 1, page: 1, wall: 1, gate: 1, desc: 'Opens for you, your allies and your trade partners; shut to everyone else.' },
  tower: { name: 'Watch Tower', late: 'Gun Turret', size: 1, hp: 900, cost: { wood: 25, ore: 125 }, time: 45, age: 1, page: 1, gar: 5, arms: 2, desc: 'Fires on enemies, on the ground and in the air. Grows with your age.' },
  airfield: { name: 'Airfield', late: 'Airfield', size: 4, hp: 1900, cost: { wood: 200, ore: 200 }, time: 50, age: 5, page: 1, desc: 'Builds aircraft.' },
  launchpad: { name: 'Launch Pad', late: 'Launch Pad', size: 4, hp: 2200, cost: { wood: 200, gold: 200, ore: 300 }, time: 60, age: 6, page: 1, desc: 'Builds spacecraft. They can fly to the moon.' },
  habitat: { name: 'Moon Habitat', late: 'Moon Habitat', size: 3, hp: 2200, cost: { wood: 150, ore: 200 }, time: 45, age: 6, page: 0, moon: 1, pop: 10, drop: RES, gar: 15, arms: 1, desc: 'A town centre for the moon. Trains villagers and accepts aether.' },
  shield: { name: 'Shield Generator', late: 'Shield Generator', size: 2, hp: 900, cost: { gold: 200, ore: 250 }, time: 45, age: 6, page: 1, desc: 'Everything of yours within 9 tiles takes 40% less damage.' },
  beacon: { name: 'Pulsar Beacon', late: 'Pulsar Beacon', size: 3, hp: 1800, cost: { gold: 600, ore: 600, aether: 400 }, time: 120, age: 7, page: 1, desc: 'Every 3 minutes, calls a pulsar strike anywhere on either world.' },
};
export const BUILD_IDS = Object.keys(BUILDINGS);

// ---------------------------------------------------------------- technologies
export const TECHS = {};
const T = (id, name, b, age, cost, desc, effs, x = {}) => { TECHS[id] = { id, name, b, age, cost, desc, effs, time: 25 + age * 7, ...x }; };
const chain = (key, b, icon, ages, names, costs, desc, effs) => names.forEach((n, i) => T(key + i, n, b, ages[i], costs(i, ages[i]), desc(i), effs(i), { prev: i ? key + (i - 1) : null, icon }));
const STEP = [1, 1, 2, 2, 3, 4, 5], A7 = [1, 2, 3, 4, 5, 6, 7];
const smithCost = (i, a) => ({ food: 100 + i * 90, gold: 40 + i * 80, ...(a > 5 ? { ore: 150 + (a - 6) * 100 } : {}) });
chain('weap', 'smith', 'sword', A7, ['Forging', 'Iron Casting', 'Blast Furnace', 'Bessemer Steel', 'Tungsten Alloy', 'Plasma Edges', 'Pulsar Resonance'], smithCost, i => `Infantry, cavalry and vehicles +${STEP[i]} attack`, i => [{ s: 'atk', c: ['inf', 'cav', 'veh'], v: STEP[i] }]);
chain('miss', 'smith', 'bow', A7, ['Fletching', 'Bodkin Points', 'Bracers', 'Rifled Barrels', 'Guided Munitions', 'Focused Optics', 'Pulsar Capacitors'], smithCost, i => `Archers, ships, aircraft and towers +${STEP[i]} attack`, i => [{ s: 'atk', c: ['arch', 'ship', 'air', 'space'], v: STEP[i] }, { g: 'toweratk', v: STEP[i] }]);
chain('armr', 'smith', 'shield', A7, ['Padded Coats', 'Ring Mail', 'Plate Harness', 'Reinforced Webbing', 'Ballistic Weave', 'Powered Carapace', 'Phase Skin'], smithCost, i => `Infantry and archers +${STEP[i]} armour`, i => [{ s: 'am', c: ['inf', 'arch'], v: STEP[i] }, { s: 'ap', c: ['inf', 'arch'], v: STEP[i] }]);
chain('plat', 'smith', 'hull', A7, ['Barding', 'Chain Barding', 'Plate Barding', 'Riveted Hulls', 'Composite Armour', 'Reactive Plating', 'Neutronium Hulls'], smithCost, i => `Cavalry, vehicles, ships and aircraft +${STEP[i]} armour`, i => [{ s: 'am', c: ['cav', 'veh', 'ship', 'air', 'space'], v: STEP[i] }, { s: 'ap', c: ['cav', 'veh', 'ship', 'air', 'space'], v: STEP[i] }]);
const A6 = [1, 2, 3, 4, 5, 6], ecoCost = i => ({ food: 100 + i * 75, wood: 60 + i * 60, ...(i > 3 ? { ore: 100 } : {}) });
chain('wood', 'lumber', 'axe', A6, ['Double-Bit Axe', 'Bow Saw', 'Two-Man Saw', 'Steam Sawmill', 'Chainsaws', 'Plasma Cutters'], ecoCost, () => 'Villagers chop 18% faster', () => [{ g: 'gather_wood', m: 1.18 }]);
chain('farm', 'mill', 'wheat', A6, ['Horse Collar', 'Heavy Plough', 'Crop Rotation', 'Seed Drill', 'Tractors', 'Hydroponics'], ecoCost, () => 'Farms hold 90 more food and are worked 12% faster', () => [{ g: 'farmfood', v: 90 }, { g: 'gather_farm', m: 1.12 }]);
chain('mine', 'mining', 'pick', A6, ['Deep Picks', 'Shaft Mining', 'Blasting Powder', 'Steam Pumps', 'Hydraulic Drills', 'Matter Sifters'], ecoCost, () => 'Mine gold, ore and aether 16% faster', () => [{ g: 'gather_gold', m: 1.16 }, { g: 'gather_ore', m: 1.16 }, { g: 'gather_aether', m: 1.16 }]);
chain('haul', 'tc', 'wheel', [0, 1, 2, 4, 5, 6], ['Loom', 'Wheelbarrow', 'Hand Cart', 'Rail Trolleys', 'Forklifts', 'Exo-Lifters'], i => i ? { food: 100 + i * 80, wood: 40 + i * 50 } : { gold: 50 }, i => i ? 'Villagers walk 8% faster and carry 4 more' : 'Villagers +15 hit points and +1 armour', i => i ? [{ s: 'spd', c: ['vil'], m: 1.08 }, { g: 'carry', v: 4 }] : [{ s: 'hp', c: ['vil'], v: 15 }, { s: 'am', c: ['vil'], v: 1 }, { s: 'ap', c: ['vil'], v: 1 }]);
T('squires', 'Squires', 'barracks', 2, { food: 150 }, 'Infantry move 10% faster', [{ s: 'spd', c: ['inf'], m: 1.1 }], { icon: 'boot' });
T('drill', 'Combined Arms Drill', 'barracks', 5, { food: 500, gold: 300 }, 'Infantry have 15% more hit points', [{ s: 'hp', c: ['inf'], m: 1.15 }], { icon: 'boot' });
T('thumb', 'Thumb Ring', 'range', 2, { food: 250, wood: 150 }, 'Archer lines attack 12% faster', [{ s: 'rof', c: ['arch'], m: .88 }], { icon: 'bow' });
T('blood', 'Bloodlines', 'stable', 1, { food: 150, gold: 100 }, 'Cavalry have 20 more hit points', [{ s: 'hp', c: ['cav'], v: 20 }], { icon: 'horse' });
T('husb', 'Husbandry', 'stable', 2, { food: 200 }, 'Cavalry and vehicles move 10% faster', [{ s: 'spd', c: ['cav', 'veh'], m: 1.1 }], { icon: 'horse' });
T('engines', 'Fuel Injection', 'stable', 5, { ore: 300, gold: 300 }, 'Vehicles have 15% more hit points', [{ s: 'hp', c: ['veh'], m: 1.15 }], { icon: 'gear' });
T('careen', 'Careening', 'dock', 2, { food: 200, gold: 100 }, 'Ships have 15% more hit points', [{ s: 'hp', c: ['ship'], m: 1.15 }], { icon: 'hull' });
T('shipwright', 'Shipwright', 'dock', 3, { food: 500, gold: 300 }, 'Ships cost 20% less and train 35% faster', [{ g: 'cost', c: ['ship'], m: .8 }, { g: 'train_dock', m: 1.35 }], { icon: 'gear' });
T('caravan', 'Caravans', 'market', 2, { food: 200, gold: 200 }, 'Traders move 40% faster', [{ s: 'spd', c: ['trade'], m: 1.4 }], { icon: 'wheel' });
T('coinage', 'Coinage', 'market', 2, { food: 200, gold: 100 }, 'No tribute fee; market prices 10% kinder', [{ g: 'tributefee', v: -1 }, { g: 'mfee', v: -.1 }], { icon: 'coin' });
T('embassy', 'Embassies', 'market', 2, { wood: 200, gold: 150 }, 'All realms slowly warm to you', [{ g: 'charm', v: .035 }], { icon: 'dove' });
T('culture', 'Cultural Exchange', 'market', 4, { food: 500, gold: 400 }, 'All realms warm to you faster; peace deals come easier', [{ g: 'charm', v: .05 }], { icon: 'dove', prev: 'embassy' });
T('sanctity', 'Sanctity', 'monastery', 2, { gold: 120 }, 'Monks have 50% more hit points', [{ s: 'hp', c: ['monk'], m: 1.5 }], { icon: 'star' });
T('fervour', 'Fervour', 'monastery', 2, { gold: 140 }, 'Monks move 20% faster', [{ s: 'spd', c: ['monk'], m: 1.2 }], { icon: 'boot' });
T('illum', 'Illumination', 'monastery', 3, { gold: 250 }, 'Monks convert 35% faster and heal 50% faster', [{ g: 'convert', m: 1.35 }, { g: 'heal', m: 1.5 }], { icon: 'star' });
T('masonry', 'Masonry', 'university', 2, { food: 175, ore: 100 }, 'Buildings have 15% more hit points', [{ g: 'bldhp', m: 1.15 }], { icon: 'tower' });
T('treadmill', 'Treadmill Crane', 'university', 2, { food: 300, wood: 200 }, 'Villagers build 25% faster', [{ g: 'build', m: 1.25 }], { icon: 'gear' });
T('ballist', 'Ballistics', 'university', 2, { wood: 300, gold: 175 }, 'Archers, ships and towers fire 10% faster', [{ s: 'rof', c: ['arch', 'ship'], m: .9 }, { g: 'towerrof', m: .85 }], { icon: 'bow' });
T('siegeeng', 'Siege Engineers', 'university', 3, { food: 500, wood: 400 }, 'Artillery +1 range; siege +15% attack', [{ s: 'rng', c: ['artillery', 'trebuchet', 'bombard'], v: 1 }, { s: 'atk', c: ['siege'], m: 1.15 }], { icon: 'gear' });
T('concrete', 'Reinforced Concrete', 'university', 4, { food: 400, ore: 300 }, 'Buildings have 25% more hit points', [{ g: 'bldhp', m: 1.25 }], { icon: 'tower', prev: 'masonry' });
T('radar', 'Radar', 'university', 5, { gold: 300, ore: 200 }, 'All units and towers see 3 tiles further', [{ s: 'los', c: '*', v: 3 }], { icon: 'atom' });
T('compute', 'Computing', 'university', 5, { gold: 500, ore: 200 }, 'Research is 30% faster and 10% cheaper', [{ g: 'techtime', m: 1.3 }, { g: 'techcost', m: .9 }], { icon: 'atom' });
T('fusion', 'Fusion Reactors', 'university', 6, { gold: 600, ore: 500 }, 'Vehicles, ships, aircraft and spacecraft 12% faster and tougher', [{ s: 'spd', c: ['veh', 'ship', 'air', 'space'], m: 1.12 }, { s: 'hp', c: ['veh', 'ship', 'air', 'space'], m: 1.12 }], { icon: 'atom' });
T('darkmatter', 'Dark Matter Lattice', 'university', 7, { gold: 800, ore: 600, aether: 300 }, 'Every unit has 15% more hit points', [{ s: 'hp', c: '*', m: 1.15 }], { icon: 'star' });
T('conscript', 'Conscription', 'castle', 3, { food: 150, gold: 150 }, 'Military buildings train 33% faster', ['barracks', 'range', 'stable', 'castle', 'siege'].map(b => ({ g: 'train_' + b, m: 1.33 })), { icon: 'boot' });
for (const r of RACE_IDS) T('ut_' + r, RACES[r].ut[0], 'castle', 3, { food: 600, gold: 500 }, RACES[r].ut[1], RACES[r].ut[2], { race: r, icon: 'star' });
// line upgrades: up_<line>_<tier>
const UPCOST = [0, { food: 100, gold: 40 }, { food: 170, gold: 80 }, { food: 320, gold: 220 }, { food: 420, gold: 320 }, { food: 500, gold: 400, ore: 200 }, { food: 600, gold: 500, ore: 300 }, { food: 700, gold: 600, ore: 400, aether: 120 }];
for (const id of UNIT_IDS) {
  const u = UNITS[id]; if (u.autoTier || !u.at) continue;
  u.tiers.forEach((x, i) => { if (i) T(`up_${id}_${i}`, x.name, u.at, x.age, UPCOST[x.age], `Upgrade every ${u.tiers[i - 1].name} to ${x.name}`, [], { up: [id, i], prev: i > 1 ? `up_${id}_${i - 1}` : null, race: u.race, time: 20 + x.age * 7 }); });
}
export const TECH_IDS = Object.keys(TECHS);

// ---------------------------------------------------------------- voice lines
export const VOICE = {
  vill: { sel: ['Yes?', 'Ready to work.', 'What needs doing?', 'My hands are free.', 'You called?'], move: ['On my way.', 'Going.', 'Right you are.', 'Walking, walking.'], atk: ['I only have a hammer!', 'For our homes!', 'You want me to fight?'], wood: ['Timber it is.', 'Off to the trees.', 'Mind your heads.'], gold: ['Gold! Now we talk.', 'I will dig.', 'Something shiny.'], ore: ['Ore and more ore.', 'Down the pit.'], food: ['I was hungry anyway.', 'Supper for everyone.', 'To the food!'], aether: ['It hums when you touch it.', 'Aether. Do not breathe it.'], build: ['I will build it.', 'Good foundations first.', 'Where did I put that plan?'] },
  inf: { sel: ['Standing ready.', 'Your orders?', 'Boots on.', 'We hold the line.', 'Commander.'], move: ['Marching.', 'Forward.', 'Moving out.', 'In step!'], atk: ['Charge!', 'Break them!', 'With me!', 'No quarter!'] },
  arch: { sel: ['Eyes sharp.', 'I see far.', 'String is dry.', 'Marking distance.'], move: ['Light feet.', 'To better ground.', 'Quietly now.'], atk: ['Loose!', 'Target marked.', 'They will not reach us.', 'One shot.'] },
  cav: { sel: ['Saddled up.', 'Restless today.', 'Ready to ride.', 'Name the road.'], move: ['Ride!', 'Like the wind.', 'At the gallop.'], atk: ['Run them down!', 'Lances low!', 'Thunder over them!'] },
  siege: { sel: ['She is loaded.', 'Point us at something.', 'Careful, it is heavy.'], move: ['Rolling.', 'Slow and steady.', 'Push!'], atk: ['Bring it down!', 'Mind the recoil!', 'No wall lasts.'] },
  monk: { sel: ['Peace on you.', 'I am listening.', 'Is someone hurt?'], move: ['I go gently.', 'A short pilgrimage.'], atk: ['Hear the truth!', 'Wololo is beneath me. Come, friend.', 'Lay down your anger.'] },
  trade: { sel: ['Buying or selling?', 'Everything has a price.', 'Good roads, good friends.'], move: ['Off to market.', 'Time is money.'], atk: ['I am a merchant!'] },
  ship: { sel: ['Deck is clear.', 'Ready to sail.', 'Salt in the air.', 'Captain here.'], move: ['Setting course.', 'Full sail.', 'Steady as she goes.'], atk: ['Broadside!', 'Send them under!', 'Man the guns!'] },
  veh: { sel: ['Engine is warm.', 'Crew ready.', 'Fuel is good.', 'Armour up.'], move: ['Rolling out.', 'Driver, advance.', 'On the move.'], atk: ['Target in sight!', 'Gunner, fire!', 'Crush them!'] },
  air: { sel: ['Pilot here.', 'Clear skies.', 'Ready on the runway.'], move: ['Banking.', 'Climbing now.', 'New heading.'], atk: ['Tally ho!', 'Diving!', 'Weapons free!'] },
  space: { sel: ['Bridge here.', 'Drives are humming.', 'The void is quiet.', 'Holding orbit.'], move: ['Plotting a course.', 'Engines to full.', 'Vector confirmed.'], atk: ['Charge the pulsar!', 'All batteries!', 'Light them up!'], launch: ['Leaving atmosphere.', 'Hold on to something.', 'See you on the other side.'] },
};

export const COLORS = [0x2f6fd6, 0xd0342c, 0x2fa84f, 0xe0b020, 0x9a48c8, 0xe07820, 0x28b5c0, 0xd65a9c];
export const COLOR_NAMES = ['Blue', 'Red', 'Green', 'Yellow', 'Purple', 'Orange', 'Cyan', 'Pink'];

export const MAPS = {
  heartland: { name: 'Heartland', desc: 'One continent with lakes. Armies walk everywhere.' },
  coast: { name: 'Twin Coasts', desc: 'A sea runs through the middle, with fords to cross it.' },
  isles: { name: 'Scattered Isles', desc: 'Every realm has its own island. Ships decide the early ages.' },
};
