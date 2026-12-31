'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const T=require('three');
const core=require('../src/core.js')();
const source=fs.readFileSync(require.resolve('../src/ravil.js'),'utf8');
const parts=fs.readFileSync(require.resolve('../src/materials.js'),'utf8');
const part=Function('T',parts.slice(parts.indexOf('function part('),parts.indexOf('const blur='))+'return part;')(T);

function setup(gl){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(67,1.77,.019,75);
  camera.position.set(0,1.6,16.55);
  const pictures=[0,1,2,3].map(()=>new T.Texture());
  const face=new T.Group();
  face.visible=false;face.add(new T.Mesh(),new T.Sprite());
  const deps={T,gl,scene,camera,part,pool:part,core,pictures,faces:[face],clamp:core.clamp,
    light:{value:1},white:new T.Texture(),vertex:'',fragment:'',behindWall:()=>false,
    expression:{grinMap:{value:pictures[1]}}};
  const ravil=Function(...Object.keys(deps),source+'\nreturn ravil;')(...Object.values(deps));
  const game=core.start([0,1,2].map(color=>({id:color+1,name:'P',color})),()=>.36);
  game.elapsed=1.46;
  game.enemies.forEach((m,i)=>Object.assign(m,{x:(i-1)*2.1,z:11.91,smile:i?0:.8}));
  const actors=scene.children.map(root=>{
    const head=root.children.find(c=>c.isGroup&&c.children.some(o=>o.isMesh));
    const uniforms=head.children.find(c=>c.isMesh).material.uniforms;
    const geo=root.children.find(c=>c.isMesh).geometry;
    return {root,head,uniforms,geo};
  });
  const render=(time,glitch=true,viewer=game.players[0])=>ravil.update(game,viewer,.1,time,{glitch});
  return {game,actors,pictures,camera,render};
}

for(const gl of [true,false]){
  const backend=gl?'WebGL':'software';
  test(backend+' renders three independent, moving rigs without changing the round',()=>{
    const {game,actors,pictures,render}=setup(gl);
    const original=structuredClone(game);
    render(11);
    assert.deepEqual(actors.map(a=>a.root.name),['roots','signal','spider']);
    assert.deepEqual(actors.map(a=>pictures.indexOf(a.uniforms.decal.value)),[0,2,1]);
    assert.deepEqual(actors.map(a=>a.uniforms.smile.value),[.8,0,0]);
    assert.ok(new T.Vector3(0,1,0).applyQuaternion(actors[2].head.quaternion).y<-.95);
    const snapshot=actors.map(({root,head,geo,uniforms})=>{
      assert.ok(root.visible&&head.visible&&uniforms.fault.value.x>0);
      assert.ok(geo.attributes.position.array.every(Number.isFinite));
      if(gl){
        assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count));
        assert.ok(geo.attributes.paint.array.every(Number.isFinite));
      }else{
        assert.equal(geo.userData.ink.length*3,geo.attributes.position.count);
        assert.ok(geo.userData.ink.some(c=>c>0));
      }
      return geo.attributes.position.array.slice();
    });
    render(11.25);
    for(const [i,a] of actors.entries())assert.ok(a.geo.attributes.position.array.some((x,j)=>x!==snapshot[i][j]));
    assert.deepEqual(game,original);
  });
}

test('Portrait cuts use round time across clients and cameras, and respect reduced effects',()=>{
  const a=setup(true),b=setup(false);
  for(const client of [a,b])client.game.elapsed=2.91;
  a.render(10);b.render(240,true,{cam:0});
  const signal=a.actors[1].uniforms;
  assert.equal(signal.decal.value,a.pictures[1]);
  assert.equal(b.actors[1].uniforms.decal.value,b.pictures[1]);
  for(let i=0;i<3;i++)assert.deepEqual(a.actors[i].uniforms.fault.value,b.actors[i].uniforms.fault.value);
  b.render(240,false);
  assert.deepEqual(b.actors.map(x=>b.pictures.indexOf(x.uniforms.decal.value)),[0,2,1]);
  assert.ok(b.actors.every(x=>x.uniforms.fault.value.x===0&&x.root.visible));
  assert.ok(signal.fault.value.x>.5);
  a.game.enemies.length=1;
  a.render(11,true,null);
  assert.deepEqual(a.actors.map(x=>x.root.visible),[true,false,false]);
});

test('Walls, closed leaves and locker backs hide the entire rig, vents and doorways still work',()=>{
  const {game,actors,camera,render}=setup(true),m=game.enemies[0];
  const root=actors[0].root;
  const check=(x,z,cx,cz,expected,viewer=game.players[0])=>{
    Object.assign(m,{x,z});
    camera.position.set(cx,1.6,cz);camera.lookAt(x,1.6,z);
    render(1,true,viewer);
    assert.equal(root.visible,expected,JSON.stringify({x,z,cx,cz}));
  };
  check(-2.5,-11,0,-15.86,false);
  const i=core.doors.findIndex(d=>d.label==='Щитовая');
  check(-26,10.48,-26,9.5,false);
  game.open[i]=true;
  check(-26,10.48,-26,9.5,true);
  game.open[i]=false;
  check(-26,10.48,-26,9.5,false);
  const b=core.lockers[0];
  check(b.x,b.z+2,b.x,b.z+.01,true,{hidden:0});
  check(b.x,b.z-1,b.x,b.z+.01,false,{hidden:0});
  check(b.x,b.z-1,b.x,b.z+1,false);
});

test('Switching views immediately refits tentacles to walls, seats and basement stairs',()=>{
  const {game,actors,camera,render}=setup(true);
  render(1);
  const {root,geo}=actors[0],point=new T.Vector3();
  for(const [x,z,cx,cz] of [[-2.5,-11,-4,-13.1],[-4,-42.25,0,-38.7],[26,21.5,26,17]]){
    Object.assign(game.enemies[0],{x,z});
    camera.position.set(cx,1.6,cz);camera.lookAt(x,core.floorY({z})+1.5,z);
    render(1);root.updateMatrixWorld(true);
    assert.ok(root.visible);
    const nearby=core.solid.concat(core.doorPanels(game)).filter(o=>core.inside({x,z},o,3));
    for(let i=0;i<geo.attributes.position.count;i++){
      point.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(root.matrixWorld);
      assert.ok(point.y>=core.groundY(point)&&point.y<=core.floorY(point)+3.45);
      assert.ok(!nearby.some(o=>core.inside(point,o)));
    }
  }
  camera.rotation.set(0,0,0);
  render(2);
  assert.equal(root.visible,false);
});
