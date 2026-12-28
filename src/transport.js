// One flight at a time, retaining the game's existing input acknowledgements.
async function roomExchange(net,msg,signal){
  const body=JSON.stringify(msg);
  if(!net.ws&&typeof WebSocket!=='undefined'&&performance.now()>=(net.retryWS||0)){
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
    return new Promise((resolve,reject)=>{
      function finish(){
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
  }
  const reply=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body,signal});
  if(!reply.ok)throw Error('HTTP '+reply.status);
  return reply.json();
}
