const core=schoolCore();
const {dist,clamp}=core;
const doorModels=[],exitLeaves=[],pickupModels=[],noteModels=[];
const groups=new Map();
function sector(x,z){
  const key=Math.floor(x/8)+','+Math.floor(z/8);
  if(!groups.has(key))groups.set(key,part(world,0,0,0));
  return groups.get(key);
}
function block(x,y,z,w,h,d,c,kind=0,rot){
  box(sector(x,z),x,y,z,w,h,d,c,kind,rot);
}
function sign(x,y,z,w,h,ang,text,fg='#202020',bg='#eee2c3',lit=false){
  panel(sector(x,z),x,y,z,w,h,ang,plaque(text,fg,bg,512,164,103),lit?7:5);
}
box(world,0,-.08,0,64,.16,36,0xffffff,2);
box(world,0,3.54,0,64,.18,36,0xb7b9aa,3);
function wallModel(x,z,w,d){
  block(x,1.725,z,w,3.45,d,0xffffff,1);
  block(x,.071,z,w+.055,.142,d+.055,0x423629,4);
  block(x,1.425,z,w+.013,.035,d+.013,0x2a3731);
  block(x,3.39,z,w+.095,.123,d+.095,0x9a988a);
}
for(const {x,z,w,d} of core.walls){
  if(z===18&&w===64){
    for(const side of [-1,1])wallModel(side*16.72,z,30.56,d);
    block(0,2.93,18,2.88,1.04,d,0xffffff,1);
  }else wallModel(x,z,w,d);
}
for(const {x,z,w,d,label,vertical,hinge,leaf} of core.doors){
  const len=vertical?d:w;
  const frame=part(world,x,0,z,vertical?PI/2:0);
  box(frame,0,2.964,0,len,.972,.24,0xffffff,1);
  for(const s of [-1,1]){
    box(frame,s*(len/2+.012),1.25,0,.135,2.5,.345,0x553826,4);
    box(frame,s*(len/2+.012),1.25,s*.174,.073,2.5,.038,0xad875d,4);
  }
  box(frame,0,2.492,0,len+.2,.141,.35,0x593d29,4);
  box(frame,0,2.572,0,len+.3,.04,.39,0x826348,4);
  box(frame,0,.009,0,len,.018,.37,0x62554a,4);
  for(const side of [-1,1]){
    const x0=side*(len/2+.62);
    box(frame,x0,1.89,side*.15,1,.34,.062,0x46362a);
    panel(frame,x0,1.89,side*.187,.96,.315,side>0?0:PI,
      plaque(label,'#1b211f','#e3d7ac',512,170,104));
  }
  const leaves=[];
  for(const side of [-1,1]){
    const moving=part(frame,side*hinge,0,0);
    const px=-side*leaf/2;
    box(moving,px,1.219,0,leaf,2.39,.088,0x744a32,4);
    for(const sy of [.61,1.78]){
      box(moving,px,sy,0,leaf-.161,.891,.097,0x382119,4);
      box(moving,px,sy,0,leaf-.204,.842,.111,0x855937,4);
      box(moving,px,sy,0,leaf-.247,.793,.118,0x63412d,4);
    }
    for(const y of [.27,1.13,2.14]){
      bar(frame,[side*hinge,y-.08,0],[side*hinge,y+.08,0],.052,0x93724f);
    }
    const latch=-side*(leaf-.099);
    box(moving,latch,1.105,0,.092,.218,.14,0x614d35);
    for(const face of [-1,1]){
      box(moving,latch,1.146,face*.084,.045,.045,.073,0xc0a276);
      box(moving,latch+side*.079,1.146,face*.122,.195,.035,.038,0xd7b779);
      box(moving,latch,1.047,face*.074,.017,.041,.013,0x201c1a);
    }
    leaves.push({side,moving});
  }
  doorModels.push(leaves);
}
const forest=texture(2048,512,(c,w,h)=>{
  const sky=c.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#0c182d');sky.addColorStop(.63,'#354e70');sky.addColorStop(1,'#17243a');
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  for(let i=0;i<470;i++){
    c.fillStyle='rgba(219,232,255,'+rnd()*.47+')';
    c.fillRect(rnd()*w,rnd()*h,1.2,1.2);
  }
  const moonX=1094,moonY=205;
  const glow=c.createRadialGradient(moonX,moonY,12,moonX,moonY,195);
  glow.addColorStop(0,'#95c9ff77');glow.addColorStop(1,'#76a4e000');
  c.fillStyle=glow;c.fillRect(0,0,w,h);
  c.fillStyle='#cee8ff';c.beginPath();c.arc(moonX,moonY,23,0,PI*2);c.fill();
  function branch(x,y,len,angle,weight,steps){
    const xx=x+len*Math.sin(angle),yy=y-len*Math.cos(angle);
    c.lineWidth=weight;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();
    if(steps>0) {
      branch(xx,yy,len*(.68+.21*rnd()),angle+rnd()*.46-.23,weight*.76,steps-1);
      branch(xx,yy,len*(.5+.34*rnd()),angle+(rnd()>.5?1:-1)*(.32+rnd()*.66),weight*.58,steps-1);
    }
  }
  for(let i=0;i<41;i++){
    c.strokeStyle=i<21?'#1e2d45':'#0a1422';
    branch(rnd()*w,545,65+rnd()*82,rnd()*.49-.23,6+12*rnd(),8);
  }
});

for(let i=-1;i<=1;i++)panel(world,48*i,2.5,-23,48,12,0,forest,7);
for(let x=-30;x<32;x+=4){
  const parent=sector(x,-18);
  block(x,.44,-18,4,.88,.25,0xffffff,1);
  block(x,3.24,-18,4,.42,.25,0xffffff,1);
  for(const sign of [-1,1]){
    block(x+sign*1.785,1.98,-18,.43,2.23,.25,0xffffff,1);
    for(const off of [.51,1.49])block(x+sign*off,1.97,-17.983,.088,2.18,.228,0x846e52,4);
  }
  for(const y of [.94,2.46,3.02])block(x,y,-17.97,3.12,.09,.221,0x978465,4);
  block(x,.869,-17.81,3.3,.091,.54,0xaba181,4);
  for(const y of [.27,.66])bar(parent,[x-2,y,-17.81],[x+2,y,-17.81],.051,0x95816f);
  for(let i=-9;i<=9;i++){
    block(x+i*.12,.43,-17.72,.083,.58,.208,0xa69b85);
    block(x+i*.12,.43,-17.608,.053,.477,.042,0xbcae9c);
  }
  pool(parent,x,.007,-17.66,4.2,1.32,.93);
}
const lamps=[];
for(let z=-16;z<=16;z+=8)for(let x=-30;x<=30;x+=7.5){
  const parent=sector(x,z);
  block(x,3.365,z,.52,.153,1.44,0x666869);
  block(x,3.27,z,.462,.035,1.391,0x92968d);
  for(const offset of [-.126,0,.126])bar(parent,[x+offset,3.229,z-.635],[x+offset,3.229,z+.635],.032,0xd4eaff,8);
  lamps.push(halo(parent,x,3.155,z,2.6,1.87,0xbee3ff,.25));
}
for(const side of [-1,1]){
  const moving=part(world,side*1.375,0,17.92);
  box(moving,-side*.683,1.2,0,1.365,2.4,.136,0x344c50,4);
  box(moving,-side*.683,1.714,-.076,.961,.836,.041,0x0b1621);
  box(moving,-side*.683,1,-.123,1.151,.076,.133,0xacb1ab);
  exitLeaves.push({side,moving});
  block(side*1.45,1.2,17.8,.128,2.4,.221,0x252924);
}
block(0,2.42,17.854,3.01,.082,.32,0x262d30);
block(0,-.071,22,18,.14,8,0x41494e);
panel(world,0,2.3,25.89,48,12,PI,forest,7);
for(const s of [-1,1])panel(world,8*s,2.3,22,24,12,-s*PI/2,forest,7);
sign(0,2.68,17.79,1.28,.421,PI,'ВЫХОД','#fff8e6','#ad1a10',true);
const exitGlow=halo(world,0,2.8,17.54,3.7,3.3,0xff3316,.52);
sign(0,2.49,-17.72,1.45,.49,0,'ВЕСТИБЮЛЬ','#fcdd88','#2b312c',true);
sign(-31.81,2.04,7.99,2.44,.65,PI/2,'ЩИТОВАЯ','#ffdb93','#432820',true);
function cabinet(x,z,w,d,h,color){
  block(x,h/2,z,w,h,d,color,4);
  for(const y of [.065,h-.055])block(x,y,z,w+.04,.07,d+.038,0x402c24,4);
}
// The view and the metalwork share one set of dimensions. The camera sits
// in the half of the locker closest to the player when they got in.
const vent={height:1.602,x:.348,z:.404,width:.379,step:.064,gap:.033,eye:.01};
function lockerView(p,turn,tilt){
  const b=core.lockers[p.hidden],f=b.front;
  const side=p.x<b.x?-1:1,depth=vent.z-vent.eye;
  const pan=clamp(turn,-.19,.19),nod=clamp(tilt,-.057,.057);
  return {
    x:b.x+side*vent.x-f*depth*Math.tan(pan),
    y:vent.height-depth*Math.tan(nod)/Math.cos(pan),
    z:b.z+f*vent.eye,yaw:(f>0?PI:0)+pan,pitch:nod
  };
}
function makeLocker({x,z,w,d,front}){
  const body=part(world,x,0,z,front>0?0:PI);
  const height=2.276;
  box(body,0,height/2,-d/2+.015,w,height,.03,0x293737);
  for(const s of [-1,0,1]){
    box(body,s*(w/2-.016),height/2,0,.032,height,d,0x2a3a3b);
  }
  for(const y of [.033,height-.033])box(body,0,y,0,w,.066,d,0x334549);
  const {height:eye,width,step,gap}=vent;
  const bottom=eye-step-gap/2,top=eye+step+gap/2;
  for(const side of [-1,1]){
    const cx=side*vent.x,halfWidth=.339;
    function sheet(left,right,lo,hi){
      const midX=cx+(left+right)/2,midY=(lo+hi)/2;
      box(body,midX,midY,vent.z,right-left,hi-lo,.026,0x576f70);
      box(body,midX,midY,vent.z-.015,right-left,hi-lo,.005,0x172327);
    }
    sheet(-halfWidth,halfWidth,.06,bottom);
    sheet(-halfWidth,halfWidth,top,height-.06);
    sheet(-halfWidth,-width/2,bottom,top);
    sheet(width/2,halfWidth,bottom,top);
    for(const s of [-1,1]){
      sheet(-width/2,width/2,eye+s*step/2-(step-gap)/2,eye+s*step/2+(step-gap)/2);
      box(body,cx+s*(width/2+.012),eye,.382,.018,.213,.012,0x2c3d3f);
      box(body,cx+s*.284,1.14,.381,.02,2.1,.023,0x202c2e);
      for(const sy of [-1,1]){
        const px=cx+s*.201,py=eye+sy*.094;
        bar(body,[px,py,.37],[px,py,.38],.006,0x586365,0,6);
      }
    }
    for(const j of [-1,0,1]){
      const y=eye+j*step;
      box(body,cx,y+gap/2+.009,.422,width+.01,.013,.028,0x314344,0,[.28,0,0]);
      box(body,cx,y-gap/2-.003,.384,width,.006,.009,0x42565a);
      box(body,cx,y+gap/2+.004,.383,width,.008,.009,0x0b1214);
    }
    box(body,side*.094,1.11,.436,.06,.298,.05,0x213032);
    box(body,side*.094,1.135,.478,.035,.163,.042,0x91a2a3);
    for(const y of [.28,1.96])box(body,side*.669,y,.421,.041,.161,.032,0x324345);
  }
  panel(body,0,1.961,.421,.79,.217,0,plaque('УКРЫТИЕ','#d9ece2','#2c6159',512,145,88),7);
}
for(const prop of core.props){
  const {x,z,w,d,type}=prop;
  const group=sector(x,z);
  pool(group,x,.004,z,w+1.51,d+1.35,.86);
  if(type==='desk'||type==='dining'||type==='bench'||type==='monitor'){
    const height=type==='bench'?.46:.81;
    const depth=type==='desk'?.713:d;
    block(x,height,z,w,.071,depth,type==='dining'?0xc6b68f:0x91603d,4);
    for(const sx of [-1,1])for(const sz of [-1,1]){
      block(x+sx*(w*.5-.103),height*.5,z+sz*(depth*.5-.1),.072,height,.071,0x394443);
    }
    if(type==='desk'){
      for(const sx of [-.53,.53]){
        block(x+sx,.47,z+.55,.52,.04,.49,0x905637,4);
        block(x+sx,.819,z+.72,.52,.224,.057,0x916445,4);
        for(const s of [-1,1])block(x+sx+.183*s,.47,z+.685,.038,.87,.038,0x4a4b41);
      }
      block(x-.46,.866,z,.375,.047,.29,0x456582);
    }
    if(type==='dining')for(const s of [-1,0,1]){
      bar(group,[x+s*.74,.852,z],[x+s*.74,.879,z],.145,0xe6daba);
      block(x+s*.74,.957,z-.398,.109,.195,.107,0x9c9b8c);
    }
    if(type==='monitor'){
      for(const s of [-1,0,1]){
        block(x+s*1.16,1.247,z,1.07,.752,.517,0x181b1a);
        block(x+s*1.16,1.247,z-.271,.926,.556,.017,0x456d64,10);
        sign(x+s*1.16,1.247,z-.282,.716,.221,PI,'КАМ '+(s+2),'#bfdcc8','#2b4542',true);
      }
      sign(x,2.46,17.76,3,.663,PI,'ВИДЕОНАБЛЮДЕНИЕ');
    }
  }else if(type==='board'){
    block(x,1.78,z,w,1.57,d,0x664a31,4);block(x,1.78,z-.142,w-.164,1.39,.05,0x102e28);
    sign(x,1.88,z-.179,2.541,.653,PI,x<-15?'НЕ СМОТРИ':'23 : 47','#d6d5bd','#15342e');
  }else if(type==='locker'){
    makeLocker(prop);
  }else if(type==='books'||type==='archive'){
    const shelf=part(group,x,0,z,type==='archive'?PI/2:0);
    const width=Math.max(w,d);
    for(const sign of [-1,1])box(shelf,sign*width*.5,1.24,0,.116,2.48,1,0x523e2f,4);
    for(let i=0;i<6;i++){
      const y=.112+i*.45;
      box(shelf,0,y,0,width,.079,1,0x785438,4);
      if(i<5)for(let t=.19;t<width-.14;t+=.255){
        const color=type==='archive'?0x9f9070:[0x884735,0x304c52,0xa5825a,0x58613a][Math.floor(rnd()*4)];
        box(shelf,t-width/2,y+.178,0,.24,.247+rnd()*.131,.873,color);
      }
    }
  }else if(type==='electric'){
    cabinet(x,z,w,d,2.42,0x384849);
    for(let i=-2;i<=2;i++){
      block(x+i*.73,1.56,z-.481,.38,.561,.172,0x191f1e);
      block(x+i*.73,1.492,z-.582,.245,.242,.11,0xe25336,10);
    }
    sign(x,2.13,z-.535,1.85,.342,PI,'РУБИЛЬНИК','#202020','#fbd66b',true);
    halo(group,x,1.6,z-.664,4.4,2.9,0xff5414,.35);
  }else if(type==='hoop'){
    block(x,2.4,z,2.52,1.26,.183,0xcbc8aa);
    block(x,2.39,z+.105,.954,.649,.05,0xb04325);
    piece(group,new T.TorusGeometry(.354,.032,5,21),x,2.025,z+.46,0xdc5839,0,[PI/2,0,0]);
    for(const s of [-1,1])block(x+s*9.83,.011,.2,.08,.008,8.48,0xe3e1c8);
    for(const dz of [-4,4.4])block(x,.011,dz,19.74,.008,.075,0xe3e1c8);
    piece(group,new T.RingGeometry(1.61,1.69,39),x,.017,.19,0xe0ddd2,0,[-PI/2,0,0]);
    block(x,.011,.2,.092,.008,8.48,0xe3e1c8);
    piece(group,new T.SphereGeometry(.217,10,7),-15,.218,-3.86,0xd77a32,0);
  }else if(type==='coats'){
    block(x,2.05,z,w,.06,.073,0x808179);
    for(let j=-1.52;j<1.6;j+=.38){
      block(x+j,1.28,z,.348,1.48,.665,[0x30292b,0x464530,0x2b3a56][Math.floor(rnd()*3)]);
    }
  }else if(type==='wires'){
    cabinet(x,z,w,d,2.28,0x425653);
    for(let i=0;i<7;i++)block(x,1.66,z-1.6+i*.52,1.28,.158,.29,0x232420);
  }else if(type==='crate'){
    for(let i=0;i<2;i++){
      block(x,i+.52,z,w-.3*i,.979,d,0x916c49,4);
      for(const sign of [-1,1])block(x+sign*.644,i+.52,z,.103,1,d+.058,0x493629,4);
    }
  }else{
    block(x,.533,z,w,1.066,d,0x89908d);block(x,1.086,z,w+.058,.066,d+.044,0xb8b8b2);
    for(const offset of [-.71,.71])bar(group,[x+offset,1.12,z],[x+offset,1.139,z],.376,0x2f3431);
  }
}
for(let i=0;i<210;i++){
  const x=rnd()*63-31.5,z=rnd()*35-17.5;
  block(x,.014,z,.19,.015,.29,i%5?0xc1bca6:0x37536b,0,[0,rnd()*PI,0]);
}
function model(kind,x,z){
  const root=part(scene,x,0,z);
  if(kind==='note'){
    box(root,0,.8,0,.378,.02,.51,0xffecc0,10,[.41,.2,0]);
    for(let i=-2;i<=2;i++)box(root,.017,.826-i*.025,i*.059,.276,.017,.019,0x523a2a);
  }else{
    const fuse=kind==='fuse';
    const color=fuse?0xffc442:kind==='cell'?0x64efdc:0xdb5440;
    const radius=fuse?.13:.093;
    bar(root,[0,-.195,0],[0,.195,0],radius,color,10);
    for(const s of [-1,1])bar(root,[0,s*.188,0],[0,s*.262,0],radius*1.12,0xb2b5b4);
    if(fuse)for(const s of [-1,1])box(root,0,s*.32,0,.101,.142,.046,0xd49837);
  }
  halo(root,0,kind==='note'?.82:0,0,1.7,1.9,kind==='cell'?0x45ffeb:0xffae33,.48);
  return root;
}
for(let i=0;i<5+core.batteries.length;i++)pickupModels.push(model(i<5?'fuse':'cell',0,0));
for(const [x,z] of core.notes)noteModels.push(model('note',x,z));
const cans=Array.from({length:15},()=>model('can',0,0));
const dust=new Float32Array(1800);
for(let i=0;i<dust.length;i+=3){dust[i]=rnd()*13-6.5;dust[i+1]=rnd()*3.4;dust[i+2]=rnd()*14-7;}
const specks=new T.BufferGeometry();
specks.setAttribute('position',new T.BufferAttribute(dust,3));
const motes=new T.Points(specks,new T.PointsMaterial({color:0xfff0cc,transparent:true,opacity:.27,size:.013,depthWrite:false,blending:T.AdditiveBlending}));
scene.add(motes);
