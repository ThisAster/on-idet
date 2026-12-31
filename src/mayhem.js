// Optional arcade rules. Only the authoritative simulation chooses targets,
// spends ammo, awards damage or rolls a new monster spawn.
function schoolMayhem(api){
  const {dist,blocked,panes,hit,canSee,eyes,eyeY,floorY,emit,attract,levels,
    handsFree,equip,pig,makeEnemy,route,overlap,inside,doorPanels,seats}=api;
  const magazine=30,reserve=90,reloadTime=1.55,fuse=2.5;
  // Floor sites are paired by area. They do not consume puzzle loot slots.
  const sites=[
    [-2,11],[3.6,13],[-5,8],[6,8],[-14,8],[-21,8],[16,8],[28,8],
    [-23,2],[-17,-2],[-7,-2],[-12,2],[-22,-9.6],[-8,-10],[4,2],[13,-.6],
    [22,.5],[23,-10],[9,-10],[15,-10],[0,-5],[0,-12],[-14,-16],[-26,-16],
    [7,-16],[22,-16],[-30,1],[30,-7],[-26,-28],[26,-26],[-23,-36],[-11,-36],
    [0,-36],[11,-36],[24,-36],[26,-43],[-25,-42],[-10,-44],[0,-43],[10,-41],
    [15,-42],[0,-48],[26,14.4],[15,12],[23,29],[-1,30],[-22,31],[-28,13]
  ].map(([x,z])=>({x,z}));
  const actors=g=>g.zasvet?[...g.enemies,g.zasvet]:g.enemies;
  const clear=(g,a,b)=>!blocked(a,b,g)&&!panes.some(o=>hit(a,b,o));
  const fest=(typeof schoolFestival==='function'?schoolFestival:require('./festival.js'))(api,{
    actors,clear,sites,frag,hurt,respawn,fuse,reserve
  });
  function start(g,rng){
    g.mayhem=true;
    g.crates=[];
    for(let i=0;i<sites.length;i+=2)g.crates.push({site:i+Number(rng()<.5),ready:0});
    g.bombs=[];
    g.hunt.nextBomb=4;
    for(const p of g.players)Object.assign(p,{health:100,gun:true,ammo:magazine,spare:15,frags:0});
    for(const m of actors(g))m.health=m===g.zasvet?200:150;
    fest.init(g,rng);
  }
  function stow(p){
    p.gun=false;
    delete p.reloading;
    delete p.trigger;
  }
  function pickup(g,p,i){
    const box=g.crates[i];
    if(box.ready>g.elapsed)return;
    const gain=Math.min(30,reserve-p.spare);
    if(!gain){emit(g,'info',p,p.id,'Запас патронов полон');return;}
    p.spare+=gain;
    box.ready=g.elapsed+35;
    emit(g,'ammo',p,p.id,gain);
  }
  function hurt(g,p,amount,source,owner){
    if(p.hp!=='up'||p.safe>0||p.hidden>=0||p.captive)return false;
    const s=fest.chart(g,p);
    if(owner&&p!==owner)fest.chart(g,owner).ff+=Math.min(p.health,amount);
    p.health=Math.max(0,p.health-amount);
    p.healAt=g.elapsed+7;
    emit(g,'hurt',p,p.id,amount);
    if(p.health){s.survived++;return false;}
    if(owner&&p!==owner)s.attacker=owner.id;
    if(source==='Граната')s.grenade++;
    fest.detach(g,p);
    delete p.pigForm;
    Object.assign(p,{hp:'down',bleed:levels[g.d].save,cam:-1,run:false,restore:0,jump:0,moving:0,lean:0});
    delete p.trigger;delete p.reloading;delete p.stunUntil;
    if(source!=='zasvet')emit(g,'wounded',p,p.id,source);
    return true;
  }
  // Choose a clear, distant patrol point. Keep the same array index so
  // a death never changes the network delta mapping or cosmetic variant.
  function respawn(g,m,first=false){
    const rank=first?0:Math.min(4,(m.rank||0)+1),bonus=m.bonus;
    const z=m===g.zasvet;
    let spot=null,best=-Infinity;
    for(const [x,v] of route){
      const q={x,z:v};
      if(overlap(q,.45)||doorPanels(g).some(d=>inside(q,d,.45)))continue;
      let score=40;
      for(const p of g.players)if(p.hp==='up')
        score=Math.min(score,dist(q,p)-(blocked(q,p,g)?0:16));
      for(const other of actors(g))if(!other.respawnAt&&other!==m)
        score=Math.min(score,dist(q,other)+7);
      score+=Math.random()*4;
      if(score>best){best=score;spot=q;}
    }
    const next=makeEnemy(spot.x,spot.z,m.home,z,g.elapsed);
    for(const k of Object.keys(m))delete m[k];
    Object.assign(m,next);
    if(g.mayhem){
      if(bonus)m.bonus=bonus;
      if(!z)m.rank=rank;
      m.health=z?200:(bonus==='santa'?300:150)+rank*25;
      m.bombAt=g.elapsed+3;
      emit(g,'respawn',m,null,z?'Засвет':'Равиль');
    }
    if(z&&g.hunt)g.hunt.z={nextTrap:g.elapsed+8,nextFalse:g.elapsed+15};
  }
  function frag(g,p,m){
    const z=m===g.zasvet;
    if(p)p.frags++;
    m.respawnAt=g.elapsed+(z?12:10);
    if(z){
      for(const q of g.players)if(q.captive==='hold'){
        delete q.captive;q.safe=2;if(p)p.saves++;
        emit(g,'help',q,p?.id,q.name);
      }
      g.shards=[];g.trail=[];delete g.decoy;
      m.phase='gone';m.ceiling=0;
    }
    Object.assign(m,{state:'gone',target:null,noise:null,inspect:null,seen:0,warning:0,dash:0,route:[]});
    emit(g,'frag',m,p?.id,z?'Засвет':'Равиль');
  }
  function target(g,p){
    const from=eyes(g,p),y=eyeY(p)-.18*from.lean**2;
    const sx=-Math.sin(p.yaw),sz=-Math.cos(p.yaw);
    let best=null,depth=fest.guns[p.weapon].range;
    function test(q,point,r,low,high){
      const dx=point.x-from.x,dz=point.z-from.z;
      const along=dx*sx+dz*sz,cross=dx*sz-dz*sx;
      if(along<=0||along>=depth||Math.abs(cross)>r+(p.weapon==='shotgun'?.092*along:0))return;
      const h=y+Math.tan(p.pitch)*along-floorY(q);
      if(h<low||h>high||!clear(g,from,point))return;
      // The staircases slope below the ground floor.
      if((point.z>26&&from.z<18)||(from.z>26&&point.z<18)){
        const t=(18-from.z)/(point.z-from.z);
        if(y+Math.tan(p.pitch)*along*t<0)return;
      }
      best=q;depth=along;
    }
    for(const q of g.players){
      if(q===p||p.riding===q.id||q.riding===p.id||q.hp!=='up'||q.hidden>=0||q.captive)continue;
      const h=eyeY(q)-floorY(q);
      if(q.pigForm)test(q,q,.56,0,1.28+api.eyeY(q)-floorY(q)-1.595);
      else test(q,q,.32,h-(q.riding!=null?.84:q.crouch?.99:1.55),h+.18);
      if(q.lean)test(q,eyes(g,q),.23,h-.39,h+.18);
    }
    for(const [i,m] of g.enemies.entries()){
      if(m.respawnAt)continue;
      const raised=m.z< -38&&seats.some(o=>inside(m,o,.6));
      const h=i===2&&!m.bonus?2.36:raised?2.13:1.48;
      if(m.bonus==='santa')test(m,m,1.14,.16,3.38);
      else test(m,m,.72,h-.93,h+.8);
    }
    const z=g.zasvet;
    if(z&&!z.respawnAt)test(z,z,.77,z.ceiling>.5?1.55:.13,z.ceiling>.5?3.46:2.33);
    return best;
  }
  function reload(g,p){
    if(p.reloading||p.ammo>=fest.guns[p.weapon].mag||p.infiniteUntil>g.elapsed)return;
    if(!p.spare){
      if(!(p.dryUntil>g.elapsed)){emit(g,'dry',p,p.id);p.dryUntil=g.elapsed+1.6;}
      return;
    }
    p.reloading=g.elapsed+reloadTime;
    emit(g,'reload',p,p.id);
  }
  function fire(g,p){
    if(p.reloading||p.nextShot>g.elapsed)return;
    if(!(p.infiniteUntil>g.elapsed)){
      if(!p.ammo){reload(g,p);return;}
      p.ammo--;
    }
    p.nextShot=g.elapsed+fest.guns[p.weapon].delay;
    fest.shoot(g,p,target(g,p));
  }
  function action(g,p,key,aim){
    if(key==='cease'){delete p.trigger;return;}
    if(!handsFree(p)||p.pig&&g.elapsed-p.pig.at<pig.ready)return;
    if(key==='gun'){
      if(p.gun)stow(p);
      else{equip(p,null);p.gun=true;}
    }else if(p.gun){
      if(key==='reload')reload(g,p);
      if(key==='fire'||key==='burst'){
        if(aim?.length===2&&aim.every(n=>Number.isFinite(n)&&Math.abs(n)<100000)){
          p.yaw=aim[0];p.pitch=Math.max(-1.34,Math.min(1.34,aim[1]));
        }
        // A tap fires once. Automatic fire needs a short, renewable lease
        // so a disconnected or background tab cannot empty a magazine.
        if(key==='burst')p.trigger=g.elapsed+.48;
        fire(g,p);
      }
    }
  }
  function grenades(g){
    const t=g.elapsed;
    fest.bombs(g);
    if(t<g.hunt.nextBomb||fest.dancing(g))return;
    for(const m of actors(g)){
      const z=m===g.zasvet;
      if(m.respawnAt||fest.paused(g,m)||m.bombAt>t||m.rest>0||m.retreatUntil>t||m.target==null||
        (z?!['ceiling','chase'].includes(m.phase):m.state!=='chase'))continue;
      const p=g.players.find(q=>q.id===m.target);
      if(!p||!canSee(g,m,p)||!clear(g,m,p)||dist(m,p)<3.1||dist(m,p)>14)continue;
      // Start beside the throwing rig, in front of its silhouette. Choose
      // the free side at a corner. No UI, audio or pre-impact events.
      const length=dist(m,p),dx=(p.x-m.x)/length,dz=(p.z-m.z)/length;
      const high=z&&m.ceiling>.5;
      const height=z?(high?2.48:1.13):m.bonus==='santa'?1.72:g.enemies.indexOf(m)===2&&!m.bonus?2.32:1.46;
      let from=m;
      for(const side of [.84,-.84,0]){
        const q={x:m.x+.42*dx-dz*side,z:m.z+.42*dz+dx*side};
        if(clear(g,m,q)&&clear(g,q,p)){from=q;break;}
      }
      const bomb={x:p.x,z:p.z,fromX:from.x,fromZ:from.z,y:floorY(m)+height,until:t+fuse};
      g.bombs.push(bomb);
      g.hunt.nextBomb=t+3.4;
      m.bombAt=t+12-g.d;
      break;
    }
  }
  function step(g,dt=0){
    fest.update(g,dt);
    const t=g.elapsed;
    for(const p of g.players){
      if(!handsFree(p)||!p.gun){delete p.trigger;delete p.reloading;}
      if(p.hp!=='up')continue;
      if(p.healAt<=t&&p.health<100){
        p.health=Math.min(100,p.health+1);
        p.healAt=t+.19;
      }
      if(p.reloading<=t){
        const n=Math.min(fest.guns[p.weapon].mag-p.ammo,p.spare);
        p.ammo+=n;p.spare-=n;delete p.reloading;
        emit(g,'loaded',p,p.id);
      }
      if(p.trigger>=t)fire(g,p);
      else if(p.trigger)delete p.trigger;
    }
    for(const m of actors(g))if(m.respawnAt<=t)respawn(g,m);
    grenades(g);
  }
  function end(g){
    if(!g?.mayhem)return;
    fest.end(g);
    delete g.mayhem;delete g.crates;delete g.bombs;
    if(g.hunt)delete g.hunt.nextBomb;
    for(const p of g.players){
      stow(p);
      for(const key of ['gun','ammo','spare','health','healAt','dryUntil','nextShot','frags'])delete p[key];
    }
    for(const m of actors(g)){
      if(m.respawnAt)respawn(g,m);
      delete m.health;delete m.bombAt;
    }
  }
  return {...fest,start,step,action,stow,hurt,sites,pickup,end,fuse,reloadTime,reserve};
}
if(typeof module!=='undefined')module.exports=schoolMayhem;
