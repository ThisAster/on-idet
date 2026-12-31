const clips=INCLUDE_CLIPS;
let ctx,master,air,loops=false,noiseBuffer;
const samples={};
// Only the two prerecorded messages use this channel. Skipping a scene must
// also invalidate a line whose buffer is still being decoded.
let speech=null,waitingLine=null;
function stopLine(){
  waitingLine=null;
  if(speech){speech.stop();speech=null;}
}
function sayLine(name,offset=0){
  if(!ctx||!['father','call'].includes(name)||!clips[name])return;
  stopLine();
  if(!samples[name]){waitingLine={name,when:ctx.currentTime};return;}
  if(offset>=samples[name].duration)return;
  const source=ctx.createBufferSource();
  source.buffer=samples[name];
  connectSound(source,1.04,null);
  speech=source;
  source.onended=()=>{if(speech===source)speech=null;};
  source.start(0,offset);
}
function unlockAudio(){
  if(ctx){ctx.resume().catch(()=>{});return;}
  if(!window.AudioContext)return;
  ctx=new AudioContext();
  master=ctx.createGain();
  master.gain.value=options.volume/100;
  const limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-12;limiter.ratio.value=7;
  master.connect(limiter);limiter.connect(ctx.destination);
  noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  const a=noiseBuffer.getChannelData(0);
  for(let i=0;i<a.length;i++)a[i]=rnd()*2-1;
  for(const [name,encoded] of Object.entries(clips)){
    const bytes=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
    ctx.decodeAudioData(bytes.buffer).then(b=>{
      samples[name]=b;
      if(waitingLine?.name===name)sayLine(name,ctx.currentTime-waitingLine.when);
      if(name==='amb'){
        air=cue('amb',.19,null,1,true);
        loops=true;
      }
    }).catch(()=>showNotice('Браузер не смог прочитать один из звуков.'));
  }
}
function connectSound(source,gain,at){
  const level=ctx.createGain();
  source.connect(level);
  if(at){
    const panner=ctx.createStereoPanner();
    const dx=at.x-camera.position.x,dz=at.z-camera.position.z;
    const d=Math.hypot(dx,dz);
    const heading=camera.rotation.y;
    panner.pan.value=clamp((dx*Math.cos(heading)-dz*Math.sin(heading))/Math.max(.5,d),-1,1);
    const teammate=at.id!=null&&at.id!==myId&&
      (at.hp||['squeak','hide','door','pulse','metal','splash','push','flush','stall'].includes(at.type));
    gain*=(teammate?1.35:1)/(1+.13*d);
    level.connect(panner);panner.connect(master);
  }else level.connect(master);
  level.gain.value=gain;
  return level;
}
function cue(name,gain,at=null,rate=1,loop=false){
  if(!ctx||!samples[name])return;
  const source=ctx.createBufferSource();
  source.buffer=samples[name];source.loop=loop;source.playbackRate.value=rate;
  const level=connectSound(source,gain,at);
  source.start();
  return level;
}
function effect(freq,end,len,gain,at=null,delay=0,wave='sine'){
  if(!ctx)return;
  const now=ctx.currentTime+delay;
  let source,out;
  if(wave==='noise'){
    source=ctx.createBufferSource();source.buffer=noiseBuffer;
    out=ctx.createBiquadFilter();out.type='lowpass';source.connect(out);
  }else{
    source=ctx.createOscillator();source.type=wave;out=source;
  }
  out.frequency.setValueAtTime(freq,now);
  out.frequency.exponentialRampToValueAtTime(end,now+len);
  const level=connectSound(out,gain,at);
  const volume=level.gain.value;
  level.gain.setValueAtTime(.0001,now);
  level.gain.exponentialRampToValueAtTime(volume,now+.009);
  level.gain.exponentialRampToValueAtTime(.0001,now+len);
  source.start(now);source.stop(now+len+.01);
}
function bang(at){
  effect(121,33,.49,.79,at);
  effect(1800,120,.43,.65,at,.01,'noise');
  effect(872,442,.33,.13,at,.065);
}
// Hard tile, then the lighter bounces of a steel body and its loose shackle.
// The two secondary contacts match the flight intervals in renderLocks.
function steelOnTile(rate,chain){
  const samples=new Float32Array(Math.ceil(.76*rate));
  let seed=127;
  const rand=()=>((seed=Math.imul(seed,16807)>>>0)/2147483648-1);
  // Excite the case and the shackle separately. Their non-harmonic resonances
  // have different decay times, and the contact point moves with each bounce.
  const metal=[[217,.014,.15],[454,.021,.12],[911,.031,.11],[1548,.052,.13],
    [2147,.024,.10],[3395,.04,.074],[4273,.021,.059],[5732,.018,.036]];
  const bow=[[1246,.012,.09],[2687,.038,.12],[3938,.074,.095],[6010,.023,.04]];
  function contact(t,strength,modes,scale){
    const first=Math.floor(t*rate);
    let low=0;
    for(let i=0;i<.049*rate;i++){
      const n=rand();
      low+=.35*(n-low);
      samples[first+i]+=strength*((n-low)*.72+low*.57)*Math.exp(-i/(rate*.0061));
    }
    for(const [hz,decay,amp] of modes){
      const angle=2*Math.PI*hz*scale/rate,damp=Math.exp(-1/(rate*decay));
      let v=amp*strength*(1+.4*rand());
      for(let j=first;j<samples.length&&v>.00008;j++,v*=damp)samples[j]+=v*Math.sin((j-first)*angle);
    }
  }
  const pitch=chain?.82:1;
  for(const [t,gain] of [[0,1],[.2,.46],[.30,.25]]){
    contact(t,gain,metal,pitch);
    contact(t+.009+.005*rand(),.59*gain,bow,1);
    contact(t+.036+.009*rand(),.28*gain,metal,pitch*.991);
  }
  if(chain)for(let i=0;i<9;i++)contact(.013+i*.023,.32-i*.021,bow,.83+.14*rand());
  // Early hard reflections in the corridor.
  for(let i=0;i<samples.length;i++){
    for(const ms of [19,47,83]){
      const j=i-Math.round(ms*.001*rate);
      if(j>=0)samples[i]+=samples[j]*.145;
    }
    samples[i]=Math.tanh(samples[i]*1.37);
  }
  return samples;
}
const impacts=new Map();
function lockImpact(at,chain){
  if(dist(camera.position,at)>55)return;
  if(!impacts.has(chain)){
    const data=steelOnTile(ctx.sampleRate,chain);
    const clip=ctx.createBuffer(1,data.length,ctx.sampleRate);
    clip.copyToChannel(data,0);impacts.set(chain,clip);
  }
  const source=ctx.createBufferSource();
  source.buffer=impacts.get(chain);
  connectSound(source,.95,at);source.start();
}
function ring(){
  for(let j=0;j<14;j++)for(const f of [836,1296,2353]){
    effect(f,f*.991,.51,.099,null,j*.065);
  }
}
function foot(at,strength){
  effect(117,45,.24,.31*strength,at);
  effect(1340,129,.22,.38*strength,at,.017,'noise');
}
// Isolate the little rubbery chirp between the latch and the slam. Each
// press slows the reed as the air runs out. Stop before the door impact.
const pigPresses=[[.867,.84,.35,.47],[.874,1.09,.55,.305],[.845,.84,.38,.50]];
function squeak(at,index){
  if(!samples.door||at&&dist(camera.position,at)>22)return;
  const [offset,rate,end,length]=pigPresses[index];
  const source=ctx.createBufferSource(),now=ctx.currentTime;
  source.buffer=samples.door;
  const level=connectSound(source,at?1.34:1.75,at).gain;
  const peak=level.value;
  source.playbackRate.setValueAtTime(rate,now);
  source.playbackRate.linearRampToValueAtTime(end,now+length);
  level.setValueAtTime(0,now);
  level.linearRampToValueAtTime(peak,now+.011);
  level.setValueAtTime(peak,now+length-.061);
  level.linearRampToValueAtTime(0,now+length);
  source.start(now,offset);
  source.stop(now+length);
}
// Three stages of a cistern flush. Reuse one mono buffer for all four stalls.
let flushBuffer;
function waterRush(rate){
  const data=new Float32Array(Math.ceil(3.84*rate));
  let low=0,mid=0,foam=0,rumble=0;
  for(let i=0;i<data.length;i++){
    const t=i/rate,x=Math.random()*2-1;
    const drain=clamp((t-1.42)/.92,0,1);
    const roar=Math.min(1,t*3.4)*(1-drain)*(.91+.06*Math.sin(16*t)+.06*Math.sin(37*t));
    const fill=Math.min(1,t*.87,Math.max(0,3.8-t));
    low+=(x-low)*Math.min(.95,2900/rate);
    rumble+=(low-rumble)*Math.min(.95,1350/rate);
    mid+=(x-mid)*Math.min(.95,(9000-4500*drain)/rate);
    foam+=(x-foam)*Math.min(.98,31000/rate);
    data[i]=roar*(rumble*1.52+low*.78+mid*.28)+fill*(foam-mid)*.091;
  }
  // Air bubbles burst more slowly as the trap empties.
  for(let i=0;i<55;i++){
    const t=i/55,start=Math.floor((.18+2.67*t+Math.random()*.056)*rate);
    const hz=95+Math.random()*240*(1-t)+570*Math.max(0,t-.86);
    for(let j=0;j<.16*rate;j++){
      const u=j/rate;
      data[start+j]+=(.025+.21*t*t)*Math.sin(2*Math.PI*hz*(u+6*u*u))*Math.exp(-u*30);
    }
  }
  return data;
}
function flushSound(at){
  if(dist(camera.position,at)>42)return;
  if(!flushBuffer){
    const data=waterRush(ctx.sampleRate);
    flushBuffer=ctx.createBuffer(1,data.length,ctx.sampleRate);
    flushBuffer.copyToChannel(data,0);
  }
  const source=ctx.createBufferSource();
  source.buffer=flushBuffer;
  connectSound(source,.72,at);
  source.start(ctx.currentTime+.085);
}
// Mechanical sounds use the event's position. A power cut also has a
// non-positional component so it reaches both buildings at the same time.
function playEventSound(e,me,g){
  if(!ctx||g.intro)return;
  const at=e.id===me?.id?null:e;
  const noise=(hz,to,length,gain,delay=0)=>effect(hz,to,length,gain,at,delay,'noise');
  const snap=(delay=0)=>{
    noise(5750,510,.092,.35,delay);
    effect(1216,750,.07,.111,at,delay+.04);
  };
  switch(e.type){
    case 'boo':noise(3200,132,.72,.52);effect(102,742,.5,.26,at,.08,'sawtooth');break;
    case 'cracker':noise(8800,400,.35,.72);for(let i=0;i<5;i++)noise(11000,2350,.07,.29,.12+.07*i);break;
    case 'splat':noise(1020,220,.19,.3);effect(306,63,.18,.27,at);break;
    case 'transformPig':case 'ride':squeak(null,2);break;
    case 'shot':{
      const weapon=g.players.find(p=>p.id===e.id)?.weapon;
      if(weapon==='orange'){noise(510,1130,.2,.17);break;}
      if(weapon==='snow'){noise(530,2500,.43,.27);effect(1420,335,.31,.16,at);break;}
      if(weapon==='rocket'){noise(470,2170,.52,.33);effect(224,43,.43,.4,at);break;}
      if(weapon==='shotgun'){noise(1200,55,.52,.55);snap(.39);}
      noise(6200,310,.105,.35);effect(202,48,.144,.29,at);noise(970,190,.22,.11,.041);
      if(!at&&e.value)effect(1390,865,.055,.083,null,.042);
      break;
    }
    case 'reload':case 'ammo':snap();snap(.2);break;
    case 'loaded':snap();effect(311,136,.096,.14,at);break;
    case 'dry':effect(831,251,.06,.12,at);break;
    case 'hurt':effect(92,29,.26,.38,at);noise(1960,220,.16,.21);break;
    case 'frag':noise(3200,127,.51,.4);effect(750,61,.38,.28,at);break;
    case 'boom':noise(5200,102,.83,.68);effect(142,27,.87,.82,at);noise(700,103,1.05,.31,.16);break;
    case 'zCrack':case 'zDrop':case 'zFree':
      noise(8100,900,.31,.26);
      for(let i=0;i<6;i++)effect(3200+119*i,1820-96*i,.24+i*.04,.051,at,i*.039);
      break;
    case 'zWake':case 'zClimb':
      noise(710,4280,.91,.19);
      effect(151,643,.77,.13,at,0,'triangle');
      effect(2510,2380,.65,.044,at,.24);
      break;
    case 'zDoor':case 'zLand':case 'zRun':case 'zImpact':
      noise(1230,76,.27,.39);
      effect(164,38,.44,.49,at);
      if(e.type==='zDoor')bang(at);
      if(e.type==='zImpact'&&e.id===me?.id&&!e.value)effect(3060,2560,g.d===3?5:3,.048);
      break;
    case 'zGrab':case 'zThrow':
      noise(243,1820,.28,.32);effect(243,65,.4,.18,at,0,'triangle');break;
    case 'flush':snap();flushSound(e);break;
    case 'stall':
      snap();effect(e.value?338:211,e.value?174:462,.42,.078,e,.067,'triangle');
      noise(800,94,.22,.38,.32);effect(143,61,.19,.24,e,.336);
      break;
    case 'push':
      noise(1315,231,.26,.4);effect(102,57,.22,.35,at);
      effect(376,135,.19,.095,at,.13,'triangle');noise(2440,305,.27,.25,.32);
      break;
    case 'bounce':{
      const {kind,strength:s}=e.value;
      if(kind==='rim'){
        for(const hz of [471,826,1226])effect(hz,hz*.97,.32,.16*s,e);
        effect(3900,600,.08,.28*s,e,0,'noise');
      }else{
        // A short leather slap, hollow thump and the gym's first reflection.
        const low=kind==='board'?134:93;
        effect(1740,135,.071,.48*s,e,0,'noise');
        effect(low*1.56,low*.76,.147,.67*s,e);
        effect(low*2.15,low*1.82,.094,.17*s,e);
        effect(low,low*.72,.16,.12*s,e,.063);
      }
      break;
    }
    case 'basket':
      effect(4970,543,.24,.31,e,0,'noise');
      effect(2640,260,.18,.23,e,.067,'noise');
      break;
    case 'unlatch':snap();break;
    case 'lockImpact':lockImpact(e,!core.barriers[e.value].label);break;
    case 'drop':
      if(e.value==='pig'||e.value==='photo')noise(1500,130,.18,.135);
      else if(e.value==='cutter')lockImpact(e,true);
      else if(e.value==='duck'){
        noise(750,200,.22,.26);effect(844,331,.39,.2,at,.012,'triangle');
        effect(1230,711,.21,.076,at,.021);effect(633,476,.18,.11,at,.16,'triangle');
      }else if(e.value==='slipper'){
        noise(2200,288,.16,.52);effect(134,58,.15,.46,at);
      }else if(e.value==='clock'){
        noise(1212,111,.21,.34);
        for(let i=0;i<6;i++)effect(1696,1684,.34,.154,at,.07+i*.085);
      }else if(e.value==='mug'){
        for(const f of [693,1579,2241])effect(f,f*.991,.71,.18,at);
        noise(3011,408,.12,.43);
      }else if(e.value==='phone'){
        noise(1700,220,.15,.45);effect(153,92,.18,.35,at);
        for(const t of [.09,.26])effect(1433,1425,.26,.116,at,t);
      }
      else{
        const f=e.value==='tape'?528:e.value==='cell'?400:1837;
        noise(4700,360,.11,.21);
        effect(f,f*.97,.18,.12,at);effect(f*1.72,f*1.7,.16,.076,at,.057);
      }
      break;
    case 'squeak':squeak(at,e.value);break;
    case 'out':
      effect(203,30,1.23,.166,null,0,'triangle');
      effect(1350,87,.66,.28,null,0,'noise');
      break;
    case 'click':
      snap();snap(.085);effect(93,52,.35,.37,at);
      break;
    case 'restored':
      effect(93,152,.69,.077,null,.09,'triangle');
      effect(1900,420,.15,.105,null,.24,'noise');
      break;
    case 'buzz':
      for(let i=0;i<(g.flicker?.count||1);i++){
        noise(5200,220,.093,.134,i*.24);
        effect(127,81,.21,.062,at,i*.24,'sawtooth');
      }
      break;
    case 'rush':
      // A sharp double crack remains audible during silent hunts.
      noise(4900,316,.19,.59);
      effect(166,49,.46,.66,at);
      effect(1070,178,.61,.151,at,.073,'triangle');
      noise(3700,230,.38,.53,.18);
      break;
    case 'metal':
      noise(2880,120,.27,.39);
      for(const f of [389,763,1241])effect(f,f*.94,.48,.12,at,.023);
      break;
    case 'splash':
      noise(390,1850,.22,.31);noise(1570,122,.36,.25,.073);
      for(let i=0;i<3;i++)effect(704+i*120,1070+i*190,.069,.046,at,.072+i*.063);
      break;
    case 'phone':
      for(let i=0;i<2;i++)for(let j=0;j<7;j++){
        const delay=i*1.41+j*.095;
        effect(1196,1191,.31,.152,at,delay);
        effect(1540,1524,.26,.119,at,delay+.038);
      }
      break;
    case 'desk':
      noise(900,129,.79,.42);
      effect(302,129,.75,.19,at,.01,'triangle');
      effect(215,475,.31,.094,at,.42,'triangle');
      effect(101,36,.25,.42,at,.85);
      break;
    case 'broadcast':
      noise(3950,520,.69,.41);
      effect(1371,1389,.43,.115,at,.11);
      cue('whisper',.89,e,.81);
      break;
    case 'photo':
      noise(3360,1750,.33,.13);
      snap(.123);
      break;
    case 'zip':
      for(let i=0;i<10;i++)noise(3595,1530,.04,.14,i*.023);
      snap(.25);break;
    case 'key':case 'tool':
      for(let j=0;j<3;j++)effect(2960-j*325,2690-j*300,.25,.094,at,j*.055);
      break;
    case 'note':
      if(!at&&e.value===6){
        noise(3900,1190,.62,.18);
        cue('whisper',.48,null,.92);
        for(const hz of [836,1296,2353])effect(hz,hz*.97,.84,.042,null,2.1);
      }
      break;
    case 'pin':if(!at)effect(922,922,.098,.083);break;
    case 'digit':
      if(!at){
        const clue=g.clues?.[e.value?.i];
        if(clue?.kind===1)cue('whisper',.34,null,.92);
        else if(clue?.kind===3)noise(6820,379,.34,.23);
        else snap();
      }
      break;
    case 'death':effect(121,31,.91,.26,at);break;
  }
}
let lastBeat=0,lastAlarm=0,lastBreath=0,nextDrop=0;
const thumps=[];
const leakyTap={x:-16,z:-49.33};
const footMarks=new Map();
let nextPalm=0;
let festivalRound=null,lastBell=-1,lastSqueak=-1;
function mixAudio(game,me){
  if(!ctx)return;
  const time=game.elapsed;
  if(!game.mayhem||festivalRound!==game.midnightAt||game.danceAt==null&&lastSqueak>=0){
    if(game.danceAt==null)lastSqueak=-1;
    if(game.midnightAt==null)lastBell=-1;
    festivalRound=game.midnightAt;
  }
  if(game.mayhem&&game.danceAt!=null){
    const i=Math.floor((time-game.danceAt)/.4);
    if(i>lastSqueak&&i<17){squeak(null,i%3);lastSqueak=i;}
  }
  if(game.mayhem&&game.midnightAt!=null){
    const i=Math.floor((time-game.midnightAt)/1.18);
    if(i>lastBell&&i<12){
      lastBell=i;
      for(const hz of [214,435,579,962])effect(hz,hz*.995,1.76,.115);
      effect(1060,85,.42,.18,null,.61,'noise');
    }
  }
  const z=game.zasvet;
  if(z&&!z.respawnAt&&time>nextPalm&&dist(camera.position,z)<23&&['patrol','chase','rise','ceiling','flee'].includes(z.phase)){
    const high=z.ceiling>.1;
    if(z.phase==='patrol'){foot(z,.63);foot({x:z.x+.52,z:z.z-.23},.39);}
    else{
      effect(128,39,.2,.26,z);effect(high?2700:790,110,.18,.16,z,0,'noise');
      if(high)effect(1911,1080,.16,.058,z,.03,'triangle');
    }
    nextPalm=time+(z.phase==='patrol'?.46:.195);
  }
  if(time>nextDrop&&Math.hypot(camera.position.x-leakyTap.x,camera.position.z-leakyTap.z)<14){
    const hz=550+400*rnd();
    effect(hz,hz*2,.087,.134,leakyTap);
    effect(hz*1.17,hz*1.7,.31,.028,leakyTap,.045);
    effect(2131,435,.11,.08,leakyTap,0,'noise');
    nextDrop=time+.62+1.93*rnd();
  }
  for(const p of game.players){
    if(p.hp!=='up'||p.hidden>=0||p.jump>0)continue;
    const step=p.run?1.77:1.52;
    const marker=footMarks.get(p.id)??0;
    if(p.steps-marker>=step){
      const onGlass=p.x<-23&&p.z<-18&&p.z>-34;
      if(p.z<=26)foot(p.id===me.id?null:p,(p.crouch?.31:p.run?1.46:1)*(onGlass?.45:1));
      if(p.z<-43.5&&p.z>-46&&Math.abs(p.x)<9){
        effect(182,373,.34,.047,p,.01,'triangle');
        effect(407,263,.49,.038,p,.14,'triangle');
      }
      footMarks.set(p.id,p.steps);
    }
  }
  const distances=game.enemies.map(m=>m.respawnAt?Infinity:dist(m,me)),distTo=Math.min(...distances);
  if(distTo<16&&time>lastBeat){
    const gain=.12+.4*(1-distTo/16);
    effect(82,40,.25,gain);
    effect(73,35,.23,gain*.81,null,.154);
    lastBeat=time+.37+distTo*.043;
  }
  game.enemies.forEach((m,i)=>{
    if(m.quiet>time||distances[i]>=19||time<=(thumps[i]??i*.12))return;
    const strength=distances[i]===distTo?1:.6;
    effect(172,23,.68,.85*strength,m);
    effect(480,49,.35,.47*strength,m,.01,'noise');
    thumps[i]=time+(m.target?.32:.68)+i*.019;
  });
  if(me.stamina<26&&time>lastBreath){cue('breath',.41);lastBreath=time+4.4;}
  if(game.power&&time>=lastAlarm){
    effect(370,660,.94,.055,null,0,'triangle');
    effect(660,370,.96,.05,null,.79,'triangle');
    lastAlarm=time+1.86;
  }
}
function resetMix(){
  lastBeat=lastAlarm=lastBreath=nextDrop=nextPalm=0;thumps.length=0;footMarks.clear();
}
