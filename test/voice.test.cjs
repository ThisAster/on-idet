'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {syncVoice,iceServers}=require('../src/voice-server.cjs');

const sdp='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=sendrecv\r\n';
const offer={type:'offer',to:2,serial:1,session:11,sdp};
const epoch=5_000_000;
function setup(n=5){
  const members=Array.from({length:n},(_,i)=>({id:i+1,ping:epoch}));
  const room={members};
  function send(id,payload={},t=epoch){
    const member=members[id-1];
    member.ping=t;
    return syncVoice(room,member,{mic:false,...payload},t);
  }
  for(const entry of members)send(entry.id);
  return {send,room};
}

test('voice requests are optional and no peer descriptions are sent until someone opts in',()=>{
  const {room,send}=setup();
  assert.equal(syncVoice(room,room.members[0],undefined,epoch),undefined);
  assert.deepEqual(send(1,{ice:true,signal:offer}).peers,[]);
  assert.equal(send(2).signal,undefined);
  assert.deepEqual(send(2,{mic:true,level:2}).peers.map(p=>p[0]),[1,3,4,5]);
  assert.deepEqual(send(1).peers,[[2,true,2]]);
  assert.deepEqual(send(1,{},epoch+1900).peers,[[2,true,0]]);
  assert.deepEqual(send(1,{},epoch+5500).peers,[]);
});
test('offer and answer are addressed, retriable and acknowledged across the existing transport',()=>{
  const a=setup(),b=setup();
  const sent=a.send(1,{mic:true,level:99,signal:{...offer,from:3}});
  assert.equal(sent.sent,1);
  assert.equal(a.send(3).signal,undefined);
  assert.equal(b.send(2,{mic:true}).signal,undefined);
  const first=a.send(2);assert.equal(first.signal.from,1);
  assert.equal(first.signal.sdp,sdp);assert.equal(first.peers[0][2],0);
  a.send(1,{mic:true,signal:offer});
  assert.deepEqual(a.send(2).signal,first.signal);
  const answer={...offer,type:'answer',to:1};
  assert.equal(a.send(2,{signal:answer,ack:first.signal.seq}).signal,undefined);
  const reply=a.send(1,{mic:true});
  assert.equal(reply.signal.from,2);assert.equal(reply.signal.session,11);
  assert.equal(reply.signal.type,'answer');
  assert.equal(a.send(1,{mic:true,ack:reply.signal.seq}).signal,undefined);
});
test('rejects invalid messages and keeps just the latest SDP per pair',()=>{
  const {room,send}=setup();
  const attempts=[{...offer,sdp:'v=0\r\nm=application 9 SCTP'},{...offer,sdp:sdp+'x'.repeat(8200)},
    {...offer,type:'answer'},{...offer,sdp:sdp+'m=video 9 video\r\n'},{...offer,session:0},{...offer,to:6}];
  for(const [index,bad] of attempts.entries()){
    send(1,{mic:true,signal:{...bad,serial:index+1}});
    assert.equal(send(2).signal,undefined);
  }
  for(let serial=10;serial<100;serial++)send(1,{mic:true,signal:{...offer,session:serial,serial}});
  assert.equal(room.members[1].voice.messages.length,1);
  assert.equal(send(2).signal.session,99);
  assert.equal(send(2,{},epoch+16000).signal,undefined);
});
test('death keeps voice connected to the school, escape stays separate until the ending',()=>{
  const {send,room}=setup();
  send(1,{mic:true,level:3,signal:offer});
  room.game={players:['out','up','dead','down','up'].map((hp,i)=>({hp,id:i+1}))};
  assert.equal(send(2,{mic:true}).signal,undefined);
  assert.deepEqual(send(1,{mic:true}).peers,[]);
  assert.deepEqual(send(2,{mic:true}).peers.map(p=>p[0]),[3,4,5]);
  assert.deepEqual(send(4).peers.map(p=>p[0]),[2]);
  assert.deepEqual(send(3).peers.map(p=>p[0]),[2]);
  send(3,{mic:true,level:3,signal:{...offer,to:4}});
  const live=send(4);
  assert.equal(live.signal.from,3);
  assert.deepEqual(live.peers.find(p=>p[0]===3),[3,true,3]);
  assert.equal(send(5).signal,undefined);
  room.game.end='won';
  assert.deepEqual(send(1,{mic:true}).peers.map(p=>p[0]),[2,3,4,5]);
});
test('TURN is optional and ephemeral credentials never contain the shared secret',()=>{
  assert.deepEqual(iceServers(epoch,{STUN_URL:''}),[]);
  const values=iceServers(epoch,{STUN_URL:'stun:example.invalid',TURN_URL:'turn:relay.invalid,turns:relay.invalid:443?transport=tcp',TURN_SECRET:'not-a-real-credential'});
  assert.equal(values[1].urls.length,2);
  assert.ok(values[1].username.startsWith('12200:'));
  assert.ok(values[1].credential);
  assert.equal(JSON.stringify(values).includes('not-a-real-credential'),false);
  assert.equal(iceServers(epoch,{TURN_URL:'turn:relay.invalid',TURN_USERNAME:'guest',TURN_PASSWORD:'guest'})[1].username,'guest');
});
test('authenticated room sync only sends the game a level during play and drops it on release',()=>{
  const {createRoom,roomRequest}=require('../src/rooms.cjs');
  const room=createRoom();
  const start=Date.now();
  const say={mic:true,level:2};
  const host=roomRequest(room,{kind:'create',voice:say},start);
  const guest=roomRequest(room,{kind:'join',voice:{mic:false}},start);
  const send=(who,changes={},ms=1)=>roomRequest(room,{kind:'sync',inputs:[],round:1,
    secret:who.secret,voice:say,...changes},start+ms);
  assert.ok(send({secret:'bad'},{voice:{...say,signal:offer}}).error);
  assert.equal(send(guest,{kind:'ready',ready:true}).voice.signal,undefined);
  assert.ok(send(host,{kind:'start'}).game.intro);
  assert.equal(send(host,{inputs:[[1,'skip']]}).game.players[0].voice,0);
  assert.equal(send(guest,{inputs:[[1,'skip']]}).game.intro,0);
  const response=send(host,{voice:{...say,signal:offer}});
  assert.equal(response.game.players[0].voice,2);
  assert.equal(JSON.stringify(response.game).includes('UDP/TLS/RTP'),false);
  assert.equal(JSON.stringify(response.members).includes('secret'),false);
  assert.equal(send(guest).voice.signal.sdp,sdp);
  assert.equal(send(host,{voice:{mic:false,level:3}}).game.players[0].voice,0);
  room.game.players[0].hp='dead';
  const afterDeath=send(host,{voice:{mic:true,level:3}},20);
  assert.equal(afterDeath.game.players[0].voice,0);
  assert.deepEqual(send(guest,{},22).voice.peers,[[host.id,true,3]]);
});
