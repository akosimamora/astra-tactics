// Astra Tactics: Magic Knights vs the Dark Mages — pure logic (Node-testable, no DOM).
const W = 10, H = 8;
const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0 },
  'F': { name: 'Pine Forest', cost: 2, def: 2 },
  'W': { name: 'River', cost: 99, def: 0 },
  '#': { name: 'Stone Wall', cost: 99, def: 0 },
  'Y': { name: 'Star Shrine', cost: 1, def: 1, heal: 4 },
};
const TYPES = {
  aria:  { name: 'Ren', role: 'Anti-Magic Blade', skill: 'Anti-Magic Slash', side: 'player', hp: 38, atk: 12, def: 3, move: 4, range: [1, 1], speed: 8, color: '#111827', hair: '#1f2937', weapon: 'greatsword', aura: '#000000' },
  sylvi: { name: 'Mira', role: 'Wind Blade Archer', skill: 'Wind Blade', side: 'player', hp: 26, atk: 10, def: 1, move: 4, range: [2, 3], speed: 10, color: '#22c55e', hair: '#16a34a', weapon: 'bow', aura: '#4ade80' },
  lyra:  { name: 'Lyra', role: 'Shadow Bind Mage', skill: 'Shadow Bind', side: 'player', hp: 25, atk: 13, def: 0, move: 3, range: [1, 2], speed: 6, color: '#a855f7', hair: '#9333ea', weapon: 'staff', splash: true, aura: '#a855f7' },
  kael:  { name: 'Kael', role: 'Light Heal Lancer', skill: 'Light Heal', side: 'player', hp: 29, atk: 7, def: 2, move: 4, range: [1, 2], speed: 9, color: '#3b82f6', hair: '#2563eb', weapon: 'lance', healer: true, aura: '#facc15' },
  knight:{ name: 'Dark Knight', role: 'Obsidian Guard', skill: 'Obsidian Guard', side: 'enemy', hp: 29, atk: 9, def: 2, move: 4, range: [1, 1], speed: 7, color: '#1f2937', hair: '#111827', weapon: 'sword', aura: '#7f1d1d' },
  blade: { name: 'Shadowblade', role: 'Lightning Boots Assassin', skill: 'Lightning Boots', side: 'enemy', hp: 18, atk: 8, def: 0, move: 5, range: [1, 1], speed: 12, color: '#6d28d9', hair: '#4c1d95', weapon: 'dagger', aura: '#facc15' },
  cultist:{ name: 'Void Cultist', role: 'Dark Grimoire Hexer', skill: 'Void Hex', side: 'enemy', hp: 21, atk: 8, def: 1, move: 3, range: [2, 3], speed: 5, color: '#7e22ce', hair: '#581c87', weapon: 'staff', aura: '#7e22ce' },
  vex:   { name: 'LORD VEX', role: 'Dark Lord · BOSS', skill: 'Abyss Grimoire', side: 'enemy', hp: 42, atk: 12, def: 4, move: 3, range: [1, 1], speed: 6, color: '#000000', hair: '#e5e7eb', weapon: 'greatsword', aura: '#dc2626' },
};
const MAPS = [
  { name: 'Map 1 · Emerald Crossing', sub: 'Drive the dark mages from the river crossing!',
    rows: ['..........','..FF..WW..','.F....WW.F','....YY....','..#....#..','.F..FF...F','....WW....','..........'],
    player: [['aria',2,5],['sylvi',1,6],['lyra',3,6],['kael',1,4]],
    enemy: [['knight',8,1],['blade',9,2],['cultist',8,0],['knight',7,3]],
    reinforce: { turn: 3, units: [['knight',9,0],['blade',9,7]] } },
  { name: 'Map 2 · Pine Ambush', sub: 'Forests shield you. Use them, then strike!',
    rows: ['.FF....FF.','FF..##..FF','....##....','.F..YY..F.','.F......F.','....WW....','..F.WW.F..','..........'],
    player: [['aria',4,7],['sylvi',2,7],['lyra',6,7],['kael',3,6]],
    enemy: [['knight',3,0],['blade',0,1],['cultist',5,0],['knight',6,0]],
    reinforce: { turn: 3, units: [['knight',0,0],['blade',9,1]] } },
  { name: 'Map 3 · Fortress of Lord Vex', sub: 'Defeat LORD VEX and shatter the dark mages!',
    rows: ['...####...','..F....F..','.F..YY..F.','....##....','..W....W..','..W.FF.W..','..........','..........'],
    player: [['aria',4,7],['sylvi',2,6],['lyra',7,6],['kael',5,7]],
    enemy: [['vex',4,1],['knight',2,2],['knight',7,3],['cultist',7,0],['blade',8,4]],
    reinforce: { turn: 4, units: [['cultist',0,0]] } },
];
let uid = 1;
function makeUnit(type, x, y) {
  const t = TYPES[type];
  return { id: uid++, type, ...t, maxHp: t.hp, x, y, acted: false, moved: false, alive: true };
}
function newGame(mapIndex = 0) {
  uid = 1;
  const m = MAPS[mapIndex];
  const units = [...m.player.map(([t,x,y]) => makeUnit(t,x,y)), ...m.enemy.map(([t,x,y]) => makeUnit(t,x,y))];
  return { mapIndex, map: m, units, turn: 1, phase: 'player', over: null, reinforced: false, awakened: false, pendingEvents: [], log: [`${m.name} — your move, Commander!`] };
}
const inBounds = (x,y) => x>=0 && y>=0 && x<W && y<H;
const terrainAt = (g,x,y) => TERRAIN[g.map.rows[y][x]];
const unitAt = (g,x,y) => g.units.find(u => u.alive && u.x===x && u.y===y) || null;
const dist = (a,b) => Math.abs(a.x-b.x) + Math.abs(a.y-b.y);
// Dijkstra move range honoring terrain cost; enemies block, allies pass-through but no stop.
function moveRange(g, u) {
  const best = new Map([[u.x+','+u.y, 0]]), prev = new Map();
  const pq = [[0,u.x,u.y]];
  while (pq.length) {
    pq.sort((a,b)=>a[0]-b[0]); const [c,x,y] = pq.shift();
    if (c > best.get(x+','+y)) continue;
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx=x+dx, ny=y+dy; if (!inBounds(nx,ny)) continue;
      const t = terrainAt(g,nx,ny); if (t.cost>=99) continue;
      const occ = unitAt(g,nx,ny);
      if (occ && occ.side !== u.side) continue;
      const nc = c + t.cost;
      if (nc <= u.move && nc < (best.get(nx+','+ny) ?? 99)) { best.set(nx+','+ny,nc); prev.set(nx+','+ny,x+','+y); pq.push([nc,nx,ny]); }
    }
  }
  const tiles = [];
  for (const [k,c] of best) { const [x,y]=k.split(',').map(Number); if (!unitAt(g,x,y) || (x===u.x&&y===u.y)) tiles.push({x,y,cost:c}); }
  return { tiles, prev };
}
function pathTo(g, u, tx, ty) {
  const { prev } = moveRange(g,u); const path=[]; let k=tx+','+ty;
  if (k!==u.x+','+u.y && !prev.has(k)) return null;
  while (k) { const [x,y]=k.split(',').map(Number); path.unshift({x,y}); k=prev.get(k); }
  return path;
}
// Tiles this unit could attack/heal from any reachable position (for range display).
function threatRange(g, u) {
  const out = new Set();
  for (const t of moveRange(g,u).tiles)
    for (let x=0;x<W;x++) for (let y=0;y<H;y++) {
      const d=Math.abs(x-t.x)+Math.abs(y-t.y);
      if (d>=u.range[0] && d<=u.range[1]) out.add(x+','+y);
    }
  return [...out].map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};});
}
function targetsFrom(g, u, x=u.x, y=u.y) {
  return g.units.filter(v => v.alive && v.id!==u.id &&
    (u.healer ? v.side===u.side : v.side!==u.side) &&
    dist({x,y},v)>=u.range[0] && dist({x,y},v)<=u.range[1] &&
    !(u.healer && v.hp>=v.maxHp));
}
function damage(g, atk, def) {
  const terr = terrainAt(g,def.x,def.y).def;
  return Math.max(1, atk.atk - def.def - terr);
}
function applyAttack(g, atk, def) {
  const events = [];
  if (atk.healer && def.side===atk.side) {
    const amt = Math.min(12, def.maxHp-def.hp); def.hp+=amt;
    events.push({kind:'heal', unit:def, amount:amt}); g.log.push(`${atk.name} heals ${def.name} +${amt} HP`);
  } else {
    const dmg = damage(g,atk,def); def.hp-=dmg;
    events.push({kind:'hit', unit:def, amount:dmg}); g.log.push(`${atk.name} hits ${def.name} for ${dmg}!`);
    if (atk.splash) for (const v of g.units.filter(v=>v.alive&&v.side!==atk.side&&v.id!==def.id&&dist(v,def)===1)) {
      const sd=Math.max(1,Math.floor(dmg/2)); v.hp-=sd; events.push({kind:'hit',unit:v,amount:sd});
    }
    for (const e of events) if (e.unit.hp<=0 && e.unit.alive) { e.unit.alive=false; e.unit.hp=0; events.push({kind:'ko',unit:e.unit}); g.log.push(`${e.unit.name} is knocked out!`); }
    // counterattack if defender survives and attacker in its range
    if (def.alive && !def.healer && dist(def,atk)>=def.range[0] && dist(def,atk)<=def.range[1]) {
      const cd = Math.max(1, Math.floor(damage(g,def,atk)/2)); atk.hp-=cd;
      events.push({kind:'counter',unit:atk,amount:cd}); g.log.push(`${def.name} counters for ${cd}!`);
      if (atk.hp<=0) { atk.alive=false; atk.hp=0; events.push({kind:'ko',unit:atk}); }
    }
  }
  // SURPRISE 1: boss rage below 50% HP — finale spike instead of anticlimax
  const vex=g.units.find(u=>u.type==='vex'&&u.alive);
  if (vex && !vex.raged && vex.hp<=vex.maxHp/2) {
    vex.raged=true; vex.atk+=3; vex.move+=1;
    events.push({kind:'rage',unit:vex}); g.log.push('🔥 LORD VEX RAGES! Attack and speed surge!');
  }
  // SURPRISE 2: grimoire awakening — once per map, a knight below 40% HP surges back
  if (!g.awakened) {
    const hero=events.map(e=>e.unit).find(u=>u.side==='player'&&u.alive&&u.hp<=u.maxHp*.4);
    if (hero) { g.awakened=true; hero.awakened=true; hero.atk+=5; hero.hp=Math.min(hero.maxHp,hero.hp+8);
      events.push({kind:'awaken',unit:hero}); g.log.push(`✨ ${hero.name}'s GRIMOIRE AWAKENS! +5 ATK, +8 HP!`); }
  }
  atk.acted = true;
  checkOver(g);
  return events;
}
function checkOver(g) {
  if (!g.units.some(u=>u.alive&&u.side==='enemy') && (g.reinforced || !g.map.reinforce)) g.over='win';
  else if (!g.units.some(u=>u.alive&&u.side==='player')) g.over='lose';
  return g.over;
}
function turnOrder(g) {
  return g.units.filter(u=>u.alive).slice().sort((a,b)=> b.speed-a.speed || a.id-b.id);
}
// One enemy unit's full activation; returns {path, events, target}.
function enemyAct(g, u) {
  const foes = g.units.filter(v=>v.alive&&v.side==='player');
  if (!foes.length || g.over) return {path:[{x:u.x,y:u.y}],events:[]};
  let best=null;
  for (const t of moveRange(g,u).tiles) {
    const targets = targetsFrom(g,u,t.x,t.y);
    for (const f of targets) {
      const dmg=damage(g,u,f), kill=dmg>=f.hp?1000:0;
      const score=kill+dmg*10-f.hp;
      if (!best||score>best.score) best={score,tile:t,target:f};
    }
    if (!targets.length) {
      const near=Math.min(...foes.map(f=>Math.abs(f.x-t.x)+Math.abs(f.y-t.y)));
      const score=-near*10+(terrainAt(g,t.x,t.y).def*3);
      if (!best||score>best.score) best={score,tile:t,target:null};
    }
  }
  const path = pathTo(g,u,best.tile.x,best.tile.y) || [{x:u.x,y:u.y}];
  u.x=best.tile.x; u.y=best.tile.y; u.moved=true;
  let events=[];
  if (best.target && best.target.alive) events=applyAttack(g,u,best.target);
  u.acted=true;
  return {path,events,target:best.target};
}
function endPlayerPhase(g) {
  g.phase='enemy';
  for (const u of g.units) if (u.side==='enemy') { u.acted=false; u.moved=false; }
}
function startPlayerPhase(g) {
  g.phase='player'; g.turn++;
  const rf=g.map.reinforce;
  if (rf && !g.reinforced && g.turn===rf.turn-1) {
    g.pendingEvents.push({kind:'warning'}); g.log.push('⚠ Dark portals stir at the map edges...');
  }
  if (rf && !g.reinforced && g.turn>=rf.turn) {
    g.reinforced=true; const spawned=[];
    for (const [t,x,y] of rf.units) {
      let spot=null;
      for (let r=0;r<4&&!spot;r++) for (let dx=-r;dx<=r&&!spot;dx++) for (let dy=-r;dy<=r;dy++) {
        const nx=x+dx, ny=y+dy;
        if (inBounds(nx,ny)&&terrainAt(g,nx,ny).cost<99&&!unitAt(g,nx,ny)) { spot={x:nx,y:ny}; break; }
      }
      if (spot) { const u=makeUnit(t,spot.x,spot.y); g.units.push(u); spawned.push(u); }
    }
    g.pendingEvents.push({kind:'reinforce',units:spawned});
    g.log.push('🌀 Dark reinforcements warp in! Hold the line!');
  }
  for (const u of g.units) if (u.side==='player') { u.acted=false; u.moved=false; }
  for (const u of g.units.filter(u=>u.alive)) {
    const t=terrainAt(g,u.x,u.y);
    if (t.heal && u.hp<u.maxHp) { u.hp=Math.min(u.maxHp,u.hp+t.heal); g.log.push(`${u.name} rests in the star shrine +${t.heal} HP`); }
  }
}
// Greedy player AI for simulation tests.
function playerAct(g, u) {
  if (u.healer) {
    const hurt=g.units.filter(v=>v.alive&&v.side==='player'&&v.hp<v.maxHp-4).sort((a,b)=>a.hp-b.hp)[0];
    if (hurt) for (const t of moveRange(g,u).tiles) if (targetsFrom(g,u,t.x,t.y).includes(hurt)) {
      u.x=t.x;u.y=t.y;u.moved=true; const ev=applyAttack(g,u,hurt); u.acted=true; return ev;
    }
  }
  const save={x:u.x,y:u.y,side:u.side};
  u.side='enemy'; // reuse enemyAct targeting logic mirrored: temporarily flip
  const foes=g.units.filter(v=>v.alive&&v.side==='player'&&v.id!==u.id);
  u.side='player';
  let best=null;
  for (const t of moveRange(g,u).tiles) {
    const targets=g.units.filter(v=>v.alive&&v.side==='enemy'&&Math.abs(v.x-t.x)+Math.abs(v.y-t.y)>=u.range[0]&&Math.abs(v.x-t.x)+Math.abs(v.y-t.y)<=u.range[1]);
    for (const f of targets) { const dmg=damage(g,u,f); const s=(dmg>=f.hp?1000:0)+dmg*10-f.hp; if(!best||s>best.s)best={s,tile:t,target:f}; }
    if (!targets.length && foes.length) { const near=Math.min(...g.units.filter(v=>v.alive&&v.side==='enemy').map(f=>Math.abs(f.x-t.x)+Math.abs(f.y-t.y))); const s=-near*10; if(!best||s>best.s)best={s,tile:t,target:null}; }
  }
  if (!best) { u.acted=true; return []; }
  u.x=best.tile.x; u.y=best.tile.y; u.moved=true;
  let ev=[]; if (best.target&&best.target.alive&&!u.healer) ev=applyAttack(g,u,best.target);
  u.acted=true; return ev;
}
function simulate(mapIndex, maxTurns=60) {
  const g=newGame(mapIndex); let guard=0;
  while (!g.over && g.turn<=maxTurns && guard++<5000) {
    for (const u of turnOrder(g).filter(u=>u.side==='player'&&u.alive)) { if(g.over)break; playerAct(g,u); }
    if (g.over) break;
    endPlayerPhase(g);
    for (const u of turnOrder(g).filter(u=>u.side==='enemy'&&u.alive)) { if(g.over)break; enemyAct(g,u); }
    if (!g.over) startPlayerPhase(g);
  }
  return g;
}
if (typeof module!=='undefined') module.exports={W,H,TERRAIN,TYPES,MAPS,newGame,moveRange,pathTo,threatRange,targetsFrom,damage,applyAttack,enemyAct,playerAct,endPlayerPhase,startPlayerPhase,turnOrder,simulate,unitAt,terrainAt,checkOver};
