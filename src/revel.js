// Extra props use the school's lighting, depth testing and shared mesh batches.
// Keep them out of the regular renderer until a seasonal round actually starts.
function buildRevel(props,hand,model,ak,orb){
  const red=0xc5212c,gold=0xffc64a,cream=0xffedd4,ink=0x171f2d,steel=0x455068,ice=0x97e4ff;
  const stock=0x9f4d24,amber=0xf6730c,green=0x149261;
  const ball=(o,x,y,z,w,h,d,c,k=9)=>piece(o,new T.SphereGeometry(1,14,9).scale(w,h,d),x,y,z,c,k);
  function gift(o){
    box(o,0,.235,0,.5,.456,.5,red,9);
    box(o,0,.437,0,.535,.096,.535,0xec3840,9);
    for(const s of [-1,1]){
      box(o,0,.245,.268*s,.078,.49,.008,gold,10);
      box(o,.268*s,.245,0,.008,.49,.078,gold,10);
      piece(o,new T.TorusGeometry(.079,.022,6,12),s*.078,.565,0,gold,12,[.1,s*.4,0]);
      for(const d of [-1,1]){
        box(o,s*.14,.25,d*.252,.037,.037,.006,cream,10,[0,0,.78]);
        box(o,s*.252,.25,d*.14,.006,.037,.037,cream,10,[.78,0,0]);
      }
    }
    box(o,0,.488,0,.54,.008,.078,gold,10);
    box(o,0,.488,0,.078,.008,.54,gold,10);
    ball(o,0,.525,0,.055,.048,.052,cream);
  }
  function fruit(o,x,y,z,k=9){
    ball(o,x,y,z,.093,.081,.094,amber,k);
    ball(o,x,y+.073,z,.022,.015,.022,0x854516,k);
    ball(o,x+.048,y+.088,z,.055,.011,.022,green,k);
  }
  function snowman(o){
    ball(o,0,.391,0,.48,.434,.48,0xbad8e9);
    ball(o,0,.903,0,.368,.393,.366,0xd7eaf5);
    ball(o,0,1.371,0,.278,.27,.273,0xeaf9ff);
    for(const s of [-1,1]){
      ball(o,.098*s,1.413,.247,.043,.045,.039,ink);
      bar(o,[s*.28,1,0],[s*.69,1.19,.03],.031,stock,9,7,.021);
      bar(o,[s*.55,1.127,.03],[s*.59,1.31,.02],.021,stock);
      for(let j=0;j<3;j++)ball(o,s*j*.053,1.259+.014*j*j,.251,.014,.014,.014,ink);
    }
    for(let i=0;i<3;i++)ball(o,0,.806+.107*i,.354,.035,.035,.031,ink);
    bar(o,[0,1.34,.235],[0,1.314,.485],.055,amber,9,10,.003);
    bar(o,[0,1.104,0],[0,1.229,0],.32,red,9,16,.268);
    box(o,-.184,.92,.35,.127,.519,.055,red,9,[.14,0,-.17]);
    box(o,-.222,.762,.328,.13,.048,.058,cream,9,[.14,0,-.17]);
    bar(o,[0,1.542,0],[0,1.59,0],.318,ink,9,18);
    bar(o,[0,1.59,0],[.03,1.81,0],.198,steel,9,18,.158);
    bar(o,[0,1.59,0],[.01,1.64,0],.204,gold,12,16,.19);
  }
  function weapon(name,first){
    const o=new T.Group(),k=first?14:9;
    const block=(x,y,z,w,h,d,c,r)=>box(o,x,y,z,w,h,d,c,k,r);
    const tube=(x,y,z,end,r,c,endRadius=r)=>bar(o,[x,y,z],[x,y,end],r,c,k,12,endRadius);
    if(name==='orange'){
      fruit(o,0,.03,-.078,k);
      if(!first){fruit(o,-.108,0,.081);fruit(o,.104,.012,.08);}
    }else{
      const body=name==='snow'?ice:name==='shotgun'?stock:name==='rocket'?green:steel;
      block(0,-.09,.067,.067,.154,.072,ink,[.23,0,0]);
      block(0,0,-.075,.111,.11,.39,body);
      block(0,-.021,.269,.093,.114,.3,name==='shotgun'?stock:ink,[.115,0,0]);
      if(name==='shotgun'){
        for(const s of [-1,1]){
          tube(s*.038,.047,.104,-.716,.036,ink);
          for(let i=0;i<9;i++)tube(s*.038,.016,-.336-i*.017,-.345-i*.017,.049,stock);
          block(.036*s,.087,.088,.011,.017,.024,cream);
        }
        block(0,.034,-.585,.14,.08,.037,steel);
        for(let i=0;i<4;i++){tube(-.062,0,.075-.047*i,.05-.047*i,.025,red);tube(-.062,0,.075-.047*i,.07-.047*i,.026,gold);}
      }else if(name==='heavy'){
        tube(0,.035,.094,-.665,.046,ink);
        block(0,-.129,-.097,.198,.208,.213,0x4c603c);
        block(0,.058,-.068,.139,.043,.33,steel);
        for(const s of [-1,1])block(.055*s,.088,-.146,.017,.048,.28,ink);
        for(let j=0;j<7;j++){
          const a=j*.245;
          tube(-.068-.135*Math.sin(a),-.104+.135*Math.cos(a),-.034,-.172,.019,gold,.009);
          block(0,.074,-.39-.035*j,.064,.023,.021,steel);
        }
        tube(0,.035,-.639,-.715,.057,steel);
      }else{
        const snow=name==='snow',band=snow?0x287fba:red;
        tube(0,.015,.078,-.54,.105,body);
        for(let j=0;j<5;j++)tube(0,.015,.045-.115*j,.001-.115*j,.109,j%2?band:cream);
        tube(0,.015,-.52,-.665,.104,band,.143);
        tube(0,.015,-.66,-.694,.149,snow?cream:gold);
        if(snow){
          ball(o,0,.139,-.159,.089,.092,.09,0xb3faff,10);
          bar(o,[0,.09,-.159],[0,.117,-.159],.096,steel,k,12);
        }else{
          block(0,.123,-.193,.032,.026,.284,gold);
          for(const s of [-1,1])block(s*.039,.153,-.18,.02,.094,.035,red,[0,0,-s*.85]);
        }
      }
    }
    if(first){
      const orange=name==='orange';
      bar(o,[.162,-.313,.291],[.034,-.104,.056],.105,0x263967,k,10,.069);
      ball(o,0,-.096,orange?-.019:.064,.087,.073,.106,ink,k);
      if(orange){
        for(let i=0;i<4;i++)ball(o,-.045+i*.033,-.035,-.103,.021,.036,.069,steel,k);
        ball(o,.069,.004,-.048,.032,.038,.06,steel,k);
      }else{
        bar(o,[-.384,-.36,.137],[-.083,-.085,-.287],.096,0x263967,k,10,.063);
        ball(o,-.046,-.074,-.314,.088,.071,.104,ink,k);
        for(let i=0;i<4;i++)ball(o,-.09,-.033,-.267-.031*i,.023,.041,.018,steel,k);
      }
    }
    return o;
  }
  const pig=carryProps.pig.clone();
  pig.position.set(0,0,0);pig.rotation.set(0,0,0);pig.visible=true;
  const snout=part(camera,0,0,0);
  ball(snout,0,0,0,.044,.026,.023,0xff897f,14);
  for(const s of [-1,1]){
    ball(snout,s*.013,.005,.021,.0062,.009,.004,0x701f32,14);
    ball(snout,s*.012,.019,.012,.009,.002,.003,0xffbcb3,14);
  }
  const pack=new T.Group(),snow=new T.Group(),mandarin=new T.Group();
  gift(pack);snowman(snow);fruit(mandarin,0,0,0);
  const own={},models={ak};
  for(const kind of Object.keys(core.combat.guns).slice(1)){
    own[kind]=weapon(kind,true);
    if(kind==='rocket'||kind==='snow')own[kind].position.y=-.068;
    hand.add(own[kind]);models[kind]=weapon(kind,false);
  }
  const guests=ravil.cast().map(({head},i)=>{
    const original=head.children.find(q=>q.name==='winter-1998');
    const hat=part(head,0,0,0);
    bar(hat,[0,.58,-.075],[0,.73,-.074],.735,cream,9,18,.715);
    bar(hat,[0,.73,-.074],[.17,1.24,-.097],.706,red,9,16,.116);
    ball(hat,.18,1.25,-.097,.151,.152,.151,cream);
    const rips=Array.from({length:4},(_,j)=>{
      const slit=part(head,(j-1.5)*.242,.734+.045*(j%2),.229);
      for(let n=0;n<3;n++)box(slit,j%2?n*.028:-n*.024,n*.078,-.01*n,.055,.129,.026,0x2d1414,9,[0,0,n%2?.46:-.578]);
      return slit;
    });
    const coat=part(head,0,0,0);
    // Fur collar, two tails, tiny boots and icicle beard.
    bar(coat,[0,-1.202,-.289],[0,-.529,-.288],.708,red,9,18,.475);
    bar(coat,[0,-1.19,-.289],[0,-1.11,-.289],.721,cream,9,18,.724);
    for(let n=-4;n<=4;n++){
      const x=n*.118;
      bar(coat,[x,-.514+.44*x*x,.195],[x*.86,-.957+.8*x*x,.265],.11,cream,9,8,.014);
    }
    for(const s of [-1,1]){
      ball(coat,.6*s,-.688,-.14,.239,.226,.221,red);
      ball(coat,.681*s,-.869,.045,.163,.159,.162,cream);
      ball(coat,.72*s,-.923,.106,.152,.174,.144,red);
    }
    return {hat,original,rips,coat};
  });
  const shard=new T.Group();
  for(let j=0;j<8;j++){
    const a=j*PI/4;
    bar(shard,[Math.sin(a)*.59,.05,Math.cos(a)*.59],[Math.sin(a)*.76,.49+.57*(j%3),Math.cos(a)*.76],.16,ice,12,4,.008);
  }
  const sparkle=new T.Group();
  for(let j=0;j<42;j++){
    const a=j*2.3999,r=.76+.62*(j%8)/8;
    bar(sparkle,[Math.sin(a)*r*.804,Math.cos(a)*r*.804,(j%4)*.09],[Math.sin(a)*r,Math.cos(a)*r,(j%4)*.12],.021,[0xffd27a,0xff4444,0x5effc3,0xfffcdd][j%4],10,5,.005);
  }
  const flurry=part(props,0,0,0);
  for(let j=0;j<214;j++){
    const x=4.94*Math.sin(5.41*j),z=5*Math.cos(j*.77),y=(j%43)*.104-2.15;
    bar(flurry,[x,y,z],[x+.076,y-.045,z+.009],.009,cream,10,3,.002);
  }
  bake();
  const clone=(o,parent=props)=>{const copy=o.clone();parent.add(copy);return copy;};
  const peers=avatars.map(a=>Object.fromEntries(Object.entries(models).filter(([k])=>k!=='ak')
    .map(([k,o])=>[k,clone(o,a.jacket)])));
  const gifts=[],guns=[],bombs=[orb],frost=[],shots=[],snowmen=[],sparks=[];
  const inHand=clone(orb,camera);
  const copies=(pool,index,source)=>pool[index]??=clone(source);
  const covered=(g,o,v)=>!core.enemyVisible(g,camera.position,o,v.hidden);
  function reset(){
    for(const pool of [gifts,guns,bombs,frost,shots,snowmen,sparks])for(const o of pool)if(o)o.visible=false;
    for(const rows of peers)for(const obj of Object.values(rows))obj.visible=false;
    for(const {original,coat,rips,hat} of guests){
      if(original)original.visible=true;
      for(const o of [coat,hat,...rips])o.visible=false;
    }
    pig.visible=snout.visible=inHand.visible=flurry.visible=false;
  }
  props.add(pig);
  function draw(g,v,t,time){
    reset();
    const me=myself(),fx=g.effect?.kind,cam=camera.position;
    const room=fx==='storm'?5.2:27;
    const visible=o=>dist(cam,o)<room;
    const place=(obj,q,h=0)=>{
      obj.visible=true;
      obj.position.set(q.x,core.groundY(q)+h,q.z);
    };
    const position=(p,slot,shape)=>{
      if(guns[slot]?.name!==shape){
        guns[slot]?.removeFromParent();
        const o=guns[slot]=clone(models[shape]);
        o.name=shape;
      }
      const o=guns[slot];
      place(o,p,shape==='orange'?.087:shape==='ak'?.047:shape==='shotgun'?.092:shape==='heavy'?.208:.15);
      o.rotation.set(0,.71,shape==='orange'?0:PI*.5,'YXZ');
    };
    model.gun.visible=v.weapon==='ak';
    for(const [k,o] of Object.entries(own)){
      o.visible=k===v.weapon;
      if(k==='orange')o.rotation.x=-.96*clamp(1-(t-(battle.fired.get(v.id)??-1))/.27,0,1);
    }
    for(const [i,w] of g.weapons.entries()){
      const q=core.combat.sites[w.site];
      if(!visible(q))continue;
      position(q,i,w.kind);
    }
    for(const [i,a] of g.gifts.entries()){
      const q=core.combat.sites[a.site];
      if(!visible(q))continue;
      const height=a.lands?clamp((a.lands-time)*3.25,0,2.77):0;
      const o=copies(gifts,i,pack);
      place(o,q,height);o.rotation.y=a.site*.66+height*.83;
    }
    for(const [i,q] of g.snowmen.entries()){
      const player=g.players.find(p=>p.snow===i),at=player||q;
      if(player===v||!visible(at))continue;
      const o=copies(snowmen,i,snow);
      place(o,at);
      o.rotation.set(0,player?player.yaw+PI:2.41*i,player?.063*Math.sin(t*7):0);
    }
    for(const [i,b] of g.bombs.entries()){
      const pos=core.combat.bombPosition(g,b,time);
      if(b.carrier===v.id){
        lamp.visible=false;inHand.visible=true;
        inHand.position.set(.058,-.049,-.132);inHand.scale.setScalar(.156);
        inHand.rotation.z=-.42+.043*Math.sin(t*5);continue;
      }
      if(!visible(pos)||covered(g,pos,v))continue;
      const o=copies(bombs,i,orb),p=g.players.find(q=>q.id===b.carrier);
      o.visible=true;o.position.set(pos.x,pos.y,pos.z);
      if(p){o.position.x-=.4*Math.sin(p.yaw-.43);o.position.z-=.4*Math.cos(p.yaw-.43);}
      o.rotation.set(5*(pos.flight||0),3*(pos.roll||0),.43*Math.sin(10*(pos.age||0))*(1-(pos.roll||0)));
    }
    for(const [i,s] of g.projectiles.entries()){
      if(shots[i]?.name!==s.kind){
        shots[i]?.removeFromParent();
        shots[i]=clone(s.kind==='rocket'?pack:mandarin);shots[i].name=s.kind;
        if(s.kind==='rocket')shots[i].scale.setScalar(.5);
      }
      const k=clamp((time-s.at)/(s.until-s.at),0,1),o=shots[i];
      o.position.set(s.fromX+(s.x-s.fromX)*k,s.fromY+(s.y-s.fromY)*k+Math.sin(k*PI)*(s.kind==='orange'?.28:.06),s.fromZ+(s.z-s.fromZ)*k);
      o.rotation.set(k*PI*2,k*PI,0);o.visible=visible(o.position)&&!covered(g,o.position,v);
    }
    for(const q of g.players){
      const actor=avatars[q.color];
      if(q.pigForm&&q.hp==='up'&&q.hidden<0){
        if(v===q&&v.cam<0){
          snout.visible=true;
          snout.position.set(0,-.091*Math.tan(camera.fov*PI/360)/.66+.002*Math.sin(t*5),-.176);
        }else if(actor.person.visible){
          pig.visible=visible(q)&&!covered(g,q,v);
          actor.person.visible=false;
          const walk=q.moving>0?Math.sin(q.steps*4):0;
          pig.position.copy(actor.person.position);
          if(q.id===v.riding){pig.position.x=cam.x;pig.position.z=cam.z;}
          pig.position.y+=.612+.082*Math.abs(walk)-(q.crouch?.09:0);
          pig.scale.set(.55,.55-(q.crouch?.09:0),.55);
          pig.rotation.set(-.081*walk,q.yaw+PI,.116*walk,'YXZ');
        }
      }
      if(q.weapon==='ak'||!q.gun||!actor.person.visible||q===v||!core.handsFree(q))continue;
      const o=peers[q.color][q.weapon];
      o.visible=visible(q)&&!covered(g,q,v);o.scale.setScalar(.9);
      o.position.set(.079,.405+.24*Math.sin(q.pitch),-.43);
      o.rotation.set(.19+clamp(q.pitch,-.8,.72),.15,0,'YXZ');
    }
    let frozen=0;
    for(const q of [...g.players,...g.enemies,g.zasvet]){
      if(!q||q===v||q.respawnAt||!(q.frozenUntil>time||q.thawUntil&&q.stunUntil>time)||!visible(q)||covered(g,q,v))continue;
      place(copies(frost,frozen++,shard),q);
    }
    for(const [i,m] of g.enemies.entries()){
      const {original,coat,hat,rips}=guests[i];
      if(original)original.visible=!m.bonus&&(!m.rank||i===0);
      hat.visible=!!m.bonus||i!==0&&!!m.rank;
      hat.rotation.z=-.048*(m.rank||0);
      hat.scale.y=1-.045*(m.rank||0);
      coat.visible=m.bonus==='santa';
      rips.forEach((o,j)=>o.visible=j<m.rank);
    }
    if(fx==='storm'){
      flurry.visible=true;flurry.position.set(cam.x+.79*Math.sin(t*3),cam.y+.46*Math.cos(t*3),cam.z);
      flurry.rotation.y=t*.45;
    }
    if(g.midnightAt!=null&&v.z<18&&dist(cam,core.exit)<22){
      for(let i=0;i<3;i++){
        const a=time-g.midnightAt+.7*i,k=(a%2.24)/2.24;
        const o=copies(sparks,i,sparkle);
        o.visible=options.flicker?k<.83:true;
        o.position.set((i-1)*1.84,1.34+.85*Math.sin(k*PI),19.33+.73*i);
        o.rotation.z=.45*i+.3*k;
        o.scale.setScalar(options.flicker?.03+1.06*Math.sin(PI*k)**.62:.77+.28*Math.sin(PI*k));
      }
    }
    const labels=[];
    if(g.effect)labels.push(core.combat.events[fx]+'　'+Math.max(0,Math.ceil(g.effect.until-time))+' с');
    if(v.pigForm&&!core.combat.dancing(g))labels.push(v.pig?.out?'Сожми свинку ещё раз':'G · Достать свинку');
    if(v.pigForm&&core.combat.rider(g,v))labels.push('L · Высадить друга');
    if(v.riding!=null)labels.push('Верхом на свинке');
    if(core.combat.dancing(g))labels.push('Танцуют все!　'+Math.max(0,Math.ceil(g.danceAt+7-time))+' с');
    if(v.infiniteUntil>time)labels.push('∞　'+Math.ceil(v.infiniteUntil-time)+' с');
    if(v.shieldUntil>time)labels.push('Щит　'+Math.ceil(v.shieldUntil-time)+' с');
    if(v.thawUntil&&v.stunUntil>time)labels.push('Заморозка　'+Math.ceil(v.stunUntil-time)+' с');
    hudText('festival',labels.join('　/　'));setHidden($('festival'),!labels.length);
    setHidden($('orangeSplash'),!(v.splatUntil>time));
    setHidden($('ghostKeys'),!me.spirit);
    if(me.spirit){
      const keys=['E','F','Q','R','T'];
      hudText('ghostKeys',Object.entries(core.combat.tricks).map(([k,[name]],i)=>{
        const left=Math.ceil((me.timers?.[k]||0)-time);
        return keys[i]+'  '+name+(left>0?' · '+left+' с':'');
      }).join('\n'));
    }
  }
  reset();
  return {draw,reset,own};
}
