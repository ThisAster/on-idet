'use strict';
const { createRoom, roomRequest } = require('./src/rooms.cjs');
// One instance per deployment. Room state is intentionally ephemeral.
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const {createHash}=require('node:crypto');
const {WebSocketServer}=require('ws');
const page=fs.readFileSync(path.join(__dirname,'docs','index.html'));
const build=page.toString('utf8',0,65536).match(/id="buildId">Сборка ([a-f0-9]{8})</)?.[1];
const htmlSha256=createHash('sha256').update(page).digest('hex');
const gzip=zlib.gzipSync(page);
const rooms=new Map();
const maxBytes=24000;
const actions=new Set(['create','join','sync','ready','start','lobby','leave']);
const invalid={error:'Некорректное сообщение.'};
const missing={error:'Комната не найдена. Проверь код.'};
function expire(){
  const cutoff=Date.now()-40000;
  for(const [code,room] of rooms){
    if(!room.members.some(m=>m.ping>cutoff))rooms.delete(code);
  }
}
setInterval(expire,15000).unref();
function processMessage(data){
  let msg;
  try{msg=JSON.parse(data);}catch{return invalid;}
  if(!msg||!actions.has(msg.kind))return invalid;
  const now=Date.now();
  let room;
  if(msg.kind==='create'){
    expire();
    if(rooms.size>=256)return {error:'Сервер заполнен. Попробуй позже.'};
    do{room=createRoom();}while(rooms.has(room.code));
    rooms.set(room.code,room);
  }else{
    room=rooms.get(msg.code);
    if(!room||!room.members.some(m=>now-m.ping<40000)){
      rooms.delete(msg.code);return missing;
    }
  }
  const reply=roomRequest(room,msg,now);
  if(!room.members.length)rooms.delete(room.code);
  return reply;
}
function replyJSON(res,data,status=200){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
// Stream the submitted song only at the end of a round. Chromium also
// seeks using byte ranges. Avoid caching a second copy in the Node heap.
const soundtrack=path.join(__dirname,'docs','credits.mp3');
function serveSong(req,res){
  const size=fs.statSync(soundtrack).size;
  const range=req.headers.range;
  const match=range&&/^bytes=(\d*)-(\d*)$/.exec(range);
  const start=match?(match[1]?Number(match[1]):Math.max(0,size-Number(match[2]))):0;
  const end=match?.[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
  if(range&&(!match||start>end||start>=size)){
    res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end();
  }
  if(match)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
  res.writeHead(match?206:200,{'Content-Type':'audio/mpeg','Content-Length':end-start+1,
    'Accept-Ranges':'bytes','Cache-Control':'no-cache'});
  if(req.method==='HEAD')return res.end();
  const stream=fs.createReadStream(soundtrack,{start,end});
  res.on('close',()=>stream.destroy());
  stream.on('error',()=>res.destroy()).pipe(res);
}
const server=http.createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
  try{
    const route=req.url.split('?')[0];
    res.setHeader('X-Content-Type-Options','nosniff');
    if(req.method==='GET'||req.method==='HEAD'){
      if(route==='/credits.mp3')return serveSong(req,res);
      if(route==='/health')return replyJSON(res,{ok:true,build,htmlSha256});
      if(route==='/'||route==='/index.html'){
        const compressed=/\bgzip\b/i.test(req.headers['accept-encoding']||'');
        const body=compressed?gzip:page;
        if(compressed)res.setHeader('Content-Encoding','gzip');
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':body.length,
          'Vary':'Accept-Encoding','Cache-Control':'no-cache','Referrer-Policy':'no-referrer'});
        return res.end(req.method==='HEAD'?undefined:body);
      }
    }
    if(route!=='/room')return replyJSON(res,{},404);
    if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')){
      return replyJSON(res,invalid,405);
    }
    if(Number(req.headers['content-length'])>maxBytes)return replyJSON(res,invalid,413);
    const chunks=[];
    let size=0;
    for await(const part of req){
      size+=part.length;
      if(size>maxBytes)return replyJSON(res,invalid,413);
      chunks.push(part);
    }
    replyJSON(res,processMessage(Buffer.concat(chunks).toString('utf8')));
  }catch{
    if(!res.headersSent)replyJSON(res,invalid,400);
    else res.end();
  }
});
const sockets=new WebSocketServer({server,path:'/room',maxPayload:maxBytes,perMessageDeflate:false});
sockets.on('connection',(socket,req)=>{
  if(req.headers.origin){
    try{
      if(new URL(req.headers.origin).host!==req.headers.host){socket.close(1008);return;}
    }catch{socket.close(1008);return;}
  }
  socket.alive=true;
  socket.on('error',()=>socket.terminate());
  socket.on('pong',()=>{socket.alive=true;});
  socket.on('message',(data,binary)=>{
    if(binary||socket.bufferedAmount>131072)return socket.close(1008);
    try{socket.send(JSON.stringify(processMessage(data.toString('utf8'))));}
    catch{socket.close(1011);}
  });
});
setInterval(()=>{
  for(const s of sockets.clients){
    if(!s.alive){s.terminate();continue;}
    s.alive=false;s.ping();
  }
},22000).unref();
server.listen(Number(process.env.PORT ?? 8080),process.env.HOST||'0.0.0.0',()=>{
  console.log('Build '+build+' HTML SHA256 '+htmlSha256+' | School game ready on port '+server.address().port);
});
