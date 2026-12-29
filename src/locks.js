// Optional locks. Keys and padlocks share enamel colours and room labels.
const renderLocks=(()=>{
  const steel=0x9ca6a6,iron=0x4d5657,gold=0xd4a551;
  const enamel=[0x336470,0xb33e29,0xb17628,0xca9e41];
  function ring(o,x,y,z,r,thick,c,rot=[0,0,0]){
    piece(o,new T.TorusGeometry(r,thick,5,12),x,y,z,c,12,rot);
  }
  function key(o,i,tag){
    pool(o,0,.001,0,.55,.31,.89);
    const metal=i?steel:gold;
    ring(o,-.016,.023,0,.049,.006,steel,[PI/2,0,0]);
    ring(o,.041,.016,0,.032,.009,metal,[PI/2,0,0]);
    box(o,.131,.016,0,.131,.021,.022,metal,12);
    for(let n=0;n<3;n++)box(o,.15+.019*n,.015,.017,.011,.016,n===1?.034:.056,metal,12);
    const fob=part(o,-.103,.012,-.029,-.22);
    box(fob,0,0,0,.158,.018,.079,enamel[i],12);
    piece(fob,new T.PlaneGeometry(.136,.07),-.008,.01,0,0xffffff,5,[-PI/2,0,0],tag);
    ring(fob,.067,.01,0,.009,.0023,gold,[PI/2,0,0]);
  }
  function cutter(o){
    // Keep the bracket on the wall after the tool is taken.
    const board=part(o.parent,o.position.x,o.position.y,o.position.z);
    box(board,0,0,-.074,.47,1.14,.055,0x76513f,4);
    for(const s of [-1,1]){
      box(board,s*.17,-.119,-.042,.057,.96,.019,iron,12);
      bar(o,[s*.164,-.503,0],[s*.068,.184,0],.024,0xc14720,12);
      bar(o,[s*.168,-.544,0],[s*.135,-.302,0],.034,0x272d32);
      bar(o,[s*.163,-.539,0],[s*.16,-.51,0],.037,0xe6882b);
      bar(o,[s*.075,.168,0],[0,.32,0],.039,iron,12);
      bar(o,[s*.021,.297,0],[s*.012,.458,0],.052,steel,12,6,.012);
      bar(o,[s*.062,.195,-.046],[s*.062,.195,.054],.023,steel,12);
      box(board,s*.106,.289,-.015,.031,.034,.099,steel,12);
    }
    box(o,0,.206,0,.196,.059,.046,iron,12);
    bar(o,[0,.307,-.043],[0,.307,.06],.025,0xe79e42,12);
    panel(board,0,.506,-.042,.41,.09,0,plaque('БОЛТОРЕЗ','#181817','#e8bf66',480,110,85));
  }
  function padlock(parent,i){
    const body=part(parent,0,0,0),bow=part(body,-.066,.054,0);
    // A sliding U shackle pivots off one post before the body is released.
    const arch=new T.TorusGeometry(.066,.015,7,18,PI);
    piece(bow,arch,.066,.074,0,steel,12);
    for(const x of [0,.132])bar(bow,[x,-.018,0],[x,.074,0],.015,steel,12);
    box(body,0,0,0,.207,.153,.079,enamel[i],12);
    box(body,0,-.074,0,.211,.018,.082,gold,12);
    box(body,0,.072,0,.206,.014,.081,steel,12);
    for(const s of [-1,1]){
      bar(body,[0,.008,s*.039],[0,.008,s*.044],.033,gold,12,16);
      bar(body,[0,.013,s*.044],[0,.013,s*.046],.010,0x151512);
      box(body,0,-.004,s*.046,.009,.023,.003,0x151512);
      for(const x of [-.082,.082])bar(body,[x,-.044,s*.039],[x,-.044,s*.042],.006,steel,12);
    }
    return {body,bow};
  }
  function barrier(gate,i){
    const isDoor=!!gate.label;
    const paint=i===core.guardGate?3:core.gateTool[i];
    const root=part(world,gate.x,0,gate.z);
    const y=core.fallHeight(i);
    const mount=part(root,0,y,0);
    if(isDoor){
      box(mount,0,.109,.143,.54,.041,.046,iron,12);
      for(const s of [-1,1])box(mount,s*.236,.088,.105,.05,.11,.08,steel,12);
      box(mount,0,.106,.183,.043,.039,.096,steel,12);
      panel(mount,0,.309,.106,.491,.134,0,tags[paint]);
    }else{
      const span=gate.w-.34,n=Math.round(span/.08);
      for(let j=0;j<=n;j++){
        const f=j/n;
        ring(mount,(f-.5)*span,.088+.21*(f-.5)**2,0,.049,.011,j%2?steel:iron,[j%2?1.31:0,0,0]);
      }
    }
    const {body,bow}=padlock(root,paint);
    const contact=pool(root,0,.009,.51,.45,.43,.84);
    return function draw(g,time){
      const f=g.falls[i];
      root.visible=(!!f||core.locked(g,i))&&dist(camera.position,gate)<25;
      if(!root.visible)return;
      const offset=gate.vertical?camera.position.x-gate.x:camera.position.z-gate.z;
      const sign=f?.side??(offset<0?-1:1);
      root.rotation.y=gate.vertical?sign*PI/2:sign<0?PI:0;
      const age=f?Math.max(0,time-f.at):0;
      const release=clamp(age/core.releaseTime,0,1);
      const duration=f?core.fallTime(i,f):1;
      const dt=age-duration,air=Math.max(0,age-core.releaseTime);
      const u=clamp(air/(duration-core.releaseTime),0,1);
      const floor=f?core.groundY(f):0;
      const rest=floor+.043;
      const bounce=dt<0?0:dt<.20?4.905*dt*(.20-dt):dt<.30?4.905*(dt-.20)*(.30-dt):0;
      mount.visible=isDoor?release<1:dt<.14;
      if(!isDoor){
        mount.position.y=y-(y-floor-.045)*u*u;
        mount.scale.y=1-.95*u*u;
        mount.position.z=.29*u;
      }
      bow.position.y=.054+release*.042;
      bow.rotation.y=-.83*release;
      const drop=dt<0?y-4.905*air*air:rest+bounce;
      const z0=isDoor?.208:.052;
      body.position.set(0,drop,z0+(.51-z0)*u);
      body.rotation.set(-PI*.5*u*u+bounce*4.5,u*.53,u*1.52+.08*release,'YXZ');
      contact.visible=u>.69;
      contact.position.y=floor+.007;
      contact.scale.setScalar(.78+bounce*5);
    };
  }
  const tags=['АРХИВ','МЕДПУНКТ','ПОДВАЛ','ОХРАНА'].map((name,i)=>
    plaque(name,'#ffedc5',['#2b5254','#943122','#785527','#775621'][i],440,116,85));
  const rack=part(world,0,0,0);
  const tools=core.lockTools.map((tool,i)=>{
    const o=part(rack,tool.x,tool.y,tool.z,i===2?0:PI-.47);
    if(i===2)cutter(o);else key(o,i,tags[i]);
    carryProps[tool.kind]=o;
    return o;
  });
  const gates=core.barriers.map(barrier);
  return function renderLocks(g,time){
    rack.visible=!!g.locks;
    if(g.locks)tools.forEach((o,i)=>o.visible=!g.locks.tools[i]&&dist(camera.position,o.position)<18);
    for(const draw of gates)draw(g,time);
  };
})();
