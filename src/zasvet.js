// Articulated porters and mirrored arms share one skeleton across all phases.
const zasvetModel=await (async()=>{
const texAtlas=await new T.TextureLoader().loadAsync('data:image/webp;base64,INCLUDE_ZFACE');
const faceSet=part(scene,0,0,0);
const {sin,cos,min,max,abs,exp,sqrt,floor}=Math;
const V=T.Vector3;
const fade=(lo,hi,x)=>{const a=clamp((x-lo)/(hi-lo),0,1);return a*a*(3-2*a)};
const noiseAt=n=>{const x=sin(n*17.7187+2.928)*28618.1;return x-floor(x)};
const variants=[
  {x:460,y:450,door:[[346,459],[584,459]],lens:[[330,463],[602,460]],
    contour:[[2,435,487],[9,352,572],[20,293,622],[38,262,669],[84,211,711],[166,164,751],[265,126,785],[341,114,798],[405,135,779],[449,123,795],[500,147,762],[551,174,739],[590,196,720],[650,236,686],[712,281,640],[768,324,602],[800,363,567],[824,406,526],[829,435,492]]},
  {x:443,y:427,door:[[314,436],[571,439]],lens:[[298,430],[583,431]],
    contour:[[2,419,469],[9,332,566],[20,282,605],[38,241,647],[94,183,695],[163,146,725],[245,110,763],[334,94,784],[408,110,767],[481,89,766],[550,110,756],[620,124,737],[679,158,719],[733,202,679],[775,252,649],[802,309,592],[820,366,537],[826,412,489]]}
];
function skull(profile,which){
  const vertices=[],uv=[],indices=[],cols=32,rows=42;
  const curve=profile.contour;
  function edge(y){
    let i=1;
    while(i<curve.length-1&&curve[i][0]<y)i++;
    const a=curve[i-1],b=curve[i],r=clamp((y-a[0])/(b[0]-a[0]),0,1);
    return [a[1]+(b[1]-a[1])*r,a[2]+(b[2]-a[2])*r];
  }
  function at(u,v){
    const [l,h]=edge(v),s=clamp((u-l)/(h-l),0,1);
    const y=(v-curve[0][0])/(curve.at(-1)[0]-curve[0][0]);
    const bell=(a,b,w,d)=>exp(-((u-a)**2/w**2+(v-b)**2/d**2));
    const r=sin(PI*s)*sin(PI*y);
    let z=-.182+.341*max(0,r)**.56;
    z+=.115*bell(profile.x,profile.y+112,52,45)+.063*bell(profile.x,profile.y+65,43,86);
    z+=.044*bell(profile.x,profile.y+213,114,45);
    for(const dir of [-1,1]){
      const x=profile.x+dir*139;
      z+=.061*bell(x,profile.y+98,110,68);
      z+=.059*bell(x,profile.y-8,157,94);
      z+=.037*bell(x,profile.y-115,133,57);
    }
    return new V((u-profile.x)*.00235,(profile.y-v)*.00235,z);
  }
  const last=curve.at(-1)[0],first=curve[0][0];
  for(let j=0;j<=rows;j++){
    const v=first+(last-first)*j/rows,[left,right]=edge(v);
    for(let i=0;i<=cols;i++){
      const u=left+(right-left)*i/cols,Q=at(u,v);
      if(which&&v>700){
        const falloff=fade(700,829,v);
        Q.y-=falloff*(.099+.13*noiseAt(i*9.54))*fade(64,171,abs(u-profile.x));
      }
      vertices.push(Q.x,Q.y,Q.z);
      uv.push((u+which*887)/1774,1-v/887);
      if(i&&j){const k=j*(cols+1)+i;indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)}
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const head=part(faceSet,0,0,0);
  piece(head,geo,0,0,0,0xffffff,6,[0,0,0],texAtlas);
  head.visible=false;
  // Positions on the relief, in the coordinates of the two lenses.
  const lenses=profile.door.map(([u,v],i)=>{
    const [x,y]=profile.lens[i],w=which?12:13,h=which?19:20;
    return {
      center:at(x,y),bottom:at(x,y+54),outer:at(x+(i?95:-95),y+18),
      corner:at(u+w,v-h),door:at(u,v),floor:at(u,v+57),
      hinge:at(u-w,v),width:w*2*.00235,height:h*2*.00235
    };
  });
  return {head,lenses};
}
const forms=variants.map(skull);

// Distances in metres. In the creature's frame +Z is the direction of travel.
const rig=part(scene,0,0,0,PI), up=new V(0,1,0),front=new V(0,0,1);
const sides=[-1,1],mix=(a,b,k)=>a+(b-a)*k;
const vec=(x=0,y=0,z=0)=>new V(x,y,z);
const basis=new T.Matrix4();
const node=(parent=rig)=>part(parent,0,0,0);
function span(o,a,b,r=1,z=front){
  const axis=b.clone().sub(a),len=max(.0001,axis.length());
  axis.multiplyScalar(1/len);
  const x=vec().crossVectors(axis,z);
  if(x.lengthSq()<1e-6)x.set(1,0,0);else x.normalize();
  const depth=vec().crossVectors(x,axis);
  o.position.copy(a);o.scale.set(r,len,r);
  o.quaternion.setFromRotationMatrix(basis.makeBasis(x,axis,depth));
}
function hinge(a,b,pole,len){
  const axis=b.clone().sub(a),d=axis.length();
  axis.normalize();
  const bend=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize();
  return a.clone().lerp(b,.5).addScaledVector(bend,sqrt(max(.000025,len*len-d*d*.25)));
}
// Map the costume, silver, glints and silhouettes to the renderer's shared surfaces.
const surface=id=>id<16?id:({16:4,17:9,18:12,19:10,20:4})[id];
rig.add(faceSet);
function oval(obj,x,y,z,w,h,d,c,mat=17,rot=[0,0,0],n=10){
  const g=new T.SphereGeometry(1,n,8);
  g.scale(w,h,d);
  piece(obj,g,x,y,z,c,surface(mat),rot);
}
function strut(obj,p,q,w,d,c,m=17,n=8){
  bar(obj,p,q,w,c,surface(m),n,d);
}
function profile(obj,rows,col,kind=17,n=12,wrinkle=.002){
  garment(obj,rows,col,n,.91,wrinkle,surface(kind));
}
const coal=0x202129,piping=0xafafa6,shadeBlack=0x0b0e13,taupe=0x997565,canvasBlack=0x28252a;
function bomber(){
  const o=node();
  profile(o,[[-.055,.168,.126],[-.021,.18,.136],[.064,.187,.134],[.078,.202,.145],[.127,.211,.14],
    [.24,.188,.132],[.29,.205,.135],[.39,.222,.145],[.465,.25,.137],[.508,.234,.127],
    [.539,.16,.098],[.555,.097,.083]],coal,17,18,.008);
  profile(o,[[-.041,.184,.131],[.015,.19,.139]],0x181920);
  profile(o,[[.5,.124,.108],[.582,.112,.094],[.62,.096,.082]],0x17171c);
  profile(o,[[.551,.123,.102],[.566,.121,.1]],piping);
  // Shirt, brass zipper teeth, folded jacket front, studs and seams.
  profile(o,[[.01,.066,.015,.136],[.15,.053,.019,.138],[.31,.063,.017,.14],
    [.453,.086,.016,.138],[.523,.115,.013,.105],[.544,.073,.014,.096]],0x79616b,17,12,0);
  for(const s of sides){
    const chain=[[.005,.071,.149],[.15,.059,.15],[.31,.071,.152],[.45,.095,.15],[.538,.114,.11]];
    for(let i=1;i<chain.length;i++){
      const [y,x,z]=chain[i-1],[Y,X,Z]=chain[i];
      strut(o,[s*x,y,z],[s*X,Y,Z],.005,.005,0x78746b);
      strut(o,[s*(x+.011),y,z],[s*(X+.011),Y,Z],.009,.008,0x151821);
    }
    strut(o,[s*.145,.088,.1],[s*.17,.211,.081],.01,.007,0x3a3838);
    strut(o,[s*.08,.531,.119],[s*.049,.512,.138],.007,.007,0x453340);
    for(let j=0;j<4;j++)oval(o,s*(.092+.015*(j===3)),.078+j*.104,.14,.008,.008,.005,0x99978c,18);
    strut(o,[s*.113,.535,.11],[s*.159,.476,.115],.011,.008,0x918d7d);
  }
  profile(o,[[.53,.083,.086],[.765,.092,.09]],0x735447);
  return o;
}
const trunk=bomber(),hair=node(faceSet);
hair.position.set(0,0,-.45);
hair.scale.setScalar(4.21);
oval(hair,0,.03,-.078,.163,.196,.137,0x130f10,17,[0,0,0],18);
for(const s of sides){
  oval(hair,.131*s,-.013,-.064,.038,.06,.03,0x6a483d);
  oval(hair,.126*s,.065,-.051,.051,.134,.078,0x191415,17,[.08,0,.24*s]);
}
function sleeve(){
  const top=node(),fore=node(),cuff=node(),cap=node();
  profile(top,[[-.124,.054,.047],[-.085,.084,.085],[.025,.109,.115],[.15,.105,.118],
    [.22,.099,.11],[.24,.104,.114],[.285,.098,.096],[.35,.094,.1],
    [.4,.088,.085],[.47,.089,.092],[.56,.096,.101],[.615,.085,.082],
    [.7,.091,.092],[.745,.083,.086],[.84,.086,.086],[.87,.078,.079],[.93,.085,.088],
    [1.035,.065,.066],[1.08,.031,.029]],0x22232a,17,14,.012);
  profile(top,[[.188,.108,.115],[.201,.108,.116]],0x17181a);
  profile(top,[[.525,.095,.099],[.545,.097,.101]],0x16181d);
  profile(fore,[[.02,.054,.053],[.16,.065,.063],[.26,.08,.08],[.3,.069,.069],
    [.51,.079,.086],[.644,.091,.089],[.8,.087,.089],[.875,.079,.076],[1,.089,.091],[1.08,.044,.046]],coal,17,12,.006);
  profile(cuff,[[0,.047,.048],[.032,.053,.055],[.096,.063,.064]],0x1b1b20);
  for(const y of [.023,.048])profile(cuff,[[y,.055+y*.188,.056+y*.188],[y+.011,.057+y*.188,.058+y*.188]],piping);
  oval(cap,0,0,0,.088,.091,.093,0x1e2025,17);
  return {top,fore,cuff,cap};
}
// The open hands have a heel, thumb web and individually tapered phalanges.
// At contact their pads align with the local XZ plane.
function palm(s){
  const root=node(),o=node(root);
  oval(o,0,.004,.051,.058,.027,.063,0xa58271,17,[0,0,0],14);
  oval(o,-s*.027,.001,.04,.034,.027,.045,0x856659);
  oval(o,0,.003,0,.041,.03,.044,0x87695e);
  for(let i=0;i<5;i++){
    const thumb=i===4,idx=i-1.5;
    const x=thumb?-.035:idx*.025,z=thumb?.024:.085-.004*idx**2;
    const len=thumb?.097:[.105,.122,.115,.085][i];
    const spread=thumb?-.075:idx*.026;
    const radius=thumb?.017:.013-(i===3?.002:0);
    const point=(k,y)=>[(x+spread*k)*s,y,z+len*k*(thumb?.79:1)];
    const p0=point(0,0),p1=point(.42,.004),p2=point(.76,-.008),p3=point(1,-.017);
    strut(o,p0,p1,radius,radius*.98,0x9a7567);
    strut(o,p1,p2,radius*.97,radius*.79,0xa6806d);
    strut(o,p2,p3,radius*.79,radius*.68,0x8c685a);
    for(const [j,p] of [p0,p1,p2,p3].entries()){
      const r=radius*[1.22,1.04,.83,.72][j];
      oval(o,...p,r,r,r,0x906e60,17,[0,0,0],7);
    }
    const nail=point(.917,-.004);
    oval(o,...nail,radius*.57,.002,.0092,0xb7a695,17,[.28,Math.atan2(s*spread,len),0],7);
    if(!thumb){
      strut(o,[s*x*.34,.028,.018],[s*x,.022,z],.0023,.0032,0xb0927e,17,6);
      strut(o,[s*x,.021,z-.019],p0,.004,radius*.7,0x987567);
    }
  }
  return root;
}
function lower(s){
  const thigh=node(),shin=node(),shoe=node();
  profile(thigh,[[-.054,.073,.072],[.102,.088,.085],[.19,.078,.079],[.37,.091,.098],
    [.76,.104,.108],[.99,.105,.121],[1.12,.09,.089]],canvasBlack,17,12,.012);
  profile(shin,[[-.026,.061,.064],[.052,.08,.086],[.106,.084,.085],[.15,.069,.072],
    [.22,.088,.082],[.49,.085,.086],[.752,.081,.087],[.912,.088,.083],[1.038,.074,.081]],0x232226,17,12,.008);
  profile(shoe,[[-.075,.068,.142,.054],[-.05,.072,.149,.055],[-.035,.073,.148,.055]],0x8c8172);
  profile(shoe,[[-.035,.074,.146,.055],[.012,.07,.138,.056],[.029,.064,.13,.048],
    [.046,.057,.091,.018],[.069,.064,.067]],0x413b39);
  oval(shoe,0,-.013,.152,.055,.028,.047,0x756858);
  for(let i=0;i<4;i++)strut(shoe,[-.04,.062-i*.006,.06+i*.018],[.039,.063-i*.006,.062+i*.018],.004,.003,0xc0ad95);
  return {thigh,shin,shoe};
}
const limbs=sides.map(s=>({s,...sleeve(),...lower(s),hand:palm(s)}));
// Paired human silhouettes. The shoulder girdle leans in toward the captive.
function carrier(s){
  const root=node(),body=node(root),head=node(root);
  profile(body,[[-.13,.098,.104],[-.042,.149,.128],[.08,.174,.133],[.22,.136,.104],
     [.4,.142,.109],[.69,.195,.143],[.79,.21,.128],[.89,.173,.1],[.96,.087,.085],[1.08,.072,.074]],shadeBlack,16,16);
  profile(head,[[-.18,.023,.04,.038],[-.15,.073,.08,.033],[-.067,.106,.113,.024],
    [.015,.114,.13],[.079,.11,.13],[.133,.08,.098],[.157,.041,.058],[.164,.013,.02]],0x0a0c11,16,16,0);
  oval(head,0,-.024,.118,.023,.04,.019,shadeBlack,16);
  const legs=sides.map(dir=>{
    const shin=node(root),thigh=node(root),foot=node(root);
    profile(thigh,[[-.064,.044,.052],[.01,.067,.073],[.38,.078,.071],[.84,.096,.089],[1.12,.092,.088]],shadeBlack,16,10);
    profile(shin,[[-.04,.05,.052],[.31,.045,.045],[.69,.069,.078],[.85,.058,.054],[1.09,.064,.061]],shadeBlack,16,10);
    profile(foot,[[-.057,.07,.143,.073],[-.02,.065,.154,.073],[.01,.055,.122,.05],[.069,.054,.054]],shadeBlack,16,12);
    for(let k=0;k<5;k++)oval(foot,(k-2)*.021,-.035,.205-.004*k,.014,.018,.035,shadeBlack,16,[0,0,0],6);
    return {dir,thigh,shin,foot};
  });
  const arms=sides.map(dir=>{
    const upper=node(root),fore=node(root),grip=node(root);
    profile(upper,[[-.11,.041,.041],[.03,.071,.075],[.58,.079,.079],[.8,.088,.088],[1.12,.082,.084]],shadeBlack,16,10);
    profile(fore,[[-.039,.039,.037],[.22,.044,.045],[.55,.064,.066],[.8,.076,.073],[1.05,.059,.056]],shadeBlack,16,10);
    oval(grip,0,0,0,.073,.071,.042,shadeBlack,16);
    for(let j=0;j<4;j++){
      const y=.047-j*.027;
      strut(grip,[-s*.024,y,0],[-s*.12,y-.006,.009],.016,.01,shadeBlack,16);
      strut(grip,[-s*.12,y-.006,.009],[-s*.139,y-.011,-.021],.011,.009,shadeBlack,16);
    }
    return {dir,upper,fore,grip};
  });
  return {root,head,body,legs,arms,s};
}
const porters=sides.map(carrier);

// A different slice of the school is reflected in each facet. Geometry and
// texture coordinates stay attached to the same piece throughout the transfer.
function silverImage(id){
  return texture(192,384,(c,w,h)=>{
    const x=58+noiseAt(id*6.23)*75,y=149+noiseAt(id*8.01)*65;
    c.translate(x,y);
    c.rotate((noiseAt(id*5.48)-.5)*.51);
    function poly(points,tone){
      c.beginPath();for(const p of points)c.lineTo(...p);
      c.closePath();c.fillStyle=tone;c.fill();
    }
    const fog=c.createRadialGradient(0,0,1,0,0,224);
    fog.addColorStop(0,'#deceaa');fog.addColorStop(.19,'#777366');fog.addColorStop(.65,'#353a3c');fog.addColorStop(1,'#0b111c');
    c.fillStyle=fog;c.fillRect(-451,-432,902,864);
    for(const dir of sides){
      poly([[0,0],[dir*324,-364],[dir*316,341]],'#17141092');
      for(let f=1;f<18;f++){
        const d=1.6*1.35**f;
        poly([[dir*d,-.88*d],[dir*d*1.22,-1.07*d],[dir*d*1.22,1.276*d],[dir*d,1.037*d]],f%2?'#060909ac':'#8d8a7266');
        poly([[dir*d,-.892*d],[dir*d*1.03,-.924*d],[dir*d*1.03,1.06*d],[dir*d,1.037*d]],'#b7ac9180');
        c.fillStyle='#f9f8dd';c.fillRect(-.316*d,-1.13*d,.632*d,.102*d);
        c.fillStyle='#eeddc16a';c.fillRect(-.21*d,1.09*d,.424*d,.05*d);
        c.fillStyle='#1518238a';c.fillRect(-d,1.04*d,2*d,1+d*.01);
      }
    }
    c.fillStyle='#29292a';c.fillRect(-14,-18,28,40);
    c.fillStyle=id%2?'#ede7d6':'#bcb8a8';c.fillRect(-9,-16,13,35);
    if(id%3===0){
      c.fillStyle='#0a0c12';c.beginPath();c.arc(-3,-34,9,0,6.29);c.fill();
      poly([[-17,-19],[-5,-29],[11,-24],[13,10],[8,11],[7,49],[2,50],[-3,14],[-9,48],[-15,47]],'#0a0c12');
    }
    for(let i=0;i<1300;i++){
      c.fillStyle=i%3?'#ece7d921':'#07080f38';
      c.fillRect(rnd()*260-130,rnd()*500-250,1,1+rnd()*3);
    }
    const streak=c.createLinearGradient(-121,25,121,-22);
    streak.addColorStop(0,'#71869766');streak.addColorStop(.35,'#05080b3b');streak.addColorStop(.39,'#ddeeee7d');
    streak.addColorStop(.45,'#85858c26');streak.addColorStop(.8,'#0b11163c');streak.addColorStop(1,'#fdfbe69f');
    c.fillStyle=streak;c.fillRect(-233,-333,466,666);
  });
}
function facePiece(o,pts,map,col,mat=7){
  const pos=[],uv=[],xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
  const x=min(...xs),y=min(...ys),w=max(.008,max(...xs)-x),h=max(.01,max(...ys)-y);
  for(let i=1;i<pts.length-1;i++){
    for(const k of [0,i,i+1,0,i+1,i]){
      const p=pts[k];pos.push(...p.toArray());uv.push(.03+.94*(p.x-x)/w,.04+.91*(p.y-y)/h);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  piece(o,geo,0,0,0,col,surface(mat),[0,0,0],map);
}
const broken=[];
for(const [i,L] of limbs.entries()){
  const {s}=L,arm=node();
  L.glass=arm;
  // Elongated black prism under the five detached plates of each forearm.
  profile(arm,[[.025,.092,.091],[.18,.117,.125],[.47,.131,.131],[.72,.167,.158],[.9,.146,.134],[1.015,.113,.103],[1.066,.042,.054]],0x262b33,18,7,.011);
  for(const side of sides){
    const path=[[.097,.064,.03],[.114,.221,.042],[.132,.405,-.016],[.169,.72,.01],[.145,.89,-.01],[.103,1,.025]];
    function get(k){const [x,y,z]=path[k];return [side*x,y,z]}
    for(let k=1;k<path.length;k++){
      strut(arm,get(k-1),get(k),.004,.003,0xaab4bc,18,5);
      if(k>1)strut(arm,get(k),[side*.078,path[k-1][1],.125],.002,.003,0x939fa7,18,4);
    }
  }
  const p=[[-.095,.091,.077],[.075,.064,.096],[.134,.383,.062],[-.045,.457,.158],[-.157,.761,.083],[.064,.647,.17],[.107,.983,.084],[-.071,1.013,.105]].map(([x,y,z])=>vec(s*x,y,z));
  const polys=[[0,1,3],[1,2,5,3],[0,3,5,4],[2,6,5],[4,5,6,7]];
  for(const [j,poly] of polys.entries()){
    const n=i*5+j,plate=node(),pts=poly.map(k=>p[k].clone());
    const centre=pts.reduce((a,b)=>a.add(b),vec()).multiplyScalar(1/pts.length);
    for(const p of pts)p.sub(centre).multiplyScalar(.982);
    facePiece(plate,pts,silverImage(n),0xffffff);
    const back=pts.map(p=>p.clone().add(vec(0,0,-.013)));
    for(let k=0;k<pts.length;k++){
      const m=(k+1)%pts.length;
      facePiece(plate,[pts[k],pts[m],back[m],back[k]],white,0x515459,18);
      const color=[0xe7e2c7,0x6a777e,0x949eab,0xfff9e4][(k+n)%4];
      strut(plate,pts[k].toArray(),pts[m].toArray(),.0038,.0022,color,19,5);
    }
    broken.push({plate,s,j,n,L,centre,tip:pts[0]});
  }
}
function mirrors(t,focus,slide,shake,head,fall){
  for(const {plate,s,j,n,L,centre} of broken){
    const a=clamp(slide*1.42-.41*noiseAt(n*5.07),0,1);
    const k=a*a*(3-2*a),turn=a*(1-a)*4,relax=1-focus;
    const wave=t*(.73+.04*n)+4.31*n;
    const pw=[.285,.84,.97,.91,.41][j]+.062*cos(wave);
    const ph=[.41,.18,-.34,-.88,-.75][j]+sin(wave)*.069+(s<0?.035:-.045);
    const pz=[.094,.13,.31,.16,.29][j]+.062*sin(wave*1.85);
    plate.position.set(head.x+s*pw,1.875+ph+.16*fall,pz);
    const target=centre.clone().multiply(L.glass.scale).applyQuaternion(L.glass.quaternion).add(L.glass.position);
    plate.position.lerp(target,k);
    plate.position.x+=s*.24*turn;
    plate.position.y+=turn*.165*sin(j*1.362);
    plate.position.z+=turn*.38+shake*.014*(noiseAt(floor(t*15)+n)-.5);
    const scale=.53+.45*noiseAt(n*3);
    plate.scale.set(scale,scale*1.03,scale).lerp(L.glass.scale,k);
    plate.rotation.set(relax*.26*sin(wave),s*(.22+cos(wave*.84)*1.04)*relax,
      s*(j===0?-.67:.19*sin(wave))+.15*cos(n)+turn*s*1.53,'YXZ');
    plate.quaternion.slerp(L.glass.quaternion,k);
    plate.rotation.y+=.032*shake*noiseAt(floor(15*t)+n);
  }
}

let glitches=true;
function phaseState(t){
  const cue=fade(2.42,3.09,t)*(1-fade(10.08,11.44,t));
  const open=fade(2.74,4.13,t)*(1-fade(9.66,10.82,t));
  const merge=fade(3.63,4.93,t)*(1-fade(10.08,11.72,t));
  const extend=fade(3.94,5.27,t)*(1-fade(10.24,11.61,t));
  const slide=fade(3.88,5.39,t)*(1-fade(9.77,11.15,t));
  const drop=clamp((t-4.64)/.81,0,1);
  const fall=(drop**2)*(1-fade(10.22,11.49,t));
  const jolt=t<5.45?0:sin((t-5.45)*19.5)*exp(-(t-5.45)*6.8);
  const running=fade(5.96,6.6,t)*(1-fade(9.1,9.73,t));
  const anger=t>=5.416&&t<10.19;
  const cut=glitches?fade(3.88,4.12,t)*(1-fade(4.16,4.48,t)):0;
  const spark=exp(-(((t-5.435)/.16)**2));
  return {t,cue,open,merge,extend,slide,fall,jolt,running,anger,cut,spark};
}
function gait(cycle,distance,height,plant=.57){
  const a=cycle-floor(cycle);
  const s=clamp((a-plant)/(1-plant),0,1);
  return {height:height*sin(PI*s)**1.35,advance:(plant*.5-a+s*s*(3-2*s))*distance,lift:s};
}
function carry(P,idx,state){
  const {s,root,head,body,legs,arms}=P;
  const {t,merge,walk}=state;
  const shift=clamp(merge*1.14-.125*idx,0,1);
  const wave=sin(2*PI*walk+s*.64),bounce=.034*cos(4*PI*walk+.6*s);
  const size=1-shift;
  root.visible=size>.012;
  if(!root.visible)return;
  // Each carrier folds into its own sleeve, starting at its feet.
  const join=vec(s*.28,1.43,.068);
  const lower=fade(.04,.93,shift),upper=fade(.17,.8,shift);
  const hips=vec(s*(.718+.043*wave),1.188+bounce,-.05-.049*wave).lerp(join,lower);
  const neck=vec(s*(.496+.03*wave),2.107+bounce,-.108+.054*wave).lerp(join,upper);
  span(body,hips,neck,1-.94*upper);
  const look=fade(2.14+.43*idx,2.62+.43*idx,t)*(1-fade(10.1,11.79,t));
  head.position.copy(neck).add(vec(-s*(.092-.062*look),.096,.083+.035*look).multiplyScalar(1-upper));
  head.rotation.set(.37-.34*look+.031*sin(3.5*t),-s*(1.17-.98*look),s*(.33-.24*look+.14*upper),'YXZ');
  head.scale.setScalar(1-upper*.985);
  for(const [li,B] of legs.entries()){
    const stepping=1-fade(2.32,2.78,t)+fade(11.94,12.37,t);
    const k=B.dir,step=gait(walk+.5*li+.26*idx,.8175,.142*stepping,.57);
    const hip=hips.clone().add(vec(s*k*.099*(1-lower),.02*(1-lower),.054*k*(1-lower)));
    const toe=vec(s*(.729+.173*k+.05*step.height),.06+step.height,step.advance-.006+k*.057);
    const ankle=toe.lerp(join,lower);
    const knee=hinge(hip,ankle,vec(s*k*.52,0,1),.603*(1-lower));
    const small=max(.001,1-lower);
    span(B.thigh,knee,hip,small);
    span(B.shin,ankle,knee,small);
    B.foot.position.copy(ankle);B.foot.rotation.set(step.height*2-.033*shift,s*(k*.319-.3),-.2*k*shift);
    B.foot.scale.setScalar(small);
  }
  for(const A of arms){
    const k=A.dir;
    const a=neck.clone().lerp(hips,.167).add(vec(s*k*.126,-.035*k,k*.133).multiplyScalar(1-upper));
    const hand=vec(s*(k>0?.326:.291),1.434-.046*k+.018*wave,k*.099).lerp(join,upper);
    const elbow=vec(s*(k>0?.786:.536),1.53+.073*wave,.012+k*.219).lerp(join,upper);
    const radius=1-.94*upper;
    span(A.upper,elbow,a,radius);
    span(A.fore,hand,elbow,radius);
    A.grip.position.copy(hand);
    A.grip.scale.setScalar(radius);
    A.grip.rotation.set(.12,-s*.15,-s*.19);
  }
}
// Position the base of the neck, pelvis and shoes from a single spinal axis.
function poseBody(q){
  const {motion:t,cue,extend,fall,jolt,running,walk,stride,anger,shake}=q;
  const cycle=2*PI*stride,step=sin(cycle),beat=cos(2*cycle);
  const sway=(.032*sin(walk*PI*2)+.018*sin(t*1.6))*(1-fall);
  const belt=vec(sway-.09*step*running,
    1.058+.024*sin(4*PI*walk+.34)*(1-fall)-.4*fall+.047*running*beat-.045*jolt,
    -.014-.414*fall+.009*sin(t*1.27));
  belt.y+=.24*q.hold;
  trunk.position.copy(belt);
  trunk.rotation.set(1.168*fall-.61*q.hold+.125*jolt+.04*running*beat-.091*extend*(1-fall),step*.17*running,.038*sin(2*t)*(1-fall)-step*.091*running,'YXZ');
  const top=vec(0,.475,0).applyQuaternion(trunk.quaternion).add(belt);
  const origin=vec(sway+.047*sin(t)*cue+.156*step*running+.024*shake,
    1.862+.022*sin(4*PI*walk+.34)*(1-fall)-.15*extend*(1-fall)-1.127*fall-.141*jolt+.071*running*beat+.093*running,
    .077+.088*extend+.259*fall+.082*running*beat);
  for(const L of limbs){
    const {s,thigh,shin,shoe}=L;
    const foot=gait(stride+(s<0?.29:.79),1.41,.155,.48);
    const hip=belt.clone().add(vec(.094*s,-.022,0));
    const x=s*(.088+.181*fall)+sway+.015*cos(t*2.8);
    const ankle=vec(x,.246+.022*sin(.25+4*PI*walk+.27*s),.025+.055*sin(walk*PI*2+s*.58));
    const pitchShoe=.247+.089*cos(t*2.74+s)-.174*fall+.21*foot.height;
    const contact=.08+max(.202*sin(pitchShoe),-.092*sin(pitchShoe));
    ankle.lerp(vec(s*.312,contact+foot.height*running,-1.042+foot.advance*running*.83),fall);
    const knee=hinge(hip,ankle,vec(s*(.16+.42*fall),-1,.98),.434);
    knee.y=max(.112,knee.y);
    span(thigh,knee,hip);
    span(shin,ankle,knee);
    shoe.position.copy(ankle);
    shoe.rotation.set(pitchShoe,s*(.092+fall*.26),s*.051);
  }
  const rotation=.055*sin(1.36*t)+.196*cue*(1-extend)+.063*step*running+.047*shake;
  origin.y+=.745*q.hold;origin.z-=.072*q.hold;
  faceSet.position.copy(origin);
  faceSet.rotation.set(-.31*q.up+.13*q.hold,0,.24*q.hold);
  faceSet.rotateZ(rotation);faceSet.rotateY(-.057*sin(t*1.87)+.084*(1-cue));
  faceSet.rotateX(-.048+.025*cos(t*2.41)+.04*fall);
  faceSet.scale.setScalar(.231+.026*extend+.064*fall);
  forms[0].head.visible=!anger;forms[1].head.visible=anger;
  return {origin,top};
}
function poseArm(L,i,q,top){
  const {s,top:upper,fore,cuff,hand,glass,cap}=L;
  const {t,extend,fall,jolt,walk,stride,wall,slide,running}=q;
  const step=gait(stride+(s>0?.55:.05),1.41,.427,.52);
  const fling=sin(PI*extend),wallTouch=s===1?wall:0;
  const shoulder=vec(s*.218,0,0).applyQuaternion(trunk.quaternion).add(top);
  const pendulum=sin(2*PI*walk+s);
  const base=vec(s*.272+top.x,.889+.02*pendulum,.062+.049*pendulum);
  const chase=vec(s*(.649+.065*cos(2*PI*stride+PI*i)*running)-.041*running,.082+step.height*running,.524+step.advance*running);
  chase.lerp(vec(.44,1,.95),wallTouch);
  const reach=fade(3.98,5.13,t)*(1-fade(10.15,11.59,t));
  const wrist=base.lerp(vec(s*.929,1.232,.52),reach);
  wrist.x+=s*.113*fling;
  wrist.lerp(chase,fall);
  wrist.lerp(vec(s*.18,1.52,.53),q.shield);
  if(s>0)wrist.lerp(vec(.17,1.41,.84),q.hold);
  const elbow=vec(s*.284+top.x,1.225+.021*pendulum,-.037);
  const elbowHigh=vec(s*(.799+.088*sin(2*PI*stride+PI*i)*running),1.594+.114*s+.26*step.height-.144*jolt,.088+.287*step.advance*running);
  elbowHigh.x+=s*.265*wallTouch;
  elbowHigh.y+=.078*wallTouch+.373*(1-fall);
  elbowHigh.z-=.167*wallTouch;
  elbow.lerp(elbowHigh,extend);
  elbow.x+=s*fling*.18;
  elbow.z-=.19*fling;
  cap.position.copy(elbow);cap.scale.setScalar(.91+.523*extend);
  span(upper,shoulder,elbow,1+.5*extend);
  span(fore,wrist,elbow,1+.29*extend);
  fore.visible=slide<.865;
  span(glass,wrist,elbow,max(.012,fade(.134,.88,slide)));
  glass.visible=slide>.137;
  cuff.position.copy(wrist);cuff.quaternion.copy(fore.quaternion);
  cuff.scale.setScalar(1+1.24*extend);
  hand.position.copy(wrist);
  hand.scale.set( .76+1.94*extend,1+1.7*extend,1+1.7*extend);
  const grip=step.height*running;
  const twist=clamp(fall*1.19,0,1);
  hand.rotation.set(mix(PI*.485+.075*sin(t+s),-.16*grip,twist),mix(s*(.19-.08*extend)-.06*running,1.14,wallTouch),.041*s*(1-twist)+wallTouch*PI/2,'ZXY');
}

const tracers=[1,-1,1].map(s=>{
  const root=node(),neck=node(root);
  const c=0x141b25;
  profile(root,[[.923,.118,.123],[1.12,.132,.122],[1.34,.113,.079],[1.71,.211,.117],
      [1.777,.124,.088],[1.822,.067,.067]],c,20);
  oval(neck,0,.099,0,.107,.166,.134,c,20);
  const arms=[],legs=[];
  for(const k of sides){
    const arm=node(root),leg=node(root);
    arm.position.set(k*.179,1.692,0);leg.position.set(.079*k,1.024,0);
    profile(arm,[[-.879,.033,.024,.32],[-.568,.049,.051,.172],[-.45,.055,.062,.025],[-.06,.067,.071],[.032,.053,.05]],c,20,8);
    profile(leg,[[-1.01,.036,.035],[-.77,.062,.068],[-.51,.053,.061,.061],[-.04,.081,.087],[.074,.069,.069]],c,20,8);
    arms.push(arm);legs.push(leg);
  }
  return {root,neck,arms,legs,s};
});
// The glass is part of the model so walls and other players also occlude the glare.
const glints=[];
for(const form of forms)for(const lens of form.lenses){
  const gate=node(form.head),strip=node(gate);
  gate.position.copy(lens.door);gate.position.z+=.028;
  box(gate,0,0,0,.104,.152,.009,0x939789,10);
  box(gate,0,0,.006,.089,.142,.006,0x262525,10);
  box(strip,0,0,.016,.099,.149,.004,0xfffae3,10);
  const smear=node(gate);
  box(smear,0,-.013,.018,.72,.012,.005,0xb7e6ec,10);
  box(smear,-.05,-.042,.016,.36,.006,.005,0xca7473,10);
  glints.push({strip,smear});
}
const reflections=core.palette.map(color=>{
  const root=node(),bag=node(root);
  oval(root,0,.071,0,.025,.032,.022,0x171719,10);
  box(root,0,.015,0,.075,.086,.02,0x181e30,10);
  box(root,0,.033,.012,.087,.013,.008,color,10);
  box(bag,0,.002,.023,.058,.068,.018,0x514339,10);
  for(const s of sides)box(root,s*.019,-.064,0,.026,.087,.015,0x13181b,10);
  return {root,bag};
});
const traps=Array.from({length:3},(_,i)=>{
  const root=node(scene),o=node(root);
  const edge=[vec(-.11,-.19),vec(.052,-.31),vec(.15,.16),vec(-.06,.39)];
  facePiece(o,edge,silverImage(11+i),0xffffff);
  edge.forEach((v,k)=>strut(o,v.toArray(),edge[(k+1)%4].toArray(),.003,.003,0xccd0ca,19,4));
  return root;
});
// Expose the attacking portrait inside the last fragment as the trap breaks.
const fragment=node(scene),shardFace=new T.PlaneGeometry(.31,.43);
const uv=shardFace.getAttribute('uv');
for(let i=0;i<uv.count;i++)uv.setXY(i,.555+.39*uv.getX(i),.06+.9*uv.getY(i));
piece(fragment,shardFace,0,0,0,0xffffff,6,[0,0,.14],texAtlas);
const splinters=Array.from({length:13},()=>{
  const root=node(scene);
  box(root,0,0,0,.028,.093,.003,0xcdcea9,10);
  return root;
});
const shadow=pool(scene,0,.01,0,2.77,1.58,.81);
for(const o of tracers)scene.add(o.root);
let lastZ=null,travel=0,vel=0,lastTime=-1;
function update(g,viewer,dt,t){
  const z=g.zasvet;
  const live=z&&!z.respawnAt&&!g.end&&!g.intro;
  const visible=point=>(g.effect?.kind!=='storm'||dist(camera.position,point)<5.2)&&core.enemyVisible(g,camera.position,point,viewer?.hidden);
  rig.visible=shadow.visible=!!live&&dist(z,camera.position)<39&&visible(z);
  const d=live&&g.decoy;
  const rushing=live&&z.phase==='hold'&&g.elapsed-z.since<.34;
  for(const [i,o] of tracers.entries()){
    const trace=live&&z.phase==='chase'&&options.glitch!==false&&(t+i*.35)%1.77<.42;
    o.root.visible=!!(i===0?d&&visible(d):rig.visible&&(trace||rushing)&&dist(z,camera.position)<25);
    if(!o.root.visible)continue;
    const loc=i?z:d;
    o.root.position.set(loc.x,core.floorY(loc),loc.z);
    o.root.rotation.y=loc.yaw;
    if(i){
      const lunge=rushing?clamp((g.elapsed-z.since)/.34,0,1):0;
      o.root.translateX(o.s*(.88-.48*lunge));o.root.translateZ(-.93-i*.52+lunge*2.35);
      if(!visible(o.root.position)||core.blocked(z,o.root.position,g)){o.root.visible=false;continue;}
      o.root.rotateX(.21+lunge*.37);
    }
    o.neck.position.set(.03,1.79,0);
    o.neck.rotation.z=.26;
    for(const [j,arm] of o.arms.entries())arm.rotation.z=sides[j]*.17;
  }
  traps.forEach((o,i)=>{
    const s=live&&g.shards?.[i];
    o.visible=!!s&&visible(s);
    if(s){o.position.set(s.x,core.floorY(s)+1.23,s.z);o.lookAt(camera.position);}
  });
  const a=live&&g.shatter&&visible(g.shatter)?g.elapsed-g.shatter.at:2;
  fragment.visible=a>=0&&a<.32;
  if(fragment.visible){
    fragment.position.set(g.shatter.x,core.floorY(g.shatter)+1.23-a*a*3,g.shatter.z);
    fragment.lookAt(camera.position);fragment.scale.setScalar(1-fade(.14,.32,a));
  }
  for(const [i,o] of splinters.entries()){
    o.visible=a>=0&&a<.62;
    if(!o.visible)continue;
    o.position.set(g.shatter.x+sin(7*i)*a,core.floorY(g.shatter)+max(.025,1.2+sin(4*i)*a-5*a*a),g.shatter.z+cos(7*i)*a);
    o.rotation.set(7*a,i,13*a);
  }
  if(!rig.visible){lastZ=null;vel=travel=0;return;}
  const at=g.elapsed,age=max(0,at-z.since),k=z.ceiling||0;
  const till=dt>0?1-exp(-dt*19):1;
  const hold=z.phase==='hold',patrol=z.phase==='patrol',changing=z.phase==='transform',back=z.phase==='return';
  const reset=!lastZ||lastTime>at||dist(z,rig.position)>2.6;
  const step=reset?0:dist(z,lastZ);
  travel+=step;vel+=((step/max(.01,dt))-vel)*till;
  lastZ={x:z.x,z:z.z};lastTime=at;
  const blend=reset||hold?1:till;
  rig.position.x+=(z.x-rig.position.x)*blend;
  rig.position.z+=(z.z-rig.position.z)*blend;
  if(blend<1&&!visible(rig.position)){rig.position.x=z.x;rig.position.z=z.z;}
  rig.position.y=core.floorY(z)+3.31*k;
  const diff=z.yaw-rig.rotation.y;
  rig.rotation.set(0,rig.rotation.y+Math.atan2(sin(diff),cos(diff))*blend,k*PI,'YXZ');
  shadow.position.set(rig.position.x,core.floorY(z)+.011,rig.position.z);
  shadow.rotation.z=z.yaw;shadow.visible=k<.2;
  glitches=options.glitch!==false;
  const phaseTime=patrol?1.5:changing?2.42+3.1*min(1,age/2.1):back?9.66+2.18*min(1,age/1.75):7.12;
  const q=phaseState(phaseTime);q.motion=t;
  q.hold=hold?fade(0,.27,age):0;q.shield=z.phase==='flee'&&at-z.blindedAt<.5?1-fade(0,.42,age):0;
  q.walk=travel/.8175;q.stride=travel/1.41;q.up=k;
  q.running*=clamp(vel*.55,0,1)*(1-q.hold);
  if(g.mayhem&&core.combat.dancing(g)){
    const beat=7.85*(at-g.danceAt);
    rig.position.y+=(1-k*2)*.24*Math.abs(sin(beat));
    rig.rotation.z+=.37*sin(beat);
    q.walk=beat;q.stride=beat;q.running=1;q.open=.65+.35*sin(beat);
  }
  q.wall=z.hitAt>at-.4?sin((at-z.hitAt)*PI/.4):0;
  if(patrol)q.open=z.focus||0;
  const glitch=glitches?max(q.cut,q.spark,hold?.92:(patrol?.34:.83)*max(0,sin(t*6.4))**16):0;
  q.shake=glitch*(noiseAt(floor(t*23))-.5);
  material(texAtlas).uniforms.fault.value.set(glitch*.65,floor(t*25)%71);
  for(const l of glints){l.strip.scale.x=.08+.92*q.open;l.smear.visible=glitch>.26;l.smear.scale.x=.6+glitch+q.shake;}
  for(const [i,p] of porters.entries())carry(p,i,q);
  const body=poseBody(q);
  for(const [i,l] of limbs.entries())poseArm(l,i,q,body.top);
  mirrors(t,q.cue,q.slide,glitch,body.origin,q.fall);
  for(const [i,o] of reflections.entries()){
    o.root.visible=i===viewer?.color&&(hold||patrol&&at%6.8<.84);
    if(!o.root.visible)continue;
    const lens=forms[1].lenses[0].center;
    if(hold){
      forms[1].head.add(o.root);o.root.position.copy(lens);o.root.position.z+=.055;o.root.scale.setScalar(.68);
    }else{
      broken[2].plate.add(o.root);o.root.position.set(0,0,.045);o.root.scale.setScalar(.86);
    }
    o.bag.visible=core.hasSatchel(g,viewer);
  }
}
return {update,faceSet,trunk};
})();
