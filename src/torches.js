// One horizontal depth map per teammate. Both renderers use the same wall,
// furniture and moving door silhouettes, without an extra scene render.
const teamLight=(()=>{
  const slots=4,rays=384,range=16,tau=2*Math.PI;
  const data=new Uint8Array(slots*rays*4);
  const depth=new T.DataTexture(data,rays,slots,T.RGBAFormat);
  depth.needsUpdate=true;
  const origins=Array.from({length:slots},()=>new T.Vector4());
  const dirs=Array.from({length:slots},()=>new T.Vector3());
  const previous=Array.from({length:slots},()=>({}));
  const count={value:0};
  const uniforms={teamCount:count,teamPos:{value:origins},teamAim:{value:dirs},teamDepth:{value:depth}};
  const invX=new Float32Array(rays),invZ=new Float32Array(rays);
  for(let j=0;j<rays;j++){
    const angle=(j+.5)*tau/rays;
    invX[j]=1/Math.cos(angle);invZ[j]=1/Math.sin(angle);
  }
  const stops=new Float32Array(rays);
  function trace(x,z,boxes){
    for(const box of boxes){
      const dx=box.x-x,dz=box.z-z,w=box.w/2,d=box.d/2;
      if(Math.abs(dx)>range+w||Math.abs(dz)>range+d)continue;
      for(let j=0;j<rays;j++){
        const x1=(dx-w)*invX[j],x2=(dx+w)*invX[j],z1=(dz-d)*invZ[j],z2=(dz+d)*invZ[j];
        const near=Math.max(0,Math.min(x1,x2),Math.min(z1,z2));
        if(near<stops[j]&&near<=Math.min(Math.max(x1,x2),Math.max(z1,z2)))stops[j]=near;
      }
    }
  }
  function update(g,viewer,dt,flicker){
    count.value=0;
    for(const q of g.players){
      if(q===viewer||!core.handsFree(q))continue;
      const pulse=q.pulseUntil>g.elapsed;
      if(!pulse&&(!q.torch||q.energy<=0))continue;
      if(count.value===slots)break;
      const i=count.value++,old=previous[i],eye=core.eyes(g,q);
      const weak=flicker&&q.energy<15&&Math.sin(g.elapsed*2.15)>.87&&Math.sin(g.elapsed*17)>0;
      origins[i].set(eye.x,core.floorY(q)+(q.crouch?.91:1.28)+core.jumpHeight(q.jump),eye.z,pulse?3.5:weak?.19:1);
      const pitch=q.pitch-.065,c=Math.cos(pitch);
      const yaw=old.player===q.id&&!pulse?old.yaw+Math.atan2(Math.sin(q.yaw-old.yaw),Math.cos(q.yaw-old.yaw))*(1-Math.exp(-dt*27)):q.yaw;
      dirs[i].set(-Math.sin(yaw)*c,Math.sin(pitch),-Math.cos(yaw)*c);
      old.player=q.id;old.yaw=yaw;
      const panels=core.doorPanels(g);
      if(old.x===eye.x&&old.z===eye.z&&old.panels===panels)continue;
      old.x=eye.x;old.z=eye.z;old.panels=panels;
      stops.fill(range);
      trace(eye.x,eye.z,core.vision);
      trace(eye.x,eye.z,panels);
      for(let j=0;j<rays;j++)data[(i*rays+j)*4]=Math.round(255*stops[j]/range);
      depth.needsUpdate=true;
    }
    for(let i=count.value;i<slots;i++)previous[i].player=null;
  }
  function power(x,y,z,axis){
    let sum=0;
    for(let i=0;i<count.value;i++){
      const pos=origins[i],aim=dirs[i],dx=x-pos.x,dy=y-pos.y,dz=z-pos.z;
      const sq=dx*dx+dy*dy+dz*dz;
      if(sq>range*range||sq<.005)continue;
      const dist=Math.sqrt(sq),alignment=(dx*aim.x+dy*aim.y+dz*aim.z)/dist;
      if(alignment<=.90)continue;
      const angle=Math.atan2(dz,dx)/tau;
      const j=Math.floor((angle-Math.floor(angle))*rays)%rays;
      if(Math.sqrt(dx*dx+dz*dz)>data[(i*rays+j)*4]*range/255+.13)continue;
      const facing=(axis<2?dx:axis<4?dy:dz)*(axis%2?1:-1)/dist;
      const u=Math.min(1,(alignment-.90)/.081);
      sum+=pos.w*u*u*(3-2*u)*(.29+.81*Math.max(0,facing))/(1+.035*sq);
    }
    return sum;
  }
  return {uniforms,count,update,power};
})();
