// One baked model per find, shared by its mount, the two hand views and throws.
const renderFinds=(()=>{
  const models=carryProps.finds={};
  const ink=0x252327,cream=0xe6dbad,brass=0xb08a4d,steel=0xa4a594;
  function model(name){
    const p=models[name]=new T.Group();
    return p;
  }
  function ellipsoid(p,x,y,z,w,h,d,c){
    piece(p,new T.SphereGeometry(1,16,10).scale(w,h,d),x,y,z,c,0);
  }
  function ring(p,x,y,z,r,thickness,c,rot=[0,0,0]){
    piece(p,new T.TorusGeometry(r,thickness,6,24),x,y,z,c,12,rot);
  }
  const phone=model('phone');
  // Face up on the floor, upright in the player's glove.
  box(phone,0,.019,0,.101,.038,.203,0x263855);
  box(phone,0,.04,-.003,.09,.014,.185,steel);
  for(const s of [-1,1])ellipsoid(phone,0,.02,.094*s,.05,.019,.016,0x263855);
  box(phone,0,.05,-.048,.084,.013,.067,ink);
  const screen=texture(256,166,(ctx,w,h)=>{
    ctx.fillStyle='#b8da83';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#1f3925';ctx.textAlign='center';ctx.font='bold 49px monospace';
    ctx.fillText('МАМА',w/2,80);ctx.font='bold 33px monospace';ctx.fillText('17 звонков',w/2,122);
    for(let i=0;i<5;i++)ctx.fillRect(8+i*8,31,6,-5-i*5);
    ctx.strokeRect(203,9,38,19);ctx.fillRect(207,12,18,14);
  });
  piece(phone,new T.PlaneGeometry(.076,.056),0,.057,-.048,0xffffff,5,[-PI/2,0,0],screen);
  for(let i=0;i<4;i++)for(let j=-1;j<=1;j++)
    ellipsoid(phone,j*.028,.048,i*.022+.013,.012,.007,.008,i?0xf9eccd:j<0?0x32854e:j>0?0x943321:0x36557b);

  const duck=model('duck'),lemon=0xffbf22;
  bar(duck,[0,0,0],[0,.033,0],.059,lemon,0,16,.077);
  ellipsoid(duck,0,.067,0,.082,.062,.105,lemon);
  ellipsoid(duck,0,.146,.043,.066,.063,.062,lemon);
  ellipsoid(duck,0,.138,.101,.046,.017,.041,0xe96518);
  ellipsoid(duck,0,.095,-.083,.04,.043,.04,lemon);
  for(const s of [-1,1]){
    ellipsoid(duck,.039*s,.161,.089,.009,.012,.008,ink);
    ellipsoid(duck,.037*s,.165,.096,.0035,.004,.0035,0xffffff);
    ellipsoid(duck,.071*s,.069,-.01,.018,.036,.069,0xda8716);
  }

  const clock=model('clock'),red=0xb33526;
  for(const s of [-1,1]){
    bar(clock,[.074*s,.008,0],[.045*s,.062,0],.012,brass,12);
    bar(clock,[.038*s,.176,0],[.079*s,.239,0],.008,steel,12);
    ellipsoid(clock,.077*s,.216,0,.054,.03,.046,red);
  }
  bar(clock,[0,.118,-.048],[0,.118,.043],.105,red,0,32);
  ring(clock,0,.118,.046,.098,.009,brass);
  const dial=texture(384,384,c=>{
    c.fillStyle='#e2d7b4';c.fillRect(0,0,384,384);c.translate(192,192);
    c.fillStyle='#27211f';c.textAlign='center';c.textBaseline='middle';c.font='bold 41px Georgia';
    for(let i=1;i<=12;i++)c.fillText(String(i),Math.sin(i*PI/6)*138,-Math.cos(i*PI/6)*138);
    for(const [a,r] of [[47/60,129],[(11+47/60)/12,88]]){
      c.save();c.rotate(a*2*PI);c.fillRect(-6,-r,12,r+25);c.restore();
    }
    c.fillStyle='#a22010';c.fillRect(-4,-5,8,90);
  });
  piece(clock,new T.CircleGeometry(.098,32),0,.118,.048,0xffffff,5,[0,0,0],dial);

  const tape=model('tape');
  box(tape,0,.019,0,.286,.038,.161,ink);
  box(tape,0,.04,-.069,.276,.007,.021,0x545450);
  for(const s of [-1,1]){
    const x=s*.092;
    bar(tape,[x,.039,0],[x,.043,0],.042,0x545252,0,18);
    ring(tape,x,.044,0,.022,.006,cream,[PI/2,0,0]);
  }
  piece(tape,new T.PlaneGeometry(.105,.078),0,.04,0,0xffffff,5,[-PI/2,0,0],plaque('ВЫПУСК 98','#622619','#e0ce9f',384,210,65));

  const mug=model('mug');
  bar(mug,[0,0,0],[0,.176,0],.074,cream,0,22,.087);
  bar(mug,[0,.176,0],[0,.177,0],.08,0x504537,0,22);
  ring(mug,0,.178,0,.085,.006,0x30587c,[PI/2,0,0]);
  ring(mug,.089,.09,0,.052,.013,cream);
  box(mug,0,.096,.08,.113,.067,.012,0x425770);
  panel(mug,0,.096,.087,.11,.061,0,plaque('ФИЗРУК №1','#253346','#e6ddbf',340,175,53));

  const slipper=model('slipper');
  const sole=0xddd4bc;
  box(slipper,0,.014,0,.125,.028,.204,sole);
  for(const s of [-1,1]){
    bar(slipper,[0,0,.102*s],[0,.027,.102*s],.062,sole,0,16);
    box(slipper,.06*s,.052,.054,.013,.073,.106,0x1f3859);
  }
  ellipsoid(slipper,0,.029,0,.058,.013,.152,0x313337);
  box(slipper,0,.086,.055,.132,.022,.115,0x29496f);
  for(const z of [.026,.052,.078])box(slipper,0,.098,z,.132,.004,.012,cream,0,[0,.17,0]);
  bake();
  const mounts=core.finds.map(o=>{
    const root=part(sector(o.x,o.z),o.x,o.y+(o.z>26?.058:.004),o.z,o.turn);
    root.add(models[o.type].clone());
    pool(root,0,.001,0,.46,.49,.95);
    return root;
  });
  return g=>mounts.forEach((root,i)=>{root.visible=!g.picked[i]&&dist(camera.position,root.position)<19;});
})();
