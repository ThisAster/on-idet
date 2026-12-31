// Shots are driven entirely by round time. Cameras, actors and sound cues may
// start halfway through a shot (late frame / reconnect) without replaying it.
const {renderCinema,clearCinema}=(()=>{
  let set,kind='',previous=-1,roster='',actors=[],rack;
  const mix=(a,b,f)=>a+(b-a)*f;
  const progress=(t,start,end)=>clamp((t-start)/(end-start),0,1);
  const smooth=x=>x*x*(3-2*x);
  const ease=(t,a,b)=>smooth(progress(t,a,b));
  const hud=document.createElement('div');
  hud.id='cinematic';
  hud.hidden=true;
  hud.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:3;overflow:hidden';
  hud.innerHTML=`
    <div style="position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 46%,#0007 90%);border-block:7vh solid #030405"></div>
    <div data-fade style="position:absolute;inset:0;background:#030405"></div>
    <div data-loc style="position:absolute;left:5vw;top:11vh;color:#ffdd97;font:600 clamp(12px,1.3vw,20px) var(--mono);letter-spacing:.13em;text-shadow:0 2px 6px black"></div>
    <div data-card style="position:absolute;inset:0;display:grid;align-content:center;justify-items:center;gap:2vh">
      <div style="color:#ff644e;font:600 clamp(14px,1.9vw,28px) var(--mono);letter-spacing:.38em">23:47</div>
      <div style="font:1000 clamp(40px,10.5vw,163px)/1 'DejaVu Sans',Arial,sans-serif;letter-spacing:-.08em;transform:scaleX(.82);color:#edece2;text-shadow:2px 1px #621a19">ОН ИДЁТ</div>
    </div>
    <div data-sub aria-live="polite" style="position:absolute;bottom:10vh;left:50%;transform:translateX(-50%);width:max-content;max-width:min(82vw,50em);text-align:center;white-space:pre-line;background:#030708cd;color:#fff4df;font:500 clamp(15px,1.55vw,26px)/1.4 Arial,sans-serif;padding:.28em .8em;border-radius:3px"></div>`;
  document.body.append(hud);
  const layer=name=>hud.querySelector('[data-'+name+']');
  const fade=layer('fade'),loc=layer('loc'),card=layer('card'),subtitle=layer('sub');

  // Use one submix so skipping the film also cuts scheduled bells and rain.
  function sound(type,f,end,length,gain,pan=0,delay=0,loop=false){
    if(!ctx||!master)return;
    const when=ctx.currentTime+delay;
    let src,out;
    if(type==='noise'||type==='clip'){
      const buf=type==='noise'?noiseBuffer:samples[f];
      if(!buf)return;
      src=ctx.createBufferSource();src.buffer=buf;src.loop=loop;
      if(type==='noise'){
        out=ctx.createBiquadFilter();out.type='lowpass';src.connect(out);
        out.frequency.setValueAtTime(f,when);out.frequency.exponentialRampToValueAtTime(end,when+length);
      }else{src.playbackRate.value=end;out=src;}
    }else{
      src=out=ctx.createOscillator();src.type=type;
      src.frequency.setValueAtTime(f,when);src.frequency.exponentialRampToValueAtTime(end,when+length);
    }
    const volume=ctx.createGain(),stereo=ctx.createStereoPanner();
    stereo.pan.value=pan;out.connect(volume);volume.connect(stereo);stereo.connect(rack.output);
    volume.gain.setValueAtTime(.0001,when);
    volume.gain.linearRampToValueAtTime(gain,when+Math.min(.03,length*.12));
    if(loop||type==='clip')volume.gain.setValueAtTime(gain,when+length*.8);
    volume.gain.exponentialRampToValueAtTime(.0001,when+length);
    src.start(when);src.stop(when+length+.02);rack.sources.add(src);
    src.onended=()=>rack?.sources.delete(src);
  }
  function silence(){
    if(rack){
      for(const src of rack.sources)src.stop();
      rack.output.disconnect();rack=null;
    }
    if(typeof stopLine==='function')stopLine();
  }
  function soundTrack(t){
    if(!ctx||!master)return;
    if(!rack){
      rack={output:ctx.createGain(),sources:new Set()};rack.output.connect(master);
      const rain=kind==='intro'?18:kind==='lost'?0:kind==='secret'?9:14;
      if(t<rain)sound('noise',3700,2600,rain-t,.044,0,0,true);
      if(kind==='intro'&&t<12)sound('triangle',65,38,12-t,.1,0,0,true);
    }
    const tick=(when,fn)=>{if(previous<when&&when<=t&&t-when<.8)fn();};
    const clip=(name,rate,len,vol,pan=0)=>sound('clip',name,rate,len,vol,pan);
    const click=(pan=0)=>{
      sound('noise',7200,520,.105,.32,pan);sound('sine',1550,740,.104,.11,pan,.05);
    };
    const slam=()=>{
      sound('sine',108,27,.56,.81);
      sound('noise',3250,110,.53,.74,-.23,.035);
      clip('door',.78,1.8,.57,.17);
    };
    const bell=()=>{
      for(let j=0;j<13;j++)for(const f of [836,1296,2353])sound('sine',f,f*.99,.59,.071,.18,j*.067);
    };
    const voice=key=>{if(typeof sayLine==='function')sayLine(key);};
    if(kind==='intro'){
      for(let i=0;i<10;i++)tick(.52+i,()=>sound('noise',670,242,.5,.083,i%2?.46:-.46));
      tick(1.7,()=>sound('noise',4600,919,.51,.092,.64));
      tick(2.4,()=>voice('father'));
      tick(9.88,()=>clip('laugh',1.31,1.19,.17,.48));
      tick(11.9,()=>clip('door',1.22,1.3,.51,.5));
      tick(12.5,()=>voice('call'));
      tick(18.25,slam);tick(18.66,()=>click(-.42));tick(18.87,bell);
      tick(20.3,()=>sound('sine',1190,1380,.39,.122));
      tick(23.61,()=>clip('whisper',.8,1.8,.36,-.75));
      tick(25.46,()=>sound('noise',180,48,.93,.6));
    }else if(kind==='lost'){
      tick(.23,bell);
      tick(7.5,()=>sound('noise',4500,271,.56,.11,.08));
      tick(8.5,()=>voice('class'));
      for(let i=0;i<actors.length;i++)tick(10.3+i*1.04,()=>clip('whisper',.73+i*.07,.81,.21,i%2?.7:-.6));
    }else{
      if(kind==='escape'){
        tick(1.76,slam);
        tick(2.17,()=>clip('scare',.7,1.61,.55,-.3));
        tick(3.21,()=>clip('laugh',.78,2.4,.74,.34));
        tick(9.25,()=>clip('breath',.95,3,.54));
        tick(10.69,()=>click(.74));tick(12,()=>voice('mom'));
        tick(14.55,()=>clip('scare',1.05,.64,.56));
      }
      tick(5.42,slam);
      for(const s of [5.92,7.12])tick(s,()=>{
        sound('triangle',40,s>7?99:18,.89,.28);sound('noise',240,487,.88,.34);
      });
      tick(7.76,()=>sound('triangle',45,105,3.55,.14,0,0,true));
      if(kind==='secret')tick(13.13,()=>click());
    }
    for(let i=0;i<13;i++)tick((kind==='intro'?13.44:.1)+i*.313,()=>{
      if(kind!=='lost'){
        sound('sine',109,46,.24,.13);
        sound('noise',1430,172,.21,.23,i%2?.48:-.44);
      }
    });
  }

  // The same mesh attributes and local textures as the game, lit by the van,
  // sodium lamps and sky. The CPU renderer can draw the baked meshes directly.
  const filmShader=`
    uniform sampler2D patina;
    uniform sampler2D decal;
    uniform float t;
    uniform vec3 vehicle;
    uniform vec3 room;
    varying vec3 pos;
    varying vec3 norm;
    varying vec2 tex;
    varying vec3 tint;
    varying float kind;
    float lamp(vec3 d,vec3 n,float r){
      return (.2+.8*max(0.,dot(normalize(d),n)))/(1.+dot(d,d)/r);
    }
    void main(){
      vec3 n=normalize(norm);
      vec3 v=cameraPosition-pos;
      vec3 eye=(viewMatrix*vec4(pos,1.)).xyz;
      float far=length(v);
      vec2 uv=abs(n.y)>.62?pos.xz:(abs(n.x)>.62?pos.zy:pos.xy);
      vec3 grain=texture2D(patina,uv*.29).rgb;
      float marks=texture2D(patina,uv*1.32).g;
      vec3 base=tint;
      vec3 light=vec3(.23,.31,.44)+.12*n.y;
      vec3 spec=vec3(0.);
      if(room.x<.5){
        vec3 s=pos-vec3(vehicle.x,0.,vehicle.y);
        float beam=vehicle.z*s.z;
        float falloff=smoothstep(2.81,3.54,beam)/(1.+beam*beam*.006);
        float r=length(vec2(abs(s.x)-.68,s.y-.74));
        float hot=1.-smoothstep(.2,.52,r/max(.1,beam));
        light+=vec3(1.5,1.31,.84)*hot*falloff;
        light+=vec3(1.,.51,.18)*lamp(vec3(4.-pos.x,4.9-pos.y,mod(-pos.z+10.,19.)-9.5),n,7.);
        light+=vec3(1.,.63,.24)*lamp(vec3(-s.x,2.-s.y,-s.z),n,1.64);
        light+=vec3(.62,.85,1.12)*lamp(vec3(-s.x,1.86-s.y,1.79-s.z),n,.64);
        light+=vec3(.7,.82,.99)*lamp(vec3(-pos.x,3.45-pos.y,1.-pos.z),n,6.);
        light+=vec3(.6,.11,.07)*lamp(vec3(-pos.x,2.45-pos.y,-.35-pos.z),n,2.);
        if(kind>11.5){
          float wet=clamp(grain.r+marks*.66-.25,0.,1.);
          float sx=abs(abs(s.x)-.73)+(marks-.5)*.8;
          float pole=abs(pos.x-4.+(marks-.5)*.95);
          spec+=vec3(1.,.72,.44)*exp(-abs(sx)*2.1)*wet*hot*falloff;
          spec+=vec3(.57,.24,.08)*exp(-pole*1.12)*wet;
          spec+=vec3(.26,.46,.74)*exp(-abs(pos.x+(marks-.5))*1.12)*wet*exp(-abs(pos.z)*.11);
          base*=.47+marks;
        }
      }else{
        vec3 overhead=vec3(-pos.x,3.3-pos.y,mod(-pos.z+2.5,5.)-2.5);
        light+=room.y*vec3(.75,.91,1.)*lamp(overhead,n,7.);
        light+=vec3(.75,.13,.06)*lamp(vec3(-pos.x,2.65-pos.y,-.65-pos.z),n,4.);
        light+=vec3(.73,.79,.69)*lamp(vec3(0.,2.15,-3.)-pos,n,2.75);
        light*=.26+room.y*.74;
      }
      if(kind<.5)base*=.74+.44*grain.r+.12*marks;
      else if(kind<1.5){
        base=mix(vec3(.18,.37,.31),vec3(.75,.69,.57),step(1.42,pos.y+.03*(grain.b-.5)));
        base*=.38+grain.r*.8+marks*.26;
      }else if(kind<2.5){
        vec2 q=pos.xz/.46;
        vec2 id=floor(q),p=abs(fract(q)-.5);
        base=mix(vec3(.27,.21,.17),vec3(.48,.4,.32),mod(id.x+id.y,2.));
        base*=(1.-.56*smoothstep(.467,.495,max(p.x,p.y)))*(.61+grain.r*.65);
        spec+=vec3(.1,.14,.18)*exp(-abs(pos.x*1.8))*marks*room.y;
      }else if(kind>4.5&&kind<7.5){
        base=texture2D(decal,tex).rgb;
        if(kind>6.5)light=vec3(1.);
        else if(kind>5.5)light=vec3(.82,.77,.74)*room.z;
      }else if(kind>7.5&&kind<8.5)light=vec3(room.y);
      else if(kind>8.5&&kind<9.5)light+=.27;
      else if(kind>9.5&&kind<10.5)light=vec3(1.);
      else if(kind>10.5&&kind<11.5)light+=.14;
      float fog=1.-exp(-far*(room.x<.5?.036:.021));
      vec3 col=mix(base*light+spec,vec3(.046,.089,.147),fog);
      col+=.022*(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+floor(t*18.))*43758.54)-.5);
      gl_FragColor=vec4(col,1.);
    }`;

  function buildSet(){
    const stage=new T.Scene(),street=part(stage,0,0,0),van=part(street,0,0,9);
    const foyer=part(stage,0,0,0),classroom=part(stage,0,0,0);
    const alloy=0x9ca8a7,dark=0x191f28,paint=0xbeb494,blue=0x31535f,cream=0xecdcb9;
    const B=(...args)=>box(van,...args);
    const metal=(root,x,y,z,w,h,d)=>box(root,x,y,z,w,h,d,dark);
    const board=(parent,x,y,z,w,h,ang,text,size=112,bg='#182824',fg='#eee0bc',kind=5)=>{
      panel(parent,x,y,z,w,h,ang,plaque(text,fg,bg,768,192,size),kind);
    };
    const vehicle={value:new T.Vector3()},room={value:new T.Vector3()},time={value:0};
    const programs=new Map();
    function shade(root){
      if(!gl)return;
      root.traverse(mesh=>{
        if(!mesh.geometry?.attributes.surface)return;
        const map=mesh.material.uniforms.decal.value;
        if(!programs.has(map))programs.set(map,new T.ShaderMaterial({
          vertexShader:vertex,fragmentShader:filmShader,
          uniforms:{t:time,vehicle,room,patina:{value:plaster},decal:{value:map}}
        }));
        mesh.material=programs.get(map);
      });
    }
    // Road and roadside trees. Each lamp lights a separate stretch of wet road.
    box(street,0,-.17,36,90,.31,132,0x243330);
    box(street,0,-.08,36,9.5,.16,130,0x323d47,12);
    for(let z=18;z<94;z+=7)box(street,-1,.008,z,.13,.014,3.45,0xb6b8ad,9);
    const backdrop=texture(1024,512,(c,w,h)=>{
      const sky=c.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#061124');sky.addColorStop(.67,'#355775');sky.addColorStop(1,'#0e161c');
      c.fillStyle=sky;c.fillRect(0,0,w,h);
      for(let i=0;i<295;i++){
        c.fillStyle=i<125?'#122538':'#091623';
        const x=rnd()*w,y=h*(.41+.38*rnd());
        c.beginPath();c.moveTo(x,y);c.lineTo(x-21,h);c.lineTo(x+21,h);c.fill();
      }
    });
    for(const side of [-1,1]){
      box(street,4.45*side,.013,46,.09,.014,78,0xbcbca9);
      panel(street,side*21,8,41,122,29,-side*PI/2,backdrop,7);
      for(let i=0;i<42;i++){
        const x=side*(7.4+rnd()*9),z=5+rnd()*84;
        bar(street,[x,0,z],[x+.48,11,z],.18,0x201c16,0,6,.12);
        for(let j=0;j<4;j++)bar(street,[x+.1,j*.76+1.5,z],[x+.18,j*.97+6.6,z],1.6-.13*j,0x152628,0,7,.01);
      }
    }
    panel(street,0,9,94,58,27,PI,backdrop,7);
    for(let z=9.5;z<93;z+=19){
      bar(street,[4.94,0,z],[4.94,5.32,z],.1,alloy);
      bar(street,[4.94,5.24,z],[3.32,5.24,z],.065,alloy);
      box(street,3.53,5.11,z,.82,.12,.43,0xffc475,10);
      halo(street,3.6,4.95,z,5.8,5.7,0xffa64d,.69);
    }
    // Main facade: actual openings leave space for the figures at the windows.
    const portal=part(stage,0,0,0),leaves=[];
    for(const side of [-1,1]){
      const door=part(portal,side*1.5,0,0);
      leaves.push({side,door});
      box(door,-side*.75,1.33,0,1.495,2.66,.116,0x2d544f);
      box(door,-side*.75,1.81,0,.98,.85,.132,0x1d3039);
      for(const f of [-1,1]){
        bar(door,[-side*1.32,1,f*.115],[-side*1.32,1.39,f*.115],.029,0xbfa56f);
        box(door,-side*.75,.17,.064*f,1.34,.24,.024,alloy);
      }
      box(portal,side*1.57,1.35,0,.15,2.71,.31,blue);
      box(street,side*2.36,1.92,-.22,1.63,3.85,.45,paint);
      box(street,side*2.73,1.73,1.7,.3,3.46,.3,alloy);
      box(street,side*12.23,.53,0,18.3,1.06,.47,0x757570);
      box(street,side*12.23,3.36,0,18.3,.87,.47,paint);
      box(street,side*12.23,2.1,-.98,18.3,2.1,.1,0x0d1520);
      for(let i=0;i<6;i++){
        const x=side*(4.64+i*3.03);
        box(street,x+side*1.45,2,0,.49,2.04,.5,paint);
        box(street,x,1.08,.22,2.8,.13,.51,alloy);
        box(street,x,2.62,.11,2.63,.068,.12,alloy);
        for(const sign of [-1,1])box(street,x+.89*sign,2,.15,.07,1.95,.13,alloy);
        box(street,x,2,-.81,2.56,1.8,.1,i%3===0?0x4d6475:0x101c28,10);
      }
    }
    box(street,0,4,-.17,43,.52,.73,0x768078);
    box(street,0,4.23,0,43.2,.15,1.1,blue);
    box(portal,0,3.16,0,3.2,1.01,.36,alloy);
    box(street,0,3.45,1.12,6.42,.26,2.58,blue);
    box(street,0,3.28,1.47,1.46,.09,.39,0xdbeeff,10);
    halo(street,0,3.03,1.43,3.1,3.6,0xc0e4ff,.48);
    board(street,0,3.64,2.43,3.34,.74,0,'ШКОЛА № 17',113,'#213143','#e7e2ca',7);
    box(street,0,1.59,-4.6,5.55,3.2,.26,0x070b0e);
    box(street,0,2.4,-3.9,.65,.38,.16,0xc04328,10);
    halo(street,0,2.4,-3.59,3.8,4,0xff2005,.52);

    // Eight-seat van. Doors, wheels, wipers and passenger joints have pivots.
    B(0,.61,0,2.24,.32,5.42,blue);
    B(0,.951,-2.36,2.31,.54,.91,paint);
    B(0,.84,2.64,2.28,.96,.16,paint);
    B(0,2.13,.14,2.29,.19,4.91,paint);
    B(0,2.015,.15,2.12,.06,4.9,0x6a6f69);
    B(0,1.98,-.1,.42,.029,.18,0xffd18c,10);
    B(0,.38,-2.83,2.36,.17,.2,dark);
    B(0,.34,2.78,2.36,.16,.18,dark);
    B(0,.86,-2.83,1.19,.49,.079,dark);
    for(let i=0;i<4;i++)B(0,.72+i*.1,-2.88,1.14,.028,.021,alloy);
    board(van,0,.455,-2.95,.64,.15,PI,'К 347 ЕТ 77',114,'#c1c6c6','#1c252a',7);
    board(van,0,.78,2.731,.64,.15,0,'К 347 ЕТ 77',114,'#c1c6c6','#1c252a',7);
    const sliding=part(van,1.124,0,-.24),wheels=[],wipers=[];
    for(const side of [-1,1]){
      const x=side*1.112;
      for(const z of [-1.76,1.72]){
        const pivot=part(van,side*1.076,.37,z);wheels.push(pivot);
        for(const [r,offset,c] of [[.364,.07,0x151820],[.235,.16,0x808589],[.091,.191,dark]]){
          bar(pivot,[-.17*side,0,0],[side*offset,0,0],r,c,0,18);
        }
        for(let i=0;i<6;i++){
          const a=i*PI/3;
          box(pivot,side*.17,Math.sin(a)*.143,Math.cos(a)*.143,.029,.047,.046,dark);
        }
      }
      B(side*.868,.895,-2.842,.49,.27,.078,0xffdda1,10);
      B(side*1.068,1.07,-2.84,.12,.07,.07,0xff9621,10);
      halo(van,side*.86,.894,-2.96,2.16,1.79,0xffdd9d,.97);
      B(side*1,.87,2.733,.18,.42,.08,0xff1a07,10);
      halo(van,side,.88,2.83,1.55,1.18,0xff3211,.76);
      for(const [z,d] of [[-1.6,1.4],[1.53,2.43]]){
        B(x,1,z,.117,.54,d,paint);B(x,1,z,.142,.135,d,blue);
      }
      if(side<0){B(x,1,-.24,.11,.54,1.43,paint);B(x,1,-.24,.14,.134,1.43,blue);}
      else{box(sliding,0,.94,0,.12,.65,1.27,paint);box(sliding,0,.99,0,.15,.14,1.27,blue);}
      for(const z of [-2.27,-.92,.34,1.54,2.61])B(x,1.62,z,.105,.85,.12,paint);
      B(x,1.156,-1.16,.16,.056,.235,dark);
      B(side*1.25,1.446,-2.13,.12,.25,.16,dark);
      const wipe=part(van,side*.56-.36,1.236,-2.375);
      bar(wipe,[0,0,0],[.755,0,.03],.019,dark);
      box(wipe,.55,.013,.03,.67,.033,.03,dark);wipers.push(wipe);
    }
    B(0,1.17,-2.135,2.01,.23,.49,dark);
    B(0,1.165,-1.879,.46,.14,.04,blue);
    for(let i=0;i<7;i++)B(-.14+i*.047,1.182,-1.85,.03,.013,.014,0xffa34f,10);
    const seats=[[-.56,-1.42],[.56,-1.42],[-.56,.04],[.56,.04],[-.56,1.17],[.56,1.17],[-.56,2.31],[.56,2.31]];
    for(const [x,z] of seats){
      B(x,.892,z,.69,.198,.63,0x343b46);
      B(x,1.2,z+.263,.725,.777,.136,0x424e5c,0,[-.08,0,0]);
      B(x,1.695,z+.31,.39,.21,.135,0x33404d);
      B(x-.32,1.275,z+.172,.045,.58,.076,0x20232b);
      B(x+.32,1.275,z+.172,.045,.58,.076,0x20232b);
      if(z>2){
        B(x,1.325,z+.152,.064,.877,.019,0x161b23,0,[0,0,-.696*Math.sign(x)]);
        B(x-Math.sign(x)*.255,1.03,z+.1,.071,.122,.066,dark);
        B(x-Math.sign(x)*.255,1.09,z+.1,.053,.024,.059,0xbb3420,10);
      }
    }
    piece(van,new T.TorusGeometry(.205,.021,6,24),-.56,1.343,-1.825,dark,0,[-.32,0,0]);
    bar(van,[-.738,1.35,-1.814],[-.384,1.35,-1.814],.032,dark);
    const mirror=part(van,0,1.862,-2.19);
    metal(mirror,0,0,0,.5,.149,.034);
    metal(mirror,0,.09,0,.023,.091,.022);
    const reflect=gl?new T.WebGLRenderTarget(384,112):null;
    const rearCamera=new T.PerspectiveCamera(26,384/112,.1,95);
    if(reflect){
      const shape=new T.PlaneGeometry(.475,.126);
      const mesh=new T.Mesh(shape,new T.MeshBasicMaterial({map:reflect.texture}));
      mesh.position.z=.018;mirror.add(mesh);
    }
    pool(van,0,.015,0,4.2,7.8,.99);
    // Interior sets share the in-game linoleum, painted walls and emergency sign.
    function roomBox(root,w,d){
      box(root,0,-.074,-d/2,w,.148,d,0xffffff,2);
      box(root,0,3.54,-d/2,w,.16,d,0x93988a);
      box(root,0,1.71,-d,w,3.5,.18,0xffffff,1);
      for(const s of [-1,1]){
        box(root,w/2*s,1.71,-d/2,.12,3.52,d,0xffffff,1);
        box(root,(w/2-.078)*s,1.46,-d/2,.04,.055,d,blue);
        box(root,(w/2-.078)*s,.065,-d/2,.05,.13,d,0x4c3b2b);
      }
      for(let z=2;z<d;z+=5){
        box(root,0,3.36,-z,.55,.09,1.34,dark);
        for(const x of [-.118,.118])box(root,x,3.286,-z,.095,.098,1.22,0xc0e2fd,8);
      }
    }
    roomBox(foyer,11,24);
    for(const s of [-1,1]){
      box(foyer,s*3.54,1.73,0,3.85,3.46,.17,0xffffff,1);
      box(foyer,s*3.78,1.73,-14.5,3.56,3.46,19,0xffffff,1);
      for(const z of [-8,-14,-20]){
        box(foyer,s*1.939,1.24,z,.135,2.52,1.82,0x674428,4);
        box(foyer,s*1.86,1.78,z,.06,.22,.52,cream);
      }
      box(foyer,s*3.55,.47,-2.16,1.22,.91,2.96,0x685336,4);
    }
    board(foyer,0,2.95,-.22,.96,.29,PI,'ВЫХОД',122,'#215644','#c8ffd8',7);
    roomBox(classroom,10,12);
    box(classroom,0,1.74,-11.72,5.23,1.91,.094,alloy);
    box(classroom,0,1.74,-11.6,5.04,1.78,.11,0x144439);
    board(classroom,-1.47,2.28,-11.53,1.59,.39,0,'101   /   1998',110,'#144139','#e4dfc9',7);
    for(const z of [-2,-4.5,-7])for(const x of [-1.22,1.22]){
      box(classroom,x,.767,z,1.41,.11,.73,0xa17548,4);
      box(classroom,x,.46,z+.76,.45,.083,.46,0x9a6133,4);
      box(classroom,x,.81,z+1,.48,.21,.062,0x9a6133,4);
      for(const s of [-1,1]){
        box(classroom,x+s*.592,.38,z,.079,.76,.62,alloy);
        box(classroom,x+s*.18,.23,z+.76,.075,.46,.38,dark);
      }
      box(classroom,x-.12,.839,z,.4,.018,.27,cream);
    }
    box(classroom,0,.517,-9.6,2.32,1.04,.87,0x705238,4);
    box(classroom,0,1.067,-9.6,2.47,.07,1.02,0x976749,4);
    const book=part(classroom,0,1.14,-9.24);
    book.rotation.x=-1.24;
    box(book,0,0,0,.8,.55,.059,0x442d27);
    for(const x of [-.19,.19]){
      box(book,x,0,.034,.369,.53,.017,cream);
      for(let i=0;i<11;i++)box(book,x,-.212+i*.043,.044,.32,.003,.001,dark);
    }
    const cover=part(book,0,0,.051);
    box(cover,.205,0,0,.41,.553,.012,0x304039);
    board(cover,.205,0,.009,.32,.1,0,'ЖУРНАЛ',125,'#243b33','#f3d9a5',7);

    const wallClock=part(stage,0,0,0);
    bar(wallClock,[0,0,-.046],[0,0,0],.436,0x2d201a,0,32);
    const dial=texture(512,512,c=>{
      c.fillStyle='#372821';c.fillRect(0,0,512,512);c.translate(256,256);
      c.fillStyle='#ded9be';c.beginPath();c.arc(0,0,245,0,2*PI);c.fill();
      c.fillStyle='#343129';c.textAlign='center';c.textBaseline='middle';c.font='bold 41px Arial';
      for(let i=0;i<60;i++){
        c.rotate(PI/30);
        const large=i%5===4;c.fillRect(-2,-238,large?6:3,large?24:12);
      }
      for(let i=1;i<=12;i++)c.fillText(String(i),185*Math.sin(i*PI/6),-185*Math.cos(i*PI/6));
    });
    piece(wallClock,new T.CircleGeometry(.399,48),0,0,.004,0xffffff,7,[0,0,0],dial);
    const minute=part(wallClock,0,0,.023),hour=part(wallClock,0,0,.015);
    box(minute,0,.135,0,.016,.32,.007,0x141418);
    box(hour,0,.083,0,.025,.225,.007,0x181818);
    bar(wallClock,[0,0,.023],[0,0,.039],.021,0x911923,10);

    // Handheld prop in camera space; a physical screen and in-world lighting.
    const hand=part(stage,0,0,0),phone=part(hand,0,0,0);
    metal(phone,0,0,0,.089,.169,.012);
    const screens=[];
    for(const incoming of [false,true]){
      const map=texture(384,720,(c,w,h)=>{
        c.fillStyle='#101e2d';c.fillRect(0,0,w,h);
        c.textBaseline='middle';c.textAlign='center';c.font='600 28px Arial';c.fillStyle='#a6c2cd';c.fillText(incoming?'23:47':'23:43',192,50);
        c.beginPath();c.arc(192,174,55,0,PI*2);c.fillStyle='#6b8f94';c.fill();
        c.font='600 57px Arial';c.fillStyle='#fff';c.fillText('П',192,175);
        c.font='bold 43px Arial';c.fillText('Папа',192,278);
        c.fillStyle='#233c49';c.fillRect(20,342,344,216);
        c.fillStyle='#ebf5f6';
        if(incoming){
          c.font='600 32px Arial';
          ['Ты чего мне','звонишь? Я дома.','У меня сегодня','выходной.'].forEach((line,i)=>c.fillText(line,192,387+i*41));
        }else{
          for(let i=0;i<39;i++){
            const l=7+rnd()*72;
            c.fillRect(39+i*8,429-l/2,4,l);
          }
          c.font='25px monospace';c.fillText('▶    0:07',192,510);
        }
        c.fillStyle='#658696';c.fillRect(132,687,120,5);
      });
      const screen=part(phone,0,0,.0063);screens.push(screen);panel(screen,0,0,0,.081,.154,0,map,7);
    }
    bar(hand,[.11,-.19,-.03],[.026,-.074,-.028],.04,0x273b63,9);
    bar(hand,[.027,-.081,-.042],[.03,-.02,-.043],.034,0x252731,9);
    for(let i=0;i<3;i++)bar(hand,[-.031,-.059+i*.018,-.015],[-.046,-.059+i*.018,.006],.009,dark,9);
    bar(hand,[.063,-.059,.001],[.051,-.012,.013],.014,dark,9);
    const grin=faces[2].clone(),stare=faces[0].clone();
    stage.add(grin,stare);
    const drops=part(street,0,0,0);
    if(gl){
      const geometry=new T.BufferGeometry(),pts=[];
      for(let i=0;i<1370;i++){
        const x=(rnd()-.5)*24,y=rnd()*12,z=(rnd()-.5)*25;
        pts.push(x,y,z,x+.018,y+.23,z);
      }
      geometry.setAttribute('position',new T.Float32BufferAttribute(pts,3));
      const rain=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xb6d5f7,transparent:true,opacity:.175,depthWrite:false}));
      drops.add(rain);
      const above=rain.clone();above.position.y=12;drops.add(above);
    }
    bake();shade(stage);
    return {stage,street,portal,leaves,foyer,classroom,vehicle,room,time,shade,
      van,wheels,wipers,sliding,seats,reflect,rearCamera,hand,screens,
      grin,stare,wallClock,hour,minute,cover,drops};
  }

  function cast(players){
    const signature=Number(!!winter.art)+JSON.stringify(players.map(p=>[p.id,p.color,p.name,p.hp]));
    if(signature===roster)return;
    for(const a of actors){a.person.removeFromParent();a.shadow.removeFromParent();}
    roster=signature;
    actors=players.map(p=>{
      const original=avatars[p.color]||avatars[0];
      const person=original.person.clone(),shadow=original.ground.clone();
      const bones=new Map();
      function pair(source,copy){
        bones.set(source,copy);
        source.children.forEach((b,i)=>pair(b,copy.children[i]));
      }
      pair(original.person,person);
      set.shade(person);set.stage.add(person,shadow);
      return {p,person,shadow,legs:original.legs.map(l=>bones.get(l)),arms:original.arms.map(a=>bones.get(a)),torch:bones.get(original.lampLight)};
    });
  }
  function actor(who,root,x,y,z,yaw,t,gait,seat=false){
    const {person,legs,arms,torch,shadow}=who;
    if(person.parent!==root)root.add(person);
    const step=t*11.85;
    person.visible=true;torch.visible=gait>0;
    shadow.visible=!seat&&root===set.stage&&y<.2;
    shadow.position.set(x,.023,z);
    person.scale.set(1,seat?.94:1,1);
    person.position.set(x,y+.043*Math.abs(Math.sin(step))*gait,z);
    person.rotation.set(-gait*.08,yaw,0,'YXZ');
    for(let i=0;i<2;i++){
      const s=i?1:-1,leg=legs[i],arm=arms[i],swing=Math.sin(step)*s*gait;
      leg.rotation.x=seat?1.42:swing*.72+.14*gait;
      leg.rotation.z=s*(seat?.082:.112);
      leg.children[0].rotation.x=seat?-1.49:-.11-gait*Math.max(0,Math.cos(step)*s)*.97;
      arm.rotation.x=seat?.75+Math.sin(t*2.7)*.034:swing*-.55+(i===0?.85:.22)*gait;
      arm.rotation.z=seat?s*.11:s*.22;
    }
  }
  function sit(who,index,t){
    const [x,z]=set.seats[index];
    actor(who,set.van,x,.203,z,0,t,0,true);
  }
  function drive(z,yaw,t,door){
    set.van.position.set(0,.01*Math.sin(t*13),z);set.van.rotation.y=yaw;
    set.vehicle.value.set(0,z,yaw===0?-1:1);
    set.wheels.forEach(w=>w.rotation.x=z*(yaw===0?1:-1)/.364);
    set.sliding.position.set(1.121+door*.15,0,-.24+door*1.25);
    for(const w of set.wipers)w.rotation.z=.73-.655*Math.cos(PI*t);
  }
  function openDoors(amount){
    for(const {side,door} of set.leaves)door.rotation.y=side*1.4*amount;
  }
  function shot(fov,x,y,z,tx,ty,tz){
    camera.fov=Math.min(106,fov*Math.max(1,1.42/camera.aspect));
    camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  function cabin(fov,x,y,z,targetX,targetY,targetZ){
    const dir=set.van.rotation.y===0?1:-1,z0=set.van.position.z;
    shot(fov,x*dir,y,z0+z*dir,targetX*dir,targetY,z0+targetZ*dir);
  }
  function phone(t,second,amount){
    set.screens[0].visible=!second;set.screens[1].visible=second;
    const hand=set.hand;
    hand.visible=true;
    hand.position.set(.007+.004*Math.sin(2*t),-.22*(1-amount)-.001,-.234);
    hand.position.applyQuaternion(camera.quaternion).add(camera.position);
    hand.quaternion.copy(camera.quaternion);
    hand.rotateY(-.165);hand.rotateZ(.064+.031*Math.sin(t*1.4));
  }
  function apparition(face,x,y,z,size){
    face.visible=true;face.position.set(x,y,z);
    face.scale.setScalar(size);
    face.lookAt(camera.position);face.rotateZ(.045*Math.sin(set.time.value*2.8));
  }
  function clockShot(x,y,z,yaw,advance){
    set.wallClock.visible=true;set.wallClock.position.set(x,y,z);
    set.wallClock.rotation.y=yaw;
    set.minute.rotation.z=-(47+advance)*PI/30;set.hour.rotation.z=-(11+47/60)*PI/6;
  }
  function caption(t,entries){
    const text=entries.find(([start,end])=>t>=start&&t<end)?.[2]||'';
    if(subtitle.textContent!==text)subtitle.textContent=text;
    subtitle.hidden=!text;
  }
  function stamp(text){
    if(loc.textContent!==text)loc.textContent=text;
  }
  function introduce(t){
    const inside=t>=16.8;
    set.street.visible=t<18.44;set.foyer.visible=inside;
    set.portal.visible=t>6;set.room.value.x=inside?1:0;
    set.drops.visible=!inside&&(t<2.48||t>=8.22);
    const z=8.75+33*(1-progress(t,0,12.5))**1.3;
    drive(z,0,t,ease(t,11.86,12.72));
    openDoors(ease(t,12.1,13.4)*(1-ease(t,17.92,18.3)));
    actors.forEach((a,i)=>{
      const start=14.84-(actors.length-1-i)*.46;
      if(t<start)sit(a,i,t);
      else if(t<19.2){
        const q=progress(t,start,start+4.4),lane=((i%3)-1)*.5;
        let x=mix(1.54,lane,ease(q,0,.61)),z=mix(8.47,-4.7,q);
        if(inside&&z<-.76)x+=Math.sign(lane||1)*1.69*ease(-z,.76,2.77);
        if(z>=-3.13||!inside)actor(a,set.stage,x,0,z,Math.atan2((1.54-lane)*.78*Math.sin(PI*Math.min(1,q/.61)),4),t-i*.38,1);
      }
    });
    if(t<2.48){
      shot(42,4.27-t*.41,1.09+t*.19,z-7.9+t*.82,0,1.26,z-.1);
    }else if(t<4.64){
      cabin(78,.01,1.69,-2.29+.022*(t-2.48),-.04,1.58,-.11);
    }else if(t<8.22){
      cabin(54,-.434,1.733,-1.7,-.27,1.43,-3.22);
      phone(t,false,ease(t,4.64,5.08)*(1-ease(t,7.89,8.22)));
    }else if(t<12.83){
      const f=progress(t,8.22,12.83);
      shot(47,-5.27+1.49*f,2.16-.58*f,z+6.9-.94*f,-1.53,1.94,.04);
      if(t>10.23&&t<11.85)apparition(set.stare,-4.64,2.02,-.26,.62);
    }else if(t<16.8){
      const u=progress(t,12.83,16.8);
      shot(53,4.08-1.19*u,1.52+.078*Math.sin(t*8),10.18-4.45*u,.29,1.36,3.8-3.27*u);
    }else if(t<19.39){
      shot(57,-.61+progress(t,16.8,19.39)*.58,1.52,-3.72,0,1.47,0);
    }else if(t<23.25){
      shot(52,-.17,1.579,-3.68,0,1.17,-.41);
      phone(t,true,ease(t,19.64,20.18)*(1-ease(t,22.94,23.25)));
    }else{
      const look=progress(t,23.25,28);
      shot(49-8*look,0,1.595,-2.09-look*1.75,0,1.55,-14);
      if(t<25.59)apparition(set.stare,0,1.61,-12.97,.91);
      if(options.flicker!==false)set.room.value.y=1-ease(t,25.39,25.58)*(1-ease(t,25.86,26.21));
    }
    if(options.flicker!==false&&t>=18.35&&t<19.36)set.room.value.y=.6+.35*Math.cos(t*16);
    fade.style.opacity=String(Math.max(
      1-ease(t,0,.45),ease(t,26.61,27.22),
      options.flicker===false?0:ease(t,25.37,25.58)*(1-ease(t,25.94,26.21))
    ));
    const title=ease(t,27.34,27.92)*(1-ease(t,29.24,29.96));
    card.style.opacity=String(title);
    stamp(t<2.46?'23:43   /   ДОРОГА':t>=9.53&&t<12.82?'23:46   /   ШКОЛА':
      t>=17.82&&t<20.53?'23:47   /   ВЕСТИБЮЛЬ':'');
    caption(t,[
      [.34,2.32,'[ Дождь. Помехи в радио ]'],
      [2.4,5.26,'Заберите меня от школы, машина не заводится.'],
      [5.26,7.69,'Тут ещё мальчишка какой-то остался…'],
      [7.69,9.88,'Его тоже надо подвезти.'],
      [9.88,11.23,'[ Тихий детский смех ]'],
      [12.5,16.56,'Эй! Вы приехали?! Быстрее сюда! Ему плохо!'],
      [18.27,19.88,'[ Щелчок замка. Школьный звонок ]'],
      [20.24,23.11,'Папа • Ты чего мне звонишь? Я дома. У меня сегодня выходной.']
    ]);
  }
  function classroom(t){
    set.classroom.visible=true;set.room.value.x=1;
    actors.forEach((a,i)=>{
      const x=i%2?1.22:-1.22,z=-6.22+Math.floor(i/2)*2.5;
      actor(a,set.stage,x,-.237,z,0,t,0,true);
    });
    const glide=ease(t,-2,9.3);
    shot(57-16*glide,.12*Math.sin(.63*t),1.44+.25*glide,-.13-7.17*glide,0,1.49,-10);
    clockShot(3.43,2.51,-11.71,0,0);
    apparition(set.grin,.09,1.95,-10.65,.63);
    set.cover.rotation.y=-PI*ease(t,7,8.53);
    const names=actors.map((a,i)=>[10.3+i*1.04,11.34+i*1.04,(a.p.name||'Ученик '+(i+1))+'?..']);
    caption(t,[[.25,2.35,'[ Школьный звонок ]'],[7,8.46,'[ Шелест страниц ]'],[8.51,10.3,'Начинаем перекличку.'],...names]);
  }
  function ending(t){
    const secret=kind==='secret',left=kind==='left';
    const go=left?9.44:7.8;
    const z=8.75+Math.pow(Math.max(0,t-go),2)*.74;
    drive(z,PI,t,1-ease(t,4.83,5.48));
    set.portal.visible=true;
    set.street.visible=true;
    set.drops.visible=t<8||left;
    openDoors(1-ease(t,1.32,1.69)+ease(t,1.71,2.12));
    let idx=0,dead=0;
    for(const a of actors){
      if(a.p.hp==='out'){
        const i=idx++;
        const f=progress(t,-.42+i*.389,3.21+i*.389);
        if(f===1)sit(a,i,t);
        else{
          const x=mix((i%3-1)*.53,-1.59,ease(f,.16,.71));
          actor(a,set.stage,x,0,mix(-.29,9.18,f),PI-.24,t-i*.3,1);
        }
      }else if(left){
        const i=dead++,x=-4.64-Math.floor(i/2)*3.03+(i%2?.46:-.42);
        actor(a,set.stage,x,.71,-.21,.04,t,0);
      }
    }
    if(t<2.52){
      shot(56,-3.16,1.38,4.8+1.57*t,0,1.48,1+.88*t);
    }else if(t<4.1){
      shot(42,.42,1.66,5.95-(t-2.52)*.91,0,1.57,0);
    }else if(left&&t<9.44){
      const u=ease(t,4.1,9.44);
      shot(42,-3.85-1.45*u,2.04,11.15-6.92*u,-4.6-(dead>2?1.69:0),1.91,0);
    }else if(t<7.8||left){
      const track=left?ease(t,9.44,14.4):0;
      shot(51,-5.93+1.49*track,1.31+1.15*track,14.65,-.29-track*4.9,1.48,5-5*track);
    }else if(secret&&t>=10.51){
      set.street.visible=false;set.foyer.visible=true;set.room.value.x=1;
      const u=ease(t,10.51,15.7);
      shot(43,2.28+.18*u,2.32,-2.59+.94*u,2.48,2.33,-.12);
      clockShot(2.48,2.33,-.147,PI,ease(t,13.09,13.23));
      caption(t,[[13.1,15.32,'[ Часы снова пошли ]']]);return;
    }else if(t<10.13&&!secret&&set.reflect){
      // A real rearward view in the windshield mirror, rendered from the van.
      const rear=set.rearCamera;
      rear.position.set(0,1.72,z-2.93);rear.lookAt(0,1.84,0);
      renderer.setRenderTarget(set.reflect);
      renderer.render(set.stage,rear);
      renderer.setRenderTarget(null);
      cabin(26,-.091,1.74,-1.58,-.012,1.844,-2.163);
    }else{
      const u=secret?1:ease(t,10.13,12.46);
      cabin(60,.02+.12*u,1.66-.19*u,1.637+.022*u,-1.62+2.06*u,1.39,1.94+.64*u);
      if(!secret&&t>14.55&&t<14.92){
        const point=new T.Vector3(0,0,-.327).applyMatrix4(camera.matrixWorld);
        apparition(set.grin,point.x,point.y,point.z,.14+.3*ease(t,14.61,14.92));
      }
    }
    if(!left&&t>1.92&&t<4.1){
      const release=secret?ease(t,2.68,4.09):0;
      set.room.value.z=1-release;
      apparition(secret?set.stare:set.grin,0,1.62+.086*Math.sin(t*4),-.115,secret?.86*(1-release*.98):.91);
    }
    caption(t,left?[[5.32,6.1,'[ Хлопок двери ]'],[7.24,8.89,'[ Двигатель заводится ]']]:
      secret?[[5.4,6.7,'[ Дверь закрывается ]']]:
      [[2.03,4.41,'[ Крик переходит в смех ]'],[5.94,7.42,'[ Двигатель глохнет ]'],
       [7.58,8.91,'[ Мотор снова оживает ]'],[9.21,10.51,'[ Тяжёлое дыхание ]'],
       [10.75,11.96,'[ Сзади щёлкает ремень ]'],[12.01,14.56,'Мам… за мной приехали.']]);
  }

  function renderCinema(g,sequence,elapsed){
    set??=buildSet();
    if(kind!==sequence||elapsed+.48<previous){
      silence();previous=-1;kind=sequence;
    }
    cast(g.players);
    const t=Math.max(previous,elapsed);
    hud.hidden=false;
    set.time.value=t;set.room.value.set(0,1,1);
    for(const part of [set.foyer,set.classroom,set.street,set.portal,set.hand,set.grin,set.stare,set.wallClock])part.visible=false;
    for(const a of actors)a.person.visible=a.shadow.visible=false;
    stamp('');card.style.opacity='0';
    const fadeStart=kind==='escape'?14.88:15.15;
    fade.style.opacity=String(Math.max(1-ease(t,0,.29),ease(t,fadeStart,kind==='escape'?14.97:15.87)));
    if(sequence==='intro')introduce(t);
    else if(sequence==='lost')classroom(t);
    else ending(t);
    set.drops.position.set(camera.position.x,-((t*13)%12),camera.position.z);
    if(winter.art)winter.art.movie(set,t);
    const before=[light.value,outage.value,emergency.value];
    light.value=0;outage.value=1-set.room.value.y;emergency.value=0;
    renderer.render(set.stage,camera);
    [light.value,outage.value,emergency.value]=before;
    soundTrack(t);
    previous=t;
  }
  function clearCinema(){
    if(!kind)return;
    kind='';previous=-1;hud.hidden=true;
    silence();setLens();
  }
  return {renderCinema,clearCinema};
})();
