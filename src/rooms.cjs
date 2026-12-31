'use strict';
const schoolCore = require('./core.js');
const rules=schoolCore();
const {syncVoice}=require('./voice-server.cjs');
const codeLetters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function token(n){
  return Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>codeLetters[x%32]).join('');
}
function createRoom(){
  return {code:token(6),settings:{d:1},version:0,members:[],serial:0,round:0,game:null,tick:Date.now()};
}
// Cache only the last *filtered* view sent to a member. The member's
// current frame ID survives a worker restart, the optional cache need not.
// Neither a client-supplied ID nor a room code can select another view.
const frames=new Map();
function changed(row,prior,next){
  const fields={};
  for(const key of Object.keys(row)){
    const v=row[key];
    if(v===undefined)continue;
    // Inventories, doors, etc. mutate in place between requests.
    const value=typeof v==='object'||typeof v==='string'?JSON.stringify(v):v;
    next[key]=value;
    if(prior&&prior[key]!==value)fields[key]=v;
  }
  if(prior)for(const key of Object.keys(prior)){
    if(!Object.hasOwn(next,key))(fields._remove??=[]).push(key);
  }
  return fields;
}
function encodeFrame(member,base,reply){
  const cached=frames.get(member.frame);
  frames.delete(member.frame);
  const game=reply.game;
  if(!game){delete member.frame;return;}
  const {players,enemies,events,...world}=game;
  // The result screen retains the final players even if the host leaves.
  // A membership change must refresh the visible roster and leadership.
  const roster=players.map(p=>p.id).join(',')+'/'+reply.members.map(p=>p.id).join(',')+'/'+enemies.length;
  const last=cached&&member.frame===base&&cached.round===reply.round&&cached.roster===roster?cached:null;
  const next={round:reply.round,roster,world:{},players:[],enemies:[],seq:game.seq};
  const fields=changed(world,last?.world,next.world);
  const rows=(key,actors)=>actors.map((actor,i)=>changed(actor,last?.[key][i],next[key][i]={}));
  const people=rows('players',players),hunters=rows('enemies',enemies);
  if(last){
    delete reply.game;
    reply.changes={base,fields,players:people,enemies:hunters,events:events.filter(e=>e.s>last.seq)};
  }
  reply.frame=member.frame=token(16);
  if(frames.size>=128)frames.delete(frames.keys().next().value);
  frames.set(member.frame,next);
}
function cleanRoom(room,now){
  room.members=room.members.filter(m=>now-m.ping<40000);
  const game=room.game;
  if(room.settings.mayhem&&!rules.holiday(now)){
    delete room.settings.mayhem;
    room.version++;
    for(const m of room.members)m.ready=false;
    rules.combat.end(game);
  }
  if(!game)return;
  if(!game.end)game.players=game.players.filter(p=>{
    if(room.members.some(m=>m.id===p.id))return true;
    if(!game.intro)rules.spill(game,p);
    return false;
  });
  if(game.intro&&game.players.every(q=>q.skip))game.intro=0;
  rules.finish(game);
  let dt=Math.min(.65,Math.max(0,(now-room.tick)*.001));
  room.tick=Math.max(room.tick,now);
  while(dt>.00001&&!game.end){
    const t=Math.min(.055,dt);
    rules.step(game,t);
    dt-=t;
  }
}
function roomRequest(room,msg,now=Date.now()){
  cleanRoom(room,now);
  let member=room.members.find(m=>m.secret===msg.secret);
  if(!member){
    if(msg.kind!=='join'&&msg.kind!=='create')return {error:'Соединение с комнатой потеряно.'};
    if(room.members.length>=5)return {error:'В комнате уже пять игроков.'};
    if(room.game)return {error:'Идёт раунд. Дождись возвращения в лобби.'};
    const name=String(msg.name||'').trim().replace(/[\x00-\x1f<>]/g,'').slice(0,16)||'Игрок';
    const available=[0,1,2,3,4].filter(i=>!room.members.some(m=>m.color===i));
    const color=available.includes(msg.color)?msg.color:available[0];
    member={name,color,id:++room.serial,secret:token(28),ready:false,credit:0,ping:now};
    room.members.push(member);
  }
  // A slow exchange can carry a whole sprint through an open doorway.
  // The client cannot spend more time than has elapsed on the server.
  member.credit=Math.min(rules.movementWindow,member.credit+Math.max(0,now-member.ping)/1000);
  member.ping=now;
  const host=room.members[0]===member;
  if(msg.kind==='leave'){
    frames.delete(member.frame);
    room.members=room.members.filter(m=>m!==member);
    cleanRoom(room,now);
    return {left:true};
  }
  const selected=msg.settings;
  const mayhem=selected?.mayhem===true&&rules.holiday(now);
  if(!room.game&&host&&selected&&Number.isInteger(selected.d)&&rules.levels[selected.d]&&
    (selected.locks===undefined||typeof selected.locks==='boolean')&&
    (selected.mayhem===undefined||typeof selected.mayhem==='boolean')&&
    (selected.d!==room.settings.d||!!selected.locks!==!!room.settings.locks||mayhem!==!!room.settings.mayhem)){
    room.settings={d:selected.d,...(selected.locks?{locks:true}:{}),...(mayhem?{mayhem:true}:{})};room.version++;
    for(const m of room.members)m.ready=false;
  }
  if(msg.kind==='ready'&&!room.game&&(msg.version??0)===room.version)member.ready=!!msg.ready;
  if(msg.kind==='lobby'&&host&&room.game?.end){
    room.game=null;for(const m of room.members)m.ready=false;
  }
  if(msg.kind==='start'&&host&&!room.game&&room.members.slice(1).every(m=>m.ready)){
    room.round++;room.game=rules.start(room.members,Math.random,{...room.settings,intro:true},now);room.tick=now;
    for(const m of room.members)m.credit=.16;
  }
  if(room.game&&!room.game.end&&msg.round===room.round&&Array.isArray(msg.inputs)){
    const p=room.game.players.find(q=>q.id===member.id);
    rules.talk(room.game,p,msg.voice?.mic===true?msg.voice.level:0);
    for(const command of msg.inputs.slice(0,96)){
      if(!Array.isArray(command))continue;
      const [id,dt,...args]=command;
      if(!Number.isSafeInteger(id)||id<=p.ack)continue;
      if(typeof dt==='string')rules.act(room.game,p,dt,args);
      else if(Number.isFinite(dt)&&dt>0&&args.length>=6&&args.length<=8&&args.every(n=>Number.isFinite(n)&&Math.abs(n)<100000)){
        const seconds=Math.min(.22,dt);
        if(seconds>member.credit+1e-7){
          // A burst after jitter can arrive early. Keep this command and
          // its successors unacknowledged, in order, until credit catches up.
          rules.walk(room.game,p,args,0,true);
          break;
        }
        rules.walk(room.game,p,args,seconds,true);
        member.credit=Math.max(0,member.credit-seconds);
      }
      p.ack=id;
    }
    // Spare time smooths jitter, but idle clients cannot bank a long sprint.
    member.credit=Math.min(member.credit,.5);
  }
  const members=room.members.map(({id,name,color,ready})=>({id,name,color,ready}));
  let game=room.game;
  // Do not distribute puzzle solutions, personal journal digits or a teammate's panel input.
  if(game){
    const player=game.players.find(p=>p.id===member.id);
    const seen=game.d===0?game.found:player.known;
    game={...game,code:Array.from(game.code,(v,i)=>seen.includes(i)?v:'_').join(''),
      sequence:player.cam>=0||game.players.length===1&&player.readSequence?game.sequence:'',
      events:game.events.filter(e=>e.type!=='digit'||e.id===member.id)};
    // Keep decision state and other players' statistics out of full frames and deltas.
    delete game.hunt;
    if(game.results)game.results={[member.id]:game.results[member.id]};
    game.enemies=game.enemies.map(({x,z,mode,smile,warning,inspect,quiet,target,state,seen,health,respawnAt,rank,bonus,frozenUntil})=>
      ({x,z,mode,smile,warning,inspect,quiet,target,state,seen,health,respawnAt,rank,bonus,frozenUntil}));
    if(game.zasvet){
      const {x,z,yaw,phase,since,ceiling,target,hitDoor,hitAt,focus,landing,blindedAt,health,respawnAt,frozenUntil}=game.zasvet;
      game.zasvet={x,z,yaw,phase,since,ceiling,target,hitDoor,hitAt,focus,landing,blindedAt,health,respawnAt,frozenUntil};
    }
  }
  const reply={code:room.code,members,game,settings:room.settings,version:room.version,round:room.round,
    id:member.id,secret:member.secret,voice:syncVoice(room,member,msg.voice,now)};
  if(typeof msg.base==='string'){
    encodeFrame(member,msg.base,reply);
    // An acknowledged frame already includes names, settings and identity.
    // Voice signaling stays on every response, independent of game changes.
    if(reply.changes&&msg.compact===true){
      const {round,frame,changes,voice}=reply;
      return {round,frame,changes,voice};
    }
  }
  return reply;
}

module.exports = { createRoom, roomRequest };
