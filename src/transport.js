function decodeFrame(net,reply){
  if(reply.error||reply.busy)return;
  const patch=reply.changes;
  if(!patch){
    const {frame,round,game,id,secret,code,members,settings,version}=reply;
    net.snapshot=frame&&game?{frame,round,game,room:{id,secret,code,members,settings,version}}:null;
  }else{
    const snapshot=net.snapshot;
    if(!snapshot||snapshot.frame!==patch.base||snapshot.round!==reply.round){
      net.snapshot=null;
      throw Error('Missing room frame');
    }
    if(!reply.members)Object.assign(reply,snapshot.room);
    const game=snapshot.game;
    function update(row,{_remove,...fields}){
      for(const key of _remove||[])delete row[key];
      Object.assign(row,fields);
    }
    update(game,patch.fields);
    patch.players.forEach((v,i)=>update(game.players[i],v));
    patch.enemies.forEach((v,i)=>update(game.enemies[i],v));
    if(game.seq!==undefined&&(patch.events.length||game.events[0]?.s<=game.seq-20))
      game.events=game.events.concat(patch.events).filter(e=>e.s>game.seq-20);
    snapshot.frame=reply.frame;
    delete reply.changes;
  }
  // Prediction, jump animation and interpolation mutate the displayed game.
  // Keep the baseline independent so a predicted step is never applied twice.
  if(net.snapshot)reply.game=structuredClone(net.snapshot.game);
}
// One flight at a time, retaining the game's existing input acknowledgements.
async function roomExchange(net,msg,signal){
  msg.base=net.snapshot?.frame||'';
  if(msg.base)msg.compact=true;
  // Voice uses the existing authenticated request, including the HTTP fallback.
  // It is optional and a WebRTC failure must never stop the room's input loop.
  const audio=typeof voice==='undefined'?null:voice;
  if(audio){
    try{msg.voice=audio.packet();}catch{}
  }
  let body=JSON.stringify(msg);
  if(msg.voice?.signal&&body.length>22500){
    delete msg.voice.signal;
    body=JSON.stringify(msg);
  }
  try{
    const reply=await sendRoomPacket(net,body,signal,msg.kind==='sync'&&!!msg.secret);
    decodeFrame(net,reply);
    if(audio&&network===net&&reply.voice&&!reply.error&&!reply.busy){
      try{audio.response(net,reply);}catch{}
    }
    return reply;
  }catch(err){
    if(audio&&network===net)audio.offline();
    throw err;
  }
}
async function sendRoomPacket(net,body,signal,retryable){
  // The backup worker exposes the same protocol via POST only.
  if(!net.ws&&!location.hostname?.endsWith('.chatgpt.site')&&typeof WebSocket!=='undefined'&&performance.now()>=(net.retryWS||0)){
    const endpoint=new URL('/room',location.href);
    endpoint.protocol=location.protocol==='https:'?'wss:':'ws:';
    try{
      const ws=new WebSocket(endpoint);
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(cancel,2600);
        function settle(ok){
          clearTimeout(timer);
          signal.removeEventListener('abort',cancel);
          ws.onclose=ws.onerror=ws.onopen=null;
          if(ok)resolve();else{ws.close();reject(Error('WebSocket unavailable'));}
        }
        function cancel(){settle(false);}
        signal.addEventListener('abort',cancel,{once:true});
        ws.onopen=()=>settle(true);
        ws.onclose=ws.onerror=cancel;
      });
      if(signal.aborted||network!==net){ws.close();throw Error('Cancelled');}
      net.ws=ws;
      ws.addEventListener('close',()=>{if(net.ws===ws)net.ws=null;});
    }catch{net.retryWS=performance.now()+30000;}
  }
  if(signal.aborted||network!==net)throw Error('Cancelled');
  const ws=net.ws;
  if(ws?.readyState===1){
    const packet=new Promise((resolve,reject)=>{
      const timer=retryable?setTimeout(failed,1150):null;
      function finish(){
        clearTimeout(timer);
        signal.removeEventListener('abort',failed);
        ws.onmessage=ws.onclose=ws.onerror=null;
      }
      function failed(){
        finish();ws.close();
        if(net.ws===ws)net.ws=null;
        net.retryWS=performance.now()+15000;
        reject(Error('Lost connection'));
      }
      signal.addEventListener('abort',failed,{once:true});
      ws.onclose=ws.onerror=failed;
      ws.onmessage=e=>{
        try{const response=JSON.parse(e.data);finish();resolve(response);}
        catch{failed();}
      };
      try{ws.send(body);}catch{failed();}
    });
    try{return await packet;}
    catch(err){
      // Only authenticated syncs are retried. The same input IDs make
      // this safe even if just the answer was lost. Never retry a join.
      if(!retryable||signal.aborted||network!==net)throw err;
    }
  }
  const reply=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body,signal});
  if(!reply.ok)throw Error('HTTP '+reply.status);
  return reply.json();
}
