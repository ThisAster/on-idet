// The game sends only a four-valued noise level and peer descriptions to the
// room. Microphone samples travel over a separate, gated WebRTC audio track.
const voice=(()=>{
  const links=new Map(),volumes=new Map(),retry=new Map();
  const voiceGain=who=>volumes.get(who)??150;
  const states=['Выкл.','Молчу','Шёпот','Разговор','Крик'];
  const waveBars='<i></i><i></i><i></i><i></i><i></i>';
  const supported=()=>typeof RTCPeerConnection==='function'&&typeof AudioContext==='function';
  const now=()=>performance.now();
  let mic=null,held=false,muted=false,level=0,meter=0,pending=false,error='',session=0;
  let mode='auto',threshold=50,device='',expanded=false,devices=[];
  let id=0,peers=[],ice=null,renew=0,lastSync=-Infinity,timer=0,serial=0,ack=0,outbox=[];
  let generation=0,installed=false,lastState='',lastMix=0;
  const live=()=>now()-lastSync<2600;
  const inputActive=()=>mic&&!muted&&live();
  const allowed=()=>inputActive()&&(mode==='auto'||held);
  const output=()=>allowed()?level:0;
  const peerInfo=who=>peers.find(p=>p[0]===who);
  const stage=(g,p)=>!g?'lobby':g.end?'scene':!p||p.hp==='out'?'spectator':g.intro>0?'scene':'live';

  function install(){
    if(installed)return;
    installed=true;
    const style=document.createElement('style');
    style.textContent=`
    #talkState{width:max-content;margin:0 0 9px;padding:4px 10px 4px 7px;display:flex;align-items:center;gap:7px;line-height:1.35;
      font:600 14px/1.35 Arial,sans-serif;background:#04080be0;color:#dce5eb;border-left:3px solid currentColor}
    #talkState svg{height:17px;width:17px;flex:none}
    #talkState:not([data-level="-1"]) .talkSlash,#talkState[data-level="-1"] span{display:none}
    #talkState[data-level="-1"]{color:#a7b3b8}
    #talkState[data-level="1"]{color:#82e8ae}
    #talkState[data-level="2"]{color:#ffda87}
    #talkState[data-level="3"]{color:#ff7767}
    #talkState span,.speechWave{display:inline-flex;align-items:flex-end;gap:2px;height:13px}
    #talkState i,.speechWave i{background:currentColor;border-radius:1px;width:2px;display:block;flex:none}
    #talkState i{opacity:.3;height:33%;transform-origin:bottom}
    #talkState i:nth-child(2){height:66%}
    #talkState i:nth-child(3){height:100%}
    #talkState[data-level="1"] i:first-child,#talkState[data-level="2"] i:nth-child(-n+2),#talkState[data-level="3"] i{opacity:1}
    #talkState[data-level="1"] i:first-child,#talkState[data-level="2"] i:nth-child(2),#talkState[data-level="3"] i:last-child{animation:speaking .39s ease-in-out infinite alternate}
    .speechWave{height:1em;align-items:center;width:18px;vertical-align:middle;visibility:hidden;flex:none;margin-right:.37em}
    .speechWave.talking{visibility:visible}
    .speechWave i{height:33%;animation:speaking .49s ease-in-out infinite alternate}
    .speechWave i:nth-child(2){height:74%;animation-delay:-.22s}
    .speechWave i:nth-child(3){height:98%;animation-delay:-.38s}
    .speechWave i:nth-child(4){height:66%;animation-delay:-.09s}
    .speechWave i:last-child{animation-delay:-.32s}
    @keyframes speaking{from{transform:scaleY(.5)}to{transform:scaleY(1)}}
    @media(prefers-reduced-motion:reduce){.speechWave i,#talkState i{animation:none!important}}
    #voicePanel{width:min(100%,490px);background:#091217de;border:1px solid #d6e8ed40;padding:10px 14px;margin:12px 0;color:var(--paper)}
    #voicePanel summary{cursor:pointer;line-height:1.7;color:var(--gold);font-weight:600}
    #voicePanel button{padding:7px 12px;min-height:36px;font-size:15px}
    #voicePanel label{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:15px;margin-top:8px}
    #voicePanel label>span{display:inline-flex;align-items:center}
    #voicePanel select{max-width:100%;font-size:14px;padding:7px}
    #voicePanel input[type=range]{width:min(150px,34vw)}
    #voicePanel output{font-size:13px}
    #voicePanel progress{display:inline-block;width:min(148px,37vw);height:8px;margin:0;vertical-align:middle}
    #voicePanel .voiceActions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:7px}
    #voicePanel .voiceMix{margin:12px 0 5px;border-top:1px solid #ffffff25;padding-top:7px}
    #voicePanel .voiceMix label{margin:5px 0;overflow-wrap:anywhere}
    #voicePanel .voiceInfo{font-size:13px;color:#c1cdcf;margin-top:6px;max-width:55ch}
    #voicePanel #voiceError{color:#ff9e8c}
    #voicePanel #voiceError:empty{display:none}`;
    document.head.append(style);
    $('meters').insertAdjacentHTML('afterbegin','<div id="talkState" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.6" y="2" width="6.8" height="13" rx="3.4"/><path d="M5 10.5v1a7 7 0 0 0 14 0v-1M12 18.5V22M9 22h6"/><path class="talkSlash" d="M2 2l20 20"/></svg><span><i></i><i></i><i></i></span><b></b></div>');
    $('keyGuide').insertAdjacentHTML('afterbegin','<div id="talkKeys" hidden></div>');
  }
  function talking(who){
    if(!network||!live())return false;
    if(who===id)return output()>0;
    const link=links.get(who);
    return !!(peerInfo(who)?.[2]&&link?.audible&&link.pc.connectionState==='connected');
  }
  function wave(who){
    return '<span class="speechWave'+(talking(who)?' talking':'')+'" aria-hidden="true">'+waveBars+'</span>';
  }
  function redraw(){
    if(!network||!installed)return;
    const l=mic&&!muted?output():-1;
    const state=states[l+1];
    const stamp=[l,mode,error,!!mic,muted].join('/');
    if(lastState!==stamp){
      lastState=stamp;
      const el=$('talkState'),guide=$('talkKeys');
      el.hidden=guide.hidden=false;
      el.dataset.level=l;el.lastElementChild.textContent=state;
      guide.innerHTML=error&&!mic?'Нет доступа к микрофону':mic?
        (mode==='hold'?'<kbd>V</kbd> Говорить<br>':'')+'<kbd>M</kbd> Микрофон':
        '<kbd>Esc</kbd> Настроить голос';
    }
    if($('voiceSummary')){
      const label='Голосовой чат · '+state;
      if($('voiceSummary').textContent!==label)$('voiceSummary').textContent=label;
      if($('voiceMeter')&&$('voiceMeter').value!==meter)$('voiceMeter').value=meter;
      const connectivity=$('voiceConnectivity');
      if(connectivity){
        const connected=[...links.values()].filter(l=>l.pc.connectionState==='connected').length;
        const label=!live()?'Соединение прервано':peers.length?'Связь с игроками · '+connected+' / '+peers.length:'';
        if(connectivity.textContent!==label)connectivity.textContent=label;
      }
    }
    if(screenName==='lobby')for(const label of panelEl.querySelectorAll('[data-voice-id]')){
      const who=Number(label.dataset.voiceId);
      let icon=label.querySelector('.speechWave');
      if(!icon){label.insertAdjacentHTML('afterbegin',wave(who));icon=label.querySelector('.speechWave');}
      icon.classList.toggle('talking',talking(who));
    }
  }
  function panel(){
    if(!network)return;
    install();
    const current=$('voicePanel');
    if(current)current.remove();
    const peersHtml=network.members.filter(m=>m.id!==myId).map(m=>
      '<label>'+safeText(m.name)+'<span><input type="range" min="0" max="250" step="5" data-voice-gain="'+m.id+'" value="'+voiceGain(m.id)+'"><output>'+voiceGain(m.id)+'%</output></span></label>').join('');
    const inputs=devices.map((d,i)=>'<option value="'+safeText(d.deviceId)+'">'+safeText(d.label||'Микрофон '+(i+1))+'</option>').join('');
    const supportedHere=supported()&&!!navigator.mediaDevices?.getUserMedia;
    const canListen=supported()&&window.isSecureContext;
    const help=!canListen?'Для голосового чата нужен браузер с WebRTC и защищённое соединение HTTPS.':
      !supportedHere?'Микрофон недоступен. Ты можешь слышать команду.':
      (mic?'M · '+(muted?'включить':'заглушить')+' микрофон. ':'Микрофон включается с твоего разрешения. ')+
      (mode==='hold'?'Для разговора удерживай V в игре. ':'В авторежиме тебя слышно и на другой вкладке. ')+
      'После гибели команда тебя слышит, враги — нет.';
    const html='<details id="voicePanel"'+(expanded?' open':'')+'><summary id="voiceSummary">Голосовой чат</summary>'+
      '<div class="voiceInfo">'+help+'</div>'+
      '<div class="voiceInfo" id="voiceError" role="status">'+safeText(error)+'</div>'+
      (supportedHere?'<div class="voiceActions"><button id="voiceEnable" type="button"'+(pending?' disabled':'')+'>'+
      (pending?'Ждём разрешение…':mic?'Отключить микрофон':'Включить микрофон')+'</button>'+
      (mic?'<button id="voiceMute" type="button">'+(muted?'Включить звук':'Заглушить себя')+'</button>':'')+'</div>':'')+
      (supportedHere?'<label>Передача<select id="voiceMode"><option value="auto">Автоматически</option><option value="hold">По удержанию V</option></select></label>':'')+
      (mic?'<label>Микрофон<select id="voiceInput"><option value="">Системный</option>'+inputs+'</select></label>'+
      '<label>Чувствительность<span><input type="range" id="voiceSensitivity" min="0" max="100" value="'+threshold+'"><output>'+threshold+'</output></span></label>'+
      '<label>Уровень микрофона<progress max="100" id="voiceMeter" value="0"></progress></label>':'')+
      (canListen&&peersHtml?'<div class="voiceMix"><div class="voiceInfo">Громкость товарищей у тебя · 0% выключает звук</div>'+peersHtml+'</div>':'')+
      '<div class="voiceInfo" id="voiceConnectivity"></div></details>';
    const target=panelEl.querySelector('#status');
    if(target)target.insertAdjacentHTML('beforebegin',html);else panelEl.insertAdjacentHTML('beforeend',html);
    const details=$('voicePanel');
    details.ontoggle=()=>{if(details.isConnected)expanded=details.open;};
    if($('voiceEnable'))$('voiceEnable').onclick=()=>{
      expanded=true;
      if(mic){release();error='';panel();}else enable('');
    };
    if($('voiceMode')){
      $('voiceMode').value=mode;
      $('voiceMode').onchange=e=>{mode=e.target.value;stopSpeech();panel();};
    }
    if(mic){
      $('voiceMute').onclick=toggle;
      $('voiceInput').value=device;
      $('voiceInput').disabled=pending;
      $('voiceInput').onchange=e=>enable(e.target.value);
      $('voiceSensitivity').oninput=e=>{
        threshold=+e.target.value;
        e.target.nextElementSibling.textContent=threshold;
      };
    }
    for(const input of details.querySelectorAll('[data-voice-gain]')){
      input.oninput=()=>{
        volumes.set(Number(input.dataset.voiceGain),+input.value);
        input.nextElementSibling.textContent=input.value+'%';
        mix();
      };
    }
    redraw();
  }
  const refreshPanel=()=>{if($('voicePanel')&&network)panel();};
  function gate(on){
    if(mic&&mic.out.enabled!==on)mic.out.enabled=on;
  }
  function stopSpeech(){
    held=false;level=0;gate(false);
    if(mic){mic.rise=0;mic.hold=0;}
  }
  function toggle(){
    if(!mic)return;
    muted=!muted;
    mic.track.enabled=!muted;
    stopSpeech();meter=0;redraw();refreshPanel();
  }
  function release(){
    generation++;pending=false;stopSpeech();meter=0;
    if(!mic)return;
    mic.track.onended=null;
    if(mic.worklet){mic.worklet.port.onmessage=null;mic.worklet.port.postMessage('stop');mic.worklet.port.close();}
    mic.track.stop();mic.out.stop();
    for(const node of mic.nodes)node.disconnect();
    mic=null;
    for(const link of links.values())replace(link);
  }
  // Background tabs can have their JS timers clamped to one tick a second.
  // Compute a 20 ms RMS window on the audio thread instead. Only the mean
  // power reaches the gate. The original analyser is the compatibility path.
  let meterModule;
  async function audioMeter(){
    if(!ctx.audioWorklet||typeof AudioWorkletNode!=='function')return null;
    try{
      if(!meterModule){
        const code=`class VoiceMeter extends AudioWorkletProcessor {
          constructor(){super();this.sum=0;this.samples=0;this.port.onmessage=()=>{this.stopped=true;};}
          process(inputs,outputs){
            if(this.stopped)return false;
            const input=inputs[0][0];
            if(input){
              outputs[0][0].set(input);
              for(let i=0;i<input.length;i++)this.sum+=input[i]*input[i];
              this.samples+=input.length;
              if(this.samples>=sampleRate/50){
                this.port.postMessage(this.sum/this.samples);
                this.samples=this.sum=0;
              }
            }
            return true;
          }
        }
        registerProcessor('voice-meter',VoiceMeter);`;
        const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
        meterModule=ctx.audioWorklet.addModule(url).finally(()=>URL.revokeObjectURL(url));
      }
      await meterModule;
      return new AudioWorkletNode(ctx,'voice-meter',{channelCount:1,channelCountMode:'explicit',outputChannelCount:[1]});
    }catch{return null;}
  }
  async function enable(selected){
    const token=++generation;
    pending=true;error='';refreshPanel();
    let stream;
    try{
      unlockAudio();
      stream=await navigator.mediaDevices.getUserMedia({audio:{
        ...(selected?{deviceId:{exact:selected}}:{}),channelCount:1,
        echoCancellation:true,noiseSuppression:true,autoGainControl:false
      },video:false});
      if(token!==generation||!network){stream.getTracks().forEach(t=>t.stop());return;}
      const worklet=await audioMeter();
      if(token!==generation||!network){worklet?.port.postMessage('stop');worklet?.port.close();stream.getTracks().forEach(t=>t.stop());return;}
      const track=stream.getAudioTracks()[0];
      const source=ctx.createMediaStreamSource(stream),filter=ctx.createBiquadFilter();
      filter.type='highpass';filter.frequency.value=110;
      const analyser=ctx.createAnalyser();analyser.fftSize=1024;
      const delay=ctx.createDelay(.2);delay.delayTime.value=.09;
      const sink=ctx.createMediaStreamDestination(),out=sink.stream.getAudioTracks()[0];
      out.enabled=false;
      const detector=worklet||analyser;
      source.connect(filter);filter.connect(detector);detector.connect(delay);delay.connect(sink);
      const remainMuted=mic&&muted;
      release();
      device=selected;muted=!!remainMuted;track.enabled=!muted;
      mic={track,out,analyser,worklet,nodes:[source,filter,detector,delay,sink],buf:new Float32Array(analyser.fftSize),
        floor:-68,rise:0,hold:0,steady:0,steadyDb:-90};
      track.onended=()=>{release();error='Микрофон отключён. Проверь устройство.';refreshPanel();};
      for(const link of links.values())replace(link);
      const owner=mic;
      if(worklet)worklet.port.onmessage=event=>{if(owner===mic)detect(now(),event.data);};
      try{
        const all=await navigator.mediaDevices.enumerateDevices();
        if(mic===owner)devices=all.filter(d=>d.kind==='audioinput'&&d.deviceId);
      }catch{}
    }catch(e){
      stream?.getTracks().forEach(t=>t.stop());
      if(generation!==token)return;
      pending=false;
      error=e.name==='NotAllowedError'?'Нет доступа к микрофону. Разреши доступ в браузере и повтори.':
        'Не удалось включить микрофон. Проверь устройство и повтори.';
    }
    redraw();refreshPanel();
  }
  // The meter measures local input even before V is pressed. The gate, HUD
  // and noise message use only the post-threshold level.
  function detect(t,power){
    if(!mic||!inputActive()){meter=0;stopSpeech();return;}
    const m=mic;
    if(power===undefined){
      if(m.worklet)return;
      m.analyser.getFloatTimeDomainData(m.buf);
      power=0;
      for(const value of m.buf)power+=value*value;
      power/=m.buf.length;
    }
    const db=10*Math.log10(Math.max(1e-9,power));
    const floor=Math.max(-65,db);
    m.floor+=(floor-m.floor)*(floor<m.floor?.12:db<m.floor+12?.045:.0015);
    // A fan or hum can stay above the selected gate. Ignore such steady
    // energy until the level changes appreciably, preserving the local meter.
    if(Math.abs(m.steadyDb-db)>2.2){m.steady=t;m.steadyDb=db;}
    const constant=t-m.steady>1800;
    const limit=Math.max(-32-threshold*.28,m.floor+9);
    meter=Math.round(clamp((db+70)/64,0,1)*100);
    if(!allowed()){level=0;m.rise=0;gate(false);return;}
    if(db>=limit&&!constant){
      if(++m.rise>=3){
        const above=db-limit;
        level=above>=24?3:above>=10?2:1;
        m.hold=t+125;
      }
    }else{
      m.rise=0;
      if(t>=m.hold)level=0;
    }
    gate(level>0);
  }
  function tick(){
    const t=now();
    detect(t);
    if(t-lastMix>=60){
      lastMix=t;mix();redraw();
    }
  }
  function mix(){
    if(!ctx)return;
    const me=myself(),g=gameState;
    for(const [who,link] of links){
      if(!link.gain)continue;
      const other=g?.players.find(x=>x.id===who);
      const channel=stage(g,me);
      let gain=voiceGain(who)/100,pan=0,wall=false;
      if(!live()||!peerInfo(who)||channel!==stage(g,other))gain=0;
      else if(channel==='live'&&me.hp!=='dead'&&other.hp!=='dead'){
        const dx=other.x-me.x,dz=other.z-me.z;
        const d=Math.hypot(dx,dz);
        wall=core.blocked(me,other,g)||other.hidden>=0||me.hidden>=0;
        pan=clamp((dx*Math.cos(me.yaw)-dz*Math.sin(me.yaw))/Math.max(.5,d),-1,1);
        gain*=Math.max(0,1-d/36)/(1+.055*d)*(wall?.38:1);
      }
      link.audible=gain>.001;
      link.gain.gain.setTargetAtTime(gain,ctx.currentTime,.018);
      link.pan.pan.setTargetAtTime(pan,ctx.currentTime,.04);
      link.filter.frequency.setTargetAtTime(wall?1350:18000,ctx.currentTime,.035);
    }
  }
  function drop(who){
    const link=links.get(who);
    if(!link)return;
    links.delete(who);clearTimeout(link.gather);
    link.pc.onconnectionstatechange=link.pc.onicegatheringstatechange=link.pc.ontrack=null;
    link.pc.close();
    if(link.audio){link.audio.pause();link.audio.srcObject=null;}
    for(const node of [link.source,link.gain,link.pan,link.filter])node?.disconnect();
    outbox=outbox.filter(s=>s.to!==who);
  }
  function queueSignal(link,type,sdp){
    const to=link.who;
    outbox=outbox.filter(s=>s.to!==to);
    outbox.push({to,session:link.session,type,sdp,serial:++serial});
  }
  function failed(link){
    if(links.get(link.who)!==link)return;
    drop(link.who);
    retry.set(link.who,now()+3500);
    if(link.who<id)queueSignal(link,'retry');
  }
  function replace(link){
    link.sender?.replaceTrack(mic?.out||null).catch(()=>failed(link));
  }
  function attach(link,track){
    if(!ctx||!master||link.source)return;
    const stream=new MediaStream([track]);
    // Chromium requires a sink for some remote tracks. Only the Web Audio
    // branch is audible, to avoid playing a second unattenuated voice.
    const audio=link.audio=new Audio();
    audio.muted=true;audio.srcObject=stream;audio.play().catch(()=>{});
    link.source=ctx.createMediaStreamSource(stream);
    link.filter=ctx.createBiquadFilter();link.filter.type='lowpass';
    link.gain=ctx.createGain();link.gain.gain.value=0;
    link.pan=ctx.createStereoPanner();
    link.source.connect(link.filter);link.filter.connect(link.pan);
    link.pan.connect(link.gain);link.gain.connect(master);mix();
  }
  async function connectPeer(who,offer){
    let pc;
    try{pc=new RTCPeerConnection({iceServers:ice});}
    catch{retry.set(who,now()+15000);return;}
    const link={pc,who,session:offer?offer.session:++session,since:now()};
    links.set(who,link);
    pc.onconnectionstatechange=()=>{
      if(pc.connectionState==='failed')failed(link);
      if(pc.connectionState==='disconnected')link.lost=now();
      if(pc.connectionState==='connected')link.lost=0;
    };
    pc.ontrack=event=>attach(link,event.track);
    try{
      if(offer)await pc.setRemoteDescription({type:'offer',sdp:offer.sdp});
      const trans=offer?pc.getTransceivers().find(t=>t.receiver.track.kind==='audio'):
        pc.addTransceiver('audio',{direction:'sendrecv'});
      trans.direction='sendrecv';link.sender=trans.sender;
      await link.sender.replaceTrack(mic?.out||null);
      await pc.setLocalDescription(offer?await pc.createAnswer():await pc.createOffer());
      const publish=()=>{
        if(link.sent||links.get(who)!==link)return;
        clearTimeout(link.gather);link.sent=true;
        const {type,sdp}=pc.localDescription;
        if(sdp.length>8192){failed(link);return;}
        queueSignal(link,type,sdp);
      };
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')publish();};
      if(pc.iceGatheringState==='complete')publish();
      else link.gather=setTimeout(publish,3200);
    }catch{failed(link);}
  }
  function packet(){
    if(!supported()||!window.isSecureContext)return;
    return {mic:!!mic,level:output(),ice:(!ice||now()>renew)||undefined,ack:ack||undefined,signal:outbox[0]};
  }
  function response(net,reply){
    const data=reply.voice;
    lastSync=now();id=reply.id;peers=data.peers;
    if(!timer){install();timer=setInterval(tick,20);}
    if(data.ice){ice=data.ice;renew=now()+3600000;}
    if(data.sent)outbox=outbox.filter(s=>s.serial>data.sent);
    for(const [who,link] of links){
      if(!peerInfo(who)){drop(who);retry.delete(who);}
      else if((link.lost&&lastSync-link.lost>5000)||(link.pc.connectionState!=='connected'&&lastSync-link.since>18000))failed(link);
    }
    if(!ice)return;
    const s=data.signal;
    if(s&&s.seq>ack){
      ack=s.seq;
      const link=links.get(s.from);
      if(s.type==='offer'){
        drop(s.from);connectPeer(s.from,s);
      }else if(link&&link.session===s.session){
        if(s.type==='answer')link.pc.setRemoteDescription({type:s.type,sdp:s.sdp}).catch(()=>failed(link));
        if(s.type==='retry')failed(link);
      }
    }
    for(const [who] of peers)if(id<who&&!links.has(who)&&!(retry.get(who)>lastSync))connectPeer(who);
  }
  function offline(){
    lastSync=-Infinity;
    stopSpeech();mix();redraw();
  }
  function close(){
    clearInterval(timer);timer=0;
    for(const who of links.keys())drop(who);
    release();volumes.clear();retry.clear();
    id=serial=ack=session=renew=0;peers=[];outbox=[];ice=null;
    device=lastState=error='';devices=[];lastSync=-Infinity;muted=expanded=false;
    if(installed)$('talkState').hidden=$('talkKeys').hidden=true;
  }
  window.addEventListener('keydown',e=>{
    if(!network||!mic||e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.target.matches?.('input[type=text],textarea'))return;
    if(e.code==='KeyV'&&mode==='hold')held=true;
    if(e.code==='KeyM')toggle();
  });
  window.addEventListener('keyup',e=>{
    if(e.code==='KeyV'&&mode==='hold'){stopSpeech();redraw();}
  });
  function leaveFocus(){
    // A key-up can be delivered to a different application.
    if(mode==='hold')stopSpeech();
  }
  window.addEventListener('blur',leaveFocus);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leaveFocus();});
  return {close,panel,wave,level:output,packet,response,offline};
})();
