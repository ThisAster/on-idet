function disconnect(){
  if(typeof credits!=='undefined')credits.close();
  voice.close();
  const net=network;network=null;
  clearTimeout(packetTimer);
  if(net?.secret){
    const body=JSON.stringify({kind:'leave',code:net.code,secret:net.secret});
    if(!net.inFlight&&net.ws?.readyState===1)net.ws.send(body);
    else fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{});
  }
  activeController?.abort();
  queue=[];
  net?.ws?.close();
}
function connect(kind){
  if(network)return;
  options.name=$('name').value.trim().slice(0,16);options.color=+$('color').value;save();
  const code=$('code').value.trim().toUpperCase();
  if(kind==='join'&&!/^[A-Z2-9]{6}$/.test(code)){status('Введи шестизначный код комнаты.');return;}
  network={control:kind,code,secret:'',members:[],round:0,last:performance.now()};
  status('Подключение…');
  poll(network);
}
// Draw a jump on a local clock, including while a packet is in flight.
// The server increments jumpNo only for accepted jumps. An acknowledgement
// must never rewind a jump already shown on this client.
function syncJumps(net,g,now){
  const tracks=net.jumps??=new Map();
  for(const p of g.players){
    if(!core.handsFree(p)||g.intro||g.end){tracks.delete(p.id);continue;}
    const track=tracks.get(p.id);
    if(track?.pending){
      if(p.ack<track.pending)continue;
      // On a very quick repeat the previous jump can still be active on
      // the server. Finish the prediction once, without replaying either.
      track.pending=0;track.number=p.jumpNo;
      continue;
    }
    if(track?.number===p.jumpNo)continue;
    // A whole remote jump may fit between two HTTP polls.
    const missed=track&&p.jumpNo>track.number&&now-net.jumpPacket<1000;
    tracks.set(p.id,{number:p.jumpNo,start:p.jump>0||missed?now:-Infinity});
  }
  net.jumpPacket=now;
  updateJumps(net,g,now);
}
function updateJumps(net,g,now){
  for(const p of g.players){
    const track=net.jumps?.get(p.id);
    if(track)p.jump=Math.max(0,core.jumpDuration-(now-track.start)*.001);
  }
  if(g.mayhem)for(const p of g.players)if(p.riding!=null)
    p.jump=g.players.find(q=>q.id===p.riding)?.jump||0;
}
// Render the remote camera between packets, keeping the actual player intact
// for visibility, voice, interactions and the next delta. Never extrapolate.
function cameraKeyframe({x,z,yaw,pitch,steps,crouch}){
  return {x,z,yaw,pitch,steps,duck:Number(crouch)};
}
function sampleCamera(track,now){
  const {from,to,at,period}=track;
  const t=Math.max(0,(now-at)/period);
  if(from===to||t>=2.5)return to;
  // Follow a steady walk almost linearly. Ease the final part of the step
  // so a late packet doesn't produce a hard stop, or an overshoot at a wall.
  const k=t<.7?t:1-.3*Math.exp((.7-t)/.3);
  const turn=to.yaw-from.yaw;
  return {
    x:from.x+(to.x-from.x)*k,z:from.z+(to.z-from.z)*k,
    yaw:from.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*k,
    pitch:from.pitch+(to.pitch-from.pitch)*k,
    steps:from.steps+(to.steps-from.steps)*k,
    duck:from.duck+(to.duck-from.duck)*k
  };
}
function spectatorPose(net,g,q,now){
  if(!q||q.hidden>=0||q.cam>=0||q.captive||q.stunUntil>g.elapsed||g.end){
    net.spectator=null;
    return q;
  }
  const at=net.last;
  let track=net.spectator;
  if(!track||track.id!==q.id||track.round!==net.round||at-track.packet>750||now-track.rendered>750){
    const pose=cameraKeyframe(q);
    track=net.spectator={id:q.id,round:net.round,from:pose,to:pose,at,packet:at,period:85};
  }else if(track.packet!==at){
    const prev=track.to,to=cameraKeyframe(q);
    // The observer can poll faster than the player. A duplicate sample
    // must not restart an unfinished move or slow down a turn.
    if(to.x!==prev.x||to.z!==prev.z||to.yaw!==prev.yaw||to.pitch!==prev.pitch||to.duck!==prev.duck||to.steps!==prev.steps){
      const from=sampleCamera(track,at);
      // Ignore time standing still when estimating the next update interval.
      const gap=at-track.at>600?at-track.packet:at-track.at;
      const span=core.clamp(gap,45,380);
      track.period=from===prev?span:.7*track.period+.3*span;
      track.at=at;track.from=from;track.to=to;
    }
    // Doors can close during a blend even if the player is already still.
    if(track.from!==track.to&&(core.dist(track.from,q)>3||!core.clearSegment(g,track.from,q,.15)))track.from=track.to;
    track.packet=at;
  }
  track.rendered=now;
  return {...q,...sampleCamera(track,now)};
}
function wakeRoom(net){
  if(!net.secret)return;
  if(net.inFlight){net.urgent=true;return;}
  clearTimeout(packetTimer);
  packetTimer=setTimeout(()=>poll(net),0);
}
function command(key){
  if(!playing())return;
  if(network){
    if(key==='jump'){
      const p=myself(),now=performance.now();
      updateJumps(network,gameState,now);
      if(!core.handsFree(p)||p.jump>0||network.jumps?.get(p.id)?.pending)return;
      (network.jumps??=new Map()).set(p.id,{start:now,number:p.jumpNo+1,pending:inputNumber+1});
      p.jump=core.jumpDuration;p.lean=0;
    }
    const aim=key==='fire'||key==='burst'||key==='throw'?[yaw,pitch]:[];
    queue.push([++inputNumber,key,...aim]);
    if(key!=='burst')wakeRoom(network);
  }
  else core.act(gameState,myself(),key,key==='fire'||key==='burst'||key==='throw'?[yaw,pitch]:null);
  if(key==='flash'&&myself().hidden<0)effect(950,140,.074,.25,null,0,'noise');
}
function predict(g,p,input,dt){
  if(!network)return core.walk(g,p,input,dt);
  // Stop extrapolating during a long outage instead of sending the player
  // several rooms ahead and then throwing away their oldest inputs.
  const pending=network.pendingTime||0;
  dt=Math.min(dt,core.movementWindow-pending);
  if(dt<=1e-7||queue.length>=180){
    if(!network.waiting)showNotice('Ждём ответ сервера…',1.5);
    network.waiting=true;
    return;
  }
  network.pendingTime=pending+dt;
  core.walk(g,p,input,dt);
  const previous=queue.at(-1);
  if(previous&&previous[0]>network.sent&&typeof previous[1]==='number'&&previous[1]+dt<.13&&
    input.every((x,i)=>previous[i+2]===x)){
    previous[1]+=dt;return;
  }
  queue.push([++inputNumber,dt,...input]);
}
function applyReply(net,response){
  if(network!==net)return;
  if(response.error){
    disconnect();
    if(screenName!=='online'){gameState=null;online();}
    status(response.error);return;
  }
  if(response.busy)return;
  const roundChanged=net.round!==response.round;
  const now=performance.now();
  if(roundChanged||!response.game)net.timings=[];
  else if(Number.isFinite(net.started)&&net.last){
    const timings=net.timings??=[];
    timings.push({at:now,rtt:now-net.started,gap:now-net.last});
    while(timings[0].at<now-30000)timings.shift();
  }
  Object.assign(net,{last:now,members:response.members,code:response.code,secret:response.secret,round:response.round});
  if(screenName==='pause')refreshConnection();
  myId=response.id;
  net.version=response.version||0;
  net.settings=response.settings||{d:1};
  if(!response.game){
    gameState=null;net.sent=net.pendingTime=0;queue=[];lobby();return;
  }
  if(!gameState||roundChanged){
    net.sent=net.pendingTime=0;
    net.jumps=new Map();
    syncJumps(net,response.game,net.last);
    enter(response.game);
    return;
  }
  const previous=gameState;
  gameState=response.game;
  syncJumps(net,gameState,net.last);
  const p=myself();
  queue=gameState.end?[]:queue.filter(q=>q[0]>p.ack);
  net.pendingTime=0;net.waiting=false;
  for(const [,dt,...input] of queue)if(typeof dt==='number'){
    net.pendingTime+=dt;
    core.walk(gameState,p,input,dt);
  }
  // Retain the rendered pose across full state replacements. The local
  // camera follows held keys, peers interpolate to the latest server pose.
  for(const q of gameState.players){
    if(q!==p)q.targetLean=q.lean;
    else if(!playing())continue;
    const old=previous.players.find(o=>o.id===q.id);
    q.lean=core.eyes(gameState,q,old?.lean||0).lean;
  }
  if(gameState.end&&net.host!==net.members[0]?.id&&typeof credits!=='undefined')credits.controls();
  net.host=net.members[0]?.id;
}
async function poll(net){
  if(network!==net||net.inFlight)return;
  const started=net.started=performance.now();
  net.inFlight=true;net.urgent=false;
  let backoff=false;
  const kind=net.control||'sync';
  net.control='';
  const msg={kind,secret:net.secret,code:net.code,round:net.round,inputs:queue.slice(0,96)};
  msg.version=net.version;
  const settings=net.pendingSettings;
  if(settings){msg.settings=settings;net.pendingSettings=null;}
  if(kind==='ready')msg.ready=!net.members.find(m=>m.id===myId).ready;
  if(!net.secret)Object.assign(msg,{name:options.name,color:options.color});
  net.sent=msg.inputs.at(-1)?.[0]??inputNumber;
  const controller=activeController=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),net.secret&&kind==='sync'?3200:6500);
  try{
    const response=await roomExchange(net,msg,controller.signal);
    backoff=!!response.busy;
    if(response.busy&&settings&&!net.pendingSettings)net.pendingSettings=settings;
    if(response.busy&&!net.control)net.control=kind;
    applyReply(net,response);
  }catch{
    if(network!==net)return;
    backoff=true;
    if(!net.secret||performance.now()-net.last>16500){
      disconnect();gameState=null;online();status('Нет связи с игровым сервером. Открой сайт и проверь соединение.');return;
    }
    if(settings&&!net.pendingSettings)net.pendingSettings=settings;
    if(!net.control&&kind!=='ready')net.control=kind;
    if(gameState)showNotice('Восстанавливаем связь с комнатой…',2);
  }finally{clearTimeout(timeout);net.inFlight=false;}
  if(network===net){
    const active=gameState&&!gameState.end;
    const urgent=net.control||net.urgent||queue.length>96;
    // Include the round trip in the interval. Jitter prevents a group of
    // HTTP clients from repeatedly competing for the same database write.
    const period=net.ws?.readyState===1?75:location.hostname.endsWith('.chatgpt.site')?370:155;
    const delay=backoff?80+Math.random()*100:urgent?5:active?
      Math.max(12,period+Math.random()*18-(performance.now()-started)):520;
    packetTimer=setTimeout(()=>poll(net),delay);
  }
}
window.addEventListener('pagehide',disconnect);
