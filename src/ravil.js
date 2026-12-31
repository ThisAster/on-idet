// Stable enemy indices identify the three creatures on every client. These
// meshes are cosmetic: only the server's original centre can catch a player.
const ravil=(()=>{
  const {sin,cos,min,max,abs,PI}=Math;
  const V=T.Vector3;
  const smooth=s=>s*s*(3-2*s);
  const variants=['roots','signal','spider'];
  // Relative knots in metres, starting behind the face and ending at the tip.
  function paths(id,add){
    if(id===0){
      add(.22,[[-.32,.22,-.33],[-.65,.53,-.42],[-1.02,1.02,-.25],[-1.4,1.08,-.13],[-1.68,.78,.02],[-1.61,.44,.01],[-1.47,.31,.05]]);
      add(.105,[[-.18,.38,-.47],[-.22,.96,-.24],[-.38,1.23,-.19],[-.76,1.39,-.07],[-.84,1.62,-.09]]);
      add(.23,[[-.38,.05,-.28],[-.91,.25,-.28],[-1.45,.31,-.48],[-2.08,-.19,-.25],[-2.21,-.68,.06],[-1.99,-1,.1],[-2.09,-1.23,.1]]);
      add(.275,[[-.18,-.21,-.35],[-.87,-.25,-.12],[-1.24,-.64,.13],[-1.04,-1.04,.45],[-.48,-1.24,.79],[-.26,-1.29,1.02],[-.31,-1.37,1.32],[-.61,-1.41,1.51],[-.45,-1.425,1.61]],true);
      add(.202,[[-.2,-.25,-.39],[-.56,-.52,-.58],[-.79,-.85,-.37],[-1.17,-1.27,-.21],[-1.58,-1.38,.01],[-1.88,-1.4,.15],[-1.95,-1.35,.32]],true);
      add(.127,[[.09,.38,-.39],[.42,.84,-.28],[.77,1.19,-.44],[1.11,1.1,-.38],[1.28,.88,-.36],[1.24,.53,-.49]]);
      add(.161,[[.36,.1,-.32],[.7,.32,-.29],[1,.55,-.01],[1.22,.32,.13],[1.21,.06,.22],[1.07,-.19,.28],[1.13,-.39,.24]]);
      add(.181,[[.33,-.18,-.35],[.88,-.32,-.33],[1.09,-.62,-.2],[1.13,-.9,.05],[1.69,-1.06,.15],[1.9,-1.21,.23],[2,-1.34,.16]]);
      add(.148,[[.31,-.37,-.3],[.58,-.73,-.37],[.95,-.96,-.1],[1.04,-1.19,.18],[.88,-1.36,.38],[.94,-1.41,.7],[1.26,-1.41,.76]],true);
      add(.094,[[-.1,-.48,-.4],[.24,-.78,-.31],[.41,-1.01,-.09],[.29,-1.18,.1],[.21,-1.26,.14]]);
    }else if(id===1){
      for(const side of [-1,1])for(let i=0;i<4;i++){
        const angle=(i-1.5)*.696+(side===1?.13:0),p=[];
        for(let j=0;j<=8;j++){
          const u=j/8,r=.47+u*(1.02+.22*cos(i*7+side*2)),offset=.096*sin(j*3.97+i*5+side*2)*(.54+u);
          p.push([side*(r*cos(angle)-offset*sin(angle)),r*sin(angle)+offset*cos(angle),-.35+u*.36+.09*sin(i+j)]);
        }
        add(.082+.022*sin(i+side),p);
      }
    }else{
      for(const side of [-1,1]){
        const mirror=arr=>arr.map(([x,y,z])=>[x*side,y,z]);
        const d=side>0?0:-.16;
        add(.14,mirror([[.22,.22,-.22],[.48,.61,-.3],[.85,1.01,-.5],[1.17,1.05,-.25],[1.54,.79,-.17],[1.78,.74,-.08],[1.97,.91,.05]]),true);
        add(.135,mirror([[.32,.04,-.23],[.69,.36,-.21],[1.12,.51,-.71],[1.76,.49,-.58],[2.08,.12+d,-.33],[2.09,-.19+d,-.25],[1.97,-.43+d,-.15]]));
        add(.123,mirror([[.2,.26,-.32],[.44,.68,-.06],[.77,1.035,.13],[1.14,.86,.27],[1.28,.51+d,.34],[1.15,.06+d,.41],[1.27,-.34+d,.41],[1.12,-.94+d,.59],[.86,-1.23+d,.66],[.82,-1.56+d,.72]]));
        add(.111,mirror([[.24,.25,-.4],[.36,.74,-.64],[.48,1.03,-1.19],[.71,1.08,-1.62],[.83,1.09,-1.77]]),true);
      }
    }
  }
  const inkMaterial=new T.ShaderMaterial({
    uniforms:{decal:{value:white},weather:typeof winterFx==='undefined'?{value:new V()}:winterFx},
    vertexShader:'attribute vec3 paint; varying vec3 colorInk; varying vec3 view; void main(){colorInk=paint;view=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(view,1.);}',
    fragmentShader:`varying vec3 colorInk;
      varying vec3 view;
      uniform vec3 weather;
      void main(){
        float d=length(view);
        vec3 col=colorInk*(1.-.975*weather.z*smoothstep(.35,1.35,d));
        if(weather.x>0.){
          col=mix(col,vec3(.58,.68,.78),smoothstep(.85,5.,d));
          col*=1.-.38*smoothstep(.35,1.42,length(view.xy)/max(-view.z,.01));
        }
        gl_FragColor=vec4(col,1.);
      }`,
    side:T.DoubleSide
  });

  // Keep the entire rig in the free rectangle surrounding its centre.
  // Choose the separating axis even for a diagonal approach to a corner.
  function confine(p,panels,box){
    box.left=box.right=box.front=box.back=2.65;
    for(const obstacles of [core.solid,panels])for(const o of obstacles){
      const x=o.x-p.x,z=o.z-p.z,dx=abs(x)-o.w/2,dz=abs(z)-o.d/2;
      if(max(dx,dz)>2.65)continue;
      if(dx>dz){
        const gap=max(.02,dx-.025);
        if(x>0)box.right=min(box.right,gap);else box.left=min(box.left,gap);
      }else{
        const gap=max(.02,dz-.025);
        if(z>0)box.front=min(box.front,gap);else box.back=min(box.back,gap);
      }
    }
  }
  function fold(v,limit){
    const edge=.72*limit;
    if(v<=edge)return v;
    const margin=limit-edge;
    return edge+margin*(v-edge)/(v-edge+margin);
  }
  function clearance(z){
    if(z<17.78||z>30)return 3.435;
    if(z<18.22)return 2.4;
    if(z<25.85)return 3.21;
    return z<26.54?2.61:2.73;
  }

  // One indexed draw per hunter. Keep the ring topology, taper and surface
  // detail for the round, then animate only the spline and its moving frame.
  function rig(root,style){
    const arms=[],sides=style===0?10:7,steps=[5,2,3][style];
    const around=Array.from({length:sides},(_,i)=>[cos(i*2*PI/sides),sin(i*2*PI/sides)]);
    const indices=[];
    let size=0;
    paths(style,(girth,coords,anchor=false)=>{
      const seed=12.156+arms.length*2.317+style*9.39;
      const base=coords.map(v=>new V(...v)),path=base.map(v=>v.clone());
      const curve=new T.CatmullRomCurve3(path,false,style===0?'centripetal':'catmullrom',style===2?.18:.09);
      const count=steps*(base.length-1);
      const rings=[];
      for(let j=0;j<=count;j++){
        const s=j/count,off=size;
        const joint=max(0,cos(j*2*PI/steps))**7;
        const thread=1+.045*cos(54*s+seed)+.024*sin(99*s);
        const width=girth*(.015+.985*(1-s)**(style===0?.78:1.04))*(style===0?thread:.89+joint*.34);
        const radius=[],fibre=[];
        for(let l=0;l<sides;l++){
          if(j<count){
            const u=off+l,v=off+(l+1)%sides;
            indices.push(u,v,u+sides,v,v+sides,u+sides);
          }
          radius.push(width*(1+.085*cos(l*2.57+s*10+seed)));
          fibre.push(.7+.3*sin(13*s+seed+l*2.07)**2);
        }
        rings.push({s,off,point:new V(),radius,fibre});
        size+=sides;
      }
      arms.push({base,path,curve,count,rings,seed,anchor});
    });

    const geo=new T.BufferGeometry(),pos=new Float32Array(size*3),tint=new Float32Array(size*3);
    const attr=(name,array,k)=>geo.setAttribute(name,new T.BufferAttribute(array,k).setUsage(T.DynamicDrawUsage));
    const seq=new Uint16Array(indices);
    if(gl){
      geo.setIndex(new T.BufferAttribute(seq,1));
      attr('position',pos,3);attr('paint',tint,3);
    }else{
      // The software rasterizer consumes triangle lists and one RGB per face.
      attr('position',new Float32Array(seq.length*3),3);
      attr('surface',new Uint8Array(seq.length).fill(7),1);
      attr('uv',new Float32Array(seq.length*2),2);
      attr('normal',new Float32Array(seq.length*3),3);
      geo.userData.ink=new Uint32Array(seq.length/3);
    }
    const mesh=new T.Mesh(geo,inkMaterial);root.add(mesh);
    geo.boundingSphere=new T.Sphere(new V(),3.6);
    function transfer(){
      if(gl){
        geo.attributes.position.needsUpdate=geo.attributes.paint.needsUpdate=true;
        return;
      }
      const vertices=geo.attributes.position.array,ink=geo.userData.ink;
      for(let j=0;j<seq.length;j++){
        const src=seq[j]*3,k=j*3;
        vertices[k]=pos[src];vertices[k+1]=pos[src+1];vertices[k+2]=pos[src+2];
      }
      for(let i=0;i<ink.length;i++){
        const a=seq[i*3]*3,b=seq[i*3+1]*3,c=seq[i*3+2]*3;
        const r=min(255,(tint[a]+tint[b]+tint[c])*101);
        const g=min(255,(tint[a+1]+tint[b+1]+tint[c+1])*101);
        const blue=min(255,(tint[a+2]+tint[b+2]+tint[c+2])*101);
        ink[i]=(r<<16)|(g<<8)|blue;
      }
    }
    const tangent=new V(),a=new V(),b=new V(),n=new V(),sample=new V(),box={};
    const colour=style===1?[.71,1,.96]:style===0?[1,.96,.96]:[.83,.94,1];
    const cLight=new V(-.32,.68,.66).normalize(),sideLight=new V(.82,.48,.29).normalize();
    return (time,lift,sway,burst,panels,growth=0)=>{
      const p=root.position,angle=root.rotation.y,c=cos(angle),h=sin(angle);
      confine(p,panels,box);
      const t=style===0?time*1.72:style===1&&burst?Math.floor(time*9)*.31:time*1.43;
      const flash=.78+.22*min(1,light.value);
      for(const {base,path,curve,count,rings,seed,anchor} of arms){
        for(let j=0;j<path.length;j++){
          const s=j/(path.length-1),v=path[j].copy(base[j]),follow=1-smooth(s);
          const flex=(style===0?.12:style===1?.069:.054)*(anchor?sin(PI*s):s*(2-s));
          const wave=seed+t-4.1*s;
          if(growth){v.x*=1+s*growth;v.z*=1+s*growth;}
          v.x+=sway*follow+flex*(sin(wave)+.36*cos(wave*2.7+1.1));
          v.y+=lift*follow+flex*(.79*cos(wave*1.13)+.29*sin(4*wave+seed));
          v.z+=flex*cos(wave*.84+seed*3)*1.3;
          if(style===0)v.z-=.59*max(0,1.52-abs(v.x))*follow;
          if(style===1)v.x+=.057*burst*sin(j*11+seed);
        }
        for(const ring of rings)curve.getPoint(ring.s,ring.point);
        a.set(0,0,1);
        for(let j=0;j<=count;j++){
          const {s,off,point,radius,fibre}=rings[j];
          tangent.subVectors(rings[min(count,j+1)].point,rings[max(0,j-1)].point).normalize();
          if(abs(a.dot(tangent))>.97)a.set(0,1,0);
          b.crossVectors(tangent,a).normalize();a.crossVectors(b,tangent).normalize();
          const gloss=.06+.36*max(0,sin(17*s+seed+time*.52))**4;
          for(let l=0;l<sides;l++){
            const k=(off+l)*3;
            n.copy(a).multiplyScalar(around[l][0]).addScaledVector(b,around[l][1]);
            const x=point.x+n.x*radius[l],z=point.z+n.z*radius[l];
            let dx=c*x+h*z,dz=c*z-h*x;
            dx=dx>0?fold(dx,box.right):-fold(-dx,box.left);
            dz=dz>0?fold(dz,box.front):-fold(-dz,box.back);
            sample.z=p.z+dz;
            pos[k]=c*dx-h*dz;
            pos[k+1]=clamp(point.y+n.y*radius[l],core.groundY(sample)+.009-p.y,
              core.floorY(sample)+clearance(sample.z)-p.y);
            pos[k+2]=h*dx+c*dz;
            const ref=max(0,n.dot(cLight)),wet=ref**25*.46+max(0,n.dot(sideLight))**37*.31;
            const rim=(1-abs(n.z))**4*(.068+.085*max(0,n.y));
            const line=max(0,n.z)**35*gloss;
            const lum=(.016+.041*ref+(.012+wet+line+rim)*fibre[l])*flash;
            tint[k]=lum*colour[0];tint[k+1]=lum*colour[1];tint[k+2]=lum*colour[2]+.003;
            if(style===1&&burst>.3&&j%6===0&&n.z>.35){
              if(j%4===0)tint[k]+=.15;else{tint[k+1]+=.12;tint[k+2]+=.14}
            }
          }
        }
      }
      transfer();
    };
  }

  function create(name,id){
    const root=part(scene,0,0,0),head=faces[0].clone();
    root.name=name;root.visible=false;root.add(head);head.visible=true;
    const uniforms={...expression,decal:{value:pictures[0]},smile:{value:0},fault:{value:new T.Vector2()}};
    head.children.find(o=>o.isMesh).material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms});
    const shadow=pool(root,0,.01,0,2.7,1.91,id===2?.41:.86);
    return {id,root,head,shadow,uniforms,move:rig(root,id>2?0:id),last:-Infinity,centre:new V(),yaw:0};
  }
  const actors=variants.map(create);
  function cast(){
    while(actors.length<6)actors.push(create('guest',actors.length));
    return actors;
  }
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere(new V(),3.6),bounds=new T.Box3();
  function update(g,viewer,dt,t,options){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const cam=camera.position,enabled=options.glitch!==false;
    // Use round time for the identity and the precise moment of each cut.
    // The local render clock keeps the soft secondary motion fluid between packets.
    const time=viewer?g.elapsed:t,step=Math.floor(time*10);
    const dance=g.mayhem&&core.combat.dancing(g);
    for(const actor of actors){
      const {id,root,head,shadow,uniforms,move}=actor,m=g.enemies[id];
      if(!m||m.respawnAt){root.visible=false;actor.last=-Infinity;continue;}
      const pos=root.position,blend=actor.last===-Infinity||core.dist(pos,m)>2?1:1-Math.exp(-dt*23);
      pos.x+=(m.x-pos.x)*blend;pos.z+=(m.z-pos.z)*blend;
      if(core.overlap(pos,.26)){pos.x=m.x;pos.z=m.z;}
      const floor=core.floorY(pos);
      sphere.center.set(pos.x,floor+1.68,pos.z);
      bounds.min.set(pos.x-2.65,floor+.008,pos.z-2.65);
      bounds.max.set(pos.x+2.65,floor+3.44,pos.z+2.65);
      root.visible=(g.effect?.kind!=='storm'||core.dist(cam,pos)<5.2)&&frustum.intersectsSphere(sphere)&&!behindWall(cam,bounds)&&
        core.enemyVisible(g,cam,m,viewer?.hidden);
      if(!root.visible){actor.last=-Infinity;continue;}
      // Network interpolation must not drag a visible head through a corner.
      if(blend<1&&!core.enemyVisible(g,cam,pos,viewer?.hidden)){pos.x=m.x;pos.z=m.z;}

      let seats=0;
      if(pos.z< -38&&abs(pos.x)<10)for(const row of core.seats){
        const gap=max(abs(pos.x-row.x)-row.w/2,abs(pos.z-row.z)-row.d/2);
        seats=max(seats,clamp((1.28-gap)*2,0,1));
      }
      const inspecting=m.inspect?.wait,phase=t+id*3.08;
      const rank=m.rank||0,giant=m.bonus==='santa',beat=(time-(g.danceAt||0))*7.85+id*.53;
      const pulse=enabled?max(0,sin((time+3.08*id)*1.72+id*3.91))**18:0;
      const burst=enabled?min(1,(id===1?.62+.36*max(0,cos((time+3.08)*3.4)):.19+.8*pulse)+rank*.098):0;
      const jump=id===1?.5*sin(step*17.53)*burst:0;
      const lift=(dance?.31*abs(sin(beat))-.09:0)+.059*sin(phase*1.46)+.012*sin(phase*3.81)+.059*jump;
      const sway=(dance?.395*sin(beat):0)+sin(phase*.92)*.056+.092*jump;
      const level=giant?1.72:inspecting?1.54:id===2&&!m.bonus?2.36:(id===0?1.45:1.49)+.75*seats;
      pos.y=floor+min(level,clearance(pos.z)-1.04);
      root.rotation.y=Math.atan2(cam.x-pos.x,cam.z-pos.z);
      shadow.position.y=core.groundY(pos)+.014-pos.y;
      head.position.set(sway,lift,.03);
      head.lookAt(cam);
      head.rotateZ((dance?.43*cos(beat):0)+(id===2&&!m.bonus?PI+.105:0)+(m.warning?.37:inspecting?-.29:.054*sin(t*1.49+id)+jump*.146));
      head.scale.setScalar(giant?1.46:(id===2?.86:id===0?1.035:.92)*(1-.15*seats));
      const swap=enabled&&(id===1?time%2.85<.19:pulse>.9);
      const photo=id===1?(swap?1:2):swap?2:id===2?1:0;
      uniforms.decal.value=pictures[photo];
      uniforms.smile.value=photo===0?(m.smile??(m.mode===2?1:0)):id===1&&photo===2?.65*(m.smile||0):0;
      uniforms.fault.value.set(burst,step%71);
      for(const eye of head.children)if(eye.isSprite)eye.visible=photo!==2;

      // Update the pose less often in the distance. The parent still follows
      // the interpolated centre on every frame, even during a sprint.
      const distance=cam.distanceTo(pos);
      const shifted=pos.distanceToSquared(actor.centre)>.0225||abs(actor.yaw-root.rotation.y)>.07;
      if(shifted||t-actor.last>=(distance<10?1/30:distance<20?1/16:1/8)||t<actor.last||actor.enabled!==enabled){
        move(dance?t*3:t,lift,sway,burst,core.doorPanels(g),rank*.078+(giant?.27:0));
        actor.centre.copy(pos);actor.yaw=root.rotation.y;
        actor.last=t;actor.enabled=enabled;
      }
    }
  }
  return {update,cast,heads:actors.map(a=>a.head)};
})();
