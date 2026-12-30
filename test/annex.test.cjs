'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../src/core.js')();
const at=(x,z)=>({x,z});
const make=()=>core.start([{id:1,name:'a',color:0},{id:2,name:'b',color:1}],()=>.39);

function route(a,b){
  const waypoints=core.path(a,b);
  assert(waypoints.length,'no route to '+JSON.stringify(b));
  assert(core.dist(waypoints.at(-1),b)<.85,'destination inaccessible '+JSON.stringify(b));
  let p=a;
  for(const wp of waypoints){
    const n=Math.ceil(core.dist(wp,p)*12);
    for(let i=1;i<=n;i++){
      const sample=at(p.x+(wp.x-p.x)*i/n,p.z+(wp.z-p.z)*i/n);
      assert(!core.overlap(sample,.28),'clipped a wall '+JSON.stringify(sample));
    }
    p=wp;
  }
  return waypoints;
}

test('Old wing, auditorium loop, both stairs and all story points are reachable',()=>{
  const from=at(0,14.4);
  const rooms=[
    [-26,-26,'Стеклянный переход'],[26,-26,'Служебный переход'],
    [-27,-41,'Медпункт'],[-16,-48.3,'Туалет'],[0,-45,'Актовый зал'],
    [-10,-48,'Закулисье'],[16.5,-46.5,'Радиорубка'],[30,-48,'Фотокружок'],
    [-29.15,21,'Подвал · У щитовой'],[26,21,'Подвал · У склада'],
    [0,29,'Подвал · Котельная']
  ];
  for(const [x,z,title] of rooms){
    assert.equal(core.zone(at(x,z)),title);
    route(from,at(x,z));
  }
  for(const p of [...core.photosAt,core.pack,...core.sites.filter(o=>o.group===4)])route(from,p);
  // The WC sink stands between the player and the wall-mounted mirror.
  for(const p of core.mirrors)route(from,at(p.x,p.z+1.5));
  route(at(-10,-41),at(-10,-48));route(at(-10,-48),at(10,-48));route(at(10,-48),at(10,-41));
  route(at(-29.15,15.75),at(-17,30));route(at(-17,30),at(21,30));route(at(21,30),at(26,15));
});

test('Glass allows sight but the courtyard is not a shortcut or rescue point',()=>{
  const g=make(),[p,q]=g.players;
  const a=at(0,-16),b=at(0,-36);
  assert(!core.blocked(a,b,g));
  assert(core.overlap(at(0,-25),.31));
  assert(route(a,b).some(pt=>Math.abs(pt.x)>24));
  Object.assign(p,at(-24.6,-18.68),{yaw:-Math.PI/2});
  Object.assign(q,at(-23.6,-18.68),{hp:'down'});
  assert.notEqual(core.prompt(g,p)?.kind,'revive');
  for(let i=0;i<20;i++)core.walk(g,p,[1,0,-Math.PI/2,0,1,0],.05);
  assert(p.x<-24.4);
});

test('Stairs descend continuously, steam, water and grates affect play',()=>{
  const g=make(),p=g.players[0];
  for(const x of [-29.15,26]){
    Object.assign(p,at(x,17));
    const step=[1,0,Math.PI,0,0,0];
    for(let i=0;i<70;i++){
      const h=core.floorY(p);
      core.walk(g,p,step,.05);
      assert(Math.abs(core.floorY(p)-h)<=.066);
    }
    assert.equal(core.floorY(p),-3);
    assert(g.events.some(e=>e.type==='splash'));
  }
  const a=at(26,-22),b=at(26,-30);
  assert(!core.blocked(a,b,g));
  g.elapsed=2;
  assert(core.blocked(a,b,g));
  Object.assign(p,a);
  for(let i=0;i<8;i++)core.walk(g,p,[1,0,0,0,1,0],.05);
  assert(g.events.some(e=>e.type==='metal'));
});

test('Locker checks leave a free centre and two solid doors on the room clock',()=>{
  const g=make();
  for(const [index,b] of core.lockers.entries()){
    const front=at(b.x,b.z+.94*b.front);
    route(at(0,14.4),front);
    const start=g.elapsed;
    g.openLocker={index,start};
    assert.equal(core.lockerAngle(g,index),0);
    g.elapsed=start+.46;
    const angle=core.lockerAngle(g,index);
    assert(angle>1.3&&angle<1.5);
    assert.equal(core.lockerAngle(JSON.parse(JSON.stringify(g)),index),angle);
    const parts=core.doorPanels(g).filter(o=>o.locker===index);
    assert(parts.length&&!parts.some(o=>core.inside(front,o,.31)));
    for(const side of [-1,1]){
      const tip=at(b.x+side*(.686-.67*Math.cos(angle)),b.z+b.front*(.404+.67*Math.sin(angle)));
      assert(parts.some(o=>core.inside(tip,o,.01)));
      assert(!core.overlap(tip,.02));
    }
    g.elapsed=start+1.4;
    assert(core.lockerAngle(g,index)>0&&core.lockerAngle(g,index)<angle);
    g.elapsed=start+1.71;
    assert.equal(core.lockerAngle(g,index),0);
    assert(!core.doorPanels(g).some(o=>o.locker===index));
  }
});

test('The hunter reaches the breaker from behind the curtain and below the stockroom',()=>{
  for(const spawn of [at(0,-48),at(25,30)]){
    const g=core.start([{id:1,name:'a',color:0}],()=>.36,{d:3});
    g.players[0].hidden=4;
    Object.assign(g.enemies[0],spawn,{nextTactic:Infinity,checkPanel:true});
    for(let i=0;i<1300&&g.enemies[0].checkPanel;i++){
      core.step(g,.05);
      assert(!core.overlap(g.enemies[0],.26));
    }
    assert(!g.enemies[0].checkPanel);
    assert(core.dist(g.enemies[0],core.breaker)<1.2);
  }
});

test('Only the selected lamp fades, unless locally disabled or cut off at the breaker',()=>{
  const fs=require('node:fs'),T=require('three');
  const source=name=>fs.readFileSync(__dirname+'/../src/'+name+'.js','utf8');
  const m=source('materials'),s=source('school');
  const lamps=[at(0,8),at(7.5,8),at(15,8),at(26.5,-46),at(22.5,0)]
    .map(position=>({position,userData:{},material:{opacity:.4}}));
  const {animateLights,lightEvent,outage}=Function('core','T','lamps',
    m.slice(m.indexOf('const outage'),m.indexOf('const world'))+
    s.slice(s.indexOf('function animateLights('),s.indexOf('function animateSchool('))+
    'return {animateLights,lightEvent,outage}')(core,T,lamps);
  const g=make();
  g.flicker={x:0,z:8,start:7,count:3};
  for(let i=0;i<3;i++){
    const time=g.flicker.start+.95*(i+.5);
    animateLights(JSON.parse(JSON.stringify(g)),time,true);
    assert(lightEvent.value.z>.8);
    assert.equal(lightEvent.value.x,lamps[i].position.x);
    assert.equal(lamps.filter(s=>s.material.opacity<.25).length,1);
    assert(lamps[3].visible&&!lamps[4].visible);
    animateLights(g,time,false);
    assert.equal(lightEvent.value.z,0);
    assert(lamps.every(s=>s.material.opacity===.4));
  }
  g.lightsOff=true;outage.value=1;
  animateLights(g,7.5,true);
  assert.equal(lightEvent.value.z,0);
  assert(lamps.every(s=>!s.visible));
});
