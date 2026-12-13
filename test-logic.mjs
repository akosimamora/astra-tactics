import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('./src/logic.js');
let pass=0, fail=0;
const ok=(c,m)=>{ c?pass++:(fail++,console.log('FAIL',m)); };
// move range: forest costs 2, water/wall blocked, no stopping on units
for(let m=0;m<3;m++){
  const g=L.newGame(m);
  for(const u of g.units){
    const r=L.moveRange(g,u);
    ok(r.tiles.length>0,`map${m} ${u.name} has moves`);
    for(const t of r.tiles){
      ok(t.cost<=u.move,'cost within move');
      ok(L.terrainAt(g,t.x,t.y).cost<99,'no impassable tile in range');
      const occ=L.unitAt(g,t.x,t.y); ok(!occ||occ===u,'no occupied stop tile');
      const p=L.pathTo(g,u,t.x,t.y); ok(p&&p[0].x===u.x&&p[p.length-1].x===t.x,'path endpoints');
    }
    const th=L.threatRange(g,u); ok(th.length>r.tiles.length,'threat wider than move');
  }
  ok(L.turnOrder(g).length===g.units.length,'turn order covers all');
  ok(L.turnOrder(g)[0].speed>=L.turnOrder(g).at(-1).speed,'turn order sorted');
}
// archer min range 2: adjacent enemy not targetable
{ const g=L.newGame(0); const pip=g.units.find(u=>u.type==='sylvi'); const dog=g.units.find(u=>u.type==='knight');
  dog.x=pip.x+1; dog.y=pip.y; ok(!L.targetsFrom(g,pip).includes(dog),'archer cannot hit adjacent');
  dog.x=pip.x+3; ok(L.targetsFrom(g,pip).includes(dog),'archer hits at range 3'); }
// damage: forest defense reduces
{ const g=L.newGame(0); const mochi=g.units.find(u=>u.type==='aria'); const dog=g.units.find(u=>u.type==='knight');
  dog.x=5;dog.y=7; const open=L.damage(g,mochi,dog); dog.x=2;dog.y=1; const forest=L.damage(g,mochi,dog);
  ok(forest<open,`forest def ${forest}<${open}`); }
// healer heals ally, mage splash
{ const g=L.newGame(0); const sp=g.units.find(u=>u.type==='kael'); const mo=g.units.find(u=>u.type==='aria');
  mo.hp=10; mo.x=sp.x+1; mo.y=sp.y; L.applyAttack(g,sp,mo); ok(mo.hp===22,'heal +12');
  const bu=g.units.find(u=>u.type==='lyra'); const dogs=g.units.filter(u=>u.side==='enemy');
  dogs[0].x=bu.x+1;dogs[0].y=bu.y; dogs[1].x=bu.x+2;dogs[1].y=bu.y; const hp1=dogs[1].hp;
  L.applyAttack(g,bu,dogs[0]); ok(dogs[1].hp<hp1,'splash hits neighbor'); }
// full battle simulations terminate with a winner; player AI should win sometimes
for(let m=0;m<3;m++){ const g=L.simulate(m); ok(!!g.over,`map${m} sim terminates: ${g.over} turn ${g.turn}`);
  console.log(`map${m} sim: ${g.over} in ${g.turn} turns, players alive ${g.units.filter(u=>u.alive&&u.side==='player').length}`); }
// enemy AI terminates each activation and respects acted
{ const g=L.newGame(2); L.endPlayerPhase(g);
  for(const u of g.units.filter(u=>u.side==='enemy'&&u.alive)){ L.enemyAct(g,u); ok(u.acted,'enemy acted'); }
  ok(g.units.some(u=>u.side==='player'&&u.hp<u.maxHp)||g.over,'enemy phase dealt damage'); }
// surprises: reinforcement wave + warning, boss rage, grimoire awakening, no early win
{ const g=L.newGame(0); const n0=g.units.length;
  L.endPlayerPhase(g); L.startPlayerPhase(g); // turn 2: warning
  ok(g.pendingEvents.some(e=>e.kind==='warning'),'portal warning turn before wave');
  L.endPlayerPhase(g); L.startPlayerPhase(g); // turn 3: wave
  ok(g.reinforced && g.units.length===n0+2,'reinforcement wave spawns 2');
  ok(g.pendingEvents.some(e=>e.kind==='reinforce'),'reinforce event queued'); }
{ const g=L.newGame(0); g.units.filter(u=>u.side==='enemy').forEach(u=>{u.alive=false;u.hp=0;});
  ok(!L.checkOver(g),'no win before reinforcement arrives'); g.reinforced=true;
  ok(L.checkOver(g)==='win','win after wave cleared'); }
{ const g=L.newGame(2); const vex=g.units.find(u=>u.type==='vex'); const ren=g.units.find(u=>u.type==='aria');
  vex.hp=20; ren.x=vex.x+1; ren.y=vex.y; const atk0=vex.atk;
  const ev=L.applyAttack(g,ren,vex);
  ok(vex.raged && vex.atk===atk0+3,'boss rage below 50% HP');
  ok(ev.some(e=>e.kind==='rage'),'rage event emitted'); }
{ const g=L.newGame(0); const ren=g.units.find(u=>u.type==='aria'); const dog=g.units.find(u=>u.type==='knight');
  ren.hp=12; dog.x=ren.x+1; dog.y=ren.y; const atk0=ren.atk;
  const ev=L.applyAttack(g,dog,ren);
  ok(g.awakened && ren.atk===atk0+5,'grimoire awakening below 40% HP');
  ok(ev.some(e=>e.kind==='awaken'),'awaken event emitted'); }
console.log(`logic tests: ${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
