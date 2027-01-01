'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../src/core.js')();
const {createRoom,roomRequest}=require('../src/rooms.cjs');
const team=Array.from({length:5},(_,i)=>({id:i+1,name:'P'+(i+1),color:i}));
const winter=Date.UTC(2026,11,31,16),cutoff=Date.UTC(2027,0,10,21);
function game(n=2,d=1){
  const g=core.start(team.slice(0,n),()=>.36,{mayhem:true,d},winter);
  for(const m of g.enemies)Object.assign(m,{x:30,z:8,rest:500});
  if(g.zasvet)Object.assign(g.zasvet,{x:30,z:-16});
  const [p,q]=g.players;
  Object.assign(p,{x:0,z:15,pitch:0,yaw:0});
  if(q)Object.assign(q,{x:0,z:11,pitch:0,yaw:Math.PI});
  return g;
}
function advance(g,n){
  for(let i=0;i<n&&!g.end;i++)core.step(g,.05);
}
const act=(g,key,aim)=>core.act(g,g.players[0],key,aim);
const series=(g,n)=>{for(let i=0;i<n;i++){act(g,'fire');if(i<n-1)advance(g,3);}};

test('combat is opt-in and one-off, no legacy state or inputs before, outside or without the event',()=>{
  for(const [now,mayhem] of [[winter,undefined],[winter,1],[winter,false],[core.winterStart-1,true],[cutoff,true]]){
    const g=core.start(team,()=>.36,{mayhem},now);
    assert(!g.mayhem&&!g.crates&&!g.bombs);
    for(const key of ['gun','fire','burst','reload','cease'])act(g,key);
    assert(!g.players[0].gun&&g.players[0].health===undefined);
    assert.equal(g.seq,0);
    Object.assign(g.enemies[0],{x:g.players[0].x,z:g.players[0].z});
    advance(g,1);assert.equal(g.players[0].hp,'down');
  }
  for(const now of [core.winterStart,Date.UTC(2027,0,1,21),cutoff-1])
    assert(core.start(team,()=>.36,{mayhem:true},now).mayhem);
});

test('fire follows aim, respects depth, height, cadence, walls, shut doors, glass and lockers',()=>{
  const g=game(),[p,q]=g.players,m=g.enemies[0];
  Object.assign(m,{x:0,z:8});
  act(g,'fire',[0,0]);act(g,'fire');
  assert.equal(q.health,86);assert.equal(m.health,150);
  assert.equal(p.ammo,29);assert(m.noise);
  for(const aim of [[.62,0],[0,1.02],[0,-1.1]]){advance(g,3);act(g,'fire',aim);}
  assert.equal(q.health,86);assert.equal(m.health,150);
  q.hidden=1;advance(g,3);act(g,'fire',[0,0]);assert.equal(m.health,125);
  q.hidden=-1;
  for(const [x,z,z2] of [[4,7,5],[-13.5,8,12],[-30,-17,-19]]){
    Object.assign(p,{x,z});Object.assign(q,{x,z:z2});
    advance(g,3);act(g,'fire',[z2<z?0:Math.PI,0]);
    assert.equal(q.health,86);
  }
  p.hidden=0;advance(g,4);
  const old=p.ammo;act(g,'fire');assert.equal(p.ammo,old);
});

test('automatic fire expires without refresh, ceases on release, reloads from reserve, item selection holsters',()=>{
  const g=game(1),[p]=g.players;
  act(g,'burst');advance(g,14);assert.equal(p.ammo,26);
  advance(g,10);assert.equal(p.ammo,26);
  act(g,'burst');act(g,'cease');advance(g,10);assert.equal(p.ammo,25);
  act(g,'reload');act(g,'fire');advance(g,10);assert.equal(p.ammo,25);
  advance(g,22);assert.equal(p.ammo,30);assert.equal(p.spare,10);
  p.ammo=0;act(g,'reload');advance(g,33);assert.deepEqual([p.ammo,p.spare],[10,0]);
  p.inventory=[{kind:'guard'}];act(g,'slot3');assert(!p.gun);assert.equal(p.equipped,'guard');
  act(g,'fire');assert.equal(p.ammo,10);act(g,'gun');assert(p.gun);assert.equal(p.equipped,null);
  act(g,'gun');assert(!p.gun);act(g,'gun');p.ammo=0;
  act(g,'fire');assert.equal(g.events.at(-1).type,'dry');assert.equal(p.ammo,0);
});

test('ammo boxes are accessible, shared, limited, replenished and do not crowd out mission items',()=>{
  const g=game(),[p,q]=g.players;
  assert.equal(g.crates.length,24);
  for(const [site,point] of core.combat.sites.entries()){
    g.crates=[{site,ready:0}];assert(!core.overlap(point,.4));
    let found=false;
    for(let i=0;i<16&&!found;i++){
      const yaw=i*Math.PI/8;
      Object.assign(p,{x:point.x+Math.sin(yaw)*1.3,z:point.z+Math.cos(yaw)*1.3,yaw,pitch:-.72});
      found=!core.overlap(p,.32)&&core.prompt(g,p)?.kind==='ammo';
    }
    assert(found,'site '+site);
  }
  Object.assign(q,{x:p.x,z:p.z,pitch:p.pitch,yaw:p.yaw});
  act(g,'use');core.act(g,q,'use');
  assert.equal(p.spare,45);assert.equal(q.spare,15);
  assert.equal(p.inventory.length,0);assert.equal(g.crates[0].ready,35);
  g.elapsed=35;q.spare=83;core.act(g,q,'use');assert.equal(q.spare,90);
});

test('friendly fire, assistance and regeneration keep the original life states',()=>{
  const g=game(),[p,q]=g.players;
  series(g,8);assert.equal(q.hp,'down');assert.equal(q.health,0);
  assert(q.bleed>0&&!g.end);
  p.z=12;act(g,'use');assert.equal(q.hp,'up');assert.equal(q.health,60);
  advance(g,4);act(g,'fire');assert.equal(q.health,60);
  advance(g,140);assert(q.health>60);
  advance(g,175);assert.equal(q.health,100);
});

test('Ravil melee costs HP, bullets defeat him, then he returns away from players without changing indices',()=>{
  const g=game(1),p=g.players[0],m=g.enemies[0];
  Object.assign(m,{x:0,z:14.5,rest:0});advance(g,1);
  assert.equal(p.health,65);assert.equal(p.hp,'up');
  Object.assign(m,{z:10,rest:60});series(g,6);
  assert.equal(m.health,0);assert.equal(p.frags,1);
  assert.equal(m.respawnAt,g.elapsed+10);
  const copy=JSON.parse(JSON.stringify(g));
  advance(copy,195);assert.equal(copy.enemies[0].state,'gone');
  advance(copy,6);
  const back=copy.enemies[0];assert.equal(copy.enemies.length,2);
  assert.equal(back.health,175);assert(!back.respawnAt);assert(!core.overlap(back,.3));
  assert(core.dist(p,back)>12);assert.equal(back.state,'patrol');
});

test('Zasvet can be defeated while holding a player, returns clean and a thrown player takes HP damage',()=>{
  const g=game(2,2),[p,q]=g.players,z=g.zasvet;
  Object.assign(z,{x:0,z:9,phase:'hold',target:q.id,health:25});
  q.captive='hold';
  act(g,'fire');assert(!q.captive&&q.safe>0);assert.equal(z.respawnAt,12);
  assert.equal(p.saves,1);assert.equal(z.phase,'gone');
  advance(g,241);assert.equal(z.health,200);assert.equal(z.phase,'patrol');
  q.captive='thrown';q.flight={x:q.x,z:q.z,to:{x:0,z:11},at:0,duration:.4};
  advance(g,1);assert.equal(q.health,55);assert(q.stunUntil>g.elapsed&&!q.captive);
});

test('grenades lock a visible position, provide time to escape, damage by distance and respect closed cover',()=>{
  const g=game(3),[p,q,r]=g.players,m=g.enemies[0];
  Object.assign(p,{x:4,z:7});Object.assign(q,{x:4,z:5});Object.assign(r,{x:4,z:8});
  g.elapsed=5;Object.assign(m,{state:'chase',rest:0,target:q.id,x:10,z:8});
  core.combat.step(g);assert.equal(g.bombs.length,0);
  m.target=p.id;core.combat.step(g);
  assert.equal(g.bombs.length,1);const b=g.bombs[0];assert.equal(b.until,7.5);assert.equal(b.x,4);
  m.rest=200;r.x=10;advance(g,47);
  assert.equal(p.health,100);assert(!g.events.some(e=>['toss','beep','boom'].includes(e.type)));
  advance(g,4);
  assert.equal(g.bombs.length,0);assert.equal(p.health,35);assert.equal(q.health,100);assert.equal(r.health,100);
  assert(g.events.some(e=>e.type==='boom'));
  const hard=game(1,2),z=hard.zasvet;
  hard.elapsed=5;
  Object.assign(z,{phase:'ceiling',ceiling:1,x:0,z:9,target:1});
  core.combat.step(hard);assert.equal(hard.bombs.length,1);assert.equal(hard.bombs[0].y,2.48);
  hard.players[0].z=9;assert.equal(hard.bombs[0].z,15);
  hard.elapsed+=2.6;core.combat.step(hard);assert.equal(hard.players[0].health,100);
});

test('host opts in, guests re-ready, duplicate inputs cannot deal damage twice, end of holiday removes combat from deltas',()=>{
  const room=createRoom(),secrets=[],net={};
  const source=fs.readFileSync(require.resolve('../src/transport.js'),'utf8');
  const decode=Function(source+'\nreturn decodeFrame;')();
  let time=cutoff-2000;
  function send(i,kind,fields={}){
    const res=roomRequest(room,{kind,secret:secrets[i],round:1,...fields},time);
    if(res.secret)secrets[i]=res.secret;
    return JSON.parse(JSON.stringify(res));
  }
  send(0,'create');send(1,'join');send(1,'ready',{ready:true});
  const settings={d:2,mayhem:true,locks:true};
  send(1,'sync',{settings});assert.deepEqual(room.settings,{d:1});
  send(0,'sync',{settings:{d:1,mayhem:1}});assert(!room.settings.mayhem);
  send(0,'sync',{settings});assert.equal(room.version,1);assert(!room.members[1].ready);
  send(1,'ready',{ready:true,version:0});send(0,'start');assert(!room.game);
  send(1,'ready',{ready:true,version:1});send(0,'start');
  send(1,'sync',{inputs:[[1,'skip']]});send(0,'sync',{inputs:[[1,'skip']]});
  const sync=inputs=>{
    const packet=send(0,'sync',{base:net.snapshot?.frame||'',compact:true,inputs});
    decode(net,packet);return packet.game;
  };
  const full=sync([]);
  assert(full.mayhem&&full.locks);assert.equal(full.zasvet.health,200);assert.equal(full.enemies[0].health,150);
  const hit=[[2,'fire',-Math.PI/2,0]];
  time+=210;const after=sync(hit);assert.equal(after.players[1].health,86);
  assert.equal(after.players[0].ammo,29);time+=250;
  assert.equal(sync(hit).players[1].health,86);
  assert.equal(send(1,'sync').game.players[0].ammo,29);
  room.game.count=2;room.game.enemies[0].respawnAt=90;
  room.game.bombs.push({x:0,z:15,until:20});
  time=cutoff;
  const normal=sync([[3,'fire',-Math.PI/2,0]]);
  assert.equal(normal.count,2);assert.equal(normal.players.length,2);
  assert(!normal.mayhem&&!normal.enemies[0].respawnAt&&!normal.zasvet.health);
  assert(!normal.bombs&&!normal.crates&&!('gun' in normal.players[0])&&!('health' in normal.players[0]));
  assert.deepEqual(room.settings,{d:2,locks:true});
  assert.equal(room.version,2);
  const late=createRoom();
  const host=roomRequest(late,{kind:'create'},time);
  const started=roomRequest(late,{kind:'start',secret:host.secret,settings},time);
  assert(!started.game.mayhem);
});
