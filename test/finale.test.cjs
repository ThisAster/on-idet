'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../src/core.js')();
const {createRoom,roomRequest}=require('../src/rooms.cjs');
const read=file=>fs.readFileSync(__dirname+'/../src/'+file+'.js','utf8');
const clone=o=>JSON.parse(JSON.stringify(o));
const door=core.doors.findIndex(d=>d.label==='Щитовая');
const sprint=[1,0,0,0,1,0,0,0];

function school(size){
  const room=createRoom();
  let now=room.tick;
  const send=(m,kind,inputs=[],params={})=>clone(roomRequest(room,{
    kind,secret:m?.secret,round:1,ready:true,inputs,...params
  },now));
  const team=Array.from({length:size},(_,i)=>send(null,i?'join':'create'));
  for(const guest of team.slice(1))send(guest,'ready');
  send(team[0],'start');
  const g=room.game;
  Object.assign(g,{intro:0,elapsed:480,count:5,found:[0,1,2,3],unlocked:true,hasKey:true,
    sequenceRead:true,sequence:'123',oddAt:600,lightsAt:600,flickerAt:600});
  g.falls[core.guardGate]={at:100,x:-13.5,z:10,side:-1};
  g.open[door]=true;
  for(const [i,m] of g.enemies.entries())Object.assign(m,{x:[0,-22,27][i],z:-36});
  const runner=team.at(-1),p=g.players.at(-1);
  Object.assign(p,{x:-26,z:15.68,yaw:Math.PI,pitch:0});
  for(let i=0;i<5;i++)g.players[i%size].inventory.push({kind:'fuse'});
  const pin=send(runner,'sync',[[1,'pin123']]);
  assert.equal(pin.game.power,true);
  assert.equal(pin.game.open[door],true);
  return {room,team,runner,p,g,pin,send,advance:ms=>{now+=ms;}};
}

for(const size of [2,3,5])test(size+' players: switch on power, sprint out of the electrical room through a delayed sync',()=>{
  for(const gap of [100,550,1100,1400,2400]){
    const {team,runner,p,g,pin,send,advance}=school(size);
    const net={sent:1,round:1};
    const client=Function('core','gameState','performance','window','network','myId',
      'let queue=[],inputNumber=1,screenName="play";const playing=()=>true,myself=()=>gameState.players.at(-1),showNotice=()=>{};\n'+
      read('net')+'\nreturn {walk:input=>predict(gameState,myself(),input,1/60),pos:myself,'+
      'inputs:()=>queue.slice(0,96),accept:r=>applyReply(network,r)};'
    )(core,pin.game,performance,{addEventListener(){}},net,runner.id);
    // Drop the runner's updates while the rest of the team keeps playing.
    for(let i=0;i<gap*60/1000;i++){
      client.walk(sprint);
      advance(1000/60);
      if(i%5===0)for(const peer of team.slice(0,-1))send(peer,'sync');
    }
    const before=client.pos().z;
    if(gap>=1100)assert(before<10);
    assert(before>=15.68-5.65*core.movementWindow-1e-6);
    const inputs=client.inputs();
    client.accept(send(runner,'sync',inputs));
    assert(Math.abs(before-client.pos().z)<1e-6);
    assert(Math.abs(before-p.z)<1e-6);
    assert.equal(client.inputs().length,0);
    send(runner,'sync',inputs);
    assert(Math.abs(before-p.z)<1e-6);
    assert.equal(g.events.filter(e=>e.type==='alarm').length,1);
    assert.equal(send(team[0],'sync').game.players.at(-1).z,p.z);
  }
});

test('A burst cannot spend future movement time or acknowledge an action out of order',()=>{
  const {p,send,runner,advance}=school(2);
  const inputs=[[2,.12,...sprint],[3,.12,...sprint],[4,'flash']];
  send(runner,'sync',inputs);
  assert.equal(p.ack,2);assert(p.torch);
  const z=p.z;
  for(let i=0;i<10;i++)send(runner,'sync',inputs);
  assert.equal(p.z,z);assert.equal(p.ack,2);
  advance(120);send(runner,'sync',inputs);send(runner,'sync',inputs);
  assert.equal(p.ack,4);assert(!p.torch);
  assert(Math.abs(z-p.z-.12*5.65)<1e-6);
});

test('The school exit still waits for E even after a sprint to the threshold',()=>{
  const {g,p}=school(2);
  Object.assign(p,{x:0,z:16.5,yaw:Math.PI});
  for(let i=0;i<20;i++)core.walk(g,p,[1,0,Math.PI,0,1,0],.05,true);
  assert.equal(p.hp,'up');assert.equal(core.prompt(g,p).kind,'exit');
  core.act(g,p,'use');assert.equal(p.hp,'out');
});

test('Delta sync survives prediction, missing replies, room serialization, private events and changing rosters',async()=>{
  const {room,team,g,p}=school(3);
  const net={};
  let wire,lost=false;
  const post=async(_,request)=>{
    wire=clone(roomRequest(room,JSON.parse(request.body),room.tick));
    if(lost)throw Error('dropped reply');
    return {ok:true,json:async()=>clone(wire)};
  };
  const exchange=Function('network','WebSocket','location','fetch',read('transport')+';return roomExchange')(
    net,undefined,{hostname:'localhost'},post);
  const sync=(inputs=[])=>exchange(net,{kind:'sync',round:1,secret:team[2].secret,inputs},new AbortController().signal);
  const initial=await sync();
  const fullBytes=JSON.stringify(wire).length;
  assert(wire.game);assert.equal(initial.game.code,'____');
  initial.game.players.at(-1).x+=40;
  initial.game.players.at(-1).inventory.push({kind:'cell'});
  g.events.push({s:++g.seq,type:'digit',id:team[0].id,value:{slot:0,digit:6}});
  p.shove={x:1,z:0,at:g.elapsed};
  const changed=await sync();
  assert(wire.changes);assert(JSON.stringify(wire).length<fullBytes/2);
  assert(!('members' in wire)&&!('secret' in wire));
  for(const field of ['code','members','id','secret','settings','version'])
    assert.deepEqual(changed[field],initial[field]);
  assert.equal(changed.game.players.at(-1).x,p.x);
  assert.equal(changed.game.players.at(-1).inventory.length,0);
  assert.equal(changed.game.events.some(e=>e.type==='digit'),false);
  assert.equal(changed.game.sequence,'');
  delete p.shove;
  assert(!('shove' in (await sync()).game.players.at(-1)));
  lost=true;
  await assert.rejects(sync([[2,'flash']]),/dropped reply/);
  lost=false;
  const restored=await sync([[2,'flash']]);
  assert(wire.game);assert.equal(restored.game.players.at(-1).torch,false);
  assert.equal(restored.game.players.at(-1).ack,2);
  Object.assign(room,clone(room));
  await sync();assert(wire.changes);
  roomRequest(room,{kind:'leave',secret:team[0].secret},room.tick);
  const smaller=await sync();
  assert.equal(smaller.game.players.length,2);
  assert.deepEqual(smaller.members.map(m=>m.id),team.slice(1).map(m=>m.id));
  assert(wire.game);
});

test('A lost WebSocket response is retried once by HTTP without repeating movement or a flashlight toggle',async()=>{
  const {send,runner,p,advance}=school(2);
  const net={};
  let sent,posts=0;
  const ws=net.ws={readyState:1,close(){this.readyState=3;},send(body){
    sent=body;
    send(runner,'sync',[],JSON.parse(body));
    this.onclose();
  }};
  const post=async(_,request)=>{
    posts++;assert.equal(request.body,sent);
    const data=send(runner,'sync',[],JSON.parse(request.body));
    return {ok:true,json:async()=>data};
  };
  const exchange=Function('network','WebSocket','location','fetch',read('transport')+';return roomExchange')(
    net,undefined,{hostname:'localhost'},post);
  advance(1100);
  const inputs=Array.from({length:11},(_,i)=>[i+2,.1,...sprint]);
  inputs.push([13,'flash']);
  const result=await exchange(net,{kind:'sync',round:1,secret:runner.secret,inputs},new AbortController().signal);
  assert.equal(posts,1);assert.equal(ws.readyState,3);
  assert.equal(result.game.players.at(-1).ack,13);
  assert(Math.abs(p.z-9.465)<1e-6);assert(!p.torch);
});
