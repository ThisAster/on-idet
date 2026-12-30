const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const folder=path.join(__dirname,'..');
const server=spawn(process.execPath,['--max-old-space-size=38','--max-semi-space-size=1','server.cjs'],{
  cwd:folder,env:{...process.env,PORT:'0',HOST:'127.0.0.1'},stdio:['ignore','pipe','inherit']
});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const maxTime=setTimeout(()=>{server.kill();process.exit(1);},38000);
async function check(){
  const [line]=await once(server.stdout,'data');
  const port=Number(String(line).trim().split(' ').at(-1));
  assert(port);const origin='http://127.0.0.1:'+port;
  const response=await fetch(origin+'/?invite=test');
  assert(response.ok);assert.equal(response.headers.get('content-encoding'),'gzip');
  assert.equal(await response.text(),fs.readFileSync(path.join(folder,'docs','index.html'),'utf8'));
  assert.equal((await fetch(origin+'/server.cjs')).status,404);
  const track=fs.readFileSync(path.join(folder,'docs','credits.mp3'));
  const info=await fetch(origin+'/credits.mp3',{method:'HEAD'});
  assert.equal(info.headers.get('content-type'),'audio/mpeg');
  assert.equal(+info.headers.get('content-length'),track.length);
  const seek=await fetch(origin+'/credits.mp3',{headers:{Range:'bytes=4300-4800'}});
  assert.equal(seek.status,206);assert.equal(seek.headers.get('content-range'),'bytes 4300-4800/'+track.length);
  assert.deepEqual(Buffer.from(await seek.arrayBuffer()),track.subarray(4300,4801));
  assert.equal((await fetch(origin+'/credits.mp3',{headers:{Range:'bytes=999999999-'}})).status,416);
  const health=await (await fetch(origin+'/health')).json();
  assert(health.ok);assert.match(health.build,/^[a-f0-9]{8}$/);
  const page=fs.readFileSync(path.join(folder,'docs','index.html'));
  assert(page.includes('Сборка '+health.build));
  assert.equal(health.htmlSha256,require('node:crypto').createHash('sha256').update(page).digest('hex'));
  assert(String(line).includes(health.htmlSha256));
  const other=spawn(process.execPath,[path.join(folder,'scripts','check-room.cjs'),origin],{stdio:'inherit'});
  const [status]=await once(other,'exit');assert.equal(status,0);
  const transport=fs.readFileSync(path.join(folder,'src','transport.js'),'utf8');
  function makeClient(useSocket){
    const net={};
    const send=Function('network','WebSocket','location','fetch',transport+';return roomExchange')(net,useSocket?WebSocket:undefined,{href:origin+'/'},(url,o)=>fetch(origin+url,o));
    const control=new AbortController();
    return {net,send:async(kind,options={})=>{
      const m={kind,code:net.code,secret:net.secret,...options};
      const result=await send(net,m,control.signal);
      if(useSocket)assert.equal(net.ws?.readyState,1);
      if(result.secret)Object.assign(net,{secret:result.secret,code:result.code});
      return result;
    }};
  }
  const list=Array.from({length:5},()=>makeClient(true));
  const {code}=await list[0].send('create',{name:'Игрок 1'});
  assert(code);
  for(let i=1;i<5;i++){
    const result=await list[i].send('join',{code,name:'Игрок '+(i+1)});
    assert.equal(result.members.length,i+1);
  }
  const fallback=makeClient(false);
  assert((await fallback.send('join',{code})).error);
  await Promise.all(list.slice(1).map(c=>c.send('ready',{ready:true})));
  const start=await list[0].send('start');assert.equal(start.game.players.length,5);
  assert.equal(start.game.enemies.length,3);
  assert.equal(start.game.intro,30);
  const votes=await Promise.all(list.map(c=>c.send('sync',{round:1,inputs:[[1,'skip']]})));
  assert.equal(votes.filter(v=>!v.game.intro).length,1);
  const jump={round:1,inputs:[[2,.02,0,0,.4,-.23,0,0],[3,'jump'],[4,'flash']]};
  await list[0].send('sync',jump);
  await list[0].send('sync',jump);
  const observed=(await list[1].send('sync')).game;
  assert.equal(observed.enemies.length,3);
  assert.equal(observed.players[0].jumpNo,1);
  assert.equal(observed.players[0].torch,false);
  assert.equal(observed.players[0].pitch,-.23);
  // Exchange a real object over the same connections as movement. A resend
  // cannot leave two ground meshes or duplicate the phone.
  const transfer=[[2,.02,0,0,0,-.8,0,0],[3,'use'],[4,'drop']];
  const sent=await list[2].send('sync',{round:1,inputs:transfer});
  assert.equal(sent.game.drops.length,1);
  const item=sent.game.drops[0],receiver=sent.game.players[3];
  assert.equal(item.item.kind,'prop');
  await list[2].send('sync',{round:1,inputs:transfer});
  await pause(560);
  const yaw=Math.atan2(receiver.x-item.x,receiver.z-item.z);
  const reply=await list[3].send('sync',{round:1,inputs:[[2,.03,0,0,yaw,-.9,0,0],[3,'use']]});
  assert.equal(reply.game.drops.length,0);
  const shared=(await list[4].send('sync')).game;
  assert.equal(shared.players[2].inventory.length,0);
  assert.equal(shared.players[3].inventory.length,1);
  assert.equal(shared.players[3].equipped,'prop');
  assert.equal(shared.events.filter(e=>e.type==='drop').length,1);
  // Walk the guest up to the left jamb in the lobby over the real socket.
  // The host should see the guest's head cross the edge while the feet stay put.
  let guest=shared.players[1],seq=4;
  for(let n=0;n<16;n++){
    const dx=guest.x+3.46,dz=guest.z-10.58,d=Math.hypot(dx,dz);
    if(d<.01)break;
    await pause(80);
    const move=[++seq,Math.min(.10,d/5.65),1,0,Math.atan2(dx,dz),0,1,0,0,0];
    guest=(await list[1].send('sync',{round:1,inputs:[move]})).game.players[1];
  }
  assert(Math.hypot(guest.x+3.46,guest.z-10.58)<.01);
  const lean=[++seq,.05,1,1,0,0,0,0,0,1];
  await list[1].send('sync',{round:1,inputs:[lean]});
  const peek=(await list[0].send('sync')).game.players[1];
  assert.equal(peek.x,guest.x);assert.equal(peek.z,guest.z);assert(peek.x+peek.lean>-3);
  await list[1].send('sync',{round:1,inputs:[[++seq,.05,0,0,0,0,0,0,0,0]]});
  assert.equal((await list[0].send('sync')).game.players[1].lean,0);
  console.log('Guest lean, stationary feet, host observation and release OK');
  let packets=0,peak=0;const startMs=performance.now();
  for(let i=seq+1;i<=seq+115;i++){
    const packetsAt=performance.now();
    const data=await Promise.all(list.map((c,id)=>c.send('sync',{round:1,inputs:[[i,.073,1,0,id*1.25,0,1,0]]})));
    assert(data.every(q=>q.game.players.length===5&&q.game.players.find(p=>p.id===q.id).ack===i));
    packets+=data.length;
    const stat=fs.existsSync('/proc/'+server.pid+'/status')?fs.readFileSync('/proc/'+server.pid+'/status','utf8'):'';
    if(stat)peak=Math.max(peak,+stat.match(/VmHWM:\s+(\d+)/)[1]);
    await pause(Math.max(0,79-performance.now()+packetsAt));
  }
  console.log('5-player WebSocket test:',packets,'acknowledged packets,',Math.round(performance.now()-startMs),'ms, high-water RSS',Math.ceil(peak/1024),'MiB');
  await list[0].send('leave');
  assert.equal((await list[1].send('sync')).members.length,4);
  for(const client of list.slice(1))await client.send('leave');
  for(const c of list)c.net.ws.close();
  assert((await fallback.send('join',{code})).error);
  console.log('OK: HTTP fallback, 5 players, invitations, room removal');
  const nightmare=Array.from({length:5},()=>makeClient(true));
  const owner=nightmare[0],room=await owner.send('create');
  for(const other of nightmare.slice(1))await other.send('join',{code:room.code});
  const config=await owner.send('sync',{settings:{d:3,locks:true}});
  for(const guest of nightmare.slice(1))await guest.send('ready',{ready:true,version:config.version});
  const round=await owner.send('start');
  for(const c of nightmare){
    const {game}=await c.send('sync',{round:1,inputs:[[1,'skip']]});
    assert.equal(game.enemies.length,3);assert.deepEqual(game.zasvet,round.game.zasvet);
    assert(!game.hunt&&!game.results&&!game.zasvet.route);
  }
  await pause(240);
  const loaded=await Promise.all(nightmare.map(c=>c.send('sync',{round:1,inputs:[[2,.03,1,0,0,0,0,0]]})));
  for(const {game,id} of loaded){
    assert.equal(game.d,3);assert(game.zasvet&&game.elapsed>0);
    assert.equal(game.players.find(p=>p.id===id).ack,2);
  }
  for(const c of nightmare){await c.send('leave');c.net.ws.close();}
  console.log('Nightmare roster, doors and player sync on five sockets OK');
}
check().catch(err=>{process.exitCode=1;console.error(err);}).finally(()=>{clearTimeout(maxTime);server.kill();});
