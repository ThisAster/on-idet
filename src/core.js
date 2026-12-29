// The same rules run locally, on the room server and in the hosted worker.
function schoolCore() {
  const rooms = [
    ['Кабинет 101',-28,-14,-15,-5], ['Кабинет 102',-15,-14,-2,-5],
    ['Спортзал',-28,-5,-2,6], ['Столовая',2,-14,19,-5], ['Кухня',19,-14,28,-5],
    ['Библиотека',2,-5,17,6], ['Архив',17,-5,28,6],
    ['Щитовая',-32,10,-20,18], ['Охрана',-20,10,-7,18],
    ['Вестибюль',-7,10,7,18], ['Гардероб',7,10,20,18], ['Склад',20,10,32,18],
    ['Медпункт',-32,-50,-20,-38], ['Туалет',-20,-50,-12,-38],
    ['Актовый зал',-12,-46,12,-38], ['Закулисье',-12,-50,12,-46],
    ['Радиорубка',12,-50,21,-38], ['Фотокружок',21,-50,32,-38],
    ['Старый корпус · Коридор',-32,-38,32,-34],
    ['Стеклянный переход',-28,-34,-24,-18], ['Служебный переход',24,-34,28,-18],
    ['Подвал · У щитовой',-30.4,18,-27.9,26], ['Подвал · У склада',24.5,18,27.5,26],
    ['Подвал · Западный ход',-30.4,26,-8,34], ['Подвал · Котельная',-8,26,8,34],
    ['Подвал · Восточный ход',8,26,27.5,34]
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
  h(18,-32,32,[-29.15,null,false,2.5],[26,null,false,3]);v(-32,-18,18);v(32,-18,18);
  h(-14,-28,-2,[-21.5,'101'],[-8.5,'102',true]);
  h(-5,-28,-2);h(6,-28,-2);
  v(-15,-14,-5);v(-28,-14,6,[.5,'Спортзал',true,2.6]);
  v(-2,-14,6,[-9.5,'102'],[.5,'Спортзал',true,2.6]);
  h(-14,2,28,[10,'Столовая',true]);h(-5,2,28);h(6,2,28,[10,'Библиотека']);
  v(2,-14,6,[.5,'Библиотека',true]);v(17,-5,6,[.5,'Архив',true]);
  v(19,-14,-5,[-9.5,'Кухня']);v(28,-14,6,[-9.5,'Кухня',true],[.5,'Архив']);
  h(10,-32,32,[-26,'Щитовая'],[-13.5,'Охрана',true],[0,null,true,6],[13.5,'Гардероб',true],[26,'Склад']);
  for(const x of [-20,-7,7,20])v(x,10,18);
  // Glass stops movement and interactions but never blocks the sight test.
  const panes=[];
  for(const z of [-18,-34]){
    for(const x of [-30,30])panes.push(shape(x,z,4,.25));
    panes.push(shape(0,z,48,.25));
  }
  for(const x of [-28,-24])panes.push(shape(x,-26,.25,16));
  for(const x of [24,28])v(x,-34,-18);
  h(-50,-32,32);v(-32,-50,-34);v(32,-50,-34);
  h(-38,-32,32,[-26,'Медпункт',true],[-16,'Туалет'],[-10,'Актовый зал',true],
    [10,'Актовый зал',true],[16.5,'Радиорубка'],[26,'Фотокружок',true]);
  for(const x of [-20,-12,21])v(x,-50,-38);
  v(12,-50,-38,[-48,'Закулисье',true]);
  h(-46,-12,12,[-10,null,false,2.9],[10,null,false,2.9]);
  // The flooded tunnel is south of the entrance. A continuous ramp under
  // each staircase keeps movement, steering and collision in one XZ plane.
  v(-30.4,18,34);v(-27.9,18,26);v(24.5,18,26);v(27.5,18,34);
  h(26,-27.9,24.5);h(34,-30.4,27.5);
  for(const x of [-8,8])v(x,26,34,[29.5,null,false,3]);
  function floorY(p){return p.z>18?-Math.min(3,(p.z-18)*.375):0;}
  function onMap({x,z}){
    if(x<-32||x>32||z<-50||z>34)return false;
    if(z>-34&&z<-18)return Math.abs(Math.abs(x)-26)<=2;
    if(z>18&&z<26)return (x>=-30.4&&x<=-27.9)||(x>=24.5&&x<=27.5);
    if(z>=26)return x>=-30.4&&x<=27.5;
    return true;
  }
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
  for(const x of [-30.3,-21.7])prop('cot',x,-46,1.3,3);
  prop('privacy',-28.2,-44.3,2.8,.36,true);
  prop('telephone',-30.7,-40.2,1.4,.85);
  for(const x of [-19.25,-12.75])prop('stall',x,-47.6,1.2,3.8,true);
  prop('basin',-16,-49.33,2.9,.86);
  for(const x of [-4.6,4.6])for(const z of [-42.8,-41.3,-39.8])prop('seats',x,z,6.45,.76);
  prop('costumes',-5.7,-46.58,4.1,.78,true);
  prop('costumes',5.7,-46.58,4.1,.78,true);
  prop('radio',16.5,-47.98,4.4,1.17);
  prop('darkroom',30.62,-42.1,1.2,4.5);
  for(const x of [-19,-5,20])prop('display',x,-34.54,3.8,.8,true);
  for(const x of [-13,-3.6,3.6,15])prop('tank',x,32.2,2.45,2.45,true);
  locker(-21.4,-49.27);locker(8.15,-49.27);locker(19.85,-49.27);locker(22.8,-45.9);
  const solid=[...panes,...walls,...props], vision=walls.concat(props.filter(p=>p.tall));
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
  const overlap=(p,r)=>!onMap(p)||solid.some(o=>inside(p,o,r));
  function hit(a,b,box,pad=0){
    const dx=b.x-a.x,dz=b.z-a.z;
    const rx=box.w/2+pad,rz=box.d/2+pad;
    if(Math.abs(a.x+b.x-2*box.x)>Math.abs(dx)+2*rx||Math.abs(a.z+b.z-2*box.z)>Math.abs(dz)+2*rz)return false;
    return Math.abs((a.x-box.x)*dz-(a.z-box.z)*dx)<=rx*Math.abs(dz)+rz*Math.abs(dx);
  }
  // Tools are in the public part of the school, even on the code route.
  // The entire team keeps them if the collector is caught or disconnects.
  const lockTools=[
    {name:'Ключ директора',room:'Архив',hint:'На парте в кабинете 102',x:-4.65,z:-8.1,y:.846},
    {name:'Ключ от медпункта',room:'Медпункт',hint:'На скамье в спортзале',x:-15,z:4.87,y:.496},
    {name:'Болторез',room:'Подвал',hint:'На стене склада',x:22.45,z:10.23,y:1.55}
  ];
  const lockDoors=doors.map((d,i)=>i).filter(i=>lockTools.some(q=>q.room===doors[i].label));
  const chains=[shape(-29.15,18,2.5,.12),shape(26,18,3,.12)];
  chains.forEach(chain=>{chain.index=-1;chain.closed=true;});
  const lockGates=[...lockDoors.map(i=>doors[i]),...chains];
  const gateTool=lockGates.map(d=>d.label?lockTools.findIndex(q=>q.room===d.label):2);
  const locked=(g,i)=>!!g.locks&&i>=0&&!g.locks.open[i];
  function lockPrompts(g,near){
    lockTools.forEach((q,i)=>{
      if(!g.locks.tools[i])near(q,'tool',i,'Взять · '+q.name,1.84);
    });
    chains.forEach((chain,i)=>{
      const gate=lockDoors.length+i;
      if(locked(g,gate))near(chain,'chain',gate,g.locks.tools[2]?'Срезать цепь':'Подвал · Нужен болторез',2.24);
    });
  }
  function useLock(g,p,i){
    const tool=gateTool[i];
    if(!g.locks.tools[tool]){
      emit(g,'info',p,p.id,lockTools[tool].name+' · '+lockTools[tool].hint);
      return;
    }
    if(i<lockDoors.length){
      if(!toggleDoor(g,lockDoors[i],p))return;
    }else{
      emit(g,'clank',lockGates[i]);attract(g,lockGates[i],24);
    }
    g.locks.open[i]=true;
    panelCache.delete(g);
    g.enemy.repath=0;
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
  function lockerAngle(g,i,time=g.elapsed){
    if(g.openLocker?.index!==i)return 0;
    const dt=time-g.openLocker.start;
    const t=clamp(Math.min(dt/.24,(1.7-dt)/.62),0,1);
    return 1.36*t*t*(3-2*t);
  }
  function inFrame(d,u,v,width,depth){
    return d.vertical?shape(d.x+v,d.z-u,depth,width):shape(d.x+u,d.z+v,width,depth);
  }
  // Conservative bounds during a swing, exact aligned panels at rest.
  const panelCache=new WeakMap();
  function doorPanels(g){
    const cached=panelCache.get(g);
    if(cached?.time===g.elapsed&&cached.locker===g.openLocker&&
       g.open.every((open,i)=>cached.open[i]===open))return cached.parts;
    const parts=g.locks?chains.filter((_,i)=>locked(g,i+lockDoors.length)):[];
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
    const i=g.openLocker?.index,b=lockers[i],angle=b&&lockerAngle(g,i);
    if(angle>.02){
      // Separate small bounds leave the space between the swinging doors usable.
      const step=.678/3,c=Math.cos(angle),s=Math.sin(angle);
      for(const side of [-1,1])for(let n=0;n<3;n++){
        const dist=(n+.5)*step;
        const part=shape(b.x+side*(.686-dist*c),b.z+b.front*(.404+dist*s),step*c+.03,step*s+.03);
        part.index=-1;part.locker=i;parts.push(part);
      }
    }
    panelCache.set(g,{time:g.elapsed,open:g.open.slice(),locker:g.openLocker,parts});
    return parts;
  }
  function toggleDoor(g,i,actor){
    const d=doors[i],closing=g.open[i];
    if(locked(g,lockDoors.indexOf(i))&&!g.players.includes(actor))return false;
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
  const steamCloud=shape(26,-26,3.8,1.8);
  const steamAt=t=>Math.max(0,Math.sin(t*.78));
  function blocked(a,b,g) {
    return vision.some(o=>hit(a,b,o))||doorPanels(g).some(o=>hit(a,b,o))||
      (steamAt(g.elapsed)>.68&&hit(a,b,steamCloud)&&dist(a,b)>2.5);
  }
  function roomAt(p){
    return rooms.findIndex(([,a,b,c,d])=>p.x>a&&p.z>b&&p.x<c&&p.z<d);
  }
  function zone(p){return rooms[roomAt(p)]?.[0]||'Коридор';}
  const cols=128,rows=168,size=cols*rows;
  const cell=i=>({x:(i%cols)*.5-31.75,z:Math.floor(i/cols)*.5-49.75});
  // Route through the centre of openings, allowing for the folded leaves on either side.
  const navigation=solid.concat(doors.flatMap(d=>[-1,1].map(side=>inFrame(d,side*d.hinge,0,.16,2*d.leaf))));
  // Keep the larger search grid off the JS heap, and reuse the per-world
  // scratch buffers across synchronous searches by all rooms.
  const free=new Uint8Array(size),prev=new Int32Array(size),queue=new Uint16Array(size);
  const gateAt=new Uint8Array(size);
  for(let i=0;i<size;i++){
    const p=cell(i);
    free[i]=onMap(p)&&!navigation.some(o=>inside(p,o,.31));
    if(free[i])gateAt[i]=lockGates.findIndex(o=>inside(p,o,.31))+1;
  }
  function nearest(p){
    const center=clamp(Math.floor(p.x*2+64),0,cols-1)+clamp(Math.floor(p.z*2+100),0,rows-1)*cols;
    if(free[center])return center;
    let best=-1,score=Infinity;
    for(let i=0;i<size;i++)if(free[i]){
      const {x,z}=cell(i),cost=(p.x-x)**2+(p.z-z)**2;if(cost<score){score=cost;best=i;}
    }
    return best;
  }
  function path(a,b,g) {
    const start=nearest(a),finish=nearest(b);
    const locks=g?.locks;
    const barriers=locks?navigation.concat(lockGates.filter((_,i)=>!locks.open[i])):navigation;
    prev.fill(-1);
    queue[0]=start;prev[start]=start;
    let tail=1;
    function visit(n,next){
      if(free[next]&&prev[next]===-1&&(!locks||!gateAt[next]||locks.open[gateAt[next]-1])){
        prev[next]=n;queue[tail++]=next;
      }
    }
    for(let i=0;i<tail && prev[finish]<0;i++){
      const n=queue[i];
      if(n%cols)visit(n,n-1);
      if(n%cols<cols-1)visit(n,n+1);
      visit(n,n-cols);visit(n,n+cols);
    }
    if(prev[finish]<0)return [];
    const pts=[];
    for(let n=finish;n!==start;n=prev[n])pts.push(cell(n));
    pts.reverse();
    const out=[];
    let from=a;
    for(let i=0;i<pts.length;){
      let j=pts.length-1;
      while(j>i&&barriers.some(o=>hit(from,pts[j],o,.31)))j--;
      from=pts[j];out.push(from);i=j+1;
    }
    return out;
  }

  // Distances are in metres, all time values in seconds. The host simulates
  // the same rules as solo. Only the result of a random choice crosses the wire.
  const levels=[
    {title:'Лёгкий',patrol:1.30,hunt:2.1,final:4.3,hearing:.75,charge:240,save:45,black:[240,360]},
    {title:'Обычный',patrol:1.55,hunt:2.45,final:4.7,hearing:1,charge:180,save:32,black:[120,240]},
    {title:'Сложный',patrol:1.85,hunt:2.95,final:5.15,hearing:1.25,charge:120,save:25,black:[90,120],rush:6,duration:1,cool:30},
    {title:'Кошмар',patrol:2.10,hunt:3.5,final:6,hearing:1.5,charge:90,save:20,black:[60,90],rush:7,duration:1.5,cool:20}
  ];
  const photosAt=Array.from({length:7},(_,i)=>({x:22.5+1.3*i,z:-48.9}));
  const pack={x:0,z:-45},radio={x:16.5,z:-47.6},breaker={x:-23.55,z:16.98};
  const guardKey={x:-5.62,z:13.33};
  const mirrors=[-16,-26,0].map(x=>({x,z:-49.7}));
  const clueSpots=[
    [[-21.5,-5.45],[-8.5,-5.45],[7,-49.7]],
    [[22.8,.4],[27.2,14.4],[6.2,-11.45]],
    mirrors.map(p=>[p.x,p.z]),
    [[-13.5,14.94],[16.5,-47.6],[25,-46]]
  ];
  const sites=[];
  function site(x,z,y,group,caseType='box',turn=0){
    sites.push({x,z,y,group,caseType,turn});
  }
  for(const x of [-21.5,-8.5]){
    for(const dx of [-3.6,3.6])site(x+dx,-11.2,.846,0);
    site(x,-8.1,.846,0,'drawer');
  }
  for(const x of [-22,-15,-8]){site(x-1.6,4.87,.496,1,'tray');site(x+1.6,4.87,.496,1,'box',Math.PI);}
  for(const x of [5.4,10.6,15.6])site(x,-7.78,.846,2,'tray');
  site(21.64,-13,1.123,2);site(25.64,-13,1.123,2,'drawer');
  site(5.9,-1.65,0,2);site(13.3,2.7,0,2,'drawer',Math.PI);site(25.9,1.95,0,2);
  site(-15,15.44,.846,3,'tray');site(-11.9,15.44,.846,3,'drawer');
  site(-4.65,13.42,.846,3,'drawer',Math.PI);
  for(const x of [9.8,17.2])site(x,15.53,.86,3,'pocket',Math.PI);
  for(const x of [22.47,29.3])for(const z of [12.5,16.28])site(x+(x<25?1.64:-1.64),z,0,3);
  site(-5,-49,0,4);site(4,-49,0,4,'tray');site(18,-43,0,4,'drawer');site(-17,30,0,4);site(21,30,0,4,'tray');
  notes[0][3]='23:47. Замок снова сработал. Электрик оставил предохранители в ящиках по школе. На каждом жёлтая метка с молнией. На камере за 1998 год мальчик всё ещё ждёт у сцены.';
  notes[2][3]='Личное дело • Равиль, 101-й классный кабинет. Пропал после концерта в 1998 году. Последний раз видели в 23:47. Обнаружены рюкзак и семь снимков.';
  notes.push([-27,-41,'Журнал медпункта','До концерта три дня. Равиль опять просидел у окна до темноты. Спрашивал, откуда будет видно машину мамы.'],
    [14,-43,'Телефонная плёнка • 1998','[Шорох плёнки] «Мам, а за мной точно приедут?..» Затем слышно только школьный звонок.']);
  const spawn=[[-16,0],[9,.3],[23,.5],[8,-9.6],[-21.5,-12],[-7,-9.6],[-30,-14],[30,-15],[0,-16]];
  const route=[[-30,-16],[-30,8],[0,8],[30,8],[30,-16],[26,-36],[10,-36],[10,-48],[-10,-48],[-10,-36],[-26,-36],[-26,-16],[0,-16],[0,1],[12,.5],[28,.5],[30,-16]];
  function stage(g){return g.alt?Math.min(5,g.count+Number(g.hasKey)+Number(g.unlocked)):g.count;}
  function blackoutDelay(d,rng=Math.random){
    const [a,b]=levels[d].black;return a+rng()*(b-a);
  }
  function newPlayer(id,name,color){
    return {id,name,color,x:(color-2)*.82,z:15.15,yaw:0,pitch:-.09,stamina:100,energy:100,
      torch:true,hidden:-1,cam:-1,hp:'up',bleed:0,safe:0,run:false,crouch:false,jump:0,
      moving:0,bait:3,tired:false,steps:0,found:0,saves:0,read:[],last:0,ack:0,
      spares:0,known:[],held:0,restore:0,voice:0,voiceUntil:0,skip:false};
  }
  function start(members,rng=Math.random,settings={}){
    const d=Number.isInteger(settings.d)&&levels[settings.d]?settings.d:1;
    const alt=!!settings.alt,needed=alt?3:5;
    const select=choices=>choices[Math.floor(rng()*choices.length)];
    function shuffle(list){
      const bag=list.slice(),out=[];
      while(bag.length)out.push(bag.splice(Math.floor(rng()*bag.length),1)[0]);
      return out;
    }
    const items=[],pool=sites.map((_,i)=>i);
    function place(i,kind){
      const {x,z}=sites[i];items.push({x,z,site:i,kind,taken:false});
    }
    for(const group of shuffle([0,1,2,3,4]).slice(0,needed)){
      place(select(pool.filter(i=>sites[i].group===group&&sites[i].caseType!=='pocket')),'fuse');
    }
    const left=shuffle(pool.filter(i=>!items.some(o=>o.site===i)));
    for(const group of [0,1,2,3,4])place(left.splice(left.findIndex(i=>sites[i].group===group),1)[0],'cell');
    for(const i of left.slice(0,2+members.length))place(i,'cell');
    const slots=shuffle([0,1,2,3]);
    const usedRooms=new Set();
    const clues=alt?clueSpots.map((spots,kind)=>{
      const [x,z]=select(spots.filter(([x,z])=>!usedRooms.has(zone({x,z}))));
      usedRooms.add(zone({x,z}));
      return {x,z,kind,slot:slots[kind]};
    }):[];
    const g={elapsed:0,items,opened:{},open:doors.map(d=>d.open),swings:{},count:0,power:false,end:'',events:[],seq:0,
      players:members.map(p=>newPlayer(p.id,p.name,p.color)),bait:[],ghost:null,
      d,alt,needed,intro:settings.intro?30:0,photos:[],secret:false,lightsOff:false,lightsAt:blackoutDelay(d,rng),
      flickerAt:6+rng()*6,oddAt:18+rng()*16,hasKey:false,clues,found:[],unlocked:false,
      code:slots.map(()=>Math.floor(rng()*10)).join(''),sequence:shuffle(['1','2','3']).join(''),sequenceRead:false,
      enemy:{route:[],state:'patrol',target:null,goal:null,seen:0,repath:0,
        rest:0,home:Math.floor(rng()*route.length),mode:0,smile:0,noise:null,inspect:null,warning:0,dash:0,dashAt:3,
        nextTactic:4,quiet:0}};
    if(g.players.length===1)g.players[0].x=0;
    if(settings.locks===true){
      g.locks={tools:lockTools.map(()=>false),open:lockGates.map(()=>false)};
      for(const i of lockDoors)g.open[i]=false;
    }
    const [x,z]=select(spawn.filter(([x,z])=>!overlap({x,z},.32)&&
      (!g.locks||!lockTools.some(q=>q.room===zone({x,z})))&&g.players.every(p=>dist(p,{x,z})>=15&&blocked(p,{x,z},g))));
    Object.assign(g.enemy,{x,z});
    if(alt){const door=doors.findIndex(o=>o.label==='Охрана');g.open[door]=false;}
    return g;
  }
  function emit(g,type,at,id,value){
    g.events.push({s:++g.seq,type,x:at.x,z:at.z,id,value});
    if(g.events.length>20)g.events.shift();
  }
  function attract(g,point,range) {
    const m=g.enemy;
    if(dist(m,point)<range)m.noise={x:point.x,z:point.z,until:g.elapsed+7};
  }
  function talk(g,p,volume){
    p.voice=g.intro||g.end||!['up','down'].includes(p.hp)?0:[1,2,3].includes(volume)?volume:0;
    p.voiceUntil=g.elapsed+.85;
  }
  function lockerFront(index){
    const b=lockers[index];
    return {x:b.x,z:b.z+b.front*.94};
  }
  function listen(g){
    const m=g.enemy;
    let loudest=0,source=null,at;
    for(const p of g.players){
      if(!p.voice||p.voiceUntil<g.elapsed||!['up','down'].includes(p.hp))continue;
      const point=p.hidden>=0?lockerFront(p.hidden):p;
      const range=[0,4,12,24][p.voice]*levels[g.d].hearing*(blocked(m,point,g)?.5:1)*(p.hidden>=0?.55:1);
      const volume=range-dist(m,point);
      if(volume>loudest){loudest=volume;source=p;at=point;}
    }
    if(!source)return;
    attract(g,at,1000);
    if(source.hidden>=0&&!m.inspect?.seen){
      if(m.inspect?.index===source.hidden){
        if(m.inspect.wait>0&&g.elapsed-m.inspect.started>.6)m.inspect.force=true;
      }else if(!m.inspect)m.inspect={index:source.hidden,heard:true,wait:0};
    }
  }
  function walk(g,p,input,dt){
    if(g.intro||p.hp!=='up'||g.end)return;
    p.held=input[6]?g.elapsed+.68:0;
    if(p.hidden>=0||p.cam>=0)return;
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
    if(p.steps-p.last>=(p.run?1.77:1.52)){
      p.last=p.steps;
      const water=p.z>26,grate=p.run&&p.x>23&&p.z<-18&&p.z>-34;
      if(water||grate||p.run)attract(g,p,grate?29:water?(p.crouch?8:21):17);
      if(grate||water)emit(g,water?'splash':'metal',p);
    }
  }
  function nearbyZone(p){
    if(zone(p)!=='Коридор')return zone(p);
    const near=doors.reduce((a,b)=>dist(p,a)<dist(p,b)?a:b);
    return 'Коридор · '+near.label;
  }
  function isDark(g){return !g.power&&(g.lightsOff||stage(g)>=4);}
  function prompt(g,p){
    if(!p||g.intro||g.end||p.hp!=='up')return null;
    if(p.hidden>=0)return {kind:'leave',label:'Выйти из шкафа'};
    if(p.cam>=0)return {kind:'leave',label:'Отойти от монитора'};
    let best=null,score=Infinity;
    function near(point,kind,index,label,range=2.15){
      const len=dist(p,point);
      if(len>range)return;
      const aim=-((point.x-p.x)*Math.sin(p.yaw)+(point.z-p.z)*Math.cos(p.yaw))/Math.max(.001,len);
      if(aim<.15&&len>1.17)return;
      const pickup=['take','open','photo','clue','key','tool'].includes(kind);
      if(pickup&&len>.42&&aim<.7)return;
      if(walls.some(o=>hit(p,point,o))||panes.some(o=>hit(p,point,o))||
        doorPanels(g).some(o=>o!==point&&doors[o.index]!==point&&hit(p,point,o)))return;
      if(kind==='revive'&&blocked(p,point,g))return;
      if(pickup&&props.some(o=>o.tall&&!inside(point,o,.04)&&hit(p,point,o)))return;
      const value=len-1.6*aim+(kind==='door'&&g.open[index]?.43:kind==='revive'?-4:kind==='note'?.28:0);
      if(value<score){score=value;best={kind,index,label};}
    }
    g.players.forEach((q,i)=>{if(q.hp==='down')near(q,'revive',i,'Помочь · '+q.name,2.4)});
    sites.forEach((s,i)=>{
      if(s.caseType!=='tray'&&g.opened[i]===undefined)
        near(s,'open',i,({box:'Открыть ящик',drawer:'Выдвинуть ящик',pocket:'Проверить карман'})[s.caseType],1.75);
    });
    g.items.forEach((o,i)=>{
      if(o.taken||sites[o.site].caseType!=='tray'&&g.opened[o.site]===undefined)return;
      near(o,'take',i,o.kind==='fuse'?'Взять предохранитель':'Забрать батарейки',1.8);
    });
    notes.forEach(([x,z,title],i)=>near({x,z},'note',i,title,1.52));
    photosAt.forEach((pt,i)=>{if(!g.photos.includes(i))near(pt,'photo',i,'Взять фотографию',2);});
    near(pack,'pack',0,g.photos.length===7&&!g.secret?'Вернуть снимки в рюкзак':'Осмотреть рюкзак');
    near(radio,'radio',0,'Громкоговоритель · '+(g.speaker?'спортзал':'библиотека'),2.6);
    if(g.alt){
      if(!g.hasKey)near(guardKey,'key',0,'Взять ключ от охраны',1.8);
      for(const [i,o] of g.clues.entries())if(!(o.kind===3&&o.z<0&&o.x===radio.x)&&o.x!==terminal.x){
        near(o,'clue',i,['Осветить надпись','Перевернуть снимок','Заглянуть в зеркало','Просмотреть запись'][o.kind],2.65);
      }
    }
    if(g.lightsOff&&stage(g)<4&&!g.power)near(breaker,'light',0,'Удерживать · Освещение',2.45);
    near(control,'panel',0,g.power?'Питание включено':g.count<g.needed?'Предохранители · '+g.count+' / '+g.needed:
      g.alt?g.unlocked?'Порядок рубильников':'Ввести код':'Включить питание',2.45);
    near(exit,'exit',0,g.power?'Выбежать из школы':'Выход заперт',2.4);
    near(terminal,'monitor',0,'Камеры наблюдения',2.5);
    lockers.forEach((o,i)=>lockerAngle(g,i)<.03&&near(o,'hide',i,'Спрятаться в шкафу',1.95));
    if(g.locks)lockPrompts(g,near);
    doors.forEach((d,i)=>{
      const gate=lockDoors.indexOf(i);
      const action=locked(g,gate)?(g.locks.tools[gateTool[gate]]?'Отпереть':'Заперто'):g.open[i]?'Закрыть':'Открыть';
      near(d,'door',i,action+' · '+d.label);
    });
    return best;
  }
  function cutLights(g,point){
    if(!g.lightsOff)emit(g,'out',point);
    g.lightsOff=true;g.flicker=null;g.lightsAt=0;
    for(const q of g.players)q.restore=0;
  }
  function alertPanel(g){
    if(g.power)return;
    g.enemy.checkPanel=true;g.enemy.repath=0;
    emit(g,'click',breaker);
  }
  function advance(g,p,before){
    if(stage(g)>=4&&before<4)cutLights(g,p);
  }
  function clue(g,p,i){
    const c=g.clues[i];
    if(!c)return;
    if(c.kind===0&&(!p.torch||p.cam>=0)){emit(g,'info',p,p.id,'Нужен свет фонарика');return;}
    if(c.kind===2&&p.torch){emit(g,'info',p,p.id,'Выключи фонарик и посмотри снова');return;}
    if(!g.found.includes(c.slot))g.found.push(c.slot);
    if(g.d<2&&!p.known.includes(c.slot))p.known.push(c.slot);
    emit(g,'digit',p,p.id,{i,slot:c.slot,digit:g.code[c.slot]});
    if(Math.random()<.25)g.slam={x:p.x,z:p.z,time:g.elapsed+2.7};
  }
  function illuminated(g,p,point){
    const len=dist(p,point);
    return p.hp==='up'&&p.hidden<0&&p.cam<0&&len<14&&
      -((point.x-p.x)*Math.sin(p.yaw)+(point.z-p.z)*Math.cos(p.yaw))>len*.945&&
      Math.abs(p.pitch)<.57&&!blocked(p,point,g);
  }
  function canSee(g,p){
    return p.hp==='up'&&p.hidden<0&&p.safe<=0&&dist(g.enemy,p)<(p.crouch&&!p.torch?5:12+stage(g)*3)&&!blocked(g.enemy,p,g);
  }
  function act(g,p,key) {
    if(g.end||!p||p.hp!=='up')return;
    if(g.intro){
      if(key==='skip'){p.skip=true;if(g.players.every(q=>q.skip))g.intro=0;}
      return;
    }
    if(p.cam>=0&&(key==='west'||key==='east')){
      if(g.broadcastUntil>g.elapsed)return;
      const point=key==='west'?{x:-15,z:0}:{x:10,z:0};
      g.broadcastUntil=g.elapsed+7;
      emit(g,'broadcast',point);attract(g,point,120);
      emit(g,'info',p,p.id,'Объявление · '+zone(point));
      return;
    }
    if(key==='next'&&p.cam>=0){p.cam=(p.cam+1)%5;return;}
    if(key==='flash'){p.torch=!p.torch&&p.energy>0;return;}
    if(key==='pulse'){
      if(p.cam>=0||p.hidden>=0)return;
      if(p.energy<25||p.pulseReady>g.elapsed){
        emit(g,'info',p,p.id,p.energy<25?'Для вспышки нужен заряд 25%':'Вспышка заряжается');return;
      }
      p.energy-=25;p.pulseReady=g.elapsed+30;p.pulseUntil=g.elapsed+.19;
      if(!p.energy)p.torch=false;
      const m=g.enemy;
      if(!(m.immune>g.elapsed)&&illuminated(g,p,m)){
        m.rest=Math.max(m.rest,1);m.immune=g.elapsed+8;m.warning=0;m.dash=0;
      }
      emit(g,'pulse',p,p.id);
      return;
    }
    if(key==='cell'){
      if(!p.spares||p.energy>=99.9){emit(g,'info',p,p.id,p.spares?'Заряд полный':'Нет запасных батареек');return;}
      p.spares--;p.energy=Math.min(100,p.energy+50);p.torch=true;emit(g,'cell',p,p.id);return;
    }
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
    if(key!=='use'&&!/^pin[0-9]{3,4}$/.test(key))return;
    const choice=prompt(g,p);
    if(!choice||key!=='use'&&choice.kind!=='panel')return;
    const i=choice.index,before=stage(g);
    const info=value=>emit(g,'info',p,p.id,value);
    switch(choice.kind){
      case 'leave':p.hidden=-1;p.cam=-1;break;
      case 'note':
        if(!p.read.includes(i))p.read.push(i);
        emit(g,'note',p,p.id,i);break;
      case 'open':{
        const site=sites[i];g.opened[i]=g.elapsed;
        if(site.caseType==='box'){emit(g,'clank',site);attract(g,site,17);}
        if(!g.items.some(o=>o.site===i&&!o.taken))info('Пусто');
        break;
      }
      case 'take':{
        const o=g.items[i];
        if(o.kind==='cell'){p.spares++;info('Батарейки в запасе · B для замены');}
        else {g.count++;p.found++;emit(g,'fuse',p,p.id,g.count);}
        o.taken=true;break;
      }
      case 'photo':
        g.photos.push(i);emit(g,'photo',p,p.id,i);break;
      case 'pack':
        if(g.photos.length===7&&!g.secret){g.secret=true;emit(g,'zip',p);}
        else info(g.secret?'Все фотографии на месте':'«Я всё ещё жду». Внутри семь пустых кармашков. Снимки в фотокружке.');
        break;
      case 'key':g.hasKey=true;emit(g,'key',p);break;
      case 'clue':clue(g,p,i);break;
      case 'radio':{
        const target=g.speaker?{x:-15,z:0}:{x:10,z:0};g.speaker=!g.speaker;
        emit(g,'broadcast',target);attract(g,target,120);info('Объявление · '+zone(target));
        if(g.alt)clue(g,p,g.clues.findIndex(c=>c.x===radio.x));
        break;
      }
      case 'monitor':
        p.cam=0;
        if(g.alt){
          g.sequenceRead=true;p.readSequence=true;
          clue(g,p,g.clues.findIndex(c=>c.x===terminal.x));
        }
        break;
      case 'hide':
        if(g.players.some(q=>q.hidden===i)){info('В шкафу уже прячутся');break;}
        if(canSee(g,p))g.enemy.inspect={index:i,seen:true,wait:0};
        p.run=false;p.moving=0;p.jump=0;p.hidden=i;emit(g,'hide',p,p.id);break;
      case 'tool':{
        const q=lockTools[i];
        g.locks.tools[i]=true;
        emit(g,'tool',p,p.id,q.name+(i===1?'':' · '+q.room));
        break;
      }
      case 'chain':useLock(g,p,i);break;
      case 'door':
        if(g.alt&&!g.hasKey&&doors[i].label==='Охрана')info('Ключ оставили на стойке вестибюля');
        else if(locked(g,lockDoors.indexOf(i)))useLock(g,p,lockDoors.indexOf(i));
        else toggleDoor(g,i,p);
        break;
      case 'revive':{
        const q=g.players[i];q.hp='up';q.safe=5;q.bleed=0;q.stamina=80;p.saves++;
        emit(g,'help',q,p.id,q.name);break;
      }
      case 'panel':
        if(g.power)break;
        if(g.count<g.needed){info('Не хватает предохранителей');break;}
        if(g.alt){
          if(!g.hasKey){info('Найди ключ от охраны в вестибюле');break;}
          if(!g.unlocked&&g.found.length<4){info('Найдено цифр · '+g.found.length+' / 4');break;}
          if(g.unlocked&&!g.sequenceRead){info('Проверь порядок тумблеров на мониторе охраны');break;}
          if(key==='use'){emit(g,'pin',p,p.id);break;}
          if(key.slice(3)!==(g.unlocked?g.sequence:g.code)){
            info('Ошибка. Нажми E для повтора');if(g.d===3)alertPanel(g);break;
          }
          if(!g.unlocked){g.unlocked=true;info('Панель открыта. Введи порядок тумблеров из охраны.');break;}
        }
        g.power=true;g.lightsOff=false;g.enemy.checkPanel=false;g.enemy.tricked=0;g.enemy.route=[];g.enemy.repath=0;
        emit(g,'alarm',p);break;
      case 'exit':
        if(g.power){p.hp='out';emit(g,'escape',p,p.id,p.name);}
        else info('Замок обесточен. Проверь щитовую.');
        break;
    }
    advance(g,p,before);
    finish(g);
  }
  function finish(g){
    if(g.end||g.players.some(p=>p.hp==='up'))return;
    for(const p of g.players)if(p.hp==='down')p.hp='dead';
    const escaped=g.players.filter(p=>p.hp==='out').length;
    g.end=escaped?'won':'lost';
    g.ending=!escaped?'lost':g.secret&&g.photos.length===7?'secret':escaped<g.players.length?'left':'escape';
  }
  function catchPlayer(g,victim){
    const m=g.enemy;
    Object.assign(victim,{hp:'down',bleed:levels[g.d].save,cam:-1,hidden:-1,run:false,restore:0});
    Object.assign(m,{rest:1.1,retreatUntil:g.elapsed+7,target:null,seen:0,noise:null,inspect:null,
      goal:null,warning:0,dash:0,home:(m.home+2)%route.length});
    emit(g,'caught',victim,victim.id,victim.name);
  }
  function speed(g,hunt){
    const d=levels[g.d];
    return g.enemy.dash>0?d.rush:g.power?d.final:hunt?d.hunt+.36*stage(g):d.patrol;
  }
  function drive(g,goal,dt,pace){
    const m=g.enemy;
    if(m.repath<=0||!m.goal||dist(m.goal,goal)>1.65){
      m.goal={x:goal.x,z:goal.z};
      m.route=path(m,goal,g);m.repath=.47;
    }
    const direct=!solid.some(o=>hit(m,goal,o,.3))&&!doorPanels(g).some(o=>!o.closed&&hit(m,goal,o,.3))&&
      !(g.locks&&lockGates.some((o,i)=>locked(g,i)&&hit(m,goal,o,.3)));
    const target=direct?goal:m.route[0];
    if(!target){m.repath=0;return;}
    const len=dist(m,target);
    const ratio=Math.min(1,dt*pace/Math.max(len,.001));
    const next={x:m.x+(target.x-m.x)*ratio,z:m.z+(target.z-m.z)*ratio};
    const door=doors.findIndex((d,i)=>!g.open[i]&&inside(next,d,.32));
    if(door>=0){
      if(g.alt&&!g.hasKey&&doors[door].label==='Охрана'){
        m.home=(m.home+1)%route.length;m.noise=null;m.seen=0;return;
      }
      m.rest=toggleDoor(g,door,m)?1.35:.1;
      m.dash=m.warning=0;return;
    }
    if(!overlap(next,.275)&&!doorPanels(g).some(o=>inside(next,o,.28)))Object.assign(m,next);
    else {m.repath=0;m.dash=0;}
    if(len<.18&&!direct)m.route.shift();
  }
  function ai(g,dt) {
    const m=g.enemy,d=levels[g.d],time=g.elapsed,level=stage(g);
    m.rest-=dt;m.repath-=dt;m.tricked=(m.tricked||0)-dt;
    listen(g);
    if(m.rest>0)return;
    const live=g.players.filter(p=>p.hp==='up'&&p.hidden<0&&p.safe<=0).sort((a,b)=>dist(a,m)-dist(b,m));
    const retreat=m.retreatUntil>time&&!g.power;
    const target=retreat||m.tricked>0?null:live.find(p=>canSee(g,p));
    let goal=null;
    if(target){
      if(m.target!==target.id){
        emit(g,'laugh',m,target.id);
        if(!g.power&&g.d<3&&time>m.nextTactic&&dist(m,target)>9&&Math.random()<.3){
          m.watch=time+1.6;m.nextTactic=time+18;
        }
      }
      goal=target;m.last={x:target.x,z:target.z};m.seen=level>=2?5:3.3;
      m.target=target.id;m.state='chase';m.noise=null;
      if(!m.inspect?.seen)m.inspect=null;
      else m.inspect.wait=0;
    }else{
      m.target=null;m.watch=0;
      if(!retreat&&m.inspect){
        const s=m.inspect,front=lockerFront(s.index);goal=front;m.seen=0;
        if(dist(m,front)<.45){
          if(!s.wait){s.wait=time+(s.seen?1.65:2.55);s.started=time;}
          if(time>=s.wait){
            if(s.seen||s.force){
              const q=g.players.find(p=>p.hp==='up'&&p.hidden===s.index);
              g.openLocker={index:s.index,start:time};emit(g,'clank',front);
              if(q)catchPlayer(g,q);
            }
            m.inspect=null;m.noise=null;m.rest=.58;return;
          }
        }
      }else if(g.power&&live.length)goal=live[0];
      else if(m.checkPanel){
        goal=breaker;m.seen=0;
        if(dist(m,goal)<1.1){m.checkPanel=false;m.rest=2;m.noise=null;}
      }else if(!retreat&&m.noise?.until>time){
        goal=m.noise;
        if(dist(m,goal)<.9){m.noise=null;m.rest=level>=2?1.4:.55;}
      }else if(!retreat&&m.seen>0&&m.last){
        goal=m.last;
        if(dist(m,goal)<.8){
          const index=lockers.findIndex(b=>dist(b,m)<5);
          if(index>=0&&Math.random()<(level>=3?.75:.27))m.inspect={index,wait:0};
          else if(g.d>0&&time>m.nextTactic&&Math.random()<.16+.1*g.d){
            m.backtrack={...m.last,from:time+3,until:time+8};m.nextTactic=time+24;
          }else m.rest=level>=2?2:.6;
          m.seen=0;
        }
      }else if(m.backtrack?.until>time&&m.backtrack.from<time){
        goal=m.backtrack;
        if(dist(m,goal)<.65)m.backtrack=null;
      }
      m.seen=Math.max(0,m.seen-dt);m.state=goal?'search':'patrol';
      if(!goal){
        let [x,z]=route[m.home];
        // Patrol to the corridor outside the archive while its door is locked.
        if(g.locks&&lockGates.some((o,i)=>locked(g,i)&&o.x===x&&o.z===z))x+=1;
        if(dist(m,{x,z})<.74){
          m.home=(m.home+1)%route.length;[x,z]=route[m.home];
          if(!retreat&&!g.power&&time>=m.nextTactic){
            if(g.d>0&&Math.random()<.39+.08*g.d)m.quiet=time+4;
            else m.rest=1.8;
            m.nextTactic=time+18;
          }
        }
        goal={x,z};
      }
    }
    m.smile=clamp(m.smile+(target?dt/1.2:m.seen>0?0:-dt),0,1);
    const clear=target&&!solid.some(o=>hit(m,target,o,.31))&&!doorPanels(g).some(o=>hit(m,target,o,.31));
    if((m.dash||m.warning)&&(!clear||target.id!==m.dashTarget)){
      m.dash=m.warning=0;m.dashAt=time+d.cool;
    }else if(m.dash){
      m.dash=Math.max(0,m.dash-dt);
      if(!m.dash)m.dashAt=time+d.cool;
    }else if(m.warning){
      m.warning=Math.max(0,m.warning-dt);
      if(!m.warning)m.dash=d.duration;
    }else if(d.rush&&clear&&time>=m.dashAt&&dist(m,target)>4.4&&!(m.watch>time)){
      m.warning=.85;m.dashTarget=target.id;emit(g,'rush',m);
    }
    if(!(m.watch>time&&target&&dist(m,target)>5)&&!m.inspect?.wait)
      drive(g,goal,dt,speed(g,!!target));
    const victim=!retreat&&live.find(p=>dist(m,p)<1.02&&!blocked(m,p,g)&&!panes.some(o=>hit(m,p,o)));
    if(victim)catchPlayer(g,victim);
  }
  function step(g,dt){
    if(g.end)return;
    if(g.intro){
      g.intro=g.players.every(p=>p.skip)?0:Math.max(0,g.intro-dt);
      return;
    }
    g.elapsed+=dt;
    if(!g.power&&!g.lightsOff&&stage(g)<4){
      if(g.elapsed>=g.lightsAt)cutLights(g,breaker);
      else if(g.elapsed>=g.flickerAt){
        const m=g.enemy,near=g.players.find(p=>dist(m,p)<12);
        const here=near&&Math.random()<.65?near:g.players[Math.floor(Math.random()*g.players.length)]||m;
        g.flicker={x:here.x,z:here.z,start:g.elapsed,count:Math.random()<.55?1:3};
        g.flickerAt=g.elapsed+7+Math.random()*12;emit(g,'buzz',here);
      }
    }
    if(g.elapsed>=g.oddAt){
      const event=Math.random(),player=g.players.find(p=>p.hp==='up');
      if(!player){finish(g);return;}
      if(event<.23){
        const i=doors.findIndex((o,i)=>!g.open[i]&&!locked(g,lockDoors.indexOf(i))&&
          !(g.alt&&!g.hasKey&&o.label==='Охрана')&&dist(player,o)<10&&dist(player,o)>2);
        if(i>=0)toggleDoor(g,i,g.enemy);
        else emit(g,'phone',{x:-30.7,z:-40.2});
      }else if(event<.48){
        const empty=lockers.filter((_,i)=>!g.players.some(p=>p.hidden===i));
        empty.sort((a,b)=>dist(player,a)-dist(player,b));
        if(empty.length)emit(g,'empty',empty[0]);
      }else if(event<.72){
        const board=player.x<-15?-21.5:-8.5;
        g.writing={x:board,name:player.name,until:g.elapsed+16};
        emit(g,'desk',{x:board,z:-8});
      }else emit(g,'phone',{x:-30.7,z:-40.2});
      g.oddAt=g.elapsed+20+Math.random()*26;
    }
    if(g.slam&&g.elapsed>=g.slam.time){
      const i=doors.findIndex((o,i)=>g.open[i]&&dist(o,g.slam)<9);
      if(i>=0)toggleDoor(g,i,g.slam);
      g.slam=null;
    }
    for(const p of g.players){
      if(p.hp==='down'&&(p.bleed-=dt)<=0){p.hp='dead';emit(g,'death',p,p.id,p.name);}
      if(p.held>g.elapsed&&g.lightsOff&&stage(g)<4&&!g.power&&prompt(g,p)?.kind==='light'){
        p.restore+=dt;
        if(p.restore>=2){
          g.lightsOff=false;g.lightsAt=g.elapsed+blackoutDelay(g.d);p.restore=0;
          alertPanel(g);emit(g,'restored',breaker);
        }
      }else p.restore=0;
      p.moving=Math.max(0,p.moving-dt);p.safe-=dt;
      if(!p.moving)p.run=false;
      p.jump=Math.max(0,p.jump-dt);
      p.stamina=clamp(p.stamina+dt*(p.run?-17:10),0,100);
      if(p.stamina===0)p.tired=true;
      if(p.stamina>22)p.tired=false;
      if(p.torch&&p.hidden<0&&p.cam<0&&p.hp==='up'){
        p.energy=Math.max(0,p.energy-dt*100/levels[g.d].charge);
        if(!p.energy)p.torch=false;
      }
    }
    g.bait=g.bait.filter(t=>(t.ttl-=dt)>0);
    if(g.ghost&&((g.ghost.ttl-=dt)<0||g.players.some(p=>(p.torch||p.pulseUntil>g.elapsed)&&illuminated(g,p,g.ghost))))g.ghost=null;
    if(!g.ghost&&stage(g)>=4&&Math.random()<dt*.084){
      const victim=g.players.find(p=>p.hp==='up');
      if(victim){
        const angle=victim.yaw+(Math.random()<.5?-.45:.45);
        const point={x:victim.x-4*Math.sin(angle),z:victim.z-4*Math.cos(angle),ttl:2.5};
        if(!overlap(point,.3)&&!blocked(victim,point,g))g.ghost=point;
      }
    }
    ai(g,dt);finish(g);
  }
  return {rooms,doors,walls,panes,floorY,steamAt,lockerAngle,solid,props,lockers,control,exit,terminal,notes,palette,symbols,
    levels,sites,pack,photosAt,guardKey,lockTools,lockGates,gateTool,mirrors,breaker,radio,stage,isDark,nearbyZone,talk,speed,
    path,dist,clamp,overlap,blocked,roomAt,zone,inside,walk,act,prompt,step,start,finish,doorAngle,doorPanels};
}

if (typeof module !== 'undefined') module.exports = schoolCore;
