'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const test=require('node:test');
const source=fs.readFileSync(__dirname+'/../src/credits.js','utf8');
function session(){
  const nodes={},tracks=[],timers=new Map(),options={music:true,volume:37};
  const get=id=>nodes[id]??={hidden:true,firstElementChild:{hidden:true}};
  class Track {
    constructor(){this.paused=true;this.plays=0;tracks.push(this);}
    pause(){this.paused=true;}
    play(){
      this.plays++;
      if(this.blocked)return Promise.reject(Error('gesture required'));
      this.paused=false;
      return Promise.resolve();
    }
    removeAttribute(){this.src='';}
    load(){}
  }
  const screen={classList:{add(key){screen.className+=' '+key;}}};
  const tools={$:get,screenEl:screen,Audio:Track,options,air:null,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
    setTimeout:(f,ms)=>{timers.set(f,ms);return f;},clearTimeout:id=>timers.delete(id),
    resultMarkup:()=>'',button:(id,text)=>text,save(){}};
  const api=Function(...Object.keys(tools),`
    let screenName='ending',network=null,myId=1;
    function display(mode){screenName=mode;$('director').firstElementChild.hidden=true;}
    `+source+';return {...credits,screen:()=>screenName,host:id=>network={members:[{id}]}};')(...Object.values(tools));
  function advance(ms){
    assert.equal(timers.size,1);
    const [[f,delay]]=timers;assert.equal(delay,ms);timers.delete(f);f();
  }
  return {...api,tracks,options,advance,timers,nodes,screenEl:screen};
}
test('Silence, title, dissolve and statistics share a single track. Promotion only changes controls',()=>{
  const c=session();c.host(2);c.begin();c.begin();
  assert.equal(c.tracks.length,1);const [song]=c.tracks;
  assert.equal(song.plays,0);assert(c.nodes.director.firstElementChild.hidden);
  c.advance(1000);assert.equal(song.plays,1);assert.equal(song.volume,.37);
  assert(!c.nodes.director.firstElementChild.hidden);
  assert(!c.nodes.creditControls.innerHTML.includes('Вернуться в лобби'));
  c.host(1);c.controls();assert(c.nodes.creditControls.innerHTML.includes('Вернуться в лобби'));
  c.advance(8000);assert.match(c.screenEl.className,/dissolve/);
  c.advance(1000);assert.equal(c.screen(),'result');assert.equal(song.plays,1);assert(!song.paused);
  song.currentTime=21;c.toggle();assert(song.paused);c.toggle();
  assert.equal(song.currentTime,21);assert(!song.paused);
  c.close();assert(song.paused);assert.equal(song.src,'');
});
test('Local skip works in all three phases. Timers are canceled on exit',()=>{
  for(let n=0;n<3;n++){
    const c=session();c.begin();if(n>0)c.advance(1000);if(n>1)c.advance(8000);
    c.skip();c.skip();assert.equal(c.screen(),'result');assert.equal(c.tracks[0].plays,1);
    assert.equal(c.timers.size,0);c.toggle();c.close();
    c.begin();c.advance(1000);assert.equal(c.tracks[1].plays,0);
    c.close();assert.equal(c.timers.size,0);
  }
});
test('Autoplay rejection is recoverable and an unavailable MP3 never blocks results',async()=>{
  const c=session();c.begin();const [song]=c.tracks;
  song.blocked=true;c.advance(1000);await Promise.resolve();
  assert(c.nodes.creditControls.innerHTML.includes('Включить музыку'));
  song.blocked=false;c.toggle();assert(!song.paused);
  song.error=Error('missing');song.onerror();assert.match(c.nodes.creditWarning.textContent,/загрузить/);
  c.advance(8000);c.advance(1000);assert.equal(c.screen(),'result');
  assert.match(c.nodes.creditControls.innerHTML,/В меню/);
});
