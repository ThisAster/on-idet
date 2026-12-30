const core=schoolCore();
const {dist,clamp}=core;
const doorModels=[],exitLeaves=[];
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
for(const [x,z,w,d] of [[0,0,64,36],[0,-42,64,16],[-26,-26,4,16],[26,-26,4,16]]){
  box(world,x,-.08,z,w,.16,d,0xffffff,2);
  box(world,x,3.54,z,w,.18,d,0xb7b9aa,3);
}
// Only opaque floor-to-ceiling sections, split at every opening. Glass,
// partial walls, swinging doors and the stairwell never hide a whole batch.
const wallSpans=[];
function wallModel(x,z,w,d){
  const across=w>d,center=across?x:z,extent=Math.max(w,d)/2;
  wallSpans.push({across,plane:across?z:x,lo:center-extent+.02,hi:center+extent-.02});
  block(x,1.725,z,w,3.45,d,0xffffff,1);
  block(x,.071,z,w+.055,.142,d+.055,0x423629,4);
  block(x,1.425,z,w+.013,.035,d+.013,0x2a3731);
  block(x,3.39,z,w+.095,.123,d+.095,0x9a988a);
}
for(const {x,z,w,d} of core.walls){
  if(z===18&&Math.abs(x)<w*.5){
    for(const side of [-1,1]){
      const end=x+side*w*.5;
      wallModel((end+side*1.44)/2,z,Math.abs(end)-1.44,d);
    }
    block(0,2.93,18,2.88,1.04,d,0xffffff,1);
  }else if(z>18){
    const stair=d>w&&z-d/2<26;
    const top=stair?3.45:.41;
    block(x,(top-3.1)/2,z,w,top+3.1,d,0x596668);
    if(!stair)block(x,-1.34,z,w+.023,.14,d+.023,0xb07e35);
  }else if(z===-46&&w>d){
    block(x,1.74,z,w,3.42,d,0x630e21);
    for(let i=0;i<Math.floor(w*4);i++){
      const X=x-w/2+.12+i*.25;
      block(X,1.77,z+.115,.213,3.36,.137,0x951e32,0,[0,.36,0]);
      block(X,.267,z+.185,.216,.047,.05,0xd39849,0,[0,.36,0]);
    }
  }else wallModel(x,z,w,d);
}
function behindWall(eye,{min,max}){
  if(eye.y<=0||eye.y>=3.45)return false;
  for(const {across,plane,lo,hi} of wallSpans){
    const origin=across?eye.z:eye.x,delta=plane-origin;
    if(Math.abs(delta)<.18)continue;
    const a=across?min.z:min.x,b=across?max.z:max.x;
    if(delta>0?a<=plane+.12:b>=plane-.12)continue;
    // Both faces of the bounding box must project strictly inside the
    // same wall. This keeps glimpses through doors and around corners.
    const u=across?eye.x:eye.z,left=(across?min.x:min.z)-u,right=(across?max.x:max.z)-u;
    const f=delta/(a-origin),g=delta/(b-origin),near=Math.max(f,g);
    if(u+Math.min(f*left,g*left)<=lo||u+Math.max(f*right,g*right)>=hi)continue;
    if(eye.y+(min.y-eye.y)*near>.01&&eye.y+(max.y-eye.y)*near<3.44)return true;
  }
  return false;
}
function staticVisibility(){
  const meshes=[];
  // Only direct, baked children of identity sector groups have world
  // coordinates in their vertex buffers. Moving objects keep normal culling.
  for(const group of groups.values())for(const mesh of group.children){
    if(!mesh.geometry?.attributes.surface||mesh.matrixAutoUpdate)continue;
    mesh.geometry.computeBoundingBox();
    meshes.push(mesh);
  }
  const previous=new T.Vector3(Infinity,Infinity,Infinity);
  return eye=>{
    if(previous.equals(eye))return;
    previous.copy(eye);
    for(const mesh of meshes)mesh.visible=!behindWall(eye,mesh.geometry.boundingBox);
  };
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

function buildCourtyard(){
  // Transparent streaks only. The panes, iron supports and sills are
  // visible in both renderers, even on a machine without WebGL.
  const grime=texture(256,192,(ctx,w,h)=>{
    const frost=ctx.createLinearGradient(0,0,0,h);
    frost.addColorStop(0,'#91a7cb42');frost.addColorStop(.34,'#798dad11');
    frost.addColorStop(.8,'#71859e1a');frost.addColorStop(1,'#93a9c662');
    ctx.fillStyle=frost;ctx.fillRect(0,0,w,h);
    for(let i=0;i<180;i++){
      const x=rnd()*w,y=rnd()*h;
      ctx.fillStyle='rgba(173,197,221,'+rnd()*.18+')';
      ctx.fillRect(x,y,.9,rnd()*17);
    }
    for(const dir of [-1,1]){
      let x=dir<0?w:0,y=h;
      for(let j=0;j<7;j++){
        ctx.beginPath();ctx.moveTo(x,y);
        x+=dir*(rnd()*17-4);y-=rnd()*12;
        ctx.lineTo(x,y);ctx.strokeStyle='#c2daf173';ctx.stroke();
      }
    }
  });
  const glass=new T.MeshBasicMaterial({map:grime,transparent:true,side:T.DoubleSide,depthWrite:false});
  const pane=new T.PlaneGeometry(3.35,2.1);
  for(const window of core.panes){
    const {x,z,w,d}=window,across=d>w,len=across?d:w;
    for(let i=2-len/2;i<len/2;i+=4){
      const X=across?x:x+i,Z=across?z+i:z;
      const parent=sector(X,Z);
      function frame(u,y,width,height,depth,col,kind=0){
        if(across)block(X,y,Z+u,depth,height,width,col,kind);
        else block(X+u,y,Z,width,height,depth,col,kind);
      }
      frame(0,.44,4,.88,.25,0xffffff,1);frame(0,3.24,4,.42,.25,0xffffff,1);
      for(const s of [-1,1]){
        frame(s*1.806,1.98,.39,2.23,.25,0xffffff,1);
        frame(s*.56,1.97,.086,2.18,.21,0x765844,4);
        frame(s*1.54,1.97,.15,2.18,.24,0x93724f,4);
      }
      for(const y of [.94,2.46,3.02])frame(0,y,3.12,.09,.221,0x978465,4);
      frame(0,.875,3.3,.092,.64,0xaba181,4);
      const sheet=new T.Mesh(pane,glass);
      sheet.position.set(X,1.98,Z);sheet.rotation.y=across?PI/2:0;parent.add(sheet);
      if(across){
        if(x===-24&&Z===-24){
          const cracked=part(parent,X,1.04,Z);
          box(cracked,-.26,.38,0,.063,1.15,.095,0x876b58,4,[0,0,.61]);
        }
        continue;
      }
      const inside=z===-18?1:-1;
      for(const y of [.27,.66])bar(parent,[X-2,y,z+.17*inside],[X+2,y,z+.17*inside],.05,0x95816f);
      block(X,.4,z+.25*inside,2.12,.53,.17,0x615745);
      for(let j=-7;j<=7;j++)block(X+j*.14,.4,z+.36*inside,.095,.504,.12,0xa69b85);
      pool(parent,X,.007,z+.31*inside,4.2,1.32,.93);
    }
  }
  for(const x of [-36,36])panel(world,x,2.5,-26,45,19,x>0?-PI/2:PI/2,forest,7);
  piece(world,new T.PlaneGeometry(130,92),0,17,-26,0xffffff,7,[PI/2,0,0],forest);
  block(0,-.32,-26,48,.26,16,0x536576);
  block(0,-.18,-26,48,.03,2,0x7d7e78);
  for(const [x,z] of [[-19,-29],[-14,-21],[18,-23],[20,-29],[-9,-30],[12,-29]]){
    const group=sector(x,z);
    const trunk=3+rnd()*2;
    bar(group,[x,-.21,z],[x+.42,trunk,z],.24,0x352f26,4,7,.096);
    for(let i=0;i<10;i++){
      const a=i*2.39,y=trunk*.45+i*.268,b=i%3?.91:1.75;
      const tip=[x+.33+b*Math.sin(a),y+1.2,z+b*Math.cos(a)];
      bar(group,[x+.32,y,z],tip,.062,0x302d28,4,5,.021);
      for(const j of [-.87,.87]){
        bar(group,tip,[tip[0]+Math.sin(a+j),tip[1]+.28+rnd(),tip[2]+Math.cos(a+j)],.026,0x292925,4,4,.007);
      }
    }
  }
  for(const x of [-8,8]){
    for(const z of [-29.7,-22.3]){
      for(const dx of [-1.17,1.17])block(x+dx,.03,z,.128,.52,.56,0x432d24);
      for(let i=0;i<3;i++)block(x,.29,z+.16*i,3,.091,.149,0x735242,4);
    }
  }
  const swing=sector(0,-26);
  for(const side of [-2.4,2.4])for(const offset of [-1.3,1.3]){
    bar(swing,[side,-.2,-26+offset],[side,2.95,-26],.072,0xa24830);
  }
  bar(swing,[-2.55,2.91,-26],[2.55,2.91,-26],.077,0xb56837);
  for(const x of [-1,1]){
    for(const dx of [-.49,.49])bar(swing,[x+dx,2.9,-26],[x+dx,.49+dx*x*.21,-26],.018,0xa69a7f);
    block(x,.49,-26,1.09,.105,.52,0xac713d,4,[0,0,x*.21]);
  }
}
buildCourtyard();
const lamps=[];
for(let z=-48;z<=16;z+=8)for(let x=-30;x<=30;x+=7.5){
  if(z===-24||z===-32||(z===-48&&Math.abs(x)>19)||(x>21&&z===-40))continue;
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
for(const s of [-1,1])panel(world,8*s,2.3,22,8,7,-s*PI/2,forest,7);
sign(0,2.68,17.79,1.28,.421,PI,'ВЫХОД','#fff8e6','#ad1a10',true);
const exitGlow=halo(world,0,2.8,17.54,3.7,3.3,0xff3316,.52);
sign(0,2.67,-17.72,2.52,.47,0,'СТАРЫЙ КОРПУС','#fcdd88','#2b312c');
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
const lockerLeaves=[];
function makeLocker({x,z,w,d,front}){
  const body=part(world,x,0,z,front>0?0:PI);
  const hinges=[];
  lockerLeaves.push(hinges);
  const height=2.276;
  box(body,0,height/2,-d/2+.015,w,height,.03,0x293737);
  for(const s of [-1,0,1]){
    box(body,s*(w/2-.016),height/2,0,.032,height,d,0x2a3a3b);
  }
  for(const y of [.033,height-.033])box(body,0,y,0,w,.066,d,0x334549);
  const {height:eye,width,step,gap}=vent;
  const bottom=eye-step-gap/2,top=eye+step+gap/2;
  for(const side of [-1,1]){
    const pivot=part(body,side*.686,0,vent.z),leaf=part(pivot,-side*.686,0,-vent.z);
    hinges.push({side,pivot});
    const cx=side*vent.x,halfWidth=.339;
    function sheet(left,right,lo,hi){
      const midX=cx+(left+right)/2,midY=(lo+hi)/2;
      box(leaf,midX,midY,vent.z,right-left,hi-lo,.026,0x576f70);
      box(leaf,midX,midY,vent.z-.015,right-left,hi-lo,.005,0x172327);
    }
    sheet(-halfWidth,halfWidth,.06,bottom);
    sheet(-halfWidth,halfWidth,top,height-.06);
    sheet(-halfWidth,-width/2,bottom,top);
    sheet(width/2,halfWidth,bottom,top);
    for(const s of [-1,1]){
      sheet(-width/2,width/2,eye+s*step/2-(step-gap)/2,eye+s*step/2+(step-gap)/2);
      box(leaf,cx+s*(width/2+.012),eye,.382,.018,.213,.012,0x2c3d3f);
      box(leaf,cx+s*.284,1.14,.381,.02,2.1,.023,0x202c2e);
      for(const sy of [-1,1]){
        const px=cx+s*.201,py=eye+sy*.094;
        bar(leaf,[px,py,.37],[px,py,.38],.006,0x586365,0,6);
      }
    }
    for(const j of [-1,0,1]){
      const y=eye+j*step;
      box(leaf,cx,y+gap/2+.009,.422,width+.01,.013,.028,0x314344,0,[.28,0,0]);
      box(leaf,cx,y-gap/2-.003,.384,width,.006,.009,0x42565a);
      box(leaf,cx,y+gap/2+.004,.383,width,.008,.009,0x0b1214);
    }
    box(leaf,side*.094,1.11,.436,.06,.298,.05,0x213032);
    box(leaf,side*.094,1.135,.478,.035,.163,.042,0x91a2a3);
    if(side<0)panel(leaf,cx,1.961,.421,.56,.177,0,plaque('УКРЫТИЕ','#d9ece2','#2c6159',512,145,88),7);
    for(const y of [.28,1.96])box(body,side*.669,y,.421,.041,.161,.032,0x324345);
  }
}
function oldWingProp({type,x,z,w,d,top},group){
  if(type==='cot'){
    for(const side of [-1,1]){
      for(const dx of [-.54,.54])bar(group,[x+dx,.015,z+side*1.35],[x+dx,1.05,z+side*1.35],.037,0x90452d);
      for(const y of [.72,.88,1.035])bar(group,[x-.56,y,z+side*1.35],[x+.56,y,z+side*1.35],.026,0x95573d);
    }
    block(x,.51,z,1.22,.19,2.66,0xe3d8b7);
    block(x,.675,z-.92,.97,.135,.58,0xbba493,0,[0,.06,0]);
    block(x,.625,z+.33,1.26,.084,1.74,0x426159);
    for(const offset of [-.28,-.22,.75])block(x,.672,z+offset,1.25,.012,.027,0x897755);
  }else if(type==='privacy'){
    for(const dx of [-1.4,1.4]){
      block(x+dx,1.1,z,.05,2.2,.06,0x486658);block(x+dx,.05,z,.12,.1,.44,0x486658);
    }
    block(x,2.15,z,2.8,.05,.07,0x486658);
    for(let i=0;i<20;i++)block(x-1.33+i*.14,1.205,z,.17,1.83,.042,i%2?0xa9aea2:0xb8b3a5,0,[0,i%2?.54:-.54,0]);
  }else if(type==='telephone'){
    cabinet(x,z,w,d,top,0x695646);
    block(x,1,z,.48,.18,.4,0x1e1b19);
    bar(group,[x,1.11,z-.09],[x,1.12,z-.09],.144,0xd7b99b);
    for(let i=0;i<10;i++)bar(group,[x+.101*Math.cos(i*.628),1.122,z-.09+.1*Math.sin(i*.628)],[x+.101*Math.cos(i*.628),1.13,z-.09+.1*Math.sin(i*.628)],.024,0x222522,0,6);
    block(x,1.19,z+.1,.56,.089,.092,0x1b1715);
    for(const dx of [-.228,.228])block(x+dx,1.172,z+.1,.14,.139,.174,0x342f2a);
    bar(group,[x-.26,1.17,z+.1],[x-.58,.98,z-.35],.014,0x33231b);
  }else if(type==='partition'){
    block(x,1.21,z,w,2.22,d,0x44655b,4);
    for(const y of [.13,2.31])block(x,y,z,w+.014,.049,d+.014,0x7b877c,12);
    if(w<.1)block(x,1.17,z,.098,2.34,.073,0x2d3e37,12);
  }else if(type==='toilet'){
    // Local +Z points into the room, local -Z towards the rear wall.
    const porcelain=0xd7d5bb,seat=0xdbd6b8;
    const toilet=part(group,x,0,z,x<-16?PI/2:-PI/2);
    const oval=(root,rx,ry,rz,y,z,col)=>piece(root,new T.SphereGeometry(1,20,10).scale(rx,ry,rz),0,y,z,col,0);
    bar(toilet,[0,0,.043],[0,.31,.043],.17,porcelain,12,16,.127);
    box(toilet,0,.303,-.197,.32,.5,.246,porcelain);
    box(toilet,0,.721,-.242,.48,.455,.218,porcelain);
    box(toilet,0,.953,-.242,.496,.047,.237,0xb7b9a2);
    box(toilet,0,.98,-.242,.498,.017,.24,porcelain);
    box(toilet,0,.502,-.14,.385,.046,.16,seat);
    const button=part(toilet,0,.981,-.24);
    bar(button,[0,-.015,0],[0,.031,0],.052,0x898c81,12,16);
    oval(toilet,.225,.21,.286,.368,.087,porcelain);
    oval(toilet,.195,.053,.248,.551,.087,0x665f4e);
    const water=part(toilet,0,.594,.087);
    oval(water,.159,.02,.192,0,0,0x496669);
    piece(toilet,new T.TorusGeometry(.191,.034,8,28).scale(1,1.29,1),0,.573,.087,seat,0,[PI/2,0,0]);
    const swirl=part(water,0,.021,0);
    for(let i=0;i<3;i++)piece(swirl,new T.TorusGeometry(.125-.039*i,.011,4,14,3.8),0,.005*i,0,0xc0d9ce,0,[PI/2,0,i*2.7]);
    const id=core.stalls.findIndex(s=>s.bowl.x===x&&s.bowl.z===z);
    const stall=core.stalls[id],door=part(group,stall.x,0,stall.z+core.leaf/2);
    const width=core.leaf,mid=-width/2;
    box(door,0,1.217,mid,.059,2.074,width-.018,0x628073,4);
    for(const h of [.214,2.22])box(door,0,h,mid,.07,.07,width-.018,0x334a43,12);
    for(const side of [-1,1]){
      const face=part(door,.031*side,0,mid,side*PI/2);
      for(const inset of [-.505,.505])box(face,inset,1.23,0,.077,1.97,.016,0x4a655d,4);
      box(face,side*.4,1.083,.017,.106,.227,.028,0x353d37,12);
      bar(face,[side*.4,1.12,.018],[side*.4,1.12,.095],.034,0xb5a889,12);
      bar(face,[side*.407,1.12,.085],[side*.225,1.12,.085],.022,0xd4c19b,12);
      box(face,side*.4,1.024,.034,.054,.03,.01,0x793f2c);
      if(side===stall.side)panel(face,0,1.77,.008,.227,.156,0,plaque('0'+(id+1),'#29362e','#d1c5a5',256,160,103));
      else{
        const paper=plaque(['ТИШЕ','ОН СЛЫШИТ','НЕ СТУЧИ','ЗДЕСЬ БЫЛ Я'][id],'#432b21','#c3b28b',512,170,70);
        panel(face,0,1.64,.008,.47,.16,0,paper);
      }
    }
    for(const h of [.43,1.92])bar(door,[0,h-.09,0],[0,h+.09,0],.048,0x968264,12);
    stallViews[id]={door,button,water,swirl};
  }else if(type==='basin'){
    block(x,.86,z,w,.16,d,0xd3cfc2);
    for(const dx of [-1,0,1]){
      block(x+dx,.945,z,.65,.022,.565,0x7d8c83);
      bar(group,[x+dx,.02,z],[x+dx,.814,z],.085,0x665342);
      block(x+dx,1.07,z-.338,.05,.242,.051,0x8a855d);
      block(x+dx,1.19,z-.266,.05,.042,.183,0x95816f);
    }
  }else if(type==='seats'){
    for(let j=-4;j<=4;j++){
      const X=x+j*.707,board=j===2&&x>0&&z<-42;
      block(X,.274,z,.32,.53,.42,0x463d38);
      block(X,.498,z,.648,.147,.557,0x712e31,0,[board?1.31:.07,0,0]);
      block(X,.879,z+.267,.646,.719,.141,0x552227,0,[.074,0,0]);
      block(X,1.195,z+.291,.625,.102,.164,0x95513c,4);
      block(X+.335,.726,z,.057,.086,.733,0x724b38,4);
    }
  }else if(type==='costumes'){
    bar(group,[x-w/2,2.2,z],[x+w/2,2.2,z],.033,0x95764a);
    for(const side of [-1,1])block(x+side*w/2,1.1,z,.046,2.2,.045,0x515658);
    for(let i=0;i<8;i++){
      const X=x-1.75+i*.5;
      bar(group,[X,2.2,z],[X,1.96,z],.024,0x9e8d67);
      bar(group,[X,.32+rnd()*.41,z],[X,2,z],.303,[0x48566b,0x652535,0x382a2f,0x946749][i%4],0,6,.162);
    }
  }else if(type==='radio'){
    cabinet(x,z,w,d,.887,0x71472e);
    for(let i=-1;i<=1;i++){
      const X=x+i*1.36;
      block(X,1.23,z-.18,1.21,.68,.56,0x263336);
      for(const dx of [-.29,.29]){
        const A=X+dx;
        bar(group,[A,1.311,z+.09],[A,1.311,z+.168],.232,0x838579,0,16);
        bar(group,[A,1.311,z+.168],[A,1.311,z+.185],.091,0x272b27);
        for(let j=0;j<3;j++){
          const xx=A+.157*Math.sin(j*PI*2/3),yy=1.311+.157*Math.cos(j*PI*2/3);
          bar(group,[xx,yy,z+.169],[xx,yy,z+.177],.05,0x21242a);
        }
      }
      block(X,.957,z+.32,1.23,.14,.39,0x4f5655);
      for(let j=0;j<6;j++)block(X-.473+j*.185,1.035,z+.4,.118,.043,.12,j?0xb5b7a3:0xa93220);
    }
    bar(group,[x-.66,1,z+.41],[x-.66,1.447,z+.525],.021,0x272326);
    bar(group,[x-.66,1.42,z+.535],[x-.66,1.55,z+.535],.066,0x201e1d);
  }else if(type==='darkroom'){
    cabinet(x,z,w,d,1,0x435250);
    for(let i=-1;i<=1;i++){
      block(x,1.085,z+i*1.27,1.024,.16,.959,0xc7c0a3);
      block(x,1.168,z+i*1.27,.91,.016,.85,0x372522);
    }
  }else if(type==='display'){
    cabinet(x,z,w,d,1.64,0x5d4834);
    for(let j=-3;j<=3;j++){
      block(x+j*.5,1.235,z-d*.5,.41,.62,.016,0x2d2723);
      block(x+j*.5,1.235,z-d*.51,.32,.53,.03,0x996c49);
    }
  }else if(type==='tank'){
    bar(group,[x,-2.962,z],[x,-.12,z],1.175,0x42494a,0,18);
    for(const y of [-2.49,-1.56,-.44])bar(group,[x,y,z],[x,y+.131,z],1.208,0x9c5339,0,18);
    for(const y of [-2.79,-.205])bar(group,[x,y,z-1],[x,y,z-1.47],.163,0x794836,0,12);
    bar(group,[x,-2.78,z-1.47],[x,-.205,z-1.47],.118,0x915a38);
    piece(group,new T.TorusGeometry(.24,.029,5,14),x,-1.85,z-1.63,0xbd301d,0);
    for(let i=0;i<3;i++)block(x,-1.85,z-1.63,.466,.033,.036,0xcb331e,0,[0,0,i*PI/3]);
  }
}
const basketNet=part(world,core.hoop.x,core.hoop.y,core.hoop.z);
function gymBasket(group){
  const {x,y,z,board:b,r,tube}=core.hoop;
  const face=b.z+b.d/2;
  // Two struts hold a weathered backboard off the end wall.
  for(const s of [-1,1]){
    block(x+s*.677,b.y,b.z-.17,.078,.9,.29,0x353934,12);
    bar(group,[x+s*.678,b.y-.34,b.z-.26],[x+s*.678,b.y+.27,b.z],.031,0x5e6257,12);
  }
  block(x,b.y,b.z,b.w,b.h,b.d,0xdedbc3,4);
  for(const s of [-1,1]){
    block(x,b.y+s*.548,face+.004,1.81,.046,.01,0x383c37);
    block(x+s*.884,b.y,face+.004,.046,1.1,.01,0x383c37);
    block(x+s*.365,y+.221,face+.006,.048,.5,.014,0xa9341d);
    block(x,y+.221+s*.23,face+.006,.766,.046,.014,0xa9341d);
    bar(group,[x+s*.074,y-.135,face],[x+s*.18,y-.009,z-.24],.015,0x983722,12);
    for(const dy of [-.445,.445])bar(group,[x+s*.777,b.y+dy,face],[x+s*.777,b.y+dy,face+.02],.021,0x645443,12);
  }
  block(x,y-.05,face+.027,.212,.233,.061,0x803520,12);
  block(x,y,face+.11,.167,.036,.2,0xa33e21,12);
  piece(group,new T.TorusGeometry(r,tube,9,48),x,y,z,0xf15b26,12,[PI/2,0,0]);
  // Knotted cords taper into an open net. The rim stays fixed during a swish.
  const knot=(i,row)=>{
    const angle=(i+(row%2)*.5)*PI/6;
    const radius=[r,.27,.22,.187,.178,.188][row];
    return [Math.sin(angle)*radius,-.092*row-.014,Math.cos(angle)*radius];
  };
  for(let i=0;i<12;i++){
    for(let row=0;row<5;row++)for(const j of [i,i+(row%2?1:-1)])
      bar(basketNet,knot(i,row),knot(j,row+1),.0056,0xe5dfbe,0,4);
    bar(basketNet,knot(i,5),knot(i+1,5),.004,0xcac7aa,0,4);
  }
}
const stallViews=[];
for(const prop of core.props){
  const {x,z,w,d,type}=prop;
  const group=sector(x,z);
  pool(group,x,.004+core.floorY(prop),z,w+1.51,d+1.35,.86);
  if(type==='drawers'){
    const desk=part(group,x,0,z,prop.turn||0),h=prop.top;
    const paint=z<0?0x415659:z>8?0x59645f:0x684633;
    box(desk,0,h*.5-.025,0,w-.07,h-.05,d-.08,paint,4);
    box(desk,0,h-.031,0,w,.062,d,0x916a45,4);
    box(desk,0,.048,0,w-.045,.096,d-.04,0x392e24,4);
    for(const y of [.215,.457,.699]){
      box(desk,0,y,d*.5-.034,w-.135,.221,.042,paint,4);
      for(const sx of [-.112,.112])bar(desk,[sx,y,d*.5-.02],[sx,y,d*.5+.042],.012,0x80776a,12);
      bar(desk,[-.127,y,d*.5+.042],[.127,y,d*.5+.042],.016,0xad9a77,12);
      const tx=-w*.32;
      box(desk,tx,y,d*.5-.009,.208,.081,.013,0x99805d,12);
      box(desk,tx,y,d*.5,.17,.054,.007,0xded1ae);
    }
    const offset=(x<-20?1:-1)*(w*.5-.24);
    for(let i=0;i<3;i++){
      const folder=part(desk,offset,h+i*.04,-.05,-.13+i*.097);
      box(folder,0,.02,0,.345,.04,.45,[0x4c4940,0x63402f,0x3e5653][i],4);
      box(folder,0,.02,.224,.331,.028,.004,0xbcb096);
    }
  }else if((z<-18||z>18)&&type!=='locker'){
    oldWingProp(prop,group);
  }else if(type==='desk'||type==='dining'||type==='bench'||type==='monitor'){
    const height=prop.top-.0355;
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
      if(s===0&&core.sites.some(q=>q.x===x&&q.z===z))continue;
      bar(group,[x+s*.74,.852,z],[x+s*.74,.879,z],.145,0xe6daba);
      block(x+s*.74,.957,z-.398,.109,.195,.107,0x9c9b8c);
    }
    if(type==='monitor'){
      for(const s of [-1,0,1]){
        const cx=x+s*1.16,cz=z+.24;
        block(cx,prop.top+.013,cz,.68,.026,.41,0x191d1b);
        block(cx,1.247,cz,1.07,.752,.517,0x181b1a);
        block(cx,1.247,cz-.271,.926,.556,.017,0x456d64,10);
        sign(cx,1.247,cz-.282,.716,.221,PI,'КАМ '+(s+2),'#bfdcc8','#2b4542',true);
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
    gymBasket(group);
    for(const s of [-1,1])block(x+s*9.83,.011,.2,.08,.008,8.48,0xe3e1c8);
    for(const dz of [-4,4.4])block(x,.011,dz,19.74,.008,.075,0xe3e1c8);
    piece(group,new T.RingGeometry(1.61,1.69,39),x,.017,.19,0xe0ddd2,0,[-PI/2,0,0]);
    block(x,.011,.2,.092,.008,8.48,0xe3e1c8);
  }else if(type==='coats'){
    const rail=part(group,x,0,z,PI);
    const front=z-prop.front;
    for(const s of [-1,1]){
      const end=s*(w/2-.055);
      box(rail,end,.042,0,.1,.084,.81,0x3c453f,12);
      bar(rail,[end,.04,0],[end,2.12,0],.035,0x606962,12);
    }
    bar(rail,[-w/2,2.08,0],[w/2,2.08,0],.032,0x878278,12);
    const fabric=[0x392c2a,0x595334,0x373f42,0x385569,0x624737,0x303a52,0x535738];
    for(let j=-3;j<=3;j++){
      const cloth=fabric[j+3],coat=part(rail,j*.523,0,0);
      const hem=j===0?.55:.49+.12*Math.cos(j*2.7),high=1.77;
      const face=front-(j===0?0:.04+.032*Math.sin(j));
      bar(coat,[0,1.83,0],[0,2.075,0],.013,0xa59c79,12);
      garment(coat,[[hem,.215,.217,face-.23],[.96,.204,.23,face-.227],
        [1.32,.19,.228,face-.225],[1.68,.22,.233,face-.23],
        [high,.205,.211,face-.23],[1.837,.117,.164,face-.23]],cloth,12,.49,.014,0);
      box(coat,0,1.83,face-.23,.235,.1,.326,cloth);
      for(const s of [-1,1]){
        bar(coat,[0,1.907,0],[s*.222,1.699,0],.022,0x74503a,4);
        bar(coat,[s*.167,1.705,face-.155],[s*.206,.955,face-.053],.091,cloth,0,8,.066);
        box(coat,s*.2,.961,face-.053,.128,.071,.133,0x242625);
        box(coat,s*.084,1.689,face+.012,.103,.313,.036,cloth,0,[0,0,-s*.44]);
      }
      box(coat,0,1.48,face,.019,.49,.011,0x191e1e);
      for(const y of [1.32,1.47,1.62])bar(coat,[0,y,face],[0,y,face+.014],.014,0xa08c63,12);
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
function buildCellar(){
  const entry=[[-29.15,2.5,'ЩИТОВАЯ'],[26,3,'СКЛАД']];
  for(const [x,w,label] of entry){
    const side=sector(x,22);
    for(let i=0;i<20;i++){
      const z=18.2+i*.4,y=core.floorY({z});
      block(x,y-.13,z,w,.26,.4,0x64635a);
      block(x,y-.006,z+.159,w-.11,.023,.04,0xc0ad76);
    }
    block(x,1.96,22,w,.17,8.544,0x31383c,0,[Math.atan(.375),0,0]);
    block(x,2.912,18,w,.968,.26,0x36302a);
    for(const dir of [-1,1]){
      const rail=x+dir*(w/2-.17);
      bar(side,[rail,1.03,18],[rail,-1.97,26],.039,0xb38a5a);
      for(let j=0;j<=4;j++)block(rail,.52-j*.75,18+2*j,.044,1.02,.054,0x514b44);
    }
    sign(x,2.77,17.832,1.74,.463,PI,'ПОДВАЛ','#e0e49d','#27372b');
    sign(x,2.72,18.16,1.74,.463,0,label,'#e0e49d','#27372b');
    block(x,-.137,26.24,w,.35,.23,0x39362f);
    sign(x,-.15,26.37,1.47,.31,0,label,'#d7c9ae','#283331');
    for(const z of [19,22,25]){
      const y=core.floorY({z})+2.92;
      block(x,y,z,.61,.104,.115,0x936536,8);
    }
  }
  block(-1.45,-3.09,30,57.9,.168,8,0x2a4b55);
  block(-1.45,.53,30,57.9,.25,8,0x333739);
  for(let i=0;i<5;i++){
    const z=26.99+.46*i,group=sector(0,z);
    const c=[0x476166,0x952f1c,0x7f6243,0x4c6169,0x76381b][i];
    bar(group,[-30.4,-.038,z],[27.5,-.038,z],.17,c);
    for(let x=-28;x<28;x+=5){
      bar(group,[x,-.038,z],[x+.09,-.038,z],.208,0x483e39);
    }
  }
  for(let x=-29;x<=26;x+=5){
    block(x,.18,30,.19,.28,8,0x372b24);
    for(const z of [26.34,33.66]){
      if(z===26.34&&(x===-29||x===26))continue;
      block(x,-1.352,z,.218,3.35,.231,0x433832);
    }
    if(x===-29||x===26||Math.abs(x)<4){
      block(x,-.02,30,.146,.11,1.02,0xc99856,8);
      lamps.push(halo(sector(x,30),x,-.236,30,2,1.25,0xe29d59,.236));
    }
  }
  for(const [x,z,dir,txt] of [[-8.16,27.1,-PI/2,'КОТЕЛЬНАЯ'],[8.16,27.1,PI/2,'КОТЕЛЬНАЯ'],[-20,26.148,0,'ЩИТОВАЯ'],[17,26.148,0,'СКЛАД']]){
    sign(x,-1.268,z,1.76,.506,dir,txt,'#eee4c6','#4c281e');
  }
  const water=texture(512,256,(ctx,w,h)=>{
    ctx.fillStyle='#09424e59';ctx.fillRect(0,0,w,h);
    for(let i=0;i<420;i++){
      const X=rnd()*w,Y=rnd()*h;
      ctx.strokeStyle='rgba(155,190,195,'+rnd()*.18+')';
      ctx.beginPath();ctx.moveTo(X,Y);
      ctx.bezierCurveTo(X+16,Y+5,X+20,Y-5,X+32,Y+2);ctx.stroke();
    }
  },true);
  water.repeat.set(8,3);
  const surface=new T.Mesh(new T.PlaneGeometry(57.9,8),new T.MeshBasicMaterial({map:water,transparent:true,opacity:.39,depthWrite:false}));
  surface.position.set(-1.45,-2.945,30);surface.rotation.x=-PI/2;
  world.add(surface);
  return water;
}
const cellarWater=buildCellar();
function oldWingInterior(){
  for(const [x,title] of [[-26,'СТЕКЛЯННЫЙ ПЕРЕХОД'],[26,'СЛУЖЕБНЫЙ ПЕРЕХОД']]){
    for(const z of [-18,-34]){
      block(x,3,z,4,.86,.27,0x6f655e);
      for(const dir of [-1,1])sign(x,2.972,z+dir*.152,3.16,.551,dir===1?0:PI,title,'#ece8d1','#1c4641');
    }
  }
  sign(-26,2.9,-37.819,3,.415,0,'СТАРЫЙ КОРПУС • 1998');
  for(const x of [-10,10])sign(x,2.82,-37.813,2.7,.446,0,'АКТОВЫЙ ЗАЛ');
  sign(16.5,2.84,-37.808,1.512,.439,0,'В ЭФИРЕ','#f4bd88','#701e1b');
  const pipes=sector(26,-26);
  for(let i=0;i<4;i++){
    const y=.44+.66*i;
    bar(pipes,[24.27,y,-33.95],[24.27,y,-18.05],.156,i%2?0x8c4c2b:0x55666a);
    for(let z=-33;z<-18;z+=3)bar(pipes,[24.27,y,z],[24.27,y,z+.13],.19,0x4f3027);
  }
  block(26,.007,-26,3.91,.013,16,0x323838);
  for(let i=0;i<110;i++)block(26,.019,-18.1-.145*i,3.9,.021,.053,0x65645f);
  for(const x of [24.42,25.46,26.54,27.58])block(x,.037,-26,.057,.024,16,0x47372e);
  bar(pipes,[24.27,1.1,-26],[24.83,1.1,-26],.11,0x534038);
  piece(pipes,new T.TorusGeometry(.24,.027,6,16),24.913,1.1,-26,0xa8341b,0,[0,PI/2,0]);
  // The bevel and blackened glass leave space for the conditional reflection.
  for(const x of [-26,-16,0]){
    block(x,1.65,-49.797,1.55,1.67,.147,0x776a4b,4);
    block(x,1.65,-49.713,1.41,1.51,.028,0x435453);
    for(const s of [-1,1])for(let i=0;i<5;i++){
      const x0=x+s*(.69-i*.073),y=2.39-i*.066;
      bar(sector(x,-49),[x0,y,-49.692],[x0-s*.08,y-.074,-49.692],.006,0xb3b6b0,0,4);
    }
  }
  for(let i=0;i<12;i++){
    const x=-8.28+i*1.5;
    block(x,.067,-45,1.49,.129,1.97,0x724a2f,4);
  }
  for(const s of [-1,1]){
    block(9.92*s,3.03,-46,3.03,.82,.39,0x76122b);
    sign(9.92*s,2.956,-45.787,1.328,.338,0,'ЗАКУЛИСЬЕ');
    block(11.8*s,2.366,-42.8,.31,1.21,.561,0x282529);
  }
  sign(0,2.719,-45.73,5.6,.781,0,'ВЫПУСК 1998','#d1b588','#491c2b');
  bar(sector(26,-49),[21.28,1.92,-48.9],[31.81,1.92,-48.9],.012,0x977952);
  for(let i=0;i<7;i++)block(22.5+i*1.3,1.87,-48.916,.061,.17,.041,0xc99258);
  block(26.5,3.17,-46,.51,.22,.52,0xc02919,8);
  lamps.push(halo(sector(26,-45),26.5,2.99,-46,3.1,2.48,0xca1b0b,.47));
}
oldWingInterior();
function decorateSchool(){
  const dial=texture(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#cec7a7';ctx.fillRect(0,0,w,h);
    ctx.translate(128,128);ctx.font='bold 20px Arial';ctx.textBaseline='middle';ctx.textAlign='center';
    for(let i=0;i<60;i++){
      const a=i*PI/30;
      ctx.fillStyle='#2d3029';
      ctx.save();ctx.rotate(a);ctx.fillRect(-1,-118,i%5?2:4,i%5?5:12);ctx.restore();
      if(!(i%5))ctx.fillText(String(i/5||12),89*Math.sin(a),-89*Math.cos(a));
    }
    for(const [a,width,len] of [[47/60,5,104],[(11+47/60)/12,8,66]]){
      ctx.save();ctx.rotate(a*2*PI);ctx.fillRect(-width/2,-len,width,len+17);ctx.restore();
    }
    ctx.fillStyle='#701d1c';ctx.beginPath();ctx.arc(0,0,9,0,PI*2);ctx.fill();
    ctx.font='12px serif';ctx.fillText('СЛАВА',0,48);
  });
  for(const [x,z,side] of [[-2,-3,1],[17,-3,1],[-32,-11,1],[32,-42,-1],[-12,-41.43,1]]){
    const group=sector(x,z);
    bar(group,[x+side*.124,2.4,z],[x+side*.21,2.4,z],.421,0x362a23,0,32);
    piece(group,new T.CircleGeometry(.382,32),x+side*.219,2.4,z,0xffffff,5,[0,side*PI/2,0],dial);
  }
  const art=[];
  for(let i=0;i<4;i++){
    art.push(texture(288,384,(ctx,w,h)=>{
      ctx.fillStyle='#e7d8b5';ctx.fillRect(0,0,w,h);
      for(let j=0;j<800;j++){
        ctx.fillStyle='rgba(77,47,19,'+rnd()*.32+')';ctx.fillRect(rnd()*288,rnd()*384,1+rnd()*3,2);
      }
      ctx.lineWidth=4;ctx.lineJoin='round';
      ctx.strokeStyle=['#7b3731','#745c39','#365248','#343a5a'][i];
      ctx.strokeRect(43,153,206,132);
      ctx.beginPath();ctx.moveTo(20,152);ctx.lineTo(141,78);ctx.lineTo(263,152);ctx.closePath();ctx.stroke();
      for(let j=0;j<4;j++)ctx.strokeRect(58+50*j,181,24,36);
      ctx.strokeRect(138,243,29,43);
      ctx.beginPath();ctx.moveTo(0,286);ctx.quadraticCurveTo(100,276,288,294);ctx.stroke();
      ctx.font='19px serif';ctx.fillStyle='#47331f';ctx.fillText(['Моя школа','Мама придёт','5 «Б»','Вечер'][i],19,355);
      ctx.fillStyle='#dabd8a';ctx.fillRect(108,0,71,22);
    }));
  }
  const drawings=[];
  for(const [x,z,dir] of [[-9.2,9.844,-1],[-3,-37.838,1],[15.4,-14.16,-1]]){
    for(let i=0;i<4;i++){
      const X=x+(i-1.5)*.8,ang=dir>0?0:PI;
      panel(sector(x,z),X,1.67,z,.646,.865,ang,art[i]);
      const mask=part(world,X+(70+i*50-144)*.646/288*dir,1.654,z+.006*dir,ang);
      panel(mask,0,0,0,.066,.085,0,white);
      mask.visible=false;
      drawings.push({mask,i});
    }
  }
  return drawings;
}
const oldPictures=decorateSchool();
const ventSteam=Array.from({length:10},()=>halo(world,26,1,-26,1,1,0xc0ccd6,.18));
function yardWalker(){
  const person=part(world,0,0,-36);
  const tint=0x100f16;
  piece(person,new T.SphereGeometry(.203,10,7),0,1.618,0,tint,0);
  bar(person,[0,.77,0],[0,1.47,0],.204,tint,0,8,.28);
  const legs=[];
  for(const s of [-1,1]){
    const leg=part(person,0,.8,s*.099);
    bar(leg,[0,0,0],[0,-.8,0],.096,tint,0,6,.065);
    bar(person,[0,1.38,s*.24],[.04,.71,s*.284],.073,tint);
    legs.push(leg);
  }
  person.visible=false;
  return {person,legs};
}
const echoInGlass=yardWalker();
// Power fails in one more zone on each completed objective. Item sites
// already have a server-shuffled order, shared by every client.
function animateLights(g,roomTime,flickerAllowed){
  const start=(g.items[0]?.site||0)%4,level=Math.min(3,core.stage(g));
  for(let i=0;i<4;i++)wingPower.value.setComponent(i,(i+4-start)%4<level?0:1);
  const fault=g.flicker,phase=fault?(roomTime-fault.start)/.95:-1;
  let lamp=null;
  if(flickerAllowed&&!g.power&&!core.isDark(g)&&phase>=0&&phase<fault.count){
    const choices=lamps.filter(s=>bulbPower(s.position.x,s.position.z));
    choices.sort((a,b)=>core.dist(fault,a.position)-core.dist(fault,b.position));
    const first=choices[0];
    if(first){
      const {x,z}=first.position;
      const along=choices.filter(s=>s!==first&&(s.position.x===x||s.position.z===z));
      lamp=phase<1?first:along[Math.floor(phase)-1]||first;
    }
  }
  const z=g.zasvet,age=roomTime-z?.since;
  const cut=flickerAllowed&&z?.phase==='transform'&&age>1.01&&age<1.53;
  const trail=flickerAllowed?g.trail:null;
  if(cut||trail?.length){
    const from=cut?z:trail[trail.length-1];
    let best=6;
    for(const s of lamps){
      const d=dist(s.position,from);
      if(d<best){best=d;lamp=s;}
    }
  }
  const fade=lamp&&(cut||trail?.length)?(cut?Math.sin(PI*(age-1.01)/.52):clamp(trail.at(-1).until-roomTime,0,1)):lamp ? .88*Math.sin(PI*phase)**2 : 0;
  lightEvent.value.set(lamp?.position.x||0,lamp?.position.z||0,fade);
  for(const s of lamps){
    s.userData.original??=s.material.opacity;
    const dark=trail?.some(p=>p.until>roomTime&&dist(p,s.position)<3.5);
    s.material.opacity=s.userData.original*(1-outage.value)*(dark?0:s===lamp?1-fade:1);
    s.visible=s.material.opacity>.01&&!!bulbPower(s.position.x,s.position.z);
  }
}
function animateSchool(g,t,dt,roomTime=g.elapsed,flickerAllowed=true){
  animateLights(g,roomTime,flickerAllowed);
  stallViews.forEach(({door,button,water,swirl},i)=>{
    door.rotation.y=-core.stalls[i].side*core.stallAngle(g,i,roomTime);
    const age=roomTime-g.stalls[i].flush;
    button.position.y=.981-.022*Math.sin(PI*clamp(age/.36,0,1));
    const drain=Math.sin(PI*clamp(age/3.3,0,1));
    swirl.visible=age<3.12;
    swirl.rotation.y=-age*8;
    water.scale.setScalar(1-.48*drain**3);
    water.position.y=.594-.006*drain;
  });
  lockerLeaves.forEach((hinges,index)=>{
    const check=g.enemies.find(m=>m.inspect?.index===index&&m.inspect.wait>roomTime)?.inspect;
    const angle=core.lockerAngle(g,index,roomTime);
    const rattle=check?.index===index&&check.wait>roomTime&&check.wait-roomTime<.44&&
      (check.seen||check.force) ? .012*Math.sin(35*(check.wait-roomTime))**2 : 0;
    for(const {side,pivot} of hinges)pivot.rotation.y=side*(angle+rattle);
  });
  const seconds=g.elapsed,level=core.stage(g);
  // The portraits finish loading after the school is built. Reveal each
  // one in a different window of the children's drawings as the hunt escalates.
  for(const {mask,i} of oldPictures){
    if(level>i&&!mask.visible)mask.children[0].material=material(pictures[i]);
    mask.visible=level>i;
  }
  cellarWater.offset.set(.01*t,.048*t);
  const intensity=core.steamAt(seconds);
  ventSteam.forEach((s,i)=>{
    const phase=(seconds*.38+i*.1)%1;
    s.visible=intensity>.03;
    if(!s.visible)return;
    s.position.set(24.34+phase*3.59,.938+phase*1.35+.24*Math.cos(i),-26+.37*Math.sin(i+seconds));
    s.scale.setScalar(1.7+phase*1.46);
    s.material.opacity=intensity*(.07+.21*Math.sin(phase*PI))*(outage.value>.8?.43:1);
  });
  const echo=echoInGlass,cam=camera.position;
  if(!(seconds>0)||seconds<echo.lastTime){
    echo.until=echo.again=0;echo.lastX=cam.x;
  }
  echo.lastTime=seconds;
  // Keep the apparition across the glass. It is not part of game state
  // and cannot trigger an attack or replace the actual enemy.
  const near=cam.z>-18&&cam.z<-14,far=cam.z>-38&&cam.z<-34;
  const moved=cam.x-echo.lastX;
  if(seconds>4&&seconds>echo.again&&(near||far)&&Math.abs(cam.x)<14&&Math.abs(moved)>.006&&Math.abs(moved)<.8){
    echo.dir=Math.sign(moved);echo.until=seconds+3.45;echo.again=seconds+59;
    echo.person.position.set(cam.x,0,near?-35.65:-16.54);
  }
  echo.lastX=cam.x;
  echo.person.visible=seconds<echo.until&&Math.abs(cam.z-echo.person.position.z)>11&&Math.abs(echo.person.position.x)<22;
  if(echo.person.visible){
    const dx=Math.abs(moved)<.7&&moved*echo.dir>.003?moved:echo.dir*dt*1.58;
    echo.person.position.x+=dx;
    echo.legs[0].rotation.z=Math.sin(t*7)*.42;
    echo.legs[1].rotation.z=-echo.legs[0].rotation.z;
  }
}
for(let i=0;i<210;i++){
  const x=rnd()*63-31.5,z=rnd()*35-17.5;
  block(x,.014,z,.19,.015,.29,i%5?0xc1bca6:0x37536b,0,[0,rnd()*PI,0]);
}
// Each page sits flush against its own surface. The text, binding and clip
// are in the same local frame, so the complete assembly can turn on the desk.
function paperTexture(note,index){
  const w=416,h=Math.round(w*note.d/note.w);
  return texture(w,h,(c,w,h)=>{
    const ink=['#364256','#762f26','#1f3a4d','#62231d','#253f57','#214c46','#493933'][index];
    c.fillStyle=['#e6dcb7','#d6d3b2','#d9c49b','#efe1bc','#dbc9a0','#ded9bd','#e0cba7'][index];c.fillRect(0,0,w,h);
    for(let n=0;n<2700;n++){
      c.fillStyle=n%3?'#7b542912':'#fff6df33';
      c.fillRect(rnd()*w,rnd()*h,rnd()*3+1,rnd()*1.7+.3);
    }
    c.fillStyle='#6537233a';c.fillRect(24,0,2,h);
    c.fillStyle=ink;c.font='bold 34px Arial';c.fillText(note.heading,43,64,w-70);
    c.fillRect(40,78,w-72,3);
    const wide=h<350,lineH=wide?24:32;
    for(let y=119;y<h-(wide?16:46);y+=lineH){c.fillStyle='#56544645';c.fillRect(40,y,w-72,1.5);}
    c.font=wide?'italic 20px serif':'italic 22px serif';c.fillStyle='#252730';
    let line='',y=115;
    for(const word of note.text.split(' ')){
      if(line&&c.measureText(line+' '+word).width>w-82){
        c.fillText(line,42,y);line='';y+=lineH;
      }
      line+=(line?' ':'')+word;
    }
    c.fillText(line,42,y);
    c.save();c.translate(w-94,wide?45:h-66);c.rotate(-.16);
    if(wide)c.scale(.8,.8);
    c.strokeStyle='#882b2399';c.fillStyle='#882b23b0';c.lineWidth=4;
    c.strokeRect(-63,-24,126,48);c.font='bold 27px monospace';
    c.textAlign='center';c.fillText('1998',0,10);c.restore();
    c.fillStyle='#aea07f';c.beginPath();c.moveTo(w-33,0);c.lineTo(w,33);c.lineTo(w-33,33);c.fill();
  });
}
const noteModels=core.notes.map((note,i)=>{
  const {x,y,z,turn,w,d}=note;
  const root=part(sector(x,z),x,y,z,turn);
  const bound=i===1||i===5,thickness=bound?.021:.003;
  pool(root,0,.0003,0,w*1.25,d*1.18,.83);
  if(bound){
    box(root,0,.002,0,w+.022,.004,d+.014,i===1?0x632f29:0x26554a,4);
    box(root,-w*.5-.004,.013,0,.016,.026,d+.015,0x332821,4);
  }
  box(root,0,thickness*.5,0,w,thickness,d,0xc3b494);
  piece(root,new T.PlaneGeometry(w,d),0,thickness+.0005,0,0xffffff,5,[-PI/2,0,0],paperTexture(note,i));
  if(!bound){
    const clip=part(root,-w*.5+.054,thickness+.002,-d*.5+.02,.08);
    for(const dx of [-.007,.007])bar(clip,[dx,0,-.021],[dx,0,.034],.0018,0x7d817b,12);
    bar(clip,[-.007,0,.034],[.007,0,.034],.002,0x8c9188,12);
  }
  return root;
});
const dust=new Float32Array(1800);
for(let i=0;i<dust.length;i+=3){dust[i]=rnd()*13-6.5;dust[i+1]=rnd()*3.4;dust[i+2]=rnd()*14-7;}
const specks=new T.BufferGeometry();
specks.setAttribute('position',new T.BufferAttribute(dust,3));
const motes=new T.Points(specks,new T.PointsMaterial({color:0xfff0cc,transparent:true,opacity:.27,size:.013,depthWrite:false,blending:T.AdditiveBlending}));
scene.add(motes);
