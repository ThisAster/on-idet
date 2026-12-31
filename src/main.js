bake();
const winter=schoolWinter(buildWinter);
winter.tick();
syncWinterTime(winter);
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
    if(g.mayhem)battleEvent(g,e);
    switch(e.type){
      case 'zGrab':{
        const victim=g.players.find(q=>q.id===e.id);
        if(me)showNotice(g.players.length>1?'Засвет держит тебя! Позови на помощь.':'Засвет держит тебя!',2);
        else if(victim)showNotice(victim.name+' в руках Засвета! Свети ему в очки.',2);
      }break;
      case 'zImpact':{
        if(me){keys.clear();showNotice(e.value?'Ты ранен':'Оглушение · фонарик погас',2.4);}
        else if(e.value&&!g.end&&myself().hp==='up'){
          const name=g.players.find(q=>q.id===e.id)?.name||'Игрок';
          showNotice(name+' ранен · '+core.nearbyZone(e)+'\nПодойди и нажми E, чтобы помочь.',4);
        }
      }break;
      case 'zFree':showNotice(e.value+' ослепляет Засвета. Захват сорван!',2.3);break;
      case 'zClimb':if(me)showNotice('Скрежет над головой…',1.25);break;
      case 'zDrop':if(me)showNotice('Отойди в сторону!',.7);break;
      case 'push':if(me)showNotice('Толчок от '+e.value+'!',1.15);break;
      case 'empty':cue('breath',.55,e,.84);break;
      case 'cell':if(me){showNotice('Фонарик заряжен');effect(300,1200,.12,.17);}break;
      case 'info':if(me)showNotice(e.value);break;
      case 'slotHint':if(me)showNotice(core.itemNames[e.value]+' · '+core.slotFor(e.value)+' — взять в руку',2.4,e.value);break;
      case 'note':if(me){
        const {title,text}=core.notes[e.value];
        showNotice(title+'\n'+text,9);effect(2700,1100,.34,.17,null,0,'noise');
      }break;
      case 'basket':if(me||core.zone(myself())==='Спортзал'){
        const who=g.players.find(q=>q.id===e.id);
        showNotice((me?'Попадание!':(who?.name||'Игрок')+' попадает в кольцо!')+'　Счёт · '+e.value,2.4);
      }break;
      case 'fuse':
        ring();
        showNotice(g.count===g.needed?'Предохранители собраны. '+nextTask(g):
          'Предохранитель найден · '+g.count+' из '+g.needed,3);
        break;
      case 'photo':showNotice('Фотографии · '+g.photos.length+' / 7'+(g.photos.length===7?'\nВерни снимки в рюкзак у сцены.':''));break;
      case 'zip':showNotice('Снимки снова в рюкзаке. Выберись из школы.');break;
      case 'digit':if(me){
        const {slot,digit}=e.value;
        if(g.clues[e.value.i]?.kind===3)staticAt=g.elapsed+3;
        showNotice('Код рубильника\n'+[0,1,2,3].map(i=>i===slot?digit:'▢').join('　'),6);
      }break;
      case 'pin':if(me){keys.clear();pin='';pinUnlocked=g.unlocked;hiddenUI=false;$('hud').hidden=false;noteTimer=0;}break;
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
  if(p.hp==='up'||p.spirit)return p;
  const live=g.players.filter(q=>q.hp==='up');
  return live[watch%live.length]||p;
}
const fixedCams=[[0,3,-15.86,PI],[29.9,3,7.88,PI/2],[-29.91,3,-16.2,-PI/2],[-26.31,3,8.21,-PI/2],[21.5,3,-36,PI/2]];
const focus=new T.Vector3();
function renderActors(g,p,viewer,dt,t){
  const surveillance=viewer?.cam>=0;
  for(const a of avatars)a.person.visible=a.ground.visible=false;
  for(const q of g.players){
    if((q===viewer&&viewer.cam<0)||q.riding!=null&&q.riding===viewer?.id||q.hidden>=0||q.hp==='out'||q.hp==='dead')continue;
    const {person,jacket,legs,arms,ground,lampLight}=avatars[q.color];
    if(dist(person.position,q)>2)person.position.set(q.x,0,q.z);
    const wobble=core.stumble(q,g.elapsed),tilt=wobble*(q.shove?.side||0);
    const knocked=q.hp==='down'||q.stunUntil>g.elapsed;
    const raised=q.captive==='hold' ? .24*clamp((g.elapsed-g.zasvet.since)/.27,0,1)
      :q.flight ? .22+.36*Math.sin(PI*clamp((g.elapsed-q.flight.at)/q.flight.duration,0,1)) : 0;
    person.visible=ground.visible=true;
    const blend=1-Math.exp(-dt*17);
    person.position.set(person.position.x+(q.x-person.position.x)*blend,core.floorY(q)+raised+.19*wobble+(knocked?.27:0)+core.jumpHeight(q.jump),person.position.z+(q.z-person.position.z)*blend);
    person.rotation.set(knocked?1.39:q.flight?-.59:-.25*wobble,q.yaw,.33*tilt-.5*raised,'YXZ');
    const lean=core.eyes(g,q).lean;
    jacket.rotation.z=-lean*.98;
    jacket.position.x=lean*.31;
    lampLight.position.x=-.31+lean;
    ground.position.set(q.x,core.floorY(q)+.006,q.z);
    person.scale.y=q.crouch?.79:1.04;
    lampLight.visible=(q.torch||q.pulseUntil>g.elapsed)&&!knocked&&q.cam<0;
    const mount=q.riding!=null&&g.players.find(m=>m.id===q.riding);
    if(mount){
      const step=mount.moving>0?Math.abs(Math.sin(mount.steps*4)):0;
      person.position.y+=.33+.082*step-(mount.crouch?.12:0);
      ground.visible=false;
      person.rotation.y=mount.yaw;
      jacket.rotation.y=clamp(Math.atan2(Math.sin(q.yaw-mount.yaw),Math.cos(q.yaw-mount.yaw)),-1.47,1.47);
    }else jacket.rotation.y=0;
    const gait=q.jump>0?.27:q.moving>0?Math.sin(q.steps*2.52)*.64:0;
    for(let i=0;i<2;i++){
      legs[i].rotation.set(mount?.81:(i===0?1:-1)*(gait+.72*wobble),0,(i===0?-1:1)*(mount?1.18:.12),'XYZ');
      legs[i].children[0].rotation.set(mount?-.87:-.14,0,mount?(i===0?1:-1)*.86:0);
      arms[i].rotation.z=(i===0?-1:1)*(.235+1.41*wobble);
      arms[i].rotation.x=(i===0?-1:1)*gait+(i===0?.85:0);
    }
    pigToy.carry(avatars[q.color],q,g.elapsed);
    avatars[q.color].extraPockets.visible=core.hasSatchel(g,q);
    inventoryView.carry(avatars[q.color],q);
  }
  const cam=camera.position;
  ravil.update(g,viewer,dt,t,options);
  zasvetModel.update(g,viewer,dt,t);
  phantom.visible=!!g.ghost&&core.enemyVisible(g,cam,g.ghost,viewer?.hidden);
  if(phantom.visible){
    phantom.position.set(g.ghost.x,core.floorY(g.ghost)+1.64,g.ghost.z);phantom.lookAt(cam);
  }
  if(illusion&&illusion.until<t)illusion=null;
  flashFace.visible=!!illusion&&core.enemyVisible(g,cam,illusion,viewer?.hidden);
  if(flashFace.visible){
    const zoom=surveillance?clamp((illusion.until-t)/1.2,.26,1):1;
    flashFace.position.set(cam.x+(illusion.x-cam.x)*zoom,surveillance?cam.y-.32*zoom:core.floorY(illusion)+1.57,cam.z+(illusion.z-cam.z)*zoom);flashFace.lookAt(cam);
  }
}
let exitProgress=0;
const showSchool=staticVisibility();
function environment(g,t,dt){
  showSchool(camera.position);
  const roomTime=g.elapsed+(network&&g===gameState?clamp((performance.now()-network.last)*.001,0,.5):0);
  doorModels.forEach((leaves,i)=>{
    const angle=core.doorAngle(g,i,roomTime);
    const hit=g.zasvet?.hitDoor===i?roomTime-g.zasvet.hitAt:1;
    const shake=hit<.36?.088*Math.sin(hit*67)*Math.exp(-hit*8):0;
    for(const {side,moving} of leaves){
      moving.visible=g.broken?.[i]==null;
      moving.rotation.y=(angle+shake)*side;
    }
  });
  exitProgress=g.power?Math.min(1,exitProgress+dt*1.35):0;
  for(const {side,moving} of exitLeaves)moving.rotation.y=side*PI/2*exitProgress**2*(3-2*exitProgress);
  renderPickups(g,roomTime);
  renderBasketball(g,roomTime,dt);
  renderLocks(g,roomTime);
  inventoryView.floor(g,roomTime);
  clock.value=t;
  const dim=options.flicker&&g.lightsAt>0?clamp(.65-(g.lightsAt-roomTime),0,.65):0;
  const event=g.effect?.kind,dark=event==='blackout';
  const flash=g.mayhem&&options.flicker&&battle&&Array.from(battle.fired).some(([id,at])=>{
    const p=g.players.find(q=>q.id===id);
    return p&&t-at<.07&&dist(p,camera.position)<4&&!core.blocked(p,camera.position,g);
  });
  winterFx.value.set(event==='storm'?1:0,event==='disco'?(options.flicker?1:.5):0,dark?(flash?.38:1):0);
  outage.value=blackout>t||core.isDark(g)||g.power&&!g.mayhem?1:dim;
  emergency.value=g.power&&!dark?1:0;
  animateSchool(g,t,dt,roomTime,options.flicker);
  winter.art?.animate(t,options.flicker,g);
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
  text.push(core.locked(g,core.guardGate)?'Дверь охраны заперта':'Дверь охраны отперта');
  text.push(g.d<2?'Код　'+code:'Цифры нужно запомнить · найдено '+g.found.length+' / 4');
  if(missing.length)text.push('Осталось проверить — '+missing.join(', ')+'.');
  const sequence=g.players.length===1&&p.readSequence?g.sequence.split('').join(' → '):
    g.sequenceRead?'команда проверила монитор охраны':'проверь монитор в охране';
  text.push('Тумблеры — '+sequence);
  text.push('<b>'+nextTask(g)+'</b>');
  text.push('Tab — инвентарь　 1–9 — достать　 X — положить\nВыбери ключ или болторез и нажми E у замка.');
  text.push('Зажми 8 и выбери находку мышью. Q — бросить. Шум отвлекает Равиля только до начала погони.');
  text.push(core.hasSatchel(g,p)?'На тебе школьный ранец. U — снять, чтобы передать другу.':'В школе есть один ранец. Он даёт два дополнительных места.');
  if(g.photos.length===7)text.push(g.secret?'Снимки возвращены.':'Отнеси снимки к сцене.');
  text.push('F — фонарик　 B — батарейки　 ПКМ — вспышка (25%)');
  if(g.mayhem)text.push('<b>Новогоднее безумие</b>\nЛКМ — огонь, K — убрать или достать АК, R — сменить магазин. E у зелёного ящика даёт до 30 патронов. Выстрелы слышит Равиль. Береги своих!\nЧерез 7 с без урона здоровье восстанавливается. Равиль возвращается через 10 с, Засвет через 12 с.');
  if(core.amount(p,'pig'))text.push('Резиновая свинка · G — убрать или достать · ЛКМ или R — сжать. Равиль слышит писк.');
  if(core.amount(p,'ball'))text.push('Мяч · T — убрать или достать · ЛКМ или R — бросить. Равиль слышит отскоки.');
  for(const i of p.read)text.push('<b>'+core.notes[i].title+'</b>\n'+core.notes[i].text);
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
    if(q.hp!=='down')return '<div class="ally">'+name+(g.mayhem&&q.hp==='up'?'<b>'+q.health+' HP</b>':'')+'</div>';
    const meters=Math.round(Math.hypot(p.x-q.x,p.z-q.z,core.floorY(p)-core.floorY(q)));
    const timer='◷ '+Math.ceil(q.bleed)+' с';
    const meter='<progress max="'+core.levels[g.d].save+'" value="'+q.bleed.toFixed(2)+'"></progress>';
    return '<div class="wound'+(compact?' compact':'')+'"><div class="ally"><i>✚</i>'+name+'<strong>'+meters+' м</strong>'+
      (compact?'<strong>'+timer+'</strong></div>'+meter:'</div><small>Осталось '+timer+meter+'</small>')+'</div>';
  }).join('');
  if($('team')._value!==html){$('team').innerHTML=html;$('team')._value=html;}
}
const objectives={
  key:'Найди ключ от охраны',door:'Открой дверь охраны',monitor:'Проверь монитор охраны',
  digits:'Найди цифры кода · J',fuses:'Собери остальные предохранители',
  code:'Введи код в щитовой',switches:'Введи порядок тумблеров в щитовой',exit:'Беги к выходу в вестибюле'
};
const nextTask=g=>objectives[core.goal(g)];
let pinUnlocked=false;
function objective(g){
  if(g.power)return nextTask(g);
  let task='Предохранители　'+g.count+' / '+g.needed+'　·　Цифры　'+g.found.length+' / 4\n'+nextTask(g);
  if(g.lightsOff&&core.stage(g)<4)task+='\nВосстанови свет в щитовой';
  return task;
}
function hud(g,p){
  showPing(network,performance.now());
  hudText('location',core.zone(p)+'   /   '+timeText(g.elapsed));
  hudText('task',objective(g));
  squad(g,p);
  meterValue('battery',p.energy);meterValue('stamina',p.stamina);
  hudText('batteryLabel','Фонарик '+(p.torch&&p.hidden<0&&p.cam<0?'':'выкл. ')+Math.ceil(p.energy)+'% · B '+core.amount(p,'cell')+'/'+core.levels[g.d].cells);
  const load=core.loadCount(p),capacity=core.capacity(g,p);
  hudText('bagLabel','Занято '+load+'/'+capacity+(core.hasSatchel(g,p)?' · ранец':''));
  $('bagLabel').classList.toggle('full',load>=capacity);
  const teammate=core.pushTarget(g,p);
  hudText('actions',[teammate?'Z · Толкнуть '+teammate.name:'',
    p.pulseReady>g.elapsed?'Вспышка '+Math.ceil(p.pulseReady-g.elapsed)+' с':'',
    p.equipped!=='ball'&&core.amount(p,'ball')?'T · Мяч':''].filter(Boolean).join('　'));
  const hint=$('leanHint');
  setHidden(hint,!core.nearCover(g,p)||pin!==null||keys.has('Tab')||keys.has('KeyJ')||!!findWheel.active());
  if(!hint.hidden){
    const text=Math.abs(p.lean)>.03?(p.lean<0?'‹  Наклон влево':'Наклон вправо  ›'):'Зажми колёсико · Выглянуть';
    if(hint.textContent!==text)hint.textContent=text;
    hint.classList.toggle('leaning',Math.abs(p.lean)>.03);
  }
  if(noticeItem&&p.equipped===noticeItem)noteTimer=0;
  setHidden($('notice'),performance.now()>noteTimer);
  setHidden($('starter'),g.mayhem||performance.now()-firstFrame>8500||!core.handsFree(p)||!!p.pig||!!p.equipped||keys.has('Tab')||pin!==null);
  const action=core.prompt(g,p);
  if(action?.kind!=='panel'||!['code','switches'].includes(core.goal(g)))pin=null;
  if(pin!==null&&pinUnlocked!==g.unlocked){pin='';pinUnlocked=g.unlocked;}
  setHidden($('pin'),pin===null);
  if(pin!==null){
    const count=g.unlocked?3:4;
    const text='<b>'+(g.unlocked?'ПОРЯДОК ТУМБЛЕРОВ':'КОД РУБИЛЬНИКА')+'</b><strong>'+pin.padEnd(count,'_')+'</strong>Цифры · Enter — подтвердить<br>Backspace — стереть　E — выйти';
    if($('pin')._value!==text)$('pin').innerHTML=$('pin')._value=text;
  }
  setHidden($('journal'),!keys.has('KeyJ')||pin!==null);
  drawInventory(g,p);
  if(!$('journal').hidden){
    const html=journalText(g,p);
    if($('journal')._value!==html){$('journal').innerHTML=html;$('journal')._value=html;$('journal').scrollTop=0;}
  }
  const swinging=action?.kind==='door'&&g.elapsed-g.swings[action.index]?.start<core.swingDuration;
  setHidden($('prompt'),p.hp==='up'&&(!action||pin!==null||swinging));
  if(action)hudText('prompt','E　'+action.label+(p.cam>=0?'　·　Пробел — сменить камеру':p.restore?' · '+Math.floor(50*p.restore)+'%':''));
  if(p.hp!=='up'){
    const status=p.hp==='down'?'Помощь нужна за '+Math.ceil(p.bleed)+' с':p.hp==='out'?'Ты снаружи':'Ты погиб';
    if(p.spirit)hudText('prompt',p.snow!=null?'Снеговик · WASD　 T · покинуть　 N · наблюдать':'Призрак · WASD　 Shift ↑　 Ctrl ↓　 N · наблюдать');
    else hudText('prompt',status+'　·　Наблюдение за '+viewTarget(g,p).name+'　·　Пробел'+(g.mayhem&&p.hp==='dead'?'　 N · стать призраком':''));
  }
}
function lookBy(horizontal,vertical){
  const p=myself();
  if(!p||p.hp!=='up'&&!p.spirit||p.cam>=0||pin!==null||gameState.intro||findWheel.active())return;
  if(p.hidden>=0){
    peekYaw=clamp(peekYaw+horizontal*.42,-.19,.19);
    peekPitch=clamp(peekPitch+vertical*.29,-.057,.057);
  }else{
    yaw+=horizontal;pitch=clamp(pitch+vertical,-1.31,1.31);
  }
}
function movementInput(){
  const key=k=>Number(pin===null&&keys.has(k));
  const braced=key('AltLeft')||key('AltRight')||key('MiddleMouse');
  const side=key('KeyD')-key('KeyA')||(key('PeekRight')-key('PeekLeft'));
  return [key('KeyW')-key('KeyS')+key('ArrowUp')-key('ArrowDown'),side,yaw,pitch,
    key('ShiftLeft')||key('ShiftRight'),key('ControlLeft')||key('ControlRight')||key('KeyC'),key('KeyE'),braced];
}
function renderRound(g,dt,t){
  const now=performance.now();
  if(network)updateJumps(network,g,now);
  const p=myself();
  if(network)for(const q of g.players)if(q!==p)core.easeLean(g,q,q.targetLean??q.lean,dt);
  const active=playing();
  const viewer=viewTarget(g,p);
  const pose=(network&&spectatorPose(network,g,viewer===p&&p.riding==null?null:viewer,now))||viewer;
  lockerLens(viewer.hidden);
  if(active){
    const key=k=>Number(pin===null&&keys.has(k));
    lookBy((key('ArrowLeft')-key('ArrowRight'))*dt*1.88,(key('PageUp')-key('PageDown'))*dt);
    if(g.mayhem&&keys.has('MouseFire')){
      if(!p.gun||!core.handsFree(p)||keys.has('KeyJ')||keys.has('Tab')||pin!==null||findWheel.active())releaseFire();
      else if(now>=nextBurst){command('burst');nextBurst=now+145;}
    }
    const input=movementInput();
    for(let time=dt;time>.0001;time-=.05){
      const seconds=Math.min(.05,time);
      if(p.hp==='up'||p.spirit)predict(g,p,input,seconds);
      if(!network)core.step(g,seconds);
    }
    haunt(g,p);
    mixAudio(g,p);
  }
  handleEvents(g);
  const surveillance=viewer.cam>=0;
  const hiding=viewer.hidden>=0;
  setHidden($('camView'),!surveillance||!active);
  const fault=staticAt>0&&g.elapsed>=staticAt&&g.elapsed<staticAt+1.6;
  $('camView').classList.toggle('fault',fault&&options.flicker);
  if(surveillance){
    const [x,y,z,angle]=fixedCams[viewer.cam];
    camera.position.set(x,y,z);camera.rotation.set(-.238,angle,0,'YXZ');
    $('camView').firstElementChild.textContent=(fault?'СБОЙ ЗАПИСИ':'КАМЕРА 0'+(viewer.cam+1))+
      (viewer===p?'\nГромкоговоритель · 1 Спортзал / 2 Библиотека':'')+(g.sequence?'\nТУМБЛЕРЫ  '+g.sequence.split('').join(' → '):'');
    if(cameraShock){
      cameraShock=false;ghostAt(x-1.42*Math.sin(angle),z-1.42*Math.cos(angle),1.2);
    }
  }else if(hiding){
    const eye=lockerView(viewer,peekYaw,peekPitch);
    camera.position.set(eye.x,eye.y,eye.z);
    camera.rotation.set(eye.pitch,eye.yaw,0,'YXZ');
    bob=0;
  }else{
    bob+=((viewer.moving>0&&!viewer.jump?1:0)-bob)*Math.min(1,dt*14);
    walking=pose.steps*2.41;
    const height=core.floorY(pose)+(viewer.riding!=null?1.985:1.595-.545*(pose.duck??Number(viewer.crouch)));
    const wobble=core.stumble(viewer,g.elapsed);
    const eye=core.eyes(g,pose);
    camera.position.set(eye.x,height-.18*eye.lean**2+.13*wobble+.034*Math.sin(walking)*bob+core.jumpHeight(viewer.jump),eye.z);
    camera.rotation.set(viewer===p?pitch:pose.pitch,viewer===p?yaw:pose.yaw,.071*wobble*(viewer.shove?.side||0)-.245*eye.lean,'YXZ');
  }
  if(viewer.spirit)camera.position.y=core.floorY(viewer)+(viewer.snow!=null?1.31:viewer.altitude??1.6);
  const held=viewer.captive==='hold'&&g.zasvet,stun=Math.max(0,(viewer.stunUntil||0)-g.elapsed);
  if(held){
    const progress=clamp((g.elapsed-held.since)/.27,0,1);
    const lift=progress*progress*(3-2*progress);
    camera.position.y+=.16*lift;
    // Keep the lenses in frame while the attacking head rises from knee level.
    const facing=Math.atan2(viewer.x-held.x,viewer.z-held.z);
    const aim=Math.atan2(.735+.745*lift+core.floorY(held)-camera.position.y,Math.max(.34,dist(viewer,held)-.424+.072*lift));
    camera.rotation.set(aim,facing,.14*lift,'YXZ');
  }else if(viewer.flight){
    const f=viewer.flight,k=clamp((g.elapsed-f.at)/f.duration,0,1);
    camera.position.y+=.14+.41*Math.sin(k*PI);
    camera.rotation.set(.16*Math.sin(k*PI),Math.atan2(f.to.x-f.x,f.to.z-f.z),-.62*k,'YXZ');
  }else if(stun){
    const k=clamp(stun/1.52,0,1);
    camera.position.y-=1.17*k;
    camera.rotation.z=-k*(1.07+.026*Math.sin(10*t));
  }
  canvas.classList.toggle('dazed',!!stun);
  const showTorch=viewer.torch&&!surveillance&&!hiding&&viewer.hp==='up';
  const weak=options.flicker&&viewer.energy<15&&Math.sin(g.elapsed*2.15)>.87&&Math.sin(g.elapsed*17)>0;
  light.value=core.handsFree(viewer)&&viewer.pulseUntil>g.elapsed?3.5:showTorch?(weak?.19:1):0;
  lamp.visible=!surveillance&&!hiding&&!viewer.captive&&!stun&&!viewer.spirit;
  beamGlow.visible=lens.visible=showTorch;
  const aspect=clamp(camera.aspect,.5,1.3);
  lamp.position.x=.323*(aspect/1.3)**.5+Math.cos(walking*.5)*.012*bob;
  lamp.position.y=-.255*Math.min(1.38,1.3/aspect)+.0035*Math.sin(t*1.7)+.008*bob*Math.sin(walking);
  lamp.rotation.y=.215;
  environment(g,t,dt);
  renderActors(g,p,viewer,dt,t);
  teamLight.update(g,viewer,dt,options.flicker);
  pigToy.render(g,p,viewer,t,dt,active&&!viewer.captive&&!stun);
  inventoryView.hand(viewer,t,dt,active&&!g.end&&pin===null&&!viewer.captive&&!stun,g);
  if(active&&!g.end)hud(g,p);
  if(g.mayhem&&!g.end)drawBattle(g,viewer,t,active);
  else clearBattle();
}

const background=core.start([]);
const titleFace={x:-25.6,z:-16.79,mode:2};
background.enemies=[titleFace];
background.items.forEach(o=>o.taken=true);
function menuScene(t,dt){
  canvas.classList.remove('dazed');
  lockerLens(-1);
  camera.position.set(-17.8+.23*Math.sin(t*.23),1.49,-16);
  camera.rotation.set(-.067+.012*Math.sin(.53*t),PI/2+(winter.art ? .225 : .18)+.042*Math.cos(t*.17),0,'YXZ');
  titleFace.x=winter.art?-21.74+.28*Math.sin(.36*t):-23.63+.84*Math.sin(.36*t);
  titleFace.mode=Math.sin(t*.45)>.76?2:0;
  titleFace.z=-16.92-.07*Math.sin(t);
  light.value=.58;lamp.visible=false;flashFace.visible=false;
  environment(background,t,dt);
  renderActors(background,null,null,dt,t);
  hudText('clock','23:47:'+String(Math.floor(t)%60).padStart(2,'0'));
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
        if(network){queue.push([++inputNumber,'skip']);wakeRoom(network);}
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
  if(screenName==='result'||screenName==='credits')return true;
  if(!g.end)return false;
  handleEvents(g);
  if(!deadAt){
    pigToy.stop();canvas.classList.remove('dazed');
    clearTimeout(lockTimer);lockTimer=null;
    deadAt=performance.now()+(g.end==='won'?350:980);
    screenName='ending';screenEl.hidden=true;
    $('skip').hidden=$('hud').hidden=$('camView').hidden=true;
    keys.clear();lockerLens(-1);
    if(mouseLocked())document.exitPointerLock();
  }
  const elapsed=(performance.now()-deadAt)/1000;
  if(elapsed<0)return false;
  if(elapsed>=16){credits.begin();return true;}
  expression.smile.value=0;
  renderCinema(g,g.ending,elapsed);
  return true;
}

let last=performance.now(),stamp=last,frames=0;
function frame(now) {
  winter.tick();
  if(!network&&gameState?.mayhem&&!winter.art)core.combat.end(gameState);
  if(!gameState?.mayhem||gameState.end||gameState.intro)clearBattle();
  teamLight.count.value=0;
  const dt=clamp((now-last)/1000,0,.2);last=now;total+=dt;
  if(!gameState||!cinematicFrame(gameState,dt)){
    if(gameState)renderRound(gameState,dt,total);else menuScene(total,dt);
    renderer.render(scene,camera);
  }
  frames++;
  if(now-stamp>1050){
    const value=Math.round(frames*1000/(now-stamp));
    hudText('fps',value+' FPS');
    autoQuality(value,now-stamp);
    frames=0;stamp=now;
  }
  if(!document.body.dataset.ready)document.body.dataset.ready='true';
  requestAnimationFrame(frame);
}
let nextBurst=0;
function beginFire(){
  if(!myself()?.gun||!core.handsFree(myself())||keys.has('Tab')||keys.has('MouseFire'))return;
  keys.add('MouseFire');nextBurst=performance.now()+136;command('fire');
}
function releaseFire(){
  if(keys.delete('MouseFire')&&gameState?.mayhem)command('cease');
}
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.target.tagName==='INPUT')return;
  if(e.altKey){
    if(!playing()||!['AltLeft','AltRight','KeyA','KeyD'].includes(e.code))return;
    e.preventDefault();
  }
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
  if(e.repeat)return;
  if(e.code==='KeyJ')findWheel.cancel();
  if(findWheel.active()&&/^(?:Digit|Numpad|Key[EQXGTIBRUZK]|Space)/.test(e.code))return;
  keys.add(e.code);
  const number=/^(?:Digit|Numpad)([0-9])$/.exec(e.code);
  if(number){
    const n=number[1];
    if(myself().cam<0&&n==='8')findWheel.begin(e.code);
    else if(myself().cam<0)command('slot'+n);
    else if(n==='1'||n==='2')command(n==='1'?'west':'east');
    return;
  }
  switch(e.code){
    case 'Enter':if(gameState.mayhem&&!mouseLocked()&&!keys.has('KeyJ')&&!findWheel.active())beginFire();break;
    case 'KeyL':if(gameState.mayhem&&myself().pigForm)command('dismount');break;
    case 'KeyN':if(gameState.mayhem&&myself().hp==='dead')command('spirit');break;
    case 'KeyK':if(gameState.mayhem&&!keys.has('KeyJ'))command('gun');break;
    case 'KeyU':if(!keys.has('KeyJ'))command('unpack');break;
    case 'KeyX':if(!keys.has('KeyJ'))command('drop');break;
    case 'KeyE':command('use');break;
    case 'KeyF':command('flash');break;
    case 'KeyB':command('cell');break;
    case 'KeyQ':if(!keys.has('KeyJ'))command('throw');break;
    case 'KeyZ':if(!keys.has('KeyJ'))command('push');break;
    case 'KeyG':if(myself().pig&&!keys.has('KeyJ'))command('pocket');break;
    case 'KeyI':if(myself().pig?.out&&!keys.has('KeyJ'))command('inspect');break;
    case 'KeyT':if(!keys.has('KeyJ'))command('ball');break;
    case 'KeyR':
      if(!keys.has('KeyJ')){
        if(myself().spirit)command('squeeze');
        else if(myself().gun)command('reload');
        else if(myself().equipped==='ball')command('shoot');
        else if(myself().pig?.out)command('squeeze');
      }
      break;
    case 'Space':
      if(myself().riding!=null)command('dismount');
      else if(myself().spirit)command('spirit');
      else if(myself().hp!=='up')watch++;
      else command(myself().cam>=0?'next':'jump');
      break;
    case 'KeyH':hiddenUI=!hiddenUI;$('hud').hidden=hiddenUI;break;
    case 'KeyP':pause();break;
  }
});
window.addEventListener('keyup',e=>{
  keys.delete(e.code);
  if(e.code==='Enter'&&!mouseLocked())releaseFire();
  findWheel.release(e.code);
  if(e.code==='Space')skipHold=0;
});
function loseFocus(){
  releaseFire();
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
window.addEventListener('mouseup',e=>{
  if(e.button===0)releaseFire();
  if(e.button===1){keys.delete('MiddleMouse');keys.delete('PeekLeft');keys.delete('PeekRight');}
});
canvas.addEventListener('auxclick',e=>{if(e.button===1&&playing())e.preventDefault();});
canvas.addEventListener('mousedown',e=>{
  if(findWheel.active()){e.preventDefault();return;}
  if(e.button===1&&playing()&&pin===null){
    e.preventDefault();
    keys.add('MiddleMouse');
    const side=core.peekSide(gameState,myself());
    if(side)keys.add(side<0?'PeekLeft':'PeekRight');
    return;
  }
  if(e.button===2&&playing()&&mouseLocked()&&pin===null)command('pulse');
  if(e.button===0&&playing()&&mouseLocked()&&pin===null&&!keys.has('KeyJ')){
    if(myself().gun){beginFire();return;}
    const action={pig:'squeeze',prop:'throw',cell:'cell',ball:'shoot'}[myself().equipped];
    if(action)command(action);
  }
});
canvas.addEventListener('mousemove',e=>{
  if(!mouseLocked()||!playing())return;
  if(findWheel.move(e.movementX,e.movementY))return;
  const speed=.00052+options.sensitivity*.000043;
  lookBy(-e.movementX*speed,-e.movementY*speed);
});
window.addEventListener('wheel',e=>{
  if(playing()&&keys.has('KeyJ'))$('journal').scrollTop+=e.deltaY;
  else if(playing())findWheel.scroll(e.deltaY);
});
window.addEventListener('resize',resize);
resize();home();
if(location.hash.length===7&&location.protocol!=='file:')online();
requestAnimationFrame(frame);
