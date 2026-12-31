const T = THREE;
const canvas = document.getElementById('view');
const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
const renderer=gl?new T.WebGLRenderer({canvas,context:gl}):rasterRenderer(canvas);
renderer.setClearColor(0x0b121e);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(67, 1, .019, 75);
scene.add(camera);
const clock = {value:0}, light = {value:1};
const winterFx={value:new T.Vector3()};
const outage = {value:0}, emergency = {value:0};
const lightEvent={value:new T.Vector3()},wingPower={value:new T.Vector4(1,1,1,1)};
// Mirrors the room boundaries in the fragment shader for sprites and
// the software renderer. The two connecting passages have no fixtures.
function bulbPower(x,z){
  if((z<-18&&z>-34)||(z<-38&&x<-20)||(x>17&&x<28&&z>-5&&z<6)||
     (x<-14.5&&x>-28&&z>-14&&z<-5))return 0;
  const power=wingPower.value;
  return z<-33?power.z:z>6?power.w:x<0?power.x:power.y;
}
const PI = Math.PI;
const world = new T.Group();
scene.add(world);
let seed = 83277;
function rnd() {
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function texture(w,h,paint,repeat=false) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  paint(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);
  if(repeat) tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return tex;
}
// Periodic layered noise for weathered plaster, linoleum, and varnish.
function field(n) {
  const data = Float32Array.from({length:n*n},()=>rnd()-.5);
  return (u,v)=>{
    const x=u*n, y=v*n, ix=Math.floor(x),iy=Math.floor(y);
    let s=x-ix, t=y-iy;
    s=s*s*(3-2*s); t=t*t*(3-2*t);
    const a=ix%n, b=(ix+1)%n, p=(iy%n)*n,q=((iy+1)%n)*n;
    return (data[p+a]*(1-s)+data[p+b]*s)*(1-t)+(data[q+a]*(1-s)+data[q+b]*s)*t;
  };
}
const noise = [4,8,16,32,64,128,256].map(field);
const plaster = texture(768,768,(ctx,w,h)=>{
  const raw=ctx.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h,i=(y*w+x)*4;
    const stain=noise[0](u,v)*.38+noise[1](u,v)*.44+noise[2](u,v)*.37+
      noise[3](u,v)*.34+noise[4](u,v)*.27+noise[5](u,v)*.26+noise[6](u,v)*.25;
    const grain=rnd()-.5;
    raw.data[i]=141+stain*135+grain*43;
    raw.data[i+1]=132+noise[3](u,v*.5)*65+noise[2](u,v)*33+grain*53;
    raw.data[i+2]=122+126*noise[5](u,v)+grain*75;
    raw.data[i+3]=255;
  }
  ctx.putImageData(raw,0,0);
  for(let i=0;i<38;i++){
    let x=rnd()*w,y=rnd()*h;
    ctx.beginPath();ctx.moveTo(x,y);
    for(let j=0;j<7;j++){
      x+=rnd()*23-10; y+=rnd()*18;
      ctx.lineTo(x,y);
    }
    ctx.lineWidth=rnd()*1.8+.4;
    ctx.strokeStyle='rgba(10,30,30,.47)';ctx.stroke();
  }
},true);
const white = texture(1,1,ctx=>{ctx.fillStyle='white';ctx.fillRect(0,0,1,1)});
const vertex = `
varying vec3 pos;
varying vec3 norm;
varying vec2 tex;
varying vec3 tint;
varying float kind;
attribute float surface;
attribute vec3 paint;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  pos=p.xyz;
  norm=normalize(mat3(modelMatrix)*normal);
  tex=uv; tint=paint; kind=surface;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const fragment = `
uniform float time;
uniform float torch;
uniform int teamCount;
uniform vec4 teamPos[4];
uniform vec3 teamAim[4];
uniform sampler2D teamDepth;
uniform vec3 winterFx;
uniform float outage;
uniform float emergency;
uniform vec3 lightEvent;
uniform vec4 wingPower;
uniform sampler2D patina;
uniform sampler2D decal;
uniform sampler2D grinMap;
uniform float smile;
uniform vec2 fault;
varying vec3 pos;
varying vec3 norm;
varying vec2 tex;
varying vec3 tint;
varying float kind;
float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float glow(vec3 delta,vec3 n,float radius){
  return (.12+.88*max(dot(normalize(delta),n),0.))/(1.+dot(delta,delta)/radius);
}
float teammateLight(vec3 n){
  float sum=0.;
  for(int i=0;i<4;i++){
    if(i>=teamCount)break;
    vec3 delta=pos-teamPos[i].xyz;
    float sq=dot(delta,delta);
    if(sq>256.||sq<.005)continue;
    float along=dot(delta,teamAim[i]);
    if(along<=0.||along*along<=.81*sq)continue;
    float invDist=inversesqrt(sq);
    vec3 ray=delta*invDist;
    float alignment=along*invDist;
    float angle=fract(atan(delta.z,delta.x+.00001)*.15915494+1.);
    float stop=texture2D(teamDepth,vec2(angle,(float(i)+.5)/4.)).r*16.;
    if(dot(delta.xz,delta.xz)>(stop+.13)*(stop+.13))continue;
    sum+=teamPos[i].w*smoothstep(.90,.981,alignment)*(.29+.81*max(0.,dot(-ray,n)))/(1.+.035*sq);
  }
  return sum;
}
void main(){
  vec3 n=normalize(norm);
  vec3 v=cameraPosition-pos;
  float dist=length(v);
  vec3 eye=(viewMatrix*vec4(pos,1.)).xyz;
  vec2 aim=eye.xy/max(.01,-eye.z);
  float depth=-pos.z, y=pos.y, x=pos.x;
  vec2 uv=abs(n.y)>.62?pos.xz:(abs(n.x)>.62?vec2(depth,y):pos.xy);
  vec3 stain=texture2D(patina,uv*.324).rgb;
  vec3 small=texture2D(patina,uv*1.41).rgb;
  vec3 base=tint;
  float ao=1.;
  float flicker=1.-lightEvent.z*(1.-smoothstep(.85,5.5,distance(pos.xz,lightEvent.xy)));
  bool passage=depth>18. && depth<34.;
  bool service=passage && x>23.;
  bool cellar=depth < -18.;
  bool lab=x>21. && depth>38.;
  bool unlit=passage || (depth>38. && x < -20.) ||
    (x>17. && x<28. && depth> -6. && depth<5.) ||
    (x < -14.5 && x > -28. && depth>5. && depth<14.);
  float zone=depth>33.?wingPower.z:depth< -6.?wingPower.w:x<0.?wingPower.x:wingPower.y;
  float mains=unlit ? 0. : zone*flicker*(1.-outage);
  float safety=emergency*(1.-smoothstep(4.,19.,length(vec2(x,depth+17.6))));
  float windowDepth=depth<26.?18.:34.;
  float moon=service?0.:1.-smoothstep(1.,4.7,abs(depth-windowDepth));
  if(passage && x < -23.)moon=.95;
  float windowPos=mod(x,4.)-2.;
  float aperture=1.-smoothstep(1.05,1.98,abs(windowPos));
  float a=length(aim-vec2(.045,-.072));
  float cone=(1.-smoothstep(.20,.46,a))*.68+.32*exp(-a*a*5.);
  cone+=.035*exp(-abs(a-.315)*76.);
  float torchPower=torch*cone*max(0.,dot(n,normalize(v))) / (1.+dist*dist*.035);
  if(teamCount>0&&(kind<6.5||(kind>8.5&&kind<9.5)||(kind>11.5&&kind<13.5)))
    torchPower+=teammateLight(n);
  vec3 shade=(vec3(.158,.191,.242)+n.y*.044)*(.24+.76*mains);
  vec3 overhead=vec3(3.75-mod(x+3.75,7.5),3.4-y,mod(depth+4.,8.)-4.);
  if(lab){
    shade*=.47;
    overhead=vec3(26.5-x,3.1-y,depth-46.);
    shade+=vec3(1.,.092,.029)*glow(overhead,n,8.)*mains;
  }else if(cellar){
    float dx=x < -14.?-29.-x:x>13.?26.-x:1.-x;
    overhead=vec3(dx,-.02-y,depth+30.);
    shade*=.34;
    shade+=vec3(.51,.28,.105)*glow(overhead,n,3.5)*mains;
  }else{
    shade+=vec3(.63,.74,.85)*glow(overhead,n,5.)*mains;
    shade+=vec3(.48,.62,.93)*glow(vec3(windowPos,2.-y,depth-windowDepth),n,3.6)*aperture*moon;
  }
  shade+=vec3(.98,.11,.047)*glow(overhead,n,7.)*safety;
  shade+=vec3(.81,.125,.09)*glow(vec3(-x,2.55-y,depth+17.6),n,3.3);
  vec3 spec=vec3(0.);
  if(kind<.5){
    base*=.69+.38*stain.r+.19*small.b;
  } else if (kind<1.5){
    float wear=stain.r+.23*(small.g-.5)+.22*(stain.b-.5);
    float boundary=y-1.42+.034*(stain.b-.5);
    float green=1.-smoothstep(-.008,.008,boundary);
    base=mix(vec3(.736,.68,.568),vec3(.161,.345,.27),green);
    float eroded=1.-smoothstep(.185,.24,wear-.074*green-.09*abs(y-1.62));
    base=mix(base,vec3(.51,.453,.372)*(.57+stain.g*.81),eroded);
    base*=.39+stain.r*.65+small.r*.34+stain.b*.11;
    base*=.91+.14*texture2D(patina,vec2(uv.x*2.1,y*.11)).g;
    ao*=.52+.48*smoothstep(0.,.5,min(y,3.47-y));
    if(moon>0. && y<2.8){
      float z=mod(x+.82-(y-1.)*.3,4.)-2.;
      float grid=(1.-smoothstep(1.24,1.58,abs(z)))*smoothstep(.01,.21,abs(z));
      shade+=vec3(.055,.105,.17)*grid*(1.-smoothstep(1.5,2.65,y))*moon;
    }
  } else if(kind<2.5){
    vec2 g=pos.xz/.46;
    vec2 id=floor(g), q=abs(fract(g)-.5);
    float seam=max(q.x,q.y);
    float tile=mod(id.x+id.y,2.);
    base=mix(vec3(.45,.372,.315),vec3(.31,.238,.194),tile);
    base*=.65+.24*hash(id)+.34*stain.r+.14*small.b;
    base*=1.-.53*smoothstep(.479-fwidth(seam),.497,seam);
    float wet=sat(stain.r*.97+small.b*.64-.23);
    vec3 r=reflect(-normalize(v),n);
    r.xz+=(small.gb-.5)*.084+(stain.gb-.5)*.086;
    vec3 reflected=pos+r*(3.4/max(.03,r.y));
    vec2 h=reflected.xz;
    float strip=exp(-abs(mod(h.x+3.75,7.5)-3.75)*2.1);
    float bulb=exp(-abs(mod(h.y+4.,8.)-4.)*1.3);
    vec3 gleam=lab?vec3(.8,.082,.026):vec3(.51,.58,.68);
    spec+=(gleam*mains+vec3(.65,.06,.02)*safety)*strip*bulb*wet;
    float side=mod(x+.6-depth*.74,4.)-2.;
    float lightBand=(1.-smoothstep(1.18,1.52,abs(side)))*smoothstep(.0,.11,abs(side));
    shade+=vec3(.12,.19,.3)*lightBand*moon;
    spec+=vec3(.13,.25,.42)*lightBand*moon*wet;
    spec+=vec3(.42,.062,.025)*exp(-abs(h.x)*1.4)*smoothstep(10.,17.,-depth)*wet;
    spec+=vec3(.25,.16,.07)*wet*torch*cone/(1.+dist*.05);
    ao*=.43+.57*smoothstep(0.,.58,min(depth+18.,50.-depth));
  } else if(kind<3.5){
    base*=.63+.52*stain.r+.19*stain.b;
    vec2 r=abs(fract(pos.xz/vec2(1.1,1.65))-.5);
    base*=1.-.39*smoothstep(.488,.502,max(r.x,r.y));
    ao*=.5+.5*smoothstep(.0,.54,min(depth+18.,50.-depth));
  } else if(kind<4.5){
    vec3 grain=texture2D(patina,vec2(uv.x*2.8,y*.21)).rgb;
    base*=.48+.38*stain.r+.6*grain.r+.12*small.g;
  } else if(kind<5.5){
    base=texture2D(decal,tex).rgb*tint*(.81+.28*stain.r);
  } else if(kind<6.5){
    // Displace a few scan lines inside this portrait only. Normal depth
    // testing keeps the effect behind walls and other foreground objects.
    vec2 sampleUV=tex;
    float split=0.;
    if(fault.x>0.){
      float row=floor(tex.y*58.);
      float noiseId=mod(row*row*7.+row*13.+fault.y*19.,71.);
      if(noiseId<12.){
        sampleUV.x+=(noiseId-5.5)*.021*fault.x;
        split=.023*fault.x;
      }
    }
    base=texture2D(decal,sampleUV).rgb;
    if(smile>0.){
      // Register the lips in local portrait UVs. Keep both eyes stationary.
      float s=smoothstep(0.,1.,smile);
      vec2 uv=sampleUV-vec2(.5,.263);
      float mouth=1.-smoothstep(.085,.225,length(uv*vec2(.72,1.3)));
      float pull=.062*pow(min(1.,abs(uv.x)*5.),2.);
      vec2 a=uv-vec2(0.,s*pull);
      a/=vec2(1.+s*.48,1.+s*1.35);
      vec2 b=vec2(a.x*1.48,a.y*2.35+pull);
      vec3 lips=texture2D(decal,sampleUV+(a-uv)*mouth).rgb;
      vec3 teeth=texture2D(grinMap,sampleUV+(b-uv)*mouth).rgb;
      base=mix(lips,teeth,smoothstep(.15,.88,s)*smoothstep(.4,.55,1.-tex.y));
    }
    if(split>0.){
      base.r=texture2D(decal,sampleUV+vec2(split,0.)).r;
      base.b=texture2D(decal,sampleUV-vec2(split,0.)).b;
    }
    shade=vec3(.78,.82,.89)+.14*shade;
    ao=.64+.36*smoothstep(.0,.3,min(1.-tex.y,tex.y));
    torchPower*=.6;
  } else if(kind<7.5){
    base=texture2D(decal,tex).rgb;
    shade=vec3(1.);
    torchPower=0.;
  } else if(kind<8.5){
    shade=vec3(1.28)*mains+vec3(.97,.045,.02)*safety;
    torchPower=0.;
  } else if(kind<9.5){
    base*=.74+.44*small.b;
    shade+=vec3(.15,.14,.12);
  } else if(kind<10.5){
    shade=vec3(1.);
    torchPower=0.;
  } else if(kind>13.5){
    vec3 handNormal=mat3(viewMatrix)*n;
    float fill=max(0.,dot(handNormal,normalize(vec3(.48,.82,.62))));
    if(kind>14.5)base=texture2D(decal,tex).rgb;
    shade=vec3(.49,.51,.56)+fill*vec3(.54,.51,.43);
    spec+=vec3(.39,.37,.31)*pow(fill,23.)*(kind>14.5?.22:1.);
    torchPower=0.;
  } else if(kind>12.5){
    // Soft vinyl with a broad highlight and a slightly translucent edge.
    vec3 normalView=mat3(viewMatrix)*n;
    float fill=max(0.,dot(normalView,normalize(vec3(.48,.81,.53))));
    float rim=pow(1.-sat(dot(n,normalize(v))),3.);
    float gloss=pow(max(0.,dot(normalView,normalize(vec3(.3,.55,.84)))),29.);
    float inHand=1.-smoothstep(.31,.67,dist);
    vec3 soft=vec3(.46,.43,.48)+fill*vec3(.5,.53,.53);
    shade=mix(shade+vec3(.22,.19,.19)+.10*fill,soft,inHand);
    spec+=vec3(.9,.83,.8)*(.26*gloss+.07*rim)*(.42+.58*max(inHand,min(1.,torchPower)));
    torchPower*=.59*(1.-inHand);
  } else if(kind>11.5){
    float sheen=pow(max(0.,dot(mat3(viewMatrix)*n,normalize(vec3(.32,.93,.1)))),15.);
    spec+=vec3(.85,.83,.72)*sheen*(.15+.9*torchPower);
    shade+=vec3(.06,.07,.08);
  } else {
    shade=vec3(.54,.57,.65)+n.y*.25;
    spec+=vec3(.15,.18,.2)*pow(max(0.,dot(mat3(viewMatrix)*n,normalize(vec3(.32,.93,.1)))),20.);
    torchPower=0.;
  }
  // A small neutral floor for nearby surfaces, even in a blackout. No
  // change to lights, face effects, held props or the flashlight beam.
  if(kind<5.5||(kind>8.5&&kind<9.5)||(kind>11.5&&kind<13.5)){
    float closeFill=1.-smoothstep(.38,2.,dist);
    shade=max(shade,vec3(.236,.265,.303)*closeFill);
  }
  shade+=vec3(1.19,.982,.689)*torchPower;
  vec3 col=(base*shade+spec)*ao;
  col=mix(col,vec3(.043,.079,.128)*(1.-.52*outage),1.-exp(-dist*.031));
  if(winterFx.y>0. && dist>.6){
    float phase=pos.x*.74+pos.z*.46+(winterFx.y>.9?time*2.9:0.);
    vec3 band=.5+.5*cos(vec3(0.,2.094,4.189)+phase);
    col+=band*band*(.12+base*.67)*(.62+.38*n.y);
  }
  if(winterFx.z>0. && dist>.5)col*=1.-.975*winterFx.z*smoothstep(.35,1.35,dist);
  if(winterFx.x>0.)col=mix(col,vec3(.58,.68,.78),smoothstep(.85,5.,dist));
  col*=1.-.38*smoothstep(.35,1.42,length(aim));
  col+=(hash(gl_FragCoord.xy)-.5)*.021;
  gl_FragColor=vec4(col,1.);
}`;
const programs = new Map();
function material(map=white) {
  if(!programs.has(map)) programs.set(map,new T.ShaderMaterial({
    vertexShader:vertex, fragmentShader:fragment,
    uniforms:{...teamLight.uniforms,time:clock,torch:light,outage,emergency,winterFx,lightEvent,wingPower,patina:{value:plaster},decal:{value:map},grinMap:{value:white},smile:{value:0.},fault:{value:new T.Vector2()}},
    extensions:{derivatives:true}
  }));
  return programs.get(map);
}

// Bake each static assembly into one vertex buffer per texture.
const batches=new Map();
function piece(parent,geometry,x,y,z,color,kind,rotation=[0,0,0],map=white) {
  if(!batches.has(parent)) batches.set(parent,new Map());
  const batch=batches.get(parent);
  if(!batch.has(map)) batch.set(map,{position:[],normal:[],uv:[],paint:[],surface:[],indices:[]});
  const data=batch.get(map);
  const c=new T.Color(color).convertLinearToSRGB();
  const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation));
  matrix.setPosition(x,y,z);
  geometry.applyMatrix4(matrix);
  const {position,normal,uv}=geometry.attributes;
  const index=geometry.index?.array;
  // Keep the original shared vertices on the GPU. The CPU rasterizer
  // consumes consecutive triangles, so expand directly into its batch.
  const indexed=typeof gl!=='undefined'&&gl;
  const offset=data.surface.length,count=index?.length??position.count;
  if(indexed)for(let k=0;k<count;k++)data.indices.push(offset+(index?index[k]:k));
  const size=indexed?position.count:count;
  for(let k=0;k<size;k++){
    const i=!indexed&&index?index[k]:k;
    data.position.push(position.getX(i),position.getY(i),position.getZ(i));
    data.normal.push(normal.getX(i),normal.getY(i),normal.getZ(i));
    data.uv.push(uv?uv.getX(i):0,uv?uv.getY(i):0);
    data.paint.push(c.r,c.g,c.b);
    data.surface.push(kind);
  }
  geometry.dispose();
}
function bake() {
  for(const [parent,batch] of batches) for(const [map,data] of batch){
    const geometry=new T.BufferGeometry();
    if(data.indices.length)geometry.setIndex(data.indices);
    geometry.setAttribute('surface',new T.Uint8BufferAttribute(data.surface,1));
    for(const [k,size] of Object.entries({position:3,normal:3,paint:3,uv:2})){
      geometry.setAttribute(k,new T.Float32BufferAttribute(data[k],size));
    }
    const mesh=new T.Mesh(geometry,material(map));
    // The local transform is already baked into these vertices. Hinges,
    // hands and other animated parents still move their child meshes.
    mesh.matrixAutoUpdate=false;
    parent.add(mesh);
  }
  batches.clear();
}
function box(parent,x,y,z,w,h,d,color,kind=0,rot) {
  piece(parent,new T.BoxGeometry(w,h,d),x,y,z,color,kind,rot);
}
function panel(parent,x,y,z,w,h,angle,map,kind=5){
  piece(parent,new T.PlaneGeometry(w,h),x,y,z,0xffffff,kind,[0,angle,0],map);
}
function bar(parent,start,end,r,color,kind=0,sides=8,r2=r) {
  const a=new T.Vector3(...start), b=new T.Vector3(...end);
  const axis=b.clone().sub(a);
  const mid=a.clone().lerp(b,.5);
  const g=new T.CylinderGeometry(r2,r,axis.length(),sides);
  const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  g.applyQuaternion(q);
  piece(parent,g,mid.x,mid.y,mid.z,color,kind);
}
// Rings are [height, half width, half depth, depth offset, side offset].
// Use a softly squared cross-section on the pack, rounder on the hood.
function garment(root,levels,color,segments=12,square=.84,wrinkle=.01,kind=9){
  const vertices=[];
  const profile=v=>Math.sign(v)*Math.pow(Math.abs(v),square);
  const rows=levels.map(([y,w,d,z=0,x=0])=>{
    const row=[];
    for(let i=0;i<segments;i++){
      const angle=2*PI*i/segments;
      const shift=(rnd()-.5)*wrinkle;
      row.push([x+(w+shift)*profile(Math.cos(angle)),y+shift*.6,z+(d+shift)*profile(Math.sin(angle))]);
    }
    return row;
  });
  for(let j=1;j<rows.length;j++){
    const lo=rows[j-1],hi=rows[j];
    for(let i=0;i<segments;i++){
      const k=(i+1)%segments;
      vertices.push(...lo[i],...hi[i],...hi[k],...hi[k],...lo[k],...lo[i]);
    }
  }
  for(const [row,reverse] of [[rows[0],false],[rows[rows.length-1],true]]){
    for(let i=1;i<segments-1;i++){
      if(reverse)vertices.push(...row[0],...row[i+1],...row[i]);
      else vertices.push(...row[0],...row[i],...row[i+1]);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.computeVertexNormals();
  piece(root,geo,0,0,0,color,kind);
}
function part(parent,x,y,z,ry=0) {
  const p=new T.Group();
  p.position.set(x,y,z);
  p.rotation.y=ry;parent.add(p);
  return p;
}
const blur=texture(128,128,(ctx)=>{
  const grad=ctx.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'#fff');grad.addColorStop(.24,'#ffffff95');
  grad.addColorStop(.6,'#ffffff26');grad.addColorStop(1,'#ffffff00');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
});
function pool(parent,x,y,z,w,h,opacity=.78,angle=-PI/2) {
  const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,color:0x000000,opacity,map:blur
  }));
  plane.position.set(x,y,z);plane.rotation.x=angle;parent.add(plane);
  return plane;
}
function halo(parent,x,y,z,w,h,color,opacity) {
  const sprite=new T.Sprite(new T.SpriteMaterial({
    map:blur, color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false
  }));
  sprite.position.set(x,y,z);sprite.scale.set(w,h,1);parent.add(sprite);
  return sprite;
}
function plaque(text,fg,bg,w=512,h=256,size=155){
  return texture(w,h,(ctx)=>{
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle=fg;ctx.lineWidth=7;ctx.strokeRect(10,10,w-20,h-20);
    ctx.fillStyle=fg;ctx.font='bold '+size+'px Arial, sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(text,w/2,h*.54,w*.83);
    for(const x of [25,w-25])for(const y of [26,h-26]){
      ctx.beginPath();ctx.arc(x,y,5,0,PI*2);ctx.fill();
    }
  });
}
