const core=require('../src/core.js')();
const assert=require('node:assert/strict');
const players=[{name:'a',id:1,color:0},{name:'b',id:2,color:1}];
const {dist,path,walk,act,prompt,step,overlap}=core;
let g,p;
function walkTo(point,running=true){
  const route=path(p,point,g);
  if(!route.length&&dist(p,point)>1)throw Error('no path to '+JSON.stringify(point));
  for(const wp of route){
    let attempts=0;
    while(dist(p,wp)>.02 && !g.end){
      const angle=Math.atan2(p.x-wp.x,p.z-wp.z);
      const touch=core.doors.findIndex((d,i)=>!g.open[i]&&dist(p,d)<1.64);
      if(touch>=0){
        const door=core.doors[touch];
        p.yaw=Math.atan2(p.x-door.x,p.z-door.z);
        if(prompt(g,p)?.kind==='door')act(g,p,'use');
      }
      const dt=Math.min(.033,dist(p,wp)/5.65);
      walk(g,p,[1,0,angle,0,running?1:0,0],dt);
      step(g,dt);
      assert(!overlap(p,.299));
      if(++attempts>2000)throw Error('stuck '+JSON.stringify([p,wp,prompt(g,p)]));
    }
  }
}
function useAt(o,kind){
  if(g.end)return;
  p.yaw=Math.atan2(p.x-o.x,p.z-o.z);
  const a=prompt(g,p);
  assert.equal(a?.kind,kind,JSON.stringify([p,a,o]));
  act(g,p,'use');
}
function mission(){
  return require('../scripts/mission-check.cjs')(core,g,p,(point,kind,approach)=>{
    walkTo(approach);useAt(point,kind);
  });
}
let win=0,loss=0;
for(let i=0;i<32;i++){
  let seed=i+1;
  g=core.start(players.slice(0,1),()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296});p=g.players[0];
  // Isolate map reachability from the AI; hunt/capture have dedicated tests.
  for(const e of g.enemies)e.rest=1000;
  const tasks=mission();
  tasks.security();
  if(i%2===0)tasks.clues();
  const order=[4,3,2,0,1];
  for(const j of order){
    const o=g.items[j];
    walkTo(o);
    if(core.sites[o.site].caseType!=='tray')useAt(o,'open');
    useAt(o,'take');
    assert(o.taken,'Picked the intended item on seed '+(i+1));
    if(g.end)break;
  }
  if(!g.end){
    if(i%2!==0)tasks.clues();
    tasks.power();
    walkTo({x:0,z:16.68});useAt(core.exit,'exit');
  }
  if(g.end==='won')win++;else if(g.end==='lost')loss++;else throw Error('unfinished');
}
assert.equal(win,32);
console.log({win,loss});
g=core.start(players);p=g.players[0];
for(const e of g.enemies)e.rest=1000;mission().security();
walkTo({x:-13.5,z:13.9});useAt(core.terminal,'monitor');assert.equal(p.cam,0);
act(g,p,'next');assert.equal(p.cam,1);act(g,p,'use');assert.equal(p.cam,-1);
walkTo({x:-18.75,z:11.87});useAt(core.lockers[4],'hide');assert(p.hidden>=0);
act(g,p,'use');assert.equal(p.hidden,-1);
g.enemies[0].rest=0;g.enemies[0].x=p.x;g.enemies[0].z=p.z;step(g,.05);assert.equal(p.hp,'down');
const victim=p;p=g.players[1];walkTo(victim);useAt(victim,'revive');assert.equal(victim.hp,'up');
console.log('rescued, CCTV, hide ok');
