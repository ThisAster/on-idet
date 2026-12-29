const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8');
const main=read('main');
const input=main.slice(main.indexOf('function lookBy('),main.indexOf('function renderRound('))+
  main.slice(main.indexOf("window.addEventListener('keydown'"),main.indexOf("window.addEventListener('resize'"));
class Surface {
  constructor(){this.listeners={};this.hidden=false;this.dataset={};}
  addEventListener(type,fn){this.listeners[type]=fn;}
  emit(type,ev={}){this.listeners[type]?.(ev);}
}
const window=new Surface(),document=new Surface(),elements=new Map(),canvas=new Surface(),mapCanvas=new Surface();
document.getElementById=id=>{if(!elements.has(id))elements.set(id,new Surface());return elements.get(id);};
document.hasFocus=()=>true;
const release=()=>{document.pointerLockElement=null;document.emit('pointerlockchange');};
const lock=()=>{document.pointerLockElement=canvas;document.emit('pointerlockchange');};
document.exitPointerLock=release;
let requested=0;const deferred=()=>{requested++;};
canvas.requestPointerLock=deferred;
const ctx=vm.createContext({document,window,canvas,mapCanvas,console,setTimeout,clearTimeout,performance,
  navigator:{userActivation:{isActive:false}},unlockAudio(){},resetMix(){}});
const run=code=>vm.runInContext(code,ctx);
run(read('core')+'\nconst core=schoolCore(),clamp=core.clamp;\n'+read('ui')+'\n'+read('net')+'\n'+input);
const key=code=>window.emit('keydown',{code,target:{tagName:'BODY'},preventDefault(){}});
const up=code=>window.emit('keyup',{code});
const click=action=>elements.get('screen').onclick({target:{dataset:{do:action}}});
const motion=(movementX,movementY=0)=>canvas.emit('mousemove',{movementX,movementY,clientX:0,clientY:120});
const mode=name=>assert.equal(run('screenName'),name);
const angles=()=>JSON.stringify(run('[yaw,pitch]'));
(async()=>{
  await click('begin');mode('intro');key('Space');assert.ok(run("keys.has('Space')"));
  run("core.act(gameState,myself(),'skip');resume()");window.emit('keyup',{code:'Space'});assert.equal(requested,1);mode('capture');
  const start=angles();motion(-999,70);assert.equal(angles(),start);
  lock();mode('play');assert.equal(elements.get('screen').hidden,true);
  for(let i=0;i<800;i++)motion(-11);
  const a=run('yaw');assert.ok(a>6*Math.PI);assert.ok(Math.abs(a-8800*.00267)<1e-8);
  console.log('Continuous left movement at fixed screen X:',(a/Math.PI/2).toFixed(2),'turns');
  key('Tab');motion(205,55);assert.notEqual(run('yaw'),a);window.emit('keyup',{code:'Tab'});
  run("myself().pitch=-.78;core.act(gameState,myself(),'use')");
  assert.equal(run('myself().equipped'),'prop');
  key('Digit0');key('Digit8');up('Digit8');assert.equal(run('myself().equipped'),'prop');
  key('Numpad0');assert.equal(run('myself().equipped'),null);
  run("pin='';");key('Digit8');key('KeyX');assert.equal(run('myself().equipped'),null);
  run('pin=null;myself().cam=0');key('Digit8');key('Digit1');
  assert.equal(run('myself().equipped'),null);assert.equal(run("gameState.events.some(e=>e.type==='broadcast')"),true);
  run('myself().cam=-1');key('Numpad8');up('Numpad8');key('KeyX');assert.equal(run('gameState.drops.length'),1);
  run("myself().inventory.push(...[2,3,7].map(id=>({kind:'prop',id})))");
  key('Digit8');await new Promise(r=>setTimeout(r,220));
  const old=angles();motion(60,40);assert.equal(run('findWheel.active().id'),3);
  window.emit('wheel',{deltaY:-90});assert.equal(run('findWheel.active().id'),2);
  key('KeyQ');canvas.emit('mousedown',{button:0,preventDefault(){}});
  assert.equal(angles(),old);assert.equal(run('gameState.drops.length'),1);
  up('Digit8');assert.equal(run('myself().inventory.at(-1).id'),2);
  window.emit('wheel',{deltaY:-90});assert.equal(run('myself().inventory.at(-1).id'),7);
  key('Numpad8');window.emit('wheel',{deltaY:90});key('KeyJ');up('Numpad8');
  assert.equal(run('myself().inventory.at(-1).id'),7);up('KeyJ');
  key('Digit8');window.emit('wheel',{deltaY:90});
  motion(25,-10);assert.ok(run('yaw')<a);
  const before=angles();key('KeyW');release();key('Escape');mode('pause');assert.equal(run('keys.size'),0);
  up('Digit8');assert.equal(run('myself().inventory.at(-1).id'),7);
  motion(767,122);assert.equal(angles(),before);
  await click('resume');lock();mode('play');assert.equal(angles(),before);
  run('myself().hidden=2');motion(9000,-3500);assert.equal(angles(),before);
  assert.equal(run('peekYaw'),-.19);assert.equal(run('peekPitch'),.057);
  run('myself().hidden=-1');
  key('Escape');mode('pause');assert.equal(document.pointerLockElement,null);
  await click('resume');window.emit('blur');lock();assert.equal(document.pointerLockElement,null);mode('pause');
  await click('resume');lock();document.hidden=true;document.emit('visibilitychange');mode('pause');document.hidden=false;
  canvas.requestPointerLock=()=>Promise.reject(Error('denied'));
  await click('resume');await Promise.resolve();mode('capture');assert.match(elements.get('panel').innerHTML,/Браузер/);
  canvas.requestPointerLock=deferred;await click();lock();mode('play');assert.equal(angles(),before);
  key('KeyP');await click('resume');document.emit('pointerlockerror');mode('capture');assert.equal(run('lockTimer'),null);
  await click('keyboard');motion(505);assert.equal(angles(),before);mode('play');canvas.emit('click');lock();mode('play');
  console.log('Solo, Tab, Esc event ordering, P, focus loss, delayed lock, rejection, retry and keyboard fallback OK');
  run('home();network={round:0};applyReply(network,{game:core.start([{id:1,name:"guest",color:1}]),round:1,id:1,members:[{id:2},{id:1}]})');
  mode('capture');assert.match(elements.get('panel').innerHTML,/Кликни в любом месте/);
  const prior=requested;await click();assert.equal(requested,prior+1);lock();mode('play');
  motion(-260);const net=angles();
  run('applyReply(network,{game:core.start([{id:1,name:"guest",color:1}]),round:1,id:1,members:[{id:2},{id:1}]})');
  assert.equal(angles(),net);window.emit('blur');mode('pause');await click('resume');lock();assert.equal(angles(),net);
  run('home();network={round:0};navigator.userActivation.isActive=true;applyReply(network,{game:core.start([{id:1,name:"host",color:1}]),round:1,id:1,members:[{id:1}]})');
  assert.equal(run('lockTimer!==null'),true);lock();mode('play');key('Escape');mode('pause');
  canvas.requestPointerLock=undefined;await click('resume');mode('capture');assert.match(elements.get('panel').innerHTML,/клавиатурой/);
  console.log('Guest start without activation, fresh host activation, network refresh, unsupported API OK');
})().catch(err=>{console.error(err);process.exitCode=1;});
