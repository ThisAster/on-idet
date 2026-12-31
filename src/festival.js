// Seasonal rules are shared by solo play, the room server and the worker.
// Only the simulation rolls loot, resolves attacks and awards titles.
function schoolFestival(api,combat){
  const {dist,blocked,onMap,floorY,eyeY,handsFree,movePlayer,emit,attract,makeEnemy,route,
    equip,finds,doors,toggleDoor,dropOne,zone,clamp,overlap,inside,doorPanels,collect,amount,cellBoost}=api;
  const {actors,clear,sites,frag,hurt,respawn,fuse,reserve}=combat;
  const guns={
    ak:{name:'АК',mag:30,delay:.135,pvp:14,hit:25,range:38},
    shotgun:{name:'Дробовик',mag:6,delay:.78,pvp:47,hit:115,range:10},
    rocket:{name:'Подаркомёт',mag:3,delay:1.28,range:32},
    snow:{name:'Снежная пушка',mag:12,delay:.62,pvp:7,hit:16,range:23},
    heavy:{name:'Пулемёт',mag:90,delay:.084,pvp:12,hit:20,range:38},
    orange:{name:'Мандарины',mag:8,delay:.44,range:17}
  };
  const events={storm:'Метель · видимость 5 м',disco:'Школьная дискотека',ice:'Гололёд в коридорах',
    rain:'Подарки с неба',twin:'Лишний Равиль',blackout:'Полное затмение'};
  const tricks={use:['Дверь',7],flash:['Свет',16],throw:['Сбросить',5],squeeze:['Напугать',9],ball:['Снеговик',3]};
  const chart=(g,p)=>g.hunt.charts[p.id];
  const held=(g,p)=>g.bombs?.find(b=>b.carrier===p.id);
  const dancing=g=>g.danceAt!=null&&g.elapsed<g.danceAt+7;
  const paused=(g,m)=>m.frozenUntil>g.elapsed||dancing(g);
  function init(g,rng){
    const pool=g.crates.map(c=>c.site^1);
    const pick=()=>pool.splice(Math.floor(rng()*pool.length),1)[0];
    g.weapons=Object.keys(guns).slice(1).map(kind=>({kind,site:pick(),ammo:guns[kind].mag}));
    g.gifts=Array.from({length:12},()=>({site:pick()}));
    g.snowmen=Array.from({length:4},()=>({...sites[pick()]}));
    g.projectiles=[];
    g.hunt.eventAt=60+rng()*40;
    g.hunt.charts={};
    for(const p of g.players){
      p.weapon='ak';
      g.hunt.charts[p.id]={shots:0,hits:0,ff:0,kills:0,gifts:0,grenade:0,survived:0,pig:0,hidden:0};
    }
  }
  function recordDeath(g,p){
    const s=chart(g,p);
    if(s.attacker!=null){g.hunt.charts[s.attacker].kills++;delete s.attacker;}
  }
  function finish(g){
    for(const p of g.players)if(p.hp==='dead')recordDeath(g,p);
    const awards=g.awards=[];
    function award(name,score,format=String){
      const scores=g.players.map(p=>score(chart(g,p),p));
      const best=Math.max(...scores);
      if(best>0)for(const [i,p] of g.players.entries())if(scores[i]===best)
        awards.push({id:p.id,name,value:format(best,chart(g,p),p)});
    }
    award('Предатель года',s=>s.ff,n=>n+' урона своим');
    award('Служу Равилю',(s,p)=>s.kills-p.frags,(_,s,p)=>s.kills+' своих / '+p.frags+' монстров');
    award('Дед Мороз',s=>s.gifts,n=>'Подарки · '+n);
    award('Косой',s=>s.shots?1-s.hits/s.shots:0,n=>'Точность · '+Math.round((1-n)*100)+'%');
    award('Пиротехник',s=>s.grenade,()=>'Погиб от гранаты');
    award('Бессмертный',s=>s.survived,n=>'Выжил после атак · '+n);
    award('Свинопас',s=>s.pig,n=>'Писки · '+n);
    award('Крыса года',s=>Math.floor(s.hidden),n=>n+' с в шкафу');
  }
  function extra(g,bonus){
    // Bound the number of active rigs. Repeated gift rolls call the
    // wandering bonus Ravil back into play instead of growing the room.
    let m=g.enemies.find(q=>q.bonus===bonus);
    if(!m){
      m=makeEnemy(0,8,2,false,g.elapsed);m.bonus=bonus;
      g.enemies.push(m);
    }
    respawn(g,m,true);
    if(bonus==='santa'){
      // Arrive on the ground floor where the group can meet him before
      // the exit. He still has to see or hear somebody to pursue them.
      const options=[[-9,8],[9,8],[0,8],[-15,8],[15,8],[0,-5],[0,-16]];
      for(const [x,z] of options){
        const q={x,z};
        if(overlap(q,.46)||doorPanels(g).some(d=>inside(q,d,.48))||
          g.players.some(p=>p.hp==='up'&&dist(p,q)<7)||actors(g).some(o=>o!==m&&dist(o,q)<3))continue;
        Object.assign(m,q);break;
      }
    }
  }
  function removeExtra(g,kind){
    if(!g.enemies.some(m=>m.bonus===kind))return;
    g.enemies=g.enemies.filter(m=>m.bonus!==kind);
    // Interception assignments refer to indices, which just shifted.
    if(g.hunt)g.hunt.plans={};
    for(const m of actors(g))delete m.predicting;
  }
  function startEvent(g,kind){
    const t=g.elapsed;
    g.effect={kind,at:t,until:t+({storm:16,disco:18,ice:20,rain:8,twin:30,blackout:9})[kind]};
    g.hunt.lastEvent=kind;g.hunt.eventAt=t+60+40*Math.random();
    if(kind==='twin')extra(g,'twin');
    if(kind==='rain'){
      const busy=new Set([...g.crates,...g.weapons,...g.gifts].map(o=>o.site));
      const open=sites.map((q,i)=>i).filter(i=>!busy.has(i)&&g.snowmen.every(q=>dist(q,sites[i])>1));
      for(let k=0;k<6&&open.length;k++){
        const site=open.splice(Math.floor(Math.random()*open.length),1)[0];
        g.gifts.push({site,lands:t+.85+k*.27});
      }
    }
    emit(g,'weather',g.players[0],null,events[kind]);
  }
  function midnight(g){
    if(g.midnightAt!=null)return;
    g.midnightAt=g.elapsed;
    extra(g,'santa');
    emit(g,'midnight',g.players[0]);
  }
  function offer(g,p,near){
    for(const [i,q] of g.players.entries())if(mountable(g,p,q))
      near(q,'mount',i,'Запрыгнуть на свинку · '+q.name,1.9);
    g.gifts.forEach(({site,lands},i)=>{
      if(!(lands>g.elapsed))near(sites[site],'gift',i,'Открыть подарок',1.8);
    });
    g.weapons.forEach(({site,kind,ammo},i)=>near(sites[site],'weapon',i,'Обменять на «'+guns[kind].name+'» · '+ammo,1.8));
  }
  function swap(g,p,i){
    const slot=g.weapons[i];
    if(!slot||!handsFree(p))return;
    const {kind,ammo}=slot;
    Object.assign(slot,{kind:p.weapon,ammo:p.ammo});
    equip(p,null);
    Object.assign(p,{weapon:kind,ammo,gun:true});
    emit(g,'loaded',p,p.id);
  }
  function gift(g,p,i){
    const [item]=g.gifts.splice(i,1);
    if(!item)return;
    chart(g,p).gifts++;
    const t=g.elapsed,roll=Math.random()*100,spot=sites[item.site];
    let label;
    if(roll<25){
      const before=p.spare;p.spare=Math.min(reserve,p.spare+30);
      label='Патроны · +'+(p.spare-before);
    }else if(roll<45){
      p.health=Math.min(100,p.health+50);label='Аптечка · '+p.health+' HP';
    }else if(roll<60){
      if(!api.refusal(g,p,'cell')&&collect(g,p,{kind:'cell'}))label='Батарейка';
      else{p.energy=Math.min(100,p.energy+cellBoost);label='Фонарь заряжен';}
    }else if(roll<70){
      p.safe=Math.max(p.safe,10);p.shieldUntil=t+10;label='Неуязвимость · 10 с';
    }else if(roll<80){
      p.infiniteUntil=t+15;delete p.reloading;label='Бесконечные патроны · 15 с';
    }else if(roll<90){
      attract(g,spot,100);emit(g,'cracker',spot);label='Хлопушка!';
    }else if(roll<95){
      g.bombs.push({...spot,until:t+fuse});return;
    }else{
      extra(g,'gift');label='Из подарка вылез Равиль';
    }
    emit(g,'info',p,p.id,label);
  }
  function squeeze(g,p){
    const t=g.elapsed;
    chart(g,p).pig++;
    if(g.danceAt!=null)return;
    if(p.pigForm){
      g.danceAt=t;
      for(const m of actors(g)){
        if(m.respawnAt)continue;
        Object.assign(m,{target:null,noise:null,inspect:null,seen:0,warning:0,dash:0,state:'patrol'});
        if(m===g.zasvet){m.phase='patrol';m.since=t;}
      }
      for(const q of g.players)if(q.captive==='hold'){delete q.captive;q.safe=2;}
      emit(g,'dance',p,p.id,p.name);return;
    }
    if(g.players.some(q=>q.pigForm&&q.hp==='up'))return;
    p.combo=t-p.comboAt<=2?(p.combo||0)+1:1;p.comboAt=t;
    if(p.combo>=10){
      p.pigForm=true;
      emit(g,'transformPig',p,p.id,p.name);
    }
  }
  // A passenger is a live player, still separately aimable. Keep only the
  // driver's id on the passenger, so there is no second seat to get stale.
  const rider=(g,p)=>g.players.find(q=>q.riding===p.id);
  function mountable(g,p,q){
    return p!==q&&q.pigForm&&handsFree(q)&&handsFree(p)&&!p.shove&&!q.shove&&p.riding==null&&
      !rider(g,q)&&!held(g,p)&&dist(p,q)<1.9&&api.clearSegment(g,p,q,.15);
  }
  function dismount(g,p){
    if(p.riding==null)return;
    const mount=g.players.find(q=>q.id===p.riding)||p;
    delete p.riding;
    p.jump=0;p.moving=0;p.run=false;
    // Search both flanks, then the back. The current shared position is a
    // safe fallback in a narrow corner, since players can pass one another.
    for(const d of [1.09,.72,.44])for(const a of [1,-1,2,1.5,-1.5,0,.5,-.5]){
      const angle=mount.yaw+a*Math.PI/2;
      const spot={x:p.x+d*Math.sin(angle),z:p.z+d*Math.cos(angle)};
      if(overlap(spot,.32)||!api.clearSegment(g,p,spot,.31)||Math.abs(floorY(p)-floorY(spot))>.36||
        g.players.some(q=>q!==p&&q!==mount&&q.hp==='up'&&dist(spot,q)<.54))continue;
      Object.assign(p,spot);return;
    }
  }
  function detach(g,p){
    const q=rider(g,p);
    if(q)dismount(g,q);
    dismount(g,p);
  }
  function syncRide(g,p){
    if(p.riding==null)return;
    const q=g.players.find(m=>m.id===p.riding);
    if(!q?.pigForm||!handsFree(q)||!handsFree(p)||p.shove||q.shove){
      dismount(g,p);return;
    }
    Object.assign(p,{x:q.x,z:q.z,moving:q.moving,steps:q.steps,jump:q.jump,run:false,crouch:false,lean:0});
  }
  function mount(g,p,q){
    if(!mountable(g,p,q))return;
    p.riding=q.id;p.held=0;
    delete p.glide;delete p.shove;
    syncRide(g,p);
    emit(g,'ride',p,q.id,p.name);
  }
  function spiritWalk(g,p,[f,s,yaw,pitch,shift,ctrl],dt){
    const len=Math.max(1,Math.hypot(f,s)),speed=(p.snow!=null?3.5:6)*dt/len;
    const dx=(s*Math.cos(yaw)-f*Math.sin(yaw))*speed,dz=(-f*Math.cos(yaw)-s*Math.sin(yaw))*speed;
    p.yaw=yaw;p.pitch=clamp(pitch,-1.34,1.34);
    if(p.snow!=null){
      const q={x:p.x+dx,z:p.z+dz};
      if(!overlap(q,.32)&&!doorPanels(g).some(d=>inside(q,d,.32)))Object.assign(p,q);
    }else{
      if(onMap({x:p.x+dx,z:p.z}))p.x+=dx;
      if(onMap({x:p.x,z:p.z+dz}))p.z+=dz;
      p.altitude=clamp((p.altitude??1.6)+((shift?1:0)-(ctrl?1:0))*dt*3,.35,3.05);
    }
  }
  function release(g,p){
    detach(g,p);
    if(p.snow==null)return;
    g.snowmen[p.snow]={x:p.x,z:p.z};delete p.snow;
  }
  function trick(g,p,key){
    if(key==='spirit'){
      release(g,p);p.spirit=!p.spirit;return;
    }
    if(!p.spirit||typeof key!=='string'||!Object.hasOwn(tricks,key)||p.timers?.[key]>g.elapsed)return;
    const closest=(list,valid,r)=>list.reduce((best,q,i)=>valid(q,i)&&dist(q,p)<(best<0?r:dist(list[best],p))?i:best,-1);
    if(key==='use'){
      const i=closest(doors,(q,i)=>g.open[i]&&g.broken?.[i]==null,2.7);
      if(i<0||!toggleDoor(g,i,{x:p.x,z:p.z,id:p.id}))return;
    }else if(key==='flash'){
      if(g.switchUntil>g.elapsed)delete g.switchUntil;
      else g.switchUntil=g.elapsed+5;
      emit(g,'buzz',p);
    }else if(key==='throw'){
      const i=closest(finds,(q,i)=>!g.picked[i],2.7);
      if(i<0)return;
      const q=finds[i];
      g.picked[i]=true;
      dropOne(g,{...p,x:q.x,z:q.z,inventory:[{kind:'prop',id:i}],equipped:'prop'},'prop',true);
    }else if(key==='ball'){
      if(p.snow!=null)release(g,p);
      else{
        const i=closest(g.snowmen,(_,i)=>!g.players.some(q=>q.snow===i),100);
        if(i<0)return;
        Object.assign(p,{...g.snowmen[i],snow:i});
      }
    }else emit(g,'boo',p);
    (p.timers??={})[key]=g.elapsed+tricks[key][1];
  }
  function ice(g,p,dx,dz,dt){
    if(!dt)return;
    if(g.effect?.kind!=='ice'||!/Коридор|переход/.test(zone(p))||doors.some(o=>dist(o,p)<2.35)){
      delete p.glide;movePlayer(g,p,dx,dz);return;
    }
    const v=p.glide??={x:0,z:0};
    const a=1-Math.exp(-dt*(dx||dz?3.1:1.85));
    v.x+=(dx/dt-v.x)*a;v.z+=(dz/dt-v.z)*a;
    movePlayer(g,p,v.x*dt,v.z*dt);
    const speed=Math.hypot(v.x,v.z);
    if(speed<1.6||p.skidUntil>g.elapsed)return;
    for(const q of g.players)if(q!==p&&q.riding==null&&handsFree(q)&&dist(p,q)<.77&&!blocked(p,q,g)&&
      v.x*(q.x-p.x)+v.z*(q.z-p.z)>0){
      q.shove={x:v.x/speed,z:v.z/speed,at:g.elapsed,side:1};
      p.skidUntil=q.skidUntil=g.elapsed+.7;
      v.x*=-.47;v.z*=-.47;break;
    }
  }
  // Simulation and renderer evaluate the very same flight. A catch and a
  // second throw change its origin, never the absolute detonation time.
  function bombPosition(g,b,time=g.elapsed){
    const owner=g.players.find(p=>p.id===b.carrier);
    if(owner)return {x:owner.x,z:owner.z,y:eyeY(owner)-.31};
    if(b.fromX==null)return {x:b.x,z:b.z,y:api.groundY(b)+.169};
    const age=Math.max(0,time-(b.at??b.until-fuse)),again=b.at!=null;
    const windup=again?0:clamp(age/.16,0,1),flight=clamp(again?age/.68:(age-.16)/.94,0,1);
    const roll=clamp((age-(again?.68:1.10))/.67,0,1);
    const k=flight*.90+.10*roll*(2-roll);
    const x=b.fromX+(b.x-b.fromX)*k,z=b.fromZ+(b.z-b.fromZ)*k;
    const floor=api.groundY({x,z})+.169,from=b.y+.34*windup;
    const arc=(b.y>2?.54:1.06)*4*flight*(1-flight);
    const bounce=.38*Math.abs(Math.sin(2*Math.PI*roll))*(1-roll);
    return {x,z,y:Math.max(floor,from+(api.groundY(b)+.169-from)*flight+arc)+bounce,age,roll,flight};
  }
  function releaseBomb(b,p){
    Object.assign(b,{x:p.x,z:p.z});delete b.carrier;delete b.fromX;
  }
  function reach(g,p,range){
    const from=api.eyes(g,p);
    let point=from,sy=eyeY(p)-.18*from.lean**2;
    for(let i=1;i<=Math.ceil(range/.22);i++){
      const d=Math.min(range,i*.22);
      const q={x:from.x-d*Math.sin(p.yaw),z:from.z-d*Math.cos(p.yaw)};
      const y=sy+d*Math.tan(p.pitch);
      if(!onMap(q)||!clear(g,from,q)||y>floorY(q)+3.36)break;
      point=q;
      if(y<=floorY(q)+.15)break;
    }
    return point;
  }
  function handleBomb(g,p,key){
    const hand=held(g,p);
    if(hand){
      if(key==='throw'&&handsFree(p)){
        releaseBomb(hand,p);
        Object.assign(hand,reach(g,p,10),{fromX:p.x,fromZ:p.z,y:eyeY(p)-.28,at:g.elapsed,by:p.id});
      }
      return !['jump','flash','cease'].includes(key);
    }
    if(key!=='use'||!handsFree(p))return false;
    for(const b of g.bombs){
      if(b.carrier!=null||b.until<=g.elapsed||b.by===p.id&&g.elapsed-b.at<.45)continue;
      const pos=bombPosition(g,b);
      if(dist(p,pos)>1.65||pos.y>eyeY(p)+.52||!clear(g,p,pos))continue;
      equip(p,null);b.carrier=p.id;return true;
    }
    return false;
  }
  function hitMonster(g,p,m,amount){
    m.health=Math.max(0,m.health-amount);
    if(!m.health)frag(g,p||null,m);
  }
  function blast(g,point,owner,rocket=false){
    emit(g,'boom',point);attract(g,point,36);
    let hit=false;
    const r=rocket?3.7:4.5;
    for(const p of g.players){
      const d=dist(point,p);
      if(d>=r||!clear(g,point,p)||!handsFree(p)||p.safe>0)continue;
      const damage=Math.ceil((rocket?80:65)-(rocket?60:50)*d/r);
      hurt(g,p,damage,rocket?'Подаркомёт':'Граната',owner);hit||=p!==owner;
    }
    for(const m of actors(g)){
      const d=dist(point,m);
      if(m.respawnAt||d>=r||!clear(g,point,m))continue;
      hitMonster(g,owner,m,Math.ceil((rocket?190:155)*(1-.72*d/r)));hit=true;
    }
    return hit;
  }
  function bombs(g){
    for(const b of g.bombs){
      if(b.carrier!=null){
        const p=g.players.find(p=>p.id===b.carrier);
        if(!p||!handsFree(p))releaseBomb(b,p||b);
        else{b.x=p.x;b.z=p.z;}
      }
      if(b.until<=g.elapsed)blast(g,bombPosition(g,b,b.until),g.players.find(p=>p.id===b.by));
    }
    if(g.bombs.some(b=>b.until<=g.elapsed))g.bombs=g.bombs.filter(b=>b.until>g.elapsed);
  }
  function push(g,q,p){
    if(q.hp){
      if(handsFree(q))q.shove={x:-Math.sin(p.yaw),z:-Math.cos(p.yaw),at:g.elapsed,side:-1};
    }else{
      for(let i=0;i<10;i++){
        const point={x:q.x-.17*Math.sin(p.yaw),z:q.z-.17*Math.cos(p.yaw)};
        if(overlap(point,.32)||doorPanels(g).some(d=>inside(point,d,.32)))break;
        Object.assign(q,point);
      }
      q.repath=0;q.route=[];
    }
  }
  function shoot(g,p,q){
    const gun=guns[p.weapon],s=chart(g,p);
    s.shots++;
    const valid=q&&!(q.safe>0),kind=p.weapon;
    const projectile=kind==='orange'||kind==='rocket';
    emit(g,'shot',p,p.id,valid&&!projectile?(q.hp?gun.pvp:gun.hit):0);
    attract(g,p,kind==='orange'?7:30);
    if(projectile){
      const point=q||reach(g,p,gun.range),d=dist(p,point);
      g.projectiles.push({kind,x:point.x,z:point.z,y:clamp(eyeY(p)+d*Math.tan(p.pitch),floorY(point)+.2,floorY(point)+3.2),
        fromX:p.x,fromZ:p.z,fromY:eyeY(p)-.18,at:g.elapsed,until:g.elapsed+Math.max(.09,d/(kind==='orange'?18:28)),by:p.id});
      return;
    }
    if(!valid)return;
    s.hits++;
    if(kind==='shotgun')push(g,q,p);
    if(kind==='snow'&&!(q.thawUntil>g.elapsed)){
      if(q.hp){
        q.icedUntil=q.stunUntil=g.elapsed+2.35;delete q.trigger;
      }else{
        q.frozenUntil=g.elapsed+3;
        if(q===g.zasvet&&q.phase==='hold'){
          for(const held of g.players)if(held.captive==='hold'){delete held.captive;held.safe=2;}
          q.phase='patrol';q.target=null;
        }
      }
      q.thawUntil=g.elapsed+5.5;
    }
    const falloff=kind==='shotgun'?clamp(1.3-dist(q,p)*.1,.38,1):1;
    if(q.hp)hurt(g,q,Math.ceil(gun.pvp*falloff),p.name,p);
    else hitMonster(g,p,q,Math.ceil(gun.hit*falloff));
  }
  function impacts(g){
    for(const shot of g.projectiles){
      if(g.elapsed<shot.until)continue;
      const p=g.players.find(q=>q.id===shot.by);
      const start={x:shot.fromX,z:shot.fromZ};
      // A closed door can still stop a slow shot.
      const point=clear(g,start,shot)?shot:start;
      let hit=false;
      if(shot.kind==='rocket')hit=blast(g,point,p,true);
      else{
        const q=[...actors(g),...g.players].filter(q=>q!==p&&!q.respawnAt&&(!q.hp||handsFree(q)&&!q.safe)&&
          dist(point,q)<.94&&clear(g,point,q)).sort((a,b)=>dist(point,a)-dist(point,b))[0];
        emit(g,'splat',point,q?.id);
        if(q){
          if(q.hp){hurt(g,q,20,'Мандарин',p);q.splatUntil=g.elapsed+1.25;}
          else{hitMonster(g,p,q,42);q.rest=Math.max(q.rest,.85);}
          hit=true;
        }
      }
      if(hit&&p)chart(g,p).hits++;
    }
    if(g.projectiles.length)g.projectiles=g.projectiles.filter(s=>s.until>g.elapsed);
  }
  function restoreTorch(p){
    if(p.backlight&&handsFree(p)&&p.energy>0)p.torch=true;
    delete p.backlight;
  }
  function update(g,dt){
    const t=g.elapsed;
    if(g.effect?.until<=t){
      if(g.effect.kind==='twin')removeExtra(g,'twin');
      if(g.effect.kind==='blackout')g.players.forEach(restoreTorch);
      delete g.effect;
    }
    if(g.hunt.eventAt<=t){
      const choices=Object.keys(events).filter(k=>k!==g.hunt.lastEvent);
      startEvent(g,choices[Math.floor(Math.random()*choices.length)]);
    }
    if(g.power&&g.midnightAt==null)midnight(g);
    for(const p of g.players){
      if(p.stunUntil<=t)delete p.stunUntil;
      if(p.hp==='up'&&p.hidden>=0)chart(g,p).hidden+=dt;
      if(p.pigForm&&(p.hp!=='up'||(g.danceAt!=null?!dancing(g):!amount(p,'pig')))){
        detach(g,p);delete p.pigForm;
      }
      if(p.combo&&(!p.pig?.out||t-p.comboAt>2))delete p.combo;
      if(g.effect?.kind==='blackout'){
        p.backlight??=p.torch;
        if(!handsFree(p))p.backlight=false;
        p.torch=false;p.pulseUntil=0;
      }
    }
    impacts(g);
  }
  function end(g){
    for(const key of ['gift','santa','twin'])removeExtra(g,key);
    for(const key of ['weapons','gifts','snowmen','projectiles','effect','midnightAt','danceAt','switchUntil'])delete g[key];
    if(g.hunt)for(const key of ['charts','eventAt','lastEvent'])delete g.hunt[key];
    for(const p of g.players){
      detach(g,p);restoreTorch(p);
      if(p.thawUntil&&p.stunUntil===p.icedUntil)delete p.stunUntil;
      delete p.icedUntil;
      if(p.shieldUntil>g.elapsed)p.safe=0;
      for(const key of ['weapon','shieldUntil','infiniteUntil','splatUntil','thawUntil','pigForm','combo','comboAt','spirit','snow','altitude','timers','glide','skidUntil'])delete p[key];
    }
    for(const m of actors(g))for(const key of ['rank','frozenUntil','thawUntil'])delete m[key];
  }
  return {init,finish,recordDeath,offer,swap,gift,chart,events,midnight,paused,dancing,squeeze,tricks,trick,release,spiritWalk,
    mount,syncRide,rider,detach,dismount,ice,held,bombPosition,handleBomb,bombs,guns,shoot,update,end};
}
if(typeof module!=='undefined')module.exports=schoolFestival;
