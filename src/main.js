bake();
function shock(duration=.58){
  clearTimeout(scareTimer);
  const el=$('panic');
  el.style.backgroundImage='url("'+portraits[3]+'")';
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
    playEventSound(e,myself(),g);
    switch(e.type){
      case 'empty':cue('breath',.55,e,.84);break;
      case 'cell':if(me){showNotice('Фонарик заряжен');effect(300,1200,.12,.17);}break;
      case 'info':if(me)showNotice(e.value);break;
      case 'note':if(me){
        const [,,name,message]=core.notes[e.value];
        showNotice(name+'\n'+message,9);effect(2700,1100,.34,.17,null,0,'noise');
      }break;
      case 'fuse':
        ring();
        showNotice(g.count===g.needed?'Комплект собран. '+(g.alt?'Проверь журнал на J.':'Включи питание в щитовой.'):
          'Предохранитель найден · '+g.count+' из '+g.needed,3);
        break;
      case 'photo':showNotice('Фотографии · '+g.photos.length+' / 7'+(g.photos.length===7?'\nВерни снимки в рюкзак у сцены.':''));break;
      case 'tool':showNotice(e.value);break;
      case 'key':showNotice('Ключ от охраны найден');break;
      case 'zip':showNotice('Снимки снова в рюкзаке. Выберись из школы.');break;
      case 'digit':if(me){
        const {slot,digit}=e.value;
        if(g.clues[e.value.i]?.kind===3)staticAt=g.elapsed+3;
        showNotice('Код рубильника\n'+[0,1,2,3].map(i=>i===slot?digit:'▢').join('　'),6);
      }break;
      case 'pin':if(me){keys.clear();pin='';hiddenUI=false;$('hud').hidden=false;noteTimer=0;}break;
      case 'death':showNotice(e.value+' погиб');break;
      case 'restored':showNotice('Свет включён. Равиль слышал щелчок.');break;
      case 'pulse':if(me)blackout=0;effect(1800,73,.21,.23,e,0,'noise');break;
      case 'door':
        cue('door',.54,e,.8+rnd()*.44);
        if(me&&g.elapsed>nextScare&&g.open[e.value]&&rnd()<.6){
          ghostAt(e.x,e.z);cue('whisper',.47);
        }break;
      case 'wide':case 'laugh':
        cue('laugh',.86,e,.78+rnd()*.26);break;
      case 'caught':if(me){shock(.89);keys.clear();}else if(!g.end&&myself().hp==='up'){
          showNotice(e.value+' ранен · '+core.nearbyZone(e)+'\nСпасите его! Подойди и нажми E.',4);cue('scare',.48,e);
        }
        break;
      case 'clank':bang(e);break;
      case 'help':showNotice(e.value+' снова в строю.');break;
      case 'hide':bang(e);if(me)showNotice('В шкафу. Прислушайся к шагам.',2);break;
      case 'out':bang(e);showNotice(core.stage(g)<4?'Свет погас. Найди автомат освещения в щитовой.':'Темнота. Теперь поможет только главный рубильник.');break;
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
    bang(p);cue('breath',.45);return;
  }
  if(p.z<-13.8){
    ghostAt(p.x,-17.35,1.2);cue('whisper',.43);return;
  }
  const dx=Math.sin(p.yaw),dz=Math.cos(p.yaw);
  if(rnd()<.55){
    const at={x:p.x+1.7*dx,z:p.z+1.7*dz};
    cue('whisper',.44,at);ghostAt(at.x,at.z,3);
  }else{
    if(options.flicker)blackout=total+.78;bang(p);
    for(let i=0;i<5;i++)effect(134,49,.31,.52,p,.12*i);
  }
}
function viewTarget(g,p){
  if(p.hp==='up')return p;
  const live=g.players.filter(q=>q.hp==='up');
  return live[watch%live.length]||p;
}
const fixedCams=[[0,3,-15.86,PI],[29.9,3,7.88,PI/2],[-29.91,3,-16.2,-PI/2],[-26.31,3,8.21,-PI/2],[21.5,3,-36,PI/2]];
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
    person.position.set(person.position.x+(q.x-person.position.x)*blend,core.floorY(q)+(knocked?.27:0)+Math.sin(q.jump*5.93)*.49,person.position.z+(q.z-person.position.z)*blend);
    person.rotation.set(knocked?1.39:0,q.yaw,0,'YXZ');
    ground.position.set(q.x,core.floorY(q)+.006,q.z);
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
  const grin=m.smile??(m.mode===2?1:0);
  expression.smile.value=grin;
  const face=faces[surveillance?1:0];
  face.visible=true;
  const cam=camera.position;
  if(dist(face.position,m)>2)face.position.set(m.x,1.645,m.z);
  const blend=1-Math.exp(-dt*23);
  face.position.set(face.position.x+(m.x-face.position.x)*blend,core.floorY(m)+(m.inspect?.wait?1.54:1.645)+Math.sin(t*1.89)*.092,face.position.z+(m.z-face.position.z)*blend);
  face.lookAt(cam);
  face.rotateZ((m.warning?.37:m.inspect?.wait?-.29:.047*Math.sin(t*1.54)));
  floatingShadow.position.set(m.x,core.floorY(m)+.009,m.z);
  phantom.visible=!!g.ghost;
  if(phantom.visible){
    phantom.position.set(g.ghost.x,core.floorY(g.ghost)+1.64,g.ghost.z);phantom.lookAt(cam);
  }
  if(illusion&&illusion.until<t)illusion=null;
  flashFace.visible=!!illusion;
  if(illusion){
    const zoom=surveillance?clamp((illusion.until-t)/1.2,.26,1):1;
    flashFace.position.set(cam.x+(illusion.x-cam.x)*zoom,surveillance?cam.y-.32*zoom:core.floorY(illusion)+1.57,cam.z+(illusion.z-cam.z)*zoom);flashFace.lookAt(cam);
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
  renderPickups(g,roomTime);
  renderLocks(g,t);
  cans.forEach((obj,i)=>{
    const can=g.bait[i];obj.visible=!!can;
    if(can){obj.position.set(can.x,core.floorY(can)+.081,can.z);obj.rotation.z=PI/2;}
  });
  clock.value=t;
  const dim=options.flicker&&g.lightsAt>0?clamp(.65-(g.lightsAt-roomTime),0,.65):0;
  outage.value=blackout>t||core.isDark(g)||g.power?1:dim;
  emergency.value=g.power?1:0;
  animateSchool(g,t,dt,roomTime,options.flicker);
  exitGlow.material.color.setHex(g.power?0x3aff80:0xff301e);
  motes.position.set(camera.position.x+.15*Math.sin(.28*t),.16*Math.sin(.4*t),camera.position.z);
}
function journalText(g,p){
  const found=g.d===0?g.found:p.known;
  const code=Array.from(g.code,(v,i)=>found.includes(i)?v:'▢').join('　');
  const hints=['надпись под лучом','оборот снимка','зеркало в темноте','запись'];
  const missing=g.clues.filter(c=>!g.found.includes(c.slot)).map(c=>hints[c.kind]);
  const text=['<b>23:47　 /　 '+core.levels[g.d].title+'</b>',
    'Предохранители '+g.count+' / '+g.needed+'　·　Фотографии '+g.photos.length+' / 7'];
  if(g.alt){
    text.push('Ключ от охраны '+(g.hasKey?'есть':'остался на стойке вестибюля'));
    text.push(g.d<2?'Код　'+code:'Цифры нужно запомнить · найдено '+g.found.length+' / 4');
    if(missing.length)text.push('Осталось проверить — '+missing.join(', ')+'.');
    text.push('Тумблеры — '+(g.players.length===1&&p.readSequence?g.sequence.split('').join(' → '):'проверь монитор в охране'));
  }
  if(g.locks)text.push('В связке — '+(core.lockTools.filter((_,i)=>g.locks.tools[i]).map(q=>q.name).join(', ')||'пусто'));
  if(g.photos.length===7)text.push(g.secret?'Снимки возвращены.':'Отнеси снимки к сцене.');
  text.push('F — фонарик　 B — батарейки　 ПКМ — вспышка (25%)');
  for(const i of p.read)text.push('<b>'+core.notes[i][2]+'</b>\n'+core.notes[i][3]);
  return text.join('\n\n');
}
function squad(g,p){
  const other=g.players.filter(q=>q!==p);
  const wounded=other.filter(q=>q.hp==='down').sort((a,b)=>a.bleed-b.bleed);
  const compact=wounded.length===4;
  const list=[...wounded,...other.filter(q=>q.hp!=='down')];
  const html=list.map(q=>{
    const location=q.hp==='out'?'Снаружи':q.hp==='dead'?'Погиб':core.nearbyZone(q);
    const name=voice.wave(q.id)+'<b style="color:'+core.palette[q.color]+'">'+safeText(q.name)+'</b><span class="area">'+safeText(location)+'</span>';
    if(q.hp!=='down')return '<div class="ally">'+name+'</div>';
    const meters=Math.round(Math.hypot(p.x-q.x,p.z-q.z,core.floorY(p)-core.floorY(q)));
    const timer='◷ '+Math.ceil(q.bleed)+' с';
    const meter='<progress max="'+core.levels[g.d].save+'" value="'+q.bleed.toFixed(2)+'"></progress>';
    return '<div class="wound'+(compact?' compact':'')+'"><div class="ally"><i>✚</i>'+name+'<strong>'+meters+' м</strong>'+
      (compact?'<strong>'+timer+'</strong></div>'+meter:'</div><small>Осталось '+timer+meter+'</small>')+'</div>';
  }).join('');
  if($('team')._value!==html){$('team').innerHTML=html;$('team')._value=html;}
}
function objective(g){
  if(g.power)return 'Беги к выходу в вестибюле';
  let task='Предохранители　'+g.count+' / '+g.needed;
  if(g.alt)task+='　·　Цифры　'+g.found.length+' / 4';
  if(g.alt&&!g.hasKey)task+='\nНайди ключ от охраны';
  else if(g.count===g.needed)task+=g.alt&&g.found.length<4?'\nНайди код рубильника · J':
    g.alt&&!g.unlocked?'\nВведи код в щитовой':g.alt&&!g.sequenceRead?'\nПроверь монитор охраны':'\nВключи рубильник в щитовой';
  if(g.lightsOff&&core.stage(g)<4)task+='\nВосстанови свет в щитовой';
  return task;
}
function hud(g,p){
  $('location').textContent=core.zone(p)+'   /   '+timeText(g.elapsed);
  $('task').textContent=objective(g);
  squad(g,p);
  $('battery').value=p.energy;$('stamina').value=p.stamina;
  $('batteryLabel').textContent='Фонарик '+(p.torch&&p.hidden<0&&p.cam<0?'':'выкл. ')+Math.ceil(p.energy)+'% · B × '+p.spares;
  $('cans').textContent='Q  Банки × '+p.bait+(p.pulseReady>g.elapsed?' · Вспышка '+Math.ceil(p.pulseReady-g.elapsed)+' с':'');
  $('notice').hidden=performance.now()>noteTimer;
  $('starter').hidden=performance.now()-firstFrame>11200||p.hp!=='up'||p.hidden>=0;
  const action=core.prompt(g,p);
  if(action?.kind!=='panel'||g.power)pin=null;
  $('pin').hidden=pin===null;
  if(pin!==null){
    const count=g.unlocked?3:4;
    $('pin').innerHTML='<b>'+(g.unlocked?'ПОРЯДОК ТУМБЛЕРОВ':'КОД РУБИЛЬНИКА')+'</b><strong>'+pin.padEnd(count,'_')+'</strong>Цифры · Enter — подтвердить<br>Backspace — стереть　E — выйти';
  }
  $('journal').hidden=!keys.has('KeyJ')||pin!==null;
  if(!$('journal').hidden){
    const html=journalText(g,p);
    if($('journal')._value!==html){$('journal').innerHTML=html;$('journal')._value=html;$('journal').scrollTop=0;}
  }
  $('prompt').hidden=!action||pin!==null;
  if(action)$('prompt').textContent='E　'+action.label+(p.cam>=0?'　·　Пробел — сменить камеру':p.restore?' · '+Math.floor(50*p.restore)+'%':'');
  if(p.hp!=='up'){
    $('prompt').hidden=false;
    const status=p.hp==='down'?'Помощь нужна за '+Math.ceil(p.bleed)+' с':p.hp==='out'?'Ты снаружи':'Ты погиб';
    $('prompt').textContent=status+'　·　Наблюдение за '+viewTarget(g,p).name+'　·　Пробел';
  }
}
function lookBy(horizontal,vertical){
  const p=myself();
  if(!p||p.hp!=='up'||p.cam>=0||pin!==null||gameState.intro)return;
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
    const key=k=>Number(pin===null&&keys.has(k));
    lookBy((key('ArrowLeft')-key('ArrowRight'))*dt*1.88,(key('PageUp')-key('PageDown'))*dt);
    const input=[key('KeyW')-key('KeyS')+key('ArrowUp')-key('ArrowDown'),key('KeyD')-key('KeyA'),yaw,pitch,
      key('ShiftLeft')||key('ShiftRight'),key('ControlLeft')||key('ControlRight')||key('KeyC'),key('KeyE')];
    for(let time=dt;time>.0001;time-=.05){
      const seconds=Math.min(.05,time);
      if(p.hp==='up')predict(g,p,input,seconds);
      if(!network)core.step(g,seconds);
    }
    haunt(g,p);
    mixAudio(g,p,dist(p,g.enemy));
  }
  handleEvents(g);
  const surveillance=viewer.cam>=0;
  const hiding=viewer.hidden>=0;
  $('camView').hidden=!surveillance||!active;
  const fault=staticAt>0&&g.elapsed>=staticAt&&g.elapsed<staticAt+1.6;
  $('camView').classList.toggle('fault',fault&&options.flicker);
  if(surveillance){
    const [x,y,z,angle]=fixedCams[viewer.cam];
    camera.position.set(x,y,z);camera.rotation.set(-.238,angle,0,'YXZ');
    $('camView').firstElementChild.textContent=(fault?'СБОЙ ЗАПИСИ':'КАМЕРА 0'+(viewer.cam+1))+
      (viewer===p?'\nГромкоговоритель · 1 Спортзал / 2 Библиотека':'')+(g.alt&&g.sequence?'\nТУМБЛЕРЫ  '+g.sequence.split('').join(' → '):'');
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
    const height=core.floorY(viewer)+(viewer.crouch?1.05:1.595);
    camera.position.set(viewer.x,height+.034*Math.sin(walking)*bob+.52*Math.sin(viewer.jump*5.93),viewer.z);
    camera.rotation.set(viewer===p?pitch:viewer.pitch,viewer===p?yaw:viewer.yaw,0,'YXZ');
  }
  const showTorch=viewer.torch&&!surveillance&&!hiding&&viewer.hp==='up';
  const weak=options.flicker&&viewer.energy<15&&Math.sin(g.elapsed*2.15)>.87&&Math.sin(g.elapsed*17)>0;
  light.value=viewer.pulseUntil>g.elapsed?3.5:showTorch?(weak?.19:1):0;
  lamp.visible=!surveillance&&!hiding;
  beamGlow.visible=lens.visible=showTorch;
  const aspect=clamp(camera.aspect,.5,1.3);
  lamp.position.x=.323*(aspect/1.3)**.5+Math.cos(walking*.5)*.012*bob;
  lamp.position.y=-.255*Math.min(1.38,1.3/aspect)+.0035*Math.sin(t*1.7)+.008*bob*Math.sin(walking);
  lamp.rotation.y=.215;
  environment(g,t,dt);
  renderActors(g,p,viewer,dt,t);
  if(active&&!g.end)hud(g,p);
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
// During the introduction time belongs to the server. Interpolate only
// the movie camera locally. No gameplay inputs before the first live tick.
function cinematicFrame(g,dt){
  if(screenName==='intro'){
    if(g.intro){
      const now=performance.now();
      if(!network)core.step(g,Math.min(g.intro,Math.max(0,now-introAt)/1000));
      introAt=now;
      const votes=g.players.filter(q=>q.skip).length;
      const voted=myself().skip||skipSent;
      skipHold=voted?1:keys.has('Space')?Math.min(1,skipHold+dt/.82):0;
      if(skipHold===1&&!voted){
        if(network)queue.push([++inputNumber,'skip']);
        else core.act(g,myself(),'skip');
        skipSent=true;
      }
      if(g.intro){
        $('skip').hidden=false;
        $('votes').textContent=(voted?'Ожидаем команду':'Удерживай Пробел, чтобы пропустить')+
          (network?'　·　Пропустить '+votes+'/'+g.players.length:'');
        $('skipMeter').value=skipHold;
        const ahead=network?clamp((performance.now()-network.last)*.001,0,.4):0;
        renderCinema(g,'intro',Math.min(30,30-g.intro+ahead));
        return true;
      }
    }
    resetOverlays();keys.clear();resume(true);
  }
  if(!g.end||screenName==='result')return false;
  handleEvents(g);
  if(!deadAt){
    clearTimeout(lockTimer);lockTimer=null;
    deadAt=performance.now()+(g.end==='won'?350:980);
    screenName='ending';screenEl.hidden=true;
    $('skip').hidden=$('hud').hidden=$('camView').hidden=true;
    keys.clear();lockerLens(-1);
    if(mouseLocked())document.exitPointerLock();
  }
  const elapsed=(performance.now()-deadAt)/1000;
  if(elapsed<0)return false;
  if(elapsed>=16){finishScreen();return false;}
  expression.smile.value=0;
  renderCinema(g,g.ending,elapsed);
  return true;
}

let last=performance.now(),stamp=last,frames=0;
function frame(now) {
  const dt=clamp((now-last)/1000,0,.2);last=now;total+=dt;
  if(!gameState||!cinematicFrame(gameState,dt)){
    if(gameState)renderRound(gameState,dt,total);else menuScene(total,dt);
    renderer.render(scene,camera);
  }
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
  if(screenName==='intro'){
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)keys.add(e.code);}
    return;
  }
  if(playing()&&pin!==null){
    e.preventDefault();
    if(e.repeat)return;
    const length=gameState.unlocked?3:4;
    if(/^\d$/.test(e.key)&&pin.length<length)pin+=e.key;
    if(e.key==='Backspace')pin=pin.slice(0,-1);
    if(e.key==='Enter'&&pin.length===length){command('pin'+pin);pin=null;}
    if(e.key==='Escape'||e.code==='KeyE')pin=null;
    return;
  }
  if(e.code==='Escape'){
    if(e.repeat)return;
    if(playing()||screenName==='capture')pause();
    else if(screenName==='settings')panelEl.querySelector('[data-do=back]').click();
    else if(['online','story'].includes(screenName)){disconnect();home();}
    return;
  }
  if(!playing())return;
  if(['Tab','Space','KeyW','KeyS','KeyA','KeyD','KeyF','ControlLeft','ControlRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
  if(e.repeat)return;keys.add(e.code);
  switch(e.code){
    case 'Digit1':if(myself().cam>=0)command('west');break;
    case 'Digit2':if(myself().cam>=0)command('east');break;
    case 'KeyE':command('use');break;
    case 'KeyF':command('flash');break;
    case 'KeyB':command('cell');break;
    case 'KeyQ':command('throw');break;
    case 'Space':
      if(myself().hp!=='up')watch++;
      else command(myself().cam>=0?'next':'jump');
      break;
    case 'KeyH':hiddenUI=!hiddenUI;$('hud').hidden=hiddenUI;break;
    case 'KeyP':pause();break;
  }
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space')skipHold=0;});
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
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('mousedown',e=>{
  if(e.button===2&&playing()&&mouseLocked()&&pin===null)command('pulse');
});
canvas.addEventListener('mousemove',e=>{
  if(!mouseLocked()||!playing())return;
  const speed=.00052+options.sensitivity*.000043;
  lookBy(-e.movementX*speed,-e.movementY*speed);
});
window.addEventListener('wheel',e=>{
  if(playing()&&keys.has('KeyJ'))$('journal').scrollTop+=e.deltaY;
});
window.addEventListener('resize',resize);
resize();home();
if(location.hash.length===7&&location.protocol!=='file:')online();
requestAnimationFrame(frame);
