function disconnect(){
  voice.close();
  const net=network;network=null;
  clearTimeout(packetTimer);
  activeController?.abort();
  if(net?.secret){
    const body=JSON.stringify({kind:'leave',code:net.code,secret:net.secret});
    if(net.ws?.readyState===1)net.ws.send(body);
    else fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{});
  }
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
function command(key){
  if(!playing())return;
  if(network)queue.push([++inputNumber,key]);
  else core.act(gameState,myself(),key);
  if(key==='flash'&&myself().hidden<0)effect(950,140,.074,.25,null,0,'noise');
}
function predict(g,p,input,dt){
  core.walk(g,p,input,dt);
  if(!network)return;
  const previous=queue.at(-1);
  if(previous&&previous[0]>network.sent&&typeof previous[1]==='number'&&previous[1]+dt<.13&&
    input.every((x,i)=>previous[i+2]===x)){
    previous[1]+=dt;return;
  }
  queue.push([++inputNumber,dt,...input]);
  if(queue.length>180)queue.shift();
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
  Object.assign(net,{last:performance.now(),members:response.members,code:response.code,secret:response.secret,round:response.round});
  myId=response.id;
  net.version=response.version||0;
  net.settings=response.settings||{d:1};
  if(!response.game){
    gameState=null;net.sent=0;lobby();return;
  }
  if(!gameState||roundChanged){
    enter(response.game);
    return;
  }
  gameState=response.game;
  const p=myself();
  queue=queue.filter(q=>q[0]>p.ack);
  if(queue.length)for(const [,dt,...input] of queue)if(typeof dt==='number')core.walk(gameState,p,input,dt);
  if(gameState.end&&screenName==='result'&&net.host!==net.members[0]?.id)finishScreen();
  net.host=net.members[0]?.id;
}
async function poll(net){
  if(network!==net)return;
  const kind=net.control||'sync';
  net.control='';
  const msg={kind,secret:net.secret,code:net.code,round:net.round,inputs:queue.slice(0,96)};
  msg.version=net.version;
  const settings=net.pendingSettings;
  if(settings){msg.settings=settings;net.pendingSettings=null;}
  if(kind==='ready')msg.ready=!net.members.find(m=>m.id===myId).ready;
  if(!net.secret)Object.assign(msg,{name:options.name,color:options.color});
  net.sent=inputNumber;
  const controller=activeController=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),6500);
  try{
    const response=await roomExchange(net,msg,controller.signal);
    if(response.busy&&settings&&!net.pendingSettings)net.pendingSettings=settings;
    if(response.busy&&!net.control)net.control=kind;
    applyReply(net,response);
  }catch{
    if(network!==net)return;
    if(!net.secret||performance.now()-net.last>16500){
      disconnect();gameState=null;online();status('Нет связи с игровым сервером. Открой сайт и проверь соединение.');return;
    }
    if(settings&&!net.pendingSettings)net.pendingSettings=settings;
    if(!net.control&&kind!=='ready')net.control=kind;
    if(gameState)showNotice('Восстанавливаем связь с комнатой…',2);
  }finally{clearTimeout(timeout);}
  if(network===net){
    const active=gameState&&!gameState.end;
    packetTimer=setTimeout(()=>poll(net),net.control?5:active?(net.ws?.readyState===1?64+Math.random()*31:390):520);
  }
}
window.addEventListener('pagehide',disconnect);
