'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../src/core.js')();
const {createRoom,roomRequest}=require('../src/rooms.cjs');
const team=[{id:1,name:'Ира',color:1},{id:2,name:'Макс',color:2}];
const spot=core.pig;
function face(p,x=-23.5,z=-46.06){
  assert.equal(core.overlap({x,z},.31),false);
  Object.assign(p,{x,z,yaw:Math.atan2(x-spot.x,z-spot.z),pitch:Math.atan2(spot.y-1.595,core.dist({x,z},spot))});
}
const advance=(g,n)=>{for(let i=0;i<n;++i)core.step(g,.05);};
function school(){
  const g=core.start(team);
  for(const e of g.enemies)e.rest=100;
  return g;
}

test('Pig stays on the infirmary blanket until a nearby player actually looks at it',()=>{
  const cot=core.props.find(o=>o.type==='cot'&&core.inside(spot,o));
  assert(cot);
  assert.equal(core.zone(spot),'Медпункт');
  const g=school(),[p,other]=g.players;
  face(p,-25,-46.05);advance(g,8);assert(!p.pig);
  face(p);
  const screen=core.props.find(o=>o.type==='privacy');
  const saved={...screen};
  try{
    Object.assign(screen,{x:-22.68,z:-46.19,w:.34,d:2});
    advance(g,9);assert(!p.pig,'cannot collect through an opaque screen');
  }finally{Object.assign(screen,saved);}
  face(p);p.pitch=1;advance(g,6);assert(!p.pig);
  face(p);advance(g,3);p.yaw+=Math.PI;advance(g,1);
  face(p);advance(g,3);assert(!p.pig,'brief glances are not cumulative');
  advance(g,3);assert(p.pig?.out);assert(!other.pig);
  const moment=p.pig.at;
  assert.equal(g.enemies[0].noise,null);
  assert.equal(g.events.filter(e=>e.type==='squeak').length,0);
  assert.equal(g.count,0);assert.equal(g.photos.length,0);
  advance(g,14);assert.equal(p.pig.at,moment);
  assert(!school().players[0].pig);
});

test('Toy controls respect the voice, cooldown, storage, lockers, cameras and death',()=>{
  const g=school(),p=g.players[0];
  const squeeze=()=>core.act(g,p,'squeeze');
  const pocket=()=>core.act(g,p,'pocket');
  squeeze();assert(!p.pig);
  face(p);advance(g,5);const toy=p.pig;
  advance(g,129);pocket();squeeze();assert(toy.out);assert.equal(toy.count,0);
  advance(g,2);
  Object.assign(g.enemies[0],{x:p.x-2,z:p.z});
  squeeze();squeeze();assert.equal(toy.count,1);
  assert.equal(g.enemies[0].noise.x,p.x);assert.equal(g.enemies[0].noise.z,p.z);
  g.enemies[0].noise=null;g.enemies[0].x=25;
  advance(g,8);squeeze();assert.equal(toy.count,1);
  advance(g,1);squeeze();assert.equal(toy.count,2);assert.equal(g.enemies[0].noise,null);
  advance(g,10);pocket();squeeze();assert.equal(toy.count,2);
  pocket();
  for(const [key,value] of [['hidden',1],['cam',0],['hp','down'],['hp','dead'],['hp','out']]){
    const was=p[key];p[key]=value;squeeze();pocket();p[key]=was;
  }
  assert(toy.out);assert.equal(toy.count,2);squeeze();
  assert.deepEqual(g.events.filter(e=>e.type==='squeak').map(e=>e.value),[0,1,2]);
  assert.equal(p.pig.at,toy.at);
});

test('A room grants the toy separately and relays one press even after packet retries',()=>{
  const room=createRoom(),time=Date.now();
  const host=roomRequest(room,{kind:'create'},time);
  const guest=roomRequest(room,{kind:'join'},time);
  const send=(m,kind,fields={})=>roomRequest(room,{secret:m.secret,kind,round:room.round,...fields},time);
  send(guest,'ready',{ready:true});send(host,'start');
  const g=room.game,[a,b]=g.players;
  for(const e of g.enemies)e.rest=100;face(a);
  advance(g,10);assert(!a.pig);
  for(const p of g.players)core.act(g,p,'skip');
  advance(g,138);assert(a.pig);assert(!b.pig);
  send(guest,'sync',{inputs:[[1,'squeeze']]});
  assert.equal(g.events.filter(e=>e.type==='squeak').length,0);
  send(host,'sync',{inputs:[[1,'squeeze']]});advance(g,12);
  send(host,'sync',{inputs:[[1,'squeeze']]});
  const reply=send(guest,'sync');
  assert.deepEqual(reply.game.events.filter(e=>e.type==='squeak').map(e=>e.id),[a.id]);
  assert.equal(reply.game.players[0].pig.count,1);
  face(b,-23.37,-47.05);advance(g,7);
  assert(b.pig?.out);assert(b.pig.at>a.pig.at);
  assert.equal(b.pig.count,0);
});

test('Inspecting the toy again turns it without restarting the discovery voice or alerting the hunter',()=>{
  const g=school(),p=g.players[0];
  face(p);advance(g,8);const toy=p.pig,first=toy.at;
  core.act(g,p,'inspect');assert.equal(toy.inspectAt,undefined);
  advance(g,135);core.act(g,p,'inspect');const at=toy.inspectAt;
  assert.equal(at,g.elapsed);
  advance(g,8);core.act(g,p,'inspect');assert.equal(toy.inspectAt,at);assert.equal(toy.at,first);
  assert.equal(g.enemies[0].noise,null);assert.equal(toy.count,0);
  core.act(g,p,'pocket');assert.equal(toy.inspectAt,undefined);core.act(g,p,'inspect');assert(!toy.out);
});
