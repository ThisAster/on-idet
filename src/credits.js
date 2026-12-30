function habitSummary(g,p){
  const report=g.results?.[p.id];
  if(!g.d||!report)return '';
  const row=(text,value)=>'<div class="row">'+text+'<span>'+value+'</span></div>';
  if(!report.known)return '<div class="habitTitle">Тебя так и не раскусили</div>';
  const enemy=report.glass&&!report.ravil?'Засвет':'Равиль';
  let text='<div class="habitTitle">'+enemy+' изучил твои привычки</div>';
  const i=report.locker;
  if(i!=null){
    const locker=core.lockers[i];
    const label=['Левый','Средний','Правый'][i-5];
    text+=row('Любимое укрытие',label?label+' шкаф в гардеробе':'Шкаф · '+core.zone(locker));
  }
  text+=row('Предсказано маршрутов',report.routes)+row('Успешных перехватов',report.intercepts);
  if(g.d>=2){
    const n=report.dodges;
    text+=row('Засвет предугадал уклонение',n+(n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?' раза':' раз'));
  }
  return text;
}

// The room only fixes the ending. The clock, mute setting and skip belong
// to this device. A roster update must never start another copy of the song.
const credits=(()=>{
  let current=null;
  function controls(){
    const view=current,area=$('creditControls');
    if(!view||!area)return;
    const host=network?.members[0]?.id===myId,credit=screenName==='credits';
    const music=view.track.ended?'':button('music',options.music&&!view.blocked?'Выключить музыку':'Включить музыку');
    const again=!network?button('solo','Сыграть снова',!credit):host?button('lobby','Вернуться в лобби',!credit):'';
    area.innerHTML='<div class="creditActions">'+music+(credit?button('results','К результатам',true):'')+
      again+button('main','В меню')+'</div>'+
      (network&&!host?'<div class="creditHint">Ведущий может вернуть команду в лобби.</div>':'');
    const warning=$('creditWarning');
    if(warning)warning.textContent=!view.blocked||!options.music?'':view.track.error?'Не удалось загрузить музыку.':'Нажми «Включить музыку», чтобы запустить запись.';
  }
  function play(){
    const view=current;
    if(!view||!view.started||!options.music||view.track.ended||!view.track.paused)return;
    const track=view.track;
    track.volume=clamp(options.volume/100,0,1);
    view.blocked=false;
    const attempt=++view.attempt;
    track.play().catch(()=>{
      if(current===view&&view.attempt===attempt&&options.music){
        view.blocked=true;controls();
      }
    });
  }
  function toggle(){
    if(!current)return;
    options.music=!options.music||current.blocked;
    save();
    if(options.music){current.blocked=false;play();}
    else{current.attempt++;current.track.pause();}
    controls();
  }
  function close(){
    const view=current;
    if(!view)return;
    current=null;clearTimeout(view.timer);
    const track=view.track;
    track.onended=track.onerror=null;
    track.pause();track.removeAttribute('src');track.load();
    if(air)air.gain.setTargetAtTime(.19,ctx.currentTime,.12);
  }
  function results(){
    if(!current)return;
    clearTimeout(current.timer);
    screenName='result';screenEl.className='outcome';
    $('director').hidden=true;
    $('report').hidden=false;
    controls();
  }
  function skip(){
    if(!current||screenName!=='credits')return;
    if(!current.started){current.started=true;play();}
    results();
  }
  function begin(){
    if(current)return;
    const track=new Audio();
    const view=current={track,started:false,blocked:false,attempt:0};
    track.preload=options.music?'auto':'none';
    track.src='./credits.mp3';
    track.onended=controls;
    track.onerror=()=>{if(current===view){view.blocked=true;controls();}};
    if(air)air.gain.setValueAtTime(0,ctx.currentTime);
    display('credits','<div id="director"><img hidden alt="Directed by NAIB ALGOEV" src="data:image/png;base64,INCLUDE_TITLE"></div>'+
      '<section id="report" hidden>'+resultMarkup()+'</section>'+
      '<div id="endNav"><div id="creditControls"></div><div id="creditWarning" role="status"></div></div>');
    screenEl.className='outcome rolling';
    controls();
    function later(ms,fn){
      view.timer=setTimeout(()=>{if(current===view)fn();},ms);
    }
    later(1000,()=>{
      $('director').firstElementChild.hidden=false;
      view.started=true;play();
      later(8000,()=>{
        $('report').hidden=false;
        screenEl.classList.add('dissolve');
        later(1000,results);
      });
    });
  }
  return {begin,skip,close,toggle,controls};
})();
