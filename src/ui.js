const $=id=>document.getElementById(id);
const screenEl=$('screen'),panelEl=$('panel');
const prefs={sensitivity:50,volume:54,fov:68,quality:'auto',name:'',color:0,flicker:true,d:1,alt:false,locks:false};
let options={...prefs};
try{Object.assign(options,JSON.parse(localStorage.getItem('school-v1')||'{}'));}catch{}
const keys=new Set();
let gameState=null,myId=1,screenName='main',network=null,lastEvent=0,deadAt=0;
let yaw=0,pitch=0,low=false,hiddenUI=false,watch=0,walking=0,bob=0,total=0;
let lockerIndex=-1,peekYaw=0,peekPitch=0;
let noteTimer=0,scareTimer=0,firstFrame=0,failures=0;
let nextScare=14,illusion=null,blackout=0,cameraShock=false;
let queue=[],inputNumber=0,packetTimer=0,activeController=null;
let introAt=0,staticAt=0,lockTimer=null,skipHold=0,skipSent=false,pin=null;
function resetOverlays(){
  $('skip').hidden=$('journal').hidden=$('pin').hidden=true;
  pin=null;skipHold=0;
  if(typeof clearCinema==='function')clearCinema();
}
const mouseLocked=()=>document.pointerLockElement===canvas;
const myself=()=>gameState?.players.find(p=>p.id===myId);
const playing=()=>gameState&&screenName==='play'&&!gameState.end;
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
function resize(){
  const w=Math.max(innerWidth,1),h=Math.max(innerHeight,1);
  camera.aspect=w/h;
  setLens();
  const cap=options.quality==='eco'||low?325000:options.quality==='high'?2100000:1160000;
  renderer.setPixelRatio(Math.min(Math.max(1,devicePixelRatio),Math.sqrt(cap/(w*h))));
  renderer.setSize(w,h,false);motes.visible=cap>340000;
}
function apply(){
  if(master)master.gain.setTargetAtTime(options.volume/100,ctx.currentTime,.015);
  save();resize();
}
function showNotice(message,duration=3.1){
  $('notice').textContent=message;
  $('notice').hidden=false;noteTimer=performance.now()+duration*1000;
}
function status(message){if($('status'))$('status').textContent=message;}
function button(action,title,primary=false){
  return '<button data-do="'+action+'" class="'+(primary?'primary':'')+'">'+title+'</button>';
}
const tag=text=>'<div class="tag">'+text+'</div>';
function display(mode,html){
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
  display('main',tag('Школа закрыта с 1998 года')+'<h1>ОН ИДЁТ</h1>'+
    '<p>С телефона отца пришло сообщение.<br>Он просит подвезти его и какого-то мальчика.</p><nav>'+
    button('solo','Одиночная игра',true)+button('online','Сетевая игра')+button('settings','Настройки')+
    fullscreenButton()+'</nav>');
}
function rulesForm(settings,canEdit=true){
  const disabled=canEdit?'':' disabled';
  return '<label class="formrow">Сложность<select id="difficulty"'+disabled+'>'+
    core.levels.map((o,i)=>'<option value="'+i+'"'+(settings.d===i?' selected':'')+'>'+o.title+'</option>').join('')+
    '</select></label><div class="foot" id="difficultyHelp"></div>'+
    '<label class="formrow">Маршрут<select id="route"'+disabled+'><option value="0">Предохранители</option>'+
    '<option value="1"'+(settings.alt?' selected':'')+'>Код и рубильники</option></select></label><div class="foot" id="routeHelp"></div>'+
    '<label class="formrow">Замки и болторез<input type="checkbox" id="locks"'+disabled+(settings.locks?' checked':'')+'></label>';
}
function setRules(){
  const update=changed=>{
    const d=+$('difficulty').value,alt=$('route').value==='1',locks=$('locks').checked;
    const level=core.levels[d];
    $('difficultyHelp').textContent=['Шаги слышны всегда, без рывков.','Равиль может поджидать за углом.','Засады и короткие рывки.','В финале Равиль быстрее бегущего игрока.'][d]+
      ' Фонарик '+timeText(level.charge)+(network?' · На спасение '+level.save+' с':'');
    $('routeHelp').textContent=alt?'Найди ключ от охраны, 3 предохранителя и 4 цифры. На мониторе есть порядок тумблеров.':
      'Обыщи ящики, собери 5 предохранителей и включи рубильник в щитовой. Выход в вестибюле.';
    if(!changed)return;
    if(network)network.pendingSettings={d,alt,locks};
    else {Object.assign(options,{d,alt,locks});save();}
  };
  $('locks').onchange=$('route').onchange=$('difficulty').onchange=()=>update(true);
  update(false);
}
function howTo(){
  display('story',tag('23:47　 /　 Ночная смена')+
    '<h2>За мной приехали</h2>'+rulesForm(options)+
    '<p class="foot">Слушай шаги. Если Равиль видел, как ты спрятался в шкафу, он откроет дверцу. Брось банку на Q, чтобы отвлечь его.</p>'+
    '<nav>'+button('begin','Войти в школу',true)+button('main','Назад')+'</nav>');
  setRules();
}
function pause(){
  if(!playing()&&screenName!=='capture')return;
  display('pause',tag(network?'Сетевой раунд продолжается':'Игра приостановлена')+'<h2>'+safeText(core.zone(myself()))+'</h2><nav>'+
      button('resume','Продолжить',true)+button('settings','Настройки и управление')+fullscreenButton()+
      (network?'':button('begin','Начать заново'))+button('main','В главное меню')+'</nav>');
}
function settings(){
  let html=tag('Настройки')+'<h2>Игра и звук</h2>';
  for(const [key,label,min,max] of [['sensitivity','Чувствительность',5,100],['volume','Звук',0,100],['fov','Поле зрения',52,94]]){
    html+='<label class="formrow">'+label+'<span><input type="range" min="'+min+'" max="'+max+'" id="'+key+'" value="'+options[key]+'"><output>'+options[key]+'</output></span></label>';
  }
  display('settings',html+'<label class="formrow">Графика<select id="quality"><option value="auto">Авто</option><option value="high">Высокая</option><option value="eco">Экономная</option></select></label>'+
    '<label class="formrow">Мерцание ламп<input type="checkbox" id="flicker"'+(options.flicker?' checked':'')+'></label>'+
    '<p class="foot">WASD — ходить · Мышь — осмотр · Shift — бег · Ctrl или C — присесть · Пробел — прыжок · F — фонарик · E — взаимодействие · Q — бросить банку · B — сменить батарейки · J — журнал · V — говорить · M — микрофон · ПКМ — вспышка · H — интерфейс · Esc — освободить мышь и открыть меню.</p>'+
    '<div class="inline">'+button('back','Готово',true)+fullscreenButton()+'</div>');
  $('quality').value=options.quality;
  $('flicker').onchange=e=>{options.flicker=e.target.checked;save();};
  voice.panel();
  for(const key of ['sensitivity','volume','fov','quality']){
    $(key).oninput=e=>{
      if(key==='quality'){options.quality=e.target.value;low=false;failures=0;}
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
    '<p class="foot">Ведущий выбирает маршрут и сложность. Пока идёт отсчёт, подойди к раненому и нажми E.</p>'+button('main','Назад'));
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
    '<p class="foot">После смены правил нужно подтвердить готовность заново. В игре голос слышат друзья и Равиль.</p>');
  setRules();voice.panel();
  if(host&&!ready)panelEl.querySelector('[data-do=start]').disabled=true;
}
function finishScreen(){
  const g=gameState;
  const escaped=g.players.filter(p=>p.hp==='out').length;
  const [title,story]={
    escape:['Побег','Вы все выбрались. Но кто пристегнулся на заднем сиденье?'],
    left:['Вы меня забыли','Кто-то так и остался у школьного окна.'],
    secret:['Последняя фотография','23:48. Стрелка сдвинулась. Больше никто не ждёт у сцены.'],
    lost:['Вечный урок','23:47. В журнале появились новые имена.']
  }[g.ending];
  const host=network?.members[0].id===myId;
  display('result',tag('Звонок окончен　 /　 '+timeText(g.elapsed))+'<h2>'+title+'</h2><p>'+story+'</p>'+
    '<div class="row">Предохранители <span>'+g.count+' из '+g.needed+'</span></div>'+
    '<div class="row">Спаслись <span>'+escaped+' из '+g.players.length+'</span></div>'+
    '<div class="row">Прочитано записок <span>'+myself().read.length+' из '+core.notes.length+'</span></div>'+
    '<div class="row">Фотографии <span>'+g.photos.length+' из 7</span></div>'+
    '<div class="row">Спасено друзей <span>'+myself().saves+'</span></div>'+
    '<div class="inline">'+(!network?button('solo','Сыграть снова',true):host?button('lobby','В лобби',true):'')+button('main','В меню')+'</div>'+
    (network&&!host?'<p class="foot">Ведущий может вернуть команду в лобби.</p>':''));
}
function startPlaying(){
  clearTimeout(lockTimer);lockTimer=null;
  screenName='play';screenEl.hidden=true;
  $('hud').hidden=hiddenUI;
  keys.clear();
  if(!firstFrame){
    firstFrame=performance.now();
    showNotice(gameState.alt?'Двери заперты. Найди ключ от охраны. Удерживай J для журнала.':'Двери заперты. Найди пять предохранителей.',5.7);
  }
}
function mousePrompt(failed=false){
  const supported=typeof canvas.requestPointerLock==='function';
  display('capture',tag(failed?'Браузер не захватил мышь':'Управление мышью')+
    (failed?'<p>Попробуй ещё раз или открой игру в отдельной вкладке Chrome или Firefox.</p>':'')+
    (supported?button('resume','Захватить мышь',true):'')+
    (failed?button('keyboard','Играть с клавиатурой',!supported):'')+
    '<div class="foot">'+(failed?'Обзор — ← → и Page Up / Page Down':'Кликни в любом месте для осмотра мышью')+'<br>Esc — освободить курсор и открыть меню</div>');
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
  enter(core.start([{id:1,name:options.name||'Игрок',color:options.color}],Math.random,{d:options.d,alt:options.alt,locks:options.locks,intro:true}));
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
    case 'main':disconnect();home();break;
    case 'solo':howTo();break;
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
      if(network)network.control=id;
      break;
    case 'copy':{
      const url=location.origin+location.pathname+'#'+network.code;
      try{await navigator.clipboard.writeText(url);status('Приглашение скопировано');}
      catch{window.prompt('Скопируй приглашение',url);}
      break;
    }
  }
};
