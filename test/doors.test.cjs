const assert=require('node:assert/strict');
const core=require('../src/core.js')();
const members=[{id:1,name:'P',color:1},{id:2,name:'Q',color:2}];
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b);
const yaw=(p,d)=>Math.atan2(p.x-d.x,p.z-d.z);
const point=(d,u,v)=>d.vertical?{x:d.x+v,z:d.z-u}:{x:d.x+u,z:d.z+v};
function set(p,d,u,v){Object.assign(p,point(d,u,v));p.yaw=yaw(p,d);}
let total=0;
for(const [i,d] of core.doors.entries())for(const dir of [-1,1]){
  const g=core.start(members),[p,q]=g.players;
  // Keep the new opening hunt away from this two-sided collision fixture.
  for(const e of g.enemies)Object.assign(e,{x:0,z:-36,rest:10});
  g.open[i]=false;g.items=[];
  set(p,d,0,-dir*1.52);set(q,d,0,dir*1.68);
  assert.equal(core.prompt(g,p)?.index,i,d.label+' approach '+dir);
  assert.equal(core.prompt(g,p)?.kind,'door');
  assert(core.blocked(p,q,g));
  if(d===core.barriers[core.guardGate]){
    p.inventory.push({kind:'guard'});core.act(g,p,'slot3');
  }
  core.act(g,p,'use');assert(g.open[i],d.label);
  if(d===core.barriers[core.guardGate])core.step(g,core.releaseTime);
  near(core.doorAngle(g,i),0);
  assert(core.blocked(p,q,g));
  core.step(g,.24);
  near(core.doorAngle(g,i),dir*Math.PI/4);
  const remote=JSON.parse(JSON.stringify(g));
  near(core.doorAngle(g,i),core.doorAngle(remote,i));
  core.step(g,.25);
  near(core.doorAngle(g,i),dir*Math.PI/2);
  assert(!core.blocked(p,q,g));
  const parts=core.doorPanels(g).filter(o=>o.index===i);
  assert.equal(parts.length,2);
  for(const s of [-1,1])assert(parts.some(o=>core.inside(point(d,s*d.hinge,dir*.6),o)));
  set(q,d,0,0);core.act(g,p,'use');assert(g.open[i]);assert.equal(g.events.at(-1).type,'info');
  set(q,d,0,dir*1.65);
  for(let n=0;n<16;n++){core.walk(g,p,[1,0,p.yaw,0,1,0],.033);core.step(g,.033);}
  assert(core.dist(p,q)<.23,d.label+' cannot cross');
  p.yaw=yaw(p,d);
  core.act(g,p,'use');assert.equal(g.open[i],false,d.label+' closing');
  core.step(g,.24);near(core.doorAngle(g,i),dir*Math.PI/4);
  core.step(g,.24);near(core.doorAngle(g,i),0);
  for(let n=0;n<16;n++){core.walk(g,p,[1,0,p.yaw,0,1,0],.033);core.step(g,.033);}
  assert(core.dist(p,d)>=.42);
  total++;
}
console.log(total,'door crossings: from both sides, mid-turn, blocked closure, network serialization, reopening, no clipping');
for(const [i,b] of core.lockers.entries()){
  const g=core.start(members),[p,q]=g.players;
  for(const a of g.players){a.x=b.x;a.z=b.z+b.front*1.04;a.yaw=yaw(a,b);}
  core.act(g,p,'use');assert.equal(p.hidden,i,'cannot enter locker '+i);
  core.act(g,q,'use');assert.equal(q.hidden,-1);
  assert.equal(p.torch,false);assert.equal(q.torch,true,'occupied locker should not switch off the other flashlight');
  const old=JSON.stringify(p);
  core.walk(g,p,[1,1,.25,.8,1,0],.05);
  assert.equal(JSON.stringify(p),old);
  core.act(g,p,'use');assert.equal(p.hidden,-1);
  assert.equal(p.torch,false);
}
console.log('All',core.lockers.length,'lockers: entry, single occupant, motion lock, exit');
const {roomRequest,createRoom}=require('../src/rooms.cjs');
const room=createRoom();const time=Date.now();
const host=roomRequest(room,{kind:'create',name:'P'},time);
const guest=roomRequest(room,{kind:'join',name:'Q'},time);
roomRequest(room,{kind:'ready',ready:true,secret:guest.secret},time+10);
roomRequest(room,{kind:'start',secret:host.secret},time+20);
for(const m of [host,guest])roomRequest(room,{kind:'sync',secret:m.secret,round:1,inputs:[[1,'skip']]},time+35);
const i=core.doors.findIndex(d=>d.label==='Щитовая'),d=core.doors[i];
set(room.game.players[0],d,0,-1.7);
roomRequest(room,{kind:'sync',secret:host.secret,round:1,inputs:[[2,'use']]},time+70);
const restored=JSON.parse(JSON.stringify(room));
for(const ms of [80,170,290,630]){
 const a=roomRequest(restored,{kind:'sync',secret:host.secret,round:1,inputs:[[2,'use']]},time+ms);
 const b=roomRequest(restored,{kind:'sync',secret:guest.secret,round:1},time+ms);
 assert(a.game.open[i]);assert.deepEqual(a.game.swings,b.game.swings);
 near(core.doorAngle(a.game,i),core.doorAngle(b.game,i));assert.equal(a.game.events.filter(e=>e.type==='door').length,1);
}
console.log('Co-op host/guest agree on door motion; duplicate inputs ignored');
const locker=core.lockers[4],guestPlayer=restored.game.players[1];
Object.assign(guestPlayer,{x:locker.x,z:locker.z+locker.front*1.04});
guestPlayer.yaw=yaw(guestPlayer,locker);
roomRequest(restored,{kind:'sync',secret:guest.secret,round:1,inputs:[[2,'use'],[3,'flash']]},time+680);
const hidden=roomRequest(restored,{kind:'sync',secret:host.secret,round:1},time+690).game.players[1];
assert.equal(hidden.hidden,4);assert.equal(hidden.torch,false);
roomRequest(restored,{kind:'sync',secret:guest.secret,round:1,inputs:[[4,'use']]},time+710);
assert.equal(guestPlayer.hidden,-1);assert.equal(guestPlayer.torch,false);
const g=core.start(members.slice(0,1));g.count=5;g.power=true;
set(g.enemies[0],d,0,-1.4);set(g.players[0],d,0,2);
// A closed door hides the runner even after the alarm. Shouting gives
// the hunter a real reason to investigate the other side.
assert(core.blocked(g.enemies[0],g.players[0],g));
core.talk(g,g.players[0],3);
for(let f=0;f<80&&!g.open[i];f++)core.step(g,.025);
assert(g.open[i]);near(core.doorAngle(g,i),0);
for(let f=0;f<20;f++)core.step(g,.025);
near(core.doorAngle(g,i),Math.PI/2);
console.log('Chasing enemy opens the same hinged door');
