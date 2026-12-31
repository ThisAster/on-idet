'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../src/core.js')();
const team=Array.from({length:5},(_,i)=>({id:i+1,name:'P'+(i+1),color:i}));
const advance=(g,n)=>{for(let i=0;i<n&&!g.end;i++)core.step(g,.05)};
function until(g,ok,n=250){
  for(let i=0;i<n&&!ok()&&!g.end;i++)core.step(g,.05);
  assert(ok(),JSON.stringify([g.elapsed,g.zasvet.phase,g.players[0].hp,g.players[0].captive]));
}
function start(d=2,n=1){
  const g=core.start(team.slice(0,n),()=>.366,{d});
  g.oddAt=g.flickerAt=g.lightsAt=1e6;
  for(const m of g.enemies)m.rest=1e5;
  for(const p of g.players)Object.assign(p,{x:0,z:14,yaw:0,pitch:0,torch:false});
  if(g.zasvet)Object.assign(g.zasvet,{x:0,z:10,yaw:0});
  return g;
}
function chase(g){
  const z=g.zasvet,p=g.players[0];
  Object.assign(z,{phase:'chase',state:'chase',since:g.elapsed,deadline:g.elapsed+7,target:p.id});
  Object.assign(g.hunt.z,{last:{x:p.x,z:p.z},climbAt:g.elapsed+1});
}
function luck(value,fn){
  const old=Math.random;
  try{Math.random=()=>value;fn();}finally{Math.random=old;}
}
test('Roster and rescue timers for all 20 parties, with and without locks',()=>{
  const counts=[[1,2,2,2,2],[2,2,3,3,3],[1,1,2,2,2],[2,2,2,3,3]];
  for(let d=0;d<4;d++)for(let n=1;n<=5;n++)for(const locks of [true,false]){
    assert.equal(core.levels[d].save,[45,35,30,25][d]);
    for(const seed of [0,.151,.41,.777,.99999]){
      const g=core.start(team.slice(0,n),()=>seed,{d,locks,intro:true});
      const all=g.enemies.concat(g.zasvet||[]);
      assert.equal(g.enemies.length,counts[d][n-1]);assert.equal(!!g.zasvet,d>=2);
      for(const m of all){
        assert(!core.overlap(m,.31));
        assert(all.every(q=>q===m||core.dist(q,m)>=15));
        assert(g.players.every(p=>core.dist(p,m)>=15&&core.blocked(p,m,g)));
      }
      const state=JSON.stringify(all);advance(g,10);assert.equal(JSON.stringify(all),state);
      if(n>1)g.players.pop();
      g.intro=0;advance(g,1);assert.equal(g.enemies.length,counts[d][n-1]);
    }
  }
});
test('Long-distance light needs sustained aim. Transform stays put. A teammate can release a victim',()=>{
  const g=start(2,2),z=g.zasvet,[p,friend]=g.players;
  Object.assign(z,{z:4,rest:2});
  Object.assign(p,{torch:true,pitch:.03});
  Object.assign(friend,{x:3,z:14});
  advance(g,10);assert.equal(z.phase,'patrol');assert(z.focus>.6&&z.focus<1);
  p.yaw=Math.PI;advance(g,1);assert.equal(z.focus,0);
  p.yaw=0;advance(g,16);assert.equal(z.phase,'transform');
  advance(g,36);assert.equal(z.z,4);
  until(g,()=>p.captive==='hold');
  const held={x:p.x,z:p.z};
  core.walk(g,p,[1,0,0,0,1,0],.2);core.act(g,p,'jump');
  assert.equal(p.x,held.x);assert.equal(p.z,held.z);assert.equal(p.jump,0);
  friend.torch=true;friend.pitch=1.2;advance(g,8);assert(p.captive);
  friend.pitch=-.04;friend.yaw=Math.atan2(friend.x-z.x,friend.z-z.z);
  advance(g,1);assert(!p.captive);assert.equal(friend.saves,1);assert.equal(z.phase,'flee');
  assert(Math.abs(z.coolUntil-g.elapsed-35)<1e-6);
  advance(g,90);assert.equal(z.phase,'patrol');assert(!p.stunUntil);
  assert(!g.events.some(e=>e.type==='zThrow'));
});
test('A closed door blocks a rescue, opening it lets the beam through',()=>{
  const g=start(3,2),z=g.zasvet,[p,q]=g.players;
  Object.assign(p,{x:-26,z:7.25});Object.assign(z,{x:-26,z:8.25});
  Object.assign(q,{x:-26,z:12,torch:true,pitch:-.03});
  chase(g);advance(g,3);assert.equal(p.captive,'hold');
  const i=core.doors.findIndex(d=>d.label==='Щитовая');
  g.open[i]=true;advance(g,1);
  assert(!p.captive);assert.equal(z.phase,'flee');assert.equal(q.saves,1);
});
test('Solo first throw always stuns. Collision is swept. Protection lasts two seconds longer',()=>{
  for(const d of [2,3])luck(0,()=>{
    const g=start(d),p=g.players[0],z=g.zasvet;
    p.inventory.push({kind:'fuse'});g.count=1;
    until(g,()=>p.captive==='hold');
    const at=g.elapsed;
    until(g,()=>!!p.flight);assert(g.elapsed-at>=2&&g.elapsed-at<2.1);
    assert.equal(z.phase,'flee');assert(Math.abs(z.coolUntil-g.elapsed-(d===3?25:35))<1e-6);
    let steps=0;
    while(p.flight&&steps++<20){
      const prev={x:p.x,z:p.z};
      advance(g,1);assert(!core.overlap(p,.3));assert(core.dist(p,prev)<=.56);
    }
    assert(steps>=2&&steps<20);assert(!g.end&&p.hp==='up'&&!p.torch);
    const secs=d===3?5:3;
    assert.equal(p.safe,secs+2);assert.equal(p.stunUntil,g.elapsed+secs);
    assert.equal(g.hunt.throws,1);
    assert.equal(core.stage(g),1);assert.equal(g.drops.filter(o=>o.item.kind==='fuse').length,1);
    assert.equal(core.amount(p,'fuse'),0);
    advance(g,secs*20+1);assert(core.handsFree(p)&&p.safe>1.9);
    assert.equal(g.events.filter(e=>e.type==='zImpact').length,1);
  });
});
test('Fatal roll boundaries and co-op bleedout. A departure never grants the solo exception',()=>{
  for(const d of [2,3])for(const fatal of [true,false]){
    const g=start(d,2),[p,q]=g.players;
    q.x=13;q.z=14;
    luck((d===3?.2:.1)+(fatal?-.0001:0),()=>{
      until(g,()=>g.hunt.throws===1);
      assert.equal(p.hp,fatal?'down':'up');
      if(fatal){assert.equal(p.bleed,d===3?25:30);assert(!p.stunUntil);}
    });
  }
  const g=start(2,2);g.players.pop();
  luck(0,()=>until(g,()=>!!g.end));assert.equal(g.ending,'lost');
});
test('Ceiling approach keeps the deadline, warns before falling and permits a dodge',()=>{
  const g=start(3),z=g.zasvet,p=g.players[0];
  Object.assign(z,{x:-9,z:8});Object.assign(p,{x:-1,z:8});
  chase(g);g.hunt.z.climbAt=0;
  const deadline=z.deadline;
  until(g,()=>z.phase==='rise');until(g,()=>z.phase==='ceiling');
  assert.equal(z.ceiling,1);until(g,()=>z.phase==='warn');assert.equal(z.deadline,deadline);
  const x=z.landing.x;
  p.x+=3;advance(g,12);assert.equal(z.phase,'warn');assert.equal(z.landing.x,x);
  until(g,()=>z.phase==='dive');until(g,()=>z.phase==='chase');
  assert.equal(z.ceiling,0);assert(!p.captive);
  z.deadline=g.elapsed+.01;advance(g,1);assert.equal(z.phase,'return');
});
test('A chase dents an ordinary door twice, only nightmare removes it, locks survive',()=>{
  for(const d of [2,3]){
    const g=start(d),z=g.zasvet,p=g.players[0];
    const i=core.doors.findIndex(d=>d.label==='Щитовая');
    Object.assign(z,{x:-26,z:8});Object.assign(p,{x:-26,z:12});
    chase(g);until(g,()=>g.events.some(e=>e.type==='zDoor'));
    assert.equal(g.open[i],false);
    until(g,()=>g.open[i]);assert.equal(g.events.filter(e=>e.type==='zDoor').length,2);
    assert.equal(g.broken?.[i]!=null,d===3);
    if(d===3)assert(!core.doorPanels(g).some(o=>o.index===i));
    const h=start(d),guard=core.doors.findIndex(d=>d.label==='Охрана');
    Object.assign(h.zasvet,{x:-13.5,z:8});Object.assign(h.players[0],{x:-13.5,z:12});
    chase(h);advance(h,60);assert(!h.open[guard]);assert(!h.broken?.[guard]);
  }
});
test('Zasvet investigates a running footfall, not silent movement or a target through a wall',()=>{
  for(const d of [2,3]){
    const g=start(d),z=g.zasvet,p=g.players[0],h=g.hunt.z;
    Object.assign(z,{x:-26,z:8});Object.assign(p,{x:-26,z:12,steps:1.75});
    g.power=true;
    const stride=[0,1,0,0,1,0];
    core.walk(g,p,stride,.05);
    assert(h.noise);assert.equal(h.noise.x,p.x);
    const heard={...h.noise};
    core.walk(g,p,[0,1,0,0,0,0],.53);
    assert.notEqual(p.x,heard.x);
    advance(g,1);
    assert.deepEqual(h.noise,heard);assert.equal(z.phase,'patrol');
    assert.deepEqual(z.goal,{x:heard.x,z:heard.z});
    const steps=start(d),q=steps.players[0];
    Object.assign(q,{steps:1.75});core.walk(steps,q,[0,1,0,0,0,0],.1);
    assert(!steps.hunt.z.noise);
  }
});

test('Zasvet accelerates on patrol during the alarm and retains a limited chase',()=>{
  for(const d of [2,3]){
    const g=start(d),z=g.zasvet,p=g.players[0];
    Object.assign(z,{x:-10,z:8,home:2});Object.assign(p,{x:4,z:8});
    const patrol=d===3?5.05:4.35;
    advance(g,1);assert(Math.abs(z.x+10-patrol*.05)<1e-6);
    g.power=true;
    const x=z.x;advance(g,1);assert.equal(z.phase,'patrol');
    assert(Math.abs(z.x-x-patrol*1.15*.05)<1e-6);
    chase(g);const before=z.x;advance(g,1);
    assert(Math.abs(z.x-before-(d===3?8:7.15)*.05)<1e-6);
    z.deadline=g.elapsed+.01;advance(g,1);assert.equal(z.phase,'return');
  }
});

test('Shouting is distinct from speech. Glass and the false porter leave a fixed last known point',()=>{
  const g=start(2),p=g.players[0],z=g.zasvet;
  Object.assign(z,{x:-10,z:8});Object.assign(p,{x:3,z:8});
  core.talk(g,p,2);advance(g,1);assert(!g.hunt.z.noise);
  core.talk(g,p,3);advance(g,1);assert.equal(g.hunt.z.noise.x,3);
  core.talk(g,p,0);p.x=6;advance(g,1);assert.equal(g.hunt.z.noise.x,3);
  g.shards.push({x:6,z:8,until:20});g.decoy={x:6,z:8,until:20};
  advance(g,1);assert(!g.decoy);assert.equal(g.shards.length,0);assert.equal(g.hunt.z.noise.x,6);
  p.x=12;advance(g,3);assert.equal(g.hunt.z.noise.x,6);
});
