const clips=INCLUDE_CLIPS;
let ctx,master,air,loops=false,noiseBuffer;
const samples={};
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
let lastBeat=0,lastAlarm=0,lastBreath=0,lastThump=0;
const footMarks=new Map();
function mixAudio(game,me,distTo){
  if(!ctx)return;
  const time=game.elapsed;
  for(const p of game.players){
    if(p.hp!=='up'||p.hidden>=0)continue;
    const step=p.run?1.77:1.52;
    const marker=footMarks.get(p.id)??0;
    if(p.steps-marker>=step){
      foot(p.id===me.id?null:p,p.crouch?.31:p.run?1.46:1);
      footMarks.set(p.id,p.steps);
    }
  }
  if(game.count&&distTo<16&&time>lastBeat){
    const gain=.12+.4*(1-distTo/16);
    effect(82,40,.25,gain);
    effect(73,35,.23,gain*.81,null,.154);
    lastBeat=time+.37+distTo*.043;
  }
  if(game.count&&distTo<19&&time>lastThump){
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
  lastBeat=lastAlarm=lastBreath=lastThump=0;footMarks.clear();
}
