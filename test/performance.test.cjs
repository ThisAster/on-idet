'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const T=require('three');
function part(name,start,end){
  const src=fs.readFileSync(__dirname+'/../src/'+name+'.js','utf8');
  const a=src.indexOf(start),b=src.indexOf(end,a);
  assert(a>=0&&b>a);
  return src.slice(a,b);
}

test('In-game ping uses actual responses and recovers after a stalled connection',()=>{
  const el={hidden:true,dataset:{},textContent:''};
  const show=Function('$',part('ui','function showPing(','function refreshConnection(')+'return showPing;')(
    id=>{assert.equal(id,'ping');return el;});
  const net={last:1,timings:[]};
  show(net,1);
  assert.equal(el.hidden,false);assert.equal(el.textContent,'Пинг —');
  for(const [rtt,level] of [[48.4,'good'],[100,'slow'],[200,'bad']]){
    net.last+=220;
    net.timings.push({rtt,gap:2100});
    show(net,net.last);
    assert.equal(el.dataset.level,level);
    assert.equal(el.textContent,'Пинг '+Math.round(rtt)+' мс');
  }
  show(net,net.last+1560);
  assert.equal(el.textContent,'Нет ответа');
  net.last+=1800;net.timings.push({rtt:62});show(net,net.last);
  assert.equal(el.textContent,'Пинг 62 мс');assert.equal(el.dataset.level,'good');
  show(null,net.last+1);assert(el.hidden);
});

test('Automatic resolution ignores brief drops, menus, hidden tabs and manual quality',()=>{
  for(const gl of [true,false]){
    const sizes=[],options={quality:'auto'},doc={hidden:false};
    const measure=Function('gl','options','document','sizes',
      'let screenName;function resize(){sizes.push(budgets[qualityStep]);}'+
      part('ui','const budgets=','function resize()')+
      'return (fps,state="play",dt=1051)=>{screenName=state;autoQuality(fps,dt)};')(gl,options,doc,sizes);
    measure(10);measure(60);measure(10);measure(10,'main');
    doc.hidden=true;measure(3);measure(4);doc.hidden=false;
    measure(2,'play',5000);measure(10);
    assert.deepEqual(sizes,[]);
    measure(11);assert.deepEqual(sizes,[gl?620000:325000]);
    for(let i=0;i<10;i++)measure(60);
    assert.equal(sizes.at(-1),1160000);
    options.quality='high';
    for(let i=0;i<10;i++)measure(6);
    assert.equal(sizes.length,2);
  }
});

test('Indexed WebGL batches reproduce CPU triangles including UVs, colors and surface types',()=>{
  const code=part('materials','const batches=','function panel(');
  function make(gl){
    const root=new T.Group();
    const {piece,box,bake}=Function('gl','T','const white={},material=()=>new T.MeshBasicMaterial();'+
      code+'return {piece,box,bake};')(gl,T);
    box(root,1,2,3,1,.4,.5,0x3377aa,1);
    piece(root,new T.PlaneGeometry(1,2).toNonIndexed(),2,3,4,0xaabb77,5,[.1,.2,.3]);
    box(root,4,5,6,2,3,4,0xbbaa33,15);
    bake();
    assert.equal(root.children.length,1);
    root.position.set(1,2,3);root.updateMatrixWorld();
    assert.deepEqual(root.children[0].matrixWorld,root.matrixWorld);
    return root.children[0].geometry;
  }
  const cpu=make(false),gpu=make(true);
  assert(!cpu.index);
  assert(gpu.attributes.position.count<cpu.attributes.position.count);
  const flat=gpu.toNonIndexed();
  for(const attr of ['position','normal','uv','paint','surface'])
    assert.deepEqual(flat.attributes[attr].array,cpu.attributes[attr].array);
});

test('Only fully obscured static geometry is culled on either side of solid wall spans',()=>{
  const wall={across:true,plane:0,lo:-3,hi:3};
  const hidden=Function('wallSpans',part('school','function behindWall(','function staticVisibility(')+
    'return behindWall;')([wall]);
  const eye={x:0,y:1.55,z:2};
  const bound={min:{x:-2,y:0,z:-3},max:{x:2,y:3,z:-1}};
  assert(hidden(eye,bound));
  assert(!hidden({...eye,x:9},bound),'visible around the corner');
  assert(!hidden({...eye,z:.06},bound),'eye at the near plane');
  assert(!hidden({...eye,z:-5},bound),'same side of the wall');
  assert(!hidden(eye,{...bound,max:{x:5,y:2,z:-1}}),'part of the batch peeks out');
  assert(!hidden(eye,{...bound,max:{x:2,y:6,z:-1}}),'above the wall');
  const reverse={min:{x:1,y:0,z:-2},max:{x:3,y:3,z:2}};
  wall.across=false;
  assert(hidden({x:-2,y:1.55,z:0},reverse));
  assert(!hidden({x:-2,y:1.55,z:10},reverse));
});
