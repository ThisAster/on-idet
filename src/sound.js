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
    gain/=1+.13*d;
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
function ring(){
  for(let j=0;j<14;j++)for(const f of [836,1296,2353]){
    effect(f,f*.991,.51,.099,null,j*.065);
  }
}
function foot(at,strength){
  effect(117,45,.24,.31*strength,at);
  effect(1340,129,.22,.38*strength,at,.017,'noise');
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
let lastBeat=0,lastAlarm=0,lastBreath=0,lastThump=0,nextDrop=0;
const leakyTap={x:-16,z:-49.33};
const footMarks=new Map();
function mixAudio(game,me,distTo){
  if(!ctx)return;
  const time=game.elapsed;
  if(time>nextDrop&&Math.hypot(camera.position.x-leakyTap.x,camera.position.z-leakyTap.z)<14){
    const hz=550+400*rnd();
    effect(hz,hz*2,.087,.134,leakyTap);
    effect(hz*1.17,hz*1.7,.31,.028,leakyTap,.045);
    effect(2131,435,.11,.08,leakyTap,0,'noise');
    nextDrop=time+.62+1.93*rnd();
  }
  for(const p of game.players){
    if(p.hp!=='up'||p.hidden>=0)continue;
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
  if(distTo<16&&time>lastBeat){
    const gain=.12+.4*(1-distTo/16);
    effect(82,40,.25,gain);
    effect(73,35,.23,gain*.81,null,.154);
    lastBeat=time+.37+distTo*.043;
  }
  if(!(game.enemy.quiet>time)&&distTo<19&&time>lastThump){
    effect(172,23,.68,.85,game.enemy);
    effect(480,49,.35,.47,game.enemy,.01,'noise');
    lastThump=time+(game.enemy.target?.32:.68);
  }
  if(me.stamina<26&&time>lastBreath){cue('breath',.41);lastBreath=time+4.4;}
  if(game.power&&time>=lastAlarm){
    effect(370,660,.94,.055,null,0,'triangle');
    effect(660,370,.96,.05,null,.79,'triangle');
    lastAlarm=time+1.86;
  }
}
function resetMix(){
  lastBeat=lastAlarm=lastBreath=lastThump=nextDrop=0;footMarks.clear();
}
