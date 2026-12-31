// The same rules run locally, on the room server and in the hosted worker.
function schoolCore() {
  const winterStart=Date.parse('2026-12-31T00:00:00+03:00');
  const winterEnd=Date.parse('2027-01-02T00:00:00+03:00');
  const holiday=now=>now>=winterStart&&now<winterEnd;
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
  h(10,-32,32,[-26,'Щитовая'],[-13.5,'Охрана'],[0,null,true,6],[13.5,'Гардероб',true],[26,'Склад']);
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
  function groundY(p){
    if(p.z<=18)return 0;
    if(p.z>=26)return -3;
    return -.15*(Math.floor((p.z-18)/.4)+.5);
  }
  function onMap({x,z}){
    if(x<-32||x>32||z<-50||z>34)return false;
    if(z>-34&&z<-18)return Math.abs(Math.abs(x)-26)<=2;
    if(z>18&&z<26)return (x>=-30.4&&x<=-27.9)||(x>=24.5&&x<=27.5);
    if(z>=26)return x>=-30.4&&x<=27.5;
    return true;
  }
  function prop(type,x,z,w,d,tall=false) {
    const p={...shape(x,z,w,d),type,tall};
    if(['desk','dining','monitor','bench'].includes(type))p.top=type==='bench'?.4955:.8455;
    if(type==='telephone'||type==='drawers')p.top=.91;
    props.push(p);
    if(type==='locker'){
      p.front=z>13?-1:1;
      lockers.push(p);
    }
    return p;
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
  const hoopMount=prop('hoop',-15,-4.59,2.55,.61,true);
  // The gym mesh, shot and rim collision all use these dimensions in metres.
  const hoop={x:hoopMount.x,y:2.28,z:hoopMount.z+.54,r:.3,tube:.022,
    board:{x:hoopMount.x,y:2.56,z:hoopMount.z,w:1.88,h:1.18,d:.112}};
  const ballRadius=.143;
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
  for(const x of [9.8,17.2]){
    const rack=prop('coats',x,16.3,3.9,.88,true);
    rack.front=rack.z-.33;
  }
  for(const x of [22.47,29.3])for(const z of [12.5,16.28])prop('crate',x,z,2.48,1.99,true);
  for(const x of [-30.3,-21.7])prop('cot',x,-46,1.3,3);
  const screen=prop('privacy',-28.2,-44.3,2.8,.36,true);
  prop('telephone',-30.7,-40.2,1.4,.85);
  const stalls=[],leaf=1.3;
  for(const side of [1,-1]){
    const back=-16-side*3.86,x=back+side*1.94;
    for(const z of [-49.5,-47.6,-45.7])prop('partition',back+.97*side,z,1.94,.075,true);
    for(const z of [-48.55,-46.65]){
      for(const sign of [-1,1])prop('partition',x,z+sign*.8,.08,.3,true);
      const bowl=prop('toilet',back+.415*side,z,.76,.48);
      stalls.push({x,z,side,bowl});
    }
  }
  prop('basin',-16,-49.33,2.9,.86);
  // A 74 cm aisle leaves just 12 cm of clearance for the centre of an actor.
  // Align both aisle centres with the navigation grid, shared by both seat banks.
  const seats=[];
  for(const x of [-4.6,4.6])for(const z of [-43,-41.5,-40])seats.push(prop('seats',x,z,6.45,.76));
  prop('costumes',-5.7,-46.58,4.1,.78,true);
  prop('costumes',5.7,-46.58,4.1,.78,true);
  prop('radio',16.5,-47.98,4.4,1.17);
  prop('darkroom',30.62,-42.1,1.2,4.5);
  for(const x of [-19,-5,20])prop('display',x,-34.54,3.8,.8,true);
  for(const x of [-13,-3.6,3.6,15])prop('tank',x,32.2,2.45,2.45,true);
  locker(-21.4,-49.27);locker(8.15,-49.27);locker(19.85,-49.27);locker(22.8,-45.9);
  // The documents and the renderer share each supporting piece of furniture.
  // Local offsets put the papers on clear parts of the worktops.
  const surface=(type,x,z)=>props.find(q=>q.type===type&&q.x===x&&q.z===z);
  const archiveCabinet=prop('drawers',22.68,5.38,1.66,.86);
  archiveCabinet.turn=Math.PI;
  const workshop=prop('drawers',-23.17,10.64,1.56,.86);
  const tapeCabinet=prop('drawers',13.68,-49.34,1.28,.87);
  const solid=[...panes,...walls,...props], vision=walls.concat(props.filter(p=>p.tall));
  function note(support,dx,dz,turn,w,d,heading,title,text){
    return {support,x:support.x+dx,y:support.top,z:support.z+dz,turn,w,d,heading,title,text};
  }
  const notes=[
    note(surface('monitor',-13.5,15.44),.84,-.462,Math.PI+.034,.397,.281,
      'СМЕНА № 3','Записка охранника','23:47. Замок снова сработал. Для запуска нужны пять предохранителей и код из четырёх цифр. Порядок тумблеров я вывел на монитор. На записи за 1998 год мальчик всё ещё ждёт у сцены.'),
    note(surface('desk',-17.9,-8.1),.26,0,Math.PI-.17,.385,.48,
      'ЖУРНАЛ','Классный журнал • 1998','Вместо фотографии пропавшего ученика семь снимков. На каждой проверке их становится на один больше. Сегодня он впервые улыбнулся.'),
    note(archiveCabinet,-.085,0,Math.PI+.13,.403,.51,
      'ЛИЧНОЕ ДЕЛО','Личное дело • Равиль','Кабинет 101. Пропал после концерта в 1998 году. Последний раз видели в 23:47. Обнаружены рюкзак и семь снимков.'),
    note(surface('dining',15.6,-11.43),.41,.455,-.1,.343,.433,
      'МЕНЮ','На обороте меню','Он слышит бег и хлопки дверей. Вчера я швырнул кружку в другой конец зала. Он пошёл на звон. Сегодня он меня заметил. Я бросил вторую. Даже не обернулся.'),
    note(workshop,-.11,.03,.17,.402,.512,
      'ЩИТОВАЯ','Запись электрика','Сначала введи код, потом включи три тумблера по порядку. Как только вернётся питание, сработает звонок. Сразу к выходу в вестибюле. Что бы ты ни услышал, не оборачивайся.'),
    note(surface('telephone',-30.7,-40.2),.477,.024,-.087,.314,.423,
      'МЕДПУНКТ','Журнал медпункта','До концерта три дня. Равиль опять просидел у окна до темноты. Спрашивал, откуда будет видно машину мамы.'),
    note(tapeCabinet,.17,-.01,-.19,.397,.5,
      'ЗАПИСЬ № 7','Телефонная плёнка • 1998','[Шорох плёнки] «Мам, а за мной точно приедут?..» Затем слышно только школьный звонок.')
  ];
  const control={x:-26,z:16.98},exit={x:0,z:17.63},terminal={x:-13.5,z:14.94};
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const clamp=(a,b,c)=>Math.min(c,Math.max(b,a));
  const inside=(p,b,r=0)=>Math.abs(p.x-b.x)<b.w/2+r && Math.abs(p.z-b.z)<b.d/2+r;
  // Four-metre cells include a metre of overlap for shoulders at their
  // boundaries. The freestanding infirmary screen can move like doors
  // and locker panels, so always use its live bounds.
  function pointIndex(boxes){
    const grid=Array.from({length:16*21},()=>[]);
    for(const box of boxes){
      if(box===screen)continue;
      const {x,z,w,d}=box;
      const loX=Math.max(0,Math.floor((x-w/2+31)/4)),hiX=Math.min(15,Math.floor((x+w/2+33)/4));
      const loZ=Math.max(0,Math.floor((z-d/2+49)/4)),hiZ=Math.min(20,Math.floor((z+d/2+51)/4));
      for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++)grid[j*16+i].push(box);
    }
    return (p,r=0)=>{
      const x=Math.floor((p.x+32)/4),z=Math.floor((p.z+50)/4);
      const list=r<=1&&x>=0&&x<16&&z>=0&&z<21?grid[z*16+x]:boxes;
      for(let i=0;i<list.length;i++)if(inside(p,list[i],r))return true;
      return inside(p,screen,r);
    };
  }
  const touching=pointIndex(solid),besideCover=pointIndex(vision);
  const overlap=(p,r)=>!onMap(p)||touching(p,r);
  function hit(a,b,box,pad=0){
    const dx=b.x-a.x,dz=b.z-a.z;
    const rx=box.w/2+pad,rz=box.d/2+pad;
    if(Math.abs(a.x+b.x-2*box.x)>Math.abs(dx)+2*rx||Math.abs(a.z+b.z-2*box.z)>Math.abs(dz)+2*rz)return false;
    return Math.abs((a.x-box.x)*dz-(a.z-box.z)*dx)<=rx*Math.abs(dz)+rz*Math.abs(dx);
  }
  // Pack immovable rectangles once. For a line of sight or a path segment
  // the direction and midpoint are common to every intersection test.
  function segmentIndex(boxes){
    const fixed=boxes.filter(o=>o!==screen);
    const rects=new Float64Array(fixed.length*4);
    fixed.forEach(({x,z,w,d},i)=>rects.set([x,z,w/2,d/2],i*4));
    return (a,b,pad=0)=>{
      const ax=a.x,az=a.z,dx=b.x-ax,dz=b.z-az;
      const sx=ax+b.x,sz=az+b.z,w=Math.abs(dx),d=Math.abs(dz);
      for(let i=0;i<rects.length;i+=4){
        const x=rects[i],rx=rects[i+2]+pad;
        if(Math.abs(sx-2*x)>w+2*rx)continue;
        const z=rects[i+1],rz=rects[i+3]+pad;
        if(Math.abs(sz-2*z)>d+2*rz)continue;
        if(Math.abs((ax-x)*dz-(az-z)*dx)<=rx*d+rz*w)return true;
      }
      return hit(a,b,screen,pad);
    };
  }
  const hitsSolid=segmentIndex(solid),hitsVision=segmentIndex(vision);
  function clearSegment(g,a,b,pad){
    return !hitsSolid(a,b,pad)&&!doorPanels(g).some(o=>hit(a,b,o,pad));
  }
  // The source flags only remove a prop from its original mount. Possession
  // and the item currently in hand belong to one player, even in co-op.
  const lockTools=[
    {kind:'director',name:'Ключ директора',room:'Архив',x:-4.65,z:-8.1,y:.846},
    {kind:'med',name:'Ключ от медпункта',room:'Медпункт',x:-15,z:4.87,y:.496},
    {kind:'cutter',name:'Болторез',room:'Подвал',x:22.45,z:10.23,y:1.55}
  ];
  const slots=['director','med','guard','cutter','cell','fuse','photo','prop','pig'];
  const itemNames={guard:'Ключ от охраны',cell:'Батарейки',fuse:'Предохранитель',photo:'Фотография',prop:'Находки',pig:'Свинка',ball:'Баскетбольный мяч'};
  const treasures={
    phone:['Неубиваемый 3310',27],duck:['Утка-отладчик',20],slipper:['Сменка директора',14],
    tape:['Кассета «Выпускной 98»',21],mug:['Кружка физрука',32],clock:['Будильник на 23:47',35]
  };
  // A mount, its carried item and its dropped instance keep the same id.
  const finds=[];
  function findAt(type,x,z,turn,table){
    finds.push({type,x,z,y:table?.top??groundY({z}),turn});
  }
  findAt('phone',0,13.8,-.35);
  findAt('slipper',5.81,15.92,1.1,surface('bench',5.38,15.96));
  findAt('duck',-16.95,-45.12,.4);
  findAt('clock',-24.76,-8.1,Math.PI,surface('desk',-25.1,-8.1));
  findAt('mug',-22,4.87,Math.PI,surface('bench',-22,4.87));
  findAt('mug',10.02,-11.03,-.52,surface('dining',10.6,-11.43));
  findAt('slipper',9.25,15.17,2.1);
  findAt('tape',11.52,.88,.25);
  findAt('phone',-6.02,6.91,1.17);
  findAt('clock',-18.2,-35.52,-.75);
  findAt('tape',15.11,-45.34,-1.03);
  findAt('duck',-21,28.5,-1.8);
  const itemTitle=item=>item.kind==='prop'?treasures[finds[item.id].type][0]:itemNames[item.kind];
  for(const tool of lockTools)itemNames[tool.kind]=tool.name;
  const propLimit=3;
  const bulky=new Set(['cell','cutter','prop','pig','ball']);
  const loadCount=p=>p.inventory.reduce((n,item)=>n+bulky.has(item.kind),0);
  const hasSatchel=(g,p)=>g.satchel.owner!=null&&g.satchel.owner===p.id;
  const capacity=(g,p)=>levels[g.d].capacity+(hasSatchel(g,p)?2:0);
  const carriedFinds=p=>p.inventory.filter(o=>o.kind==='prop').sort((a,b)=>a.id-b.id);
  function noiseLevel(item){
    const radius=treasures[finds[item.id].type][1];
    return radius<=14?1:radius<=21?2:radius<=32?3:4;
  }
  const slotFor=kind=>slots.indexOf(kind)+1;
  const amount=(p,kind)=>p.inventory.reduce((n,o)=>n+(o.kind===kind),0);
  const inHand=(p,kind)=>p.equipped===kind&&amount(p,kind)>0;
  const lockDoors=doors.map((d,i)=>i).filter(i=>lockTools.some(q=>q.room===doors[i].label));
  const chains=[shape(-29.15,18,2.5,.12),shape(26,18,3,.12)];
  chains.forEach(chain=>{chain.index=-1;chain.closed=true;});
  const lockGates=[...lockDoors.map(i=>doors[i]),...chains];
  const gateTool=lockGates.map(d=>d.label?lockTools.findIndex(q=>q.room===d.label):2);
  const guardGate=lockGates.length;
  const barriers=[...lockGates,doors.find(d=>d.label==='Охрана')];
  const doorGate=doors.map(d=>barriers.indexOf(d));
  const required=i=>i===guardGate?'guard':lockTools[gateTool[i]].kind;
  const locked=(g,i)=>i===guardGate?!g.falls[i]:!!g.locks&&i>=0&&!g.locks.open[i];
  const fallHeight=i=>barriers[i].label?1.09:.94;
  const releaseTime=.085;
  const fallTime=(i,at)=>releaseTime+Math.sqrt(2*(fallHeight(i)-groundY(at)-.043)/9.81);
  function lockPrompts(g,p,near){
    lockTools.forEach((q,i)=>{
      if(!g.locks.tools[i])near(q,'tool',i,'Взять · '+q.name,1.84);
    });
    chains.forEach((chain,i)=>{
      const gate=lockDoors.length+i;
      if(locked(g,gate))near(chain,'chain',gate,inHand(p,'cutter')?'Срезать цепь':'Подвал · Цепь',2.24);
    });
  }
  function useLock(g,p,i){
    const kind=required(i),gate=barriers[i];
    if(!inHand(p,kind)){
      if(amount(p,kind))emit(g,'slotHint',p,p.id,kind);
      else emit(g,'info',p,p.id,kind==='cutter'?'Цепь не поддаётся. Нужен болторез.':'Заперто. Нужен подходящий ключ.');
      return;
    }
    if(gate.label){
      const door=doors.indexOf(gate);
      if(!toggleDoor(g,door,p))return;
      g.swings[door].start+=releaseTime;
    }
    const side=(gate.vertical?p.x-gate.x:p.z-gate.z)<0?-1:1;
    // Keep the landing point on the opener's side, including on the stairs.
    const reach=side*.51;
    const fall={at:g.elapsed,side,x:gate.x+(gate.vertical?reach:0),z:gate.z+(gate.vertical?0:reach)};
    g.falls[i]=fall;
    if(i!==guardGate)g.locks.open[i]=true;
    emit(g,'unlatch',gate,null,i);
    if(!gate.label)attract(g,gate,12);
    panelCache.delete(g);
    for(const m of g.enemies)m.repath=0;
    if(g.zasvet)g.zasvet.repath=0;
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
  function stallAngle(g,i,time=g.elapsed){
    const {open,at}=g.stalls[i];
    const t=clamp((time-at)/.35,0,1),f=t*t*(3-2*t);
    return (open?f:1-f)*Math.PI/2;
  }
  function stallPanel(g,i){
    const {x,z,side}=stalls[i],a=stallAngle(g,i),dx=leaf*Math.sin(a),dz=leaf*Math.cos(a);
    return {...shape(x+side*dx/2,z+(leaf-dz)/2,dx+.068,dz+.068),index:-1,stall:i,closed:!g.stalls[i].open};
  }
  const bodies=g=>[...g.players,...g.enemies,...(g.zasvet?[g.zasvet]:[])].filter(q=>!q.respawnAt);
  const monster=(g,actor)=>!!actor&&(actor===g.zasvet||g.enemies.includes(actor));
  function swingStall(g,i,actor){
    const state=g.stalls[i],s=stalls[i];
    if(g.elapsed-state.at<.35)return;
    // Leave room for the returning door. Always allow the AI to open it.
    if(state.open&&bodies(g).some(q=>
      (!q.hp||q.hp==='up')&&Math.abs(q.z-s.z)<.88&&Math.abs(q.x-s.x)<.36)){
      emit(g,'info',actor,actor.id,'Отойди от порога');return;
    }
    if(!state.open&&!monster(g,actor)&&bodies(g).some(q=>
      (!q.hp||q.hp==='up')&&Math.abs(q.z-s.z-leaf/2)<.35&&Math.abs(q.x-s.x-s.side*leaf/2)<leaf/2+.35)){
      emit(g,'info',actor,actor.id,'Оставь место у петель');return;
    }
    state.open=!state.open;state.at=g.elapsed;panelCache.delete(g);
    emit(g,'stall',s,null,state.open);
    if(!monster(g,actor))distract(g,s,13);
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
      if(g.broken?.[i]!=null)return;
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
    for(let i=0;i<stalls.length;i++)parts.push(stallPanel(g,i));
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
    if(g.broken?.[i]!=null)return false;
    const d=doors[i],closing=g.open[i];
    const gate=doorGate[i];
    if(locked(g,gate)&&(!g.players.includes(actor)||!inHand(actor,required(gate))))return false;
    const previous=g.swings?.[i];
    if(previous&&g.elapsed-previous.start<swingDuration)return false;
    const normal=q=>d.vertical?q.x-d.x:q.z-d.z;
    let dir=closing?(previous?.dir||d.dir):(normal(actor)>0?-1:1);
    const occupied=sign=>bodies(g).some(q=>{
      if(q.hp==='dead'||q.hp==='out'||q.hidden>=0)return false;
      const u=Math.abs(d.vertical?q.z-d.z:q.x-d.x),v=normal(q)*sign;
      return v>(closing?-.44:-.39)&&u<d.hinge+.39&&Math.hypot(d.hinge-u,v)<d.leaf+.39;
    });
    if(!closing&&occupied(dir)&&!occupied(-dir))dir=-dir;
    if(!monster(g,actor)&&occupied(dir)){
      emit(g,'info',actor,actor.id,'Освободи место для створок');return false;
    }
    if(closing&&g.players.includes(actor))hunt.closeDoor(g,actor,d);
    (g.swings??={})[i]={dir,start:g.elapsed};
    g.open[i]=!closing;
    panelCache.delete(g);
    emit(g,'door',d,actor.id??null,i);
    if(!monster(g,actor))attract(g,d,14);
    return true;
  }
  const steamCloud=shape(26,-26,3.8,1.8);
  const steamAt=t=>Math.max(0,Math.sin(t*.78));
  function blocked(a,b,g) {
    return hitsVision(a,b)||doorPanels(g).some(o=>hit(a,b,o))||
      (steamAt(g.elapsed)>.68&&hit(a,b,steamCloud)&&dist(a,b)>2.5);
  }
  // Hide the whole rig, including protruding limbs, when its centre is
  // occluded. Cast from the rendered eye (also covers leaning and CCTV).
  function enemyVisible(g,eye,point,hidden=-1){
    const b=lockers[hidden];
    if(b&&inside(eye,b,0)){
      // Start on the outside of our own vent. The slats still depth-test.
      const dz=b.z+b.front*(b.d/2+.005)-eye.z;
      const t=dz/(point.z-eye.z);
      if(!(t>0&&t<1))return false;
      const x=eye.x+(point.x-eye.x)*t;
      if(Math.abs(x-b.x)>b.w/2)return false;
      eye={x,z:eye.z+dz};
    }
    return !blocked(eye,point,g);
  }
  function roomAt(p){
    return rooms.findIndex(([,a,b,c,d])=>p.x>a&&p.z>b&&p.x<c&&p.z<d);
  }
  function zone(p){return rooms[roomAt(p)]?.[0]||'Коридор';}
  const cols=128,rows=168,size=cols*rows;
  const cell=i=>({x:(i%cols)*.5-31.75,z:Math.floor(i/cols)*.5-49.75});
  // Route through the centre of openings, allowing for the folded leaves on either side.
  const openStalls=stalls.map(s=>shape(s.x+s.side*leaf/2,s.z+leaf/2,leaf+.068,.068));
  const navigation=solid.concat(
    doors.flatMap(d=>[-1,1].map(side=>inFrame(d,side*d.hinge,0,.16,2*d.leaf))),openStalls);
  // Keep the larger search grid off the JS heap, and reuse the per-world
  // scratch buffers across synchronous searches by all rooms.
  const free=new Uint8Array(size),prev=new Int32Array(size),queue=new Uint16Array(size);
  const gateAt=new Uint8Array(size);
  for(let i=0;i<size;i++){
    const p=cell(i);
    free[i]=onMap(p)&&!navigation.some(o=>inside(p,o,.31));
    if(free[i])gateAt[i]=barriers.findIndex(o=>inside(p,o,.31))+1;
  }
  const hitsNavigation=segmentIndex(navigation);
  function nearest(p){
    const cx=clamp(Math.floor(p.x*2+64),0,cols-1),cz=clamp(Math.floor(p.z*2+100),0,rows-1);
    const center=cx+cz*cols;
    if(free[center])return center;
    let best=-1,score=Infinity;
    // Most blocked endpoints are one cell away from a free one. Double
    // the search area until no point outside can beat the current best.
    for(let r=1;r<2*Math.max(cols,rows);r*=2){
      const left=Math.max(0,cx-r),right=Math.min(cols-1,cx+r);
      for(let j=Math.max(0,cz-r);j<=Math.min(rows-1,cz+r);j++){
        for(let i=j*cols+left;i<=j*cols+right;i++)if(free[i]){
          const {x,z}=cell(i),cost=(p.x-x)**2+(p.z-z)**2;
          if(cost<score||cost===score&&i<best){score=cost;best=i;}
        }
      }
      if(score<(r*.5+.25)**2&&p.x>=-32&&p.x<=32&&p.z>=-50&&p.z<=34)break;
    }
    return best;
  }
  function path(a,b,g,precise=false) {
    const start=nearest(a),finish=nearest(b);
    const gates=g?barriers.filter((_,i)=>locked(g,i)):[];
    const obstructed=(from,to,pad)=>hitsNavigation(from,to,pad)||gates.some(o=>hit(from,to,o,pad));
    prev.fill(-1);
    queue[0]=start;prev[start]=start;
    let tail=1;
    function visit(n,next){
      if(free[next]&&prev[next]===-1&&(!g||!gateAt[next]||!locked(g,gateAt[next]-1))){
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
    // When recovering from an obstructed corner, rejoin the path at the
    // centre of a reachable cell instead of cutting across the first turn.
    const anchor=cell(start);
    if(precise&&dist(a,anchor)>.045&&!obstructed(a,anchor,.27))pts.unshift(anchor);
    const out=[];
    let from=a;
    for(let i=0;i<pts.length;){
      let j=pts.length-1;
      while(j>i&&obstructed(from,pts[j],.31))j--;
      if(i===0&&j===0&&dist(from,anchor)>.045&&obstructed(from,pts[j],.27)&&
        !obstructed(from,anchor,.27))out.push(anchor);
      from=pts[j];out.push(from);i=j+1;
    }
    return out;
  }

  // Distances are in metres, all time values in seconds. The host simulates
  // the same rules as solo. Only the result of a random choice crosses the wire.
  const levels=[
    {title:'Лёгкий',capacity:7,cells:3,patrol:1.30,hunt:2.1,final:4.3,hearing:.75,charge:240,save:45,black:[240,360]},
    {title:'Обычный',capacity:5,cells:2,patrol:1.55,hunt:2.45,final:4.7,hearing:1,charge:180,save:35,black:[120,240]},
    {title:'Сложный',capacity:4,cells:2,patrol:1.85,hunt:2.95,final:5.15,hearing:1.25,charge:120,save:30,black:[90,120],rush:6,duration:1,cool:30},
    {title:'Кошмар',capacity:3,cells:1,patrol:2.10,hunt:3.5,final:6,hearing:1.5,charge:90,save:25,black:[60,90],rush:7,duration:1.5,cool:20}
  ];
  const photosAt=Array.from({length:7},(_,i)=>({x:22.5+1.3*i,z:-48.9}));
  const pack={x:0,z:-45},radio={x:16.5,z:-47.6},breaker={x:-23.55,z:16.98};
  // The wearable satchel is separate from the story prop on the stage.
  const satchelSpots=[
    [-25.85,3.62,2.4],[-23.9,-12.56,.46],[7.49,-12.79,-.56],[15.4,1.9,-1.7],
    [17.95,13.4,-1.35],[-6.1,-43.98,1.03],[24.95,-40.2,2.84],[28.65,8.48,-1.42]
  ].map(([x,z,turn])=>({x,z,turn}));
  const guardKey={x:-5.62,z:13.33};
  // The pig sits on the blanket of the east cot in the infirmary. Each
  // player discovers it separately, including in a shared room.
  const pig={x:-21.81,y:.786,z:-46.34,turn:-1.09,voiceAt:.49,ready:6.5,cooldown:.42};
  const mirrors=[-16,-26,0].map(x=>({x,z:-49.7}));
  const clueSpots=[
    [[-21.5,-5.45],[-8.5,-5.45],[7,-49.7]],
    [[22.8,.4],[27.2,14.4],[5.98,-10.98]],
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
  site(-15,15.1,.8455,3,'tray',Math.PI);site(-11.9,15.1,.8455,3,'drawer',Math.PI);
  site(-4.65,13.42,.846,3,'drawer',Math.PI);
  for(const rack of props.filter(o=>o.type==='coats'))site(rack.x,rack.front,1.04,3,'pocket',Math.PI);
  for(const x of [22.47,29.3])for(const z of [12.5,16.28])site(x+(x<25?1.64:-1.64),z,0,3);
  site(-5,-49,0,4);site(4,-49,0,4,'tray');site(18,-43,0,4,'drawer');site(-17,30,0,4);site(21,30,0,4,'tray');
  const cellBoost=75;
  function roster(d,size){
    const ravils=[[1,2,2,2,2],[2,2,3,3,3],[1,1,2,2,2],[2,2,2,3,3]][d][clamp(size,1,5)-1];
    return {ravils,zasvet:d>=2};
  }
  const jumpDuration=.53;
  const jumpHeight=remaining=>{
    const f=clamp(remaining/jumpDuration,0,1);
    return 4*.52*f*(1-f);
  };
  const spawn=[[-16,0],[9,.3],[23,.5],[8,-9.6],[-21.5,-12],[-7,-9.6],[-30,-14],[30,-15],[0,-16]];
  const otherSpawns=[[0,-36],[26,-36],[-26,-36],[-10,-48],[10,-48],[-30,8],[30,8]];
  const route=[[-30,-16],[-30,8],[0,8],[30,8],[30,-16],[26,-36],[10,-36],[10,-48],[-10,-48],[-10,-36],[-26,-36],[-26,-16],[0,-16],[0,1],[12,.5],[28,.5],[30,-16]];
  function stage(g){
    // Dropping and reclaiming a fuse must never undo a wave or restart a blackout.
    return g.count+g.looseFuses;
  }
  function blackoutDelay(d,rng=Math.random){
    const [a,b]=levels[d].black;return a+rng()*(b-a);
  }
  function newPlayer(id,name,color){
    return {id,name,color,x:(color-2)*.82,z:15.15,yaw:0,pitch:-.09,stamina:100,energy:100,
      torch:true,hidden:-1,cam:-1,hp:'up',bleed:0,safe:0,run:false,crouch:false,jump:0,jumpNo:0,
      moving:0,lean:0,inventory:[],equipped:null,
      tired:false,steps:0,found:0,saves:0,read:[],last:0,ack:0,
      known:[],held:0,restore:0,voice:0,voiceUntil:0,skip:false};
  }
  function makeEnemy(x,z,home,zasvet,time=0){
    if(zasvet)return {x,z,phase:'patrol',since:time,yaw:0,target:null,home,
      rest:0,repath:0,route:[],state:'patrol',ceiling:0};
    return {x,z,route:[],state:'patrol',target:null,goal:null,seen:0,repath:0,
      rest:0,home,mode:0,smile:0,noise:null,inspect:null,
      warning:0,dash:0,dashAt:time+3,nextTactic:time+4,quiet:0};
  }
  function start(members,rng=Math.random,settings={},now=Date.now()){
    const d=Number.isInteger(settings.d)&&levels[settings.d]?settings.d:1;
    const groups=[0,1,2,3,4];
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
    for(const group of shuffle(groups)){
      place(select(pool.filter(i=>sites[i].group===group&&sites[i].caseType!=='pocket')),'fuse');
    }
    const left=shuffle(pool.filter(i=>!items.some(o=>o.site===i)));
    for(const group of groups)place(left.splice(left.findIndex(i=>sites[i].group===group),1)[0],'cell');
    for(const i of left.slice(0,2+members.length))place(i,'cell');
    const codeSlots=shuffle([0,1,2,3]);
    const usedRooms=new Set();
    const clues=clueSpots.map((spots,kind)=>{
      const [x,z]=select(spots.filter(([x,z])=>!usedRooms.has(zone({x,z}))));
      usedRooms.add(zone({x,z}));
      const clue={x,z,kind,slot:codeSlots[kind]};
      if(kind===1)clue.y=props.find(o=>o.type==='dining'&&inside(clue,o))?.top??floorY(clue);
      return clue;
    });
    const g={elapsed:0,items,opened:{},open:doors.map(d=>d.open),swings:{},count:0,power:false,end:'',events:[],seq:0,
      players:members.map(p=>newPlayer(p.id,p.name,p.color)),picked:[],ghost:null,
      stalls:stalls.map(()=>({open:false,at:-1,flush:-10})),
      drops:[],falls:[],looseFuses:0,
      ball:{x:hoop.x-.62,y:ballRadius,z:hoop.z+1.27},baskets:0,
      d,needed:groups.length,intro:settings.intro?30:0,photos:[],secret:false,lightsOff:false,lightsAt:blackoutDelay(d,rng),
      flickerAt:6+rng()*6,oddAt:18+rng()*16,hasKey:false,clues,found:[],unlocked:false,
      code:codeSlots.map(()=>Math.floor(rng()*10)).join(''),sequence:shuffle(['1','2','3']).join(''),sequenceRead:false,
      enemies:[]};
    const home=Math.floor(rng()*route.length);
    if(g.players.length===1)g.players[0].x=0;
    if(settings.locks===true){
      g.locks={tools:lockTools.map(()=>false),open:lockGates.map(()=>false)};
      for(const i of lockDoors)g.open[i]=false;
    }
    const legal=([x,z])=>!overlap({x,z},.32)&&!doorPanels(g).some(o=>inside({x,z},o,.32))&&
      (!g.locks||!lockTools.some(q=>q.room===zone({x,z})))&&
      g.players.every(p=>dist(p,{x,z})>=15&&blocked(p,{x,z},g));
    const first=select(spawn.filter(legal));
    g.satchel={...select(satchelSpots),owner:null};
    const available=spawn.concat(otherSpawns,[[26,30],[-29,30],[0,30]]).filter(q=>!(g.locks&&q[1]>18)&&legal(q));
    const {ravils,zasvet}=roster(d,members.length);
    for(let i=0;i<ravils+Number(zasvet);i++){
      const spots=available.filter(([x,z])=>g.enemies.every(m=>dist(m,{x,z})>=15));
      const region=spots.filter(([,z])=>i===1?z<-32:z>18);
      const [x,z]=i===0?first:select(i<ravils&&region.length?region:spots);
      if(i===ravils){
        g.zasvet=makeEnemy(x,z,home%route.length,true);
        break;
      }
      g.enemies.push(makeEnemy(x,z,i===1?5+home%6:i===2?route.length-1:home%5,false));
    }
    hunt.init(g);
    if(settings.mayhem===true&&holiday(now))combat.start(g,rng);
    return g;
  }
  function emit(g,type,at,id,value){
    g.events.push({s:++g.seq,type,x:at.x,z:at.z,id,value});
    if(g.events.length>20)g.events.shift();
  }
  function hear(g,m,point,memory){
    if(m.respawnAt)return;
    m.noise={x:point.x,z:point.z,until:g.elapsed+memory};
  }
  function attract(g,point,range,lock=false){
    for(const m of g.enemies){
      const d=dist(m,point);
      if(d<range)hear(g,m,point,lock?Math.max(7,3+1.25*d/levels[g.d].patrol):7);
    }
  }
  const pursuing=m=>m.state==='chase'||m.target!=null||m.seen>0;
  // A throw can outlast a chase. Remember which hunters were already in pursuit
  // at launch, without suppressing the noise for the others.
  const ignoreMask=g=>g.enemies.reduce((bits,m,i)=>pursuing(m)?bits|(1<<i):bits,0);
  function distract(g,point,range,ignore=0,muffle=false){
    const d=levels[g.d];
    g.enemies.forEach((m,i)=>{
      if((ignore&(1<<i))||pursuing(m))return;
      const distance=dist(m,point);
      if(distance>=range*d.hearing*(muffle&&blocked(m,point,g)?.5:1))return;
      if(g.hunt&&(point.thrown||point===g.ball)&&hunt.doubt(g,m,point))return;
      hear(g,m,point,Math.max(7,2+distance/d.patrol));
    });
  }
  function talk(g,p,volume){
    p.voice=g.intro||g.end||!['up','down'].includes(p.hp)?0:[1,2,3].includes(volume)?volume:0;
    p.voiceUntil=p.voice?g.elapsed+.85:0;
  }
  function lockerFront(index){
    const b=lockers[index];
    return {x:b.x,z:b.z+b.front*.94};
  }
  function listen(g,m){
    let loudest=0,source=null,at;
    for(const p of g.players){
      if(!p.voice||p.voiceUntil<g.elapsed||!['up','down'].includes(p.hp))continue;
      const point=p.hidden>=0?lockerFront(p.hidden):p;
      const range=[0,4,12,24][p.voice]*levels[g.d].hearing*(blocked(m,point,g)?.5:1)*(p.hidden>=0?.55:1);
      const volume=range-dist(m,point);
      if(volume>loudest){loudest=volume;source=p;at=point;}
    }
    if(!source)return;
    hear(g,m,at,7);
    if(source.hidden>=0&&!m.inspect?.seen){
      if(m.inspect?.index===source.hidden){
        if(m.inspect.wait>0&&g.elapsed-m.inspect.started>.6)m.inspect.force=true;
      }else if(!m.inspect)m.inspect={index:source.hidden,heard:true,wait:0};
    }
  }
  // Only the upper body moves. Clip the entire shoulder-to-eye segment so a
  // turn of the mouse or a closing leaf cannot put the camera behind a wall.
  const leanReach=.64;
  function nearCover(g,p){
    return handsFree(p)&&!p.jump&&!p.shove&&
      (besideCover(p,.91)||doorPanels(g).some(o=>inside(p,o,.91)));
  }
  function safeLean(g,p,offset){
    if(!offset||!nearCover(g,p))return 0;
    const dx=Math.cos(p.yaw),dz=-Math.sin(p.yaw),panels=doorPanels(g);
    for(let i=8;i>0;i--){
      const d=Math.sign(offset)*Math.min(Math.abs(offset),leanReach*i/8);
      if(i<8&&Math.abs(offset)<=leanReach*i/8)continue;
      const q={x:p.x+d*dx,z:p.z+d*dz};
      if(onMap(q)&&!hitsVision(p,q,.16)&&!panes.some(o=>hit(p,q,o,.16))&&
         !panels.some(o=>hit(p,q,o,.16)))return d;
    }
    return 0;
  }
  // Choose once on middle-click. Looking around must not swap the shoulder.
  function peekSide(g,p){
    if(!nearCover(g,p))return 0;
    const dx=Math.cos(p.yaw),dz=-Math.sin(p.yaw);
    const obstacles=vision.concat(doorPanels(g));
    function score(side){
      const offset=safeLean(g,p,side*leanReach);
      if(!offset)return 0;
      const eye={x:p.x+offset*dx,z:p.z+offset*dz};
      let open=Math.abs(offset);
      for(const range of [.6,1.3,2.4]){
        const ahead={x:eye.x+range*dz,z:eye.z-range*dx};
        if(obstacles.some(o=>hit(eye,ahead,o,.04)))break;
        open++;
      }
      return open;
    }
    const left=score(-1),right=score(1);
    return left>right?-1:right?1:0;
  }
  function easeLean(g,p,target,dt){
    p.lean=safeLean(g,p,p.lean+clamp(target-p.lean,-3.3*dt,3.3*dt));
  }
  function eyes(g,p,offset=p.lean){
    const lean=safeLean(g,p,offset);
    return {x:p.x+lean*Math.cos(p.yaw),z:p.z-lean*Math.sin(p.yaw),lean};
  }
  // Both ends limit the amount of unconfirmed movement, in seconds.
  const movementWindow=1.5;
  function walk(g,p,input,dt,room=false){
    if(g.mayhem&&p.hp==='dead'&&p.spirit&&!g.end)return combat.spiritWalk(g,p,input,dt);
    if(g.intro||p.hp!=='up'||g.end||p.captive||p.stunUntil>g.elapsed)return;
    if(g.mayhem&&p.riding!=null){
      p.yaw=input[2];p.pitch=clamp(input[3],-1.34,1.34);combat.syncRide(g,p);return;
    }
    p.held=input[6]?g.elapsed+.68:0;
    if(p.hidden>=0||p.cam>=0)return;
    const [f,s,angle,pitch,shift,ctrl,,braced]=input;
    p.yaw=angle;p.pitch=clamp(pitch,-1.34,1.34);
    // At a corner, bracing takes priority even when still pressing W.
    const hold=!!braced&&!!s&&(!f||nearCover(g,p));
    const target=hold?leanReach*Math.sign(s):0;
    // Send a collision-checked pose even with zero walking time left in
    // this packet. Clients animate it at frame rate between replies.
    if(room)p.lean=safeLean(g,p,target);
    else easeLean(g,p,target,dt);
    if(p.lean)p.leanUntil=g.elapsed+(room?1.6:.7);
    if(hold){p.run=false;p.moving=0;p.crouch=!!ctrl;return;}
    const len=Math.hypot(f,s);
    p.crouch=!!ctrl;
    p.run=!!shift&&!p.crouch&&len>0&&!p.tired;
    if(!len&&!p.glide)return;
    const step=(p.run?5.65:p.crouch?1.73:3.42)*dt/Math.max(len,1)*(p.gun&&p.weapon==='heavy'?.74:1);
    const dx=(s*Math.cos(angle)-f*Math.sin(angle))*step;
    const dz=(-f*Math.cos(angle)-s*Math.sin(angle))*step;
    if(g.mayhem){
      combat.ice(g,p,dx,dz,dt);
      const q=p.pigForm&&combat.rider(g,p);
      if(q)combat.syncRide(g,q);
    }
    else movePlayer(g,p,dx,dz);
  }
  function movePlayer(g,p,dx,dz){
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.16));
    function fits(x,z){
      const point={x,z};
      return !overlap(point,.31)&&!doorPanels(g).some(o=>inside(point,o,.31));
    }
    const before={x:p.x,z:p.z};
    for(let i=0;i<n;i++){
      const {x,z}=p;
      if(fits(p.x+dx/n,p.z))p.x+=dx/n;
      if(fits(p.x,p.z+dz/n))p.z+=dz/n;
      const b=g.ball;
      if(!b||b.kickedUntil>g.elapsed||b.y>floorY(p)+.52||p.jump>.12||dist(p,b)>.31+ballRadius)continue;
      const vx=p.x-x,vz=p.z-z,len=Math.hypot(vx,vz);
      if(len<.001||vx*(b.x-x)+vz*(b.z-z)<=0||blocked(p,b,g))continue;
      const speed=p.run?5.4:p.crouch?1.6:3.85;
      Object.assign(b,{moving:true,at:g.elapsed,kickedUntil:g.elapsed+.23,shooter:null,
        vx:speed*vx/len,vz:speed*vz/len,vy:speed*.31,ignore:ignoreMask(g)});
      ballImpact(g,b,speed*.62,'kick');
    }
    const distance=dist(p,before);
    p.steps+=distance;
    if(distance>.001)p.moving=.19;
    if(p.steps-p.last>=(p.run?1.77:1.52)){
      p.last=p.steps;
      const water=p.z>26,grate=p.run&&p.x>23&&p.z<-18&&p.z>-34;
      if(water||grate||p.run)attract(g,p,grate?29:water?(p.crouch?8:21):17);
      if(p.run&&g.zasvet&&g.hunt)hunt.running(g,p);
      if(grate||water)emit(g,water?'splash':'metal',p,p.id);
    }
  }
  function nearbyZone(p){
    if(zone(p)!=='Коридор')return zone(p);
    const near=doors.reduce((a,b)=>dist(p,a)<dist(p,b)?a:b);
    return 'Коридор · '+near.label;
  }
  function isDark(g){
    if(g.effect?.kind==='blackout')return true;
    const dark=!g.power&&(g.lightsOff||stage(g)>=4);
    return g.switchUntil>g.elapsed?!dark:dark;
  }
  function handsFree(p){
    return p.hp==='up'&&p.hidden<0&&p.cam<0&&!p.captive&&!p.stunUntil;
  }
  function pushTarget(g,p){
    if(!handsFree(p)||p.riding!=null||p.pushAt>g.elapsed||g.intro||g.end)return;
    let best,score=1.86;
    for(const q of g.players){
      if(q===p||q.riding===p.id||!handsFree(q)||q.swayUntil>g.elapsed)continue;
      const dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz);
      const dot=-(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw))/Math.max(len,.001);
      if((dot<.72&&len>.18)||len>1.75||len+.4*(1-dot)>score)continue;
      if(!clearSegment(g,p,q,.06))continue;
      best=q;score=len+.4*(1-dot);
    }
    return best;
  }
  function shove(g,p){
    const q=pushTarget(g,p);
    if(!q)return;
    p.pushAt=g.elapsed+1.6;q.swayUntil=g.elapsed+1.2;
    q.shove={at:g.elapsed,x:-Math.sin(p.yaw),z:-Math.cos(p.yaw),side:q.color%2?1:-1};
    emit(g,'push',q,q.id,p.name);
    distract(g,q,10);
  }
  function stumble(p,time){
    return p.shove&&handsFree(p)?Math.sin(Math.PI*clamp((time-p.shove.at)/.54,0,1)):0;
  }
  function equip(p,kind){
    if(p.gun)combat.stow(p);
    p.equipped=kind;
    if(p.pig)p.pig.out=kind==='pig';
    if(p.pig&&!p.pig.out){delete p.pig.inspectAt;delete p.combo;}
  }
  function selectSlot(g,p,slot){
    if(!handsFree(p)||p.pig&&g.elapsed-p.pig.at<pig.ready)return;
    const kind=slots[slot-1];
    if(!kind||!amount(p,kind)){
      if(slot)emit(g,'info',p,p.id,'Слот '+slot+' пуст');
      else equip(p,null);
      return;
    }
    equip(p,p.equipped===kind&&kind!=='prop'?null:kind);
  }
  function selectFind(g,p,key){
    if(!handsFree(p)||p.pig&&g.elapsed-p.pig.at<pig.ready)return;
    const current=p.inventory.findLast(o=>o.kind==='prop');
    if(!current)return;
    let id;
    if(key==='nextFind'||key==='prevFind'){
      const list=carriedFinds(p);
      id=list[(list.indexOf(current)+(key==='nextFind'?1:-1)+list.length)%list.length].id;
    }else id=Number(key.slice(4));
    // The last item of a kind is the one drawn, thrown or put down.
    const i=p.inventory.findIndex(o=>o.kind==='prop'&&o.id===id);
    if(i<0)return;
    p.inventory.push(p.inventory.splice(i,1)[0]);
    equip(p,'prop');
  }
  function takeOne(p,kind){
    const i=p.inventory.findLastIndex(o=>o.kind===kind);
    if(i<0)return null;
    const [item]=p.inventory.splice(i,1);
    if(p.equipped===kind&&!amount(p,kind))equip(p,null);
    return item;
  }
  function deposit(g,kind){
    for(const q of g.players){
      q.inventory=q.inventory.filter(o=>o.kind!==kind);
      if(q.equipped===kind)equip(q,null);
    }
  }
  function refusal(g,p,kind){
    if(!bulky.has(kind))return '';
    const cells=levels[g.d].cells;
    if(kind==='cell'&&amount(p,kind)>=cells)return 'Запас полон · максимум '+cells+(cells===1?' комплект':' комплекта');
    if(kind==='prop'&&amount(p,kind)>=propLimit)return 'Уже есть '+propLimit+' находки · выбери одну на 8 и положи на X';
    if(kind==='pig'&&amount(p,kind))return 'Свинка уже у тебя';
    return loadCount(p)>=capacity(g,p)?'Нет места · Tab — инвентарь, X — положить предмет':'';
  }
  function collect(g,p,item,fromFloor=false){
    const {kind}=item;
    const reason=refusal(g,p,kind);
    if(reason){
      emit(g,'info',p,p.id,reason);
      return false;
    }
    p.inventory.push(item);
    switch(kind){
      case 'fuse':
        if(fromFloor)g.looseFuses--;else p.found++;
        g.count++;emit(g,'fuse',p,p.id,g.count);break;
      case 'photo':
        g.photos.push(item.photo);emit(g,'photo',p,p.id,item.photo);break;
      case 'ball':equip(p,'ball');break;
      case 'pig':
        p.pig??={at:g.elapsed,press:-1,count:0};
        equip(p,'pig');break;
      case 'prop':
        equip(p,'prop');
        if(!p.triedThrow){
          p.triedThrow=true;
          emit(g,'info',p,p.id,'Зажми 8 для выбора. Брось на Q, пока Равиль тебя не заметил.');
        }
        break;
      default:
        emit(g,'slotHint',p,p.id,kind);
    }
    return true;
  }
  const dropTime=.44;
  function dropSpot(g,p){
    const panels=doorPanels(g);
    // Sweep out from the feet, never through an obstacle, even a thin pane.
    // Spread multiple items around the player instead of stacking their meshes.
    for(const radius of [1.13,.63,.35]){
      for(const turn of [0,.48,-.48,.96,-.96,1.44,-1.44,2,-2,2.52,-2.52,Math.PI]){
        const a=p.yaw+turn;
        const q={x:p.x-radius*Math.sin(a),z:p.z-radius*Math.cos(a)};
        if(!onMap(q)||hitsSolid(p,q,.19)||panels.some(b=>hit(p,q,b,.19)))continue;
        if(sites.some(b=>!b.y&&Math.abs(q.x-b.x)<.47&&Math.abs(q.z-b.z)<.38))continue;
        if(g.satchel.owner===null&&dist(q,g.satchel)<.48)continue;
        if(!g.drops.some(o=>dist(o,q)<.405))return q;
      }
    }
    return {x:p.x,z:p.z};
  }
  function dropOne(g,p,kind,thrown=false){
    const item=takeOne(p,kind);
    if(!item)return;
    if(kind==='ball'){launchBall(g,p,thrown);return;}
    if(kind==='fuse'){g.count--;g.looseFuses++;}
    if(kind==='photo')g.photos.splice(g.photos.indexOf(item.photo),1);
    const point=thrown?{x:p.x,z:p.z}:dropSpot(g,p);
    const o={...point,item,at:g.elapsed,yaw:p.yaw,fromX:p.x,fromZ:p.z,ignore:ignoreMask(g)};
    if(thrown){
      o.thrown=true;
      const angle=clamp(p.pitch+.32,-1.34,1.43),speed=8.75*Math.cos(angle);
      o.air={y:eyeY(p)-.22,vx:-Math.sin(p.yaw)*speed,vz:-Math.cos(p.yaw)*speed,vy:8.75*Math.sin(angle)};
      p.thrown=g.elapsed;
    }
    g.drops.push(o);
  }
  function removeSatchel(g,p){
    if(!hasSatchel(g,p))return;
    if(loadCount(p)>levels[g.d].capacity){
      emit(g,'info',p,p.id,'Чтобы снять ранец, оставь не больше '+levels[g.d].capacity+' вещей');
      return;
    }
    Object.assign(g.satchel,dropSpot(g,p),{owner:null,turn:p.yaw});
  }
  function spill(g,p){
    if(g.mayhem)combat.release(g,p);
    while(p.inventory.length)dropOne(g,p,p.inventory.at(-1).kind);
    removeSatchel(g,p);
  }

  // There is one basketball per room. It lives either here or in exactly
  // one inventory. Throws, rebounds and scores run on the room clock.
  const gravity=9.81;
  const eyeY=p=>floorY(p)+(p.riding!=null?1.985:p.crouch?1.05:1.595)+jumpHeight(p.jump);
  function aimingAtHoop(p){
    const range=dist(p,hoop);
    if(p.z<hoop.z+.6||range<1.05||range>6)return false;
    const dx=hoop.x-p.x,dz=hoop.z-p.z,dy=hoop.y-eyeY(p);
    const along=-dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw);
    const across=dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw);
    const vertical=dy*Math.cos(p.pitch)-along*Math.sin(p.pitch);
    return along>0&&Math.hypot(across,vertical)<hoop.r+.045;
  }
  function launchBall(g,p,shoot){
    const sx=-Math.sin(p.yaw),sz=-Math.cos(p.yaw);
    const b=g.ball={x:p.x,y:eyeY(p)-(shoot?.12:.36),z:p.z,at:g.elapsed,
      moving:true,shooter:shoot?p.id:null,ignore:ignoreMask(g)};
    // Keep the release on this side of even a thin door.
    const hand={x:p.x+.42*sx+.12*sz,z:p.z+.42*sz-.12*sx};
    if(!hitsSolid(p,hand,ballRadius)&&!doorPanels(g).some(o=>hit(p,hand,o,ballRadius))){
      b.x=hand.x;b.z=hand.z;
    }
    if(shoot&&aimingAtHoop(p)){
      // Choose a release speed for a soft arc below the gym ceiling.
      // Once released, the ball has no steering or guaranteed score.
      const apex=3.155;
      b.vy=Math.sqrt(2*gravity*(apex-b.y));
      const flight=b.vy/gravity+Math.sqrt(2*(apex-hoop.y)/gravity);
      b.vx=(hoop.x-b.x)/flight;b.vz=(hoop.z-b.z)/flight;
    }else{
      const angle=clamp(.24+p.pitch,-1.3,1.52);
      const speed=shoot?7.65*Math.cos(angle):.68;
      b.vx=sx*speed;b.vz=sz*speed;b.vy=shoot?7.65*Math.sin(angle):0;
    }
  }
  function ballImpact(g,b,speed,kind){
    if(speed<.87||b.soundAt>g.elapsed)return;
    b.soundAt=g.elapsed+.07;
    emit(g,'bounce',b,null,{kind,strength:Math.min(1,speed/5)});
    const radius=kind==='rim'?24:Math.min(19,3+2.6*speed);
    distract(g,b,radius,b.ignore);
  }
  function rebound(g,b,nx,ny,nz,elasticity,kind){
    const incoming=-(nx*b.vx+ny*b.vy+nz*b.vz);
    if(incoming<=0)return;
    const impulse=incoming*(1+elasticity);
    b.vx+=impulse*nx;b.vy+=impulse*ny;b.vz+=impulse*nz;
    ballImpact(g,b,incoming,kind);
  }
  function ballBox(g,b,o,prevY){
    if(o===hoopMount||!inside(b,o,ballRadius))return;
    const board=o===hoop.board;
    if(board&&(b.y<o.y-o.h/2-ballRadius||b.y>o.y+o.h/2+ballRadius))return;
    if(o.top!==undefined&&prevY>=o.top+ballRadius-.0001){
      // Furniture can be approached from above as well as from the side.
      if(inside(b,o))b.floor=Math.max(b.floor,o.top);
      return;
    }
    const dx=b.x-o.x,dz=b.z-o.z;
    const px=o.w*.5+ballRadius-Math.abs(dx),pz=o.d*.5+ballRadius-Math.abs(dz);
    const nx=px<pz?Math.sign(dx)||1:0,nz=nx?0:Math.sign(dz)||1;
    b.x+=nx*px;b.z+=nz*pz;
    rebound(g,b,nx,0,nz,board?.7:.59,board?'board':'wall');
  }
  function rimContact(g,b,x,y,z){
    const gap=ballRadius+hoop.tube,dy=b.y-hoop.y;
    if(Math.abs(dy)>gap)return;
    const dx=b.x-hoop.x,dz=b.z-hoop.z,rho=Math.hypot(dx,dz);
    // Closest point on the circular steel tube, including its inner edge.
    const d=Math.hypot(rho-hoop.r,dy);
    if(d<gap&&d>0){
      const scale=(rho-hoop.r)/(rho*d);
      const nx=dx*scale,ny=dy/d,nz=dz*scale;
      b.x+=nx*(gap-d);b.y+=ny*(gap-d);b.z+=nz*(gap-d);
      rebound(g,b,nx,ny,nz,.62,'rim');
    }
    if(b.shooter==null||y<=hoop.y||b.y>hoop.y||b.vy>=0)return;
    const t=(y-hoop.y)/(y-b.y);
    if(Math.hypot(x+t*(b.x-x)-hoop.x,z+t*(b.z-z)-hoop.z)>hoop.r-gap)return;
    g.lastBasket=g.elapsed;
    emit(g,'basket',hoop,b.shooter,++g.baskets);
    // The hanging net brakes a made shot. A rebound cannot score twice.
    b.shooter=null;b.vx*=.08;b.vz*=.08;b.vy*=.65;
    distract(g,hoop,9,b.ignore);
  }
  function stepBall(g,dt){
    const b=g.ball;
    if(!b?.moving)return;
    const panels=doorPanels(g);
    // Integrate in short steps so a fast throw cannot skip the rim or a door.
    const n=Math.ceil(dt*120),h=dt/n;
    for(let i=0;i<n;i++){
      const {x,y,z}=b;
      b.x+=b.vx*h;b.z+=b.vz*h;b.y+=(b.vy-gravity*h*.5)*h;b.vy-=gravity*h;
      b.floor=groundY(b);
      const ceiling=floorY(b)+3.41-ballRadius;
      if(b.y>ceiling){
        b.y=ceiling;rebound(g,b,0,-1,0,.54,'wall');
      }
      for(const o of solid)ballBox(g,b,o,y);
      for(const o of panels)ballBox(g,b,o,y);
      ballBox(g,b,hoop.board,y);
      rimContact(g,b,x,y,z);
      if(b.y>b.floor+ballRadius)continue;
      b.y=b.floor+ballRadius;
      const bounce=b.vy<-.87;
      if(bounce)rebound(g,b,0,1,0,.73,'floor');
      else b.vy=0;
      const roll=Math.hypot(b.vx,b.vz);
      const loss=bounce?.77:Math.max(0,1-1.6*h/Math.max(roll,.001));
      b.vx*=loss;b.vz*=loss;
      if(!bounce&&roll<.03){b.vx=b.vz=0;b.moving=false;break;}
    }
  }
  function ballAt(g,delay){
    if(!g.ball?.moving||delay<=0)return g.ball;
    // Extrapolate between network packets on a copy. No speculative basket,
    // sound or change of AI target is allowed back into the real round.
    const sample={...g,ball:{...g.ball},events:[],enemies:[]};
    stepBall(sample,Math.min(.12,delay));
    return sample.ball;
  }
  function itemImpact(g,o){
    const {kind,id}=o.item;
    const sound=kind==='prop'?finds[id].type:kind;
    const range=treasures[sound]?.[1]??({photo:5,pig:9,cutter:28,cell:17,fuse:19}[kind]||16);
    emit(g,'drop',o,null,sound);
    distract(g,o,o.thrown?range:Math.min(range*.55,kind==='cutter'?17:9),o.ignore);
  }
  function fly(g,o,dt){
    const b=o.air,steps=Math.ceil(dt*60),h=dt/steps,panels=doorPanels(g);
    for(let i=0;i<steps;i++){
      const next={x:o.x+b.vx*h,z:o.z+b.vz*h};
      // Stop on the near side of a wall. Even the smallest key must be recoverable.
      if((b.vx||b.vz)&&(!onMap(next)||hitsSolid(o,next,.22)||panels.some(q=>hit(o,next,q,.22)))){
        b.vx=b.vz=0;b.vy=Math.min(b.vy,0);
      }else Object.assign(o,next);
      b.y+=(b.vy-gravity*h*.5)*h;b.vy-=gravity*h;
      if(b.y>floorY(o)+3.19){b.y=floorY(o)+3.19;b.vy=-Math.abs(b.vy)*.28;}
      if(b.y>groundY(o)+.07)continue;
      delete o.air;
      o.landed=g.elapsed;
      itemImpact(g,o);break;
    }
  }
  function impacts(g,prev){
    // A single simulation event feeds both spatial audio and the AI, even if a
    // client cannot see the door or several frames arrive in one server tick.
    const lands=t=>prev<t&&t<=g.elapsed;
    g.falls.forEach((f,i)=>{
      if(!f||!lands(f.at+fallTime(i,f)))return;
      emit(g,'lockImpact',f,null,i);
      // Remember a loud lock long enough to cross the corridor at patrol speed.
      // Seeing a player or hearing something new can still interrupt the search.
      const d=levels[g.d];
      attract(g,f,28*d.hearing,true);
    });
    for(const o of g.drops){
      if(o.air)fly(g,o,g.elapsed-prev);
      else if(!o.thrown&&lands(o.at+dropTime))itemImpact(g,o);
    }
  }
  function seesPig(g,p){
    if(!handsFree(p)||dist(p,pig)>2.35)return false;
    const dx=pig.x-p.x,dz=pig.z-p.z,dy=pig.y-(p.crouch?1.05:1.595)-jumpHeight(p.jump);
    const facing=dy*Math.sin(p.pitch)-(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw))*Math.cos(p.pitch);
    return facing>.943*Math.hypot(dx,dy,dz)&&!blocked(p,pig,g);
  }
  function discoverPig(g,p,dt){
    if(p.pig)return;
    if(!seesPig(g,p)){delete p.pigFocus;delete p.pigFull;return;}
    p.pigFocus=(p.pigFocus||0)+dt;
    if(p.pigFocus<.25)return;
    if(p.pigFull&&refusal(g,p,'pig'))return;
    delete p.pigFocus;
    if(!collect(g,p,{kind:'pig'}))p.pigFull=true;
    else delete p.pigFull;
  }
  function usePig(g,p,key){
    const toy=p.pig;
    if(!toy||!amount(p,'pig')||!handsFree(p)||g.elapsed-toy.at<pig.ready)return;
    if(key==='pocket'){selectSlot(g,p,slotFor('pig'));return;}
    if(key==='inspect'){
      if(toy.out&&!(g.elapsed-toy.inspectAt<4.2))toy.inspectAt=g.elapsed;
      return;
    }
    if(!toy.out||g.elapsed-toy.press<pig.cooldown)return;
    toy.press=g.elapsed;
    emit(g,'squeak',p,p.id,toy.count++%3);
    if(g.mayhem)combat.squeeze(g,p);
    // Only the deliberate squeak makes noise, never the automatic inspection.
    distract(g,p,10,0,true);
  }
  function prompt(g,p){
    if(!p||g.intro||g.end||p.captive||p.stunUntil>g.elapsed||p.hp!=='up'||g.mayhem&&combat.held(g,p))return null;
    if(p.riding!=null)return {kind:'dismount',label:'Спрыгнуть · или Пробел'};
    if(p.hidden>=0)return {kind:'leave',label:'Выйти из шкафа'};
    if(p.cam>=0)return {kind:'leave',label:'Отойти от монитора'};
    let best=null,score=Infinity;
    function near(point,kind,index,label,range=2.15){
      const len=dist(p,point);
      if(len>range)return;
      const aim=-((point.x-p.x)*Math.sin(p.yaw)+(point.z-p.z)*Math.cos(p.yaw))/Math.max(.001,len);
      if(aim<.15&&len>1.17)return;
      const pickup=['take','open','photo','clue','key','tool','pickup','note','ball','find','flush','stall','satchel','ammo','weapon','gift'].includes(kind);
      if(pickup&&len>.42&&aim<.7)return;
      if(walls.some(o=>hit(p,point,o))||panes.some(o=>hit(p,point,o))||
        doorPanels(g).some(o=>o!==point&&doors[o.index]!==point&&!(kind==='stall'&&o.stall===index)&&hit(p,point,o)))return;
      if(kind==='revive'&&blocked(p,point,g))return;
      if(pickup&&props.some(o=>o.tall&&!inside(point,o,.04)&&hit(p,point,o)))return;
      let value=len-1.6*aim;
      if(kind==='find'||kind==='satchel'){
        const height=kind==='satchel'?groundY(point)+.23:point.y+.09;
        const error=Math.abs(p.pitch-Math.atan2(height-eyeY(p),len));
        if(error>.68||p.pitch>-.18)return;
        value+=error*2-.5;
      }else if(kind==='flush'){
        if(aim<.4)return;
        value-=.6;
      }else if(kind==='ball'){
        const height=point.y-eyeY(p);
        if(height>.6||height< -2.04)return;
        value+=Math.abs(p.pitch-Math.atan2(height,len))-.58;
      }else if(kind==='pickup'){
        // Aiming down lets a player choose one item out of a pile, while
        // looking up still operates a door behind the dropped item.
        const height=floorY(p)+(p.crouch?1.05:1.595)-groundY(point);
        const error=Math.abs(p.pitch+Math.atan2(height,len));
        value=2.8*(1-aim)+2*error-2.45+clamp((p.pitch+.68)*9,0,2.1);
      }else if(kind==='take'||kind==='open'){
        value+=1-aim;
      }
      else if(kind==='door'&&g.open[index])value+=.43;
      else if(kind==='revive')value-=4;
      else if(kind==='mount')value-=1.1;
      else if(kind==='note'){
        // The guard's memo, the screens and the drawer share the same desk.
        // Favour a page under the reticle without stealing the other actions.
        value+=p.pitch<-.32?2*(1-aim)-.43:point.support.type==='monitor'?1.1:.24;
      }
      const itemKind=kind==='pickup'?point.item.kind:kind==='find'?'prop':kind==='ball'?'ball':
        kind==='take'||kind==='tool'?point.kind:null;
      const reason=itemKind&&refusal(g,p,itemKind);
      if(reason){value+=3;label=reason;}
      if(value<score){score=value;best={kind,index,label};}
    }
    if(g.mayhem)g.crates.forEach(({site,ready},i)=>{
      if(ready<=g.elapsed&&p.spare<combat.reserve)near(combat.sites[site],'ammo',i,'Взять патроны · +'+Math.min(30,combat.reserve-p.spare),1.85);
    });
    if(g.mayhem)combat.offer(g,p,near);
    g.players.forEach((q,i)=>{if(q.hp==='down')near(q,'revive',i,'Помочь · '+q.name,2.4)});
    if(g.satchel.owner===null)near(g.satchel,'satchel',0,'Надеть школьный ранец · +2 места',1.88);
    if(!(p.pig&&g.elapsed-p.pig.at<pig.ready))finds.forEach((o,i)=>{
      if(!g.picked[i])near(o,'find',i,'Взять · '+treasures[o.type][0],1.92);
    });
    stalls.forEach((s,i)=>{
      if(dist(p,s)>2.7)return;
      const st=g.stalls[i];
      if(g.elapsed-st.at>=.35){
        const label=st.open?'Закрыть кабинку':'Открыть кабинку';
        near(s,'stall',i,label,1.98);
        if(st.open)near(stallPanel(g,i),'stall',i,label,1.48);
      }
      if((p.x-s.x)*s.side<.02&&Math.abs(p.z-s.z)<.87)
        near(s.bowl,'flush',i,st.flush+4>g.elapsed?'Бачок наполняется…':'Смыть воду',1.64);
    });
    if(g.ball&&(!g.ball.moving||g.elapsed-g.ball.at>=.28)&&!(p.pig&&g.elapsed-p.pig.at<pig.ready))
      near(g.ball,'ball',0,g.ball.moving?'Поймать мяч':'Взять баскетбольный мяч',1.98);
    sites.forEach((s,i)=>{
      if(s.caseType!=='tray'&&g.opened[i]===undefined)
        near(s,'open',i,({box:'Открыть ящик',drawer:'Выдвинуть ящик',pocket:'Проверить карман'})[s.caseType],1.75);
    });
    g.items.forEach((o,i)=>{
      if(o.taken||sites[o.site].caseType!=='tray'&&g.opened[o.site]===undefined)return;
      near(o,'take',i,o.kind==='fuse'?'Взять предохранитель':'Забрать батарейки',1.8);
    });
    g.drops.forEach((o,i)=>{
      if(o.air||!o.thrown&&g.elapsed<o.at+dropTime)return;
      near(o,'pickup',i,'Поднять · '+itemTitle(o.item),1.85);
    });
    notes.forEach((o,i)=>near(o,'note',i,'Прочитать · '+o.title,1.66));
    photosAt.forEach((pt,i)=>{if(photoAvailable(g,i))near(pt,'photo',i,'Взять фотографию',2);});
    near(pack,'pack',0,g.photos.length===7&&!g.secret?'Вернуть снимки в рюкзак':'Осмотреть рюкзак');
    near(radio,'radio',0,'Громкоговоритель · '+(g.speaker?'спортзал':'библиотека'),2.6);
    if(!g.hasKey)near(guardKey,'key',0,'Взять ключ от охраны',1.8);
    for(const [i,o] of g.clues.entries()){
      if(o.kind===3&&(o.x===radio.x||o.x===terminal.x))continue;
      near(o,'clue',i,['Осветить надпись','Перевернуть снимок','Заглянуть в зеркало','Просмотреть запись'][o.kind],2.65);
    }
    if(g.lightsOff&&stage(g)<4&&!g.power)near(breaker,'light',0,'Удерживать · Освещение',2.45);
    near(control,'panel',0,panelLabel(g),2.45);
    near(exit,'exit',0,g.power?'Выбежать из школы':'Выход заперт',2.4);
    near(terminal,'monitor',0,'Камеры наблюдения',2.5);
    lockers.forEach((o,i)=>lockerAngle(g,i)<.03&&near(o,'hide',i,'Спрятаться в шкафу',1.95));
    if(g.locks)lockPrompts(g,p,near);
    doors.forEach((d,i)=>{
      if(g.broken?.[i]!=null)return;
      const gate=doorGate[i];
      const action=locked(g,gate)?(inHand(p,required(gate))?'Отпереть':'Заперто'):g.open[i]?'Закрыть':'Открыть';
      near(d,'door',i,action+' · '+d.label);
    });
    return best;
  }
  // Every team has the same objectives. Gathering can happen in any order.
  function goal(g){
    if(g.power)return 'exit';
    if(locked(g,guardGate))return g.hasKey?'door':'key';
    if(!g.sequenceRead)return 'monitor';
    if(g.found.length<g.clues.length)return 'digits';
    if(g.count<g.needed)return 'fuses';
    return g.unlocked?'switches':'code';
  }
  function panelLabel(g){
    switch(goal(g)){
      case 'exit':return 'Питание включено';
      case 'key':case 'door':return 'Сначала открой дверь охраны';
      case 'monitor':return 'Проверь порядок тумблеров на мониторе охраны';
      case 'digits':return 'Найдено цифр · '+g.found.length+' / '+g.clues.length;
      case 'fuses':return 'Предохранители · '+g.count+' / '+g.needed;
      case 'switches':return 'Ввести порядок тумблеров';
      case 'code':return 'Ввести код';
    }
  }
  function photoAvailable(g,i){
    return !g.photos.includes(i)&&!g.drops.some(o=>o.item.photo===i);
  }
  function cutLights(g,point){
    if(!g.lightsOff)emit(g,'out',point);
    g.lightsOff=true;g.flicker=null;g.lightsAt=0;
    for(const q of g.players)q.restore=0;
  }
  function alertPanel(g,actor){
    if(g.power)return;
    hunt.panel(g,actor);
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
    const eye=p.lean?eyes(g,p):p,len=dist(eye,point);
    return p.hp==='up'&&p.hidden<0&&p.cam<0&&len<14&&
      -((point.x-eye.x)*Math.sin(p.yaw)+(point.z-eye.z)*Math.cos(p.yaw))>len*.945&&
      Math.abs(p.pitch)<.57&&!blocked(eye,point,g);
  }
  function canSee(g,m,p){
    if(m.respawnAt)return false;
    if(p.hp!=='up'||p.hidden>=0||p.safe>0||p.captive||p.stunUntil>g.elapsed)return false;
    const range=p.crouch&&!p.torch?5:g.power?(p.torch?20:16):12+stage(g)*3;
    const visible=q=>dist(m,q)<range&&!blocked(m,q,g);
    return visible(p)||!!p.lean&&visible(eyes(g,p));
  }
  function act(g,p,key,aim) {
    if(g.mayhem&&!g.end&&p?.hp==='dead')return combat.trick(g,p,key);
    if(g.end||!p||p.hp!=='up'||p.captive||p.stunUntil>g.elapsed)return;
    if(g.intro){
      if(key==='skip'){p.skip=true;if(g.players.every(q=>q.skip))g.intro=0;}
      return;
    }
    if(g.mayhem){
      if(p.riding!=null&&(key==='jump'||key==='use'||key==='dismount'))return combat.dismount(g,p);
      if(key==='dismount')return combat.detach(g,p);
      if(g.effect?.kind==='blackout'&&(key==='flash'||key==='pulse')){
        if(key==='flash'&&handsFree(p))p.backlight=!p.backlight;
        return;
      }
      if(key==='throw'&&aim?.length===2&&aim.every(n=>Number.isFinite(n)&&Math.abs(n)<100000)){
        p.yaw=aim[0];p.pitch=clamp(aim[1],-1.34,1.34);
      }
      if(combat.handleBomb(g,p,key))return;
    }
    if(g.mayhem&&['gun','reload','fire','burst','cease'].includes(key)){
      combat.action(g,p,key,aim);return;
    }
    if(p.cam>=0&&(key==='west'||key==='east')){
      if(g.broadcastUntil>g.elapsed)return;
      const point=key==='west'?{x:-15,z:0}:{x:10,z:0};
      g.broadcastUntil=g.elapsed+7;
      emit(g,'broadcast',point);distract(g,point,120);
      emit(g,'info',p,p.id,'Объявление · '+zone(point));
      return;
    }
    if(key==='next'&&p.cam>=0){p.cam=(p.cam+1)%5;return;}
    if(key==='ball'){
      if(handsFree(p)&&amount(p,'ball')&&!(p.pig&&g.elapsed-p.pig.at<pig.ready))
        equip(p,p.equipped==='ball'?null:'ball');
      return;
    }
    if(key==='shoot'){
      if(handsFree(p)&&inHand(p,'ball')&&!g.ball){
        takeOne(p,'ball');launchBall(g,p,true);
      }
      return;
    }
    if(/^slot[0-9]$/.test(key)){selectSlot(g,p,+key[4]);return;}
    if(/^find\d{1,2}$/.test(key)||key==='nextFind'||key==='prevFind'){selectFind(g,p,key);return;}
    if(key==='unpack'){
      if(handsFree(p)&&!(p.pig&&g.elapsed-p.pig.at<pig.ready))removeSatchel(g,p);
      return;
    }
    if(key==='push'){shove(g,p);return;}
    if(key==='drop'||key==='throw'){
      if(!handsFree(p)||p.pig&&g.elapsed-p.pig.at<pig.ready)return;
      if(!p.equipped){emit(g,'info',p,p.id,'Сначала выбери предмет · 1–9');return;}
      if(key==='throw')hunt.thrown(g,p);
      dropOne(g,p,p.equipped,key==='throw');return;
    }
    if(key==='squeeze'||key==='pocket'||key==='inspect'){usePig(g,p,key);return;}
    if(key==='flash'){
      if(p.hidden<0)p.torch=!p.torch&&p.energy>0;
      return;
    }
    if(key==='pulse'){
      if(p.cam>=0||p.hidden>=0)return;
      if(p.energy<25||p.pulseReady>g.elapsed){
        emit(g,'info',p,p.id,p.energy<25?'Для вспышки нужен заряд 25%':'Вспышка заряжается');return;
      }
      p.energy-=25;p.pulseReady=g.elapsed+30;p.pulseUntil=g.elapsed+.19;
      if(!p.energy)p.torch=false;
      for(const m of g.enemies)if(!(m.immune>g.elapsed)&&illuminated(g,p,m)){
        m.rest=Math.max(m.rest,1);m.immune=g.elapsed+8;m.warning=0;m.dash=0;
      }
      emit(g,'pulse',p,p.id);
      return;
    }
    if(key==='cell'){
      if(!handsFree(p))return;
      if(p.energy>=99.9||!takeOne(p,'cell')){
        emit(g,'info',p,p.id,amount(p,'cell')?'Заряд полный':'Нет запасных батареек');return;
      }
      p.energy=Math.min(100,p.energy+cellBoost);p.torch=true;emit(g,'cell',p,p.id);return;
    }
    if(key==='jump'&&p.hidden<0&&p.cam<0&&p.jump<=0){
      p.jump=jumpDuration;p.jumpNo++;p.lean=0;attract(g,p,11);return;
    }
    if(key!=='use'&&!/^pin[0-9]{3,4}$/.test(key))return;
    const choice=prompt(g,p);
    if(!choice||key!=='use'&&choice.kind!=='panel')return;
    const i=choice.index,before=stage(g);
    const info=value=>emit(g,'info',p,p.id,value);
    switch(choice.kind){
      case 'mount':combat.mount(g,p,g.players[i]);break;
      case 'gift':combat.gift(g,p,i);break;
      case 'weapon':combat.swap(g,p,i);break;
      case 'ammo':combat.pickup(g,p,i);break;
      case 'leave':p.hidden=-1;p.cam=-1;break;
      case 'stall':swingStall(g,i,p);break;
      case 'flush':
        if(g.stalls[i].flush+4<=g.elapsed){
          g.stalls[i].flush=g.elapsed;
          emit(g,'flush',stalls[i].bowl,null,i);
          const s=stalls[i];
          distract(g,{x:s.x-.68*s.side,z:s.z},30);
        }
        break;
      case 'satchel':
        if(g.satchel.owner===null){
          g.satchel.owner=p.id;
          info('Школьный ранец · +2 места. Снять на U, чтобы передать другу.');
        }
        break;
      case 'find':
        if(!g.picked[i]&&collect(g,p,{kind:'prop',id:i}))g.picked[i]=true;
        break;
      case 'ball':
        if(!collect(g,p,{kind:'ball'}))break;
        g.ball=null;
        if(!p.triedBall){
          p.triedBall=true;
          info('Наведи прицел на кольцо. Когда он станет золотым, бросай на ЛКМ или R.');
        }
        break;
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
        if(collect(g,p,{kind:o.kind}))o.taken=true;
        break;
      }
      case 'pickup':
        if(collect(g,p,g.drops[i].item,true))g.drops.splice(i,1);
        break;
      case 'photo':
        collect(g,p,{kind:'photo',photo:i});break;
      case 'pack':
        if(g.photos.length===7&&!g.secret){deposit(g,'photo');g.secret=true;emit(g,'zip',p);}
        else info(g.secret?'Все фотографии на месте':'«Я всё ещё жду». Внутри семь пустых кармашков. Снимки в фотокружке.');
        break;
      case 'key':g.hasKey=collect(g,p,{kind:'guard'});break;
      case 'clue':clue(g,p,i);break;
      case 'radio':{
        const target=g.speaker?{x:-15,z:0}:{x:10,z:0};g.speaker=!g.speaker;
        emit(g,'broadcast',target);distract(g,target,120);info('Объявление · '+zone(target));
        clue(g,p,g.clues.findIndex(c=>c.kind===3&&c.x===radio.x));
        break;
      }
      case 'monitor':
        if(g.mayhem)combat.detach(g,p);
        p.cam=0;
        g.sequenceRead=true;p.readSequence=true;
        clue(g,p,g.clues.findIndex(c=>c.kind===3&&c.x===terminal.x));
        break;
      case 'hide':
        if(g.players.some(q=>q.hidden===i)){info('В шкафу уже прячутся');break;}
        for(const m of g.enemies)if(canSee(g,m,p)){
          hunt.hide(g,m,p,i);
          m.inspect={index:i,seen:true,wait:0};
        }
        if(g.mayhem)combat.detach(g,p);
        p.torch=false;p.pulseUntil=0;
        p.run=false;p.moving=0;p.jump=0;p.hidden=i;emit(g,'hide',p,p.id);break;
      case 'tool':{
        const q=lockTools[i];
        g.locks.tools[i]=collect(g,p,{kind:q.kind});
        break;
      }
      case 'chain':useLock(g,p,i);break;
      case 'door':
        if(locked(g,doorGate[i]))useLock(g,p,doorGate[i]);
        else toggleDoor(g,i,p);
        break;
      case 'revive':{
        const q=g.players[i];q.hp='up';q.safe=5;q.bleed=0;q.stamina=80;p.saves++;
        if(g.mayhem){
          q.health=60;q.healAt=g.elapsed+7;
          const stats=combat.chart(g,q);stats.grenade=0;delete stats.attacker;
        }
        emit(g,'help',q,p.id,q.name);break;
      }
      case 'panel':
        if(g.power)break;
        if(!['code','switches'].includes(goal(g))){info(panelLabel(g));break;}
        if(key==='use'){emit(g,'pin',p,p.id);break;}
        if(key.slice(3)!==(g.unlocked?g.sequence:g.code)){
          info('Ошибка. Нажми E для повтора');if(g.d===3)alertPanel(g,p);break;
        }
        if(!g.unlocked){
          g.unlocked=true;
          emit(g,'pin',p,p.id);
          break;
        }
        deposit(g,'fuse');
        g.power=true;g.lightsOff=false;
        for(const m of g.enemies){m.checkPanel=false;m.route=[];m.repath=0;}
        emit(g,'alarm',p);
        if(g.mayhem)combat.midnight(g);break;
      case 'exit':
        if(g.power){p.hp='out';spill(g,p);emit(g,'escape',p,p.id,p.name);}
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
    if(g.mayhem)combat.finish(g);
    hunt.finish(g);
  }
  function catchPlayer(g,m,victim){
    if(g.mayhem){
      victim.hidden=victim.cam=-1;
      if(!combat.hurt(g,victim,35,'Равиль'))victim.safe=1.6;
      Object.assign(m,{rest:1.1,retreatUntil:g.elapsed+2.2,target:null,seen:0,noise:null,inspect:null,
        goal:null,warning:0,dash:0,state:'patrol',home:(m.home+2)%route.length});
      return;
    }
    Object.assign(victim,{hp:'down',bleed:levels[g.d].save,cam:-1,hidden:-1,run:false,restore:0,jump:0});
    Object.assign(m,{rest:1.1,retreatUntil:g.elapsed+7,target:null,seen:0,noise:null,inspect:null,
      goal:null,warning:0,dash:0,home:(m.home+2)%route.length});
    emit(g,'caught',victim,victim.id,victim.name);
  }
  function speed(g,hunt,m=g.enemies[0]){
    const d=levels[g.d];
    const base=m.dash>0?d.rush:!hunt?d.patrol*(g.power?1.3:1):g.power?d.final:d.hunt+.36*stage(g);
    return g.mayhem?base*(1+.05*(m.rank||0))*(g.power?1.1:1):base;
  }
  function drive(g,m,goal,dt,pace){
    const inAisle=m.z< -44&&m.x> -20&&m.x< -12;
    const direct=!(inAisle&&openStalls.some(o=>hit(m,goal,o,.31)))&&!hitsSolid(m,goal,.3)&&!doorPanels(g).some(o=>!o.closed&&hit(m,goal,o,.3))&&
      !barriers.some((o,i)=>locked(g,i)&&hit(m,goal,o,.3));
    if(m.repath<=0||!m.goal||dist(m.goal,goal)>1.65||(!direct&&m.direct)){
      m.goal={x:goal.x,z:goal.z};
      m.route=direct?[]:path(m,goal,g,!!m.stalled);
      m.repath=.47;
    }
    m.direct=direct;
    const target=direct?goal:m.route[0];
    if(!target){
      // If the target is behind a lock, a patrol must not wait there forever.
      if(m.state==='patrol'){m.home=(m.home+1)%route.length;m.repath=0;}
      return;
    }
    const len=dist(m,target);
    const ratio=Math.min(1,dt*pace/Math.max(len,.001));
    const next={x:m.x+(target.x-m.x)*ratio,z:m.z+(target.z-m.z)*ratio};
    const door=doors.findIndex((d,i)=>!g.open[i]&&inside(next,d,.32));
    if(door>=0){
      if(locked(g,doorGate[door])){
        m.home=(m.home+1)%route.length;m.noise=null;m.seen=0;return;
      }
      if(m===g.zasvet&&m.phase==='chase')hunt.door(g,m,door);
      else m.rest=toggleDoor(g,door,m)?1.35:.1;
      m.dash=m.warning=0;return;
    }
    const shut=doorPanels(g).find(o=>o.stall!=null&&o.closed&&inside(next,o,.31));
    if(shut){
      swingStall(g,shut.stall,m);m.rest=.47;m.dash=m.warning=0;return;
    }
    const fits=q=>!overlap(q,.275)&&!doorPanels(g).some(o=>inside(q,o,.28));
    if(fits(next)){
      Object.assign(m,next);m.stalled=0;
      // Consume a waypoint only once we actually get there. Even 10 cm too
      // early can put the next segment through a seat back or a door frame.
      if(!direct&&len<=pace*dt+.0001)m.route.shift();
    }else{
      m.repath=0;m.dash=0;m.stalled=(m.stalled||0)+dt;
      const side={x:next.x,z:m.z},forward={x:m.x,z:next.z};
      if(Math.abs(next.x-m.x)>.001&&fits(side))m.x=next.x;
      else if(Math.abs(next.z-m.z)>.001&&fits(forward))m.z=next.z;
      else if(m.stalled>.35){
        // Back out of a tight spot on the same side of any wall. This also
        // handles a locker leaf swinging out while the hunter is passing.
        const q=cell(nearest(m)),d=dist(m,q);
        const step=Math.min(1,pace*dt/Math.max(.001,d));
        const back={x:m.x+(q.x-m.x)*step,z:m.z+(q.z-m.z)*step};
        if(fits(back)&&!hitsSolid(m,q,.27))Object.assign(m,back);
      }
    }
  }
  function ai(g,m,dt) {
    const d=levels[g.d],time=g.elapsed,level=stage(g);
    m.rest-=dt;m.repath-=dt;
    listen(g,m);
    if(m.rest>0)return;
    const live=g.players.filter(p=>p.hp==='up'&&p.hidden<0&&p.safe<=0&&!p.captive&&!p.stunUntil).sort((a,b)=>dist(a,m)-dist(b,m));
    const retreat=m.retreatUntil>time;
    const target=retreat?null:live.find(p=>canSee(g,m,p)&&!hunt.ignore(g,m,p));
    const tactic=hunt.think(g,m,target);
    let goal=null;
    if(target){
      if(m.target!==target.id){
        emit(g,'laugh',m,target.id);
        if(!g.power&&g.d<3&&time>m.nextTactic&&dist(m,target)>9&&Math.random()<.3){
          m.watch=time+1.6;m.nextTactic=time+18;
        }
      }
      goal=target;m.last={x:target.x,z:target.z};m.seen=g.power?3:level>=2?5:3.3;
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
              if(q)catchPlayer(g,m,q);
            }
            m.inspect=null;m.noise=null;m.rest=.58;return;
          }
        }
      }else if(tactic)goal=tactic;
      else if(m.checkPanel){
        goal=breaker;m.seen=0;
        if(dist(m,goal)<1.1){m.checkPanel=false;m.rest=2;m.noise=null;}
      }else if(!retreat&&m.noise?.until>time){
        goal=m.noise;
        if(dist(m,goal)<.9){m.noise=null;m.rest=level>=2?1.4:.55;}
      }else if(!retreat&&m.seen>0&&m.last){
        goal=m.last;
        if(dist(m,goal)<.8){
          const familiar=hunt.locker(g,m),index=familiar??lockers.findIndex(b=>dist(b,m)<5);
          if(index>=0&&(familiar!=null||Math.random()<(level>=3?.75:.27)))m.inspect={index,wait:0};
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
        const patrol=hunt.patrol(g,m);
        m.home%=patrol.length;
        let [x,z]=patrol[m.home];
        // Patrol to the corridor outside the archive while its door is locked.
        if(g.locks&&lockGates.some((o,i)=>locked(g,i)&&o.x===x&&o.z===z))x+=1;
        if(dist(m,{x,z})<.74){
          m.home=(m.home+1)%patrol.length;[x,z]=patrol[m.home];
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
    const clear=target&&!hitsSolid(m,target,.31)&&!doorPanels(g).some(o=>hit(m,target,o,.31));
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
      drive(g,m,goal,dt,speed(g,!!target,m));
    const victim=!retreat&&live.find(p=>dist(m,p)<1.02&&!blocked(m,p,g)&&!hitsSolid(m,p));
    if(victim)catchPlayer(g,m,victim);
  }
  function step(g,dt){
    if(g.end)return;
    if(g.intro){
      g.intro=g.players.every(p=>p.skip)?0:Math.max(0,g.intro-dt);
      return;
    }
    const previous=g.elapsed;
    g.elapsed+=dt;
    impacts(g,previous);
    stepBall(g,dt);
    if(!g.power&&!g.lightsOff&&stage(g)<4){
      if(g.elapsed>=g.lightsAt)cutLights(g,breaker);
      else if(g.elapsed>=g.flickerAt){
        const near=g.players.find(p=>g.enemies.some(m=>dist(m,p)<12));
        const here=near&&Math.random()<.65?near:g.players[Math.floor(Math.random()*g.players.length)]||g.enemies[0];
        g.flicker={x:here.x,z:here.z,start:g.elapsed,count:Math.random()<.55?1:3};
        g.flickerAt=g.elapsed+7+Math.random()*12;emit(g,'buzz',here);
      }
    }
    if(g.elapsed>=g.oddAt){
      const event=Math.random(),player=g.players.find(p=>p.hp==='up');
      if(!player){finish(g);return;}
      if(event<.23){
        const i=doors.findIndex((o,i)=>!g.open[i]&&!locked(g,doorGate[i])&&dist(player,o)<10&&dist(player,o)>2);
        if(i>=0)toggleDoor(g,i,g.enemies[0]);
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
      if(p.hp==='down'&&(p.bleed-=dt)<=0){
        p.hp='dead';if(g.mayhem)combat.recordDeath(g,p);
        spill(g,p);emit(g,'death',p,p.id,p.name);
      }
      if(p.lean)p.lean=p.leanUntil>g.elapsed?safeLean(g,p,p.lean):0;
      if(p.shove){
        const s=p.shove;
        if(!handsFree(p)||g.elapsed-s.at>.54)delete p.shove;
        else{
          const progress=t=>1-(1-clamp((t-s.at)/.4,0,1))**2;
          const d=1.86*(progress(g.elapsed)-progress(previous));
          if(d>0)movePlayer(g,p,d*s.x,d*s.z);
        }
      }
      discoverPig(g,p,dt);
      if(p.held>g.elapsed&&g.lightsOff&&stage(g)<4&&!g.power&&prompt(g,p)?.kind==='light'){
        p.restore+=dt;
        if(p.restore>=2){
          g.lightsOff=false;g.lightsAt=g.elapsed+blackoutDelay(g.d);p.restore=0;
          alertPanel(g,p);emit(g,'restored',breaker);
        }
      }else p.restore=0;
      p.moving=Math.max(0,p.moving-dt);p.safe=Math.max(0,p.safe-dt);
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
    if(g.ghost&&((g.ghost.ttl-=dt)<0||g.players.some(p=>(p.torch||p.pulseUntil>g.elapsed)&&illuminated(g,p,g.ghost))))g.ghost=null;
    if(!g.ghost&&stage(g)>=4&&Math.random()<dt*.084){
      const victim=g.players.find(p=>p.hp==='up');
      if(victim){
        const angle=victim.yaw+(Math.random()<.5?-.45:.45);
        const point={x:victim.x-4*Math.sin(angle),z:victim.z-4*Math.cos(angle),ttl:2.5};
        if(!overlap(point,.3)&&!blocked(victim,point,g))g.ghost=point;
      }
    }
    if(g.mayhem)combat.step(g,dt);
    hunt.step(g,dt);
    for(const m of g.enemies)if(!m.respawnAt&&(!g.mayhem||!combat.paused(g,m)))ai(g,m,dt);
    if(g.mayhem)for(const p of g.players)combat.syncRide(g,p);
    finish(g);
  }
  const combat=(typeof schoolMayhem==='function'?schoolMayhem:require('./mayhem.js'))({
    dist,blocked,panes,hit,canSee,eyes,eyeY,floorY,emit,attract,levels,handsFree,equip,pig,makeEnemy,route,overlap,inside,doorPanels,seats,
    onMap,movePlayer,finds,doors,toggleDoor,dropOne,zone,clamp,collect,amount,cellBoost,groundY,clearSegment,refusal
  });
  const hunt=(typeof schoolHunt==='function'?schoolHunt:require('./hunters.js'))({
    route,path,dist,inside,clamp,overlap,hitsSolid,hit,canSee,blocked,doorPanels,drive,zone,lockers,lockerFront,
    emit,attract,levels,breaker,doors,toggleDoor,doorGate,locked,dropOne,eyeY,floorY,eyes,movePlayer,combat
  });
  return {rooms,doors,walls,panes,floorY,steamAt,lockerAngle,solid,vision,props,lockers,control,exit,terminal,notes,palette,symbols,
    holiday,winterStart,winterEnd,combat,levels,roster,cellBoost,jumpDuration,jumpHeight,seats,goal,sites,pack,photosAt,guardKey,lockTools,lockGates,gateTool,mirrors,breaker,radio,stage,isDark,nearbyZone,talk,speed,
    slots,slotFor,itemNames,amount,spill,dropTime,photoAvailable,barriers,guardGate,locked,groundY,releaseTime,fallHeight,fallTime,swingDuration,
    hasSatchel,capacity,loadCount,satchelSpots,carriedFinds,noiseLevel,propLimit,movementWindow,
    stalls,leaf,stallAngle,finds,itemTitle,pushTarget,stumble,nearCover,peekSide,easeLean,eyes,clearSegment,
    hoop,ballRadius,ballAt,aimingAtHoop,pig,handsFree,path,dist,clamp,overlap,blocked,enemyVisible,roomAt,zone,inside,walk,act,prompt,step,start,finish,doorAngle,doorPanels};
}

if (typeof module !== 'undefined') module.exports = schoolCore;
