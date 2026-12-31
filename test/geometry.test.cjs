const T=require('three'),fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8');
const parts=read('materials'),main=read('main');
const shapes=Function('T',read('festival')+'\n'+read('mayhem')+'\n'+read('hunters')+'\n'+read('core')+'\n'+parts.slice(parts.indexOf('const scene'),parts.indexOf('function texture'))+
'\nfunction texture(){return new T.Texture()}const white=texture(),mat=new T.MeshBasicMaterial();function material(){return mat}\n'+
parts.slice(parts.indexOf('// Bake each static'))+'\n'+read('school')+'\nbake();const network=null;'+
main.slice(main.indexOf('let exitProgress'),main.indexOf('  renderPickups(g,roomTime);'))+'}\nreturn {core,scene,world,doorModels,noteModels,lockerView,vent,environment};')(T);
const {core,scene,world,doorModels,noteModels,lockerView,vent,environment}=shapes;
const g=core.start([]);
for(const [i,d] of core.doors.entries()){
  g.open[i]=true;g.swings[i]={start:0,dir:d.dir};
}
for(const t of [0,.12,.24,.36,.48]){
  g.elapsed=t;environment(g,t,.1);scene.updateMatrixWorld(true);
  for(const [i,d] of core.doors.entries())for(const {side,moving} of doorModels[i]){
    const hinge=moving.localToWorld(new T.Vector3(0,0,0));
    const handle=moving.localToWorld(new T.Vector3(-side*d.leaf,1.146,0));
    const a=core.doorAngle(g,i);
    assert(Math.abs(hinge.y)<1e-8&&Math.abs(handle.y-1.146)<1e-7);
    assert(Math.abs(hinge.distanceTo(new T.Vector3(d.x,0,d.z))-d.hinge)<1e-7);
    assert(Math.abs((d.vertical?handle.x-d.x:handle.z-d.z)-d.leaf*Math.sin(a))<1e-7);
  }
}
console.log('32 hinges and handles stay at the correct height and angle over five animation samples');
const ray=new T.Raycaster();let probes=0;
const surfaces=[];
function collectSurfaces(object){
  if(noteModels.includes(object))return;
  if(object.isMesh&&object.geometry.attributes.surface)surfaces.push(object);
  object.children.forEach(collectSurfaces);
}
collectSurfaces(world);
assert.equal(noteModels.length,7);
for(const [i,root] of noteModels.entries()){
  const note=core.notes[i];
  for(const a of [-.5,0,.5])for(const b of [-.5,0,.5]){
    const origin=root.localToWorld(new T.Vector3(a*note.w,.08,b*note.d));
    ray.set(origin,new T.Vector3(0,-1,0));ray.far=.081;
    const hit=ray.intersectObjects(surfaces,false)[0];
    assert(hit&&Math.abs(hit.distance-.08)<.0001,JSON.stringify([note.title,a,b,hit?.point,origin]));
  }
}
console.log('All seven pages rest on their furniture at every corner, edge midpoint and centre');
for(const [i,b] of core.lockers.entries()){
  const body=world.children.find(c=>c.isGroup&&c.position.x===b.x&&c.position.z===b.z);
  assert(body);
  for(const side of [-1,1])for(const pan of [-100,0,100])for(const pitch of [-100,0,100]){
    const p={x:b.x+.15*side,hidden:i},pose=lockerView(p,pan,pitch);
    const eye=new T.Vector3(pose.x,pose.y,pose.z);
    const aim=new T.Vector3(0,0,-1).applyEuler(new T.Euler(pose.pitch,pose.yaw,0,'YXZ'));
    ray.set(eye,aim);ray.far=1.5;
    assert.equal(ray.intersectObject(body,true).length,0,'sightline should escape');
    for(const u of [-.32,-.245,0,.235,.31])for(const ly of [-.25,-.097,-.064,-.032,0,.032,.064,.097,.25]){
      const target=new T.Vector3(b.x+side*vent.x+u,vent.height+ly,b.z+b.front*vent.z);
      ray.set(eye,target.sub(eye).normalize());
      const obstructed=!!ray.intersectObject(body,true).length;
      assert.equal(obstructed,!!u||![0,.064,-.064].includes(ly),JSON.stringify({i,pose,side,u,ly}));
      probes++;
    }
  }
}
console.log(probes,'ray tests across all lockers, both compartments and max head rotations; only slot lines pass');
