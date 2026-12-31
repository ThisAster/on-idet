'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../src/core.js')();
const netSource=fs.readFileSync(require.resolve('../src/net.js'),'utf8');
const camera=Function('core','window',netSource+'\nreturn spectatorPose;')(core,{addEventListener(){}});

function setup(){
  const g=core.start([{id:1,color:2},{id:2,color:3},{id:3,color:4}]);
  g.players[0].hp='dead';
  const net={round:1,last:0},q=g.players[1];
  Object.assign(q,{x:0,z:13,yaw:0,pitch:0});
  const view=(ms,who=q)=>camera(net,g,who,ms);
  return {g,net,q,view};
}

for(const interval of [83,380])test('spectator moves at render cadence between '+interval+' ms packets',()=>{
  const {net,q,view}=setup();
  let prev=view(0),now;
  for(let f=1;f<=145;f++){
    now=1000*f/60;
    if(now>=net.last+interval){
      net.last+=interval;
      q.steps=net.last*.00342;q.z=13-q.steps;
      q.yaw=net.last*.001;q.pitch=net.last*.0002;
    }
    const frame=view(now);
    if(now>interval+1){
      assert(frame.z<prev.z&&frame.z>=q.z);
      assert(prev.z-frame.z<.08);
      assert(frame.yaw>prev.yaw&&frame.yaw<=q.yaw);
      assert(frame.pitch>prev.pitch&&frame.steps>prev.steps);
      assert(Math.abs(frame.z+frame.steps-13)<1e-6);
    }
    assert.equal(q.z,13-net.last*.00342);
    prev=frame;
  }
  // Hold on the last known point instead of drifting when updates stop.
  for(let t=0;t<1200;t+=16)assert(view(now+t).z>=q.z);
  assert.equal(view(now+1200).z,q.z);
});

test('duplicate packets do not restart a turn across ±π or a crouch',()=>{
  const {net,q,view}=setup();
  q.yaw=Math.PI-.05;
  view(0);
  net.last=100;q.yaw=-Math.PI+.05;q.crouch=true;q.jump=.34;
  const before=structuredClone(q);
  const mid=view(150);
  assert(Math.abs(mid.yaw-Math.PI)<1e-7);
  assert.equal(mid.duck,.5);
  assert.equal(mid.jump,.34);
  net.last=160;
  const late=view(210);
  assert(late.duck>.9&&late.duck<=1);
  assert.deepEqual(q,before);
});

test('camera cuts on target switch, revival, camera modes, round change or a long gap',()=>{
  const {g,net,q,view}=setup();
  view(0);
  net.last=80;q.z=12.7;
  assert(view(105).z>q.z);
  const other=g.players[2];
  assert.equal(view(108,other).z,other.z);
  assert.equal(view(110).z,q.z);
  for(const [key,value] of [['hidden',0],['cam',1],['captive','hold'],['stunUntil',3]]){
    const prev=q[key];q[key]=value;
    assert.equal(view(115),q);
    q[key]=prev;q.z-=.1;
    assert.equal(view(120).z,q.z);
  }
  assert.equal(view(130,null),null);
  assert.equal(net.spectator,null);
  view(135);
  net.round++;net.last=160;q.z-=.1;
  assert.equal(view(160).z,q.z);
  net.last=1100;q.z-=.1;
  assert.equal(view(1100).z,q.z);
  net.last=1175;q.z-=4;
  assert.equal(view(1175).z,q.z);
});

test('a closing door interrupts a camera blend before it crosses the panel',()=>{
  const {net,g,q,view}=setup();
  const door=core.doors.findIndex(d=>d.label==='Щитовая');
  g.open[door]=true;
  Object.assign(q,{x:-26,z:9.5});
  view(0);
  net.last=200;q.z=10.5;
  assert(view(240).z<10);
  g.open[door]=false;net.last=250;
  assert.equal(view(250).z,q.z);
  q.z=9.5;net.last=400;
  assert.equal(view(410).z,9.5);
});
