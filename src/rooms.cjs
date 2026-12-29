'use strict';
const schoolCore = require('./core.js');
const rules=schoolCore();
const {syncVoice}=require('./voice-server.cjs');
const codeLetters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function token(n){
  return Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>codeLetters[x%32]).join('');
}
function createRoom(){
  return {code:token(6),settings:{d:1,alt:false},version:0,members:[],serial:0,round:0,game:null,tick:Date.now()};
}
function cleanRoom(room,now){
  room.members=room.members.filter(m=>now-m.ping<40000);
  const game=room.game;
  if(!game)return;
  if(!game.end)game.players=game.players.filter(p=>room.members.some(m=>m.id===p.id));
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
  member.credit=Math.min(.7,member.credit+Math.max(0,now-member.ping)/1000);
  member.ping=now;
  const host=room.members[0]===member;
  if(msg.kind==='leave'){
    room.members=room.members.filter(m=>m!==member);
    cleanRoom(room,now);
    return {left:true};
  }
  const selected=msg.settings;
  if(!room.game&&host&&selected&&Number.isInteger(selected.d)&&rules.levels[selected.d]&&typeof selected.alt==='boolean'&&
    (selected.locks===undefined||typeof selected.locks==='boolean')&&
    (selected.d!==room.settings.d||selected.alt!==room.settings.alt||!!selected.locks!==!!room.settings.locks)){
    room.settings={d:selected.d,alt:selected.alt,...(selected.locks?{locks:true}:{})};room.version++;
    for(const m of room.members)m.ready=false;
  }
  if(msg.kind==='ready'&&!room.game&&(msg.version??0)===room.version)member.ready=!!msg.ready;
  if(msg.kind==='lobby'&&host&&room.game?.end){
    room.game=null;for(const m of room.members)m.ready=false;
  }
  if(msg.kind==='start'&&host&&!room.game&&room.members.slice(1).every(m=>m.ready)){
    room.round++;room.game=rules.start(room.members,Math.random,{...room.settings,intro:true});room.tick=now;
    for(const m of room.members)m.credit=.16;
  }
  if(room.game&&!room.game.end&&msg.round===room.round&&Array.isArray(msg.inputs)){
    const p=room.game.players.find(q=>q.id===member.id);
    rules.talk(room.game,p,msg.voice?.mic===true?msg.voice.level:0);
    for(const command of msg.inputs.slice(0,96)){
      if(!Array.isArray(command))continue;
      const [id,dt,...args]=command;
      if(!Number.isSafeInteger(id)||id<=p.ack)continue;
      p.ack=id;
      if(typeof dt==='string')rules.act(room.game,p,dt);
      else if(Number.isFinite(dt)&&dt>0&&(args.length===6||args.length===7)&&args.every(n=>Number.isFinite(n)&&Math.abs(n)<100000)){
        const seconds=Math.min(.22,dt,member.credit);
        rules.walk(room.game,p,args,seconds);
        member.credit-=seconds;
      }
    }
  }
  const members=room.members.map(({id,name,color,ready})=>({id,name,color,ready}));
  let game=room.game;
  // Do not distribute puzzle solutions, personal journal digits or a teammate's panel input.
  if(game?.alt){
    const player=game.players.find(p=>p.id===member.id);
    const seen=game.d===0?game.found:player.known;
    game={...game,code:Array.from(game.code,(v,i)=>seen.includes(i)?v:'_').join(''),
      sequence:player.cam>=0||game.players.length===1&&player.readSequence?game.sequence:'',
      events:game.events.filter(e=>e.type!=='digit'||e.id===member.id)};
  }
  return {code:room.code,members,game,settings:room.settings,version:room.version,round:room.round,
    id:member.id,secret:member.secret,voice:syncVoice(room,member,msg.voice,now)};
}

module.exports = { createRoom, roomRequest };
