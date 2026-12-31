'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../src/core.js')();
const team=Array.from({length:5},(_,i)=>({id:i+1,name:'P'+(i+1),color:i}));
function start(d=1,n=1){
  const g=core.start(team.slice(0,n),()=>.36,{d});
  delete g.zasvet;
  // Measure one pursuit in isolation. Simultaneous pursuits have their own tests.
  for(const other of g.enemies.slice(1))other.rest=1000;
  return g;
}
const close=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' != '+y);
const ticks=(g,n)=>{for(let i=0;i<n;i++)core.step(g,.05);};
const powerDoor=core.doors.findIndex(d=>d.label==='Щитовая');

// Put the runner straight ahead in the long cross-corridor. A second runner
// at the school entrance, when needed, keeps captures non-terminal.
function corridor(d,n=1){
  const g=start(d,n);
  Object.assign(g.enemies[0],{x:-18,z:8,nextTactic:Infinity});
  Object.assign(g.players[0],{x:-10,z:8,yaw:-Math.PI/2});
  return g;
}
function run(g){
  core.walk(g,g.players[0],[1,0,-Math.PI/2,0,1,0],.05);
  core.step(g,.05);
}
test('patrol, pursuit, sprint and final chase are measured in metres per second',()=>{
  for(let d=0;d<4;d++){
    const g=corridor(d),p=g.players[0],m=g.enemies[0];
    for(let i=0;i<=5;i++){
      g.count=i;
      close(core.speed(g,false),[1.3,1.55,1.85,2.1][d]);
      close(core.speed(g,true),[2.1,2.45,2.95,3.5][d]+.36*i);
      assert(core.speed(g,true)<5.65);
    }
    g.power=true;m.dashAt=Infinity;
    for(let n=0;n<80;n++)run(g);
    close(p.x,-10+4*5.65);
    close(m.x,-18+4*[4.3,4.7,5.15,6][d]);
    if(d===3)close(core.dist(m,p),8-1.4);
    else assert(core.dist(m,p)>8);
  }
});
test('opening the exit accelerates patrols without revealing a silent runner behind a door',()=>{
  for(let d=0;d<4;d++){
    const g=start(d),p=g.players[0],m=g.enemies[0];
    g.count=5;g.power=true;
    Object.assign(m,{x:-26,z:8,home:2,nextTactic:Infinity});
    Object.assign(p,{x:-26,z:12,torch:false});
    assert(core.blocked(m,p,g));
    ticks(g,1);
    close(core.speed(g,false),core.levels[d].patrol*1.3);
    assert.equal(m.target,null);assert.equal(m.state,'patrol');
    assert.notDeepEqual(m.goal,{x:p.x,z:p.z});
    g.open[powerDoor]=true;ticks(g,1);
    assert.equal(m.target,p.id);assert.equal(m.state,'chase');
    const last={...m.last};
    g.open[powerDoor]=false;p.x=-23;ticks(g,1);
    assert.equal(m.target,null);assert.equal(m.state,'search');
    assert.deepEqual(m.goal,last);assert.deepEqual(m.last,last);
    assert(m.seen>0&&m.seen<3);
    m.retreatUntil=g.elapsed+7;
    g.open[powerDoor]=true;p.x=-26;ticks(g,1);
    assert.equal(m.target,null);
  }
});

test('charge, light cutoff, first pursuit at zero fuses and bleedout by difficulty',()=>{
  for(let d=0;d<4;d++){
    const g=corridor(d,2),p=g.players[0],friend=g.players[1],m=g.enemies[0];
    const [min,max]=[[240,360],[120,240],[90,120],[60,90]][d];
    assert(g.lightsAt>=min&&g.lightsAt<=max);
    const charge=[240,180,120,90][d],save=[45,35,30,25][d];
    friend.torch=false;ticks(g,20);
    assert.equal(m.target,p.id);assert.equal(friend.energy,100);
    close(p.energy,100-100/charge);close(m.smile,1/1.2);
    ticks(g,5);close(m.smile,1);
    for(let i=0;i<80&&p.hp==='up';i++)core.step(g,.05);
    assert.equal(p.hp,'down');assert.equal(p.bleed,save);
    assert.equal(g.count,0);assert.equal(g.end,'');
    m.rest=300;friend.torch=true;friend.energy=100/charge;
    ticks(g,21);assert.equal(friend.torch,false);assert.equal(friend.energy,0);
    ticks(g,save*20-22);assert.equal(p.hp,'down');
    ticks(g,2);assert.equal(p.hp,'dead');
    assert(g.events.some(e=>e.type==='death'&&e.id===p.id));
  }
});
test('rush has a warning, duration, cooldown and line of sight requirement',()=>{
  for(let d=0;d<4;d++){
    const g=corridor(d),m=g.enemies[0];
    g.count=5;m.dashAt=0;run(g);
    if(d<2){
      for(let i=0;i<70;i++)run(g);
      assert.equal(m.dash,0);assert.equal(m.warning,0);
      assert(!g.events.some(e=>e.type==='rush'));continue;
    }
    assert(m.warning>0&&!m.dash);assert(g.events.some(e=>e.type==='rush'));
    for(let i=0;i<20&&m.warning;i++)run(g);
    const duration=d===2?1:1.5,cooldown=d===2?30:20;
    close(m.dash,duration);close(core.speed(g,true),d===2?6:7);
    for(let i=0;i<duration*20-1;i++)run(g);
    assert(m.dash>0);run(g);assert.equal(m.dash,0);
    close(m.dashAt,g.elapsed+cooldown);
    assert.equal(g.events.filter(e=>e.type==='rush').length,1);
    for(const duringRush of [false,true]){
      const h=corridor(d);
      h.enemies[0].dashAt=0;run(h);
      if(duringRush)for(let i=0;i<20;i++)run(h);
      assert(duringRush?h.enemies[0].dash:h.enemies[0].warning);
      Object.assign(h.players[0],{x:-26,z:14});
      assert(core.blocked(h.players[0],h.enemies[0],h));
      ticks(h,1);
      assert.equal(h.enemies[0].dash,0);assert.equal(h.enemies[0].warning,0);
      close(h.enemies[0].dashAt,h.elapsed+cooldown);
    }
  }
});
test('voice at ten metres in a corridor and behind a closed door at zero fuses',()=>{
  for(const behindDoor of [false,true])for(const level of [0,1,2,3]){
    const g=corridor(1),p=g.players[0],m=g.enemies[0];
    Object.assign(p,{x:-8,torch:false,crouch:true});
    if(behindDoor){
      Object.assign(p,{x:-26,z:15.5});Object.assign(m,{x:-26,z:5.5});
    }
    close(core.dist(p,m),10);assert.equal(core.blocked(p,m,g),behindDoor);
    core.talk(g,p,level);ticks(g,1);
    assert.equal(m.target,null);assert.equal(m.smile,0);
    if(level>=(behindDoor?3:2)){
      assert.equal(m.state,'search');close(m.noise.until,g.elapsed+7);
      const old={x:p.x,z:p.z};
      core.talk(g,p,0);p.x+=1;ticks(g,4);
      assert.deepEqual(m.goal,old);
    }else{
      assert.equal(m.noise,null);assert.equal(m.state,'patrol');
    }
  }
});
test('speech range scales by difficulty, expires and excludes spectators',()=>{
  for(let d=0;d<4;d++)for(const level of [1,2,3])for(const delta of [-.1,.1]){
    const g=corridor(d,2),p=g.players[0],m=g.enemies[0];
    p.hp='down';p.bleed=45;p.x=m.x+[0,4,12,24][level]*[.75,1,1.25,1.5][d]+delta;
    assert(!core.blocked(p,m,g));
    core.talk(g,p,level);ticks(g,1);
    assert.equal(!!m.noise,delta<0);
  }
  for(const hp of ['up','down','out','dead']){
    const g=corridor(1,2),p=g.players[0],m=g.enemies[0];
    Object.assign(p,{hp,bleed:25,crouch:true,torch:false});
    const audible=hp==='up'||hp==='down';
    core.talk(g,p,3);ticks(g,1);
    assert.equal(!!m.noise,audible);
    if(!audible)continue;
    m.rest=1;ticks(g,21);m.noise=null;ticks(g,1);
    assert.equal(m.noise,null);
  }
});
test('the loudest audible speaker attracts the hunter until another player is seen',()=>{
  const g=corridor(1,3),[a,b,c]=g.players,m=g.enemies[0];
  for(const [p,x] of [[a,-10],[b,-5],[c,-25]])Object.assign(p,{x,z:8,crouch:true,torch:false});
  core.talk(g,a,2);core.talk(g,b,3);ticks(g,1);
  close(m.goal.x,b.x);assert.equal(m.target,null);
  c.torch=true;ticks(g,1);
  assert.equal(m.target,c.id);assert.equal(m.noise,null);assert(m.smile>0);
  m.checkPanel=true;ticks(g,1);
  assert.equal(m.target,c.id);assert(m.checkPanel);
  c.torch=false;ticks(g,1);assert.deepEqual(m.goal,core.breaker);
});
function hide(g,seen){
  const index=4,b=core.lockers[index],p=g.players[0],m=g.enemies[0];
  Object.assign(p,{x:b.x,z:b.z+1.04,yaw:0});
  Object.assign(m,{x:b.x,z:seen?b.z+3.04:8,nextTactic:Infinity});
  assert.equal(core.blocked(p,m,g),!seen);
  assert.equal(core.prompt(g,p)?.kind,'hide');
  core.act(g,p,'use');assert.equal(p.hidden,index);
  assert.equal(!!m.inspect?.seen,seen);
}
test('hiding cuts the beam and a live flash, with no drain or automatic restart on exit',()=>{
  const g=start(),p=g.players[0];
  core.act(g,p,'pulse');
  assert(p.torch&&p.pulseUntil>g.elapsed);
  const charge=p.energy,cooldown=p.pulseReady;
  hide(g,false);
  assert(!p.torch&&p.pulseUntil<=g.elapsed);
  core.act(g,p,'flash');ticks(g,20);
  assert.equal(p.torch,false);assert.equal(p.energy,charge);assert.equal(p.pulseReady,cooldown);
  core.act(g,p,'use');ticks(g,5);
  assert.equal(p.hidden,-1);assert.equal(p.torch,false);assert.equal(p.energy,charge);
  core.act(g,p,'flash');assert.equal(p.torch,true);
});
test('locker inspection catches an observed entrant or a repeat speaker, never silence alone',()=>{
  for(const count of [0,3])for(const mode of ['seen','silence','quiet','repeat','empty']){
    const g=start(1,2),[p]=g.players,m=g.enemies[0];
    g.count=count;hide(g,mode==='seen'||mode==='empty');
    if(mode==='empty'){
      core.act(g,p,'use');
      Object.assign(p,{x:0,z:15});
    }
    if(mode==='silence'||mode==='repeat'||mode==='quiet'){
      Object.assign(m,{x:p.x,z:p.z+2.6});
      if(mode!=='silence'){
        core.talk(g,p,3);ticks(g,1);assert(m.inspect?.heard);
        core.talk(g,p,0);
      }
    }
    for(let i=0;i<96;i++){
      if(mode==='repeat')core.talk(g,p,3);
      core.step(g,.05);
    }
    const caught=mode==='seen'||mode==='repeat';
    assert.equal(p.hp,caught?'down':'up',mode);
    assert.equal(p.hidden,caught||mode==='empty'?-1:4);
    assert.equal(!!g.openLocker,caught||mode==='empty');
    assert.equal(g.events.filter(e=>e.type==='caught').length,Number(caught));
  }
});
test('a rescue requires an open path, and other victims keep their own timers',()=>{
  const g=start(1,5),[a,b,c,rescuer]=g.players;
  for(const e of g.enemies)e.rest=100;
  Object.assign(a,{x:-26,z:10.91,hp:'down',bleed:9});
  Object.assign(b,{hp:'down',bleed:32});
  Object.assign(c,{hp:'down',bleed:.9});
  Object.assign(rescuer,{x:-26,z:9.09,yaw:Math.PI});
  assert.equal(g.open[powerDoor],false);
  assert.notEqual(core.prompt(g,rescuer)?.kind,'revive');
  g.open[powerDoor]=true;
  assert.equal(core.prompt(g,rescuer)?.kind,'revive');
  core.act(g,rescuer,'use');assert.equal(a.hp,'up');assert.equal(a.safe,5);
  assert.equal(rescuer.saves,1);ticks(g,20);
  close(b.bleed,31);assert.equal(c.hp,'dead');
  assert.equal(g.events.filter(e=>e.type==='help').length,1);
  assert.equal(g.events.filter(e=>e.type==='death').length,1);
});
test('a flashlight disperses a double and a pulse cannot be chained by the team',()=>{
  const g=corridor(3,2),[p,q]=g.players,m=g.enemies[0];
  p.yaw=Math.PI/2;
  Object.assign(q,{x:p.x,z:p.z,yaw:p.yaw});
  g.ghost={x:-14,z:8,ttl:3};
  core.step(g,.05);
  assert.equal(g.ghost,null);
  const energy=p.energy;
  core.act(g,p,'pulse');
  close(p.energy,energy-25);
  close(m.rest,1);
  ticks(g,10);
  core.act(g,q,'pulse');
  close(m.rest,.5);
  core.act(g,p,'pulse');
  close(m.rest,.5);
  assert.equal(g.events.filter(e=>e.type==='pulse').length,2);
  assert.ok(p.pulseReady>g.elapsed+29);
});
test('the guard monitor can direct a broadcast to either wing',()=>{
  const g=start(),p=g.players[0];
  core.act(g,p,'east');assert(!g.enemies[0].noise);
  p.cam=0;
  core.act(g,p,'east');assert.equal(core.zone(g.enemies[0].noise),'Библиотека');
  core.act(g,p,'west');assert.equal(core.zone(g.enemies[0].noise),'Библиотека');
  g.elapsed+=8;
  core.act(g,p,'west');assert.equal(core.zone(g.enemies[0].noise),'Спортзал');
});
