'use strict';
const {createHmac,randomUUID}=require('node:crypto');

// SDP only. ICE candidates are bundled into each description at the sender.
// One pending description per ordered pair of players, kept until the next ACK.
const descriptionLimit=8192;
const urls=(value,pattern)=>value.split(',').map(s=>s.trim()).filter(s=>pattern.test(s)).slice(0,4);
function iceServers(now,env=process.env){
  const stun=urls(env.STUN_URL??'stun:stun.l.google.com:19302',/^stuns?:[^\s]+$/);
  const turn=urls(env.TURN_URL||'',/^turns?:[^\s]+$/);
  const ice=stun.length?[{urls:stun}]:[];
  if(turn.length){
    if(env.TURN_SECRET){
      // coturn REST credentials, random identifier, 2 h lifetime. The shared secret stays here.
      const username=Math.floor(now/1000+7200)+':'+randomUUID();
      const credential=createHmac('sha1',env.TURN_SECRET).update(username).digest('base64');
      ice.push({urls:turn,username,credential});
    }else if(env.TURN_USERNAME&&env.TURN_PASSWORD){
      ice.push({urls:turn,username:env.TURN_USERNAME,credential:env.TURN_PASSWORD});
    }
  }
  return ice;
}

function observers(game,id){
  const player=game?.players.find(p=>p.id===id);
  // Death keeps existing team connections. Only escape moves a player
  // outside until the round is over.
  return !!game&&!game.end&&(!player||player.hp==='out');
}
function acceptSignal(s,from,to){
  if(!s||s.to!==to.id||!Number.isSafeInteger(s.session)||s.session<=0)return false;
  if(from.id>to.id&&s.type==='retry')return !s.sdp;
  if(s.type!==(from.id<to.id?'offer':'answer')||typeof s.sdp!=='string')return false;
  if(s.sdp.length>descriptionLimit||Buffer.byteLength(s.sdp)>descriptionLimit)return false;
  return s.sdp.startsWith('v=0')&&/^m=audio /m.test(s.sdp)&&!/^m=(?!audio )/m.test(s.sdp);
}
function syncVoice(room,member,request,now){
  if(!request||typeof request!=='object')return;
  const local=member.voice??={messages:[],sequence:0,sent:0,lastIce:-Infinity};
  local.mic=request.mic===true;
  local.level=local.mic&&[1,2,3].includes(request.level)?request.level:0;
  const peers=room.members.filter(remote=>
    remote!==member&&remote.voice&&now-remote.ping<5000&&
    (local.mic||remote.voice.mic)&&observers(room.game,member.id)===observers(room.game,remote.id)
  );
  const reply={peers:peers.map(p=>[p.id,p.voice.mic,now-p.ping<1800?p.voice.level:0])};
  if(peers.length&&request.ice===true&&now-local.lastIce>=5000){
    reply.ice=iceServers(now);local.lastIce=now;
  }
  const signal=request.signal;
  if(signal&&Number.isSafeInteger(signal.serial)&&signal.serial>local.sent){
    local.sent=signal.serial;
    const to=peers.find(p=>p.id===signal.to);
    if(to&&acceptSignal(signal,member,to)){
      const target=to.voice;
      target.messages=target.messages.filter(m=>m.from!==member.id&&now-m.at<15000&&
        room.members.some(p=>p.id===m.from));
      target.messages.push({seq:++target.sequence,from:member.id,session:signal.session,
        type:signal.type,sdp:signal.type==='retry'?undefined:signal.sdp,at:now});
    }
  }
  if(signal)reply.sent=local.sent;
  const ack=Number.isSafeInteger(request.ack)?request.ack:0;
  local.messages=local.messages.filter(m=>now-m.at<15000&&m.seq>ack&&peers.some(p=>p.id===m.from));
  if(local.messages.length){
    const {at,...next}=local.messages[0];
    reply.signal=next;
  }
  return reply;
}
module.exports={syncVoice,iceServers};
