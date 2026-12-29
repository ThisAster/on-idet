// One mesh for the gym, a teammate's hand and the first-person glove.
const renderBasketball=(()=>{
  const {hoop,ballRadius}=core;
  const leather=texture(768,384,(c,w,h)=>{
    const image=c.createImageData(w,h);
    for(let i=0;i<h;i++){
      const theta=PI*(i+.5)/h,y=Math.cos(theta),r=Math.sin(theta);
      for(let j=0;j<w;j++){
        const phi=2*PI*(j+.5)/w,x=-r*Math.cos(phi),z=r*Math.sin(phi);
        // Two great circles and two curved channels on the actual sphere.
        const distance=Math.min(Math.abs(x),Math.abs(y),Math.abs(Math.abs(y)-.27-.53*z*z)*.8);
        const seam=clamp((distance-.016)*155,0,1);
        const pebble=Math.cos(j*2.15+i%2*PI)*Math.sin(i*2.14);
        const shade=.91+.105*pebble+.12*rnd()+.058*Math.cos(phi*11+theta*19);
        const k=(i*w+j)*4;
        image.data[k]=(34+190*seam)*shade;
        image.data[k+1]=(22+73*seam)*shade;
        image.data[k+2]=(15+20*seam)*shade;
        image.data[k+3]=255;
      }
    }
    c.putImageData(image,0,0);
    for(let i=0;i<180;i++){
      c.fillStyle=i%2?'#1a0f0440':'#f1c29138';
      c.fillRect(rnd()*w,rnd()*h,1+rnd()*6,1);
    }
  });
  const model=carryProps.ball=part(scene,0,0,0);
  piece(model,new T.SphereGeometry(ballRadius,36,24),0,0,0,0xffffff,5,[0,0,0],leather);
  model.rotation.set(.16,.91,.32);
  const shadow=pool(scene,0,.005,0,.55,.55,.86);
  const axis=new T.Vector3();
  // A small wall-mounted flip counter. Only redraw when the count changes.
  const board=part(sector(hoop.x+2.32,hoop.z),hoop.x+2.32,2.38,-4.8);
  box(board,0,0,0,1.08,.827,.16,0x684d35,4);
  const digits=texture(384,288,()=>{});
  panel(board,0,0,.081,1,.75,0,digits);
  let score=-1;
  function updateScore(count){
    score=count;
    const c=digits.image.getContext('2d');
    c.fillStyle='#192e2a';c.fillRect(0,0,384,288);
    c.fillStyle='#ede2bf';c.textAlign='center';c.font='bold 43px Arial';
    c.fillText('С Ч Ё Т',192,50);
    const number=String(count).padStart(2,'0'),w=306/number.length;
    c.font='bold 174px monospace';
    for(let i=0;i<number.length;i++){
      const x=39+i*w;
      c.fillStyle='#0c100e';c.fillRect(x+4,66,w-8,207);
      c.fillStyle='#ecd8a5';c.fillText(number[i],x+w/2,232,w-15);
      c.fillStyle='#23231e';c.fillRect(x,167,w,5);
      for(const dx of [-.29,.29]){
        c.fillStyle='#a39576';c.fillRect(x+w*(.5+dx)-4,59,8,21);
      }
    }
    digits.needsUpdate=true;
  }
  return function(g,time,dt){
    if(score!==g.baskets)updateScore(g.baskets);
    const since=time-(g.lastBasket??-2);
    const swish=since>=0&&since<.8?Math.sin(since*18)*Math.exp(-4.9*since):0;
    basketNet.scale.y=1+.39*swish;
    basketNet.rotation.x=.39*swish;
    const b=core.ballAt(g,time-g.elapsed);
    model.visible=shadow.visible=!!b&&dist(camera.position,b)<32;
    if(!model.visible)return;
    model.position.set(b.x,b.y,b.z);
    const height=b.y-ballRadius-(b.floor??0);
    if(b.moving){
      const speed=axis.set(b.vz,0,-b.vx).length();
      if(speed>.001)model.rotateOnWorldAxis(axis.normalize(),dt*(height<.03?speed/ballRadius:-9));
    }
    shadow.position.set(b.x,(b.floor??0)+.006,b.z);
    shadow.scale.setScalar(1+height*.52);
    shadow.material.opacity=.86/(1+height*2.4);
  };
})();
