'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../src/core.js')();
const {createRoom,roomRequest}=require('../src/rooms.cjs');
const source=fs.readFileSync(__dirname+'/../src/transport.js','utf8');
const decodeFrame=Function(source.slice(0,source.indexOf('async function roomExchange'))+';return decodeFrame;')();
const members=Array.from({length:5},(_,i)=>({id:i+1,name:'P'+(i+1),color:i}));
const advance=(g,n)=>{for(let i=0;i<n&&!g.end;i++)core.step(g,.05)};
function round(d,n=2){
  const g=core.start(members.slice(0,n),()=>.36,{d});
  g.oddAt=g.flickerAt=g.lightsAt=1e6;
  for(const p of g.players)Object.assign(p,{x:0,z:13,yaw:0,torch:false});
  for(const m of g.enemies)m.rest=1e4;
  if(g.zasvet)g.zasvet.rest=1e4;
  return g;
}
function locker(g,p,index=4){
  const b=core.lockers[index];
  Object.assign(p,{x:b.x,z:b.z+1.04,yaw:0,hidden:-1});
  for(const m of g.enemies)Object.assign(m,{x:b.x,z:b.z+3.04});
  assert.equal(core.prompt(g,p)?.kind,'hide');
  core.act(g,p,'use');assert.equal(p.hidden,index);
  advance(g,2);
  core.act(g,p,'use');assert.equal(p.hidden,-1);
}
test('Recognition thresholds, expiry, separate memories and one locker use per visit',()=>{
  for(const d of [0,1,2,3]){
    const g=round(d,3),[p,q]=g.players,h=g.hunt;
    const count=[5,4,3,2][d];
    for(let i=0;i<count;i++){
      assert(!h.stats[1].known);locker(g,p);
    }
    assert.equal(!!h.stats[1].known,d>0);assert(!h.stats[2].known);
    if(!d){assert.deepEqual(h.profiles,{});continue;}
    assert.equal(h.stats[1].locker,4);
    assert.equal(h.casts[1][4].count,count);
    assert.equal(h.profiles['0/1'].cupboard.times.length,count);
    g.elapsed+=181;locker(g,p);
    assert.equal(h.profiles['0/1'].cupboard.times.length,d===3?2:1);
    locker(g,q);assert(!h.stats[2].known);
    for(const player of g.players)player.hp='out';
    core.finish(g);assert(!g.hunt);assert.equal(g.results[1].locker,4);
    const fresh=round(d,3);assert(!fresh.results);assert.deepEqual(fresh.hunt.profiles,{});
  }
});
test('A prediction precedes the choice. Only nightmare can send another Ravil. One route counts once',()=>{
  for(const d of [1,2,3]){
    const g=round(d,3),p=g.players[0],[m,other]=g.enemies;
    delete g.zasvet;
    Object.assign(m,{rest:0,x:-8,z:.5});
    Object.assign(other,{x:-.7,z:.5});
    const count=[0,4,3,2][d];
    for(let i=0;i<=count;i++){
      Object.assign(m,{x:-8,z:.5});Object.assign(p,{x:-6,z:.5});
      advance(g,3);
      if(i<count)assert(!g.hunt.plans[1]);
      else{
        const plan=g.hunt.plans[1];
        assert.equal(plan.topic,'gym');assert.equal(plan.side,1);
        assert.equal(plan.hunter,d===3?'1':'0');
        assert.equal(g.hunt.stats[1].routes,0);
      }
      Object.assign(p,{x:-1.6,z:.5});advance(g,3);
    }
    assert.equal(g.hunt.stats[1].routes,1);
    assert.equal(g.hunt.stats[1].intercepts,d===3?1:0);
    assert(!g.hunt.stats[2].known);assert(!g.hunt.profiles['1/1']);
  }
});
test('Repeated dodges teach the third dive, changing sides defeats the prediction',()=>{
  const g=round(3),p=g.players[0],z=g.zasvet;
  for(let i=0;i<4;i++){
    Object.assign(p,{x:0,z:12,hidden:-1});
    Object.assign(z,{phase:'ceiling',x:0,z:9,ceiling:1,deadline:g.elapsed+6,rest:0,target:p.id});
    advance(g,1);assert.equal(z.phase,'warn');
    assert.equal(z.landing.x,i<2?0:1.35);
    p.x=i===3?-3:3;
    advance(g,23);assert.equal(z.phase,'chase');
    assert(!p.captive);
    assert.equal(g.hunt.stats[1].dodges,i<2?0:1);
  }
  assert(g.hunt.stats[1].glass&&!g.hunt.stats[1].ravil);
  assert(!g.hunt.stats[2].known);
});
test('Private observations never cross the wire. Personal results survive leadership changes, then reset',()=>{
  const room=createRoom();let now=room.tick;
  const send=(secret,kind,extra={})=>JSON.parse(JSON.stringify(roomRequest(room,{secret,kind,...extra},now)));
  const users=members.map((p,i)=>send(null,i?'join':'create',{name:p.name,color:p.color}));
  const [a,b]=users;
  const version=send(a.secret,'sync',{settings:{d:3}}).version;
  for(const u of users.slice(1))send(u.secret,'ready',{ready:true,version});
  const first=send(a.secret,'start',{base:''});
  const game=room.game;
  assert.equal(first.game.enemies.length,3);assert(first.game.zasvet);
  assert(!first.game.hunt&&!first.game.zasvet.route&&!first.game.results);
  game.intro=0;
  Object.assign(game.hunt.stats[1],{known:true,ravil:true,routes:7});
  Object.assign(game.hunt.stats[2],{known:true,glass:true,dodges:4});
  game.enemies[0].witness={topic:'library',until:10};
  const full=send(b.secret,'sync');
  assert(!full.game.hunt&&!full.game.enemies[0].witness&&!full.game.results);
  const client={};decodeFrame(client,first);
  const next=()=>{const v=send(a.secret,'sync',{compact:true,base:client.snapshot.frame});decodeFrame(client,v);return v.game};
  const z=game.zasvet,p=game.players[0];
  Object.assign(z,{x:0,z:11,phase:'chase',state:'chase',deadline:6,target:1});
  Object.assign(p,{x:0,z:12,torch:false});
  for(const q of game.players)q.torch=false;
  now+=55;
  const held=next();assert.equal(held.zasvet.phase,'hold');assert.equal(held.players[0].captive,'hold');
  const second=send(b.secret,'sync');
  assert.equal(second.game.players[0].captive,'hold');
  Object.assign(game.players[1],{x:0,z:14,yaw:0,pitch:-.03,torch:true});
  now+=55;const freed=next();
  assert(!freed.players[0].captive);assert.equal(freed.players[1].saves,1);
  assert.equal(freed.zasvet.phase,'flee');assert(!freed.hunt&&!freed.results);
  for(const q of game.players)q.hp=q===p?'dead':'out';
  now+=100;
  const end=next();assert.equal(end.ending,'left');
  assert.deepEqual(Object.keys(end.results),['1']);assert.equal(end.results[1].routes,7);
  const friend=send(b.secret,'sync').game;
  assert.deepEqual(Object.keys(friend.results),['2']);assert.equal(friend.results[2].dodges,4);
  send(a.secret,'leave');const promoted=send(b.secret,'sync');
  assert.equal(promoted.members[0].id,b.id);assert.equal(promoted.game.results[2].dodges,4);
  const lobby=send(b.secret,'lobby');assert(!lobby.game);assert(!lobby.members.some(m=>m.ready));
  assert.equal(lobby.settings.d,3);assert.equal(lobby.code,first.code);
  send(users[2].secret,'leave');
  for(const u of users.slice(3))send(u.secret,'ready',{ready:true,version});
  const again=send(b.secret,'start').game;assert(again.zasvet);assert.equal(again.enemies.length,2);
  assert(!again.results);assert.deepEqual(room.game.hunt.profiles,{});
});
