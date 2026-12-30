// Coordinates in the model are in tenths of a metre. The pig faces +Z.
const pigToy=(()=>{
  const spot=core.pig;
  const prop=part(scene,spot.x,spot.y,spot.z,spot.turn);
  const shadow=pool(scene,spot.x,.670,spot.z,.39,.33,.79);
  const pink=0xf49b93,rose=0xde6869,blush=0xf9837a,ink=0x291e27;
  function oval(parent,x,y,z,w,h,d,color,rot,segments=12,style=13){
    const geometry=new T.SphereGeometry(1,segments,Math.max(6,segments*.66|0));
    piece(parent,geometry.scale(w,h,d),x,y,z,color,style,rot);
  }
  function line(parent,nodes,r,color,style=13){
    const curve=new T.CatmullRomCurve3(nodes.map(v=>new T.Vector3(...v)));
    piece(parent,new T.TubeGeometry(curve,nodes.length*2,r,6,false),0,0,0,color,style);
  }
  // Leave the rear polar cap out of the vinyl shell. The bevel and the
  // throat below occupy that opening, so the recess has real parallax.
  const shell=new T.SphereGeometry(1,36,24,0,PI*2,.34,PI-.34);
  shell.rotateX(-PI/2).scale(.908,.786,1.115);
  piece(prop,shell,0,-.045,-.06,pink,13);
  oval(prop,0,.191,.629,.867,.801,.789,0xffa49a,undefined,24);
  for(const s of [-1,1]){
    // Soft folded ears with a recessed inner patch.
    const ear=new T.SphereGeometry(1,14,10);
    const v=ear.attributes.position;
    for(let i=0;i<v.count;i++){
      const y=v.getY(i),f=1-.5*y;
      v.setXYZ(i,v.getX(i)*.27*f+s*.11*y,y*.394,v.getZ(i)*.14*f+Math.max(0,y)**2*.14);
    }
    ear.computeVertexNormals();
    piece(prop,ear,s*.551,.871,.55,0xee877d,13);
    oval(prop,s*.557,.887,.681,.157,.234,.05,0xc54f54,[.14,0,-s*.3]);
    // Painted eyes and cheeks follow the curve of the face.
    oval(prop,s*.404,.413,1.274,.101,.121,.068,ink,[-.27,s*.53,0],16);
    oval(prop,s*.402-.018,.455,1.337,.029,.03,.021,0xfff9df,undefined,9);
    oval(prop,s*.595,.117,1.196,.148,.083,.024,blush,[.09,s*.736,.08*s]);
    line(prop,[[s*.34,.611,1.2],[s*.408,.627,1.159],[s*.477,.604,1.142]],.018,0xa5544c);
    for(const z of [-.677,.486]){
      oval(prop,s*.479,-.674,z,.238,.348,.24,0xe68b83,[0,0,s*.14]);
      oval(prop,s*.505,-.945,z,.221,.144,.235,0xb85253);
      line(prop,[[s*.56,-1.041,z+.163],[s*.515,-.968,z+.226],[s*.5,-.898,z+.208]],.014,0x793d47);
    }
  }
  // Moulded snout, nostrils with a lip, and a tiny smile.
  oval(prop,0,.121,1.381,.408,.263,.173,rose,undefined,20);
  oval(prop,0,.119,1.468,.389,.24,.137,0xff9288,undefined,20);
  for(const s of [-1,1]){
    oval(prop,s*.134,.125,1.591,.063,.099,.022,0x742f3a,[0,s*.135,-s*.12]);
    oval(prop,s*.135,.136,1.609,.042,.068,.011,0x44202a,[0,s*.135,-s*.12]);
  }
  line(prop,[[-.227,-.148,1.313],[-.13,-.215,1.3],[0,-.236,1.293],[.13,-.215,1.30],[.227,-.148,1.313]],.02,0x87343f);
  // Blue bow clipped behind one ear, with a pair of brass rivets.
  for(const s of [-1,1]){
    oval(prop,-.612+.14*s,.752+.059*s,.852,.17,.109,.066,0x30798b,[0,-.36,.42+s*.32]);
    oval(prop,-.613+.16*s,.765+.059*s,.904,.056,.046,.017,0x195369);
  }
  oval(prop,-.602,.766,.927,.081,.078,.068,0xf6bf65);
  // Spring tail above the circular air valve. Its dark centre is visible
  // when the character turns the toy around during the first sentence.
  const tail=[];
  for(let i=0;i<=17;i++){
    const a=2.65-i*.47,r=.206-i*.006;
    tail.push([.145+r*Math.cos(a),.434+r*Math.sin(a),-.84-i*.028]);
  }
  line(prop,tail,.061,rose);
  oval(prop,...tail.at(-1),.061,.061,.061,rose);
  function valve(profile,color){
    const lathe=new T.LatheGeometry(profile.map(([r,d])=>new T.Vector2(r,d)),36);
    piece(prop,lathe,0,-.045,0,color,13,[-PI/2,0,0]);
  }
  valve([[.339,1.046],[.336,1.119],[.308,1.16],[.27,1.173]],rose);
  valve([[.27,1.173],[.251,1.195],[.217,1.197],[.196,1.166]],0xffe1ad);
  valve([[.196,1.166],[.183,1.11],[.177,1.044]],0x69343a);
  valve([[.177,1.044],[.139,.905],[0,.905]],0x170f18);

  // The left glove holds the toy. The right hand keeps its flashlight.
  const grip=part(camera,0,0,0),glove=part(grip,0,0,0);
  bar(glove,[-2.2,-3.18,.98],[-.64,-1.19,.07],.72,0x263e71,11,14,.474);
  bar(glove,[-.99,-1.65,.26],[-.78,-1.38,.13],.53,0x162442,11,14,.5);
  bar(glove,[-1.28,-2,.42],[-1.2,-1.9,.37],.593,0xd5ccba,11,14,.576);
  oval(glove,-.181,-1.056,.032,.87,.413,.664,0x232433,[0,0,.14],14,11);
  const thumb=part(glove,-.675,-.945,.461);
  line(thumb,[[0,0,0],[-.28,.302,.017],[-.266,.573,-.022],[-.184,.761,-.042]],.165,0x232533,11);
  oval(thumb,-.183,.773,-.046,.164,.195,.162,0x373a44,[0,0,-.27],10,11);
  const fingers=part(glove,.49,-1.045,0);
  for(let i=0;i<4;i++){
    const z=.444-i*.29,h=.752-Math.abs(i-1)*.071;
    line(fingers,[[0,0,z],[.289,.182,z],[.433,.448,z],[.38,h,z]],.138,0x242636,11);
    oval(fingers,.38,h,z,.129,.15,.13,0x3c3f4b,undefined,9,11);
  }
  bake();
  carryProps.pig=prop;
  const spareGlove=glove.clone();
  const held=prop.clone();
  held.position.set(0,0,0);
  grip.add(held);
  prop.scale.setScalar(.109);
  grip.visible=false;
  for(const avatar of avatars){
    const copy=prop.clone();
    avatar.hands[1].add(copy);
    copy.position.set(0,-.39,-.132);
    copy.rotation.set(-1.1,PI,0);
    copy.visible=false;
    avatar.toy=copy;
  }

  const clamp01=v=>clamp(v,0,1);
  function ease(t,a,b){
    const u=clamp01((t-a)/(b-a));
    return u*u*(3-2*u);
  }
  function squeeze(toy,time){
    const dt=time-toy.press;
    return ease(dt,0,.098)*(1-ease(dt,.125,.325))-.094*Math.sin(PI*clamp01((dt-.31)/.107));
  }
  function inspection(age,toy,time){
    const repeat=time-toy.inspectAt;
    if(repeat>=0&&repeat<4.2)age=repeat*1.6;
    const lifting=ease(age,0,.53)*(1-ease(age,5.91,6.65));
    const turn=ease(age,.78,2.13)+ease(age,3.98,5.54);
    const back=ease(age,1.58,2.39)*(1-ease(age,3.77,4.59));
    const adjust=Math.sin(PI*turn);
    return {lifting,turn,back,adjust,age};
  }
  function carry(avatar,q,time){
    const toy=q.pig;
    const visible=!!toy?.out&&core.handsFree(q);
    avatar.toy.visible=visible;
    if(!visible)return;
    const up=ease(time-toy.at,0,.48);
    const press=squeeze(toy,time);
    const {turn,lifting,adjust}=inspection(time-toy.at,toy,time);
    avatar.arms[1].rotation.x=.94*up+press*.09+lifting*.47;
    avatar.toy.rotation.set(-1.42-.14*up,PI+turn*PI,.19*adjust);
    avatar.toy.scale.set(.097*(1-.23*press),.097*(1+.11*press),.097*(1+.04*press));
  }

  const startPos=new T.Vector3(),startRot=new T.Quaternion();
  let source=null,started=0,played=-1,raised=0,lastOut=false,tipUntil=0,startSize=0;
  function stop(){
    if(source){
      played=Math.max(played,ctx.currentTime-started);
      source.onended=null;source.stop();source=null;
    }
    grip.visible=false;
    setHidden($('pigCaption'),true);setHidden($('pigAction'),true);
  }
  function reset(){
    stop();played=-1;raised=0;lastOut=false;tipUntil=0;startSize=0;
  }
  function speak(age){
    // Use the playback clock for subtitles. On resuming a paused round,
    // start at the corresponding offset instead of repeating the joke.
    const line=samples['pig-line'];
    const offset=Math.max(age-spot.voiceAt,played);
    if(line&&offset>=0&&offset<line.duration&&!source){
      const voice=ctx.createBufferSource();
      voice.buffer=line;
      connectSound(voice,1.05,null);
      source=voice;
      started=ctx.currentTime-offset;
      voice.onended=()=>{if(source===voice){source=null;played=line.duration;}};
      voice.start(0,offset);
    }
    const at=source?ctx.currentTime-started:offset;
    const caption=$('pigCaption');
    const words=at>=0&&at<2.96?'Зачем сзади этой игрушки-свиньи сделали дырку?':
      at>=3.66&&at<6?'Даже не хочу думать, чё с ней делали там.':'';
    setHidden(caption,!words||hiddenUI||pin!==null||keys.has('KeyJ'));
    if(caption.textContent!==words)caption.textContent=words;
    return at+spot.voiceAt;
  }

  function render(g,p,viewer,t,dt,active){
    const time=g.elapsed+(network?clamp((performance.now()-network.last)*.001,0,.35):0);
    const toy=viewer.pig;
    prop.visible=shadow.visible=!toy&&dist(viewer,spot)<19;
    const ready=!!toy&&g.elapsed-toy.at>=spot.ready;
    const free=active&&!g.end&&!!toy&&core.handsFree(viewer);
    const mine=free&&viewer===p&&core.amount(viewer,'pig')>0;
    const action=$('pigAction');
    let age=toy?time-toy.at:0;
    if(!mine)stop();
    else{
      age=speak(age);
      if(lastOut!==toy.out){
        lastOut=toy.out;tipUntil=ready?age+3.1:spot.ready+7;
      }
      setHidden(action,!ready||!$('pigCaption').hidden||age>tipUntil||hiddenUI||pin!==null||keys.has('KeyJ')||keys.has('Tab')||!!viewer.equipped&&!toy.out);
      const hint=toy.out?'ЛКМ · сжать　 I · осмотреть　 G · убрать　 Q · бросить':'G · Достать свинку';
      if(!action.hidden&&action.textContent!==hint)action.textContent=hint;
    }
    raised=free&&(!viewer.equipped||toy.out)?clamp01(raised+(toy.out?1:-1)*dt*4.4):0;
    grip.visible=free&&raised>0;
    setHidden($('reticle'),grip.visible&&toy.out&&(!ready||time-toy.inspectAt<4.2));
    if(!grip.visible)return;
    const {lifting:inspect,turn,back,adjust,age:phase}=inspection(age,toy,time);
    const lift=age<.55?1:ease(raised,0,1);
    const press=squeeze(toy,time);
    const f=Math.tan(camera.fov*PI/360);
    const width=Math.min(camera.aspect,1.45);
    const depth=.171, halfH=f*depth;
    const scale=halfH*(.166+.131*inspect+.095*back)*Math.min(1,camera.aspect*1.35);
    const sway=.013*Math.sin(walking*.5)*bob;
    const x=-.445*width*(1-inspect)-.072*inspect+.071*adjust+.067*back;
    const y=-.52+.456*inspect+.059*back+.019*Math.sin(t*1.65)+.016*Math.sin(walking)*bob;
    grip.position.set(halfH*(x+sway),halfH*(y-1.11*(1-lift)+press*.05),-depth);
    grip.scale.setScalar(scale);
    grip.rotation.z=.044*Math.sin(t*1.75)+.068*(1-inspect)-.085*press-.18*adjust;
    const turnY=.51*(1-inspect)-.12*inspect+turn*PI+.17*back*Math.sin((phase-2)*1.8);
    held.rotation.set(-.158+.19*inspect-.061*back+.22*adjust+.095*press,turnY,.046*Math.sin(phase*3),'YXZ');
    held.position.y=-.065*press+.113*Math.abs(adjust);
    held.scale.set(1-.245*press,1+.12*press,1+.055*press);
    fingers.position.x=.49-.2*press+.31*Math.abs(adjust);
    thumb.position.x=-.675+.18*press-.12*Math.abs(adjust);
    fingers.rotation.z=-.2*Math.abs(adjust);
    thumb.rotation.z=.25*Math.abs(adjust);
    glove.rotation.z=.085*press+.19*adjust;
    glove.rotation.y=.56*adjust;
    glove.position.y=0;
    if(age<.55){
      // Match the projected size, angle and location on the blanket before
      // lifting. The view is free to turn during the one-handed pickup.
      if(!startSize){
        startRot.copy(camera.quaternion).invert();
        startPos.copy(prop.position).sub(camera.position).applyQuaternion(startRot);
        const ratio=depth/Math.max(.4,-startPos.z);
        startSize=prop.scale.x*ratio;
        startPos.multiplyScalar(ratio);
        startPos.x=clamp(startPos.x,-halfH*width,halfH*width);
        startPos.y=clamp(startPos.y,-halfH,halfH);
        startPos.z=-depth;
        startRot.multiply(prop.quaternion);
      }
      const reach=ease(age,.08,.55);
      grip.position.lerp(startPos,1-reach);
      grip.position.y+=halfH*.105*Math.sin(PI*reach);
      grip.scale.setScalar(startSize+(scale-startSize)*reach);
      grip.rotation.z*=reach;
      held.quaternion.slerp(startRot,1-reach);
      glove.position.y=-1.42*(1-ease(age,0,.17));
    }
  }
  return {render,carry,stop,reset,spareGlove};
})();
