// Optional locks. Keys and padlocks share enamel colours and room labels.
const renderLocks=(()=>{
  let models;
  const steel=0x9ca6a6,iron=0x4d5657,gold=0xd4a551;
  const enamel=[0x336470,0xb33e29,0xb17628];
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
  function padlock(o,i,tag){
    ring(o,0,.072,0,.058,.013,steel);
    box(o,0,0,0,.164,.125,.061,enamel[i],12);
    box(o,0,-.059,0,.166,.017,.065,gold,12);
    bar(o,[0,-.011,.03],[0,-.011,.035],.023,gold,12,10);
    box(o,0,-.017,.036,.008,.021,.005,0x151512);
    if(tag)panel(o,0,.249,-.063,.436,.116,0,tag);
  }
  function barrier(o,gate,i,tag){
    if(gate.label){
      box(o,0,.085,.141,.49,.038,.03,iron,12);
      for(const s of [-1,1])box(o,s*.223,.069,.105,.05,.11,.08,steel,12);
      padlock(part(o,0,0,.169),i,tag);
    }else{
      // The chain sags between the handrails at the top of each stairwell.
      const span=gate.w-.34,n=Math.round(span/.08);
      for(let j=0;j<=n;j++){
        const f=j/n;
        ring(o,(f-.5)*span,.091+.21*(f-.5)**2,0,.049,.011,j%2?steel:iron,[j%2?1.31:0,0,0]);
      }
      for(const s of [-1,1])padlock(part(o,0,0,s*.029,s<0?PI:0),i);
    }
  }
  function create(){
    const root=part(world,0,0,0);
    const tags=core.lockTools.slice(0,2).map((tool,i)=>plaque(tool.room.toUpperCase(),'#ffedc5',i?'#943122':'#2b5254',390,116,85));
    const tools=core.lockTools.map((tool,i)=>{
      const o=part(root,tool.x,tool.y,tool.z,i===2?0:PI-.47);
      if(i===2)cutter(o);else key(o,i,tags[i]);
      return o;
    });
    const gates=core.lockGates.map((gate,n)=>{
      const angle=gate.vertical?(gate.x<20?-PI/2:PI/2):0;
      const o=part(root,gate.x,gate.label?1.05:.898,gate.z,angle),i=core.gateTool[n];
      barrier(o,gate,i,tags[i]);
      return o;
    });
    bake();
    return {root,tools,gates};
  }
  return function renderLocks(g){
    if(!g.locks){if(models)models.root.visible=false;return;}
    models??=create();
    models.root.visible=true;
    models.tools.forEach((o,i)=>o.visible=!g.locks.tools[i]&&dist(camera.position,o.position)<18);
    models.gates.forEach((o,i)=>o.visible=!g.locks.open[i]&&dist(camera.position,o.position)<25);
  };
})();
