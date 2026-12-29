// Fixed props keep their mounts. Only lids, drawers and their contents move.
const prints=await Promise.all(photos.map(uri=>new T.TextureLoader().loadAsync(uri)));
// Reuse the exact meshes for shelves, hands and items on the floor.
const carryProps={};
const renderPickups=(()=>{
const zinc=0x9ea5a1,brass=0xb88b41,ink=0x202327,soap=0xd6cbb0;
const cub=(o,x,y,z,w,h,d,c,k=0,a=0)=>box(o,x,y,z,w,h,d,c,k,[0,a,0]);
function paper(o,x,y,z,w,d,tex,ang=0){
  const mount=part(o,x,y,z,ang);
  piece(mount,new T.PlaneGeometry(w,d),0,0,0,0xffffff,5,[-PI/2,0,0],tex);
}
function contact(o,x,y,z,w,d,alpha=.8){
  pool(o,x,y+.0007,z,w*1.52,d*1.65,alpha);
  pool(o,x,y+.0005,z,w*1.22,d*1.28,alpha*.8);
}
function patina(c,w,h){
  for(let i=0;i<4600;i++){
    c.fillStyle=rnd()>.48?'#17170f2a':'#faf2d427';
    c.fillRect(rnd()*w,rnd()*h,rnd()*3+.4,rnd()*4+.45);
  }
  for(let i=0;i<27;i++){
    c.fillStyle='#3b301f22';c.fillRect(rnd()*w,rnd()*h,rnd()*w*.18+.5,rnd()*3+.5);
  }
}
function panelLabel(text,fg,bg){
  return texture(480,128,(c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=fg;c.textAlign='center';
    c.font='bold 80px Arial';c.fillText(text,w/2,93,w-16);patina(c,w,h);
  });
}
function bolt(o,x,y,z,r){
  bar(o,[x,y,z],[x,y+.0018,z],r,zinc,12,10);
  cub(o,x,y+.00185,z,r*1.6,.00025,r*.27,0x35312b,0,rnd()*1.8);
}
const fuseInk=texture(680,295,(c,w,h)=>{
  c.fillStyle='#ded9be';c.fillRect(0,0,w,h);
  c.fillStyle='#e7ae2e';c.fillRect(0,0,205,h);
  c.fillStyle='#1f221d';c.beginPath();c.moveTo(20,217);c.lineTo(99,55);c.lineTo(185,217);c.closePath();c.fill();
  c.fillStyle='#f0bd3d';c.beginPath();c.moveTo(39,205);c.lineTo(99,82);c.lineTo(165,205);c.closePath();c.fill();
  c.fillStyle='#181b1e';c.fill(new Path2D('M103 101 L76 163 101 157 93 198 127 136 101 141 116 101Z'));
  c.font='bold 79px Arial';c.fillText('ПН-2',241,105);
  c.font='bold 103px Arial';c.fillText('100 А',240,223,352);
  c.fillRect(243,122,341,5);c.fillStyle='#8c3424';c.fillRect(613,58,25,170);patina(c,w,h);
});
function fuseBody(o){
  const a=part(o,0,0,0);
  contact(a,0,0,0,.227,.098);
  for(const s of [-1,1]){
    cub(a,s*.099,.036,0,.059,.009,.040,brass,12);
    cub(a,s*.080,.036,0,.013,.018,.048,0x987044,12);
    cub(a,s*.067,.036,0,.025,.072,.077,0x736d5d,12);
    cub(a,s*.067,.073,0,.024,.002,.075,0xb7b4a1,12);
    for(const z of [-.024,.024])bolt(a,s*.068,.074,z,.0056);
    cub(a,s*.051,.036,0,.006,.071,.074,0xa08548,12);
  }
  cub(a,0,.035,0,.111,.067,.071,soap);
  for(const x of [-.039,-.019,0,.019,.039])cub(a,x,.036,0,.007,.063,.078,0xc0bda6);
  cub(a,0,.067,0,.103,.007,.064,0xd4c9a6);
  paper(a,0,.0708,0,.101,.052,fuseInk);
  cub(a,0,.035,.038,.039,.012,.004,0x413b30);
  cub(a,0,.036,.041,.028,.007,.004,0xab351d);
  return a;
}
const batteryInk=texture(480,300,(c,w,h)=>{
  c.fillStyle='#18363e';c.fillRect(0,0,w,h);
  c.fillStyle='#5cb6b1';c.fillRect(0,0,58,h);
  c.fillStyle='#d5ae65';c.fillRect(404,0,76,h);
  c.fillStyle='#fff4d8';c.font='bold 98px Arial';c.fillText('1,5 В',77,176,302);
  c.font='bold 47px Arial';c.fillText('D   •   373',82,233);
  c.fillStyle='#1d211c';c.font='bold 79px Arial';c.fillText('+',415,169);
  patina(c,w,h);
});
function batteryPair(o){
  const a=part(o,0,0,0);
  contact(a,0,0,0,.134,.132);
  cub(a,0,.002,0,.123,.004,.116,0x20444a);
  for(const s of [-1,1]){
    cub(a,s*.06,.009,0,.002,.017,.114,0x418487);
    cub(a,0,.011,s*.057,.122,.021,.002,0x3e8983);
    const cell=part(a,-.002,.0264,.024*s, s===1?.06:-.04);
    contact(cell,0,-.022,0,.115,.041);
    bar(cell,[-.044,0,0],[.046,0,0],.022,0x1d3439,0,36);
    const wrapper=new T.CylinderGeometry(.0221,.0221,.086,44,1,true);
    wrapper.rotateZ(-PI/2);
    wrapper.rotateX(-PI/2);
    const uv=wrapper.attributes.uv,v=wrapper.attributes.position;
    for(let i=0;i<uv.count;i++){
      const th=Math.atan2(v.getZ(i),v.getY(i));
      uv.setXY(i,.5+v.getX(i)/.086,clamp(.5-th/2.56,0,1));
    }
    piece(cell,wrapper,0,0,0,0xffffff,5,[0,0,0],batteryInk);
    for(const e of [-1,1])bar(cell,[e*.043,0,0],[e*.049,0,0],.0224,e>0?0xb37740:zinc,12,36);
    bar(cell,[.049,0,0],[.0501,0,0],.017,0x38332c,0,28);
    bar(cell,[.0501,0,0],[.055,0,0],.0104,zinc,12,32);
  }
  return a;
}

const warning=panelLabel('⚡ 220 В','#211f18','#ddae39');
const label=panelLabel('ОСВЕЩЕНИЕ','#e9dcbf','#242f36');
// This mount shares the front plane of the middle coat. Only the flap
// and the battery pack move when the pocket is searched.
function coatPocket(root){
  const cloth=0x45617a,stitch=0xafa78c;
  const flap=part(root,0,.117,.102),base=part(root,0,0,0);
  box(root,0,-.013,.003,.302,.29,.012,0x263645);
  box(root,0,-.058,.09,.294,.206,.019,cloth);
  box(root,0,-.152,.046,.289,.019,.095,cloth);
  for(const s of [-1,1]){
    box(root,s*.141,-.058,.047,.015,.201,.098,0x364b5c);
    for(let n=0;n<9;n++)box(root,s*.129,.026-n*.019,.101,.003,.011,.002,stitch);
  }
  box(root,0,.036,.101,.298,.013,.008,0x7f8e98);
  box(root,0,.119,.052,.304,.016,.105,cloth);
  box(flap,0,-.069,.003,.309,.145,.016,0x536e80);
  for(let n=-7;n<=7;n++)box(flap,n*.019,-.123,.012,.011,.003,.002,stitch);
  bar(flap,[0,-.091,.011],[0,-.091,.022],.021,brass,12,12);
  base.rotation.x=1.43;
  base.scale.setScalar(.68);
  return {root,base,flap,type:'pocket'};
}
const cases=core.sites.map(s=>{
  const root=part(scene,s.x,core.floorY(s)+s.y,s.z,s.turn),type=s.caseType;
  if(type==='pocket')return coatPocket(root);
  const drawer=type==='drawer',lid=type==='box';
  const base=part(root,0,0,0);
  const flap=part(root,0,.191,-.205);
  const color=drawer?0x7d5533:0x525f5b;
  box(base,0,.018,0,.68,.036,.43,ink);
  for(const sign of [-1,1]){
    box(base,sign*.332,.091,0,.022,.15,.429,color);
    box(base,0,.062,.205*sign,.68,.12,.021,color);
  }
  if(drawer){
    box(root,0,.228,0,.746,.055,.49,0x56372b,4);
    for(const dir of [-1,1])box(root,.36*dir,.104,0,.031,.208,.466,color,4);
    box(base,0,.107,.232,.687,.208,.04,color,4);
    box(base,0,.112,.265,.165,.029,.055,zinc,12);
  }else if(lid){
    box(flap,0,0,.21,.69,.038,.45,color);
    box(flap,0,-.045,.444,.108,.115,.025,brass,12);
    paper(flap,-.117,.02,.174,.26,.084,warning);
    box(flap,0,.043,.31,.23,.04,.046,zinc,12);
    for(const x of [-.26,.26])box(flap,x,0,.214,.027,.049,.46,0x373e40);
  }
  return {root,base,flap,type};
});
const goods={fuse:[],cell:[]};
for(const [kind,count] of [['fuse',5],['cell',12]]){
  for(let i=0;i<count;i++){
    const obj=kind==='fuse'?fuseBody(scene):batteryPair(scene);
    obj.scale.setScalar(kind==='fuse'?1.91:2.73);goods[kind].push(obj);
  }
}
const gallery=core.photosAt.map(({x,z},i)=>{
  const photo=part(scene,x,1.52,z);
  photo.rotation.z=.064*Math.sin(1.9*i);
  box(photo,0,0,0,.63,.69,.014,0xeedbc0);
  panel(photo,0,.032,.009,.566,.541,0,prints[i]);
  panel(photo,0,.032,-.009,.566,.541,PI,prints[i]);
  return photo;
});
const bag=part(scene,core.pack.x,0,core.pack.z);
box(bag,0,.37,0,.535,.698,.34,0x6a3627,4);
box(bag,0,.259,.194,.467,.318,.142,0x985139,4);
box(bag,0,.41,.275,.461,.056,.019,0x291e15);
for(const s of [-1,1]){
  box(bag,s*.104,.752,0,.03,.105,.05,0x452619);
  box(bag,s*.189,.322,-.219,.071,.648,.06,0x643422);
}
box(bag,0,.8,0,.232,.036,.05,0x291e15);
panel(bag,0,.549,.171,.293,.074,0,panelLabel('РАВИЛЬ','#191b1d','#bfb49e'));
// Waxed ochre canvas, a double zipper and two reflective side pockets.
const satchel=part(scene,0,0,0);
const canvasGold=0xc78530,webbing=0x39271f;
contact(satchel,0,0,.015,.64,.41);
garment(satchel,[[.005,.177,.095],[.038,.222,.127],[.315,.223,.118],
  [.44,.191,.116],[.497,.128,.081],[.51,.068,.046]],canvasGold,22,.58,.006,0);
garment(satchel,[[.005,.18,.1],[.036,.227,.131],[.075,.225,.13]],webbing,22,.58,.002,0);
garment(satchel,[[.073,.155,.05,.115],[.093,.186,.079,.114],[.247,.182,.078,.115],
  [.268,.158,.047,.115]],0xe49c39,20,.48,.003,0);
for(const side of [-1,1]){
  const x=.21*side;
  garment(satchel,[[.045,.044,.063,0,x],[.066,.071,.11,0,x],[.251,.065,.101,0,x],
    [.294,.054,.083,0,x]],0xb46326,16,.55,.003,0);
  cub(satchel,x,.218,.106,.096,.033,.01,0xffe6aa);
  bar(satchel,[side*.109,.448,-.084],[side*.151,.212,-.196],.023,webbing);
  bar(satchel,[side*.151,.212,-.196],[side*.18,.069,-.064],.021,webbing);
  bar(satchel,[side*.062,.497,0],[side*.054,.568,0],.014,webbing);
  bar(satchel,[side*.20,.269,.079],[side*.169,.411,.077],.007,webbing);
  bar(satchel,[side*.169,.411,.077],[side*.091,.476,.072],.007,webbing);
  cub(satchel,side*.124,.387,.111,.011,.061,.012,zinc,12);
}
bar(satchel,[-.054,.568,0],[.054,.568,0],.015,webbing);
bar(satchel,[-.092,.476,.072],[.092,.476,.072],.007,webbing);
cub(satchel,0,.228,.196,.31,.012,.008,webbing);
cub(satchel,.11,.203,.203,.018,.052,.009,zinc,12);
cub(satchel,0,.146,.196,.308,.038,.007,0xfceaba);
const badge=texture(176,110,(c,w,h)=>{
  c.fillStyle='#182a36';c.fillRect(0,0,w,h);c.lineWidth=4;c.strokeStyle='#ffdf86';
  c.strokeRect(5,5,w-10,h-10);c.font='bold 82px Arial';c.fillStyle='#ffebb3';
  c.textAlign='center';c.fillText('+2',w/2,84);patina(c,w,h);
});
panel(satchel,0,.344,.124,.164,.1,0,badge);
const switchbox=part(scene,core.breaker.x,1.49,core.breaker.z,PI);
box(switchbox,0,0,0,.579,.799,.15,0x445157);
panel(switchbox,0,.279,.078,.514,.137,0,label);
box(switchbox,0,-.085,.106,.346,.43,.075,0x202221);
const handle=part(switchbox,0,-.09,.168);
box(handle,0,0,.082,.07,.07,.21,zinc,12);
box(handle,0,0,.17,.278,.078,.075,0xc43821);
const powerLed=halo(switchbox,0,.156,.13,.243,.243,0xff3d19,.78);
const key=part(scene,core.guardKey.x,.868,core.guardKey.z,.23);
piece(key,new T.TorusGeometry(.065,.017,7,18),-.104,0,0,brass,12,[PI/2,0,0]);
box(key,.072,0,0,.263,.032,.032,brass,12);
for(const x of [.141,.183])box(key,x,0,.029,.023,.032,.061,brass,12);
paper(key,-.215,.007,0,.188,.09,panelLabel('ОХРАНА','#3a2f1f','#e9d185'));
Object.assign(carryProps,{guard:key,fuse:goods.fuse[0],cell:goods.cell[0],photo:gallery});
const reflection=part(scene,0,0,0);
panel(reflection,0,0,0,1.08,1.33,0,pictures[2],7);
let reflectedUntil=0,reflectedAt=0,lastDigit=0,lastRound=-1;
const nameBoard=part(scene,0,0,0);
const chalk=panelLabel('…','#d7d2b0','#1b352e');
panel(nameBoard,0,0,0,2.1,.42,PI,chalk);
let lastName='';
const hints=Array.from({length:4},(_,i)=>{
  const prop=part(scene,0,0,0);
  if(i===0){
    panel(prop,0,1.54,0,1.09,.335,0,panelLabel('▢  ▢  ▢  ▢','#bac7b8','#324341'));
  }else if(i===1){
    box(prop,0,.002,0,.47,.004,.43,0xf3e7d6);
    paper(prop,0,.0045,0,.4,.32,prints[6]);
  }else if(i===2){
    box(prop,0,1.59,0,1.23,1.48,.06,0x67594c);
    box(prop,0,1.59,.036,1.115,1.36,.018,0x7c9a9e,12);
    for(const dx of [-.24,0,.29])bar(prop,[dx,1.02,.049],[dx+.216,2.1,.049],.007,0xa9b8b8);
  }else{
    box(prop,0,.095,0,.51,.19,.36,0x383c3e);
    box(prop,0,.192,0,.38,.015,.183,0xb7aa86);
    for(const dx of [-.103,.103])bar(prop,[dx,.2,0],[dx,.212,0],.06,ink);
  }
  return prop;
});
return function renderPickups(g,time){
  satchel.visible=g.satchel.owner===null;
  if(satchel.visible){
    satchel.position.set(g.satchel.x,core.groundY(g.satchel)+(g.satchel.z>=26?.055:0),g.satchel.z);
    satchel.rotation.y=g.satchel.turn;
  }
  for(const list of Object.values(goods))for(const item of list)item.visible=false;
  gallery.forEach((photo,i)=>photo.visible=core.photoAvailable(g,i));
  if(g.elapsed<lastRound||!g.elapsed){lastDigit=0;reflectedUntil=0;}
  lastRound=g.elapsed;
  const digit=g.events.findLast(e=>e.type==='digit'&&e.id===myId&&g.clues[e.value.i]?.kind===2);
  if(digit&&digit.s!==lastDigit){
    lastDigit=digit.s;reflectedAt=time+2.2;reflectedUntil=time+3.45;
    const where=g.clues[digit.value.i];
    reflection.position.set(where.x,1.59,where.z+.054);
  }
  reflection.visible=time>=reflectedAt&&time<reflectedUntil;
  nameBoard.visible=g.writing?.until>time;
  if(nameBoard.visible){
    const {x,name}=g.writing;
    nameBoard.position.set(x,1.215,-5.474);
    if(lastName!==name){
      const ctx=chalk.image.getContext('2d');
      ctx.fillStyle='#1b352e';ctx.fillRect(0,0,480,128);
      ctx.font='italic 73px serif';ctx.fillStyle='#d5d7b9';ctx.textAlign='center';
      ctx.fillText(name+'?',245,92,435);patina(ctx,480,128);
      chalk.needsUpdate=true;lastName=name;
    }
  }
  key.visible=!g.hasKey;
  powerLed.visible=core.isDark(g);
  handle.rotation.x=powerLed.visible?.85:-.85;
  hints.forEach((hint,i)=>{
    const at=g.clues[i];
    hint.visible=!!at;
    if(!at)return;
    hint.position.set(at.x,at.y??(i===3&&at.x===core.radio.x?.85:0),at.z);
    if(i===0&&at.z>-20)hint.position.z-=.045;
    hint.rotation.y=i===0&&at.z>-20?PI:0;
    if(i===3&&at.x===core.terminal.x)hint.visible=false;
  });
  cases.forEach(({root,base,flap,type},i)=>{
    root.visible=dist(camera.position,root.position)<25;
    const k=clamp((time-(g.opened[i]??Infinity))/.32,0,1);
    if(type==='pocket'){
      flap.rotation.x=-2.38*k;
      base.position.set(0,-.045+.102*k,.016+.037*k);
    }else{
      flap.rotation.x=-1.87*k;
      base.position.z=type==='drawer'?.34*k:0;
    }
  });
  const next={fuse:0,cell:0};
  for(const o of g.items){
    const c=cases[o.site];
    if(o.taken||!c.root.visible||c.type!=='tray'&&(g.opened[o.site]===undefined||time-g.opened[o.site]<.15))continue;
    const obj=goods[o.kind][next[o.kind]++];
    if(obj.parent!==c.base)c.base.add(obj);
    obj.visible=true;obj.position.set(0,.037,0);obj.rotation.y=.05*Math.sin(o.site);
  }
};
})();
