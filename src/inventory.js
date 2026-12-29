// Fixed positions keep every shortcut the same after a handoff or a new find.
const inventoryView=(()=>{
  // Hold point and Euler angles in the glove frame, then dimensions on the ground.
  // The key ring rests between the thumb and fingers. Its teeth face the door.
  const keyPose={hand:[8.9,.45,-.08,.12,1.22,-.13,.53],floor:[1.03,0,.006]};
  const pose={
    director:keyPose,med:keyPose,
    guard:{hand:[6.85,.55,-.03,.12,1.15,-.17,.46],floor:[.88,0,.021]},
    cutter:{hand:[4.55,.09,.75,0,-.18,-.21,-.37],floor:[.82,-PI/2,.055]},
    cell:{hand:[14.2,0,-.42,.09,.93,-.13,.10],floor:[2.1,0,.007]},
    fuse:{hand:[10.7,.12,-.36,0,1.03,-.21,.29],floor:[1.54,0,.007]},
    photo:{hand:[3.05,.11,.44,.03,-.14,.28,.14],floor:[.49,-PI/2,.011]},
    prop:{hand:[9.6,.02,-.18,0,.21,.39,-.08],floor:[1,0,.002]},
    ball:{hand:[11.4,.04,.68,-.32,.19,1.08,-.42]},
    pig:{floor:[.106,0,.115]}
  };
  function handPose(item){
    if(item.kind==='prop'){
      const type=core.finds[item.id].type;
      if(type==='phone'||type==='tape')return [10.4,.08,.54,.38,1.24,.19,-.12];
      if(type==='slipper')return [8,.13,.55,.09,1.05,.34,-.16];
    }
    return pose[item.kind].hand;
  }
  function source(item){
    if(item.kind==='prop')return carryProps.finds[core.finds[item.id].type];
    return item.kind==='photo'?carryProps.photo[item.photo]:carryProps[item.kind];
  }
  function copy(model,hand=false){
    const obj=model.clone();
    obj.visible=true;
    obj.traverse(mesh=>{
      if(!mesh.isMesh)return;
      if(mesh.material.isMeshBasicMaterial){mesh.visible=false;return;}
      if(!hand)return;
      // Light only the viewmodel. A dropped key remains in the room's lighting.
      const geo=mesh.geometry=mesh.geometry.clone();
      const surface=geo.attributes.surface.array;
      for(let j=0;j<surface.length;j++)surface[j]=surface[j]===5?(model===carryProps.ball?15:7):14;
    });
    return obj;
  }
  const grip=part(camera,0,0,0);
  grip.add(pigToy.spareGlove);
  grip.visible=false;
  const handCopies=new Map(),floorCopies=new Map();
  let active=null,lift=0;
  function selected(p){
    if(!p||!core.handsFree(p)||!p.equipped||p.equipped==='pig')return;
    return p.inventory.findLast(o=>o.kind===p.equipped);
  }
  function hand(viewer,t,dt,visible,g){
    const item=visible&&selected(viewer);
    const release=(g.elapsed-(g.ball?.shooter===viewer.id?g.ball.at:viewer.thrown??-1))/.29;
    const follow=visible&&!item&&active&&release>=0&&release<1&&core.handsFree(viewer);
    grip.visible=!!item||follow;
    if(follow){
      handCopies.get(active).visible=false;
      const reach=Math.sin(PI*release);
      const halfH=.186*Math.tan(camera.fov*PI/360);
      grip.position.set(-halfH*(.88-.48*reach),halfH*(-.54+.69*reach-release**3),-.186-.07*reach);
      grip.rotation.z=-.37*reach;
      lift=0;
      return;
    }
    if(!item){lift=0;return;}
    const model=source(item);
    if(active!==model){
      active=model;lift=0;
      for(const obj of handCopies.values())obj.visible=false;
      if(!handCopies.has(model)){
        const [s,x,y,z,rx,ry,rz]=handPose(item),obj=copy(model,true);
        obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'ZXY');
        obj.scale.setScalar(s);
        handCopies.set(model,obj);grip.add(obj);
      }
    }
    handCopies.get(model).visible=true;
    lift=clamp(lift+dt*4.9,0,1);
    const reach=1-(1-lift)**3;
    const depth=.186,halfH=depth*Math.tan(camera.fov*PI/360);
    const sway=.013*Math.sin(walking*.5)*bob;
    const y=-.545+.012*Math.sin(1.81*t)+.019*Math.sin(walking)*bob;
    grip.position.set(halfH*(-.59*Math.min(camera.aspect,1.52)+sway),halfH*(y-.93*(1-reach)),-depth);
    grip.scale.setScalar(halfH*.155*Math.min(1,camera.aspect*1.24));
    grip.rotation.set(.05*Math.cos(t*1.52),.06*Math.sin(walking*.5)*bob,-.42*(1-reach)+.042*Math.sin(t*1.65));
  }
  function carry(avatar,p){
    const item=selected(p);
    if(avatar.equipment)avatar.equipment.visible=false;
    if(!item)return;
    const model=source(item);
    if(avatar.carriedModel!==model){
      avatar.equipment?.removeFromParent();
      avatar.carriedModel=model;
      const obj=avatar.equipment=copy(model);
      avatar.hands[1].add(obj);
      const [s,x,y,z,rx,ry,rz]=handPose(item);
      obj.scale.setScalar(item.kind==='ball'?1:s*.065);
      obj.position.set(-x*.065,-.37+z*.065,-.079-y*.065);
      obj.rotation.set(-1.58+rx,PI+ry,-rz,'XYZ');
    }
    avatar.equipment.visible=true;
    avatar.arms[1].rotation.x=.93;
  }
  function floor(g,time){
    renderFinds(g);
    for(const pool of floorCopies.values()){
      for(let n=0;n<pool.used;n++)pool.list[n].root.visible=false;
      pool.used=0;
    }
    for(const o of g.drops){
      if(dist(camera.position,o)>17)continue;
      const model=source(o.item);
      if(!floorCopies.has(model))floorCopies.set(model,{list:[],used:0});
      const cache=floorCopies.get(model),i=cache.used++;
      const [size,rx,h]=pose[o.item.kind].floor;
      if(!cache.list[i]){
        const root=part(world,0,0,0),obj=copy(model);
        obj.position.set(0,h,0);obj.scale.setScalar(size);
        obj.rotation.set(rx,0,0);
        root.add(obj);
        const w=o.item.kind==='cutter'?.96:.44;
        const shadow=pool(root,0,.006,0,.48,w,.86);
        cache.list.push({root,shadow});
      }
      const {root,shadow}=cache.list[i];root.visible=true;
      if(o.air){
        const {vx,vy,vz,y}=o.air,dt=clamp(time-g.elapsed,0,.065);
        root.position.set(o.x+vx*dt,y+vy*dt-.09,o.z+vz*dt);
        root.rotation.set((time-o.at)*11,o.yaw,(time-o.at)*7);
        shadow.visible=false;continue;
      }
      const f=o.thrown?1:clamp((time-o.at)/core.dropTime,0,1);
      const start=core.floorY({z:o.fromZ})+1.12;
      const end=core.groundY(o)+(o.z>=26?.055:0);
      root.position.set(o.fromX+(o.x-o.fromX)*f,start+(end-start)*f*f,o.fromZ+(o.z-o.fromZ)*f);
      root.rotation.set((1-f)*.61,o.yaw+.21+(1-f)*.81,0,'YXZ');
      shadow.visible=f===1;
    }
  }
  function reset(){
    grip.visible=false;lift=0;
    $('quick').hidden=$('inventory').hidden=true;
  }
  return {hand,carry,floor,reset};
})();

// Small enamel colours match the physical tags. Unfound items stay anonymous.
const inventoryIcons=(()=>{
  const key='<g transform="rotate(-42 16 16)"><circle cx="8" cy="16" r="5"/><path d="M13 16h16m-3 0v5m-5-5v3"/><circle cx="8" cy="16" r="1" fill="currentColor"/></g>';
  const shapes={
    director:key,med:key,guard:key,
    cutter:'<circle cx="16" cy="12" r="2"/><path d="M12 9 15 3v5m5 1-3-6v5M6 28l7-14m13 14-7-14M5 26l3 2m16 0 3-2"/>',
    cell:'<rect x="5" y="6" width="9" height="22" rx="2"/><rect x="18" y="6" width="9" height="22" rx="2"/><path d="M8 3h3m10 0h3M5 15h9m4 0h9M8 10h3m10 0h3"/>',
    fuse:'<g transform="rotate(-32 16 16)"><rect x="6" y="9" width="20" height="14" rx="2"/><path d="M2 14h4v4H2zm24 0h4v4h-4zM10 9v14m12-14v14m-5-11-3 4h4l-3 4"/></g>',
    photo:'<path d="M4 23 2 6l18-3M8 7l21 2-2 21-21-2zM7 22l20 2M9 19l7-6 7 8"/><circle cx="23" cy="14" r="1.5"/>',
    prop:'<path d="M4 13 16 6l12 7-12 7ZM4 13v11l12 6 12-6V13M16 20v10M10 10l12 7v5"/>',
    pig:'<path d="M7 11 5 5q6-1 8 3h6q2-4 8-3l-2 6c9 12-1 17-9 17S-2 23 7 11Z"/><rect x="10" y="16" width="12" height="8" rx="4"/><path d="M10 13h1m10 0h1m-8 7v.5m4-.5v.5"/>'
  };
  return Object.fromEntries(core.slots.map(k=>[k,'<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">'+shapes[k]+'</svg>']));
})();
function drawInventory(g,p){
  const quick=$('quick'),bag=$('inventory');
  const free=core.handsFree(p)&&pin===null&&$('journal').hidden;
  const holding=p.equipped==='ball',aimed=free&&holding&&core.aimingAtHoop(p);
  $('reticle').classList.toggle('onRim',aimed);
  const inspect=p.pig&&g.elapsed-p.pig.at<core.pig.ready;
  const expanded=free&&keys.has('Tab')&&!inspect;
  bag.hidden=!expanded;
  quick.hidden=!free||expanded||inspect||!$('starter').hidden||!$('pigAction').hidden||!$('pigCaption').hidden;
  if(quick.hidden&&bag.hidden)return;
  const node=expanded?bag:quick;
  const counts=core.slots.map(k=>core.amount(p,k));
  const hasBall=!!core.amount(p,'ball');
  const current=p.inventory.findLast(o=>o.kind==='prop');
  const signature=counts.join(',')+':'+p.equipped+':'+hasBall+':'+aimed+':'+current?.id;
  if(node._signature===signature)return;
  node._signature=signature;
  const cells=core.slots.map((kind,i)=>{
    const count=counts[i],active=p.equipped===kind;
    const label=count?(kind==='prop'?core.itemTitle(current):core.itemNames[kind]):'Пусто';
    const number=kind==='cell'?count+'/'+core.cellLimit:count>1?'×'+count:'';
    return '<div class="slot '+kind+(count?' filled':'')+(active?' equipped':'')+'" aria-label="'+(i+1)+' '+label+' '+number+'">'+
      '<b>'+(i+1)+'</b>'+(count?inventoryIcons[kind]:'')+
      (expanded?'<span>'+label+'</span>':'')+(count&&number?'<em>'+number+'</em>':'')+'</div>';
  }).join('');
  const hint={prop:counts[7]>1?'8 · сменить　 ЛКМ / ': 'ЛКМ / ',cell:'ЛКМ · зарядить　 ',pig:'ЛКМ · сжать　 '}[p.equipped];
  const title=holding?'Мяч':p.equipped==='prop'?core.itemTitle(current):p.equipped?core.itemNames[p.equipped]:'Рука свободна';
  const actions=holding?('ЛКМ / R · '+(aimed?'в кольцо':'бросить')+'　 T · убрать　 X · отпустить'):(hint||'')+'Q · бросить　 X · положить';
  node.innerHTML=expanded?
    '<header><b>Инвентарь</b><span>'+(hasBall?'T · Баскетбольный мяч　':'')+counts.filter(Boolean).length+' / 9</span></header><div class="pockets">'+cells+'</div>'+
    '<footer><strong>'+title+'</strong>'+(p.equipped?actions:'1–9 · выбрать предмет')+'</footer>':
    (p.equipped?'<div class="inHand"><strong>'+title+'</strong>　'+actions+'</div>':'')+
    '<div class="pockets">'+cells+'</div>';
}
