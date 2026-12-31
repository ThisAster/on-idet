// The same simulation runs locally and on the room server. Private observations
// survive room serialization, but are stripped before either network encoding.
function schoolHunt(api){
  const {route,path,dist,inside,clamp,overlap,hitsSolid,hit,canSee,blocked,doorPanels,drive,zone,
    lockers,lockerFront,emit,attract,levels,breaker,doors,toggleDoor,doorGate,locked,dropOne,eyeY,floorY,eyes}=api;
  const point=({x,z})=>({x,z});
  const thresholds=[0,4,3,2],lifetimes=[0,60,180,Infinity];
  const basement=[[-26,8],[-26,13],[-29.15,16],[-29.15,29.5],[0,29.5],[26,29.5],[26,15],[26,8]];
  const main=[...route.slice(0,5),[0,-16],[0,2],[0,8],[-30,8]];
  const old=route.slice(5,11).concat([[0,-36],[26,-36]]);
  const patrols=[main,old,route.concat(basement)];
  const junctions={
    bridge:[[-26,-26],[26,-26]],gym:[[-29.35,.5],[-.65,.5]],
    library:[[.65,.5],[10,7.3]],panel:[[-26,8.35],[-29.15,19.5]]
  };
  function init(g){
    g.hunt={solo:g.players.length===1,profiles:{},stats:{},plans:{},casts:{},throws:0};
    for(const p of g.players)g.hunt.stats[p.id]={routes:0,intercepts:0,dodges:0};
    if(g.zasvet){
      g.hunt.z={nextTrap:8,nextFalse:15};
      g.shards=[];g.trail=[];
    }
  }
  function finish(g){
    if(!g.hunt)return;
    if(g.d)g.results=g.hunt.stats;
    for(const m of g.enemies){
      for(const field of ['tracked','witness','scout','cast','predicting','bait','baitUntil','followPanel'])delete m[field];
    }
    delete g.hunt;
  }
  function patrol(g,m){
    const i=g.enemies.indexOf(m);
    if(i===2)return patrols[2];
    if(g.enemies.length===1)return patrols[2];
    if(g.enemies.length===2&&Math.floor(g.elapsed/55)%2===i)return patrols[2];
    return patrols[i]||route;
  }
  const keyOf=(g,m)=>m===g.zasvet?'z':String(g.enemies.indexOf(m));
  function memory(g,m,p){
    const key=keyOf(g,m)+'/'+p.id;
    return g.hunt.profiles[key]??={};
  }
  function prune(g,h){
    const cutoff=g.elapsed-lifetimes[g.d];
    while(h.times.length&&h.times[0]<=cutoff)h.times.shift();
  }
  function learned(g,m,p,topic){
    if(!g.d||!g.hunt)return;
    const h=memory(g,m,p)[topic];
    if(!h)return;
    prune(g,h);
    if(h.times.length>=thresholds[g.d])return h.value;
  }
  function observe(g,m,p,topic,value=1){
    if(!g.d||!g.hunt)return;
    const h=memory(g,m,p)[topic]??={times:[],value};
    prune(g,h);
    if(h.value!==value){
      h.times.shift();
      if(h.times.length)return;
      h.value=value;
    }
    h.times.push(g.elapsed);
    if(h.times.length>thresholds[g.d])h.times.shift();
    if(h.times.length===thresholds[g.d]){
      g.hunt.stats[p.id].known=true;
      if(m===g.zasvet)g.hunt.stats[p.id].glass=true;
      else g.hunt.stats[p.id].ravil=true;
    }
  }
  function hide(g,m,p,index){
    if(!g.d)return;
    observe(g,m,p,'cupboard',index);
    const book=g.hunt.casts[p.id]??={};
    const entry=book[index]??={at:-1,count:0};
    if(entry.at!==g.elapsed){entry.at=g.elapsed;entry.count++;}
    if(learned(g,m,p,'cupboard')===index){
      const stats=g.hunt.stats[p.id];
      if(stats.locker==null||entry.count>=book[stats.locker].count)stats.locker=index;
    }
  }
  function locker(g,m){
    const p=g.players.find(q=>q.id===m.tracked);
    if(!p)return;
    const idx=learned(g,m,p,'cupboard');
    if(idx!=null&&dist(lockers[idx],m)<5)return idx;
  }
  // A slammed door is only attributable if the hunter saw the player
  // before the leaf closed. It still has to see which exit they used.
  function closeDoor(g,p,d){
    if(!g.d||!g.hunt||g.power)return;
    const topic=d.label==='Спортзал'?'gym':d.label==='Библиотека'?'library':null;
    if(!topic||zone(p)!==d.label)return;
    for(const m of g.enemies){
      if(!canSee(g,m,p))continue;
      m.witness={id:p.id,topic,until:g.elapsed+15};
      predict(g,m,p,topic);
    }
  }
  function thrown(g,p){
    if(!g.d||!g.hunt)return;
    for(const m of g.enemies)if(canSee(g,m,p)){
      m.cast={...point(p),id:p.id,at:g.elapsed,xDir:-Math.sin(p.yaw),zDir:-Math.cos(p.yaw)};
    }
  }
  function doubt(g,m,noise){
    if(!g.d||!m.cast||g.elapsed-m.cast.at>3)return false;
    const p=g.players.find(p=>p.id===m.cast.id);
    if(!p||!learned(g,m,p,'decoy'))return false;
    const dx=m.cast.x-noise.x,dz=m.cast.z-noise.z,k=2.4/Math.max(1,Math.hypot(dx,dz));
    const q={x:m.cast.x+dx*k,z:m.cast.z+dz*k};
    m.noise={...point(overlap(q,.4)?m.cast:q),until:g.elapsed+4};
    return true;
  }
  function lengthTo(g,a,b){
    if(dist(a,b)<.6)return dist(a,b);
    const steps=path(a,b,g);
    if(!steps.length)return Infinity;
    let length=0;
    for(const q of steps){length+=dist(a,q);a=q;}
    return length;
  }
  function panel(g,actor){
    const rank=g.enemies.filter(m=>!m.respawnAt).map(m=>({m,busy:m.target!=null||m.state==='chase',cost:lengthTo(g,m,breaker)}))
      .sort((a,b)=>a.busy-b.busy||a.cost-b.cost);
    const limit=g.d===3?2:g.d===2&&!rank[1]?.busy?2:1;
    for(const [i,{m}] of rank.entries()){
      m.checkPanel=i<limit;m.repath=0;
      if(m.checkPanel&&actor&&canSee(g,m,actor)){
        predict(g,m,actor,'panel');
        m.followPanel={id:actor.id,until:g.elapsed+10};
      }
    }
  }
  // An intercept is committed before the actual exit is observed.
  function predict(g,m,p,topic){
    const h=g.hunt;
    if(!g.d||g.power||h.plans[p.id]||m.predicting)return;
    const side=learned(g,m,p,topic);
    if(side==null)return;
    const [x,z]=junctions[topic][side],goal={x,z};
    let best,score=Infinity;
    for(const rival of g.d===3?g.enemies:[m]){
      if(rival.respawnAt||rival.predicting||rival.retreatUntil>g.elapsed||rival.inspect?.seen||
        rival!==m&&rival.target!=null||topic==='panel'&&!rival.checkPanel||
        rival.checkPanel&&topic!=='panel')continue;
      const length=lengthTo(g,rival,goal);
      const eta=length/(rival===m?levels[g.d].hunt:levels[g.d].patrol);
      if(eta<score&&eta<=dist(p,goal)/3.42+1.6){score=eta;best=rival;}
    }
    if(!best)return;
    const until=g.elapsed+Math.min(18,dist(p,goal)/3.42+4);
    h.plans[p.id]={topic,side,goal,source:keyOf(g,m),hunter:keyOf(g,best),until};
    best.predicting=p.id;best.repath=0;
  }
  function crossing(p,topic){
    if(topic==='bridge')return p.z<-18.5&&p.z>-33.5&&Math.abs(p.x)>24?Number(p.x>0):null;
    if(topic==='gym')return p.z>-3&&p.z<4?p.x<-28?0:p.x>-2?1:null:null;
    if(topic==='library')return p.x<2&&Math.abs(p.z-.5)<2?0:p.z>6&&Math.abs(p.x-10)<2?1:null;
    if(topic==='panel')return p.z>18&&p.x<-27?1:p.z<10&&Math.abs(p.x+26)<2?0:null;
  }
  function review(g){
    for(const [id,plan] of Object.entries(g.hunt.plans)){
      const p=g.players.find(q=>q.id===+id),m=g.enemies[plan.hunter];
      if(!m||m.respawnAt){delete g.hunt.plans[id];continue;}
      const side=p&&crossing(p,plan.topic);
      const expired=g.elapsed>=plan.until||!p||p.hp!=='up'||g.power;
      if(!expired){
        if(!plan.hit&&dist(m,plan.goal)<2.1&&dist(p,plan.goal)>2.1)plan.first=true;
        if(side===plan.side&&!plan.hit){
          plan.hit=true;
          g.hunt.stats[id].routes++;
        }
        if(plan.hit&&plan.first&&dist(m,plan.goal)<3&&dist(p,plan.goal)<3&&canSee(g,m,p)){
          g.hunt.stats[id].intercepts++;
        }else if(side==null||side===plan.side)continue;
      }
      if(!plan.hit&&!expired)g.hunt.profiles[plan.source+'/'+id]?.[plan.topic]?.times.shift();
      delete m.predicting;delete g.hunt.plans[id];
    }
  }
  function ignore(g,m,p){
    return !g.power&&m.bait===p.id&&m.baitUntil>g.elapsed&&dist(m,p)>3;
  }
  function think(g,m,p){
    if(!g.d)return;
    if(p){
      const changed=m.tracked!==p.id;
      if(changed){
        m.tracked=p.id;
        if(m.witness?.id!==p.id)m.witness=null;
        m.scout=false;
      }
      if(m.cast?.id===p.id&&g.elapsed-m.cast.at<3){
        const c=m.cast;
        if((p.x-c.x)*c.xDir+(p.z-c.z)*c.zDir< -1.65){
          observe(g,m,p,'decoy');delete m.cast;
        }
      }
      if(m.scout===false){
        const friend=g.players.find(q=>q!==p&&canSee(g,m,q));
        if(friend)m.scout={...point(friend),start:point(m)};
      }
      if(m.scout&&dist(m,m.scout.start)>8&&dist(p,m.scout)>10&&!g.power&&m.target===p.id){
        if(learned(g,m,p,'bait')&&dist(m,p)>3){
          m.bait=p.id;m.baitUntil=g.elapsed+3;m.noise={...m.scout,until:g.elapsed+5};
        }
        observe(g,m,p,'bait');m.scout=null;
      }
      let topic;
      if(p.z> -17.9&&p.z< -14&&Math.abs(p.x)<23)topic='bridge';
      if(p.x< -2&&p.x> -28&&p.z> -5&&p.z<6)topic='gym';
      if(p.x>2&&p.x<17&&p.z> -5&&p.z<6)topic='library';
      if(m.followPanel?.id===p.id&&m.followPanel.until>g.elapsed)topic='panel';
      const last=m.witness;
      if(last&&last.until>g.elapsed){
        const side=crossing(p,last.topic);
        if(side!=null){
          observe(g,m,p,last.topic,side);
          if(last.topic==='panel')delete m.followPanel;
          m.witness=null;
        }
      }
      if(topic&&(m.witness?.topic!==topic||m.witness.until<g.elapsed)){
        m.witness={id:p.id,topic,until:g.elapsed+15};
        predict(g,m,p,topic);
      }
    }
    if(!p&&m.seen<=0)m.scout=false;
    if(m.predicting&&!p){
      const plan=g.hunt.plans[m.predicting];
      if(plan)return plan.goal;
    }
  }

  const alive=p=>p&&p.hp==='up'&&p.hidden<0&&!p.stunUntil&&!p.captive&&p.safe<=0;
  const fits=(g,q,r=.33)=>!overlap(q,r)&&!doorPanels(g).some(o=>inside(q,o,r));
  const clear=(g,a,b,r=.31)=>!hitsSolid(a,b,r)&&!doorPanels(g).some(o=>hit(a,b,o,r));
  const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
  const ahead=(a,angle,len)=>({x:a.x+Math.sin(angle)*len,z:a.z+Math.cos(angle)*len});
  function phase(g,z,name){
    z.phase=name;z.since=g.elapsed;z.repath=0;z.rest=0;
    z.state=name==='patrol'||name==='flee'?'patrol':'chase';
  }
  function ray(g,p,z){
    if(!alive(p)||p.cam>=0||!(p.torch||p.pulseUntil>g.elapsed))return false;
    const o=eyes(g,p),len=dist(o,z);
    if(len>17||blocked(o,z,g)||hitsSolid(o,z,0))return false;
    const forward=-(z.x-o.x)*Math.sin(p.yaw)-(z.z-o.z)*Math.cos(p.yaw);
    const y=floorY(z)+(z.phase==='patrol'?1.86:z.phase==='hold'?1.48:.82)-eyeY(p);
    return forward>0&&(forward*Math.cos(p.pitch)+y*Math.sin(p.pitch))>Math.hypot(len,y)*.982;
  }
  function door(g,z,i){
    if(locked(g,doorGate[i]))return;
    if(z.hitDoor!==i||g.elapsed-z.hitAt>3)z.strikes=0;
    z.hitDoor=i;z.hitAt=g.elapsed;z.strikes++;
    emit(g,'zDoor',doors[i],null,i);
    z.rest=.55;
    if(z.strikes<2)return;
    if(toggleDoor(g,i,z)){
      if(g.d===3&&doorGate[i]<0)(g.broken??={})[i]=g.elapsed;
      z.strikes=0;
    }
  }
  function walkZ(g,z,goal,dt,speed){
    if(g.mayhem&&g.power)speed*=1.1;
    const was=point(z);
    if(z.rest>0)return;
    if(dist(z,goal)<.05)return;
    const h=g.hunt.z;
    // At a sharp bend momentum briefly carries the palms along the old heading.
    if(z.phase==='chase'&&h.velocity&&clear(g,z,goal)){
      const delta=bearing(z,goal)-h.velocity.angle;
      if(Math.cos(delta)<.3&&!(h.slipUntil>g.elapsed)){
        h.slipUntil=g.elapsed+.19;h.slide=h.velocity.angle;
      }
    }
    if(z.phase==='chase'&&h.slipUntil>g.elapsed){
      const slide=ahead(z,h.slide,dt*speed*.57);
      if(fits(g,slide)&&clear(g,z,slide))Object.assign(z,slide);
      delete h.velocity;
    }else drive(g,z,goal,dt,speed);
    if(dist(was,z)>.001){
      z.yaw=bearing(was,z);
      if(z.phase==='chase'&&!(h.slipUntil>g.elapsed))h.velocity={angle:z.yaw};
    }
    if(z.state==='chase'&&dist(was,z)>.001){
      if(!g.trail.length||dist(g.trail.at(-1),z)>2)g.trail.push({...was,until:g.elapsed+2.6});
    }
  }
  function patrolZ(g,z,dt){
    const h=g.hunt.z,t=g.elapsed;
    let goal;
    if(h.noise?.until>t&&dist(z,h.noise)>.6)goal=h.noise;
    else {
      const area=patrols[2];
      z.home%=area.length;
      const [x,y]=area[z.home];
      goal={x,z:y};
      if(dist(z,goal)<.78)z.home=(z.home+1)%area.length;
    }
    if(z.phase==='flee'){
      if(!h.escape||dist(z,h.escape)<1){
        const away=route.map(([x,z])=>({x,z})).filter(q=>dist(z,q)>8);
        h.escape=away.sort((a,b)=>dist(h.origin,b)-dist(h.origin,a))[0];
      }
      goal=h.escape;
    }
    const pace=(g.d===3?5.05:4.35)*(g.power?1.15:1);
    walkZ(g,z,goal,dt,z.phase==='flee'?7.4:pace);
  }
  function running(g,p){
    // Sample an actual footfall. A silent change of direction cannot update it.
    const z=g.zasvet,h=g.hunt.z,t=g.elapsed;
    if(z.respawnAt||z.phase!=='patrol'||z.coolUntil>t||h.listenAt>t||p.jump>0||!alive(p))return;
    const range=(g.d===3?14:10)*(blocked(z,p,g)?.5:1);
    if(dist(z,p)>range)return;
    h.noise={...point(p),until:t+3.5};
    h.listenAt=t+1.25;
  }
  function retreat(g,z,p){
    const h=g.hunt.z;
    h.origin=point(p||z);h.escape=null;h.noise=null;delete h.velocity;
    z.target=null;z.ceiling=0;z.focus=0;
    z.coolUntil=g.elapsed+(g.d===3?25:35);
    phase(g,z,'flee');
  }
  function grab(g,z,p){
    if(!alive(p)||dist(z,p)>1.21||!clear(g,z,p,.1))return false;
    z.target=p.id;z.yaw=bearing(z,p);
    phase(g,z,'hold');
    const dest=ahead(z,z.yaw,.94);
    if(fits(g,dest)&&clear(g,p,dest))Object.assign(p,dest);
    else if(dist(z,p)<.77){
      const back=ahead(p,z.yaw,-.94);
      if(fits(g,back)&&clear(g,z,back))Object.assign(z,back);
    }
    Object.assign(p,{captive:'hold',jump:0,run:false,crouch:false,torch:false,pulseUntil:0,cam:-1,lean:0,moving:0,restore:0,held:0});
    delete p.shove;
    emit(g,'zGrab',z,p.id);
    return true;
  }
  function throwPlayer(g,z,p){
    // Sweep a player-sized disc along candidate rays. Stop short of the first
    // obstacle, including glass, lockers, moving doors and the edge of stairs.
    let goal=point(p),best=Infinity;
    for(let i=0;i<20;i++){
      const angle=z.yaw+i*Math.PI/10;
      let end=point(p),len=0;
      for(let j=1;j<=75;j++){
        const next=ahead(p,angle,j*.1);
        if(!fits(g,next)||!clear(g,end,next)||Math.abs(floorY(p)-floorY(next))>.38)break;
        end=next;len=j*.1;
      }
      if(len<.2)continue;
      const cost=len+(len<1.6?10:0)+(Math.cos(angle-z.yaw)<-.3?7:0);
      if(cost<best){best=cost;goal=end;}
    }
    const duration=clamp(dist(p,goal)/11,.22,.59);
    p.captive='thrown';
    p.flight={...point(p),to:goal,at:g.elapsed,duration};
    emit(g,'zThrow',z,p.id);
    retreat(g,z,p);
  }
  function land(g,p){
    const first=g.hunt.throws++===0;
    delete p.flight;delete p.captive;
    const fatal=g.mayhem?api.combat.hurt(g,p,45,'zasvet'):!(first&&g.hunt.solo)&&Math.random()<(g.d===3?.2:.1);
    p.torch=false;p.jump=0;p.lean=0;
    if(p.inventory.length&&Math.random()<.22)dropOne(g,p,p.inventory[Math.floor(Math.random()*p.inventory.length)].kind);
    if(fatal){p.hp='down';p.bleed=levels[g.d].save;}
    else{
      const duration=g.d===3?5:3;
      p.stunUntil=g.elapsed+duration;p.safe=duration+2;
    }
    attract(g,p,22);
    emit(g,'zImpact',p,p.id,fatal);
  }
  function victims(g){
    for(const p of g.players){
      if(p.stunUntil&&p.stunUntil<=g.elapsed)delete p.stunUntil;
      const f=p.flight;
      if(!f)continue;
      const k=clamp((g.elapsed-f.at)/f.duration,0,1);
      const q={x:f.x+(f.to.x-f.x)*k,z:f.z+(f.to.z-f.z)*k};
      const ok=fits(g,q,.31)&&clear(g,p,q,.3);
      if(ok)Object.assign(p,q);
      if(!ok||k>=1)land(g,p);
    }
  }
  function senses(g,z,dt,players){
    const h=g.hunt.z,t=g.elapsed;
    for(const p of players){
      if(p.voice===3&&p.voiceUntil>t){
        const source=p.hidden>=0?lockerFront(p.hidden):p;
        if(dist(z,source)<24*levels[g.d].hearing*(blocked(z,source,g)?.5:1)*(p.hidden>=0?.55:1))
          h.noise={...point(source),until:t+7};
      }
    }
    if(g.decoy&&(t>g.decoy.until||players.some(p=>alive(p)&&dist(p,g.decoy)<1.9&&!blocked(p,g.decoy,g)))){
      emit(g,'zCrack',g.decoy);g.decoy=null;
    }
    g.shards=g.shards.filter(s=>{
      if(s.until<t)return false;
      if(!players.some(p=>alive(p)&&dist(p,s)<1.4&&!blocked(p,s,g)))return true;
      emit(g,'zCrack',s);g.shatter={...point(s),at:t};h.noise={...point(s),until:t+9};
      return false;
    });
    if(z.phase!=='patrol')return;
    if(t>h.nextTrap&&zone(z).includes('Коридор')&&fits(g,z,.52)){
      g.shards.push({...point(z),until:t+40});if(g.shards.length>3)g.shards.shift();
      h.nextTrap=t+14;
    }
    if(t>h.nextFalse&&fits(g,z,.54)){
      g.decoy={...point(z),yaw:z.yaw,at:t,until:t+6};h.nextFalse=t+23;
    }
    if(z.coolUntil>t)return;
    const lit=players.find(p=>ray(g,p,z));
    if(z.litBy!==lit?.id)z.focus=0;
    z.litBy=lit?.id??null;
    z.focus=lit?Math.min(1,(z.focus||0)+dt/.75):0;
    const sight=(g.d===3?8:7)+(g.power?2:0);
    return lit&&z.focus>=1?lit:players.find(p=>alive(p)&&dist(p,z)<sight&&canSee(g,z,p));
  }
  function transform(g,z,p){
    const h=g.hunt.z;
    h.last=point(p);h.climbAt=g.elapsed+2.55;h.usedCeiling=false;h.noted=false;h.fake=false;
    z.yaw=bearing(z,p);z.target=p.id;z.focus=0;
    phase(g,z,'transform');
    emit(g,'zWake',z,p.id);
  }
  function ground(g,z){
    z.ceiling=0;delete z.landing;
    phase(g,z,'chase');
  }
  function warn(g,z,p){
    const h=g.hunt.z;
    const angle=bearing(z,p);
    const side=learned(g,z,p,'dodge');
    const lane=learned(g,z,p,'lane');
    const lead=lane&&p.run&&Math.abs(p.z-8)<2&&Math.sign(p.x-z.x)===lane;
    const q=side?ahead(p,angle+Math.PI/2,side*1.35):lead?{x:p.x+lane*1.3,z:p.z}:point(p);
    z.landing=fits(g,q)&&clear(g,z,q)?q:point(p);
    h.dodge={from:point(p),angle,side:z.landing===q?side:null,id:p.id};
    z.yaw=angle;
    phase(g,z,'warn');emit(g,'zDrop',z,p.id);
  }
  function dodge(g,z,p){
    const h=g.hunt.z,d=h.dodge;
    if(!p||!d||d.id!==p.id||!canSee(g,z,p))return;
    const shift=(p.x-d.from.x)*Math.cos(d.angle)-(p.z-d.from.z)*Math.sin(d.angle);
    if(Math.abs(shift)<.74)return;
    const side=Math.sign(shift);
    if(side===d.side)g.hunt.stats[p.id].dodges++;
    observe(g,z,p,'dodge',side);
  }
  function climb(g,z,p){
    const h=g.hunt.z;
    if(z.z>17||!clear(g,z,p)||dist(p,z)<3.7||dist(p,z)>13||!fits(g,z,.51))return false;
    if(learned(g,z,p,'up'))return false;
    if(learned(g,z,p,'startle')&&!h.fake){
      emit(g,'zClimb',z);h.fake=true;h.climbAt=g.elapsed+1.15;z.rest=.59;
      return false;
    }
    // Approach the nearest wall beside the chase lane before rotating.
    const facing=bearing(z,p);
    let at;
    for(const side of [-1,1]){
      const angle=facing+side*Math.PI/2;
      for(let length=.1;length<2.8;length+=.1){
        const q=ahead(z,angle,length);
        if(!fits(g,q,.52)||!clear(g,z,q,.5)){
          const edge=ahead(z,angle,Math.max(0,length-.24));
          if(clear(g,z,edge)&&(!at||dist(z,edge)<dist(z,at)))at=edge;
          break;
        }
      }
    }
    if(!at)return false;
    h.lookingUp=p.pitch>.65;
    h.wall=at;h.usedCeiling=true;h.steps=p.steps;z.yaw=facing;
    phase(g,z,'rise');emit(g,'zClimb',z,p.id);return true;
  }
  function stepZ(g,z,dt){
    const t=g.elapsed,h=g.hunt.z,age=t-z.since;
    const runners=g.players.filter(p=>p.hp==='up').sort((a,b)=>dist(z,a)-dist(z,b));
    const pace=g.d===3?8:7.15;
    let p=runners.find(p=>p.id===z.target);
    z.rest=Math.max(0,z.rest-dt);z.repath-=dt;
    g.trail=g.trail.filter(s=>s.until>t);
    const detected=senses(g,z,dt,runners);
    if(z.phase==='patrol'){
      if(detected)transform(g,z,detected);
      else patrolZ(g,z,dt);
      return;
    }
    if(z.phase==='hold'){
      if(!p||!p.captive){retreat(g,z,z);return;}
      if(age>=2){throwPlayer(g,z,p);return;}
      const rescuer=runners.find(q=>q!==p&&ray(g,q,z));
      if(rescuer){
        observe(g,z,p,'save',Math.sign(Math.sin(bearing(z,rescuer)-z.yaw))||1);
        delete p.captive;p.safe=2;rescuer.saves++;
        z.blindedAt=t;emit(g,'zFree',z,p.id,rescuer.name);retreat(g,z,p);
      }
      return;
    }
    if(z.phase==='flee'){
      if(age>=2.2)phase(g,z,'return');
      else patrolZ(g,z,dt);
      return;
    }
    if(z.phase==='return'){
      z.ceiling=Math.max(0,z.ceiling-dt*2.7);
      if(age>1.75)phase(g,z,'patrol');
      return;
    }
    if(z.phase==='transform'){
      if(p&&canSee(g,z,p)){h.last=point(p);z.yaw=bearing(z,p);}
      if(age>=2.1){
        ground(g,z);z.deadline=t+(g.d===3?10:7);
        h.flank=p&&learned(g,z,p,'save');
        emit(g,'zRun',z);
      }
      return;
    }
    if(t>=z.deadline){
      z.target=null;z.coolUntil=t+4;
      phase(g,z,'return');return;
    }
    if(z.phase==='warn'){
      if(age>=.71)phase(g,z,'dive');
      return;
    }
    if(z.phase==='dive'){
      z.ceiling=1-clamp(age/.36,0,1)**2;
      if(clear(g,z,z.landing))walkZ(g,z,z.landing,dt,13);
      if(age>=.36){
        dodge(g,z,p);ground(g,z);emit(g,'zLand',z);
        if(p)grab(g,z,p);
      }
      return;
    }
    if(z.phase==='rise'){
      const k=clamp(age/.88,0,1);
      z.ceiling=k*k*(3-2*k);
      if(clear(g,z,h.wall))walkZ(g,z,h.wall,dt,4);
      if(p&&canSee(g,z,p))z.yaw=bearing(z,p);
      if(k===1){
        if(p&&canSee(g,z,p)){
          if(h.lookingUp||p.pitch>.65)observe(g,z,p,'up');
          if(p.steps-h.steps>2.2&&p.run)observe(g,z,p,'startle');
        }
        phase(g,z,'ceiling');
      }
      return;
    }
    if(!p||!canSee(g,z,p))p=runners.find(q=>canSee(g,z,q));
    if(p){
      z.target=p.id;h.last=point(p);
      if(z.phase==='chase'&&!z.rest){
        if(grab(g,z,p))return;
        if(!h.usedCeiling&&t>h.climbAt&&climb(g,z,p))return;
      }
    }
    if(z.phase==='ceiling'){
      if(!p||!clear(g,z,p)||z.z>16||p.z>17){
        z.landing=point(z);h.dodge=null;phase(g,z,'warn');emit(g,'zDrop',z,z.target);
      }else if(dist(z,p)<3.25)warn(g,z,p);
      else walkZ(g,z,p,dt,pace);
      return;
    }
    if(!h.last)return;
    let goal=h.last;
    if(p&&h.flank&&dist(z,p)>3.8){
      const side=ahead(p,bearing(z,p)+Math.PI/2,-h.flank*1.7);
      if(fits(g,side)&&clear(g,z,side))goal=side;
    }
    if(p&&!h.usedCeiling&&Math.abs(p.z-8)<2&&dist(z,p)>4){
      if(learned(g,z,p,'lane')===Math.sign(p.x-z.x))h.climbAt=0;
      if(!h.noted){observe(g,z,p,'lane',Math.sign(p.x-z.x));h.noted=true;}
    }
    walkZ(g,z,goal,dt,pace);
  }
  function step(g,dt){
    if(!g.hunt)return;
    if(g.d)review(g);
    if(!g.zasvet)return;
    victims(g);
    if(!g.zasvet.respawnAt&&(!g.mayhem||!api.combat.paused(g,g.zasvet)))stepZ(g,g.zasvet,dt);
  }
  return {init,panel,patrol,step,hide,locker,closeDoor,thrown,doubt,think,ignore,door,running,finish};
}
if(typeof module!=='undefined')module.exports=schoolHunt;
