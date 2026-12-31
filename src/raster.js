// A CPU renderer for embedded browsers that cannot create a WebGL context.
// It shares the level meshes, UVs, lights, first-person camera and collision rules.
function rasterRenderer(surface){
  const ctx=surface.getContext('2d',{alpha:false});
  const textureCache=new WeakMap();
  const geometryCache=new WeakMap();
  const view=new T.Matrix4(),frustum=new T.Frustum(),projection=new T.Matrix4();
  const eyeVec=new T.Vector3();
  const glows=[];
  let width,height,ratio=1,image,depth,pixels,tags,bases,focal,halfW,halfH,normalIndex;
  let grin=null,smile=0,activeFault=null,activeMap=null,activeTag=0,activeTint=0;
  const near=.035;
  function getTexture(map){
    const cached=textureCache.get(map);
    if(cached?.version===map.version)return cached;
    const original=map.image;
    const c=document.createElement('canvas');
    c.width=original.width;c.height=original.height;
    const painter=c.getContext('2d');
    painter.drawImage(original,0,0);
    const tex={version:map.version,data:painter.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height};
    textureCache.set(map,tex);
    return tex;
  }
  function size(w,h){
    const limit=ratio*ratio*w*h;
    const scale=Math.min(1,Math.sqrt(Math.min(limit*.45,262144)/(w*h)));
    width=surface.width=Math.max(2,Math.floor(w*scale));
    height=surface.height=Math.max(2,Math.floor(h*scale));
    halfW=width/2;halfH=height/2;
    image=ctx.createImageData(width,height);
    pixels=image.data;
    const count=width*height;
    depth=new Float32Array(count);bases=new Int32Array(count);tags=new Uint8Array(count);
  }
  // Rasterize one front-facing triangle. Inverse depth keeps decals in perspective.
  function triangle(ax,ay,az,au,av,bx,by,bz,bu,bv,cx,cy,cz,cu,cv){
    const za=1/az,zb=1/bz,zc=1/cz;
    ax=halfW+ax*focal*za;ay=halfH-ay*focal*za;
    bx=halfW+bx*focal*zb;by=halfH-by*focal*zb;
    cx=halfW+cx*focal*zc;cy=halfH-cy*focal*zc;
    const abx=bx-ax,aby=by-ay,acx=cx-ax,acy=cy-ay;
    const area=abx*acy-aby*acx;
    if(area>=-.001)return;
    const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),right=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
    const top=Math.max(0,Math.ceil(Math.min(ay,by,cy))),bottom=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
    if(left>right||top>bottom)return;
    const stepB=acy/area,stepC=-aby/area;
    const changeB=-acx/area,changeC=abx/area;
    let baseB=(left-ax)*stepB+(top-ay)*changeB;
    let baseC=(left-ax)*stepC+(top-ay)*changeC;
    const dzb=zb-za,dzc=zc-za;
    // Clip long spans to the three edges before visiting pixels. A floor
    // or a wall crossing the near plane can otherwise test the whole screen.
    const wide=right-left>18,stepA=-stepB-stepC;
    const invB=1/stepB,invC=1/stepC,invA=1/stepA;
    const buZ=bu*zb,bvZ=bv*zb,cuZ=cu*zc,cvZ=cv*zc;
    for(let y=top;y<=bottom;y++){
      let start=0,end=right-left;
      if(wide){
        const edgeB=(-.000011-baseB)*invB,edgeC=(-.000011-baseC)*invC;
        const edgeA=(baseB+baseC-1.000011)*invA;
        if(stepB>0)start=Math.max(start,edgeB);else if(stepB<0)end=Math.min(end,edgeB);
        if(stepC>0)start=Math.max(start,edgeC);else if(stepC<0)end=Math.min(end,edgeC);
        if(stepA>0)start=Math.max(start,edgeA);else if(stepA<0)end=Math.min(end,edgeA);
        start=Math.ceil(start);
      }
      let b=baseB+start*stepB,c=baseC+start*stepC,at=y*width+left+start;
      for(let x=start;x<=end;x++,at++,b+=stepB,c+=stepC){
        if(b<-.00001||c<-.00001||b+c>1.00001)continue;
        const inv=za+dzb*b+dzc*c;
        if(depth[at]>=inv)continue;
        let tint=activeTint;
        if(activeMap){
          const a=(1-b-c)*za;
          let u=(a*au+b*buZ+c*cuZ)/inv,split=0;
          const v=(a*av+b*bvZ+c*cvZ)/inv;
          if(activeFault?.x){
            const line=Math.floor(v*58),id=(line*line*7+line*13+activeFault.y*19)%71;
            if(id<12){
              u+=(id-5.5)*.021*activeFault.x;
              split=Math.round(.023*activeFault.x*activeMap.w);
            }
          }
          const col=Math.max(0,Math.min(activeMap.w-1,Math.floor(u*activeMap.w)));
          const row=Math.max(0,Math.min(activeMap.h-1,Math.floor((1-v)*activeMap.h)));
          const k=(row*activeMap.w+col)*4,data=activeMap.data;
          if(grin&&v<.51){
            const s=smile*Math.min(1,(.51-v)*10);
            const to=Math.min(grin.h-1,Math.floor((1-v)*grin.h))*grin.w+Math.min(grin.w-1,Math.floor(u*grin.w));
            const j=Math.max(0,to)*4;
            const r=data[k]*(1-s)+grin.data[j]*s;
            const g=data[k+1]*(1-s)+grin.data[j+1]*s;
            const b=data[k+2]*(1-s)+grin.data[j+2]*s;
            tint=(r<<16)|(g<<8)|b;
          }else tint=data[k]<<16|data[k+1]<<8|data[k+2];
          if(split){
            const red=k+4*Math.min(split,activeMap.w-col-1),blue=k-4*Math.min(split,col);
            tint=data[red]<<16|(tint&0xff00)|data[blue+2];
          }
        }
        depth[at]=inv;bases[at]=tint;tags[at]=activeTag+normalIndex*16;
      }
      baseB+=changeB;baseC+=changeC;
    }
  }
  function clipped(pts){
    const polygon=[];
    for(let i=0;i<3;i++){
      const a=pts[i],b=pts[(i+1)%3];
      if(a[2]>=near)polygon.push(a);
      if((a[2]>=near)!==(b[2]>=near)){
        const t=(near-a[2])/(b[2]-a[2]);
        polygon.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),near,a[3]+t*(b[3]-a[3]),a[4]+t*(b[4]-a[4])]);
      }
    }
    for(let i=1;i<polygon.length-1;i++)triangle(...polygon[0],...polygon[i],...polygon[i+1]);
  }
  function mesh(object){
    const geo=object.geometry;
    if(!geo.attributes.surface||!frustum.intersectsObject(object))return;
    view.multiplyMatrices(camera.matrixWorldInverse,object.matrixWorld);
    const e=view.elements,r=object.matrixWorld.elements;
    const a=geo.attributes,pos=a.position.array,uv=a.uv.array,n=a.normal.array;
    let colors=geo.userData.ink||geometryCache.get(geo);
    if(!colors){
      colors=new Uint32Array(a.surface.count/3);
      const paint=a.paint.array;
      for(let j=0;j<colors.length;j++){
        const i=j*9;
        colors[j]=(paint[i]*255+.5)<<16|(paint[i+1]*255+.5)<<8|(paint[i+2]*255+.5)|0;
      }
      geometryCache.set(geo,colors);
    }
    const dec=object.material.uniforms.decal.value;
    activeMap=dec===white?null:getTexture(dec);
    activeFault=object.material.uniforms.fault?.value;
    smile=object.material.uniforms.smile?.value||0;
    grin=smile?getTexture(object.material.uniforms.grinMap.value):null;
    const kx=halfW/focal,ky=halfH/focal;
    for(let j=0;j<colors.length;j++){
      const i=j*9;
      const ax=pos[i],ay=pos[i+1],az=pos[i+2],bx=pos[i+3],by=pos[i+4],bz=pos[i+5],cx=pos[i+6],cy=pos[i+7],cz=pos[i+8];
      const z1=-(e[2]*ax+e[6]*ay+e[10]*az+e[14]);
      const z2=-(e[2]*bx+e[6]*by+e[10]*bz+e[14]);
      const z3=-(e[2]*cx+e[6]*cy+e[10]*cz+e[14]);
      if(Math.max(z1,z2,z3)<near)continue;
      const x1=e[0]*ax+e[4]*ay+e[8]*az+e[12],x2=e[0]*bx+e[4]*by+e[8]*bz+e[12],x3=e[0]*cx+e[4]*cy+e[8]*cz+e[12];
      if((x1>kx*z1&&x2>kx*z2&&x3>kx*z3)||(x1<-kx*z1&&x2<-kx*z2&&x3<-kx*z3))continue;
      const y1=e[1]*ax+e[5]*ay+e[9]*az+e[13],y2=e[1]*bx+e[5]*by+e[9]*bz+e[13],y3=e[1]*cx+e[5]*cy+e[9]*cz+e[13];
      if((y1>ky*z1&&y2>ky*z2&&y3>ky*z3)||(y1<-ky*z1&&y2<-ky*z2&&y3<-ky*z3))continue;
      activeTag=a.surface.array[j*3];
      activeTint=colors[j];
      const nx=n[i],ny=n[i+1],nz=n[i+2];
      const normalX=r[0]*nx+r[4]*ny+r[8]*nz,normalY=r[1]*nx+r[5]*ny+r[9]*nz;
      const normalZ=r[2]*nx+r[6]*ny+r[10]*nz;
      normalIndex=Math.abs(normalY)>.68?(normalY>0?2:3):Math.abs(normalX)>Math.abs(normalZ)?(normalX>0?0:1):(normalZ>0?4:5);
      const u=j*6;
      if(Math.min(z1,z2,z3)<near){
        clipped([[x1,y1,z1,uv[u],uv[u+1]],[x2,y2,z2,uv[u+2],uv[u+3]],[x3,y3,z3,uv[u+4],uv[u+5]]]);
      }else triangle(x1,y1,z1,uv[u],uv[u+1],x2,y2,z2,uv[u+2],uv[u+3],x3,y3,z3,uv[u+4],uv[u+5]);
    }
  }
  function illuminate(){
    const m=camera.matrixWorld.elements;
    const grain=getTexture(plaster).data;
    const power=1-outage.value,event=lightEvent.value;
    for(let row=0,idx=0;row<height;row++){
      const sy=(halfH-row)/focal;
      for(let col=0;col<width;col++,idx++){
        const address=idx*4;
        const sx=(col-halfW)/focal;
        const inv=depth[idx];
        pixels[address+3]=255;
        if(inv===0){pixels[address]=10;pixels[address+1]=15;pixels[address+2]=25;continue;}
        const d=1/inv;
        const dx=(sx*m[0]+sy*m[4]-m[8]),dy=(sx*m[1]+sy*m[5]-m[9]),dz=(sx*m[2]+sy*m[6]-m[10]);
        const x=m[12]+dx*d,y=m[13]+dy*d,z=m[14]+dz*d;
        const kind=tags[idx]&15,axis=tags[idx]>>4;
        const u=axis<2?z:x,v=axis===2||axis===3?z:y;
        const rand=((Math.floor(u*235)+76800)%768+(Math.floor(v*235)+76800)%768*768)*4;
        const noise=grain[rand]/255;
        let tint=bases[idx],f=.61+noise*.68;
        const a=(sx-.045)**2+(sy+.072)**2;
        const edge=Math.max(.56,1-.27*(sx*sx+sy*sy));
        let cone=light.value*Math.max(0,1.15-a*5.4)/(1+d*d*.032);
        const nx=x-7.5*Math.round(x/7.5),nz=z-8*Math.round(z/8);
        const facing=axis<2?dx:axis<4?dy:dz;
        const lab=x>21&&z<-38,cellar=z>18;
        const pool=lab?1/(1+((x-26.5)**2+(z+46)**2+(y-3.1)**2)*.14):
          1/(1+(nx*nx+nz*nz+(y-3.3)**2)*.21);
        const service=x>23&&z<-18&&z>-34;
        const sky=service?0:x<-23&&z<-18&&z>-34?.74:1/(1+.38*(z+(z<-26?34:18))**2);
        const fade=event.z?Math.max(0,1-((event.x-x)**2+(event.y-z)**2)/24)*event.z:0;
        const scale=power*bulbPower(x,z)*(1-fade);
        const red=emergency.value*Math.max(0,1-((z-17.5)**2+x*x)/295);
        let ambient=(.052+(.166+.465*pool)*scale)*(axis===3?.85:1)*(cellar||lab?.34:1);
        let warm=red*(.18+pool*.72)+.53/(1+(z-17.45)**2+x*x);
        if(lab)warm+=.72*pool*scale;
        let cool=sky*.29;
        let spec=0;
        cone*=.36+.64*Math.abs(facing);
        if(teamLight.count.value&&(kind<=6||kind===9||kind===12||kind===13&&d>=.4))
          cone+=teamLight.power(x,y,z,axis);
        if(kind===1){
          tint=y>1.43?0xc0ad8e:0x295a47;
          if(noise<.265)tint=0x897563;
          f*=.76+.38*noise;
          if(y<.3||y>3.18)f*=.71;
        }else if(kind===2){
          const tx=x/.46,tz=z/.46,ix=Math.floor(tx),iz=Math.floor(tz);
          tint=((ix+iz)&1)?0x524033:0x746258;
          if(tx-ix<.024||tz-iz<.024)f*=.49;
          const beam=1-Math.min(1,Math.abs((x-z*.69)/4-Math.round((x-z*.69)/4))*3.2);
          spec=(.38*sky*beam+.15*cone+.06*pool*scale)*noise;
        }else if(kind===6){
          ambient=.87;cone*=.56;f=1;cool=.03;warm*=.23;
        }else if(kind>=14){
          f=1;ambient=.78+(axis===2?.19:axis===3?-.20:0);warm=cool=cone=0;
        }else if(kind===13){
          const fill=axis===2?.23:axis===3?-.12:.06;
          f=1;
          if(d<.4){ambient=.79+fill;warm=cool=cone=0;}
          else{ambient+=.2+fill*.45;cone*=.68;}
        }else if(kind===7||kind===10||kind===11){
          f=1;ambient=kind===11?.69:1;warm=0;cool=0;cone=0;
        }else if(kind===8){
          f=1;ambient=scale*1.25;warm=red;cool=0;cone=0;
        }else if(kind===9)ambient+=.16;
        if(d<2&&(kind<6||kind===9||kind===12)){
          const proximity=Math.min(1,Math.max(0,(2-d*Math.sqrt(1+sx*sx+sy*sy))/1.62));
          ambient=Math.max(ambient,.265*proximity*proximity*(3-2*proximity));
        }
        const fog=1/(1+d*.037);
        const k=fog*edge*f;
        pixels[address]=(tint>>16)*k*(ambient*.84+warm+cool*.56+cone*1.04)+spec*195+(1-fog)*10;
        pixels[address+1]=((tint>>8)&255)*k*(ambient+warm*.129+cool*.78+cone*.85)+spec*220+(1-fog)*17;
        pixels[address+2]=(tint&255)*k*(ambient*1.18+warm*.038+cool+cone*.59)+spec*246+(1-fog)*28;
        if(winterFx.value.x){
          const a=Math.max(0,Math.min(1,(d-1)/4));
          for(let c=0;c<3;c++)pixels[address+c]+=(148+24*c-pixels[address+c])*a;
        }else if(d>.6&&winterFx.value.y){
          const wave=(x+z)*.57+(winterFx.value.y>.9?clock.value*2.9:0);
          for(let c=0;c<3;c++)pixels[address+c]+=33+33*Math.cos(wave+2.094*c);
        }else if(d>.6&&winterFx.value.z){
          for(let c=0;c<3;c++)pixels[address+c]*=1-.97*winterFx.value.z;
        }
      }
    }
  }
  function render(scene,camera){
    scene.updateMatrixWorld();
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
    depth.fill(0);glows.length=0;focal=halfH*camera.projectionMatrix.elements[5];
    scene.traverseVisible(obj=>{if(obj.isMesh)mesh(obj);else if(obj.isSprite)glows.push(obj);});
    illuminate();ctx.putImageData(image,0,0);
    ctx.globalCompositeOperation='lighter';
    for(const glow of glows){
      eyeVec.setFromMatrixPosition(glow.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      const d=-eyeVec.z;
      if(d<.05)continue;
      const x=Math.floor(halfW+eyeVec.x*focal/d),y=Math.floor(halfH-eyeVec.y*focal/d);
      if(x<0||y<0||x>=width||y>=height||depth[y*width+x]>1/Math.max(.05,d-.4))continue;
      const radius=glow.scale.x*focal/d*.5;
      const grad=ctx.createRadialGradient(x,y,0,x,y,radius);
      grad.addColorStop(0,'#'+glow.material.color.getHexString());grad.addColorStop(1,'#000000');
      ctx.globalAlpha=glow.material.opacity*.58;ctx.fillStyle=grad;
      ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  return {render,setSize:size,setPixelRatio:r=>{ratio=r;},setClearColor(){},capabilities:{getMaxAnisotropy:()=>1}};
}
