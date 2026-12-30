'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../src/core.js')();
const read=f=>fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8');
const team=Array.from({length:5},(_,i)=>({id:i+1,name:'P'+(i+1),color:i}));
const close=(a,b)=>assert(Math.abs(a-b)<.00001,a+' != '+b);
function client(){
  const clock={time:0,now(){return this.time}};
  const game=core.start(team.slice(0,2),()=>.36);
  const net=Function('core','gameState','performance','window',
    'let network={},queue=[],inputNumber=0;const playing=()=>true,myself=()=>gameState.players[0];\n'+
    read('net')+'\nreturn {command,queue,network,updateJumps,syncJumps};')(core,game,clock,{addEventListener(){}});
  const server=structuredClone(game);
  function packet(ms){
    clock.time=ms;game.players=structuredClone(server.players);
    net.syncJumps(net.network,game,ms);
  }
  function remaining(ms,index=0){
    clock.time=ms;net.updateJumps(net.network,game,ms);
    return game.players[index].jump;
  }
  packet(0);
  return {game,server,packet,remaining,...net};
}

test('Local jump starts immediately and never rewinds on a delayed or duplicate reply',()=>{
  const {server,packet,remaining,command,queue}=client();
  const p=server.players[0];
  command('jump');command('jump');
  assert.equal(queue.length,1);
  close(remaining(0),core.jumpDuration);
  packet(110);close(remaining(110),.42);
  core.act(server,p,'jump');p.ack=1;
  packet(210);close(remaining(210),.32);
  close(core.jumpHeight(remaining(265)),.52);
  p.jump=.28;packet(405);close(remaining(405),.125);
  packet(540);close(remaining(540),0);
  command('jump');assert.equal(queue.length,2);
  p.ack=2;packet(700);close(remaining(700),.37);
  close(remaining(1100),0);
  p.hidden=0;packet(1110);
  command('jump');assert.equal(queue.length,2);
});

test('Remote jump animates between polls, including one fully missed arc',()=>{
  const {server,packet,remaining}=client();
  const p=server.players[1];
  core.act(server,p,'jump');packet(100);
  close(remaining(180,1),.45);
  p.jump=0;packet(490);close(remaining(490,1),.14);
  close(remaining(650,1),0);
  core.act(server,p,'jump');p.jump=0;
  packet(1200);close(remaining(1350,1),.38);
  p.hp='down';packet(1370);close(remaining(1370,1),0);
});

function torches(){
  return Function('T','core',read('torches')+'\nreturn teamLight;')(require('three'),core);
}
test('Teammate beams follow pitch and direction and stop at classroom doors',()=>{
  const light=torches(),g=core.start(team.slice(0,2));
  const [viewer,p]=g.players,d=core.doors[0];
  Object.assign(p,{x:d.x,z:d.z-2,yaw:Math.PI,pitch:.065});
  const update=()=>light.update(g,viewer,1,false);
  const strength=()=>light.power(d.x,1.28,d.z+1,5);
  g.open[0]=false;update();
  assert.equal(light.count.value,1);
  assert.equal(strength(),0);
  assert(light.power(d.x,1.28,d.z-.12,5)>.8);
  g.open[0]=true;update();assert(strength()>.75);
  p.pitch=1.1;update();assert.equal(strength(),0);
  p.pitch=0;p.yaw=0;update();assert.equal(strength(),0);
  p.torch=false;p.yaw=Math.PI;p.pulseUntil=.19;update();assert(strength()>2);
  g.elapsed=.22;update();assert.equal(light.count.value,0);
});
test('Four remote lights can be visible and turn off individually',()=>{
  const light=torches(),g=core.start(team);
  const [viewer,a,b,c,d]=g.players;
  const count=()=>{light.update(g,viewer,.1,false);return light.count.value;};
  assert.equal(count(),4);
  a.hidden=0;assert.equal(count(),3);
  b.energy=0;assert.equal(count(),2);
  c.cam=0;assert.equal(count(),1);
  d.hp='down';assert.equal(count(),0);
  assert.equal(light.power(0,0,11,2),0);
});

test('A snapshot or a turn keeps the shadow map, moving a player or a door invalidates it',()=>{
  const light=torches(),depth=light.uniforms.teamDepth.value;
  const update=g=>{light.update(g,g.players[0],.05,false);return depth.version;};
  const g=core.start(team.slice(0,2));
  g.elapsed=21;g.open[0]=false;
  const initial=update(g);
  g.elapsed+=.1;g.players[1].yaw+=.3;
  assert.equal(update(structuredClone(g)),initial);
  g.players[1].x+=.25;
  const moved=update(g);
  assert(moved>initial);
  g.open[0]=true;g.swings[0]={start:g.elapsed-.12,dir:1};
  const opened=update(g);
  assert(opened>moved);
  g.elapsed+=.13;
  assert(update(g)>opened);
});
