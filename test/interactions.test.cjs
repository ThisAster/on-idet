'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../src/core.js')();
const {createRoom,roomRequest}=require('../src/rooms.cjs');
const team=[{id:1,name:'Нина',color:2},{id:2,name:'Макс',color:3}];

function start(){
  const g=core.start(team,()=>.32,{locks:true});
  for(const e of g.enemies)Object.assign(e,{rest:1000,x:30,z:4});
  return [g,...g.players];
}
function wait(g,t){
  while(t>1e-8){const dt=Math.min(.025,t);core.step(g,dt);t-=dt;}
}
function face(g,p,q,kind,i){
  for(const distance of [1.32,1.66,1,.75,.49])for(let n=0;n<24;n++){
    const yaw=n*Math.PI/12;
    const pos={x:q.x+distance*Math.sin(yaw),z:q.z+distance*Math.cos(yaw),yaw,
      pitch:Math.atan2((q.y??core.floorY(q))+.07-core.floorY(q)-1.595,distance)};
    if(core.overlap(pos,.31)||core.doorPanels(g).some(o=>core.inside(pos,o,.31)))continue;
    const a=core.prompt(g,{...p,...pos});
    if(a?.kind===kind&&(i===undefined||a.index===i)){Object.assign(p,pos);return;}
  }
  assert.fail('Cannot reach '+kind+' '+JSON.stringify(q));
}
function use(g,p,q,kind,i){
  face(g,p,q,kind,i);core.act(g,p,'use');
}
test('Both coat racks have fabric pockets at coat height and can still supply cells',()=>{
  const racks=core.props.filter(o=>o.type==='coats');
  assert.equal(racks.length,2);
  for(const rack of racks){
    const [g,p]=start(),i=core.sites.findIndex(s=>s.x===rack.x&&s.caseType==='pocket'),site=core.sites[i];
    assert.equal(rack.front,site.z);assert(core.inside(site,rack));assert(site.y>.7&&site.y<1.6);
    assert(!g.items.some(q=>q.site===i&&q.kind==='fuse'));
    if(!g.items.some(q=>q.site===i))g.items.push({site:i,kind:'cell',x:site.x,z:site.z,taken:false});
    Object.assign(p,{x:rack.x,z:rack.front-1.32,yaw:Math.PI,pitch:-.39});
    assert.equal(core.prompt(g,p).kind,'open');core.act(g,p,'use');wait(g,.5);
    assert.equal(core.prompt(g,p).kind,'take');core.act(g,p,'use');
    assert.equal(core.amount(p,'cell'),1);
  }
});
test('Four stalls stop movement and sight, open, close from inside, flush once and reopen',()=>{
  assert.equal(core.stalls.length,4);
  for(const [i,s] of core.stalls.entries()){
    const [g,p,q]=start();
    const yaw=s.side*Math.PI/2;
    Object.assign(p,{x:s.x+s.side*1.35,z:s.z,yaw});
    Object.assign(q,{x:s.x-s.side*.62,z:s.z,yaw});
    assert(core.blocked(p,q,g));core.walk(g,p,[1,0,yaw,0,0,0],.48);
    assert((p.x-s.x)*s.side>.3);
    assert.equal(core.prompt(g,p).kind,'stall');
    core.act(g,p,'use');wait(g,.38);assert(g.stalls[i].open);
    assert(!core.blocked(p,q,g));
    core.walk(g,p,[1,0,yaw,0,0,0],.4);assert((p.x-s.x)*s.side<-.45);
    p.yaw=-yaw;core.act(g,p,'use');wait(g,.38);assert(!g.stalls[i].open);
    p.yaw=yaw;p.pitch=-.81;
    assert.equal(core.prompt(g,p).kind,'flush');
    Object.assign(g.enemies[0],{x:-16,z:-43,noise:null});
    core.act(g,p,'use');core.act(g,q,'use');
    assert.equal(g.events.filter(e=>e.type==='flush').length,1);
    assert.equal(g.enemies[0].noise.z,s.z);
    wait(g,4.1);core.act(g,q,'use');assert.equal(g.events.filter(e=>e.type==='flush').length,2);
    p.yaw=-yaw;core.act(g,p,'use');wait(g,.4);
    core.walk(g,p,[1,0,-yaw,0,0,0],.64);
    assert((p.x-s.x)*s.side>.7);
  }
});
test('All 12 finds can be selected, thrown and exchanged in batches of three',()=>{
  const ids=new Set();
  assert.equal(new Set(core.finds.map(o=>o.type)).size,6);
  for(let offset=0;offset<core.finds.length;offset+=3){
    const [g,p,q]=start();
    assert.equal(p.inventory.length,0);
    for(let i=offset;i<offset+3;i++){
      const o=core.finds[i];
      assert(o.y>0?core.props.some(a=>core.inside(o,a)&&a.top===o.y):!core.overlap(o,.13));
      use(g,p,o,'find',i);
      assert.equal(p.inventory.at(-1).id,i);
      assert.notEqual(core.prompt(g,p)?.kind,'find');
      assert.equal(p.equipped,'prop');
    }
    const fourth=(offset+3)%core.finds.length;
    use(g,p,core.finds[fourth],'find',fourth);
    assert(!g.picked[fourth]);assert.equal(p.inventory.length,3);
    core.act(g,p,'nextFind');assert.equal(p.inventory.at(-1).id,offset);
    core.act(g,p,'prevFind');assert.equal(p.inventory.at(-1).id,offset+2);
    core.act(g,p,'find'+(offset+1));
    core.act(g,p,'slot0');core.act(g,p,'throw');assert(!g.drops.length);
    core.act(g,p,'find'+fourth);assert.equal(p.equipped,null);
    core.act(g,p,'slot8');core.act(g,p,'slot8');
    assert.equal(p.inventory.at(-1).id,offset+1);
    for(let i=0;i<3;i++){
      const id=p.inventory.at(-1).id;
      Object.assign(p,{x:0,z:13,yaw:0,pitch:-.12});
      core.act(g,p,'throw');assert(g.drops[0].air);wait(g,1.81);
      assert(!g.drops[0].air);assert(g.drops[0].z<10);
      use(g,q,g.drops[0],'pickup');
      assert.equal(q.inventory.at(-1).id,id);assert(!g.drops.length);ids.add(id);
    }
    assert.equal(q.inventory.length,3);assert(!p.inventory.length);
    use(g,p,core.finds[fourth],'find',fourth);
    Object.assign(p,{x:0,z:13,yaw:0,pitch:-.9});
    core.act(g,p,'drop');wait(g,.5);use(g,q,g.drops[0],'pickup');
    assert.equal(q.inventory.length,3);assert.equal(g.drops[0].item.id,fourth);
  }
  assert.equal(ids.size,12);
  assert.deepEqual(core.finds.slice(0,6).map((_,id)=>core.noiseLevel({kind:'prop',id})),[3,1,2,4,3,3]);
  assert.equal(core.noiseLevel({kind:'prop',id:7}),2);
});
test('A throw attracts a patrolling enemy at landing, never changes a chase or leaves a delayed lure',()=>{
  for(const mode of ['patrol','chase','lostSight','late','final']){
    const [g,p,q]=start();
    use(g,p,core.finds[0],'find');
    Object.assign(p,{x:0,z:14,yaw:0,pitch:0,safe:100});
    q.safe=100;
    const m=g.enemies[0];
    Object.assign(m,{x:0,z:0});
    for(const other of g.enemies.slice(1))Object.assign(other,{x:1,z:2});
    if(mode==='chase'||mode==='late')Object.assign(m,{state:'chase',target:q.id,seen:2});
    if(mode==='lostSight')Object.assign(m,{state:'search',seen:2});
    if(mode==='final')g.power=true;
    core.act(g,p,'throw');wait(g,.14);assert.equal(m.noise,null);
    if(mode==='late')Object.assign(m,{state:'patrol',target:null,seen:0});
    wait(g,1.3);
    assert.equal(g.events.filter(e=>e.type==='drop').length,1);
    for(const other of g.enemies.slice(1)){
      if(mode==='final')assert.equal(other.noise,null);
      else assert.equal(other.noise.z,g.drops[0].z);
    }
    if(mode==='patrol'){
      assert.equal(m.noise.z,g.drops[0].z);
      m.rest=0;wait(g,.16);
      assert(m.z>0);assert.equal(m.state,'search');
    }else{
      assert.equal(m.noise,null);
      if(mode==='chase')assert.equal(m.target,q.id);
    }
  }
});
test('Throwing an equipped quest item cannot lose it through a locked door or undo a wave',()=>{
  for(const kind of ['director','guard','med','cutter','fuse','cell','photo','pig']){
    const [g,p,q]=start(),item={kind};
    if(kind==='photo'){item.photo=4;g.photos.push(4);}
    if(kind==='fuse')g.count=1;
    p.inventory.push(item);Object.assign(p,{equipped:kind,x:-26,z:-36.51,yaw:0,pitch:.6});
    core.act(g,p,'throw');wait(g,2.1);
    const o=g.drops[0];assert(o&&!o.air&&o.z>-38&&!core.overlap(o,.12));
    if(kind==='fuse')assert.equal(core.stage(g),1);
    use(g,q,o,'pickup');assert.deepEqual(q.inventory.at(-1),item);
    if(kind==='fuse')assert.equal(g.count,1);
    if(kind==='photo')assert.deepEqual(g.photos,[4]);
  }
});
test('A shove moves a standing friend, has a cooldown and cannot go through walls or doors',()=>{
  const [g,p,q]=start();
  Object.assign(p,{x:0,z:13,yaw:0});Object.assign(q,{x:0,z:11.86});
  assert.equal(core.pushTarget(g,p),q);core.act(g,p,'push');
  wait(g,.16);assert(core.stumble(q,g.elapsed)>.5);assert(!core.pushTarget(g,p));
  wait(g,.45);assert.equal(q.hp,'up');assert(Math.abs(q.z-10)<.01);assert(!q.shove);
  wait(g,1.12);
  Object.assign(p,{x:-16,z:-37.2});Object.assign(q,{x:-16,z:-38.7});
  assert(!core.pushTarget(g,p));
  Object.assign(p,{z:-36.25});Object.assign(q,{z:-37.29,hp:'down'});
  assert(!core.pushTarget(g,p));q.hp='up';q.hidden=1;assert(!core.pushTarget(g,p));q.hidden=-1;
  core.act(g,p,'push');wait(g,.6);
  assert(q.z>-37.6&&q.z<-37.29);
});
test('A nudge rolls the basketball, shooting from either side scores once, a miss rebounds',()=>{
  const [g,p,q]=start(),b=g.ball;
  Object.assign(p,{x:b.x,z:b.z+.71,yaw:0});
  core.walk(g,p,[1,0,0,0,0,0],.12);assert(b.moving&&b.vz<0);
  const old=b.z;wait(g,.3);assert(b.z<old-.3);
  assert(g.events.some(e=>e.type==='bounce'&&e.value.kind==='kick'));
  use(g,p,g.ball,'ball');assert.equal(g.ball,null);
  assert.equal(core.amount(q,'ball'),0);core.act(g,p,'ball');assert(!p.equipped);
  core.act(g,p,'ball');assert.equal(p.equipped,'ball');
  for(const x of [-16.77,-13.1,-15]){
    const z=0,yaw=Math.atan2(x-core.hoop.x,z-core.hoop.z);
    Object.assign(p,{x,z,yaw,pitch:Math.atan2(.685,core.dist({x,z},core.hoop))});
    assert(core.aimingAtHoop(p));const score=g.baskets;
    core.act(g,p,'shoot');wait(g,5.9);
    assert.equal(g.baskets,score+1);assert(!g.ball.moving);use(g,p,g.ball,'ball');
  }
  Object.assign(p,{x:-15,z:0,yaw:0,pitch:.26});assert(!core.aimingAtHoop(p));
  core.act(g,p,'throw');wait(g,1.3);assert.equal(g.baskets,3);
  assert(g.events.some(e=>e.type==='bounce'&&e.value.kind==='board'));
});
test('Co-op snapshots share the ball, retries do not duplicate it and leaving spills it',()=>{
  const room=createRoom();let now=Date.now();
  const a=roomRequest(room,{kind:'create'},now),b=roomRequest(room,{kind:'join'},now);
  const send=(m,inputs=[],kind='sync')=>roomRequest(room,{secret:m.secret,kind,ready:true,inputs,round:room.round},now);
  send(b,[],'ready');send(a,[],'start');send(a,[[1,'skip']]);send(b,[[1,'skip']]);
  const g=room.game,[p,q]=g.players;for(const e of g.enemies)e.rest=99;
  face(g,p,g.ball,'ball');face(g,q,g.ball,'ball');
  send(a,[[2,'use']]);send(b,[[2,'use']]);
  assert.equal(core.amount(p,'ball')+core.amount(q,'ball'),1);
  const s=send(b);assert(!s.game.ball);assert.equal(s.game.players[0].equipped,'ball');
  Object.assign(p,{x:-15,z:0,yaw:0,pitch:.17});
  send(a,[[3,'shoot']]);send(a,[[3,'shoot']]);
  for(let i=0;i<12;i++){now+=500;send(b);}
  assert.equal(g.baskets,1);face(g,q,g.ball,'ball');send(b,[[3,'use']]);send(b,[],'leave');
  assert.equal(send(a).game.players.length,1);assert(g.ball);
});
test('Leaning changes the line of sight on both corners without moving the feet',()=>{
  for(const side of [-1,1]){
    const [g,p,q]=start();
    Object.assign(p,{x:-3.46*side,z:10.58,yaw:0});
    Object.assign(g.enemies[0],{x:0,z:5,rest:0});q.safe=100;
    const {x,z}=p;
    assert(core.nearCover(g,p));assert(core.blocked(p,g.enemies[0],g));
    const input=[0,side,0,0,0,0,0,1];
    core.walk(g,p,input,.08);
    assert(p.lean*side>0&&p.lean*side<.46);
    core.walk(g,p,input,.16);
    assert.equal(p.x,x);assert.equal(p.z,z);assert.equal(p.steps,0);
    assert(!core.blocked(core.eyes(g,p),g.enemies[0],g));wait(g,.04);assert.equal(g.enemies[0].target,p.id);
    core.walk(g,p,[0,0,0,0,0,0,0,0],.21);
    assert.equal(core.eyes(g,p).lean,0);
    assert(core.blocked(p,g.enemies[0],g));wait(g,.06);assert.equal(g.enemies[0].target,null);
  }
});
test('Leaning stops at a closed door, a wall or a partition and clears on pushing or timeout',()=>{
  const [g,p]=start();
  const attempt=[0,1,Math.PI/2,0,0,0,0,1];
  for(const pos of [{x:-16,z:-37.55},{x:-5,z:10.47},{x:-18.36,z:-45.31}]){
    Object.assign(p,pos);
    core.walk(g,p,attempt,.22);const eye=core.eyes(g,p);
    assert(!core.blocked(p,eye,g));assert(!core.overlap(eye,.13));assert(eye.lean<.4);
  }
  Object.assign(p,{x:0,z:14});core.walk(g,p,attempt,.22);assert.equal(core.eyes(g,p).lean,0);
  Object.assign(p,{x:-3.46,z:10.58});core.walk(g,p,[0,1,0,0,0,0,0,1],.22);assert(p.lean);
  wait(g,.75);assert.equal(p.lean,0);
  core.walk(g,p,[0,1,0,0,0,0,0,1],.22);p.shove={x:1,z:0,at:g.elapsed};assert.equal(core.eyes(g,p).lean,0);
});
test('The server simulates the same peek, with no extra movement for a resent input',()=>{
  const room=createRoom(),time=Date.now();
  const a=roomRequest(room,{kind:'create'},time);
  roomRequest(room,{secret:a.secret,kind:'start'},time);
  const p=room.game.players[0];Object.assign(p,{x:-3.46,z:10.58});
  const m={kind:'sync',secret:a.secret,round:1,inputs:[[1,'skip'],[2,.13,0,1,0,0,0,0,0,1]]};
  const lean=roomRequest(room,m,time).game.players[0].lean;
  assert(lean>.35);assert.equal(roomRequest(room,m,time).game.players[0].lean,lean);
  assert.equal(p.x,-3.46);
});
test('A host or guest can brace while holding forward and the other player sees a stable lean',()=>{
  for(const side of [-1,1]){
    const room=createRoom();let now=room.tick;
    const send=(player,kind,inputs)=>roomRequest(room,{kind,secret:player?.secret,ready:true,round:1,inputs},now);
    const a=send(null,'create'),b=send(null,'join');
    send(b,'ready');send(a,'start');
    send(a,'sync',[[1,'skip']]);send(b,'sync',[[1,'skip']]);
    const actor=side<0?a:b,watcher=actor===a?b:a;
    const p=room.game.players.find(q=>q.id===actor.id);
    const observed=()=>JSON.parse(JSON.stringify(send(watcher,'sync').game.players.find(q=>q.id===actor.id)));
    const x=-3.46*side,z=10.58;
    Object.assign(p,{x,z,yaw:0});
    assert.equal(core.peekSide(room.game,p),side);
    room.members.find(q=>q.id===actor.id).credit=0;
    send(actor,'sync',[[2,.1,1,side,0,0,0,0,0,1]]);
    for(let i=0;i<3;i++){
      const peer=observed();
      assert.equal(peer.lean,.64*side);
      assert.equal(peer.x,x);assert.equal(peer.z,z);
      assert.equal(peer.moving,0);
      now+=420;
    }
    send(actor,'sync',[[3,.02,0,0,0,0,0,0,0,0]]);
    assert.equal(observed().lean,0);
    send(actor,'sync',[[4,.02,1,side,0,0,0,0,0,1]]);
    for(let i=0;i<4;i++){now+=450;observed();}
    assert.equal(observed().lean,0);
  }
});
test('A heard flush leads the hunter around open doors and into any of the four stalls',()=>{
  for(const open of [false,true])for(const [i,s] of core.stalls.entries()){
    const g=core.start([team[0]],()=>.32),p=g.players[0];
    Object.assign(p,{x:s.x-.68*s.side,z:s.z,yaw:s.side*Math.PI/2});
    Object.assign(g.enemies[0],{x:-16,z:-43,rest:0});
    g.stalls[i].open=open;core.act(g,p,'use');wait(g,7.65);
    assert(g.stalls[i].open);assert(g.events.some(e=>e.type==='caught'));
  }
});
test('The cistern has a sustained rush, an audible refill and a quiet tail',()=>{
  const text=require('node:fs').readFileSync(__dirname+'/../src/sound.js','utf8');
  const flush=Function('clamp',text.slice(text.indexOf('function waterRush('),text.indexOf('function flushSound('))+'return waterRush;')(core.clamp);
  for(const rate of [44100,48000]){
    const data=flush(rate);
    const rms=(a,b)=>Math.sqrt(data.slice(a*rate,b*rate).reduce((sum,x)=>sum+x*x,0)/((b-a)*rate));
    assert(data.every(Number.isFinite));assert(rms(.6,1.3)>.1);
    assert(rms(2.7,3.2)>.008);assert(rms(3.76,3.84)<.004);
  }
});
