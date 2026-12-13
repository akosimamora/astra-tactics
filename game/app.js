// Astra Tactics 3D — Three.js isometric renderer + input. Logic lives in logic.js (unchanged).
const cv=document.getElementById('cv');
const $=id=>document.getElementById(id);
let g=newGame(0), sel=null, cursor={x:1,y:6}, busy=false, sound=true, AC=null, shake=0;
function beep(f,d=.12,type='square',v=.05){ if(!sound)return; try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)();
  const o=AC.createOscillator(),gn=AC.createGain(); o.type=type;o.frequency.value=f;
  gn.gain.setValueAtTime(v,AC.currentTime); gn.gain.exponentialRampToValueAtTime(.001,AC.currentTime+d);
  o.connect(gn).connect(AC.destination); o.start(); o.stop(AC.currentTime+d);}catch(e){} }
function banner(t){ const b=$('banner'); b.textContent=t; b.classList.add('show'); setTimeout(()=>b.classList.remove('show'),1100); }

// ---------- Three.js scene ----------
const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true});
renderer.setPixelRatio(1);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate=false;
renderer.setSize(780,624,false);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x160b38);
scene.fog=new THREE.Fog(0x160b38,26,46);
const camera=new THREE.PerspectiveCamera(42,780/624,.1,100);
let camAz=0, camEl=.85, camDist=15.8, camTarget=new THREE.Vector3(0,0,.35);
let introT=0, introStart=performance.now(); const introFrom={az:-1.15,el:.5,dist:27};
function placeCamera(){
  const az=introT<1? introFrom.az+(camAz-introFrom.az)*ease(introT):camAz;
  const el=introT<1? introFrom.el+(camEl-introFrom.el)*ease(introT):camEl;
  const di=introT<1? introFrom.dist+(camDist-introFrom.dist)*ease(introT):camDist;
  camera.position.set(camTarget.x+di*Math.sin(az)*Math.cos(el), di*Math.sin(el), camTarget.z+di*Math.cos(az)*Math.cos(el));
  camera.lookAt(camTarget);
  if(shake>0){ camera.position.x+=(Math.random()-.5)*shake*.03; camera.position.y+=(Math.random()-.5)*shake*.03; shake*=.85; if(shake<.4)shake=0; }
}
const ease=t=>1-Math.pow(1-t,3);
scene.add(new THREE.HemisphereLight(0xbdd7ff,0x2a1450,1.05));
const sun=new THREE.DirectionalLight(0xfff2d8,2.4);
sun.position.set(7,14,6); sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-11;sun.shadow.camera.right=11;sun.shadow.camera.top=11;sun.shadow.camera.bottom=-11;
sun.shadow.bias=-0.0002; sun.shadow.normalBias=0.03; sun.shadow.radius=4;
scene.add(sun);
const rim=new THREE.DirectionalLight(0xff5d8f,1.1); rim.position.set(-8,5,-7); scene.add(rim);
const glowLight=new THREE.PointLight(0xfacc15,18,9); glowLight.position.set(0,3,0); scene.add(glowLight);

// starfield + moon + floating rocks backdrop
{ const n=700,pos=new Float32Array(n*3);
  for(let i=0;i<n;i++){ const a=Math.random()*Math.PI*2,r=30+Math.random()*14,y=Math.random()*22-4;
    pos.set([Math.cos(a)*r,y,Math.sin(a)*r-8],i*3); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  scene.add(new THREE.Points(geo,new THREE.PointsMaterial({color:0xcfe6ff,size:.14,transparent:true,opacity:.9})));
  const moon=new THREE.Mesh(new THREE.SphereGeometry(2.1,36,24),new THREE.MeshBasicMaterial({color:0xfff3c4}));
  moon.position.set(-13,10.5,-20); scene.add(moon);
  const halo=new THREE.Mesh(new THREE.SphereGeometry(2.9,36,24),new THREE.MeshBasicMaterial({color:0xfde68a,transparent:true,opacity:.16}));
  halo.position.copy(moon.position); scene.add(halo);
}
const rocks=[];
for(let i=0;i<9;i++){ const s=.22+Math.random()*.42;
  const rock=new THREE.Mesh(new THREE.ConeGeometry(s,s*2.1,20),
    new THREE.MeshStandardMaterial({color:0x3b2a6e,roughness:.9,flatShading:false}));
  rock.rotation.x=Math.PI; const a=i/9*Math.PI*2;
  rock.position.set(Math.cos(a)*(14.5+Math.random()*3.5),-4.2+Math.random()*2.2,Math.sin(a)*11-2);
  rock.userData.ph=Math.random()*7; scene.add(rock); rocks.push(rock);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(s*.92,24,16),
    new THREE.MeshStandardMaterial({color:i%2?0x0d9488:0x7c3aed,roughness:.7}));
  cap.scale.y=.32; cap.position.y=s*1.02; rock.add(cap);
}

const PITCH=1.2, TILE=1.05; // wider tiles + clear gap between squares (Bosku 14 Des)
const W2=x=>(x-(W-1)/2)*PITCH, D2=y=>(y-(H-1)/2)*PITCH;
const _matCache=new Map();
const mat=(c,r=.55,m=0)=>{ const k=c+'|'+r+'|'+m;
  if(!_matCache.has(k))_matCache.set(k,new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,flatShading:false}));
  return _matCache.get(k); };
const boardGroup=new THREE.Group(); scene.add(boardGroup);
let tileMeshes=[], shrineStars=[], waterMats=[];
function buildBoard(){
  boardGroup.clear(); tileMeshes=[]; shrineStars=[]; waterMats=[];
  const slab=new THREE.Mesh(new THREE.BoxGeometry(W*PITCH+.9,.7,H*PITCH+.9),mat(0x241254,.8));
  slab.position.y=-.55; slab.receiveShadow=true; boardGroup.add(slab);
  const rimBox=new THREE.Mesh(new THREE.BoxGeometry(W*PITCH+1.15,.22,H*PITCH+1.15),
    new THREE.MeshStandardMaterial({color:0xf59e0b,roughness:.35,metalness:.55,emissive:0x92400e,emissiveIntensity:.35}));
  rimBox.position.y=-.24; boardGroup.add(rimBox);
  const island=new THREE.Mesh(new THREE.ConeGeometry(8.0,5.4,32),mat(0x2c1a5e,.95));
  island.rotation.x=Math.PI; island.position.y=-3.6; boardGroup.add(island);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){
    const ch=g.map.rows[y][x]; let c=(x+y)%2?0x0e7490:0x14b8a6, h=.34;
    if(ch==='F'){c=(x+y)%2?0x166534:0x15803d;h=.44;}
    if(ch==='Y'){c=0xdb2777;h=.4;}
    if(ch==='#'){c=0x64748b;h=.34;}
    const tile=new THREE.Mesh(new THREE.BoxGeometry(TILE,h,TILE),
      new THREE.MeshStandardMaterial({color:c,roughness:.5,emissive:c,emissiveIntensity:.14,flatShading:false}));
    tile.position.set(W2(x),h/2-.2,D2(y)); tile.receiveShadow=true; tile.castShadow=false;
    tile.userData={x,y,topY:h-.2}; boardGroup.add(tile); tileMeshes.push(tile);
    if(ch==='W'){
      const wm=new THREE.MeshStandardMaterial({color:0x0284c7,roughness:.15,metalness:.1,emissive:0x0369a1,emissiveIntensity:.85,transparent:true,opacity:.94});
      const water=new THREE.Mesh(new THREE.BoxGeometry(TILE,.3,TILE),wm);
      water.position.set(W2(x),-.05,D2(y)); water.userData={x,y,topY:.1};
      boardGroup.add(water); tileMeshes.push(water); waterMats.push(wm);
      const foam=new THREE.Mesh(new THREE.TorusGeometry(.3,.035,12,36),
        new THREE.MeshBasicMaterial({color:0xbae6fd,transparent:true,opacity:.75}));
      foam.rotation.x=Math.PI/2; foam.position.set(W2(x),.12,D2(y)); boardGroup.add(foam);
    }
    if(ch==='F') for(const [ox,oz,s] of [[-.30,.25,.72],[.32,.32,.58],[.02,-.31,.64]]){
      const tree=new THREE.Group();
      const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.06*s,.09*s,.34*s,16),mat(0x78350f,.9));
      trunk.position.y=.17*s; trunk.castShadow=true; tree.add(trunk);
      for(let i=0;i<3;i++){ const cone=new THREE.Mesh(new THREE.ConeGeometry((.34-i*.085)*s,.52*s,20),
        mat(i?0x16a34a:0x14532d,.75));
        cone.position.y=(.5+i*.3)*s; cone.castShadow=true; tree.add(cone); }
      const tip=new THREE.Mesh(new THREE.SphereGeometry(.07*s,20,14),
        new THREE.MeshStandardMaterial({color:0xfde047,emissive:0xf59e0b,emissiveIntensity:1.4}));
      tip.position.y=1.3*s; tree.add(tip);
      tree.position.set(W2(x)+ox,h-.2,D2(y)+oz); boardGroup.add(tree);
    }
    if(ch==='#'){
      const wall=new THREE.Mesh(new THREE.BoxGeometry(1.0,.78,1.0),mat(0x475569,.85));
      wall.position.set(W2(x),.53,D2(y)); wall.castShadow=true; wall.receiveShadow=true; boardGroup.add(wall);
      const cap=new THREE.Mesh(new THREE.BoxGeometry(1.14,.18,1.14),mat(0x94a3b8,.7));
      cap.position.set(W2(x),.99,D2(y)); cap.castShadow=true; boardGroup.add(cap);
      for(const dx of[-.34,0,.34]){ const merlon=new THREE.Mesh(new THREE.BoxGeometry(.2,.24,.2),mat(0xcbd5e1,.7));
        merlon.position.set(W2(x)+dx,1.18,D2(y)+.34); merlon.castShadow=true; boardGroup.add(merlon); }
      const torch=new THREE.Mesh(new THREE.SphereGeometry(.11,20,14),
        new THREE.MeshStandardMaterial({color:0xfb923c,emissive:0xea580c,emissiveIntensity:2.2}));
      torch.position.set(W2(x),1.26,D2(y)-.2); boardGroup.add(torch); shrineStars.push(torch);
    }
    if(ch==='Y'){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.34,.045,14,44),
        new THREE.MeshStandardMaterial({color:0xf9a8d4,emissive:0xec4899,emissiveIntensity:1.5}));
      ring.rotation.x=Math.PI/2; ring.position.set(W2(x),h-.12,D2(y)); boardGroup.add(ring);
      const star=new THREE.Mesh(new THREE.OctahedronGeometry(.24),
        new THREE.MeshStandardMaterial({color:0xfde047,emissive:0xf59e0b,emissiveIntensity:1.8,roughness:.2,metalness:.4}));
      star.scale.y=1.7; star.position.set(W2(x),h+.55,D2(y)); star.castShadow=true;
      boardGroup.add(star); shrineStars.push(star);
    }
  }
}

// ---------- chibi anime unit figures ----------
const figScale=u=>u.type==='vex'?1.08:.84; // ~2/3 of first build: figures sit IN their tile, board breathes
function nameSprite(u){
  const c=document.createElement('canvas'); c.width=256; c.height=84;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false}));
  sp.scale.set(1.52,.5,1); sp.position.y=2.14; sp.renderOrder=5;
  sp.userData.redraw=()=>{ const x=c.getContext('2d'); x.clearRect(0,0,256,84);
    x.fillStyle='rgba(5,2,20,.78)'; x.beginPath(); x.roundRect(28,2,200,44,20); x.fill();
    x.strokeStyle=u.side==='player'?'#38bdf8':'#fb7185'; x.lineWidth=4; x.stroke();
    x.font='900 34px Verdana'; x.textAlign='center';
    x.fillStyle=u.side==='player'?'#bae6fd':'#fecdd3'; x.fillText(u.name,128,36);
    const pct=Math.max(0,u.hp/u.maxHp);
    x.fillStyle='rgba(0,0,0,.85)'; x.beginPath(); x.roundRect(38,52,180,22,10); x.fill();
    x.fillStyle=pct>.5?'#22c55e':pct>.25?'#facc15':'#ef4444';
    if(pct>0){ x.beginPath(); x.roundRect(41,55,174*pct,16,8); x.fill(); }
    x.font='900 21px Verdana'; x.fillStyle='#fff'; x.fillText(u.hp+'/'+u.maxHp,128,71);
    sp.material.map.needsUpdate=true; };
  sp.userData.redraw(); return sp;
}
function weaponMesh(u){
  const grp=new THREE.Group(); const steel=mat(u.type==='aria'?0x0a0a12:0xe8eef7,.25,.75);
  const gold=mat(0xf59e0b,.3,.7);
  if(u.weapon==='bow'){
    const bow=new THREE.Mesh(new THREE.TorusGeometry(.42,.045,14,40,Math.PI*1.25),mat(0x92400e,.7));
    bow.rotation.z=Math.PI*.87; bow.castShadow=true; grp.add(bow);
    const str=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.78,8),mat(0xffffff,.5));
    str.position.x=.14; grp.add(str);
    const arrow=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,.6,10),mat(0xfde047,.4));
    arrow.rotation.z=Math.PI/2; arrow.position.set(.05,0,0); grp.add(arrow);
  } else if(u.weapon==='staff'){
    const rod=new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,1.25,16),mat(0x78350f,.8));
    rod.castShadow=true; grp.add(rod);
    const orb=new THREE.Mesh(new THREE.SphereGeometry(.17,32,22),
      new THREE.MeshStandardMaterial({color:u.color,emissive:u.color,emissiveIntensity:1.7,roughness:.2}));
    orb.position.y=.78; grp.add(orb); grp.userData.orb=orb;
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.24,.03,12,36),gold);
    ring.position.y=.78; ring.rotation.x=.7; grp.add(ring);
  } else if(u.weapon==='lance'){
    const rod=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1.7,16),mat(0x1d4ed8,.5,.4));
    rod.castShadow=true; grp.add(rod);
    const tip=new THREE.Mesh(new THREE.ConeGeometry(.11,.42,24),steel);
    tip.position.y=1.05; tip.castShadow=true; grp.add(tip);
    const gem=new THREE.Mesh(new THREE.SphereGeometry(.09,24,16),
      new THREE.MeshStandardMaterial({color:0xfacc15,emissive:0xf59e0b,emissiveIntensity:1.6}));
    gem.position.y=.72; grp.add(gem);
  } else { // sword / greatsword / dagger
    const big=u.weapon==='greatsword', dag=u.weapon==='dagger';
    const bl=big?1.35:dag?.5:.95, bw=big?.21:dag?.09:.13;
    const blade=new THREE.Mesh(new THREE.BoxGeometry(bw,bl,.05),steel);
    blade.position.y=bl/2+.12; blade.castShadow=true; grp.add(blade);
    const edge=new THREE.Mesh(new THREE.ConeGeometry(bw*.72,.26,4),steel);
    edge.scale.z=.28; edge.rotation.y=Math.PI/4; edge.position.y=bl+.24; grp.add(edge);
    if(big){ const stripe=new THREE.Mesh(new THREE.BoxGeometry(.05,bl*.92,.06),
      new THREE.MeshStandardMaterial({color:0xdc2626,emissive:0x991b1b,emissiveIntensity:1.2}));
      stripe.position.y=bl/2+.12; grp.add(stripe); }
    const guard=new THREE.Mesh(new THREE.BoxGeometry(bw*2.4,.07,.09),gold);
    guard.position.y=.1; grp.add(guard);
    const grip=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.24,14),mat(0x451a03,.85));
    grip.position.y=-.04; grp.add(grip);
  }
  return grp;
}
function makeFigure(u){
  const grp=new THREE.Group();
  grp.scale.setScalar(figScale(u));
  const auraCol=new THREE.Color(u.aura==='#000000'?'#dc2626':u.aura);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.46,.055,12,36),
    new THREE.MeshStandardMaterial({color:auraCol,emissive:auraCol,emissiveIntensity:1.9,roughness:.3}));
  ring.rotation.x=Math.PI/2; ring.position.y=.07; grp.add(ring); grp.userData.ring=ring;
  const disc=new THREE.Mesh(new THREE.CircleGeometry(.42,28),
    new THREE.MeshBasicMaterial({color:u.side==='player'?0x38bdf8:0xfb7185,transparent:true,opacity:.28}));
  disc.rotation.x=-Math.PI/2; disc.position.y=.045; grp.add(disc);
  // cape
  const cape=new THREE.Mesh(new THREE.ConeGeometry(.44,1.05,24),
    mat(u.side==='player'?u.color:0x33204f,.8));
  cape.scale.set(1,1,.55); cape.position.set(0,.62,-.17); cape.rotation.x=.16; cape.castShadow=true; grp.add(cape);
  // body (capsule armor)
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.27,.34,8,20),
    mat(u.side==='player'?0xdbe7f5:0x453a5e,.35,.45));
  body.position.y=.62; body.castShadow=true; grp.add(body);
  const belt=new THREE.Mesh(new THREE.TorusGeometry(.27,.06,14,36),mat(u.color,.5,.3));
  belt.rotation.x=Math.PI/2; belt.position.y=.48; grp.add(belt);
  const gem=new THREE.Mesh(new THREE.SphereGeometry(.1,24,16),
    new THREE.MeshStandardMaterial({color:0xfacc15,emissive:0xf59e0b,emissiveIntensity:1.5,roughness:.2,metalness:.5}));
  gem.position.set(0,.78,.26); grp.add(gem);
  // arms
  for(const d of[-1,1]){ const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.1,.24,10,20),
      mat(u.side==='player'?0xc7d6ea:0x241c33,.5,.3));
    arm.position.set(d*.34,.72,.05); arm.rotation.z=d*.5; arm.castShadow=true; grp.add(arm);
    const hand=new THREE.Mesh(new THREE.SphereGeometry(.1,20,14),mat(0xffe4c7,.6));
    hand.position.set(d*.44,.52,.08); grp.add(hand); }
  // weapon in right hand
  const wp=weaponMesh(u); wp.position.set(.47,.55,.1); wp.rotation.z=-.35; grp.add(wp);
  grp.userData.weapon=wp;
  // head
  const head=new THREE.Group(); head.position.y=1.32; grp.add(head); grp.userData.head=head;
  const face=new THREE.Mesh(new THREE.SphereGeometry(.36,32,24),mat(0xffe4c7,.55));
  face.scale.set(.94,1,.92); face.castShadow=true; head.add(face);
  const eyeCol=u.side==='player'?u.color:0xdc2626;
  for(const d of[-1,1]){
    const white=new THREE.Mesh(new THREE.SphereGeometry(.085,24,16),mat(0xffffff,.3));
    white.scale.set(.75,1.25,.4); white.position.set(d*.14,.0,.315); head.add(white);
    const iris=new THREE.Mesh(new THREE.SphereGeometry(.06,24,16),
      new THREE.MeshStandardMaterial({color:eyeCol,emissive:eyeCol,emissiveIntensity:.55,roughness:.25}));
    iris.scale.set(.75,1.3,.4); iris.position.set(d*.14,-.01,.345); head.add(iris);
    const pupil=new THREE.Mesh(new THREE.SphereGeometry(.03,16,12),mat(0x0a0a0a,.3));
    pupil.scale.set(.7,1.4,.4); pupil.position.set(d*.14,-.01,.375); head.add(pupil);
    const spark=new THREE.Mesh(new THREE.SphereGeometry(.018,12,8),new THREE.MeshBasicMaterial({color:0xffffff}));
    spark.position.set(d*.14-.025,.045,.39); head.add(spark);
    const blush=new THREE.Mesh(new THREE.SphereGeometry(.06,18,12),
      new THREE.MeshBasicMaterial({color:0xf9a8d4,transparent:true,opacity:.8}));
    blush.scale.set(1.2,.55,.3); blush.position.set(d*.23,-.13,.29); head.add(blush);
  }
  const mouth=new THREE.Mesh(new THREE.TorusGeometry(.05,.014,10,24,Math.PI),mat(0x9a3412,.6));
  mouth.position.set(0,-.15,.33); mouth.rotation.z=Math.PI; head.add(mouth);
  // spiky anime hair: cap + cones + side locks
  const hairMat=u.side==='enemy'?new THREE.MeshStandardMaterial({color:new THREE.Color(u.hair).offsetHSL(0,.05,.16),roughness:.65,flatShading:false}):mat(u.hair,.65);
  const capHair=new THREE.Mesh(new THREE.SphereGeometry(.385,32,22,0,Math.PI*2,0,Math.PI*.58),hairMat);
  capHair.scale.set(.98,1.02,.96); capHair.position.y=.05; capHair.castShadow=true; head.add(capHair);
  const spikes=[[-.3,.28,-.05,-.7],[-.16,.4,.08,-.35],[0,.46,.1,0],[.16,.4,.08,.35],[.3,.28,-.05,.7],
                [-.24,.34,-.22,-.5],[.24,.34,-.22,.5],[0,.42,-.26,0],[-.1,.38,.26,-.18],[.1,.38,.26,.18]];
  for(const [hx,hy,hz,rz] of spikes){
    const spike=new THREE.Mesh(new THREE.ConeGeometry(.13,.44,20),hairMat);
    spike.position.set(hx,hy,hz); spike.rotation.z=rz; spike.rotation.x=hz<-.15?-.45:hz>.2?.5:0;
    spike.castShadow=true; head.add(spike);
  }
  for(const d of[-1,1]){ const lock=new THREE.Mesh(new THREE.CapsuleGeometry(.09,.42,10,20),hairMat);
    lock.position.set(d*.35,-.22,.06); lock.rotation.z=d*.14; lock.castShadow=true; head.add(lock); }
  if(u.type==='vex'){
    const crown=new THREE.Group();
    const band=new THREE.Mesh(new THREE.CylinderGeometry(.3,.32,.14,32,1,true),
      new THREE.MeshStandardMaterial({color:0xfacc15,metalness:.8,roughness:.25,side:THREE.DoubleSide}));
    crown.add(band);
    for(let i=0;i<6;i++){ const a=i/6*Math.PI*2;
      const point=new THREE.Mesh(new THREE.ConeGeometry(.07,.3,16),
        new THREE.MeshStandardMaterial({color:0xfacc15,metalness:.8,roughness:.25}));
      point.position.set(Math.cos(a)*.3,.2,Math.sin(a)*.3); crown.add(point); }
    crown.position.y=.42; crown.rotation.x=-.12; head.add(crown);
    for(const d of[-1,1]){ const horn=new THREE.Mesh(new THREE.ConeGeometry(.09,.5,20),mat(0x1a0a2a,.5));
      horn.position.set(d*.34,.34,-.05); horn.rotation.z=d*-.65; head.add(horn); }
  }
  // floating open grimoire
  const grim=new THREE.Group();
  const coverMat=mat(u.side==='player'?0x7c2d12:0x14081f,.7);
  const pageMat=mat(0xfef3c7,.85);
  for(const d of[-1,1]){
    const cover=new THREE.Mesh(new THREE.BoxGeometry(.3,.4,.035),coverMat);
    cover.position.x=d*.145; cover.rotation.y=d*-.5; cover.castShadow=true; grim.add(cover);
    const page=new THREE.Mesh(new THREE.BoxGeometry(.26,.35,.02),pageMat);
    page.position.set(d*.14,0,.035); page.rotation.y=d*-.5; grim.add(page);
  }
  const ggem=new THREE.Mesh(new THREE.SphereGeometry(.075,24,16),
    new THREE.MeshStandardMaterial({color:auraCol,emissive:auraCol,emissiveIntensity:2.2}));
  ggem.position.z=.09; grim.add(ggem); grim.userData.gem=ggem;
  grim.position.set(-.56,1.0,.16); grim.rotation.set(-.35,.35,.12);
  grp.add(grim); grp.userData.grimoire=grim;
  const tag=nameSprite(u); tag.position.y+=((u.x+u.y)%2)*.34; grp.add(tag); grp.userData.tag=tag;
  grp.userData.unit=u;
  return grp;
}
const unitGroup=new THREE.Group(); scene.add(unitGroup);
let figures=new Map();
function buildUnits(){
  unitGroup.clear(); figures=new Map();
  for(const u of g.units){ const f=makeFigure(u); figures.set(u.id,f); unitGroup.add(f); }
  syncUnits(true);
}
function tileTop(x,y){ const t=tileMeshes.find(t=>t.userData.x===x&&t.userData.y===y); return t?t.userData.topY:.14; }
function syncUnits(snap=false){
  for(const u of g.units){ let f=figures.get(u.id);
    if(!f){ f=makeFigure(u); figures.set(u.id,f); unitGroup.add(f);
      burst(new THREE.Vector3(W2(u.x),tileTop(u.x,u.y)+.9,D2(u.y)),0xa855f7,60,3); }
    if(u.raged&&!f.userData.rageShown){ f.userData.rageShown=true; f.scale.setScalar(figScale(u)*1.28);
      f.userData.ring.material.color.set(0xff2222); f.userData.ring.material.emissive.set(0xdc2626); }
    if(u.awakened&&!f.userData.awakeShown){ f.userData.awakeShown=true;
      f.userData.ring.material.color.set(0xfacc15); f.userData.ring.material.emissive.set(0xf59e0b); }
    f.visible=u.alive;
    if(snap||!f.userData.animating) f.position.set(W2(u.x),tileTop(u.x,u.y),D2(u.y));
    f.userData.tag.userData.redraw();
    const dim=u.acted&&u.side==='player'&&g.phase==='player';
    f.traverse(o=>{ if(o.isMesh&&o.material&&'opacity' in o.material&&!o.userData.keepOp){
      o.material.transparent=dim; o.material.opacity=dim?.45:1; }});
  }
}

// ---------- highlights / cursor / targets ----------
const hlGroup=new THREE.Group(); scene.add(hlGroup);
let pulseMats=[];
function refreshHighlights(){
  hlGroup.clear(); pulseMats=[];
  const addTile=(x,y,color,op,em)=>{
    const m=new THREE.MeshStandardMaterial({color,transparent:true,opacity:op,emissive:color,emissiveIntensity:em,roughness:.3,depthWrite:false});
    const t=new THREE.Mesh(new THREE.BoxGeometry(1.03,.09,1.03),m);
    t.position.set(W2(x),tileTop(x,y)+.06,D2(y)); hlGroup.add(t); pulseMats.push(m); return t; };
  if(sel&&sel.alive&&g.phase==='player'&&!busy){
    const moveTiles=moveRange(g,sel).tiles, moveSet=new Set(moveTiles.map(t=>t.x+','+t.y));
    for(const t of threatRange(g,sel)) if(!moveSet.has(t.x+','+t.y)) addTile(t.x,t.y,0xdc2626,.8,2.3);
    for(const t of moveTiles) addTile(t.x,t.y,0xfacc15,.92,1.7);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.5,.05,14,48),
      new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:1.6}));
    ring.rotation.x=Math.PI/2; ring.position.set(W2(sel.x),tileTop(sel.x,sel.y)+.1,D2(sel.y));
    hlGroup.add(ring); hlGroup.userData.selRing=ring;
    for(const v of targetsFrom(g,sel)){
      const tr=new THREE.Mesh(new THREE.TorusGeometry(.55,.055,14,48),
        new THREE.MeshStandardMaterial({color:sel.healer?0x4ade80:0xff2222,emissive:sel.healer?0x22c55e:0xdc2626,emissiveIntensity:2}));
      tr.rotation.x=Math.PI/2; tr.position.set(W2(v.x),tileTop(v.x,v.y)+.14,D2(v.y));
      tr.userData.targetRing=true; hlGroup.add(tr);
      const label=textSprite(sel.healer?'✚ HEAL':'⚔ '+damage(g,sel,v),sel.healer?'#4ade80':'#fca5a5',44);
      label.position.set(W2(v.x),tileTop(v.x,v.y)+2.05,D2(v.y)); hlGroup.add(label);
    }
  }
  const cur=new THREE.Mesh(new THREE.BoxGeometry(1.16,.5,1.16),
    new THREE.MeshBasicMaterial({color:0xfde047,wireframe:true,transparent:true,opacity:.9}));
  cur.position.set(W2(cursor.x),tileTop(cursor.x,cursor.y)+.28,D2(cursor.y));
  hlGroup.add(cur); hlGroup.userData.cursor=cur;
}
function textSprite(txt,color='#fde047',fs=54){
  const c=document.createElement('canvas'); c.width=320; c.height=110;
  const x=c.getContext('2d'); x.font=`900 ${fs}px Verdana`; x.textAlign='center';
  x.lineWidth=11; x.strokeStyle='#000'; x.strokeText(txt,160,72); x.fillStyle=color; x.fillText(txt,160,72);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthTest:false}));
  sp.scale.set(1.45,.5,1); sp.renderOrder=6; return sp;
}

// ---------- particles & floaters ----------
let bursts=[], floaters3d=[];
function burst(pos,color,n=42,speed=2.6){
  const p=new Float32Array(n*3), vel=[];
  for(let i=0;i<n;i++){ p.set([pos.x,pos.y,pos.z],i*3);
    const a=Math.random()*Math.PI*2,e=Math.random()*Math.PI-.4,s=speed*(.4+Math.random());
    vel.push([Math.cos(a)*Math.cos(e)*s,Math.abs(Math.sin(e))*s+1.6,Math.sin(a)*Math.cos(e)*s]); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(p,3));
  const pts=new THREE.Points(geo,new THREE.PointsMaterial({color,size:.13,transparent:true,opacity:1,depthWrite:false}));
  scene.add(pts); bursts.push({pts,vel,t0:performance.now()});
}
function floater(u,txt,color){
  const sp=textSprite(txt,color,62);
  sp.position.set(W2(u.x),tileTop(u.x,u.y)+1.95,D2(u.y)); scene.add(sp);
  floaters3d.push({sp,t0:performance.now()});
}

// ---------- HUD (DOM, same as 2D) ----------
function portraitSVG(u){
  const eye=u.side==='player'?u.color:'#dc2626';
  return `<svg viewBox="0 0 120 120" width="118" height="118">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${u.color}"/><stop offset="1" stop-color="#0b0620"/></linearGradient></defs>
  <rect width="120" height="120" fill="url(#bg)"/>
  <path d="M18 120 Q24 88 60 84 Q96 88 102 120Z" fill="${u.side==='player'?'#cbd5e1':'#1f2937'}" stroke="#0f172a" stroke-width="3"/>
  <circle cx="60" cy="102" r="8" fill="#facc15" stroke="#b45309" stroke-width="2"/>
  <ellipse cx="60" cy="52" rx="30" ry="34" fill="#ffe4c7" stroke="#0f172a" stroke-width="3"/>
  <path d="M28 48 L18 14 L38 30 L40 4 L54 24 L62 0 L70 24 L84 4 L84 30 L104 14 L92 48 L80 34 L68 46 L56 33 L42 46Z" fill="${u.hair}" stroke="#0f172a" stroke-width="3"/>
  <path d="M30 40 Q18 84 30 100 Q40 76 38 48Z" fill="${u.hair}"/><path d="M90 40 Q102 84 90 100 Q80 76 82 48Z" fill="${u.hair}"/>
  ${u.type==='vex'?'<path d="M34 22 L22 2 L46 14 L60 -2 L74 14 L98 2 L86 22Z" fill="#facc15" stroke="#b45309" stroke-width="2"/>':''}
  <ellipse cx="47" cy="56" rx="7" ry="10" fill="#fff"/><ellipse cx="73" cy="56" rx="7" ry="10" fill="#fff"/>
  <ellipse cx="47" cy="58" rx="5" ry="8" fill="${eye}"/><ellipse cx="73" cy="58" rx="5" ry="8" fill="${eye}"/>
  <ellipse cx="47" cy="59" rx="2.4" ry="4.6" fill="#111"/><ellipse cx="73" cy="59" rx="2.4" ry="4.6" fill="#111"/>
  <circle cx="45" cy="53" r="2" fill="#fff"/><circle cx="71" cy="53" r="2" fill="#fff"/>
  <path d="M39 50 Q47 43 55 50 M65 50 Q73 43 81 50" stroke="#111" stroke-width="3" fill="none"/>
  <ellipse cx="38" cy="70" rx="7" ry="4" fill="#f9a8d4"/><ellipse cx="82" cy="70" rx="7" ry="4" fill="#f9a8d4"/>
  <path d="M53 73 Q60 79 67 73" stroke="#9a3412" stroke-width="3" fill="none"/>
  </svg>`;
}
function refresh(){
  $('phase').textContent=(g.phase==='player'?'🟢 PLAYER PHASE':'🔴 ENEMY PHASE')+' · Turn '+g.turn+' · '+g.map.name.split('·')[0];
  $('order').innerHTML='<b>TURN ORDER ▸</b>'+turnOrder(g).map(u=>
    `<span class="chip ${u.side==='player'?'p':'e'} ${u.acted?'done':''} ${sel===u?'sel':''}">${u.side==='player'?'⭐':'💀'} ${u.name} ${u.hp}HP</span>`).join('');
  const u=sel||g.units.find(u=>u.alive&&u.side==='player'&&!u.acted);
  if(u){ const pEl=$('portrait');
    if(pEl.dataset.who!==u.name){ pEl.dataset.who=u.name; pEl.classList.remove('slide'); void pEl.offsetWidth; pEl.classList.add('slide'); }
    pEl.innerHTML=portraitSVG(u); $('p-name').textContent=(u.side==='player'?'⭐ ':'💀 ')+u.name+' — '+u.role;
    $('p-sub').textContent=g.map.name+' · '+g.map.sub;
    $('p-stats').innerHTML=[['❤ HP',u.hp+' / '+u.maxHp],['⚔ Attack',u.atk],['🛡 Defense',u.def+' (+'+terrainAt(g,u.x,u.y).def+' terrain)'],
      ['👣 Move',u.move],['🎯 Range',u.range[0]+'–'+u.range[1]],['✨ Skill',u.skill||'—'],['⚡ Speed',u.speed],['🌲 Terrain',terrainAt(g,u.x,u.y).name]]
      .map(([k,v])=>`<div class="stat"><span>${k}</span><b>${v}</b></div>`).join(''); }
  $('log').innerHTML=g.log.slice(-7).reverse().map(l=>`<div>${l}</div>`).join('');
  for(const e of g.pendingEvents.splice(0)){
    if(e.kind==='warning'){ banner('⚠ DARK PORTALS STIR...'); beep(147,.5,'sawtooth',.07); }
    if(e.kind==='reinforce'){ banner('🌀 REINFORCEMENTS!'); beep(110,.6,'sawtooth',.09); shake=8; }
  }
  const idleN=g.units.filter(u=>u.alive&&u.side==='player'&&!u.acted).length;
  if(!endArmed)$('btn-end').textContent=idleN?`END TURN ▶ (${idleN} ready)`:'END TURN ▶';
  $('btn-end').classList.toggle('pulse',!busy&&g.phase==='player'&&idleN===0&&!g.over);
  $('hintbar').style.opacity=g.turn>1?.25:1;
  $('btn-end').disabled=busy||g.phase!=='player'||!!g.over;
  $('btn-end').style.opacity=$('btn-end').disabled?.45:1;
  syncUnits(); refreshHighlights();
}

// ---------- animation ----------
let tweens=[];
function tween(dur,fn,done){ tweens.push({t0:performance.now(),dur,fn,done}); }
function animatePath(u,path,done){
  if(!path||path.length<2){ done&&done(); return; }
  const f=figures.get(u.id); busy=true; f.userData.animating=true; refreshHighlights();
  const segs=path.length-1;
  tween(segs*190,k=>{
    const pos=Math.min(segs-.0001,k*segs), i=Math.floor(pos), kk=pos-i;
    const a=path[i], b=path[i+1];
    f.rotation.y=Math.atan2(b.x-a.x,b.y-a.y)*.55;
    f.position.set(W2(a.x+(b.x-a.x)*kk),
      tileTop(b.x,b.y)+Math.abs(Math.sin(kk*Math.PI))*.42,
      D2(a.y+(b.y-a.y)*kk));
  },()=>{ f.userData.animating=false; busy=false;
    f.position.set(W2(u.x),tileTop(u.x,u.y),D2(u.y)); f.rotation.y=0;
    beep(520,.05,'sine',.02); refresh(); done&&done(); });
}
function attackAnim(atk,def){
  const f=figures.get(atk.id); if(!f)return;
  const home=f.position.clone();
  const dir=new THREE.Vector3(W2(def.x)-home.x,0,D2(def.y)-home.z).normalize();
  const wp=f.userData.weapon;
  tween(420,k=>{ const lunge=Math.sin(k*Math.PI)*.38;
      f.position.copy(home).addScaledVector(dir,lunge);
      f.position.y=home.y+Math.sin(k*Math.PI)*.22;
      if(wp)wp.rotation.z=-.35-Math.sin(k*Math.PI)*1.9; },
    ()=>{ f.position.copy(home); if(wp)wp.rotation.z=-.35; });
  const col=new THREE.Color(atk.aura==='#000000'?'#dc2626':atk.aura);
  setTimeout(()=>burst(new THREE.Vector3(W2(def.x),tileTop(def.x,def.y)+.85,D2(def.y)),col,46,3),170);
}
function showEvents(events,attacker){
  for(const e of events){
    if(e.kind==='rage'){ banner('🔥 LORD VEX RAGES!'); beep(98,.6,'sawtooth',.09); shake=14;
      burst(new THREE.Vector3(W2(e.unit.x),tileTop(e.unit.x,e.unit.y)+1.05,D2(e.unit.y)),0xff2222,80,3.8); continue; }
    if(e.kind==='awaken'){ banner('✨ GRIMOIRE AWAKENING!'); beep(1046,.5,'triangle',.09);
      burst(new THREE.Vector3(W2(e.unit.x),tileTop(e.unit.x,e.unit.y)+1.05,D2(e.unit.y)),0xfacc15,80,3.4);
      floater(e.unit,'AWAKENED!','#facc15'); continue; }
    if(e.kind==='ko'){ banner('💥 '+e.unit.name+' KO!'); beep(90,.35,'sawtooth',.08);
      const f=figures.get(e.unit.id);
      burst(new THREE.Vector3(W2(e.unit.x),tileTop(e.unit.x,e.unit.y)+.8,D2(e.unit.y)),0xfde047,70,3.6);
      if(f){ f.userData.animating=true;
        tween(650,k=>{ f.rotation.y=k*9; f.scale.setScalar(figScale(e.unit)*(1-k*.85));
          f.position.y=tileTop(e.unit.x,e.unit.y)+Math.sin(k*Math.PI)*.8; },
          ()=>{ f.visible=false; f.userData.animating=false; f.rotation.y=0;
            f.scale.setScalar(figScale(e.unit)); }); }
    } else {
      floater(e.unit,(e.kind==='heal'?'+':'-')+e.amount,e.kind==='heal'?'#4ade80':'#fde047');
      if(e.kind==='heal') burst(new THREE.Vector3(W2(e.unit.x),tileTop(e.unit.x,e.unit.y)+.9,D2(e.unit.y)),0x4ade80,34,1.8);
      if(e.kind!=='heal'){ shake=10; beep(e.kind==='counter'?220:160,.16,'square',.07); }
      else beep(880,.2,'sine',.06);
    }
  }
  const firstHit=events.find(e=>['hit','heal','counter'].includes(e.kind));
  if(attacker&&firstHit) attackAnim(attacker,firstHit.unit);
  syncUnits();
}
function afterAction(){
  refresh();
  if(g.over){ setTimeout(showEnd,750); return; }
  if(g.units.filter(u=>u.alive&&u.side==='player').every(u=>u.acted)) setTimeout(enemyPhase,500);
}
function showEnd(){
  const win=g.over==='win', last=g.mapIndex>=MAPS.length-1;
  $('end-title').innerHTML=win?(last?'🏆 CHAMPION!':'🎉 VICTORY!'):'💀 DEFEAT';
  $('end-title').style.color=win?'#fde047':'#fb7185';
  $('end-text').innerHTML=win
    ? (last?`LORD VEX is defeated and the realm is safe!<br>Campaign complete in ${g.turn} turns. The Magic Knights rule the realm! ⭐👑`
           :`${g.map.name} cleared in ${g.turn} turns!<br>Survivors: ${g.units.filter(u=>u.alive&&u.side==='player').map(u=>u.name+' '+u.hp+'HP').join(' · ')}`)
    :'The dark mages win this field... regroup and try again, Commander!';
  $('btn-next').textContent=win?(last?'↻ PLAY AGAIN':'▶ NEXT MAP'):'↻ RETRY MAP';
  $('ov-end').classList.remove('hidden'); beep(win?784:140,.5,'triangle',.08); if(win)setTimeout(()=>beep(1046,.5,'triangle',.08),180);
  if(win) for(let i=0;i<5;i++) setTimeout(()=>burst(new THREE.Vector3((Math.random()-.5)*7,3.4,(Math.random()-.5)*5),
    [0xfacc15,0x38bdf8,0xfb7185,0x4ade80,0xa855f7][i],60,3.2),i*220);
}
function clickTile(x,y){
  if(busy||g.phase!=='player'||g.over)return;
  cursor={x,y}; const occ=unitAt(g,x,y);
  if(sel&&occ&&targetsFrom(g,sel).includes(occ)){
    const atk=sel, ev=applyAttack(g,sel,occ); showEvents(ev,atk); sel=null; afterAction(); return; }
  if(occ&&occ===sel&&!sel.moved&&!targetsFrom(g,sel).length){ sel.acted=true; g.log.push(sel.name+' waits.'); sel=null; afterAction(); return; }
  if(occ&&occ.side==='player'&&!occ.acted){ sel=occ; beep(700,.07,'sine',.04); refresh(); return; }
  if(sel&&!sel.moved){
    const tile=moveRange(g,sel).tiles.find(t=>t.x===x&&t.y===y);
    if(tile&&(x!==sel.x||y!==sel.y)){
      const path=pathTo(g,sel,x,y), mover=sel; sel.x=x; sel.y=y; sel.moved=true;
      g.log.push(`${sel.name} moves to ${terrainAt(g,x,y).name}`);
      animatePath(mover,path,()=>{ if(!targetsFrom(g,mover).length){ mover.acted=true; g.log.push(mover.name+' waits.'); if(sel===mover)sel=null; }
        afterAction(); });
      refresh(); return; }
    if(x===sel.x&&y===sel.y){ if(!targetsFrom(g,sel).length){ sel.acted=true; sel=null; afterAction(); } refresh(); return; }
  }
  if(occ){ sel=occ.side==='player'?occ:sel; refresh(); }
  else refreshHighlights();
}
function enemyPhase(){
  if(busy||g.phase!=='player'||g.over)return;
  sel=null; endPlayerPhase(g); banner('🔴 ENEMY PHASE'); beep(196,.3,'sawtooth',.06); refresh();
  const queue=turnOrder(g).filter(u=>u.side==='enemy'&&u.alive); busy=true; refreshHighlights();
  const next=()=>{ const u=queue.shift();
    if(!u||g.over){ busy=false; if(!g.over){ startPlayerPhase(g); banner('🟢 YOUR TURN '+g.turn); beep(659,.2,'triangle',.06);} refresh(); if(g.over)showEnd(); return; }
    if(!u.alive){ next(); return; }
    const before={x:u.x,y:u.y}; const res=enemyAct(g,u);
    const path=res.path&&res.path.length>1?res.path:null;
    const finish=()=>{ showEvents(res.events,u); refresh(); setTimeout(next,380); };
    if(path){ const fx=u.x,fy=u.y; u.x=before.x; u.y=before.y;
      const f=figures.get(u.id); if(f)f.position.set(W2(before.x),tileTop(before.x,before.y),D2(before.y));
      busy=false;
      animatePath(u,path,()=>{ u.x=fx; u.y=fy; busy=true; finish(); }); }
    else finish();
  };
  setTimeout(next,500);
}

// ---------- input: raycast click vs orbit drag ----------
const ray=new THREE.Raycaster(), ptr=new THREE.Vector2();
function pickTile(e){
  const r=cv.getBoundingClientRect();
  ptr.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);
  ray.setFromCamera(ptr,camera);
  const hits=ray.intersectObjects([...tileMeshes,...unitGroup.children],true);
  let tileHit=null, unitHit=null;
  for(const h of hits){ if(h.object.isSprite)continue; let o=h.object;
    while(o){ if(o.userData&&o.userData.unit){ if(!unitHit)unitHit={x:o.userData.unit.x,y:o.userData.unit.y}; break; }
      if(o.userData&&o.userData.x!==undefined){ if(!tileHit)tileHit={x:o.userData.x,y:o.userData.y}; break; }
      o=o.parent; }
    if(tileHit&&unitHit)break; }
  // UX: with a unit selected, an actionable tile wins over a friendly figure occluding it
  if(sel&&tileHit&&g.phase==='player'){
    const occ=unitAt(g,tileHit.x,tileHit.y);
    if(moveRange(g,sel).tiles.some(t=>t.x===tileHit.x&&t.y===tileHit.y)||
       (occ&&targetsFrom(g,sel).includes(occ))) return tileHit;
  }
  return unitHit||tileHit;
}
let drag=null, hoverTile=null, endArmed=false;
cv.addEventListener('pointerdown',e=>{ drag={x:e.clientX,y:e.clientY,moved:false}; });
cv.addEventListener('pointermove',e=>{
  if(drag){ const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if(Math.abs(dx)+Math.abs(dy)>7) drag.moved=true;
    if(drag.moved){ camAz=Math.max(-.85,Math.min(.85,camAz-dx*.005));
      camEl=Math.max(.6,Math.min(1.3,camEl+dy*.004)); drag.x=e.clientX; drag.y=e.clientY; }
    return; }
  const t=pickTile(e);
  if(t&&(t.x!==cursor.x||t.y!==cursor.y)){ cursor=t; refreshHighlights(); }
  hoverTile=t; updateTooltip(e,t);
});
cv.addEventListener('pointerleave',()=>{ hoverTile=null; $('tooltip').style.display='none'; });
function updateTooltip(e,t){
  const tip=$('tooltip');
  if(!t||!sel||busy||g.phase!=='player'){ tip.style.display='none'; return; }
  const occ=unitAt(g,t.x,t.y);
  if(!occ||!targetsFrom(g,sel).includes(occ)){ tip.style.display='none'; return; }
  if(sel.healer){ tip.innerHTML=`<span class="heal">✚ Heal ${occ.name} +${Math.min(12,occ.maxHp-occ.hp)} HP</span>`; }
  else { const dmg=damage(g,sel,occ), kill=dmg>=occ.hp;
    const counter=(!kill&&!occ.healer&&dist2(occ,sel)>=occ.range[0]&&dist2(occ,sel)<=occ.range[1])
      ? Math.max(1,Math.floor(damage(g,occ,sel)/2)) : 0;
    tip.innerHTML=`⚔ ${sel.skill}: <b>${dmg}</b> dmg → ${occ.name} ${occ.hp}→${Math.max(0,occ.hp-dmg)} HP`+
      (kill?' <span class="kill">💥 KO!</span>':counter?` <span class="counter">↩ counter -${counter}</span>`:' <span class="heal">no counter</span>'); }
  tip.style.display='block'; tip.style.left=(e.clientX+16)+'px'; tip.style.top=(e.clientY+14)+'px';
}
const dist2=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
cv.addEventListener('pointerup',e=>{ const wasDrag=drag&&drag.moved; drag=null; $('tooltip').style.display='none';
  if(wasDrag)return; const t=pickTile(e); if(t)clickTile(t.x,t.y); });
cv.addEventListener('wheel',e=>{ e.preventDefault();
  camDist=Math.max(11.5,Math.min(24,camDist+e.deltaY*.02)); },{passive:false});
document.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft')cursor.x=Math.max(0,cursor.x-1);
  else if(e.key==='ArrowRight')cursor.x=Math.min(W-1,cursor.x+1);
  else if(e.key==='ArrowUp')cursor.y=Math.max(0,cursor.y-1);
  else if(e.key==='ArrowDown')cursor.y=Math.min(H-1,cursor.y+1);
  else if(e.key==='Enter'||e.key===' ')clickTile(cursor.x,cursor.y);
  else if(e.key==='e'||e.key==='E')requestEndTurn();
  else if(e.key==='Escape'){ sel=null; refresh(); }
  else if(e.key==='Tab'){ const ready=g.units.filter(u=>u.alive&&u.side==='player'&&!u.acted);
    if(ready.length){ const i=ready.indexOf(sel); const nxt=ready[(i+1)%ready.length];
      sel=nxt; cursor={x:nxt.x,y:nxt.y}; beep(700,.07,'sine',.04); refresh(); } }
  else if(['1','2','3','4'].includes(e.key)){ const u=g.units.filter(u=>u.side==='player')[+e.key-1];
    if(u&&u.alive&&!u.acted){ sel=u; cursor={x:u.x,y:u.y}; beep(700,.07,'sine',.04); refresh(); } }
  else return; e.preventDefault(); refreshHighlights();
});
function requestEndTurn(){
  if(busy||g.phase!=='player'||g.over)return;
  const idle=g.units.filter(u=>u.alive&&u.side==='player'&&!u.acted);
  if(idle.length&&!endArmed){ endArmed=true; beep(330,.18,'square',.06);
    $('btn-end').textContent=`⚠ ${idle.length} unit${idle.length>1?'s':''} idle — click again to end`;
    setTimeout(()=>{ endArmed=false; refresh(); },2600); return; }
  endArmed=false; enemyPhase();
}
$('btn-end').onclick=requestEndTurn;
$('btn-sound').onclick=()=>{ beep(600,.06,'sine',.04); sound=!sound; $('btn-sound').textContent=sound?'🔊 Sound on':'🔇 Sound off'; };
$('btn-help').onclick=()=>{ beep(600,.06,'sine',.04); $('ov-title').classList.remove('hidden'); };
$('btn-start').onclick=()=>{ $('ov-title').classList.add('hidden'); beep(784,.2,'triangle',.07);
  introStart=performance.now(); sel=g.units.find(u=>u.type==='aria'); cursor={x:sel.x,y:sel.y}; banner('⚔ BATTLE START!'); refresh(); };
$('btn-next').onclick=()=>{ const win=g.over==='win';
  const idx=win?(g.mapIndex+1)%MAPS.length:g.mapIndex;
  g=newGame(idx); buildBoard(); buildUnits();
  sel=g.units.find(u=>u.type==='aria'); cursor={x:sel.x,y:sel.y}; introStart=performance.now();
  $('ov-end').classList.add('hidden'); banner('⚔ '+g.map.name.split('·')[1].trim().toUpperCase()+'!'); refresh(); };

// ---------- render loop ----------
const clock=new THREE.Clock(); let frameNo=0;
function loop(){
  requestAnimationFrame(loop);
  const t=performance.now(), dt=Math.min(clock.getDelta(),.05);
  introT=Math.min(1,(performance.now()-introStart)/2400);
  const now=t;
  for(const tw of [...tweens]){ const k=Math.min(1,(now-tw.t0)/tw.dur); tw.fn(k);
    if(k>=1){ tweens.splice(tweens.indexOf(tw),1); tw.done&&tw.done(); } }
  for(const u of g.units){ const f=figures.get(u.id); if(!f||!f.visible)continue;
    if(!f.userData.animating) f.position.y=tileTop(u.x,u.y)+(u.acted&&u.side==='player'?0:Math.abs(Math.sin(t/330+u.id*2.1))*.07);
    const grim=f.userData.grimoire;
    grim.position.y=1.0+Math.sin(t/260+u.id*1.7)*.08; grim.rotation.y=.35+Math.sin(t/520+u.id)*.3;
    const ring=f.userData.ring, pulse=1+Math.sin(t/240+u.id)*.1; ring.scale.set(pulse,pulse,1);
    if(sel===u) glowLight.position.set(f.position.x,2.2,f.position.z);
  }
  for(const s of shrineStars){ s.rotation.y+=dt*1.6; s.position.y+=Math.sin(t/300+s.position.x)*.0016; }
  waterMats.forEach((m,i)=>{ m.emissiveIntensity=.7+Math.sin(t/280+i*1.8)*.3; });
  pulseMats.forEach((m,i)=>{ m.opacity=(m.color.getHex()===0xfacc15?.85:.72)+Math.sin(t/170+i)*.08; });
  if(hlGroup.userData.cursor) hlGroup.userData.cursor.position.y=
    tileTop(cursor.x,cursor.y)+.28+Math.sin(t/220)*.07;
  hlGroup.children.forEach(o=>{ if(o.userData.targetRing){ const p=1+Math.sin(t/150)*.12; o.scale.set(p,p,1); } });
  rocks.forEach(r=>{ r.position.y+=Math.sin(t/900+r.userData.ph)*.0018; r.rotation.y+=dt*.05; });
  bursts=bursts.filter(b=>{ const k=(now-b.t0)/750;
    if(k>=1){ scene.remove(b.pts); return false; }
    const p=b.pts.geometry.attributes.position;
    for(let i=0;i<b.vel.length;i++){ b.vel[i][1]-=dt*4.5;
      p.setXYZ(i,p.getX(i)+b.vel[i][0]*dt,p.getY(i)+b.vel[i][1]*dt,p.getZ(i)+b.vel[i][2]*dt); }
    p.needsUpdate=true; b.pts.material.opacity=1-k; return true; });
  floaters3d=floaters3d.filter(f=>{ const k=(now-f.t0)/1150;
    if(k>=1){ scene.remove(f.sp); return false; }
    f.sp.position.y+=dt*1.15; f.sp.material.opacity=1-k*k;
    const pop=1+Math.sin(Math.min(1,k*3)*Math.PI)*.45; f.sp.scale.set(1.45*pop,.5*pop,1); return true; });
  for(const tm of tileMeshes){ const base=tm.userData.topY-tm.geometry.parameters.height/2;
    const lift=(hoverTile&&tm.userData.x===hoverTile.x&&tm.userData.y===hoverTile.y)?0.09:0;
    tm.position.y+=(base+lift-tm.position.y)*Math.min(1,dt*14); }
  placeCamera();
  if(busy||tweens.length||introT<1||(frameNo++%20===0)) renderer.shadowMap.needsUpdate=true;
  renderer.render(scene,camera);
}
buildBoard(); buildUnits();
sel=g.units.find(u=>u.type==='aria'); refresh(); loop();
window.__game={get g(){return g},get sel(){return sel},clickTile,enemyPhase,
  start(){ $('btn-start').click(); },
  select(name){ const u=g.units.find(u=>u.name===name&&u.alive); if(u)clickTile(u.x,u.y); return !!u; },
  sync(){ buildBoard(); buildUnits(); refresh(); },
  project(x,y){ const v=new THREE.Vector3(W2(x),tileTop(x,y)+.06,D2(y)).project(camera);
    const r=cv.getBoundingClientRect();
    return {x:r.left+(v.x*.5+.5)*r.width, y:r.top+(-v.y*.5+.5)*r.height}; },
  state(){ return {phase:g.phase,turn:g.turn,over:g.over,map:g.mapIndex,
    players:g.units.filter(u=>u.alive&&u.side==='player').length,
    enemies:g.units.filter(u=>u.alive&&u.side==='enemy').length,
    sel:sel?sel.name:null,busy, log:g.log.slice(-3)}; }};
