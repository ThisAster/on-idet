'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const core=require('../src/core.js')();
const team=Array.from({length:5},(_,i)=>({id:i+1,name:'P'+(i+1),color:i}));
const start=n=>core.start(team.slice(0,n),()=>.36);

test('Three hunters independently select, chase and catch three different runners',()=>{
  const g=start(3);
  assert.equal(g.enemies.length,3);
  for(const [i,m] of g.enemies.entries()){
    Object.assign(m,{x:i*15-15,z:8});
    Object.assign(g.players[i],{x:m.x+4,z:8});
  }
  core.step(g,.05);
  assert.deepEqual(g.enemies.map(m=>m.target),[1,2,3]);
  for(let i=0;i<60&&!g.end;i++)core.step(g,.05);
  assert.equal(g.end,'lost');
  assert.deepEqual(g.events.filter(e=>e.type==='caught').map(e=>e.id).sort(),[1,2,3]);
});

test('Flash stuns only the hunters in the beam, each has its own cooldown',()=>{
  const g=start(3),p=g.players[0];
  Object.assign(p,{x:0,z:14,yaw:0,pitch:0});
  for(const [i,m] of g.enemies.entries())Object.assign(m,{x:[-.7,.7,0][i],z:i===2?16:10});
  core.act(g,p,'pulse');
  assert.deepEqual(g.enemies.map(m=>m.rest),[1,1,0]);
  assert.equal(p.energy,75);
  p.pulseReady=0;g.elapsed=2;
  for(const m of g.enemies)Object.assign(m,{rest:0,z:10});
  core.act(g,p,'pulse');
  assert.deepEqual(g.enemies.map(m=>m.rest),[0,0,1]);
});

test('Auditorium aisles can be traversed in either direction without clipping seat backs',()=>{
  const rows=core.seats.filter(s=>s.x>0);
  assert.equal(rows.length,3);
  for(let row=1;row<rows.length;row++){
    const z=(rows[row-1].z+rows[row].z)/2;
    for(const x of [-7,-4,4,7])for(const leaving of [true,false]){
      const g=start(1),m=g.enemies[0],player=g.players[0];
      for(const other of g.enemies.slice(1))other.rest=300;
      const aisle={x,z},centre={x:.05,z:-44.1};
      Object.assign(m,leaving?aisle:centre,{nextTactic:Infinity});
      Object.assign(player,leaving?centre:aisle);
      for(let i=0;i<200&&!g.end;i++){
        core.step(g,.05);
        assert(!core.overlap(m,.27));
      }
      assert.equal(g.end,'lost',JSON.stringify({aisle,leaving,m}));
      assert(g.events.some(e=>e.type==='caught'&&e.id===player.id));
    }
  }
});
