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
    satchel:'<path d="M12 6V3h8v3M5 26V13a11 8 0 0 1 22 0v13q0 3-3 3H8q-3 0-3-3Z"/><rect x="9" y="17" width="14" height="9" rx="2"/><path d="M12 12h8m-8 9h8"/>',
    ball:'<circle cx="16" cy="16" r="13"/><path d="M7 7l18 18M25 7 7 25M15 3a14 14 0 0 0 14 14M3 15a14 14 0 0 1 14 14"/>',
    note:'<path d="M6 3h15l5 5v21H6ZM20 3v6h6M10 14h12m-12 5h12m-12 5h8"/>',
    clock:'<circle cx="16" cy="17" r="11"/><path d="M6 25 4 29m22-4 2 4M16 11v6l4 2M3 10Q1 2 10 3Zm26 0Q31 2 22 3Z"/>',
    duck:'<path d="M3 17q5 3 10-1a7 7 0 1 1 13-6l4 2-5 3c6 7-1 13-10 13q-13 0-12-11z"/><path d="M10 21q4 5 9-1m2-11h.5"/>',
    phone:'<g transform="rotate(18 16 16)"><rect x="8" y="2" width="16" height="28" rx="5"/><path d="M12 7h8v7h-8zm2 10h4m-6 4h.3m3.7 0h.3m3.7 0h.3M12 25h.3m3.7 0h.3m3.7 0h.3"/></g>',
    slipper:'<path d="M4 21q5-1 10-9c2-5 8-7 12-4 6 6 2 13-5 14l-11 5q-8 1-6-6Zm0 1 12-5m-2-5q7-4 9 9m-12-6q7-3 9 7"/>',
    tape:'<rect x="2" y="6" width="28" height="20" rx="2"/><circle cx="10" cy="15" r="3"/><circle cx="22" cy="15" r="3"/><path d="M7 26l2-4h14l2 4M13 15h6"/>',
    mug:'<path d="M4 9v14q0 5 9 5t9-5V9m0 3h4q4 0 3 5t-7 5"/><ellipse cx="13" cy="9" rx="9" ry="3"/>',
    prop:'<path d="M4 13 16 6l12 7-12 7ZM4 13v11l12 6 12-6V13M16 20v10M10 10l12 7v5"/>',
    pig:'<path d="M7 11 5 5q6-1 8 3h6q2-4 8-3l-2 6c9 12-1 17-9 17S-2 23 7 11Z"/><rect x="10" y="16" width="12" height="8" rx="4"/><path d="M10 13h1m10 0h1m-8 7v.5m4-.5v.5"/>'
  };
  return Object.fromEntries(Object.keys(shapes).map(k=>[k,'<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">'+shapes[k]+'</svg>']));
})();
const findIcon=item=>inventoryIcons[core.finds[item.id].type];
function soundTag(item){
  const level=core.noiseLevel(item);
  const title=['','Тихо','Средне','Громко','Очень громко'][level];
  return '<span class="loudness volume'+level+'"><i><b></b><b></b><b></b><b></b></i>'+title+'</span>';
}
function drawFindWheel(wheel,list,id){
  const signature=list.map(o=>o.id).join(',')+':'+id;
  if(wheel._signature===signature)return;
  wheel._signature=signature;
  const item=list.find(o=>o.id===id);
  const titles={phone:'3310',clock:'Будильник',slipper:'Сменка',tape:'Кассета',duck:'Утка',mug:'Кружка'};
  // Each sector subtends 120 degrees, with the first centred above the reticle.
  const path='M 14.28 48.49 A 100 100 0 0 1 185.72 48.49 L 143.73 73.76 A 51 51 0 0 0 56.27 73.76 Z';
  let arcs='',sectors='';
  for(let i=0;i<core.propLimit;i++){
    const o=list[i],state=!o?'empty':o.id===id?'chosen':'';
    arcs+='<path d="'+path+'" transform="rotate('+i*120+' 100 100)" class="'+state+'"/>';
    const title=o?titles[core.finds[o.id].type]:'Пусто';
    sectors+='<div class="wedge pos'+i+' '+state+'">'+(o?findIcon(o):'')+'<span>'+title+'</span></div>';
  }
  wheel.innerHTML='<div class="dial"><svg viewBox="-3 -3 206 206" class="arcs"><circle cx="100" cy="100" r="102"/>'+
    arcs+'</svg>'+sectors+'<div class="wheelCenter"><div class="tinyTitle">Находки</div><strong>'+core.itemTitle(item)+
    '</strong>'+soundTag(item)+'</div></div><div class="wheelFoot">Выбери мышью или колёсиком<br><strong>Отпусти 8</strong>　Взять в руку</div>';
}
function bagContents(g,p,list,current,title,actions){
  const used=core.loadCount(p),max=core.capacity(g,p),level=core.levels[g.d],boost=core.hasSatchel(g,p);
  let pips='';
  for(let i=0;i<max;i++)pips+='<i class="'+(i<used?'used ':'')+(i>=level.capacity?'extra':'')+'"></i>';
  function slot(kind){
    const count=kind==='note'?p.read.length:core.amount(p,kind);
    const key=kind==='ball'?'T':kind==='note'?'J':core.slotFor(kind);
    const label=({ball:'Мяч',note:'Записки'})[kind]||core.itemNames[kind];
    const stack=kind==='cell'?count+'/'+level.cells:count>1?'×'+count:'';
    return '<div class="packSlot '+kind+(count?' filled':'')+(p.equipped===kind?' equipped':'')+'"><b>'+key+
      '</b>'+inventoryIcons[kind]+'<span>'+label+'</span>'+(stack?'<em>'+stack+'</em>':'')+'</div>';
  }
  const finds=Array.from({length:core.propLimit},(_,i)=>{
    const item=list[i];
    if(!item)return '<div class="findSlot empty">Свободно</div>';
    const active=item===current;
    return '<div class="findSlot'+(active?' equipped':'')+'">'+findIcon(item)+'<div>'+core.itemTitle(item)+
      soundTag(item)+'</div>'+(active?'<b>8</b>':'')+'</div>';
  }).join('');
  return '<header>'+inventoryIcons.satchel+'<b>Инвентарь</b><div class="load '+(used===max?'full':'')+'">'+
    '<div class="pips">'+pips+'</div>'+(used===max?'Заполнено':'Занято')+'　'+used+' / '+max+'</div></header>'+
    '<div class="bagGroup">Снаряжение<span>'+(boost?'Ранец +2　·　U — снять':'Каждая вещь занимает место')+'</span></div>'+
    '<div class="bagGrid gear">'+['cutter','cell','pig','ball'].map(slot).join('')+'</div>'+
    '<div class="bagGroup">Для отвлечения　'+list.length+' / '+core.propLimit+'<span>Зажми 8 для выбора　·　Q — бросить</span></div>'+
    '<div class="bagGrid distractions">'+finds+'</div>'+
    '<div class="bagGroup">Для побега<span>Не занимают места</span></div>'+
    '<div class="bagGrid mission">'+['director','med','guard','fuse','photo','note'].map(slot).join('')+'</div>'+
    '<footer><strong>'+title+'</strong><span>'+(p.equipped?actions:'1–9, T · выбрать предмет')+'</span></footer>';
}
function drawInventory(g,p){
  const quick=$('quick'),bag=$('inventory'),wheel=$('findWheel');
  const free=core.handsFree(p)&&pin===null&&$('journal').hidden;
  const holding=p.equipped==='ball',aimed=free&&holding&&core.aimingAtHoop(p);
  $('reticle').classList.toggle('onRim',aimed);
  const inspect=p.pig&&g.elapsed-p.pig.at<core.pig.ready;
  const selected=findWheel.active();
  setHidden(wheel,!selected);
  const expanded=free&&keys.has('Tab')&&!inspect&&!selected;
  setHidden(bag,!expanded);
  setHidden(quick,!free||expanded||inspect||!!selected||!$('starter').hidden||!$('pigAction').hidden||!$('pigCaption').hidden);
  if(selected){drawFindWheel(wheel,core.carriedFinds(p),selected.id);return;}
  if(quick.hidden&&bag.hidden)return;
  const node=expanded?bag:quick;
  const counts=core.slots.map(k=>core.amount(p,k));
  const current=p.inventory.findLast(o=>o.kind==='prop');
  const signature=[g.d,core.hasSatchel(g,p),core.amount(p,'ball'),counts.join(','),p.equipped,aimed,
    current?.id,p.read.length,expanded?p.inventory.map(o=>o.id).join(','):''].join(':');
  if(node._signature===signature)return;
  node._signature=signature;
  const hint={prop:counts[7]>1?'8 · зажать для выбора　 ':'',cell:'ЛКМ · зарядить　 ',pig:'ЛКМ · сжать　 '}[p.equipped];
  const title=holding?'Мяч':p.equipped==='prop'?core.itemTitle(current):p.equipped?core.itemNames[p.equipped]:'Рука свободна';
  const actions=holding?('ЛКМ / R · '+(aimed?'в кольцо':'бросить')+'　 T · убрать　 X · отпустить'):(hint||'')+'Q · бросить　 X · положить';
  if(expanded){
    node.innerHTML=bagContents(g,p,core.carriedFinds(p),current,title,actions);
    return;
  }
  const cells=core.slots.map((kind,i)=>{
    const count=counts[i],active=p.equipped===kind;
    const label=count?(kind==='prop'?core.itemTitle(current):core.itemNames[kind]):'Пусто';
    const number=kind==='cell'?count+'/'+core.levels[g.d].cells:count>1?'×'+count:'';
    const icon=kind==='prop'&&current?findIcon(current):inventoryIcons[kind];
    return '<div class="slot '+kind+(count?' filled':'')+(active?' equipped':'')+'" aria-label="'+(i+1)+' '+label+' '+number+'">'+
      '<b>'+(i+1)+'</b>'+(count?icon:'')+(count&&number?'<em>'+number+'</em>':'')+'</div>';
  }).join('');
  quick.innerHTML=(p.equipped?'<div class="inHand"><strong>'+title+'</strong>　'+actions+'</div>':'')+
    '<div class="pockets">'+cells+'</div>';
}
