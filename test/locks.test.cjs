'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../src/core.js')();
const {createRoom,roomRequest}=require('../src/rooms.cjs');
const team=[{id:1,name:'P1',color:0},{id:2,name:'P2',color:1}];
function solo(seed=1){
  let s=seed*7919;
  return core.start(team.slice(0,1),()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296),{locks:true});
}
const outside=[{x:15.5,z:.5},{x:29.5,z:.5},{x:-26,z:-36.5},{x:-29.15,z:16.5},{x:26,z:16.5}];
const look=(p,q)=>Math.atan2(p.x-q.x,p.z-q.z);
function use(g,p,point,kind){
  p.yaw=look(p,point);
  assert.equal(core.prompt(g,p)?.kind,kind,JSON.stringify([p.x,p.z,point,core.prompt(g,p)]));
  core.act(g,p,'use');
}
test('Both archive doors, infirmary and both stairways block movement and routing before unlocking',()=>{
  const g=solo(),p=g.players[0];
  assert.equal(core.lockGates.length,5);
  for(const target of [{x:23,z:.5},{x:-26,z:-40},{x:0,z:30}]){
    assert.deepEqual(core.path(p,target,g),[]);
    assert(core.path(p,target).length);
  }
  for(const [i,gate] of core.lockGates.entries()){
    Object.assign(p,outside[i]);
    use(g,p,gate,gate.label?'door':'chain');
    assert.equal(g.locks.open[i],false);
    assert.match(g.events.at(-1).value,gate.label?/подходящий ключ/:/болторез/);
    assert.doesNotMatch(g.events.at(-1).value,/102|скамье|спортзал|склад|парте|стене/i);
    core.walk(g,p,[1,0,p.yaw,0,1,0],.46);
    assert(core.dist(p,gate)>.31);
    assert(core.dist(p,outside[i])<1.2);
  }
});
test('Tools remain accessible before unlocking, including the guard key route',()=>{
  const g=solo(4),p=g.players[0];
  for(const q of [...core.lockTools,core.guardKey])assert(core.path(p,q,g).length);
  for(let n=1;n<80;n++){
    const g=solo(n);
    for(const m of g.enemies)assert(!core.lockTools.some(t=>t.room===core.zone(m)));
  }
});
test('Solo run opens the five barriers and escapes with parts from the archive and cellar',()=>{
  const g=solo(19),p=g.players[0];
  // Isolate map reachability from the AI. Walk each route and operate every
  // handle via the real prompt, with the same collision checks as a client.
  for(const e of g.enemies)e.rest=1000;
  function walkTo(point){
    const path=core.path(p,point,g);
    assert(path.length||core.dist(p,point)<1,JSON.stringify([p.x,p.z,point]));
    for(const wp of path){
      for(let i=0;core.dist(p,wp)>.095;i++){
        assert(i<320,JSON.stringify([p.x,p.z,point,wp,core.prompt(g,p)]));
        const door=core.doors.find((d,i)=>!g.open[i]&&!core.lockGates.includes(d)&&core.dist(p,d)<1.64);
        if(door){
          p.yaw=look(p,door);
          if(core.prompt(g,p)?.kind==='door')core.act(g,p,'use');
        }
        const dt=Math.min(.045,core.dist(p,wp)/5.65);
        core.walk(g,p,[1,0,look(p,wp),0,1,0],dt);
        core.step(g,dt);
      }
    }
  }
  const tasks=require('../scripts/mission-check.cjs')(core,g,p,(point,kind,approach)=>{
    walkTo(approach);use(g,p,point,kind);
  });
  tasks.security();
  for(const [i,tool] of core.lockTools.entries()){
    walkTo(tool);use(g,p,tool,'tool');assert(g.locks.tools[i]);
  }
  for(const [i,gate] of core.lockGates.entries()){
    walkTo(outside[i]);
    const kind=core.lockTools[core.gateTool[i]].kind;
    if(p.equipped!==kind)core.act(g,p,'slot'+core.slotFor(kind));
    use(g,p,gate,gate.label?'door':'chain');
    assert(g.locks.open[i]);
  }
  for(const item of g.items.filter(o=>o.kind==='fuse')){
    walkTo(item);
    if(core.sites[item.site].caseType!=='tray')use(g,p,item,'open');
    use(g,p,item,'take');assert(item.taken);
  }
  tasks.clues();tasks.power();
  walkTo({x:0,z:16.68});use(g,p,core.exit,'exit');
  assert.equal(g.end,'won');
});
test('Only host can change locks, ready votes reset, and tools survive collector leaving',()=>{
  const room=createRoom(),time=Date.now();
  const host=roomRequest(room,{kind:'create'},time),guest=roomRequest(room,{kind:'join'},time);
  const send=(who,kind,extra)=>roomRequest(room,{kind,secret:who.secret,version:room.version,...extra},time);
  const settings={d:1,locks:true};
  send(guest,'ready',{settings,ready:true});assert(!room.settings.locks);
  send(host,'sync',{settings});assert(!room.members[1].ready);
  send(guest,'ready',{ready:true});
  send(host,'start');const g=room.game;
  assert(g.locks);const [p,q]=g.players;
  core.act(g,p,'skip');core.act(g,q,'skip');
  const tool=core.lockTools[1];
  Object.assign(p,{x:tool.x,z:tool.z-1});use(g,p,tool,'tool');
  send(host,'leave');
  Object.assign(q,outside[2]);use(g,q,core.lockGates[2],'door');
  assert(!g.locks.open[2]);
  const key=g.drops.find(o=>o.item.kind==='med');
  assert(key);for(const e of g.enemies)e.rest=100;
  for(let n=0;n<10;n++)core.step(g,.05);
  Object.assign(q,{x:p.x,z:p.z,pitch:-.9});
  use(g,q,key,'pickup');assert.equal(core.amount(q,'med'),1);
  core.act(g,q,'slot2');
  Object.assign(q,outside[2]);use(g,q,core.lockGates[2],'door');
  assert(g.locks.open[2]);
  assert(!core.start(team).locks);
});
