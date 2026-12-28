bake();
const mapCanvas=$('map');
function drawMap(g,p){
  mapCanvas.hidden=false;
  const w=innerWidth,h=innerHeight;
  const ratio=Math.min(2,devicePixelRatio);
  if(mapCanvas.width!==Math.round(w*ratio)||mapCanvas.height!==Math.round(h*ratio)){
    mapCanvas.width=Math.round(w*ratio);mapCanvas.height=Math.round(h*ratio);
  }
  const c=mapCanvas.getContext('2d');
  c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
  const size=Math.max(2,Math.min((w-55)/64,(h-128)/36));
  const top=(h-36*size)/2;
  c.translate(w*.5,h*.5);c.scale(size,size);
  c.fillStyle='#182a34';c.fillRect(-32,-18,64,36);
  c.textAlign='center';c.textBaseline='middle';
  const label=(title,x,z,color,font)=>{
    c.font='600 '+font+'px Arial,sans-serif';c.fillStyle=color;c.fillText(title,x,z);
  };
  core.rooms.forEach(([name,a,b,d,e],i)=>{
    const marked=g.items.some(o=>o.kind==='fuse'&&!o.taken&&core.roomAt(o)===i);
    c.fillStyle=i===7?'#652f2f':i===9?'#21524b':marked?'#625139':'#2b424d';
    c.fillRect(a,b,d-a,e-b);
    label(name,(a+d)/2,(b+e)/2-([9,10].includes(i)?1.36:0),marked?'#ffe09a':'#e6f4f3',Math.min(1.14,(d-a)/name.length*1.52));
    if(i===9)label('ВЫХОД',0,16.9,'#94f5bf',.86);
  });
  for(const o of core.walls){c.fillStyle='#bcced0';c.fillRect(o.x-o.w/2,o.z-o.d/2,o.w,o.d);}
  c.fillRect(-32,-18,64,.18);
  for(const d of core.doorPanels(g)){
    c.fillStyle=d.closed?'#dd845f':'#a88369';c.fillRect(d.x-d.w/2,d.z-d.d/2,d.w,d.d);
  }
  for(const b of core.lockers){c.fillStyle='#78bdbe';c.fillRect(b.x-.45,b.z-.3,.9,.6);}
  for(const q of g.players)if(q.hp!=='dead'&&q.hp!=='out'){
    c.save();c.translate(q.x,q.z);c.rotate(-q.yaw);
    c.fillStyle=q.hp==='down'?'#ff5448':core.palette[q.color];c.strokeStyle='#090d11';c.lineWidth=.16;
    c.beginPath();c.moveTo(0,-1.02);c.lineTo(.62,.67);c.lineTo(0,.39);c.lineTo(-.62,.67);c.closePath();c.fill();c.stroke();
    if(q.id===p.id){c.strokeStyle='#fff';c.lineWidth=.079;c.beginPath();c.arc(0,0,1.1,0,Math.PI*2);c.stroke();}
    c.restore();
  }
  label('ШКОЛА   /   ПЕРВЫЙ ЭТАЖ',0,-18-29/size,'#f4f2e9',Math.min(22,w/29)/size);
  label(g.count<5?'Жёлтые комнаты — предохранители. Бирюзовые метки — шкафы.':'Пройди в '+(g.power?'вестибюль к выходу':'щитовую к рубильнику'),0,18+28/size,'#ffdea1',Math.min(17,w/36)/size);
}
function shock(duration=.58){
  clearTimeout(scareTimer);
  const el=$('panic');
  el.style.backgroundImage='url("'+photos[3]+'")';
  el.hidden=false;el.style.animationDuration=duration+'s';
  scareTimer=setTimeout(()=>{el.hidden=true;},duration*1000);
  cue('scare',.55,null,.89);
}
function ghostAt(x,z,ttl=.83){
  illusion={x,z,until:total+ttl};nextScare=(gameState?.elapsed||0)+15+rnd()*16;
}
function handleEvents(g){
  for(const e of g.events){
    if(e.s<=lastEvent)continue;
    lastEvent=e.s;
    const me=e.id===myId;
    switch(e.type){
      case 'cell':if(me){showNotice('Фонарик заряжен');effect(300,1200,.12,.17);}break;
      case 'info':if(me)showNotice(e.value);break;
      case 'note':if(me){
        const [,,name,message]=core.notes[e.value];
        showNotice(name+'\n'+message,9);effect(2700,1100,.34,.17,null,0,'noise');
      }break;
      case 'fuse':
        ring();
        showNotice(['','Первый звонок. Он вышел в коридор.','Он слышит бег. Чтобы идти тихо, зажми C.','На камерах теперь двое. Верить можно только шагам.','Свет погас. Найди ещё один предохранитель.','Пять из пяти. Включи питание в щитовой.'][e.value],4);
        break;
      case 'door':
        cue('door',.54,e,.8+rnd()*.44);
        if(me&&g.elapsed>nextScare&&g.open[e.value]&&rnd()<.6){
          ghostAt(e.x,e.z);cue('whisper',.47);
        }break;
      case 'wide':case 'laugh':
        cue('laugh',.86,e,.78+rnd()*.26);break;
      case 'caught':if(me){shock(.89);keys.clear();}else{showNotice(e.value+' пойман! Подойди и нажми E.');cue('scare',.64,e);}
        break;
      case 'clank':bang(e);break;
      case 'help':showNotice(e.value+' снова в строю.');break;
      case 'hide':bang(e);if(me)showNotice('В шкафу. Прислушайся к шагам.',2);break;
      case 'out':bang(e);blackout=total+.51;break;
      case 'alarm':showNotice('Питание включено. Беги к выходу!');ring();break;
      case 'escape':showNotice(e.value+' выбрался из школы.');break;
    }
  }
}
function haunt(g,p){
  if(g.elapsed<nextScare||g.end||p.hp!=='up')return;
  nextScare=g.elapsed+19+rnd()*20;
  if(p.cam>=0){
    cameraShock=true;cue('whisper',.37);return;
  }
  if(p.hidden>=0){
    bang(p);cue('breath',.45);shock(.42);return;
  }
  if(p.z<-13.8){
    ghostAt(p.x,-17.35,1.2);cue('whisper',.43);return;
  }
  const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw);
  if(rnd()<.55){
    const at={x:p.x+1.7*dx,z:p.z+1.7*dz};
    cue('whisper',.44,at);ghostAt(at.x,at.z,3);
  }else{
    blackout=total+.78;bang(p);
    for(let i=0;i<5;i++)effect(134,49,.31,.52,p,.12*i);
  }
}
function viewTarget(g,p){
  if(p.hp==='up')return p;
  const live=g.players.filter(q=>q.hp==='up');
  return live[watch%live.length]||p;
}
const fixedCams=[[0,3,-15.86,PI],[29.9,3,7.88,PI/2],[-29.91,3,-16.2,-PI/2],[-26.31,3,8.21,-PI/2]];
const focus=new T.Vector3();
function renderActors(g,p,viewer,dt,t){
  const surveillance=viewer?.cam>=0;
  for(const a of avatars)a.person.visible=a.ground.visible=false;
  for(const q of g.players){
    if((q===viewer&&viewer.cam<0)||q.hidden>=0||q.hp==='out'||q.hp==='dead')continue;
    const {person,legs,arms,ground,lampLight}=avatars[q.color];
    if(dist(person.position,q)>2)person.position.set(q.x,0,q.z);
    const knocked=q.hp==='down';
    person.visible=ground.visible=true;
    const blend=1-Math.exp(-dt*17);
    person.position.set(person.position.x+(q.x-person.position.x)*blend,(knocked?.27:0)+Math.sin(q.jump*5.93)*.49,person.position.z+(q.z-person.position.z)*blend);
    person.rotation.set(knocked?1.39:0,q.yaw,0,'YXZ');
    ground.position.set(q.x,.006,q.z);
    person.scale.y=q.crouch?.79:1.04;
    lampLight.visible=q.torch&&!knocked;
    const gait=q.moving>0?Math.sin(q.steps*2.52)*.64:0;
    for(let i=0;i<2;i++){
      legs[i].rotation.x=(i===0?1:-1)*gait;
      arms[i].rotation.x=(i===0?-1:1)*gait+(i===0?.85:0);
    }
  }
  const m=g.enemy;
  for(const f of faces)f.visible=false;
  const face=faces[m.mode];
  face.visible=true;
  const cam=camera.position;
  if(dist(face.position,m)>2)face.position.set(m.x,1.645,m.z);
  const blend=1-Math.exp(-dt*23);
  face.position.set(face.position.x+(m.x-face.position.x)*blend,1.645+Math.sin(t*1.89)*.092,face.position.z+(m.z-face.position.z)*blend);
  face.lookAt(cam.x,1.65,cam.z);
  face.rotateZ(.047*Math.sin(t*1.54));
  floatingShadow.position.set(m.x,.009,m.z);
  phantom.visible=!!g.ghost;
  if(phantom.visible){
    phantom.position.set(g.ghost.x,1.64,g.ghost.z);phantom.lookAt(cam.x,1.59,cam.z);
  }
  if(illusion&&illusion.until<t)illusion=null;
  flashFace.visible=!!illusion;
  if(illusion){
    const zoom=surveillance?clamp((illusion.until-t)/1.2,.26,1):1;
    flashFace.position.set(cam.x+(illusion.x-cam.x)*zoom,surveillance?cam.y-.32*zoom:1.57,cam.z+(illusion.z-cam.z)*zoom);flashFace.lookAt(cam);
  }
}
let exitProgress=0;
function environment(g,t,dt){
  const roomTime=g.elapsed+(network&&g===gameState?clamp((performance.now()-network.last)*.001,0,.5):0);
  doorModels.forEach((leaves,i)=>{
    const angle=core.doorAngle(g,i,roomTime);
    for(const {side,moving} of leaves)moving.rotation.y=angle*side;
  });
  exitProgress=g.power?Math.min(1,exitProgress+dt*1.35):0;
  for(const {side,moving} of exitLeaves)moving.rotation.y=side*PI/2*exitProgress**2*(3-2*exitProgress);
  g.items.forEach((item,i)=>{
    const obj=pickupModels[i];obj.visible=!item.taken;
    obj.position.set(item.x,.91+Math.sin(t*2+i)*.075,item.z);
    obj.rotation.set(.19,t*1.1,.41);
  });
  cans.forEach((obj,i)=>{
    const can=g.bait[i];obj.visible=!!can;
    if(can){obj.position.set(can.x,.121,can.z);obj.rotation.z=PI/2;}
  });
  outage.value=blackout>t?1:g.power?.86:g.count>=4?1:0;
  emergency.value=g.power?1:g.count===5?.45:0;
  lamps.forEach(s=>s.visible=outage.value<.5);
  exitGlow.material.color.setHex(g.power?0x3aff80:0xff301e);
  motes.position.set(camera.position.x+.15*Math.sin(.28*t),.16*Math.sin(.4*t),camera.position.z);
}
function hud(g,p){
  const area=core.zone(p);
  $('location').textContent=area+'   /   '+timeText(g.elapsed);
  $('task').textContent=g.power?'Беги к выходу в вестибюле':g.count===5?'Включи рубильник в щитовой':'Предохранители　'+g.count+' / 5';
  $('team').textContent='';
  for(const q of g.players)if(q.id!==myId){
    const entry=document.createElement('div');entry.style.color=core.palette[q.color];
    const state=q.hp==='down'?'Помощь '+Math.ceil(q.bleed)+' с':q.hp==='out'?'Снаружи':q.hp==='dead'?'Погиб':core.zone(q);
    entry.textContent=q.name+' · '+state;$('team').appendChild(entry);
  }
  $('battery').value=p.energy;$('stamina').value=p.stamina;
  $('batteryLabel').textContent='Фонарик '+(p.torch&&p.hidden<0&&p.cam<0?'':'выкл. ')+Math.ceil(p.energy)+'%';
  $('cans').textContent='Q  Банки × '+p.bait;
  $('notice').hidden=performance.now()>noteTimer;
  $('starter').hidden=performance.now()-firstFrame>11200||p.hp!=='up'||p.hidden>=0;
  const action=core.prompt(g,p);
  $('prompt').hidden=!action;
  if(action)$('prompt').textContent='E　'+action.label+(p.cam>=0?'　·　Пробел — сменить камеру':'');
  if(p.hp!=='up'){
    $('prompt').hidden=false;
    const status=p.hp==='down'?'Помощь нужна за '+Math.ceil(p.bleed)+' с':p.hp==='out'?'Ты снаружи':'Ты погиб';
    $('prompt').textContent=status+'　·　Наблюдение за '+viewTarget(g,p).name+'　·　Пробел';
  }
  if(keys.has('Tab'))drawMap(g,p);
  else mapCanvas.hidden=true;
}
function lookBy(horizontal,vertical){
  const p=myself();
  if(!p||p.hp!=='up'||p.cam>=0||keys.has('Tab'))return;
  if(p.hidden>=0){
    peekYaw=clamp(peekYaw+horizontal*.42,-.19,.19);
    peekPitch=clamp(peekPitch+vertical*.29,-.057,.057);
  }else{
    yaw+=horizontal;pitch=clamp(pitch+vertical,-1.31,1.31);
  }
}
function renderRound(g,dt,t){
  const p=myself();
  const active=playing();
  const viewer=viewTarget(g,p);
  lockerLens(viewer.hidden);
  if(active){
    const key=k=>Number(keys.has(k));
    lookBy((key('ArrowLeft')-key('ArrowRight'))*dt*1.88,(key('PageUp')-key('PageDown'))*dt);
    const input=[key('KeyW')-key('KeyS')+key('ArrowUp')-key('ArrowDown'),key('KeyD')-key('KeyA'),yaw,pitch,
      key('ShiftLeft')||key('ShiftRight'),key('ControlLeft')||key('ControlRight')||key('KeyC')];
    for(let time=dt;time>.0001;time-=.05){
      const seconds=Math.min(.05,time);
      if(p.hp==='up')predict(g,p,input,seconds);
      if(!network)core.step(g,seconds);
    }
    haunt(g,p);
    mixAudio(g,p,dist(p,g.enemy));
  }
  handleEvents(g);
  if(g.end){
    if(!deadAt)deadAt=t+(g.end==='won'?.37:1);
    if(t>=deadAt&&screenName!=='result')finishScreen();
  }
  const surveillance=viewer.cam>=0;
  const hiding=viewer.hidden>=0;
  $('camView').hidden=!surveillance||!active;
  if(surveillance){
    const [x,y,z,angle]=fixedCams[viewer.cam];
    camera.position.set(x,y,z);camera.rotation.set(-.238,angle,0,'YXZ');
    $('camView').firstElementChild.textContent='  КАМЕРА 0'+(viewer.cam+1);
    if(cameraShock){
      cameraShock=false;ghostAt(x-1.42*Math.sin(angle),z-1.42*Math.cos(angle),1.2);
    }
  }else if(hiding){
    const eye=lockerView(viewer,peekYaw,peekPitch);
    camera.position.set(eye.x,eye.y,eye.z);
    camera.rotation.set(eye.pitch,eye.yaw,0,'YXZ');
    bob=0;
  }else{
    bob+=((viewer.moving>0?1:0)-bob)*Math.min(1,dt*14);
    walking=viewer.steps*2.41;
    const height=viewer.crouch?1.05:1.595;
    camera.position.set(viewer.x,height+.034*Math.sin(walking)*bob+.52*Math.sin(viewer.jump*5.93),viewer.z);
    camera.rotation.set(viewer===p?pitch:viewer.pitch,viewer===p?yaw:viewer.yaw,0,'YXZ');
  }
  const showTorch=viewer.torch&&!surveillance&&!hiding&&viewer.hp==='up';
  light.value=showTorch?1:0;
  lamp.visible=!surveillance&&!hiding;
  beamGlow.visible=lens.visible=showTorch;
  const aspect=clamp(camera.aspect,.5,1.3);
  lamp.position.x=.323*(aspect/1.3)**.5+Math.cos(walking*.5)*.012*bob;
  lamp.position.y=-.255*Math.min(1.38,1.3/aspect)+.0035*Math.sin(t*1.7)+.008*bob*Math.sin(walking);
  lamp.rotation.y=.215;
  environment(g,t,dt);
  renderActors(g,p,viewer,dt,t);
  if(active)hud(g,p);
}

const background=core.start([]);
background.enemy={x:-25.6,z:-16.79,mode:2};
background.items.forEach(o=>o.taken=true);
function menuScene(t,dt){
  lockerLens(-1);
  camera.position.set(-17.8+.23*Math.sin(t*.23),1.49,-16);
  camera.rotation.set(-.067+.012*Math.sin(.53*t),PI/2+.18+.042*Math.cos(t*.17),0,'YXZ');
  background.enemy.x=-23.63+.84*Math.sin(.36*t);
  background.enemy.mode=Math.sin(t*.45)>.76?2:0;
  background.enemy.z=-16.92-.07*Math.sin(t);
  light.value=.58;lamp.visible=false;flashFace.visible=false;
  environment(background,t,dt);
  renderActors(background,null,null,dt,t);
  $('clock').textContent='23:47:'+String(Math.floor(t)%60).padStart(2,'0');
}
let last=performance.now(),stamp=last,frames=0;
function frame(now) {
  const dt=clamp((now-last)/1000,0,.2);last=now;total+=dt;
  if(gameState)renderRound(gameState,dt,total);else menuScene(total,dt);
  renderer.render(scene,camera);
  frames++;
  if(now-stamp>1050){
    const value=Math.round(frames*1000/(now-stamp));
    $('fps').textContent=value+' FPS';
    if(options.quality==='auto'&&value<28&&!low&&++failures>=2){low=true;resize();}
    frames=0;stamp=now;
  }
  if(!document.body.dataset.ready)document.body.dataset.ready='true';
  requestAnimationFrame(frame);
}
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.target.tagName==='INPUT')return;
  if(e.code==='Escape'){
    if(e.repeat)return;
    if(playing()||screenName==='capture')pause();
    else if(screenName==='settings')panelEl.querySelector('[data-do=back]').click();
    else if(['online','story'].includes(screenName)){disconnect();home();}
    return;
  }
  if(!playing())return;
  if(['Tab','Space','KeyW','KeyS','KeyA','KeyD','KeyF','ControlLeft','ControlRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
  keys.add(e.code);if(e.repeat)return;
  switch(e.code){
    case 'KeyE':command('use');break;
    case 'KeyF':command('flash');break;
    case 'KeyQ':command('throw');break;
    case 'Space':
      if(myself().hp!=='up')watch++;
      else command(myself().cam>=0?'next':'jump');
      break;
    case 'KeyH':hiddenUI=!hiddenUI;$('hud').hidden=hiddenUI;break;
    case 'KeyP':pause();break;
  }
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Tab')mapCanvas.hidden=true;});
function loseFocus(){
  keys.clear();
  if(playing()||lockTimer!==null)pause();
}
window.addEventListener('blur',loseFocus);
document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus();});
document.addEventListener('pointerlockerror',mouseFailed);
document.addEventListener('pointerlockchange',()=>{
  if(mouseLocked()){
    if(screenName==='capture'&&!gameState.end)startPlaying();
    else if(!playing())document.exitPointerLock();
  }else if(playing())pause();
});
canvas.addEventListener('click',()=>{if(playing()&&!mouseLocked()){unlockAudio();resume();}});
canvas.addEventListener('mousemove',e=>{
  if(!mouseLocked()||!playing())return;
  const speed=.00052+options.sensitivity*.000043;
  lookBy(-e.movementX*speed,-e.movementY*speed);
});
window.addEventListener('resize',resize);
resize();home();
if(location.hash.length===7&&location.protocol!=='file:')online();
requestAnimationFrame(frame);
