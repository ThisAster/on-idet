'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../src/core.js')();
const {createRoom,roomRequest}=require('../src/rooms.cjs');
const team=Array.from({length:5},(_,i)=>({id:i+1,name:'P'+(i+1),color:i}));
const rng=value=>()=>((value=(Math.imul(value,1664525)+1013904223)>>>0)/4294967296);
const fresh=(settings={},n=1,seed=1)=>core.start(team.slice(0,n),rng(seed),settings);
const advance=(game,ticks)=>{for(let n=0;n<ticks;n++)core.step(game,.05);};
// Find a legal standing spot aimed at a real interactable, including any
// nearby props, opening doors and competing prompts. No interaction bypass.
function stand(g,p,point,kind,index){
  for(const distance of [1.35,1.05,1.63,.65,.32,1.9,2.1])for(let n=0;n<24;n++){
    const yaw=n*Math.PI/12;
    const x=point.x+Math.sin(yaw)*distance,z=point.z+Math.cos(yaw)*distance;
    if(core.overlap({x,z},.31)||core.doorPanels(g).some(o=>core.inside({x,z},o,.31)))continue;
    const choice=core.prompt(g,{...p,x,z,yaw});
    if(choice?.kind===kind&&(index===undefined||index===choice.index)){
      Object.assign(p,{x,z,yaw});return choice;
    }
  }
  assert.fail('No available '+kind+' '+index+' at '+JSON.stringify(point));
}
function use(g,p,point,kind,index){
  stand(g,p,point,kind,index);core.act(g,p,'use');
}
function take(g,p,o){
  if(core.sites[o.site].caseType!=='tray')use(g,p,o,'open',o.site);
  use(g,p,o,'take',g.items.indexOf(o));
  assert(o.taken);
}
function fixture(d=1,alt=false){
  const room=createRoom(),time=Date.now();
  const host=roomRequest(room,{kind:'create',settings:{d,alt}},time);
  const guest=roomRequest(room,{kind:'join'},time);
  const send=(user,kind='sync',fields={})=>roomRequest(room,{kind,secret:user.secret,version:host.version,
    inputs:[],round:room.round,...fields},time);
  send(guest,'ready',{ready:true});
  send(host,'start');
  return {room,host,guest,send};
}

test('intro freezes simulation, loud input, movement, stamina and power until the last vote',()=>{
  const g=fresh({intro:true,d:3},5),p=g.players[0];
  const start={...p},m={...g.enemy};
  core.talk(g,p,3);core.walk(g,p,[1,0,0,0,1,0],.1);core.act(g,p,'throw');
  advance(g,100);assert.equal(g.elapsed,0);assert.equal(p.voice,0);
  for(const key of ['energy','x','z','bait','stamina'])assert.equal(p[key],start[key],key);
  assert.deepEqual(g.enemy,m);assert.equal(core.prompt(g,p),null);
  for(const q of g.players.slice(1)){core.act(g,q,'skip');core.act(g,q,'skip');}
  assert(g.intro>0);core.act(g,p,'skip');assert.equal(g.intro,0);
  core.step(g,.05);assert(g.elapsed>0&&p.energy<100);
  const solo=fresh({intro:true});advance(solo,600);
  assert.equal(solo.intro,0);assert.equal(solo.elapsed,0);
  const skipped=fresh({intro:true});core.act(skipped,skipped.players[0],'skip');
  assert.equal(skipped.intro,0);assert.deepEqual(skipped.enemy,solo.enemy);
});
test('host options, departed voter, repeat lobby and a fresh round',()=>{
  const {room,send,host,guest}=fixture(3,true);
  assert.equal(room.game.d,3);assert.equal(room.game.needed,3);
  send(host,'sync',{inputs:[[1,'skip']],settings:{d:0,alt:false}});
  assert(room.game.intro>0);assert.equal(room.game.d,3);
  send(guest,'leave');assert.equal(room.game.intro,0);
  Object.assign(room.game,{photos:[0,1,2],found:[0],hasKey:true});
  room.game.players[0].hp='down';
  assert.equal(send(host).game.ending,'lost');
  assert.equal(send(host,'lobby').game,null);
  const second=send(host,'start');
  assert.equal(second.round,2);assert.equal(second.game.intro,30);
  assert.equal(second.game.players[0].skip,false);
  assert.equal(second.game.hasKey,false);assert.deepEqual(second.game.found,[]);assert.deepEqual(second.game.photos,[]);
  assert.deepEqual(second.settings,{d:3,alt:true});
});
test('fresh maps distribute items and start the hunter out of sight at all four difficulties',()=>{
  const starts=new Set();
  for(let seed=1;seed<=80;seed++){
    const d=seed%4,alt=seed%3===0;
    const g=fresh({d,alt},seed%5+1,seed*7919);
    starts.add(g.enemy.x+','+g.enemy.z);
    assert(!core.overlap(g.enemy,.31));
    for(const p of g.players)assert(core.dist(p,g.enemy)>=15&&core.blocked(p,g.enemy,g));
    const fuses=g.items.filter(o=>o.kind==='fuse');
    assert.equal(fuses.length,alt?3:5);
    assert.equal(new Set(fuses.map(o=>core.sites[o.site].group)).size,fuses.length);
    assert.equal(g.items.length,new Set(g.items.map(o=>o.site)).size);
    assert.equal(new Set(g.items.filter(o=>o.kind==='cell').map(o=>core.sites[o.site].group)).size,5);
    assert.equal(g.clues.length,alt?4:0);
    assert.equal(new Set(g.clues.map(c=>c.slot)).size,g.clues.length);
    assert.equal(new Set(g.clues.map(c=>core.zone(c))).size,g.clues.length);
  }
  assert(starts.size>=3);
});
test('equipped batteries, reserve cells, global containers and single pickup',()=>{
  const g=fresh({},2),[one,two]=g.players;
  const box=g.items.find(o=>o.kind==='cell'&&core.sites[o.site].caseType==='box');
  use(g,one,box,'open',box.site);
  assert.equal(g.opened[box.site],0);
  stand(g,two,box,'take',g.items.indexOf(box));
  Object.assign(one,{x:two.x,z:two.z,yaw:two.yaw});
  core.act(g,two,'use');assert(box.taken);assert.equal(two.spares,1);
  assert.notEqual(core.prompt(g,one)?.index,g.items.indexOf(box));
  assert.equal(one.spares,0);
  core.act(g,two,'cell');assert.equal(two.spares,1);
  two.energy=12;two.torch=false;core.act(g,two,'cell');
  assert.equal(two.energy,62);assert.equal(two.spares,0);assert(two.torch);
  const empty=core.sites.findIndex((s,i)=>s.caseType==='drawer'&&!g.items.some(o=>o.site===i));
  use(g,one,core.sites[empty],'open',empty);assert.equal(g.events.at(-1).value,'Пусто');
});
test('blackout interruption, 2 second restoration, global click, fourth fuse and final power',()=>{
  const g=fresh({},2),[p,q]=g.players;
  g.enemy.rest=100;
  g.flickerAt=.1;advance(g,3);assert(g.flicker);
  for(let cycle=0;cycle<3;cycle++){
    g.lightsAt=g.elapsed+.01;
    core.step(g,.05);assert(core.isDark(g));assert.equal(g.flicker,null);
    stand(g,p,core.breaker,'light');
    const hold=frames=>{
      for(let i=0;i<frames;i++){core.walk(g,p,[0,0,p.yaw,0,0,0,1],.05);core.step(g,.05);}
    };
    g.enemy.checkPanel=false;
    hold(25);assert(p.restore>1&&g.lightsOff);
    core.walk(g,p,[0,0,p.yaw,0,0,0,0],.05);core.step(g,.05);
    assert.equal(p.restore,0);assert.equal(g.enemy.checkPanel,false);
    hold(39);assert(g.lightsOff);
    hold(2);assert(!g.lightsOff);assert(g.enemy.checkPanel);
    assert(g.lightsAt-g.elapsed>119&&g.lightsAt-g.elapsed<=240);
  }
  const fuses=g.items.filter(o=>o.kind==='fuse');
  fuses.slice(0,3).forEach(o=>take(g,q,o));
  g.lightsAt=g.elapsed;core.step(g,.05);stand(g,p,core.breaker,'light');
  core.walk(g,p,[0,0,p.yaw,0,0,0,1],.05);core.step(g,.05);assert(p.restore>0);
  take(g,q,fuses[3]);assert.equal(p.restore,0);
  assert.equal(g.lightsAt,0);assert(core.isDark(g));assert.notEqual(core.prompt(g,p)?.kind,'light');
  take(g,q,fuses[4]);use(g,p,core.control,'panel');
  assert(g.power);assert(!core.isDark(g));assert(!g.enemy.checkPanel);
});
test('alternate route can be solved from real prompts across all clue types and difficulties',()=>{
  const variants=new Set();
  for(let seed=1;seed<=24;seed++){
    const g=fresh({alt:true,d:seed%4},1,seed*7919),p=g.players[0];
    assert.equal(new Set(g.clues.map(c=>core.zone(c))).size,4);
    const door=core.doors.findIndex(d=>d.label==='Охрана');
    use(g,p,core.doors[door],'door',door);assert.equal(g.open[door],false);
    use(g,p,core.guardKey,'key');assert(g.hasKey);
    use(g,p,core.doors[door],'door',door);assert(g.open[door]);
    g.items.filter(o=>o.kind==='fuse').forEach(o=>take(g,p,o));
    assert(core.isDark(g));assert.equal(g.count,3);
    use(g,p,core.terminal,'monitor');assert(g.sequenceRead);core.act(g,p,'use');
    const code=[];
    for(const [i,c] of g.clues.entries()){
      variants.add([c.x,c.z].join(','));
      const kind=c.kind===3&&c.x===core.radio.x?'radio':c.kind===3&&c.x===core.terminal.x?'monitor':'clue';
      if(c.kind===2||c.kind===0){
        p.torch=c.kind===2;use(g,p,c,kind,i);
        assert(!g.found.includes(c.slot));core.act(g,p,'flash');
      }
      use(g,p,c,kind,kind==='clue'?i:undefined);
      if(p.cam>=0)core.act(g,p,'use');
      const event=g.events.findLast(e=>e.type==='digit'&&e.value.slot===c.slot);
      assert(event);code[c.slot]=event.value.digit;
    }
    assert.equal(g.found.length,4);assert.equal(code.join(''),g.code);
    assert.equal(p.known.length,g.d<2?4:0);
    stand(g,p,core.control,'panel');
    core.act(g,p,'pin'+(g.code==='1234'?'1235':'1234'));assert(!g.unlocked);
    if(g.d===3)assert(g.enemy.checkPanel);
    core.act(g,p,'pin'+code.join(''));assert(g.unlocked&&!g.power);
    core.act(g,p,'pin'+g.sequence);assert(g.power);
    use(g,p,core.exit,'exit');assert.equal(g.ending,'escape');
  }
  assert.equal(variants.size,12);
});
test('the room server protects personal code digits and keeps the sequence on camera',()=>{
  for(let d=0;d<4;d++){
    const {host,guest,room,send}=fixture(d,true);
    const g=room.game,[a,b]=g.players;
    send(host,'sync',{inputs:[[1,'skip']]});send(guest,'sync',{inputs:[[1,'skip']]});
    const c=g.clues[0];
    stand(g,a,c,'clue',0);
    const own=send(host,'sync',{inputs:[[2,'use']]}).game;
    const partner=send(guest).game;
    assert(own.events.some(e=>e.type==='digit'));
    assert(!partner.events.some(e=>e.type==='digit'));
    assert.equal(own.code[c.slot],d<=1?g.code[c.slot]:'_');
    assert.equal(partner.code[c.slot],d===0?g.code[c.slot]:'_');
    assert.equal(partner.sequence,'');
    g.hasKey=true;g.open[core.doors.findIndex(door=>door.label==='Охрана')]=true;
    stand(g,b,core.terminal,'monitor');
    const monitor=send(guest,'sync',{inputs:[[2,'use']]}).game;
    assert.equal(monitor.sequence,g.sequence);
    assert.equal(send(host).game.sequence,'');
  }
});
test('all four endings respect survivors, seven different photos and the backpack action',()=>{
  for(const [size,saved,photos,pack,ending] of [
    [1,1,0,false,'escape'],[1,1,7,true,'secret'],[1,0,0,false,'lost'],
    [5,5,6,true,'escape'],[5,3,7,false,'left'],[5,3,7,true,'secret'],[5,0,7,true,'lost']
  ]){
    const g=fresh({},size),p=g.players[0];
    for(let i=0;i<photos;i++)use(g,g.players[i%size],core.photosAt[i],'photo',i);
    assert.equal(new Set(g.photos).size,photos);
    if(pack)use(g,p,core.pack,'pack');
    assert.equal(g.secret,pack&&photos===7);
    g.power=true;
    for(let i=0;i<saved;i++){
      assert(!g.end);use(g,g.players[i],core.exit,'exit');
    }
    for(let i=saved;i<size;i++){
      assert(!g.end);
      g.players[i].hp='down';core.finish(g);
    }
    assert.equal(g.ending,ending);assert.equal(g.end,saved?'won':'lost');
    assert.equal(g.players.filter(q=>q.hp==='out').length,saved);
    assert.equal(g.players.filter(q=>q.hp==='dead').length,size-saved);
  }
});
