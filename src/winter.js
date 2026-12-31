// One specific school holiday. The explicit UTC offset is independent of
// the browser's locale. Check the deadline in the render loop, even in menus.
const {winterStart,winterEnd}=core;
function schoolWinter(build){
  let offset=0;
  return {
    art:null,
    now:()=>Date.now()+offset,
    tick(){
      if(core.holiday(this.now())){
        if(!this.art)this.art=build();
      }else if(this.art){
        this.art.remove();
        this.art=null;
      }
    },
    sync(serverTime){
      if(!Number.isFinite(serverTime))return;
      offset=serverTime-Date.now();
      this.tick();
    }
  };
}
function syncWinterTime(event){
  // Static/offline copies use the device clock. For hosted games correct
  // a skewed device clock once, without blocking startup or polling a room.
  if(location.protocol==='file:'||location.hostname.endsWith('.github.io')||
     Date.now()<winterStart-86400000||Date.now()>winterEnd+86400000)return;
  const start=performance.now();
  fetch('/health',{cache:'no-store'}).then(reply=>{
    const stamp=Date.parse(reply.headers.get('Date'));
    const elapsed=performance.now()-start;
    if(reply.ok&&Number.isFinite(stamp)&&elapsed<4000&&Math.abs(stamp-Date.now())>3000)
      event.sync(stamp+elapsed/2);
  }).catch(()=>{});
}

// Decorations only. All meshes are children of removable roots, outside
// the collision map, room snapshots, random loot and monster simulation.
function buildWinter(){
  const roots=[],nearby=[],maps=[],lamps=[];
  let snow,cap;
  const oldSeed=seed;
  seed=19981231;
  const red=0xb6292a,berry=0x8c1c23,cream=0xffeed1,gold=0xf5b54f,ice=0xabe7ff;
  const colours=[0xffb33e,0xe73932,0x6be3ae,0xffd77b,0x65b6ff,0xef5444];
  const sides=[-1,1];
  function mount(parent,x=0,y=0,z=0,angle=0){
    const group=part(parent,x,y,z,angle);
    group.name='winter-1998';
    roots.push(group);
    if(parent===world)nearby.push(group);
    return group;
  }
  function paint(w,h,draw){
    const map=texture(w,h,draw);
    maps.push(map);
    return map;
  }
  function oval(o,x,y,z,w,h,d,c,kind=9){
    const geo=new T.SphereGeometry(1,8,5);
    geo.scale(w,h,d);
    piece(o,geo,x,y,z,c,kind);
  }
  // Folded, five-point foil star. Alternating ridge and valley facets.
  function star(o,x,y,z,r,color,kind=12){
    const pts=[];
    for(let i=0;i<10;i++){
      const a=i*PI/5,b=a+PI/5,u=i%2?.43:1,v=i%2?1:.43;
      for(const s of sides){
        const p=[-Math.sin(a)*r*u,Math.cos(a)*r*u,0],q=[-Math.sin(b)*r*v,Math.cos(b)*r*v,0];
        pts.push(0,0,s*r*.27,...(s===1?p:q),...(s===1?q:p));
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.computeVertexNormals();
    piece(o,geo,x,y,z,color,kind);
  }
  function bauble(o,x,y,z,len,r,c){
    bar(o,[x,y,z],[x,y-len,z],.005,0x755331,0,4);
    bar(o,[x,y-len+.01,z],[x,y-len-.024,z],r*.27,gold,12,6);
    oval(o,x,y-len-r,z,r,r,r,c,12);
    oval(o,x-r*.32,y-len-r*.65,z+r*.88,r*.13,r*.18,r*.06,cream,10);
  }
  function frostCrown(o,base,width,count){
    for(let i=0;i<count;i++){
      const a=i/(count-1)*2-1;
      const x=width*a,y=base-.18*a*a,z=.15-.32*a*a;
      const point=[x*1.36,y+(i%2?.37:.64)*(1-.22*Math.abs(a)),z-.18];
      bar(o,[x,y,z],point,.147, i%2?0x4c879e:0x9fd6e5,12,5,.004);
      bar(o,[x-.043,y,z+.107],point,.038,0xd3f5ff,9,4,.002);
    }
  }
  // Each ornament follows the same transform and occlusion as the face.
  ravil.heads.forEach((head,i)=>{
    const o=mount(head);
    if(i===0){
      cap=o;
      garment(o,[[.632,.724,.249,-.063],[.78,.681,.267,-.063],[.934,.518,.23,-.06,.062],
        [1.124,.37,.186,-.056,.152],[1.235,.208,.134,-.044,.29],[1.27,.065,.09,-.031,.446]],red,22,.86,.036);
      bar(o,[.35,1.19,-.045],[.783,.871,.041],.151,berry,9,9,.056);
      oval(o,.795,.826,.05,.153,.163,.149,cream);
      garment(o,[[.554,.705,.246,-.05],[.594,.758,.283,-.046],[.736,.75,.286,-.054],[.79,.673,.253,-.048]],cream,24,.82,.026);
      for(let j=0;j<20;j++){
        const a=PI*j/19;
        oval(o,.705*Math.cos(a),.606+rnd()*.076,.218*Math.sin(a)-.04,.094,.102,.056,j%3?cream:0xe6d6b7);
      }
      star(o,-.446,.69,.225,.114,red);
    }else if(i===1){
      // Twisted antlers bound with red wire and the last glass ornaments.
      for(const s of sides){
        const branch=[[.52,.38,-.1],[.84,.694,-.09],[1.08,.973,-.052],[1.026,1.343,-.12]];
        for(let j=1;j<branch.length;j++){
          const [x,y,z]=branch[j-1],[u,v,w]=branch[j];
          bar(o,[s*x,y,z],[s*u,v,w],.104/j,0xb89062,9,7,.074/j);
          bar(o,[s*u,v,w],[s*(u+(j===2?-.21:.21)),v+.226,w-.03],.06/j,0xe2c188,9,6,.007);
        }
        bauble(o,s*.986,.91,-.007,s>0?.4:.24,.116,red);
        bauble(o,s*1.186,1.514,-.078,.62,.074,gold);
      }
      star(o,0,.808,.142,.209,0xef4e39,10);
    }else{
      // The third head already hangs upside down.
      frostCrown(o,.682,.636,9);
      bar(o,[-.62,.592,.048],[.62,.592,.048],.074,0x6f292d,9);
      star(o,0,.594,.17,.146,gold,10);
    }
  });
  const nikita=mount(zasvetModel.faceSet);
  frostCrown(nikita,.82,.716,11);
  for(const s of sides){
    for(let j=0;j<3;j++){
      const x=s*(.516+j*.06);
      bar(nikita,[x,-.058,.114],[x+s*.041,-.435-.182*(j%2),.017],.058,ice,12,5,.003);
    }
  }
  const collar=mount(zasvetModel.trunk);
  garment(collar,[[.46,.176,.143],[.51,.203,.162],[.59,.166,.149],[.61,.135,.112]],0x557c95);
  for(let i=0;i<5;i++)box(collar,-.109,.45-i*.063,.166,.1,.066,.032,i%2?ice:0x31546c,9,[0,0,-.077]);

  avatars.forEach(({head,jacket,pack},i)=>{
    const knit=core.palette[i],o=mount(head);
    garment(o,[[.204,.152,.172,-.012],[.259,.156,.159,-.008],[.341,.127,.134,-.012],
      [.392,.081,.099,0,.023],[.415,.032,.05,0,.034]],knit,14,.91,.008);
    garment(o,[[.202,.157,.182,-.013],[.264,.165,.18,-.013]],cream,16,.91,.005);
    for(let j=0;j<16;j++){
      const a=PI*j/8;
      box(o,.156*Math.cos(a),.232,.177*Math.sin(a)-.012,.013,.047,.015,knit,9,[0,-a,0]);
    }
    oval(o,.04,.435,.008,.058,.061,.061,cream);
    const scarf=mount(jacket);
    garment(scarf,[[.499,.191,.157,-.012],[.55,.181,.172,-.012],[.606,.162,.178,-.019]],knit,15,.9,.008);
    for(let j=0;j<5;j++)box(scarf,.102,.477-j*.051,-.144,.083,.053,.031,j%2?cream:knit,9);
    for(let j=0;j<5;j++)box(scarf,.07+.016*j,.217,-.144,.009,.05,.018,cream,9);
    const tag=mount(pack);
    star(tag,.119,.265,.133,.05,gold);
  });
  const torch=mount(lamp);
  for(let i=0;i<4;i++){
    const z=-.269-.014*i;
    bar(torch,[0,0,z],[0,0,z-.012],.0719,i%2?0xc52c26:cream,11,18);
  }
  star(torch,-.032,.056,-.287,.014,0xfcc778,11);

  // Hand-painted cloth and cut paper, shared between both wings.
  function flake(c,x,y,r){
    c.save();c.translate(x,y);
    c.lineWidth=r*.066;c.lineCap='round';c.beginPath();
    for(let i=0;i<6;i++){
      c.rotate(PI/3);
      c.moveTo(0,0);c.lineTo(0,-r);
      for(const h of [.46,.7])for(const s of sides){
        c.moveTo(0,-r*h);c.lineTo(r*.21*s,-r*(h+.17));
      }
    }
    c.stroke();c.restore();
  }
  function fabric(title,bg){
    return paint(1024,176,(c,w,h)=>{
      c.fillStyle=bg;c.fillRect(0,0,w,h);
      c.strokeStyle='#deb669';c.lineWidth=4;c.strokeRect(7,7,w-14,h-14);
      c.lineWidth=1;c.strokeRect(15,15,w-30,h-30);
      for(const s of sides)flake(c,w/2+s*431,h*.5,46);
      c.textAlign='center';c.textBaseline='middle';c.font='bold 98px Georgia, serif';
      c.fillStyle='#280f18';c.fillText(title,w/2+3,h*.55+4,750);
      c.fillStyle='#ffe9ae';c.fillText(title,w/2,h*.55,750);
      for(let j=0;j<w;j++){
        c.fillStyle='rgba(10,5,7,'+(.065+.057*Math.sin(j*.106)+rnd()*.045)+')';
        c.fillRect(j,0,1,h);
      }
      for(let i=0;i<4600;i++){
        c.fillStyle=i%2?'#eadbac30':'#2714163c';
        c.fillRect(rnd()*w,rnd()*h,rnd()*4+1,1);
      }
    });
  }
  const banner=fabric('С НОВЫМ ГОДОМ!','#a42124'),theatre=fabric('ЁЛКА   •   1998','#145145');
  const poster=paint(384,536,(c,w,h)=>{
    c.fillStyle='#e2ce9b';c.fillRect(0,0,w,h);
    c.fillStyle='#173e44';c.fillRect(12,12,360,411);
    c.save();c.translate(233,162);
    c.fillStyle='#e8ca85';c.beginPath();c.arc(0,0,101,0,PI*2);c.fill();
    c.fillStyle='#a22d1e';c.beginPath();
    for(let k=0;k<10;k++){
      const a=k*PI/5,r=k%2?34:88;
      c.lineTo(r*Math.sin(a),-r*Math.cos(a));
    }
    c.fill();c.restore();
    for(let i=0;i<290;i++){
      c.fillStyle='#fff5d5a0';c.fillRect(16+rnd()*348,16+rnd()*387,3,3);
    }
    for(const [x,y,t] of [[329,281,86],[141,205,149],[58,136,208]]){
      for(let i=0;i<4;i++){
        c.fillStyle='#0a2728';const Y=y+i*37;
        c.beginPath();c.moveTo(x,Y);c.lineTo(x+t*.38,Y+t*.5);
        c.lineTo(x-t*.39,Y+t*.5);c.fill();
      }
    }
    c.font='bold 42px Georgia, serif';c.textAlign='center';
    c.fillStyle='#fff2ca';c.fillText('31 ДЕКАБРЯ',192,60,320);
    c.fillStyle='#9d241e';c.fillText('МАСКАРАД',192,470,337);
    c.font='bold 28px monospace';c.fillStyle='#142b36';c.fillText('АКТОВЫЙ ЗАЛ   23:47',192,511,346);
    c.fillStyle='#5e382752';
    for(let n=0;n<2300;n++)c.fillRect(rnd()*w,rnd()*h,1+rnd()*4,1+rnd()*2);
    c.fillRect(192,2,3,h);c.fillRect(0,268,w,2);
  });
  // Strings and their coloured halos each share a draw call per span.
  function glow(o,points){
    if(!gl||!points.length)return;
    const geo=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(...p)));
    geo.setAttribute('color',new T.Float32BufferAttribute(points.flatMap(p=>new T.Color(p[3]).convertLinearToSRGB().toArray()),3));
    const m=new T.PointsMaterial({size:.56,map:blur,transparent:true,vertexColors:true,
      depthWrite:false,opacity:.58,blending:T.AdditiveBlending});
    const chain=new T.Points(geo,m);
    o.add(chain);lamps.push({o,m,phase:rnd()*6.28});
  }
  function string(o,len,sag,count,pendants=true){
    const points=[];
    const position=u=>[(u-.5)*len,-4*sag*u*(1-u),.043*Math.sin(PI*2*u)];
    for(let i=0;i<count;i++){
      const [x,y,z]=position((i+.5)/count),c=colours[i%colours.length];
      bar(o,position(i/count),position((i+1)/count),.011,0x211c13,0,4);
      bar(o,[x,y,z],[x,y-.068,z],.024,0x413526,0,5);
      const bulb=new T.OctahedronGeometry(.053);
      bulb.scale(.79,1.22,.79);piece(o,bulb,x,y-.106,z,c,8);
      points.push([x,y-.106,z,c]);
      if(pendants&&i%5===2){
        const h=.29+(i%3)*.07;
        bar(o,[x,y-.09,z],[x,y-h,z],.004,0xc3b598,9,3);
        star(o,x,y-h-.063,z,.117,i%2?cream:gold,9);
      }
    }
    glow(o,points);
  }
  function span(x,y,z,angle,width,sag,n,stars=true){
    const o=mount(world,x,y,z,angle);
    for(const s of sides)bar(o,[s*width/2,0,0],[s*width/2,3.46-y,0],.011,0x211c13,0,4);
    string(o,width,sag,n,stars);
    return o;
  }
  const arch=span(0,3.32,10.22,0,6.42,.34,21,false);
  panel(arch,0,-.816,0,3.76,.592,0,banner);
  panel(arch,0,-.816,-.007,3.76,.592,PI,banner);
  for(const s of sides){
    bar(arch,[s*1.76,-.22,0],[s*1.76,-.62,0],.011,0xd1ae7c);
    bauble(arch,s*2.35,-.153,0,.68,.139,red);
    bauble(arch,s*2.69,-.091,0,.94,.084,gold);
  }
  for(const [x,z,r] of [[-3.98,10.14,0],[4.12,10.14,0],[3.57,5.855,PI],
    [-18.34,-14.147,PI],[7.74,-37.856,0],[-17.16,9.853,PI]]){
    const o=mount(world,x,1.852,z,r);
    panel(o,0,0,0,.775,1.081,0,poster);
    box(o,0,.539,.006,.296,.071,.016,0xa18b69);
  }
  span(0,3.29,17.54,PI,5.74,.22,19,false);
  for(const z of [-12.66,-4.76,4.27])span(0,3.33,z,0,4.13,.37,13);
  for(const x of [-21.12,-6.27,6.27,21.12]){
    span(x,3.31,8,PI/2,4.08,.40,13);
    span(x,3.31,-16,PI/2,4.08,.39,13);
  }
  for(const x of [-16,-4,4,16])span(x,3.35,-36,PI/2,4.12,.34,14);
  for(const z of [-29.36,-22.29])span(-26,3.28,z,0,4,.34,15);
  span(-15,3.32,-3,0,10,.59,25);
  span(-15,3.32,4,0,10,.59,25);
  const stage=mount(world,0,2.719,-45.64);
  panel(stage,0,0,0,5.79,.874,0,theatre);
  for(const side of sides){
    span(side*5.59,3.391,-44.825,0,11.18,.59,32,false);
    for(let j=0;j<4;j++)bauble(stage,(3.66+j*.86)*side,.738,.23,.99+(j%3)*.289,.111+j*.017,j%2?gold:red);
  }
  // Serrated tiers, needles, glass ornaments and a star. The indoor tree
  // stands entirely on the bench, clear of the slipper on its other end.
  function tree(o){
    bar(o,[0,0,0],[0,.66,0],.114,0x483021,4,9,.074);
    bar(o,[0,.02,0],[0,.218,0],.195,0x8c362e,9,9,.22);
    const lights=[];
    for(let layer=0;layer<7;layer++){
      const r=.651-.077*layer,y=.324+layer*.246;
      const n=24,points=[];
      for(let i=0;i<n;i++){
        const a=i*2*PI/n+layer*.382,len=r*(i%2?.83:1);
        points.push([Math.cos(a)*len,y+rnd()*.076+(i%2?.047:0),Math.sin(a)*len]);
      }
      const verts=[];
      for(let j=0;j<n;j++){
        const a=points[j],b=points[(j+1)%n];
        verts.push(...b,...a,0,y+.61,0,...a,...b,0,y+.11,0);
        if(j%2===0)bar(o,[a[0]*.39,y+.344,a[2]*.39],a,.055,0x33684b,9,5,.004);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.computeVertexNormals();
      piece(o,geo,0,0,0,layer%2?0x144532:0x1e563a,9);
      for(let j=0;j<12;j++){
        const a=j*PI/6+layer*.45,c=colours[(j+layer)%colours.length];
        const x=r*.886*Math.sin(a),z=r*.886*Math.cos(a),Y=y+.113+.046*Math.sin(a*2);
        if(j%3===0)oval(o,x,Y,z,.071,.072,.071,j%2?red:gold,12);
        else{
          piece(o,new T.OctahedronGeometry(.039),x,Y,z,c,10);
          lights.push([x,Y,z,c]);
        }
      }
    }
    bar(o,[0,2.103,0],[0,2.395,0],.014,gold,9);
    star(o,0,2.314,0,.253,0xf14a27,10);
    glow(o,lights);
  }
  const fir=mount(world,4.83,.4955,15.92,-PI/2);
  fir.scale.set(.806,.99,.806);tree(fir);
  for(const [x,z] of [[-10,-24.3],[13,-28.3]]){
    const outdoor=mount(world,x,-.18,z);
    outdoor.scale.setScalar(1.945);tree(outdoor);
  }
  for(const [x,w,h,z] of [[4.39,.26,.28,15.674],[5.265,.28,.218,15.72],[5.307,.223,.29,16.128]]){
    const o=mount(world,x,.496,z);
    box(o,0,h/2,0,w,h,w,z>16?0x164449:red,9);
    box(o,0,h/2,0,w+.006,h+.008,.048,gold,12);
    box(o,0,h/2,0,.045,h+.009,w+.006,gold,12);
  }

  // A single painted pane is repeated on the courtyard side. Leave the
  // centre clear so the silhouette in the opposite wing can still be seen.
  if(gl){
    const frost=paint(512,320,(c,w,h)=>{
      const mist=c.createLinearGradient(0,0,0,h);
      mist.addColorStop(0,'#c4e0ff8d');mist.addColorStop(.24,'#87bad309');
      mist.addColorStop(.66,'#a4d5e60a');mist.addColorStop(1,'#beddf3d4');
      c.fillStyle=mist;c.fillRect(0,0,w,h);
      function fern(x,y,a,l,depth){
        const X=x+Math.sin(a)*l,Y=y-Math.cos(a)*l;
        c.lineWidth=.34+.31*depth;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
        if(depth>0)for(const d of sides)for(const f of [.42,.74]){
          fern(x+f*(X-x),y+f*(Y-y),a+d*(.44+rnd()*.49),l*(.27+rnd()*.21),depth-1);
        }
      }
      c.strokeStyle='#e3f6ffc5';
      for(let j=0;j<35;j++)fern(rnd()*w,h,rnd()-.5,20+rnd()*93,3);
      for(let j=0;j<80;j++){
        c.fillStyle='#b8d5ee85';c.fillRect(rnd()*w,0,rnd()*3,3+rnd()**3*66);
      }
      flake(c,96,116,43);flake(c,404,84,29);flake(c,299,238,32);
    });
    function decal(o,map,w,h,opacity=1){
      const m=new T.MeshBasicMaterial({map,transparent:true,opacity,side:T.DoubleSide,depthWrite:false});
      const mesh=new T.Mesh(new T.PlaneGeometry(w,h),m);
      o.add(mesh);return mesh;
    }
    for(const {x,z,w,d} of core.panes){
      const side=d>w;
      for(let i=2-Math.max(w,d)/2;i<Math.max(w,d)/2;i+=4){
        decal(mount(world,side?x:x+i,1.98,side?z+i:z,side?PI/2:0),frost,3.187,2.035,.74);
      }
    }
    const tread=paint(128,256,(c,w,h)=>{
      c.fillStyle='#c9d8e6';
      for(let i=0;i<3200;i++){
        const x=rnd()-.5,y=rnd();
        if((x/.45)**2+((y-.362)/.33)**2<1||(x/.38)**2+((y-.841)/.143)**2<1)
          c.fillRect((x+.5)*w,y*h,rnd()*4,rnd()*3);
      }
      for(let i=1;i<13;i++)c.clearRect(0,i*19,w,7);
    });
    for(let i=0;i<12;i++){
      const side=i%2?1:-1;
      const o=mount(world,.747+side*.126+Math.sin(i*.437)*.33,.012,17.42-i*.513,side*.114);
      decal(o,tread,.178,.354,.73-i*.029).rotation.x=-PI/2;
    }
    const yard=mount(world,0,-.153,-26);
    box(yard,0,0,0,47.95,.016,15.92,0xb5c6e4,9);
    snow=part(yard,0,0,0);
    makeSnow(snow,46,16,1150);
  }
  function makeSnow(o,w,d,n){
    const p=new Float32Array(n*3);
    for(let i=0;i<n;i++){
      p[3*i]=w*(rnd()-.5);p[3*i+1]=rnd()*12;p[3*i+2]=d*(rnd()-.5);
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.BufferAttribute(p,3));
    const m=new T.PointsMaterial({color:0xe2f3ff,size:.065,map:blur,transparent:true,depthWrite:false,opacity:.91});
    for(const y of [0,12]){
      const cloud=new T.Points(geom,m);cloud.position.y=y;o.add(cloud);
    }
  }
  document.body.classList.add('winter');
  bake();
  seed=oldSeed;
  let movieSnow,filmReady=false;
  function movie(set,t){
    if(!filmReady){
      filmReady=true;
      const saved=seed;
      const lintel=mount(set.street,0,3.278,2.385);
      string(lintel,6.42,.25,22,false);
      const foyer=mount(set.foyer,0,3.267,-1.827);
      string(foyer,6.2,.36,20,false);
      if(gl){
        movieSnow=mount(set.street);
        makeSnow(movieSnow,19,21,1520);
      }
      bake();set.shade(lintel);set.shade(foyer);
      for(const face of [set.grin,set.stare]){
        const hat=cap.clone();
        face.add(hat);roots.push(hat);set.shade(hat);
      }
      seed=saved;
    }
    if(gl){
      movieSnow.visible=set.drops.visible;
      set.drops.visible=false;
      movieSnow.position.set(camera.position.x+Math.sin(t*.6),-((t*1.41)%12),camera.position.z);
    }
  }
  function animate(t,flicker,g){
    const cam=camera.position;
    for(const o of nearby)o.visible=dist(o.position,cam)<(gl?29:18);
    for(const {o,m,phase} of lamps){
      if(o.visible){
        const disco=g?.effect?.kind==='disco',party=disco||g?.midnightAt!=null;
        const strength=g?.effect?.kind==='blackout'?0:party?1:1-outage.value;
        m.opacity=strength*((party?.86:.61)+(flicker?.122*Math.sin((party?4:2.4)*t+phase):0));
        if(disco)m.color.setHSL((phase+(flicker?t*.24:0))%1,.86,.67);
        else m.color.setHex(0xffffff);
      }
    }
    if(snow)snow.position.set(.56*Math.sin(.63*t),-((t*1.32)%12),0);
  }
  function remove(){
    document.body.classList.remove('winter');
    const dispose=new Set();
    for(const root of roots){
      root.removeFromParent();
      root.traverse(o=>{
        if(o.isMesh||o.isPoints)dispose.add(o.geometry);
        if(o.isPoints||o.material?.isMeshBasicMaterial)dispose.add(o.material);
      });
    }
    for(const map of maps){
      if(programs.has(map))dispose.add(programs.get(map));
      programs.delete(map);dispose.add(map);
    }
    for(const asset of dispose)asset.dispose();
  }
  return {animate,movie,remove};
}
