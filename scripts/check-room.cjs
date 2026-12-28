const assert=require('node:assert/strict');
const endpoint=process.argv[2]+'/room';
let code,players=[];
async function send(i,kind,values={}){
  const body=JSON.stringify({name:'QA'+(i+1),color:i%5,kind,secret:players[i]?.secret,code,...values});
  for(let n=0;n<3;n++){
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(12000)});
    if(!response.ok||!response.headers.get('content-type')?.includes('application/json')){
      console.log(response.status,response.headers.get('content-type'),(await response.text()).slice(0,120));
      throw Error('room response error');
    }
    const result=await response.json();
    if(result.busy)continue;
    return result;
  }
  throw Error('busy');
}
async function test(){
 players[0]=await send(0,'create');code=players[0].code;
 assert(code);
 console.log('created room');
 for(let i=1;i<5;i++){
   players[i]=await send(i,'join');
   assert.equal(players[i].members.length,i+1);
 }
 assert((await send(5,'join')).error);
 assert.equal((await send(0,'start')).game,null);
 const ready=await Promise.all(players.slice(1).map((_,i)=>send(i+1,'ready',{ready:true})));
 assert(ready.every(v=>v.members));
 const start=await send(0,'start');
 assert.equal(start.game.players.length,5);
 console.log('5 players ready and started');
 const packets=await Promise.all(players.map((_,i)=>send(i,'sync',{round:1,inputs:[[1,.14,1,0,0,0,0,0],[2,'throw']]})));
 assert(packets.every(x=>x.game));
 const view=await send(0,'sync',{round:1,inputs:[[2,'throw']]});
 assert(view.game.players.every(p=>p.bait===2 && p.z<15));
 assert(packets.every(x=>JSON.stringify(x.game.items)===JSON.stringify(view.game.items)));
 await send(0,'leave');
 const rem=await send(1,'sync');
 assert.equal(rem.game.players.length,4);assert.equal(rem.members[0].id,players[1].id);
 console.log('shared items, movement, command deduplication and leadership ok');
 for(let i=1;i<5;i++)await send(i,'leave');
}
test().catch(error=>{console.error(error.message);process.exitCode=1;})
