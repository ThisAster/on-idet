// The same rules run locally, on the room server and in the hosted worker.
function schoolCore() {
  const rooms = [
    ['Кабинет 101',-28,-14,-15,-5], ['Кабинет 102',-15,-14,-2,-5],
    ['Спортзал',-28,-5,-2,6], ['Столовая',2,-14,19,-5], ['Кухня',19,-14,28,-5],
    ['Библиотека',2,-5,17,6], ['Архив',17,-5,28,6],
    ['Щитовая',-32,10,-20,18], ['Охрана',-20,10,-7,18],
    ['Вестибюль',-7,10,7,18], ['Гардероб',7,10,20,18], ['Склад',20,10,32,18]
  ];
  const palette=['#f6c048','#fe5555','#50df93','#63aeff','#c489fa'];
  const symbols=['×','△','○','□','☆'];
  const walls=[],doors=[],props=[],lockers=[];
  const shape=(x,z,w,d)=>({x,z,w,d});
  function wall(vertical,c,start,end,...holes) {
    let edge=start;
    for(const [mid,label,open=false,width=2] of holes) {
      segment(edge,mid-width/2);
      edge=mid+width/2;
      if(label){
        const hinge=width/2-.066;
        const dir=vertical?(c===-2||c===28?-1:1):(c===6?-1:1);
        doors.push({...rectangle(mid,width),vertical,label,open,hinge,leaf:hinge-.007,dir});
      }
    }
    segment(edge,end);
    function rectangle(pos,size){
      return vertical?shape(c,pos,.24,size):shape(pos,c,size,.24);
    }
    function segment(a,b){if(b>a)walls.push(rectangle((a+b)/2,b-a));}
  }
  const h=(...args)=>wall(false,...args),v=(...args)=>wall(true,...args);
  h(18,-32,32);v(-32,-18,18);v(32,-18,18);
  h(-14,-28,-2,[-21.5,'101'],[-8.5,'102',true]);
  h(-5,-28,-2);h(6,-28,-2);
  v(-15,-14,-5);v(-28,-14,6,[.5,'Спортзал',true,2.6]);
  v(-2,-14,6,[-9.5,'102'],[.5,'Спортзал',true,2.6]);
  h(-14,2,28,[10,'Столовая',true]);h(-5,2,28);h(6,2,28,[10,'Библиотека']);
  v(2,-14,6,[.5,'Библиотека',true]);v(17,-5,6,[.5,'Архив',true]);
  v(19,-14,-5,[-9.5,'Кухня']);v(28,-14,6,[-9.5,'Кухня',true],[.5,'Архив']);
  h(10,-32,32,[-26,'Щитовая'],[-13.5,'Охрана',true],[0,null,true,6],[13.5,'Гардероб',true],[26,'Склад']);
  for(const x of [-20,-7,7,20])v(x,10,18);
  // A continuous bank of windows faces the north courtyard.
  const north=shape(0,-18,64,.25);
  function prop(type,x,z,w,d,tall=false) {
    const p={...shape(x,z,w,d),type,tall};
    props.push(p);
    if(type==='locker'){
      p.front=z>13?-1:1;
      lockers.push(p);
    }
  }
  const locker=(x,z)=>prop('locker',x,z,1.42,.84,true);
  for(const x of [-21.5,-8.5]){
    for(const dx of [-3.6,0,3.6])for(const z of [-11.2,-8.1]){
      if(dx===0&&z===-11.2)continue;
      prop('desk',x+dx,z,1.85,1.24);
    }
    prop('board',x,-5.27,5.6,.24,true);
    locker(x-4.9,-13.22);
  }
  for(const x of [-22,-15,-8])prop('bench',x,4.87,5.6,1);
  prop('hoop',-15,-4.59,2.55,.61,true);
  for(const x of [5.4,10.6,15.6])for(const z of [-11.43,-7.78])prop('dining',x,z,2.75,1.56);
  for(const x of [21.64,25.64])prop('stove',x,-13,3.1,1.2);
  prop('sink',23,-6.05,4.4,1.32);
  locker(17.8,-13.3);
  for(const x of [5.9,13.3])for(const z of [-2.46,3.52])prop('books',x,z,5.31,1,true);
  for(const x of [20.4,24.8])for(const z of [-2.2,3.25])prop('archive',x,z,1.14,3.2,true);
  locker(26.63,-4.16);
  prop('electric',-26,17.41,4.35,.8,true);
  for(const x of [-30.7,-21.5])prop('wires',x,14.4,1.16,4.6,true);
  prop('monitor',-13.5,15.44,4.25,1.26,true);locker(-18.89,10.8);
  prop('desk',-5.06,13.42,2,1.21);
  prop('bench',5.38,15.96,2.35,1);
  for(const x of [9.47,13.52,17.62])locker(x,10.87+(x===13.52?3.2:0));
  for(const x of [9.8,17.2])prop('coats',x,16.3,3.9,.88,true);
  for(const x of [22.47,29.3])for(const z of [12.5,16.28])prop('crate',x,z,2.48,1.99,true);
  const solid=[north,...walls,...props], vision=solid.filter(p=>!p.type||p.tall);
  const fuses=[[-18,-12.5],[-5.7,-6.72],[-25.9,3.64],[-6.3,-3.14],[13.35,-12.17],[24.5,-7.94],
    [4.1,4.88],[15.42,-3.91],[22.75,-3.38],[-17.77,16.02],[11.3,15.28],[25.74,16.45],[30.5,14.56]];
  const batteries=[[-26.5,-9.6],[-10,1.8],[5.16,-12.9],[26.5,4.84],[-28.72,12.8],[16.36,13.5],[-4.5,11.4],[8.6,1.47]];
  const notes=[
    [-11.61,14.41,'Записка охранника','В 23:47 двери замыкаются. Пять жёлтых предохранителей разнесли по школе. Найдите их и включите рубильник в щитовой. Если услышите смех, закройте за собой дверь и спрячьтесь.'],
    [-20,-6.3,'Классный журнал • 1998','Вместо фотографии пропавшего ученика семь снимков. На каждой проверке их становится на один больше. Сегодня он впервые улыбнулся.'],
    [22.9,3.9,'Акт об аварии','Из школьного архива изъяли плёнку с камеры № 3. На ней пустой коридор. Через восемь минут к самому объективу из темноты наклоняется лицо.'],
    [7.6,-6.38,'На обороте меню','Я проверил. Он слышит бег и хлопки дверей. На камерах выглядит совсем иначе. Один раз я успел отвлечь его, бросив банку в другой конец зала.'],
    [-22.89,16.44,'Запись электрика','Как только вернётся питание, сработает звонок. Сразу к выходу в вестибюле. Что бы вы ни услышали, не оборачивайтесь.']
  ];
  const control={x:-26,z:16.98},exit={x:0,z:17.63},terminal={x:-13.5,z:14.94};
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const clamp=(a,b,c)=>Math.min(c,Math.max(b,a));
  const inside=(p,b,r=0)=>Math.abs(p.x-b.x)<b.w/2+r && Math.abs(p.z-b.z)<b.d/2+r;
  const overlap=(p,r)=>solid.some(o=>inside(p,o,r));
  function hit(a,b,box,pad=0){
    const dx=b.x-a.x,dz=b.z-a.z;
    const rx=box.w/2+pad,rz=box.d/2+pad;
    if(Math.abs(a.x+b.x-2*box.x)>Math.abs(dx)+2*rx||Math.abs(a.z+b.z-2*box.z)>Math.abs(dz)+2*rz)return false;
    return Math.abs((a.x-box.x)*dz-(a.z-box.z)*dx)<=rx*Math.abs(dz)+rz*Math.abs(dx);
  }
  // Both leaves swing away from the opener. Keep the start time on the room
  // clock so every client and the simulation use the same hinge angle.
  const swingDuration=.48;
  function doorAngle(g,i,time=g.elapsed){
    const change=g.swings?.[i];
    const t=change?clamp((time-change.start)/swingDuration,0,1):1;
    const travel=t*t*(3-2*t);
    return (change?.dir||doors[i].dir)*(g.open[i]?travel:1-travel)*Math.PI/2;
  }
  function inFrame(d,u,v,width,depth){
    return d.vertical?shape(d.x+v,d.z-u,depth,width):shape(d.x+u,d.z+v,width,depth);
  }
  // Conservative bounds during a swing, exact aligned panels at rest.
  const panelCache=new WeakMap();
  function doorPanels(g){
    const cached=panelCache.get(g);
    if(cached?.time===g.elapsed)return cached.parts;
    const parts=[];
    doors.forEach((d,i)=>{
      const angle=doorAngle(g,i);
      if(!g.open[i]||!angle)parts.push({...d,index:i,closed:true});
      if(!angle)return;
      const c=Math.cos(angle),s=Math.sin(angle);
      const w=d.leaf*c+.134*Math.abs(s),depth=d.leaf*Math.abs(s)+.134*c;
      for(const side of [-1,1]){
        const part=inFrame(d,side*(d.hinge-d.leaf*c/2),d.leaf*s/2,w,depth);
        part.index=i;parts.push(part);
      }
    });
    panelCache.set(g,{time:g.elapsed,parts});
    return parts;
  }
  function toggleDoor(g,i,actor){
    const d=doors[i],closing=g.open[i];
    const previous=g.swings?.[i];
    if(previous&&g.elapsed-previous.start<swingDuration)return false;
    const normal=q=>d.vertical?q.x-d.x:q.z-d.z;
    let dir=closing?(previous?.dir||d.dir):(normal(actor)>0?-1:1);
    const occupied=sign=>[...g.players,g.enemy].some(q=>{
      if(q.hp==='dead'||q.hp==='out'||q.hidden>=0)return false;
      const u=Math.abs(d.vertical?q.z-d.z:q.x-d.x),v=normal(q)*sign;
      return v>(closing?-.44:-.39)&&u<d.hinge+.39&&Math.hypot(d.hinge-u,v)<d.leaf+.39;
    });
    if(!closing&&occupied(dir)&&!occupied(-dir))dir=-dir;
    if(actor!==g.enemy&&occupied(dir)){
      emit(g,'info',actor,actor.id,'Освободи место для створок');return false;
    }
    (g.swings??={})[i]={dir,start:g.elapsed};
    g.open[i]=!closing;
    panelCache.delete(g);
    emit(g,'door',d,actor.id??null,i);
    if(actor!==g.enemy)attract(g,d,14);
    return true;
  }
  function blocked(a,b,g) {
    return vision.some(o=>hit(a,b,o))||doorPanels(g).some(o=>hit(a,b,o));
  }
  function roomAt(p){
    return rooms.findIndex(([,a,b,c,d])=>p.x>a&&p.z>b&&p.x<c&&p.z<d);
  }
  function zone(p){return rooms[roomAt(p)]?.[0]||'Коридор';}
  const cols=128,rows=72;
  const grid=Array.from({length:cols*rows},(_,i)=>({x:(i%cols)*.5-31.75,z:Math.floor(i/cols)*.5-17.75}));
  // Route through the centre of openings, allowing for the folded leaves on either side.
  const navigation=solid.concat(doors.flatMap(d=>[-1,1].map(side=>inFrame(d,side*d.hinge,0,.16,2*d.leaf))));
  const free=grid.map(p=>!navigation.some(o=>inside(p,o,.31)));
  function nearest(p){
    const center=clamp(Math.floor(p.x*2+64),0,127)+clamp(Math.floor(p.z*2+36),0,71)*cols;
    if(free[center])return center;
    let best=-1,score=Infinity;
    for(let i=0;i<grid.length;i++)if(free[i]){
      const cost=dist(grid[i],p);if(cost<score){score=cost;best=i;}
    }
    return best;
  }
  function path(a,b) {
    const start=nearest(a),finish=nearest(b);
    const prev=new Int32Array(grid.length).fill(-1);
    const queue=[start];prev[start]=start;
    for(let i=0;i<queue.length && prev[finish]<0;i++){
      const n=queue[i];
      for(const next of [n-1,n+1,n-cols,n+cols])if(free[next]&&prev[next]===-1){
        prev[next]=n;queue.push(next);
      }
    }
    if(prev[finish]<0)return [];
    const pts=[];
    for(let n=finish;n!==start;n=prev[n])pts.push(grid[n]);
    pts.reverse();
    const out=[];
    let from=a;
    for(let i=0;i<pts.length;){
      let j=pts.length-1;
      while(j>i&&navigation.some(o=>hit(from,pts[j],o,.31)))j--;
      from=pts[j];out.push(from);i=j+1;
    }
    return out;
  }

  function newPlayer(id,name,color){
    return {id,name,color,x:(color-2)*.82,z:15.15,yaw:0,pitch:-.09,stamina:100,energy:100,
      torch:true,hidden:-1,cam:-1,hp:'up',bleed:0,safe:0,run:false,crouch:false,jump:0,
      moving:0,bait:3,tired:false,steps:0,found:0,saves:0,read:[],last:0,ack:0};
  }
  function start(members,rng=Math.random){
    const select=choices=>choices[Math.floor(rng()*choices.length)];
    const items=[];
    for(const choose of [[0,1],[2,3],[4,5],[6,7,8],[9,10,11,12]]){
      const [x,z]=fuses[select(choose)];
      items.push({x,z,kind:'fuse',taken:false});
    }
    for(const [x,z] of batteries)items.push({x,z,kind:'cell',taken:false});
    const g={elapsed:0,items,open:doors.map(d=>d.open),swings:{},count:0,power:false,end:'',events:[],seq:0,
      players:members.map(p=>newPlayer(p.id,p.name,p.color)),bait:[],ghost:null,
      enemy:{x:0,z:-16,route:[],state:'wait',target:null,goal:null,seen:0,repath:0,
        rest:0,home:0,mode:6,wide:0,wideCD:14,noise:null}};
    if(g.players.length===1)g.players[0].x=0;
    return g;
  }
  function emit(g,type,at,id,value){
    g.events.push({s:++g.seq,type,x:at.x,z:at.z,id,value});
    if(g.events.length>24)g.events.shift();
  }
  function attract(g,point,range) {
    const m=g.enemy;
    if(g.count>0 && dist(m,point)<range)m.noise={x:point.x,z:point.z,until:g.elapsed+7};
  }
  function walk(g,p,input,dt){
    if(p.hp!=='up'||p.hidden>=0||p.cam>=0||g.end)return;
    const [f,s,angle,pitch,shift,ctrl]=input;
    p.yaw=angle;p.pitch=clamp(pitch,-1.34,1.34);
    const len=Math.hypot(f,s);
    p.crouch=!!ctrl;
    p.run=!!shift&&!p.crouch&&len>0&&!p.tired;
    if(!len)return;
    const step=(p.run?5.65:p.crouch?1.73:3.42)*dt/len;
    const dx=(s*Math.cos(angle)-f*Math.sin(angle))*step;
    const dz=(-f*Math.cos(angle)-s*Math.sin(angle))*step;
    const n=Math.max(1,Math.ceil(step/.19));
    function fits(x,z){
      const point={x,z};
      return !overlap(point,.31)&&!doorPanels(g).some(o=>inside(point,o,.31));
    }
    const before={x:p.x,z:p.z};
    for(let i=0;i<n;i++){
      if(fits(p.x+dx/n,p.z))p.x+=dx/n;
      if(fits(p.x,p.z+dz/n))p.z+=dz/n;
    }
    const distance=dist(p,before);
    p.steps+=distance;
    if(distance>.001)p.moving=.19;
  }
  function prompt(g,p){
    if(!p||p.hp!=='up')return null;
    if(p.hidden>=0)return {kind:'leave',label:'Выйти из шкафа'};
    if(p.cam>=0)return {kind:'leave',label:'Отойти от монитора'};
    let best=null,score=Infinity;
    function near(point,kind,index,label,range=2.15){
      const len=dist(p,point);
      if(len>range)return;
      const aim=-((point.x-p.x)*Math.sin(p.yaw)+(point.z-p.z)*Math.cos(p.yaw))/Math.max(.001,len);
      if(aim<.15&&len>1.17)return;
      if(walls.some(o=>hit(p,point,o))||doorPanels(g).some(o=>doors[o.index]!==point&&hit(p,point,o)))return;
      const value=len-.75*aim+(kind==='door'&&g.open[index]?.43:0);
      if(value<score){score=value;best={kind,index,label};}
    }
    g.players.forEach((q,i)=>{if(q.hp==='down')near(q,'revive',i,'Помочь • '+q.name,2.4)});
    g.items.forEach((o,i)=>{if(!o.taken)near(o,'take',i,o.kind==='fuse'?'Взять предохранитель':'Заменить батарейку')});
    notes.forEach(([x,z,title],i)=>near({x,z},'note',i,title));
    near(control,'panel',0,g.power?'Питание включено':g.count===5?'Включить питание':'Нужно пять предохранителей',2.45);
    near(exit,'exit',0,g.power?'Выбежать из школы':'Выход заперт',2.4);
    near(terminal,'monitor',0,'Камеры наблюдения',2.5);
    lockers.forEach((o,i)=>near(o,'hide',i,'Спрятаться в шкафу',1.95));
    doors.forEach((d,i)=>near(d,'door',i,(g.open[i]?'Закрыть':'Открыть')+' • '+d.label));
    return best;
  }
  function act(g,p,key) {
    if(g.end||!p||p.hp!=='up')return;
    if(key==='next'&&p.cam>=0){p.cam=(p.cam+1)%4;return;}
    if(key==='flash'){p.torch=!p.torch&&p.energy>0;return;}
    if(key==='jump'&&p.hidden<0&&p.cam<0&&p.jump<=0){
      p.jump=.53;attract(g,p,11);return;
    }
    if(key==='throw'&&p.bait>0&&p.hidden<0&&p.cam<0){
      p.bait--;
      const target={x:p.x,z:p.z,ttl:3};
      for(let i=0;i<60;i++){
        const next={x:target.x-Math.sin(p.yaw)*.18,z:target.z-Math.cos(p.yaw)*.18};
        if(overlap(next,.13)||doorPanels(g).some(o=>inside(next,o,.13)))break;
        Object.assign(target,next);
      }
      g.bait.push(target);
      emit(g,'clank',target);attract(g,target,55);
      if(!g.power&&g.enemy.noise){g.enemy.target=null;g.enemy.seen=0;g.enemy.tricked=2.65;}
      return;
    }
    if(key!=='use')return;
    const choice=prompt(g,p);
    if(!choice)return;
    const i=choice.index;
    switch(choice.kind){
      case 'leave':p.hidden=-1;p.cam=-1;break;
      case 'note':
        if(!p.read.includes(i))p.read.push(i);
        emit(g,'note',p,p.id,i);break;
      case 'take':{
        const o=g.items[i];
        if(o.kind==='cell'){
          if(p.energy>92){emit(g,'info',p,p.id,'Батарейка ещё полная');return;}
          p.energy=100;p.torch=true;emit(g,'cell',p,p.id);
        }else{
          g.count++;p.found++;
          emit(g,'fuse',p,p.id,g.count);
          if(g.count===1){g.enemy.rest=4;g.enemy.home=0;}
          if(g.count===3)g.ghost={x:30,z:8,ttl:9};
          if(g.count===4)emit(g,'out',p);
        }
        o.taken=true;break;
      }
      case 'monitor':p.cam=0;break;
      case 'hide':
        if(g.players.some(q=>q.hidden===i)){emit(g,'info',p,p.id,'В шкафу уже прячутся');break;}
        p.run=false;p.moving=0;p.jump=0;
        p.hidden=i;emit(g,'hide',p,p.id);break;
      case 'door':toggleDoor(g,i,p);break;
      case 'revive':{
        const q=g.players[i];q.hp='up';q.safe=5;q.bleed=0;q.stamina=80;p.saves++;
        emit(g,'help',q,p.id,q.name);break;
      }
      case 'panel':
        if(g.count===5&&!g.power){
          g.power=true;g.enemy.rest=1.6;g.enemy.tricked=0;g.enemy.route=[];g.enemy.repath=0;
          emit(g,'alarm',p);
        }else if(!g.power)emit(g,'info',p,p.id,'Сначала найди все пять предохранителей');
        break;
      case 'exit':
        if(g.power){p.hp='out';emit(g,'escape',p,p.id,p.name);}
        else emit(g,'info',p,p.id,'Замок обесточен. Проверь щитовую.');
        break;
    }
    finish(g);
  }
  function finish(g){
    if(!g.players.some(p=>p.hp==='up'))g.end=g.players.some(p=>p.hp==='out')?'won':'lost';
  }
  const route=[[-30,-16],[-30,8],[0,8],[30,8],[30,-16],[0,-16],[0,1],[12,.5],[28,.5],[30,-16]];
  function ai(g,dt) {
    const m=g.enemy;
    if(!g.count)return;
    m.rest-=dt;m.repath-=dt;m.wideCD-=dt;m.wide-=dt;m.tricked=(m.tricked||0)-dt;
    if(m.rest>0)return;
    const live=g.players.filter(p=>p.hp==='up'&&p.hidden<0&&p.safe<=0).sort((a,b)=>dist(a,m)-dist(b,m));
    const find=live.find(p=>dist(p,m)<(p.crouch&&!p.torch?5:12+g.count*3)&&!blocked(m,p,g));
    const heard=g.count>=2&&live.find(p=>p.run&&p.moving>0&&dist(m,p)<17);
    const retreat=m.retreatUntil>g.elapsed&&!g.power;
    const hunt=retreat?null:g.power?live[0]:m.tricked>0?null:find;
    let goal;
    if(hunt){
      goal=hunt;m.seen=3.4;m.last={x:hunt.x,z:hunt.z};
      if(m.target!==hunt.id)emit(g,'laugh',m,hunt.id);
      m.target=hunt.id;m.state='chase';m.noise=null;
    }else{
      m.target=null;
      m.seen-=dt;
      if(m.seen>0&&m.last&&dist(m,m.last)>.65)goal=m.last;
      else if(!retreat&&m.noise&&m.noise.until>g.elapsed)goal=m.noise;
      else if(!retreat&&heard)goal=heard;
      m.state=goal?'search':'patrol';
      if(!goal){
        let [x,z]=route[m.home];
        if(dist(m,{x,z})<.74){m.home=(m.home+1)%route.length;[x,z]=route[m.home];}
        goal={x,z};
      }
    }
    if(hunt&&g.count>=2&&m.wideCD<=0&&!g.power&&dist(hunt,m)>4&&roomAt(m)<0){
      m.wideCD=23;m.wide=2.5;emit(g,'wide',m);
    }
    m.mode=m.wide>0?1:hunt?2:g.count>=4?4:m.state==='search'?5:0;
    if(m.repath<=0||!m.goal||dist(m.goal,goal)>1.65){
      m.goal={x:goal.x,z:goal.z};
      m.route=path(m,goal);m.repath=.47;
    }
    const direct=!solid.some(o=>hit(m,goal,o,.3))&&!doorPanels(g).some(o=>!o.closed&&hit(m,goal,o,.3));
    const target=direct?goal:m.route[0];
    if(!target){m.repath=0;return;}
    const len=dist(m,target);
    const speed=m.wide>0?.69:g.power?4.7:hunt?2.45+.36*g.count:m.state==='search'?2.63:1.55+g.count*.21;
    const speedNow=m.mode===5&&live.some(p=>!blocked(p,m,g)&&((p.x-m.x)*Math.sin(p.yaw)+(p.z-m.z)*Math.cos(p.yaw))>dist(p,m)*.68)?0:speed;
    const ratio=Math.min(1,dt*speedNow/Math.max(len,.001));
    const next={x:m.x+(target.x-m.x)*ratio,z:m.z+(target.z-m.z)*ratio};
    const door=doors.findIndex((d,i)=>!g.open[i]&&inside(next,d,.32));
    if(door>=0){
      m.rest=toggleDoor(g,door,m)?1.35:.1;
      return;
    }
    Object.assign(m,next);
    if(len<.18&&!direct)m.route.shift();
    const victim=!retreat&&live.find(p=>dist(m,p)<(m.wide>0?1.87:1.02)&&!blocked(m,p,g));
    if(victim){
      victim.hp='down';victim.bleed=32;victim.cam=-1;victim.run=false;
      m.rest=1.1;m.retreatUntil=g.elapsed+7;m.target=null;m.seen=0;m.noise=null;m.wide=0;m.home=(m.home+2)%route.length;
      emit(g,'caught',victim,victim.id,victim.name);
    }
  }
  function step(g,dt){
    if(g.end)return;
    g.elapsed+=dt;
    for(const p of g.players){
      if(p.hp==='down'&&(p.bleed-=dt)<=0)p.hp='dead';
      p.moving=Math.max(0,p.moving-dt);p.safe-=dt;
      if(!p.moving)p.run=false;
      p.jump=Math.max(0,p.jump-dt);
      p.stamina=clamp(p.stamina+dt*(p.run?-17:10),0,100);
      if(p.stamina===0)p.tired=true;
      if(p.stamina>22)p.tired=false;
      if(p.torch&&p.hidden<0&&p.cam<0&&p.hp==='up'){
        p.energy=Math.max(0,p.energy-dt*.42);
        if(!p.energy)p.torch=false;
      }
    }
    g.bait=g.bait.filter(t=>(t.ttl-=dt)>0);
    if(g.ghost&&(g.ghost.ttl-=dt)<0)g.ghost=null;
    if(!g.ghost&&g.count>=3&&Math.random()<dt*.052){
      const victim=g.players.find(p=>p.hp==='up');
      if(victim)g.ghost={x:victim.x-4*Math.sin(victim.yaw),z:victim.z-4*Math.cos(victim.yaw),ttl:2.5};
    }
    ai(g,dt);finish(g);
  }
  return {rooms,doors,walls,solid,props,lockers,control,exit,terminal,notes,batteries,fuses,palette,symbols,
    path,dist,clamp,overlap,blocked,roomAt,zone,inside,walk,act,prompt,step,start,finish,doorAngle,doorPanels};
}

if (typeof module !== 'undefined') module.exports = schoolCore;
