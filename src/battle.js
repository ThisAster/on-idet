// The combat props are built only on entering an opted-in round.
// One set of geometry is shared by all pickup copies and third-person rifles.
let battle=null;
function buildBattle(){
  const props=part(scene,0,0,0),hand=part(camera,0,0,0);
  const gold=0xffc957,red=0xcc2720,ink=0x171b22,steel=0x39404a,rim=0x747b82;
  const wood=0xb35424,walnut=0x663016,cream=0xffebc7;
  function rifle(parent,first){
    const gun=part(parent,0,0,0),clip=part(gun,0,0,-.074);
    const kind=first?14:9;
    const block=(x,y,z,w,h,d,c,rot)=>box(gun,x,y,z,w,h,d,c,kind,rot);
    const tube=(a,b,r,c)=>bar(gun,[0,.02,a],[0,.02,b],r,c,kind,first?12:7);
    // Blued receiver, ribbed cover, wood furniture and curved magazine.
    block(0,0,0,.071,.089,.323,ink);
    block(0,.01,0,.076,.057,.31,steel);
    bar(gun,[0,.046,.15],[0,.046,-.104],.037,steel,kind,10,.032);
    for(let i=0;i<5;i++){
      const z=.128-i*.043;
      bar(gun,[0,.047,z],[0,.047,z-.007],.038,ink,kind,10);
    }
    block(0,.05,.162,.062,.047,.021,ink);
    block(0,.056,.175,.025,.014,.006,rim);
    block(0,.045,-.134,.064,.07,.092,ink);
    block(0,.082,-.133,.054,.009,.085,rim,[-.06,0,0]);
    for(const s of [-1,1]){
      block(s*.019,.092,-.102,.015,.022,.021,ink);
      block(s*.041,.005,-.026,.007,.012,.132,ink);
      block(s*.041,.021,.063,.008,.01,.095,rim);
      block(s*.021,.093,-.09,.009,.006,.003,cream);
      for(const z of [-.134,-.105,.124])block(s*.039,-.014,z,.006,.009,.01,rim);
    }
    block(0,-.035,.312,.061,.092,.315,wood,[.16,0,0]);
    block(0,-.072,.454,.077,.124,.091,walnut);
    block(0,-.074,.503,.078,.128,.018,ink);
    block(0,-.097,.087,.047,.138,.061,walnut,[.29,0,0]);
    for(let i=0;i<5;i++){
      const angle=.07+i*.147;
      const y=-.058-i*.037,z=-.003-.0037*i*i;
      box(clip,0,y,z,.052,.054,.098,i===4?ink:steel,kind,[angle,0,0]);
      for(const x of [-.027,.027])for(const offset of [-.031,0,.031])
        box(clip,x,y-Math.sin(angle)*offset,z+Math.cos(angle)*offset,.005,.049,.008,ink,kind,[angle,0,0]);
    }
    tube(-.149,-.662,.017,ink);
    tube(-.162,-.376,.043,walnut);
    block(0,.004,-.269,.083,.061,.183,wood);
    block(0,.052,-.267,.067,.041,.164,wood);
    for(const z of [-.183,-.353])tube(z,z-.014,.052,ink);
    for(let i=0;i<4;i++)block(0,.037,-.23-i*.027,.082,.01,.017,walnut);
    bar(gun,[0,.052,-.34],[0,.052,-.447],.019,steel,kind);
    bar(gun,[0,.052,-.441],[0,.021,-.492],.02,ink,kind);
    bar(gun,[0,-.005,-.32],[0,-.005,-.583],.006,rim,kind);
    tube(-.477,-.493,.024,steel);
    tube(-.581,-.614,.025,steel);
    tube(-.637,-.68,.024,steel);
    tube(-.665,-.68,.026,ink);
    block(0,.062,-.596,.024,.062,.033,ink);
    for(const s of [-1,1])block(s*.016,.093,-.597,.007,.046,.025,steel,[0,0,-s*.2]);
    block(0,.097,-.596,.005,.031,.009,rim);
    block(0,.112,-.596,.006,.005,.01,gold);
    // A red and cream ribbon is visible at distance and in the reload pose.
    for(const z of [-.393,-.419]){
      bar(gun,[0,.034,z],[0,.034,z-.023],.038,red,kind,10);
      bar(gun,[0,.034,z-.009],[0,.034,z-.014],.039,cream,kind,10);
    }
    if(first){
      // Left glove on the wooden grip, jacket stripes and metal watch.
      bar(gun,[-.373,-.326,.141],[-.07,-.075,-.269],.084,0x243b6b,kind,10,.057);
      bar(gun,[-.181,-.168,-.112],[-.158,-.149,-.141],.073,0xc0c1b6,kind,10,.071);
      bar(gun,[-.111,-.106,-.218],[-.078,-.079,-.26],.066,0x141d2a,kind,10,.056);
      bar(gun,[-.08,-.077,-.26],[-.037,-.024,-.299],.056,ink,kind,10,.046);
      for(let j=0;j<4;j++){
        const z=-.21-.033*j;
        bar(gun,[-.056,-.042,z],[.034,-.039,z-.004],.021,ink,kind,8,.017);
        bar(gun,[.034,-.04,z],[.046,-.002,z-.006],.017,steel,kind,8,.014);
      }
      bar(gun,[-.07,-.035,-.297],[-.046,.043,-.232],.027,steel,kind,9,.019);
      bar(gun,[.23,-.27,.271],[.038,-.126,.099],.106,0x253f70,kind,10,.059);
      block(.031,-.084,.093,.083,.089,.092,ink);
      for(let i=0;i<3;i++)block(-.008,-.064-i*.023,.075,.069,.021,.038,steel);
      // A small paired light keeps the F / pulse mechanics available.
      bar(gun,[.054,0,-.269],[.054,0,-.42],.026,ink,kind,10,.032);
      bar(gun,[.054,0,-.403],[.054,0,-.42],.034,rim,kind,10);
    }
    const flash=part(gun,0,.02,-.69);
    bar(flash,[0,0,0],[0,0,-.24],.044,0xffd48c,10,7,.003);
    for(let i=0;i<5;i++){
      const a=i*PI*.4;
      bar(flash,[0,0,0],[.091*Math.cos(a),.092*Math.sin(a),-.14],.023,0xff9138,10,4,.001);
    }
    halo(flash,0,0,-.07,.62,.62,0xff9446,.82);
    flash.visible=false;
    return {gun,flash,clip};
  }
  const model=rifle(hand,true);
  const third=rifle(new T.Group(),false);
  const crate=new T.Group();
  box(crate,0,.146,0,.552,.29,.348,0x186143,9);
  box(crate,0,.282,0,.581,.071,.383,0x307b53,9);
  for(const s of [-1,1]){
    box(crate,s*.195,.164,0,.042,.326,.385,0x172425,9);
    box(crate,s*.195,.229,.197,.054,.066,.016,gold,9);
    box(crate,0,.142,s*.177,.294,.166,.012,ink,9);
    for(let i=-1;i<=1;i++){
      const z=.19*s,x=.063*i;
      box(crate,x,.136,z,.033,.077,.012,gold,10);
      bar(crate,[x,.172,z],[x,.211,z],.017,cream,10,6,.002);
    }
  }
  box(crate,0,.321,0,.046,.009,.354,0x8cffe1,10);
  box(crate,0,.321,0,.363,.01,.043,0x8cffe1,10);
  for(const s of [-1,1])box(crate,.111*s,.347,0,.02,.061,.031,rim,9);
  box(crate,0,.381,0,.242,.023,.032,ink,9);
  halo(crate,0,.33,0,.88,.54,0x3dffad,.47);
  const orb=part(props,0,0,0);
  piece(orb,new T.SphereGeometry(.167,14,9),0,0,0,0xea241b,9);
  bar(orb,[0,-.025,0],[0,.025,0],.17,gold,10,14);
  bar(orb,[0,.15,0],[0,.201,0],.059,gold,9);
  piece(orb,new T.TorusGeometry(.045,.009,5,10),0,.227,0,gold,10);
  const blast=part(props,0,0,0);
  const bloom=halo(blast,0,.44,0,4.7,4.1,0xff9842,.94);
  for(let i=0;i<26;i++){
    const a=i*2.4,r=.51+(i%7)*.22;
    const x=r*Math.sin(a),z=r*Math.cos(a),y=.09+1.85*(i%9)/9;
    bar(blast,[x*.8,y*.8,z*.8],[x,y,z],.037,[0xe24727,0xffcd6e,cream][i%3],10,4,.008);
  }
  bake();
  const crates=Array.from({length:core.combat.sites.length/2},()=>{
    const copy=crate.clone();props.add(copy);return copy;
  });
  const held=avatars.map(a=>{
    const gun=third.gun.clone();
    a.jacket.add(gun);
    gun.scale.setScalar(.9);
    return {gun,flash:gun.children[third.gun.children.indexOf(third.flash)]};
  });
  const fired=new Map();
  const revel=buildRevel(props,hand,model,third.gun,orb);
  return {hand,model,held,props,crates,orb,blast,bloom,fired,revel,feedUntil:0,hitUntil:0,hurtUntil:0};
}

function clearBattle(){
  if(!battle||!battle.props.visible)return;
  battle.revel.reset();
  battle.hand.visible=battle.props.visible=false;
  for(const a of battle.held)a.gun.visible=false;
  keys.delete('MouseFire');
  battle.fired.clear();
  battle.feedUntil=battle.hitUntil=battle.hurtUntil=0;
  battle.explosion=null;
  $('battle').hidden=$('vitals').hidden=true;
}
function battleEvent(g,e){
  if(g.end)return;
  const b=battle??=buildBattle();
  const me=myself(),viewer=viewTarget(g,me),mine=viewer.id===e.id;
  const feed=text=>{hudText('battleFeed',text);b.feedUntil=total+1.6;};
  switch(e.type){
    case 'shot':
      b.fired.set(e.id,total);
      if(mine&&e.value){b.hitUntil=total+.16;hudText('hitDamage','−'+e.value);}
      break;
    case 'midnight':showNotice('Полночь! Дед Мороз в школе. Выход открыт.',3.5);break;
    case 'transformPig':showNotice(mine?'Ты превратился в свинку!':e.value+' теперь свинка. Подойди и нажми E, чтобы прокатиться.',3.1);break;
    case 'ride':if(mine)feed(e.value+' запрыгнул сверху · L высадить');break;
    case 'dance':feed(e.value+' устроил дискотеку');break;
    case 'hurt':if(mine)b.hurtUntil=total+.42;break;
    case 'wounded':{
      const victim=g.players.find(p=>p.id===e.id);
      if(e.id===me.id){keys.clear();showNotice('Ты ранен. Источник урона — '+e.value,2.4);}
      else if(victim&&me.hp==='up')showNotice(victim.name+' ранен · '+core.nearbyZone(victim)+'\nПодойди и нажми E.',3.7);
      break;
    }
    case 'frag':if(mine)feed(e.value+' вернётся через '+(e.value==='Равиль'?10:12)+' с');break;
    case 'ammo':if(mine)feed('Патроны  +'+e.value);break;
    case 'dry':if(mine)feed('Пусто · ищи зелёный ящик');break;
    case 'boom':b.explosion={...e,at:total};break;
  }
}
function drawBattle(g,viewer,t,active){
  const b=battle??=buildBattle();
  const {hand,model,held,props,crates,orb,blast,bloom,explosion,fired}=b;
  const time=g.elapsed+(network?clamp((performance.now()-network.last)*.001,0,.45):0);
  props.visible=true;
  const armed=p=>p.gun&&core.handsFree(p);
  const recent=p=>clamp(1-(t-(fired.get(p.id)??-1))/.137,0,1);
  const reload=p=>p.reloading?Math.sin(PI*clamp((p.reloading-time)/core.combat.reloadTime,0,1)):0;
  hand.visible=armed(viewer)&&pin===null;
  if(hand.visible){
    lamp.visible=false;
    const kick=recent(viewer),tilt=reload(viewer);
    const scale=.264;
    const lensScale=clamp(Math.tan(camera.fov*PI/360)/.67,.76,1.3);
    hand.scale.setScalar(scale);
    const side=.239*lensScale*clamp(camera.aspect/1.35,.61,1)+.012*Math.cos(walking*.5)*bob;
    hand.position.set(scale*(side-.027*tilt),scale*(-.213*lensScale+.006*Math.sin(t*1.7)+.008*bob*Math.sin(walking)+.029*tilt),scale*(-.499+.043*kick-.19*tilt));
    hand.rotation.set(.065+.06*kick-.115*tilt,.203+.465*tilt,-.08+.54*tilt,'YXZ');
    model.clip.position.y=-.192*tilt**5;
    model.clip.rotation.x=.59*tilt;
    model.flash.visible=options.flicker&&kick>.54;
    if(viewer.weapon!=='ak'){
      const shape=b.revel.own[viewer.weapon];
      if(shape&&model.flash.parent!==shape)shape.add(model.flash);
      model.flash.visible=viewer.weapon!=='orange'&&options.flicker&&kick>.54;
    }else if(model.flash.parent!==model.gun)model.gun.add(model.flash);
  }
  for(const a of held)a.gun.visible=false;
  for(const q of g.players){
    if(q===viewer&&viewer.cam<0||!armed(q))continue;
    const {gun,flash}=held[q.color],actor=avatars[q.color];
    if(!actor.person.visible||dist(camera.position,q)>30||!core.enemyVisible(g,camera.position,q,viewer.hidden))continue;
    const angle=clamp(q.pitch,-.8,.72),lift=reload(q),kick=recent(q);
    gun.visible=q.weapon==='ak';
    gun.position.set(.079,.405+.24*Math.sin(angle),-.43+.075*kick);
    gun.rotation.set(.19+angle+kick*.05,.15,-lift*.8,'YXZ');
    flash.visible=options.flicker&&kick>.56;
    actor.arms[1].rotation.set(.88+angle*.65,0,-.19);
    actor.arms[0].rotation.set(.97+angle*.52,0,.33);
  }
  g.crates.forEach(({site,ready},i)=>{
    const a=core.combat.sites[site],o=crates[i];
    o.visible=ready<=g.elapsed&&dist(camera.position,a)<23;
    if(o.visible){o.position.set(a.x,core.groundY(a)+.002,a.z);o.rotation.y=site*.6;}
  });
  b.revel.draw(g,viewer,t,time);
  blast.visible=false;
  if(explosion){
    const k=(t-explosion.at)/.58;
    if(k<1&&core.enemyVisible(g,camera.position,explosion,viewer.hidden)){
      blast.visible=true;
      blast.position.set(explosion.x,core.groundY(explosion)+.1,explosion.z);
      blast.scale.setScalar(.3+1.1*(1-(1-k)**3));
      bloom.material.opacity=options.flicker?(1-k)**2:.18*(1-k);
    }
  }
  setHidden($('battle'),!active);setHidden($('vitals'),!active||viewer.spirit);
  setHidden($('combatReadout'),!!viewer.spirit);
  if(!active)return;
  setHidden($('battleFeed'),t>b.feedUntil);
  setHidden($('hitMark'),t>b.hitUntil);
  setHidden($('bruise'),t>b.hurtUntil);
  $('bruise').style.opacity=clamp((b.hurtUntil-t)*2.5,0,1);
  $('vitals').classList.toggle('critical',viewer.health<=35);
  hudText('healthLabel','✚ '+viewer.health+' HP'+(viewer.safe>0?' · защита':''));
  meterValue('life',viewer.health);
  $('combatReadout').classList.toggle('empty',!viewer.ammo);
  const gun=core.combat.guns[viewer.weapon];
  hudText('weaponName',gun.name.toUpperCase()+(viewer.gun?'':' · УБРАН')+'  /  МОНСТРЫ ×'+viewer.frags);
  $('ammoBar').max=gun.mag;
  hudText('magazine',viewer.infiniteUntil>time?'∞':String(viewer.ammo).padStart(2,'0'));
  hudText('ammoStock',' / '+viewer.spare);
  meterValue('ammoBar',viewer.ammo);
  hudText('gunAction',viewer.reloading?'Зарядка · '+Math.max(0,viewer.reloading-time).toFixed(1)+' с':
    !viewer.gun?'K · Достать оружие':viewer.infiniteUntil>time?'ЛКМ · Огонь':!viewer.ammo?(viewer.spare?'R · Перезарядить':'E · Взять патроны'):'R · Зарядить  K · Убрать');
}
