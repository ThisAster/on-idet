'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../src/core.js')();
const {createRoom,roomRequest}=require('../src/rooms.cjs');
const winter=Date.UTC(2026,11,31,16);
const members=Array.from({length:5},(_,i)=>({id:i+1,name:'P'+(i+1),color:i}));
function game(n=3,d=1){
  const g=core.start(members.slice(0,n),()=>.36,{mayhem:true,d},winter);
  for(const m of g.enemies)Object.assign(m,{x:30,z:8,rest:500});
  if(g.zasvet)Object.assign(g.zasvet,{x:30,z:-16});
  g.oddAt=500;g.lightsAt=500;g.flickerAt=500;g.elapsed=7;
  g.players.forEach((p,i)=>Object.assign(p,{x:0,z:15-i*1.1,pitch:0,yaw:0}));
  return g;
}
function advance(g,n){
  for(let i=0;i<n&&!g.end;i++)core.step(g,.05);
}
function toy(p){
  p.inventory=[{kind:'pig'}];p.pig={at:0,press:-1,count:0,out:true};
  p.equipped='pig';p.gun=false;
}
function press(g,p,n){
  for(let i=0;i<n;i++){core.act(g,p,'squeeze');advance(g,9);}
}
function roll(value,fn){
  const original=Math.random;
  try{Math.random=()=>value;fn();}finally{Math.random=original;}
}
test('10 consecutive real squeaks transform the player, 11th makes every living enemy dance only once per team',()=>{
  const g=game(3,3),[p,q]=g.players;
  toy(p);toy(q);
  press(g,p,4);advance(g,45);
  press(g,p,5);core.act(g,p,'pocket');core.act(g,p,'pocket');press(g,p,9);
  core.act(g,p,'squeeze');core.act(g,p,'squeeze');
  assert.equal(g.hunt.charts[p.id].pig,19);assert(p.pigForm);assert.equal(g.danceAt,undefined);
  advance(g,10);
  const z=g.zasvet;Object.assign(z,{phase:'hold',target:q.id});q.captive='hold';
  Object.assign(g.enemies[0],{x:.1,z:14.81,rest:0,state:'chase',target:p.id});
  core.act(g,p,'squeeze');
  const at=g.danceAt;assert.equal(at,g.elapsed);assert(!q.captive);
  const enemies=[...g.enemies,z].map(m=>[m.x,m.z]);
  press(g,q,11);advance(g,27);
  assert.deepEqual([...g.enemies,z].map(m=>[m.x,m.z]),enemies);
  assert(!q.pigForm&&p.pigForm);assert.equal(g.bombs.length,0);
  advance(g,19);assert(!p.pigForm&&!core.combat.dancing(g));
  assert.equal(g.danceAt,at);assert.equal(g.events.filter(e=>e.type==='dance').length,1);
});
test('single saddle, free aim, mounted fire, movement authority, release by either player and automatic safe landing',()=>{
  const g=game(),[q,p,r]=g.players;toy(p);press(g,p,10);
  assert.equal(core.prompt(g,q)?.kind,'mount');core.act(g,q,'use');
  assert.equal(q.riding,p.id);assert.notEqual(core.prompt(g,r)?.kind,'mount');
  const z=p.z;
  core.walk(g,q,[1,0,Math.PI,-.07,1,0],.17);
  assert.equal(q.z,z);assert.equal(q.yaw,Math.PI);
  core.walk(g,p,[1,0,0,0,1,0],.1);
  assert(p.z<z);assert.equal(p.z,q.z);
  Object.assign(r,{x:p.x,z:10});core.act(g,q,'fire',[0,-.13]);
  assert.equal(r.health,86);assert.equal(p.health,100);
  const nearby=()=>{
    assert.equal(q.riding,undefined);assert(core.dist(q,p)>.39&&!core.overlap(q,.3));
    q.yaw=Math.atan2(q.x-p.x,q.z-p.z);core.act(g,q,'use');assert.equal(q.riding,p.id);
  };
  core.act(g,q,'jump');nearby();
  core.act(g,p,'dismount');nearby();
  core.act(g,p,'squeeze');advance(g,142);
  assert(!p.pigForm&&!q.riding);assert(!core.overlap(q,.31)&&core.dist(q,p)>.39);
});
test('cannot mount through closed doors, from a locker or after death, and no dangling seats when someone leaves',()=>{
  const g=game(),[p,q]=g.players;toy(q);q.pigForm=true;
  const d=core.doors[3];g.open[3]=false;
  Object.assign(p,{x:d.x+.69,z:d.z,yaw:Math.PI/2});Object.assign(q,{x:d.x-.69,z:d.z});
  assert.notEqual(core.prompt(g,p)?.kind,'mount');
  Object.assign(p,{x:0,z:15,yaw:0});Object.assign(q,{x:0,z:14,hidden:1});
  assert.notEqual(core.prompt(g,p)?.kind,'mount');
  q.hidden=-1;core.act(g,p,'use');assert.equal(p.riding,q.id);
  core.spill(g,q);assert.equal(p.riding,undefined);
  q.hp='down';assert.notEqual(core.prompt(g,p)?.kind,'mount');
});
test('gift roll boundaries, no preview, separate spawn sites and no repeat opening',()=>{
  for(const [chance,check] of [
    [0,(g,p)=>p.spare===45],[.25,(g,p)=>p.health===75],[.45,(g,p)=>core.amount(p,'cell')===1],
    [.60,(g,p)=>p.safe===10],[.70,(g,p)=>p.infiniteUntil===22],
    [.80,g=>g.events.some(e=>e.type==='cracker')&&g.enemies.some(m=>m.noise)],
    [.90,g=>g.bombs.length===1&&g.bombs[0].until===9.5&&!g.events.length],
    [.95,g=>g.enemies.some(m=>m.bonus==='gift')]
  ]){
    const g=game(),p=g.players[0];p.health=25;
    assert.equal(new Set([...g.crates,...g.weapons,...g.gifts].map(o=>o.site)).size,41);
    assert.deepEqual(Object.keys(g.gifts[0]),['site']);
    g.gifts=[{site:0}];g.crates=[];
    Object.assign(p,{x:-2,z:12.42,yaw:0,pitch:-.57});
    assert.equal(core.prompt(g,p).kind,'gift');
    roll(chance,()=>core.act(g,p,'use'));assert.equal(g.gifts.length,0);
    assert(check(g,p),'gift '+chance);
    core.act(g,p,'use');assert.equal(g.hunt.charts[p.id].gifts,1);
  }
});
test('catching and returning a grenade preserves fuse, damages the enemy, explodes in hands without warning',()=>{
  const g=game(1),[p]=g.players,m=g.enemies[0];
  const b={x:p.x,z:p.z,until:g.elapsed+2.5};g.bombs=[b];
  core.act(g,p,'use');assert.equal(b.carrier,p.id);assert(!p.gun);
  assert.equal(g.events.length,0);assert(!core.prompt(g,p));
  advance(g,19);core.act(g,p,'throw',[0,0]);
  assert.equal(b.until,9.5);assert(!b.carrier&&b.z<p.z-5);
  Object.assign(m,{x:b.x,z:b.z,health:120});
  advance(g,30);assert(!g.events.length);advance(g,2);
  assert(m.respawnAt);assert.equal(p.frags,1);assert.equal(p.health,100);
  g.bombs=[{x:p.x,z:p.z,until:g.elapsed+.18}];
  core.act(g,p,'use');advance(g,4);
  assert.equal(p.health,35);assert(!g.events.some(e=>['toss','beep'].includes(e.type)));
  assert.equal(g.bombs.length,0);
});
test('weapons swap without duplicating ammo, shotgun pushes, heavy is slow, ice ends, orange and gift fly',()=>{
  const g=game(2),[p,q]=g.players;
  g.crates=[];g.gifts=[];g.weapons=[{site:0,kind:'shotgun',ammo:5}];
  Object.assign(p,{x:-2,z:12.4,yaw:0,pitch:-.7,ammo:17});
  core.act(g,p,'use');assert.equal(p.weapon,'shotgun');
  assert.deepEqual(g.weapons[0],{site:0,kind:'ak',ammo:17});
  Object.assign(q,{x:-2,z:11});core.act(g,p,'fire',[0,0]);
  assert(q.shove&&q.health===53);advance(g,18);
  assert(q.z<10);
  Object.assign(p,{x:0,z:15,weapon:'heavy'});core.walk(g,p,[1,0,0,0,0,0],.2);
  assert(15-p.z<.52&&15-p.z>.47);
  for(const kind of ['snow','orange','rocket']){
    const h=game(2),[a,b]=h.players;
    Object.assign(a,{weapon:kind,ammo:0,infiniteUntil:h.elapsed+15});b.z=11.2;
    core.act(h,a,'fire');
    assert.equal(a.ammo,0);
    if(kind==='snow'){
      assert(b.stunUntil>h.elapsed);advance(h,50);assert(!b.stunUntil);
    }else{
      assert.equal(h.projectiles.length,1);assert.equal(b.health,100);advance(h,9);
      assert.equal(h.projectiles.length,0);assert(b.health<100);
      assert.equal(h.hunt.charts[a.id].hits,1);
    }
  }
});
test('Ravil grows on each return with a health and speed cap',()=>{
  const g=game(1),m=g.enemies[0],pace=core.speed(g,true,m);
  for(let i=1;i<=6;i++){
    m.respawnAt=g.elapsed;
    core.combat.step(g);
    const n=Math.min(4,i);
    assert.equal(m.rank,n);assert.equal(m.health,150+25*n);
    assert.equal(core.speed(g,true,m),pace*(1+.05*n));
  }
});
test('all six weather rolls are timed, rain adds pickups, ice lets go near doors, twin despawns',()=>{
  const keys=Object.keys(core.combat.events);
  for(const [i,kind] of keys.entries()){
    const g=game(),[p,q]=g.players,initial=g.enemies.length;
    assert(g.hunt.eventAt>=60&&g.hunt.eventAt<=100);
    g.hunt.eventAt=g.elapsed;
    roll((i+.1)/keys.length,()=>core.combat.step(g));
    assert.equal(g.effect.kind,kind);
    assert(g.hunt.eventAt-g.elapsed>=60&&g.hunt.eventAt-g.elapsed<=100);
    if(kind==='twin'){assert.equal(g.enemies.length,initial+1);assert.equal(g.effect.until-g.elapsed,30);}
    if(kind==='rain')assert(g.gifts.length>12&&g.gifts.at(-1).lands>g.elapsed);
    if(kind==='blackout'){core.act(g,p,'flash');assert(!p.torch&&!q.torch&&core.isDark(g));}
    if(kind==='ice'){
      Object.assign(p,{x:2,z:8});Object.assign(q,{x:3,z:8});
      core.walk(g,p,[1,0,-Math.PI/2,0,1,0],.18);
      assert(q.shove);assert(p.glide);
      const old=p.x;core.walk(g,p,[0,0,0,0,0,0],.07);assert.notEqual(p.x,old);
      p.x=10;core.walk(g,p,[0,0,0,0,0,0],.07);assert.equal(p.x,10);assert(!p.glide);
    }
    g.elapsed=g.effect.until;core.combat.step(g);assert(!g.effect);
    assert.equal(g.enemies.length,initial);
  }
});
test('ghost may fly, scare, close a door, knock props, switch light, possess a shared snowman and return to spectating',()=>{
  const g=game(),[p,q]=g.players;
  core.act(g,p,'spirit');assert(!p.spirit);
  p.hp='down';core.act(g,p,'spirit');assert(!p.spirit);
  p.bleed=.01;advance(g,1);core.act(g,p,'spirit');assert(p.spirit);
  core.walk(g,p,[1,0,0,0,1,0],.2);assert(p.altitude>1.6&&p.z<15);
  core.act(g,p,'squeeze');core.act(g,p,'squeeze');assert.equal(g.events.filter(e=>e.type==='boo').length,1);
  core.act(g,p,'flash');assert(core.isDark(g));const until=g.switchUntil;
  core.act(g,p,'flash');assert.equal(g.switchUntil,until);
  p.x=core.finds[0].x;p.z=core.finds[0].z;
  core.act(g,p,'throw');assert(g.picked[0]&&g.drops.some(d=>d.item.kind==='prop'));
  const d=core.doors[3];g.open[3]=true;p.x=d.x;p.z=d.z;
  core.act(g,p,'use');assert(!g.open[3]);
  core.act(g,p,'ball');assert(p.snow!=null);q.hp='dead';
  core.act(g,q,'spirit');core.act(g,q,'ball');assert.notEqual(p.snow,q.snow);
  const old=p.snow;core.walk(g,p,[1,0,0,0,0,0],.05);
  core.act(g,p,'spirit');assert(!p.spirit&&p.snow==null);assert.equal(g.snowmen[old].z,p.z);
  assert(!core.prompt(g,p));assert.equal(p.hp,'dead');
});
test('lever calls one Santa, manual exit is preserved, report includes eight nominations',()=>{
  const g=game(),[p,q,r]=g.players;
  g.power=true;advance(g,2);
  assert.equal(g.enemies.filter(m=>m.bonus==='santa').length,1);
  assert.equal(g.events.filter(e=>e.type==='midnight').length,1);
  Object.assign(p,{z:16.68,yaw:Math.PI});
  Object.assign(g.hunt.charts[p.id],{shots:10,hits:3,ff:103,kills:2,gifts:3,hidden:45});
  Object.assign(g.hunt.charts[q.id],{survived:8,grenade:1,pig:11});
  q.hp=r.hp='dead';advance(g,1);assert.equal(p.hp,'up');
  core.act(g,p,'use');advance(g,1);
  assert.equal(g.end,'won');assert(!g.hunt);assert.equal(new Set(g.awards.map(a=>a.name)).size,8);
});
test('multiplayer deduplicates pig input and synchronizes riding, changes roster and removes seasonal state on the same connection',()=>{
  const room=createRoom(),secrets=[],net={};
  const source=fs.readFileSync(require.resolve('../src/transport.js'),'utf8');
  const decode=Function(source+'\nreturn decodeFrame;')();
  let time=winter;
  function send(i,kind,fields={}){
    const res=roomRequest(room,{kind,secret:secrets[i],round:1,...fields},time);
    if(res.secret)secrets[i]=res.secret;
    return JSON.parse(JSON.stringify(res));
  }
  send(0,'create');send(1,'join');send(0,'sync',{settings:{d:1,mayhem:true}});
  send(1,'ready',{ready:true,version:room.version});send(0,'start');
  for(const i of [0,1])send(i,'sync',{inputs:[[1,'skip']]});
  const g=room.game,[p,q]=g.players;
  g.elapsed=7;toy(p);Object.assign(p,{x:0,z:13,yaw:Math.PI});
  Object.assign(q,{x:0,z:14.2,yaw:0});
  for(let n=2;n<12;n++){
    time+=460;send(0,'sync',{inputs:[[n,'squeeze'],[n,'squeeze']]});
  }
  const sync=inputs=>{
    const packet=send(1,'sync',{base:net.snapshot?.frame||'',compact:true,inputs});
    decode(net,packet);return packet.game;
  };
  const full=sync([]);
  assert(full.players[0].pigForm&&!full.hunt);
  assert.equal(sync([[2,'use']]).players[1].riding,p.id);
  time+=120;send(0,'sync',{inputs:[[12,.1,1,0,0,0,1,0]]});
  const moved=sync([]);assert.equal(moved.players[0].z,moved.players[1].z);
  assert(moved.players[1].z<13);
  g.hunt.eventAt=0;roll(.71,()=>core.combat.step(g));
  assert.equal(sync([]).enemies.length,full.enemies.length+1);
  time+=440;send(0,'sync',{inputs:[[13,'squeeze']]});
  assert(sync([]).danceAt);
  p.inventory.push({kind:'guard'});g.count=3;
  time=core.winterEnd;room.members.forEach(m=>m.ping=time);
  const normal=sync([]);
  assert.equal(normal.enemies.length,full.enemies.length);
  assert.equal(normal.count,3);assert.equal(core.amount(normal.players[0],'guard'),1);
  assert(!normal.mayhem&&!normal.gifts&&!normal.weapons&&!normal.effect);
  assert(!normal.players[0].pigForm&&!normal.players[1].riding);
});
test('a disconnect never strands a passenger on an absent pig or an occupied snowman',()=>{
  const room=createRoom(),time=winter;
  const host=roomRequest(room,{kind:'create'},time);
  const guest=roomRequest(room,{kind:'join'},time);
  const join=roomRequest(room,{kind:'join'},time);
  const send=(user,kind,fields={})=>roomRequest(room,{secret:user.secret,round:1,kind,...fields},time);
  send(host,'sync',{settings:{d:1,mayhem:true}});
  for(const u of [guest,join])send(u,'ready',{ready:true,version:room.version});
  send(host,'start');for(const u of [host,guest,join])send(u,'sync',{inputs:[[1,'skip']]});
  const g=room.game,[p,q,r]=g.players;toy(q);q.pigForm=true;
  Object.assign(p,{x:0,z:15,yaw:0});Object.assign(q,{x:0,z:13.9});
  assert.equal(send(host,'sync',{inputs:[[2,'use']]}).game.players[0].riding,q.id);
  r.hp='dead';send(join,'sync',{inputs:[[2,'spirit'],[3,'ball']]});
  const snow=r.snow;assert(snow!=null);r.z+=.05;
  send(join,'leave');send(guest,'leave');
  const solo=send(host,'sync').game;
  assert.equal(solo.players.length,1);assert(!solo.players[0].riding);
  assert(!core.overlap(solo.players[0],.31));assert.equal(solo.snowmen[snow].z,r.z);
});
test('only lethal friendly fire counts for kills and a revived player loses the grenade death nomination',()=>{
  const g=game(),[p,q]=g.players;
  core.combat.hurt(g,q,100,'Граната',p);core.act(g,p,'use');assert.equal(q.hp,'up');
  assert.equal(g.hunt.charts[q.id].grenade,0);assert.equal(g.hunt.charts[p.id].kills,0);
  q.safe=0;core.combat.hurt(g,q,100,'Граната',p);q.bleed=.01;
  advance(g,2);assert.equal(g.hunt.charts[p.id].kills,1);
  p.hp='out';g.players[2].hp='out';core.finish(g);
  assert(g.awards.some(a=>a.name==='Пиротехник'&&a.id===q.id));
  assert(g.awards.some(a=>a.name==='Служу Равилю'&&a.value==='1 своих / 0 монстров'));
});
