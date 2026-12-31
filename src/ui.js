const $=id=>document.getElementById(id);
function hudText(id,value){
  const el=$(id);
  if(el.textContent!==value)el.textContent=value;
}
function setHidden(el,value){
  if(el.hidden!==!!value)el.hidden=!!value;
}
function meterValue(id,value){
  const el=$(id),rounded=Math.round(value*10)/10;
  if(el.value!==rounded)el.value=rounded;
}
const screenEl=$('screen'),panelEl=$('panel');
const prefs={sensitivity:50,volume:54,fov:68,quality:'auto',name:'',color:0,flicker:true,music:true,d:1,locks:false};
let options={...prefs};
try{Object.assign(options,JSON.parse(localStorage.getItem('school-v1')||'{}'));}catch{}
options.glitch??=options.flicker!==false&&!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const keys=new Set();
let gameState=null,myId=1,screenName='main',network=null,lastEvent=0,deadAt=0;
let yaw=0,pitch=0,hiddenUI=false,watch=0,walking=0,bob=0,total=0;
let lockerIndex=-1,peekYaw=0,peekPitch=0;
let noteTimer=0,scareTimer=0,firstFrame=0;
let nextScare=14,illusion=null,blackout=0,cameraShock=false;
let queue=[],inputNumber=0,packetTimer=0,activeController=null;
let introAt=0,staticAt=0,lockTimer=null,skipHold=0,skipSent=false,pin=null;
function resetOverlays(){
  findWheel.cancel();
  if(typeof pigToy!=='undefined')pigToy.stop();
  if(typeof inventoryView!=='undefined')inventoryView.reset();
  $('skip').hidden=$('journal').hidden=$('pin').hidden=true;
  pin=null;skipHold=0;
  if(typeof clearCinema==='function')clearCinema();
}
const mouseLocked=()=>document.pointerLockElement===canvas;
const myself=()=>gameState?.players.find(p=>p.id===myId);
const playing=()=>gameState&&screenName==='play'&&!gameState.end;
// Keep the pointer locked. Only the selector receives mouse deltas during a hold.
const findWheel=(()=>{
  let hold=null;
  const allowed=p=>playing()&&p&&core.handsFree(p)&&pin===null&&!keys.has('KeyJ')&&
    !(p.pig&&gameState.elapsed-p.pig.at<core.pig.ready);
  function cancel(){
    hold=null;
    $('findWheel').hidden=true;
  }
  function begin(code){
    const p=myself();
    if(hold||!allowed(p))return;
    const current=p.inventory.findLast(o=>o.kind==='prop');
    if(!current){command('slot8');return;}
    hold={code,at:performance.now(),id:current.id,x:0,y:0};
  }
  function active(){
    if(!hold)return null;
    const p=myself();
    if(!allowed(p)||!p.inventory.some(o=>o.kind==='prop'&&o.id===hold.id)){
      cancel();return null;
    }
    return performance.now()-hold.at>=200?hold:null;
  }
  function release(code){
    if(code!==hold?.code)return;
    const selected=active();
    if(hold)command(selected?'find'+selected.id:'slot8');
    cancel();
  }
  function scroll(delta){
    const p=myself();
    if(!delta||!allowed(p))return;
    if(hold){
      const list=core.carriedFinds(p);
      if(!list.length){cancel();return;}
      const index=list.findIndex(o=>o.id===hold.id);
      hold.at=-Infinity;hold.x=hold.y=0;
      hold.id=list[(index+(delta>0?1:-1)+list.length)%list.length].id;
    }else if(p.equipped==='prop'&&core.amount(p,'prop')>1)command(delta>0?'nextFind':'prevFind');
  }
  function move(dx,dy){
    if(!active())return false;
    hold.x+=dx;hold.y+=dy;
    const r=Math.hypot(hold.x,hold.y);
    if(r>7){
      const i=(Math.round(Math.atan2(hold.x,-hold.y)*3/(2*Math.PI))+3)%3;
      const item=core.carriedFinds(myself())[i];
      if(item)hold.id=item.id;
      if(r>48){hold.x*=48/r;hold.y*=48/r;}
    }
    return true;
  }
  return {begin,release,scroll,move,active,cancel};
})();
const safeText=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function timeText(seconds){
  return Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
}
function save(){try{localStorage.setItem('school-v1',JSON.stringify(options));}catch{}}
function setLens(){
  const fov=lockerIndex<0?options.fov:58;
  camera.fov=Math.min(106,fov*Math.max(1,1.31/camera.aspect));
  camera.updateProjectionMatrix();
}
function lockerLens(index){
  if(index===lockerIndex)return;
  lockerIndex=index;peekYaw=peekPitch=0;
  $('veil').classList.toggle('inside',index>=0);
  setLens();
}
// Change only the 3D render target. The DOM HUD stays at full resolution.
const budgets=[1160000,620000,325000,220000];
let qualityStep=0,slowFrames=0,fastFrames=0;
function autoQuality(fps,interval){
  if(options.quality!=='auto'||screenName!=='play'||document.hidden||interval>2000){
    slowFrames=fastFrames=0;
    return;
  }
  // The software renderer already caps the first two levels at 262k pixels.
  const firstDrop=gl?1:2;
  slowFrames=fps<(qualityStep>=2?22:28)?slowFrames+1:0;
  fastFrames=fps>=54?fastFrames+1:0;
  if(qualityStep<budgets.length-1&&slowFrames>=(qualityStep>=2?3:2)){
    qualityStep=qualityStep?qualityStep+1:firstDrop;
  }else if(qualityStep&&fastFrames>=10){
    qualityStep=qualityStep===firstDrop?0:qualityStep-1;
  }else return;
  slowFrames=fastFrames=0;
  resize();
}
function resize(){
  const w=Math.max(innerWidth,1),h=Math.max(innerHeight,1);
  camera.aspect=w/h;
  setLens();
  const cap=options.quality==='eco'?325000:options.quality==='high'?2100000:budgets[qualityStep];
  const ratio=Math.min(Math.max(1,devicePixelRatio),Math.sqrt(cap/(w*h)));
  if(resize.w===w&&resize.h===h&&resize.ratio===ratio&&resize.cap===cap)return;
  Object.assign(resize,{w,h,ratio,cap});
  renderer.setPixelRatio(ratio);
  renderer.setSize(w,h,false);motes.visible=cap>340000;
}
function apply(){
  if(master)master.gain.setTargetAtTime(options.volume/100,ctx.currentTime,.015);
  save();resize();
}
let noticeItem=null;
function showNotice(message,duration=3.1,item=null){
  noticeItem=item;
  $('notice').textContent=message;
  $('notice').hidden=false;noteTimer=performance.now()+duration*1000;
}
function status(message){if($('status'))$('status').textContent=message;}
function button(action,title,primary=false){
  return '<button data-do="'+action+'" class="'+(primary?'primary':'')+'">'+title+'</button>';
}
const tag=text=>'<div class="tag">'+text+'</div>';
function display(mode,html){
  if(typeof credits!=='undefined'&&mode!=='credits'&&mode!=='result')credits.close();
  clearTimeout(lockTimer);lockTimer=null;
  screenName=mode;screenEl.hidden=false;
  screenEl.className=mode==='main'?'title':mode==='capture'?'capture':'';
  panelEl.innerHTML=html+'<div id="status" role="status"></div>';
  $('clock').hidden=mode!=='main';
  $('hud').hidden=$('camView').hidden=true;resetOverlays();
  keys.clear();
  if(mouseLocked())document.exitPointerLock();
}
const fullscreenButton=()=>button('full',document.fullscreenElement?'Выйти из полного экрана':'На весь экран');
function home(){
  gameState=null;illusion=null;blackout=0;watch=0;
  lockerLens(-1);
  $('panic').hidden=true;$('camView').hidden=true;
  display('main',tag('<span class="ordinary">Школа закрыта с 1998 года</span><span class="winterTitle">Последний утренник</span>')+'<h1>ОН ИДЁТ</h1>'+
    '<p>С телефона отца пришло сообщение.<br>Он просит подвезти его и какого-то мальчика.</p><nav>'+
    button('solo','Одиночная игра',true)+button('online','Сетевая игра')+button('settings','Настройки')+
    fullscreenButton()+'</nav>');
}
function rulesForm(settings,canEdit=true){
  const disabled=canEdit?'':' disabled';
  return '<label class="formrow">Сложность<select id="difficulty"'+disabled+'>'+
    core.levels.map((o,i)=>'<option value="'+i+'"'+(settings.d===i?' selected':'')+'>'+o.title+'</option>').join('')+
    '</select></label><div class="foot" id="difficultyHelp"></div>'+
    '<p class="foot">Собери пять предохранителей и четыре цифры кода. Открой комнату охраны и запомни порядок тумблеров на мониторе. Восстанови питание в щитовой и беги к выходу.</p>'+
    '<label class="formrow">Замки и болторез<input type="checkbox" id="locks"'+disabled+(settings.locks?' checked':'')+'></label>'+
    '<div class="chaosOption"><label class="formrow"><b>Новогоднее безумие</b>'+
    '<input type="checkbox" id="mayhem"'+disabled+(settings.mayhem?' checked':'')+'></label>'+
    '<div class="foot">100 HP, огонь по своим и охота за подарками. Равили возвращаются сильнее.</div>'+
    '<div class="foot loadout">ЛКМ · огонь　 R · перезарядка　 K · оружие<br>E · подарки, оружие и патроны　 N · призрак после гибели</div></div>';
}
function setRules(){
  const update=changed=>{
    const d=+$('difficulty').value,locks=$('locks').checked,mayhem=$('mayhem').checked===true;
    const level=core.levels[d];
    const group=core.roster(d,network?.members.length||1);
    $('difficultyHelp').textContent=group.ravils+(group.ravils===1?' Равиль':' Равиля')+(group.zasvet?' и Засвет':'')+'. '+['Шаги слышны всегда, без рывков.','Запоминают повторяющиеся маршруты.','Засвет слышит бег, замечает свет и нападает с потолка.','Равили делятся наблюдениями и в финале обгоняют бегущего игрока. Засвет слышит бег и ломает двери.'][d]+
      (group.zasvet&&network?' При захвате свети Засвету в очки. У тебя 2 секунды.':'')+
      ' Фонарик '+timeText(level.charge)+(network?' · На спасение '+level.save+' с':'')+
      ' · Мест '+level.capacity+' · Батарейки '+level.cells+' (+'+core.cellBoost+'%)';
    if(!changed)return;
    if(network)network.pendingSettings={d,locks,mayhem};
    else {Object.assign(options,{d,locks});save();}
  };
  $('mayhem').onchange=$('locks').onchange=$('difficulty').onchange=()=>update(true);
  update(false);
}
function howTo(){
  display('story',tag('23:47　 /　 Ночная смена')+
    '<h2>За мной приехали</h2>'+rulesForm(options)+
    '<p class="foot">Удерживай Tab для инвентаря. Выбери предмет цифрой, нажми E у замка или X, чтобы выбросить предмет. Равиль слышит звон металла.</p>'+
    '<nav>'+button('begin','Войти в школу',true)+button('main','Назад')+'</nav>');
  setRules();
}
// Read the actual round trip of gameplay requests. No extra ping packets.
function showPing(net,now){
  const el=$('ping');
  if(!net){
    if(!el.hidden)el.hidden=true;
    return;
  }
  if(!el.hidden&&now<net.nextPingDraw)return;
  el.hidden=false;
  net.nextPingDraw=now+200;
  const sample=net.timings?.at(-1);
  const stale=now-net.last>1500;
  const ms=sample?Math.round(sample.rtt):null;
  const label=stale?'Нет ответа':ms===null?'Пинг —':'Пинг '+ms+' мс';
  const level=stale?'bad':ms===null?'wait':ms<100?'good':ms<200?'slow':'bad';
  if(el.textContent!==label)el.textContent=label;
  if(el.dataset.level!==level)el.dataset.level=level;
}
function refreshConnection(){
  const el=$('roomLatency');
  if(!el||!network?.timings?.length)return;
  const {timings,ws}=network;
  const last=timings.at(-1),now=performance.now();
  const gap=Math.max(now-network.last,...timings.filter(t=>now-t.at<30000).map(t=>t.gap));
  el.textContent=(ws?.readyState===1?'WebSocket':'HTTP')+' · Ответ '+Math.round(last.rtt)+
    ' мс · Макс. пауза за 30 с '+Math.round(gap)+' мс';
}
function pause(){
  if(!playing()&&screenName!=='capture')return;
  if(keys.has('MouseFire'))releaseFire();
  if(network&&myself()?.lean&&playing()){
    predict(gameState,myself(),[0,0,yaw,pitch,0,0,0,0],.001);
    myself().lean=0;
  }
  display('pause',tag(network?'Сетевой раунд продолжается':'Игра приостановлена')+'<h2>'+safeText(core.zone(myself()))+'</h2><nav>'+
      button('resume','Продолжить',true)+button('settings','Настройки и управление')+fullscreenButton()+
      (network?'':button('begin','Начать заново'))+button('main','В главное меню')+'</nav>'+
      (network?'<div class="foot" id="roomLatency"></div>':''));
  if(network)refreshConnection();
}
function settings(){
  let html=tag('Настройки')+'<h2>Игра и звук</h2>';
  for(const [key,label,min,max] of [['sensitivity','Чувствительность',5,100],['volume','Звук',0,100],['fov','Поле зрения',52,94]]){
    html+='<label class="formrow">'+label+'<span><input type="range" min="'+min+'" max="'+max+'" id="'+key+'" value="'+options[key]+'"><output>'+options[key]+'</output></span></label>';
  }
  display('settings',html+'<label class="formrow">Графика<select id="quality"><option value="auto">Авто</option><option value="high">Высокая</option><option value="eco">Экономная</option></select></label>'+
    '<label class="formrow">Мерцание ламп<input type="checkbox" id="flicker"'+(options.flicker?' checked':'')+'></label>'+
    '<label class="formrow">Помехи на лицах врагов<input type="checkbox" id="glitch"'+(options.glitch?' checked':'')+'></label>'+
    '<p class="foot">Tab — инвентарь · 1–9 — достать · 0 — убрать · X — положить рядом · E — подобрать или применить у двери. Один школьный ранец на команду даёт владельцу два места. U — снять ранец.</p>'+
    '<p class="foot">Удерживай 8 и выбери находку мышью или колёсиком. Отпусти 8, чтобы взять её в руку. Колёсико меняет находки в руке. ЛКМ или Q — бросить. На E можно открыть кабинку и смыть воду. Шум отвлекает Равиля до начала погони.</p>'+
    '<p class="foot">У края стены зажми колёсико мыши, чтобы выглянуть. Для выбора стороны удерживай колёсико или Alt вместе с A / D. Равиль может заметить твою голову. Свинка · G — убрать или достать · I — рассмотреть · ЛКМ или R — сжать.</p>'+
    '<p class="foot">Мяч в спортзале · E — взять или поймать · ЛКМ или R — бросить · T — убрать или достать. Золотой прицел помогает попасть в кольцо. Равиль слышит отскоки.</p>'+
    '<p class="foot">WASD — ходить · Мышь — осмотр · Shift — бег · Ctrl или C — присесть · Пробел — прыжок · F — фонарик · E — взаимодействие · Q — бросить предмет из руки · Z — толкнуть напарника · B — сменить батарейки · J — журнал · V — говорить · M — микрофон · ПКМ — вспышка · H — интерфейс · Esc — освободить мышь и открыть меню.</p>'+
    '<div class="inline">'+button('back','Готово',true)+fullscreenButton()+'</div>');
  $('quality').value=options.quality;
  for(const key of ['flicker','glitch'])$(key).onchange=e=>{options[key]=e.target.checked;save();};
  voice.panel();
  for(const key of ['sensitivity','volume','fov','quality']){
    $(key).oninput=e=>{
      if(key==='quality'){options.quality=e.target.value;qualityStep=slowFrames=fastFrames=0;}
      else {options[key]=+e.target.value;e.target.nextSibling.value=e.target.value;}
      apply();
    };
  }
}
function online(){
  if(location.protocol==='file:'||location.hostname.endsWith('.github.io')){
    display('online',tag('Совместная игра')+'<h2>Сетевая игра</h2><p>Выберите с друзьями один сервер. Код комнаты работает только на том сервере, где её создали.</p><nav>'+
      button('hosted','Играть на сервере в Москве',true)+button('backup','Запасной сервер')+button('main','Назад')+'</nav>');
    return;
  }
  display('online',tag('До пяти игроков')+'<h2>Сетевая игра</h2>'+
    '<label class="formrow">Никнейм<input id="name" type="text" maxlength="16" placeholder="Игрок"></label>'+
    '<label class="formrow">Рюкзак<select id="color">'+['Жёлтый','Красный','Зелёный','Синий','Фиолетовый'].map((v,i)=>'<option value="'+i+'">'+core.symbols[i]+'　'+v+'</option>').join('')+'</select></label>'+
    '<div class="inline">'+button('create','Создать комнату',true)+'</div><div class="inline"><input id="code" type="text" maxlength="6" placeholder="Код комнаты">'+button('join','Войти')+'</div>'+
    '<p class="foot">Ведущий выбирает сложность и дополнительные замки. Пока идёт отсчёт, подойди к раненому и нажми E.</p>'+button('main','Назад'));
  $('name').value=options.name;$('color').value=options.color;
  $('code').value=location.hash.slice(1,7).toUpperCase();
}
let lastLobby='';
function lobby(){
  const net=network,mine=net.members.find(m=>m.id===myId);
  const host=net.members[0].id===myId;
  const ready=net.members.slice(1).every(p=>p.ready);
  const signature=JSON.stringify([net.members,net.settings,net.version]);
  if(lastLobby===signature&&screenName==='lobby')return;
  lastLobby=signature;
  display('lobby',tag('Код комнаты　 /　 '+net.members.length+' из 5')+
    '<div class="code">'+net.code+'</div>'+net.members.map((p,i)=>
      '<div class="row"><b data-voice-id="'+p.id+'" style="color:'+core.palette[p.color]+'">'+core.symbols[p.color]+'　'+safeText(p.name)+(p.id===myId?' (ты)':'')+'</b><span>'+(!i?'Ведущий':p.ready?'Готов':'В ожидании')+'</span></div>').join('')+
    rulesForm(net.pendingSettings||net.settings,host)+
    '<div class="inline">'+(host?button('start','Начать игру',true):button('ready',mine.ready?'Отменить готовность':'Я готов',true))+
    button('copy','Пригласить')+button('main','Выйти')+'</div>'+
    '<p class="foot">После смены правил подтверди готовность заново. Зажми колёсико у края стены, чтобы выглянуть. Сторону выбирай клавишами A / D. Голос слышат друзья и Равиль.</p>');
  setRules();voice.panel();
  if(host&&!ready)panelEl.querySelector('[data-do=start]').disabled=true;
}
function resultMarkup(){
  const g=gameState;
  const escaped=g.players.filter(p=>p.hp==='out').length;
  const [title,story]={
    escape:['Побег','Вы все выбрались. Но кто пристегнулся на заднем сиденье?'],
    left:['Вы меня забыли','Кто-то так и остался у школьного окна.'],
    secret:['Последняя фотография','23:48. Стрелка сдвинулась. Больше никто не ждёт у сцены.'],
    lost:['Вечный урок','23:47. В журнале появились новые имена.']
  }[g.ending];
  return tag('Звонок окончен　 /　 '+timeText(g.elapsed))+'<h2>'+title+'</h2><p>'+story+'</p>'+
    '<div class="row">Предохранители <span>'+g.count+' из '+g.needed+'</span></div>'+
    '<div class="row">Цифры кода <span>'+g.found.length+' из '+g.clues.length+'</span></div>'+
    '<div class="row">Спаслись <span>'+escaped+' из '+g.players.length+'</span></div>'+
    '<div class="row">Прочитано записок <span>'+myself().read.length+' из '+core.notes.length+'</span></div>'+
    '<div class="row">Фотографии <span>'+g.photos.length+' из 7</span></div>'+
    '<div class="row">Спасено друзей <span>'+myself().saves+'</span></div>'+
    (g.mayhem?'<div class="row">Побеждено монстров <span>'+myself().frags+'</span></div>':'')+
    (g.awards?.length?'<section class="prizes"><h3>Новогодние номинации</h3>'+g.awards.map(a=>{
      const q=g.players.find(p=>p.id===a.id);
      return '<div class="row"><b>'+safeText(a.name)+'</b><span>'+safeText(q?.name||'Игрок')+' · '+safeText(a.value)+'</span></div>';
    }).join('')+'</section>':'')+habitSummary(g,myself());
}
function startPlaying(){
  clearTimeout(lockTimer);lockTimer=null;
  screenName='play';screenEl.hidden=true;
  $('hud').hidden=hiddenUI;
  keys.clear();
  if(!firstFrame){
    firstFrame=performance.now();
    if(gameState.mayhem)showNotice('Огонь по своим включён. Ищи зелёные ящики с патронами. Удерживай ЛКМ для очереди.',4.2);
    else showNotice('Двери заперты. Ищи ключ от охраны, предохранители и цифры кода. Удерживай J для журнала.',5.7);
  }
}
function mousePrompt(failed=false){
  const supported=typeof canvas.requestPointerLock==='function';
  display('capture',tag(failed?'Браузер не захватил мышь':'Управление мышью')+
    (failed?'<p>Попробуй ещё раз или открой игру в отдельной вкладке Chrome или Firefox.</p>':'')+
    (supported?button('resume','Захватить мышь',true):'')+
    (failed?button('keyboard','Играть с клавиатурой',!supported):'')+
    '<div class="foot">'+(failed?'Обзор — ← → и Page Up / Page Down'+(gameState?.mayhem?' · Enter — огонь':''):'Кликни в любом месте для осмотра мышью')+'<br>Esc — освободить курсор и открыть меню</div>');
}
function mouseFailed(){
  if(screenName==='capture'&&lockTimer!==null&&!mouseLocked())mousePrompt(true);
}
function resume(fromServer=false){
  if(!gameState||gameState.end||lockTimer!==null)return;
  keys.clear();
  if(mouseLocked()){startPlaying();return;}
  if(typeof canvas.requestPointerLock!=='function'){mousePrompt(true);return;}
  // A guest can receive the start packet long after their last click.
  if(fromServer&&(!document.hasFocus()||!navigator.userActivation?.isActive)){
    mousePrompt();return;
  }
  screenName='capture';
  const attempt=lockTimer=setTimeout(mouseFailed,3500);
  try{
    canvas.requestPointerLock()?.catch(()=>{if(lockTimer===attempt)mouseFailed();});
  }catch{mouseFailed();}
}
function enter(g){
  if(typeof credits!=='undefined')credits.close();
  if(typeof pigToy!=='undefined')pigToy.reset();
  $('ping').hidden=true;
  gameState=g;lastEvent=0;watch=0;hiddenUI=false;queue=[];inputNumber=0;
  deadAt=0;noteTimer=0;nextScare=14;illusion=null;blackout=0;cameraShock=false;resetMix();
  firstFrame=0;walking=bob=0;
  yaw=myself().yaw;pitch=myself().pitch;
  $('panic').hidden=true;$('notice').hidden=true;
  skipHold=0;skipSent=false;pin=null;keys.clear();
  staticAt=0;
  if(g.intro){
    introAt=performance.now();screenName='intro';screenEl.hidden=true;$('clock').hidden=true;$('hud').hidden=true;
  }else resume(!!network);
}
function startSolo(){
  myId=1;
  const mayhem=gameState?.mayhem===true||$('mayhem')?.checked===true;
  enter(core.start([{id:1,name:options.name||'Игрок',color:options.color}],Math.random,{d:options.d,locks:options.locks,mayhem,intro:true},mayhem?winter.now():Date.now()));
}
async function fullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch{status('Полный экран недоступен в этом окне. В браузере нажми F11.');}
}
document.addEventListener('fullscreenchange',()=>{
  const b=panelEl.querySelector('[data-do=full]');
  if(b)b.textContent=document.fullscreenElement?'Выйти из полного экрана':'На весь экран';
  resize();
});
screenEl.onclick=async e=>{
  const id=e.target.dataset.do||(screenName==='capture'?'resume':'');
  if(!id)return;
  unlockAudio();
  switch(id){
    case 'results':credits.skip();break;
    case 'music':credits.toggle();break;
    case 'main':disconnect();home();break;
    case 'solo':gameState=null;howTo();break;
    case 'online':online();break;
    case 'hosted':case 'backup':{
      const base=id==='hosted'?'https://on-idet-thisaster.msk1.amvera.tech/':'https://on-idet-school-2347.upbeat-sage-8741.chatgpt.site/';
      location.href=base+(/^#[A-Z2-9]{6}$/i.test(location.hash)?location.hash:'');
      break;
    }
    case 'settings':settings();break;
    case 'full':fullscreen();break;
    case 'back':if(gameState){screenName='play';pause();}else home();break;
    case 'resume':resume();break;
    case 'keyboard':startPlaying();break;
    case 'begin':startSolo();break;
    case 'create':case 'join':connect(id);break;
    case 'ready':case 'start':case 'lobby':
      if(network){network.control=id;wakeRoom(network);}
      break;
    case 'copy':{
      const url=location.origin+location.pathname+'#'+network.code;
      try{await navigator.clipboard.writeText(url);status('Приглашение скопировано');}
      catch{window.prompt('Скопируй приглашение',url);}
      break;
    }
  }
};
