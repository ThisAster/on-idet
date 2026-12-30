'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../src/core.js')();
const {createRoom,roomRequest}=require('../src/rooms.cjs');
const team=[{id:1,name:'Ася',color:1},{id:2,name:'Боря',color:2}];

function start(settings={}){
  const g=core.start(team,()=>.32,{locks:true,...settings});
  for(const e of g.enemies)Object.assign(e,{rest:1000,x:30,z:4});
  return g;
}
function wait(g,t=.55){
  while(t>1e-8){const dt=Math.min(.05,t);core.step(g,dt);t-=dt;}
}
function face(g,p,q,kind,i){
  for(const distance of [1.18,1.43,.88,.62,.34,1.68])for(let n=0;n<24;n++){
    const yaw=n*Math.PI/12;
    const pos={x:q.x+distance*Math.sin(yaw),z:q.z+distance*Math.cos(yaw),yaw,pitch:['pickup','satchel','find','note'].includes(kind)?-.86:-.2};
    if(core.overlap(pos,.31)||core.doorPanels(g).some(o=>core.inside(pos,o,.31)))continue;
    const a=core.prompt(g,{...p,...pos});
    if(a?.kind===kind&&(i===undefined||a.index===i)){Object.assign(p,pos);return a;}
  }
  assert.fail('Cannot reach '+kind+' '+JSON.stringify(q));
}
function use(g,p,q,kind,i){
  face(g,p,q,kind,i);
  core.act(g,p,'use');
}
function pick(g,p,o){
  if(core.sites[o.site].caseType!=='tray'&&g.opened[o.site]===undefined)use(g,p,o,'open',o.site);
  use(g,p,o,'take',g.items.indexOf(o));
}
function drop(g,p,slot){
  Object.assign(p,{x:0,z:13,yaw:0,pitch:-.9});
  if(p.equipped!==core.slots[slot-1])core.act(g,p,'slot'+slot);
  core.act(g,p,'drop');
  wait(g);
  return g.drops.at(-1);
}

test('Two spare packs per player, both from a container and from the floor',()=>{
  const g=start(),[a,b]=g.players;
  const [one,two,three]=g.items.filter(o=>o.kind==='cell');
  for(const o of [one,two,three])pick(g,a,o);
  assert(one.taken&&two.taken&&!three.taken);
  assert.equal(core.amount(a,'cell'),2);
  assert.match(g.events.at(-1).value,/максимум 2/);
  pick(g,b,three);
  const cell=drop(g,b,5);
  assert.equal(b.equipped,null);
  assert.equal(core.amount(b,'cell'),0);
  use(g,a,cell,'pickup');
  assert.equal(g.drops.length,1);assert.equal(core.amount(a,'cell'),2);
  a.energy=3;core.act(g,a,'cell');assert.equal(a.energy,78);
  use(g,a,cell,'pickup');
  assert.equal(core.amount(a,'cell'),2);assert.equal(g.drops.length,0);
  core.act(g,a,'slot5');core.act(g,a,'drop');
  assert.equal(core.amount(a,'cell'),1);assert.equal(a.equipped,'cell');
  core.act(g,a,'cell');assert.equal(a.energy,100);assert.equal(a.equipped,null);
});

test('Personal tools, wrong slot, empty hands, both sides of the archive and cut chains',()=>{
  const g=start(),[p,partner]=g.players;
  const [door,second,,chain]=core.lockGates;
  for(const [i,t] of core.lockTools.entries())use(g,p,t,'tool',i);
  core.act(g,p,'slot1');
  use(g,partner,door,'door');assert(!g.locks.open[0]);
  assert.doesNotMatch(g.events.at(-1).value,/парте|102|кабинет/i);
  Object.assign(partner,{x:0,z:13});
  core.act(g,p,'slot1');assert.equal(p.equipped,null);
  use(g,p,door,'door');assert(!g.locks.open[0]);
  core.act(g,p,'slot2');use(g,p,door,'door');assert(!g.locks.open[0]);
  core.act(g,p,'slot1');use(g,p,door,'door');assert(g.locks.open[0]);
  use(g,p,second,'door');assert(g.locks.open[1]);
  use(g,p,chain,'chain');assert(!g.locks.open[3]);
  core.act(g,p,'slot4');use(g,p,chain,'chain');assert(g.locks.open[3]);
  assert.equal(g.events.filter(e=>e.type==='unlatch').length,3);
  wait(g,.89);
  assert.equal(g.events.filter(e=>e.type==='lockImpact').length,3);
});

test('Only the first unlock drops a lock, and Ravil investigates its landing site on impact',()=>{
  const g=start({locks:false}),[p,other]=g.players;
  const gate=core.barriers[core.guardGate],idx=core.doors.indexOf(gate);
  Object.assign(other,{x:24,z:15});
  use(g,p,gate,'door');assert.doesNotMatch(g.events.at(-1).value,/стойк|вестибюл/i);
  use(g,p,core.guardKey,'key');
  assert.deepEqual(core.path({x:-13.5,z:8},core.terminal,g),[]);
  Object.assign(p,{x:-13.5,z:8.5,yaw:Math.PI,safe:20});
  Object.assign(g.enemies[0],{x:5,z:8,rest:0,noise:null});
  core.act(g,p,'slot3');core.act(g,p,'use');
  assert(g.open[idx]);assert(core.path(p,core.terminal,g).length);
  assert(!g.enemies[0].noise,'the door is too quiet at this distance');
  const landed=g.falls[core.guardGate];
  const duration=core.fallTime(core.guardGate,landed);
  wait(g,duration-.002);
  assert(!g.enemies[0].noise);assert(!g.events.find(e=>e.type==='lockImpact'));
  wait(g,.004);
  assert.equal(g.enemies[0].noise.x,landed.x);assert.equal(g.enemies[0].noise.z,landed.z);
  assert.deepEqual(g.enemies[0].goal,{x:landed.x,z:landed.z});
  const d=core.dist(g.enemies[0],landed);
  wait(g,.75);assert(core.dist(g.enemies[0],landed)<d);
  for(let n=0;n<300&&g.enemies[0].noise;n++)core.step(g,.05);
  assert(core.dist(g.enemies[0],landed)<1,'he reaches the sound from beyond ordinary door range');
  Object.assign(g.enemies[0],{x:26,z:0,rest:100});
  core.act(g,p,'slot0');core.act(g,p,'use');assert(!g.open[idx]);
  wait(g,.7);core.act(g,p,'use');assert(g.open[idx]);
  wait(g,1);assert.equal(g.events.filter(e=>e.type==='lockImpact').length,1);
});

test('Drop, exchange, deposit and recycle preserve the unique photo and the wave',()=>{
  const g=start(),[p,other]=g.players;
  const tasks=require('../scripts/mission-check.cjs')(core,g,p,(point,kind)=>use(g,p,point,kind));
  tasks.security();tasks.clues();
  const fuses=g.items.filter(o=>o.kind==='fuse');
  for(const o of fuses)pick(g,p,o);
  const fuse=drop(g,p,6);
  assert.equal(g.count,4);assert.equal(core.stage(g),5);
  use(g,p,core.control,'panel');assert(!g.power);
  use(g,other,fuse,'pickup');assert.equal(g.count,5);
  assert.equal(other.found,0);assert.equal(p.found,5);
  core.act(g,other,'slot6');tasks.power();
  for(const q of g.players){assert.equal(core.amount(q,'fuse'),0);assert.equal(q.equipped,null);}
  for(const [i,pt] of core.photosAt.entries())use(g,p,pt,'photo',i);
  const print=drop(g,p,7);
  assert.equal(print.item.photo,6);assert(!core.photoAvailable(g,6));
  assert.equal(g.photos.length,6);
  use(g,p,core.pack,'pack');assert(!g.secret);
  use(g,other,print,'pickup');assert.equal(new Set(g.photos).size,7);
  use(g,other,core.pack,'pack');assert(g.secret);
  for(const q of g.players)assert.equal(core.amount(q,'photo'),0);
});

test('Drops cannot pass through a door. A wounded player keeps the key until death',()=>{
  const g=start(),[p,q]=g.players;
  use(g,p,core.lockTools[1],'tool');
  Object.assign(p,{x:-26,z:-37.48,yaw:0});
  core.act(g,p,'slot2');core.act(g,p,'drop');
  const key=g.drops[0];
  assert(key.z>-38&&!core.overlap(key,.13)&&!core.blocked(p,key,g));
  assert(!p.equipped);
  wait(g);use(g,q,key,'pickup');
  core.act(g,q,'slot2');
  Object.assign(q,{x:0,z:14,hp:'down',bleed:.25});
  core.act(g,q,'drop');assert(!g.drops.length);
  wait(g,.81);assert.equal(q.hp,'dead');assert.equal(q.inventory.length,0);
  const recover=g.drops.find(o=>o.item.kind==='med');
  use(g,p,recover,'pickup',g.drops.indexOf(recover));assert.equal(core.amount(p,'med'),1);
  core.act(g,p,'slot2');use(g,p,core.lockGates[2],'door');assert(g.locks.open[2]);
});

test('The toy shares a hand with the other items, and dropping it never duplicates the first encounter',()=>{
  const g=start(),[p,q]=g.players;
  Object.assign(p,{x:-23.5,z:-46.34,yaw:-Math.PI/2,pitch:-.46});
  wait(g,.35);
  const at=p.pig.at;
  core.act(g,p,'drop');assert.equal(p.equipped,'pig');
  wait(g,6.6);
  use(g,p,core.finds[1],'find',1);assert.equal(p.equipped,'prop');assert(!p.pig.out);
  core.act(g,p,'squeeze');assert.equal(p.pig.count,0);
  core.act(g,p,'slot9');assert(p.pig.out);
  core.act(g,p,'drop');wait(g);
  assert.equal(core.amount(p,'pig'),0);assert(!p.pig.out);
  core.act(g,p,'pocket');assert(!p.pig.out);
  use(g,p,g.drops[0],'pickup');assert.equal(p.pig.at,at);
  const toy=drop(g,p,9);
  use(g,q,toy,'pickup');assert(q.pig.out);assert.equal(q.equipped,'pig');
});

test('Server retries cannot duplicate a dropped tool, a pickup or a lock impact',()=>{
  const room=createRoom();let now=Date.now();
  const a=roomRequest(room,{kind:'create',settings:{locks:true,d:1}},now);
  const b=roomRequest(room,{kind:'join'},now);
  const send=(m,inputs=[],kind='sync')=>roomRequest(room,{secret:m.secret,kind,ready:true,version:room.version,inputs,round:room.round},now);
  send(b,[],'ready');send(a,[],'start');
  send(a,[[1,'skip']]);send(b,[[1,'skip']]);
  const g=room.game,[p,q]=g.players;
  for(const e of g.enemies)e.rest=99;
  face(g,p,core.lockTools[0],'tool');send(a,[[2,'use'],[3,'slot1']]);
  assert.equal(send(b).game.players[0].equipped,'director');
  Object.assign(p,{x:0,z:14,yaw:0,pitch:-.9});
  send(a,[[4,'drop']]);send(a,[[4,'drop']]);
  assert.equal(g.drops.length,1);
  now+=510;send(b);
  face(g,q,g.drops[0],'pickup');
  send(b,[[2,'use'],[3,'slot1']]);send(a,[[5,'use']]);
  assert.equal(core.amount(p,'director'),0);assert.equal(core.amount(q,'director'),1);
  assert.equal(g.drops.length,0);
  face(g,q,core.lockGates[0],'door');send(b,[[4,'use']]);send(b,[[4,'use']]);
  now+=600;const events=send(a).game.events;
  assert.equal(events.filter(e=>e.type==='lockImpact').length,1);
  assert.equal(g.locks.open[0],true);
});

test('Per-player capacity and battery caps follow difficulty, even with a satchel',()=>{
  for(const [d,capacity,cells] of [[0,7,3],[1,5,2],[2,4,2],[3,3,1]]){
    const g=start({d}),[p,q]=g.players;
    assert.equal(core.capacity(g,p),capacity);
    assert.equal(core.loadCount(p),0);
    assert.equal(core.levels[d].cells,cells);
    use(g,p,g.satchel,'satchel');
    assert(core.hasSatchel(g,p));assert.equal(core.capacity(g,p),capacity+2);
    assert.equal(core.capacity(g,q),capacity);
    const stock=g.items.filter(o=>o.kind==='cell');
    for(const o of stock.slice(0,cells+1))pick(g,p,o);
    assert.equal(core.loadCount(p),cells);
    assert.equal(core.amount(p,'cell'),cells);
    assert(!stock[cells].taken);
    pick(g,q,stock[cells]);assert(stock[cells].taken);
    for(const kind of ['cutter','ball','pig','prop','prop','prop'].slice(0,capacity-cells))q.inventory.push({kind});
    for(let i=1;i<cells;i++)q.inventory.push({kind:'cell'});
    assert.equal(core.loadCount(q),capacity);
  }
});

test('Full pack keeps the cutter, ball, pig and batteries in place, while quest items stay available',()=>{
  const g=start({d:3}),[p,q]=g.players;
  for(let i=0;i<3;i++)use(g,p,core.finds[i],'find',i);
  assert.equal(core.loadCount(p),3);
  const ball=g.ball,cell=g.items.find(o=>o.kind==='cell');
  use(g,p,ball,'ball');assert.equal(g.ball,ball);assert(!core.amount(p,'ball'));
  use(g,p,core.lockTools[2],'tool');assert(!g.locks.tools[2]);
  pick(g,p,cell);assert(!cell.taken);
  use(g,p,core.lockTools[0],'tool');use(g,p,core.lockTools[1],'tool');
  use(g,p,core.guardKey,'key');
  pick(g,p,g.items.find(o=>o.kind==='fuse'));use(g,p,core.photosAt[0],'photo');
  use(g,p,core.notes[0],'note');
  assert.equal(g.count,1);assert.equal(g.photos.length,1);assert.equal(p.read.length,1);
  assert.equal(core.loadCount(p),3);assert.equal(p.inventory.length,8);
  use(g,q,core.lockTools[2],'tool');
  const cutter=drop(g,q,4);
  use(g,p,cutter,'pickup');assert(g.drops.includes(cutter));
  Object.assign(p,{x:-23.5,z:-46.34,yaw:-Math.PI/2,pitch:-.46});
  const seq=g.seq;wait(g,1.2);
  assert.equal(g.events.filter(e=>e.s>seq&&e.type==='info'&&e.id===p.id).length,1);assert(!p.pig);
  core.act(g,p,'drop');wait(g,.36);assert.equal(p.equipped,'pig');assert.equal(core.loadCount(p),3);
});

test('Every satchel spawn is reachable. The stage pack is independent. Transfer needs enough space',()=>{
  const locations=new Set();
  for(let i=0;i<core.satchelSpots.length;i++){
    const g=core.start(team,()=> (i+.5)/core.satchelSpots.length,{locks:true,d:3}),[p,q]=g.players;
    assert.equal(g.satchel.owner,null);assert(!core.overlap(g.satchel,.42));
    locations.add(core.zone(g.satchel));
    assert(!['Архив','Медпункт'].includes(core.zone(g.satchel)));
    use(g,p,core.pack,'pack');assert(!core.hasSatchel(g,p));
    for(let j=0;j<3;j++)use(g,p,core.finds[j],'find',j);
    use(g,p,g.satchel,'satchel');assert.equal(core.capacity(g,p),5);
    use(g,p,core.lockTools[2],'tool');use(g,p,g.ball,'ball');assert.equal(core.loadCount(p),5);
    core.act(g,p,'unpack');assert(core.hasSatchel(g,p));
    Object.assign(p,{x:0,z:13,yaw:0,pitch:-.9});
    core.act(g,p,'drop');core.act(g,p,'unpack');assert(core.hasSatchel(g,p));
    core.act(g,p,'slot4');core.act(g,p,'drop');core.act(g,p,'unpack');
    assert.equal(g.satchel.owner,null);assert.equal(core.capacity(g,p),3);
    use(g,q,g.satchel,'satchel');assert(core.hasSatchel(g,q));assert.equal(core.capacity(g,q),5);
  }
  assert.equal(locations.size,core.satchelSpots.length);
});

test('One satchel per round, including simultaneous requests, retries, disconnect, death and escape',()=>{
  const room=createRoom(),now=Date.now();
  const a=roomRequest(room,{kind:'create'},now),b=roomRequest(room,{kind:'join'},now);
  const send=(m,inputs=[],kind='sync')=>roomRequest(room,{secret:m.secret,kind,ready:true,version:room.version,inputs,round:room.round},now);
  send(b,[],'ready');send(a,[],'start');send(a,[[1,'skip']]);send(b,[[1,'skip']]);
  const g=room.game,[p,q]=g.players;
  for(const u of [p,q])face(g,u,g.satchel,'satchel');
  send(a,[[2,'use']]);send(b,[[2,'use']]);send(a,[[2,'use']]);
  assert.equal(send(b).game.satchel.owner,a.id);
  send(a,[],'leave');assert.equal(g.satchel.owner,null);
  face(g,q,g.satchel,'satchel');send(b,[[3,'use']]);assert.equal(g.satchel.owner,b.id);
  for(const end of ['death','escape']){
    const round=start(),[owner,friend]=round.players;
    use(round,owner,round.satchel,'satchel');
    if(end==='death'){
      owner.hp='down';owner.bleed=.25;wait(round,.1);assert(core.hasSatchel(round,owner));
      wait(round,.21);assert.equal(owner.hp,'dead');
    }else{
      round.power=true;use(round,owner,core.exit,'exit');assert.equal(owner.hp,'out');
    }
    assert.equal(round.satchel.owner,null);
    use(round,friend,round.satchel,'satchel');assert(core.hasSatchel(round,friend));
  }
});
