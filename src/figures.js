
// The face is a camera-facing mesh. Each vertex is located in source-photo pixels.
const photos=INCLUDE_PHOTOS;
const pictures=await Promise.all(photos.map(uri=>new T.TextureLoader().loadAsync(uri)));
const portrait=pictures[2];
const outline=new T.Shape();
outline.moveTo(160,93);
outline.bezierCurveTo(197,55,292,24,396,26);
outline.bezierCurveTo(441,25,467,39,506,41);
outline.bezierCurveTo(548,41,632,56,667,80);
outline.bezierCurveTo(637,100,652,111,615,137);
outline.bezierCurveTo(626,150,606,167,592,169);
outline.bezierCurveTo(578,202,520,235,465,251);
outline.bezierCurveTo(435,260,391,260,356,252);
outline.bezierCurveTo(310,243,235,209,196,166);
outline.bezierCurveTo(169,162,136,127,178,132);
outline.lineTo(160,93);
const portraitFace = new T.ShapeGeometry(outline,14);
const coords=portraitFace.getAttribute('position');
const faceUV=portraitFace.getAttribute('uv');
for(let i=0;i<coords.count;i++){
  const px=coords.getX(i),py=coords.getY(i);
  faceUV.setXY(i,px/761,1-py/291);
  coords.setXY(i,(px-411)/266,(138-py)/139);
}
portraitFace.setIndex(Array.from(portraitFace.index.array).reverse());
portraitFace.computeVertexNormals();
const faces=pictures.map((texture,i)=>{
  const mesh=part(scene,0,0,0);
  mesh.visible=false;
  if(i===2){
    piece(mesh,portraitFace,0,0,0,0xffffff,6,[0,0,0],portrait);
  }else{
    const [x,y,w,h]=[[.214,.207,.569,.694],[.213,.23,.561,.631],[],[.236,.13,.688,.85],
      [.03,.027,.948,.917],[.22,.236,.561,.639],[.303,.035,.479,.744]][i];
    const geo=new T.CircleGeometry(1,48);
    const uv=geo.attributes.uv;
    for(let k=0;k<uv.count;k++)uv.setXY(k,x+uv.getX(k)*w,1-y-h+uv.getY(k)*h);
    geo.scale(i===1?1.83:.825,.958,1);
    piece(mesh,geo,0,0,0,0xffffff,6,[0,0,0],texture);
  }
  return mesh;
});
const floatingShadow=pool(scene,.84,.008,-4.43,2.77,2.65,.91);

const lamp=part(camera,.276,-.225,-.305,.27);
lamp.rotation.x=.145;
const beamGlow=halo(lamp,0,.013,-.349,.29,.26,0xffd385,.49);


// Rings are [height, half width, half depth, depth offset, side offset].
// Use a softly squared cross-section on the pack, rounder on the hood.
function garment(root,levels,color,segments=12,square=.84,wrinkle=.01,kind=9){
  const vertices=[];
  const profile=v=>Math.sign(v)*Math.pow(Math.abs(v),square);
  const rows=levels.map(([y,w,d,z=0,x=0])=>{
    const row=[];
    for(let i=0;i<segments;i++){
      const angle=2*PI*i/segments;
      const shift=(rnd()-.5)*wrinkle;
      row.push([x+(w+shift)*profile(Math.cos(angle)),y+shift*.6,z+(d+shift)*profile(Math.sin(angle))]);
    }
    return row;
  });
  for(let j=1;j<rows.length;j++){
    const lo=rows[j-1],hi=rows[j];
    for(let i=0;i<segments;i++){
      const k=(i+1)%segments;
      vertices.push(...lo[i],...hi[i],...hi[k],...hi[k],...lo[k],...lo[i]);
    }
  }
  for(const [row,reverse] of [[rows[0],false],[rows[rows.length-1],true]]){
    for(let i=1;i<segments-1;i++){
      if(reverse)vertices.push(...row[0],...row[i+1],...row[i]);
      else vertices.push(...row[0],...row[i],...row[i+1]);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.computeVertexNormals();
  piece(root,geo,0,0,0,color,kind);
}
function avatar(color){
const person=part(scene,0,0,0);
const legs=[],arms=[];
const navy=0x284384,charcoal=0x242631,yellow=core.palette[color];
const jacket=part(person,0,.865,0);
jacket.rotation.x=-.19;
garment(jacket,[
  [-.048,.154,.118],[.006,.183,.124],[.046,.204,.127],[.075,.189,.119],
  [.119,.192,.118],[.182,.16,.108],[.267,.192,.132],[.41,.2,.125],
  [.513,.221,.102],[.57,.14,.088],[.59,.094,.084]
],navy,14,.86,.021);
garment(jacket,[[-.053,.177,.125],[0,.186,.126]],0x172b52);
for(const s of [-1,1]){
  const arm=part(jacket,s*.193,.478,0);
  arms.push(arm);
  arm.rotation.z=s*.235;
  garment(arm,[[-.312,.067,.067],[-.293,.084,.085],[-.235,.072,.077],
    [-.164,.076,.087],[-.085,.087,.088],[.008,.086,.091],[.057,.05,.059]],navy);
  garment(arm,[[-.178,.085,.096],[-.119,.09,.097]],0xe1dcc7,12,.87,.002);
  const lower=part(arm,0,-.268,0);
  lower.rotation.x=s>0?.67:.56;
  garment(lower,[[-.316,.052,.054],[-.274,.053,.058],[-.24,.07,.07],
    [-.185,.063,.071],[-.134,.08,.079],[-.053,.082,.08],[.022,.059,.065]],navy);
  garment(lower,[[-.312,.053,.053],[-.28,.054,.06]],0x172544);
  garment(lower,[[-.431,.034,.048],[-.405,.051,.056],[-.35,.055,.068],
    [-.313,.044,.05],[-.284,.037,.039]],0x181b24);
  if(s<0){
    bar(lower,[0,-.368,.095],[0,-.368,-.19],.029,0x151617);
    bar(lower,[0,-.368,-.16],[0,-.368,-.24],.035,0x272d32,0,10,.053);
    bar(lower,[0,-.368,-.236],[0,-.368,-.244],.043,0xffe6af,8);
  }
  const thigh=part(person,s*.095,.879,0);
  legs.push(thigh);
  thigh.rotation.z=s*.12;
  garment(thigh,[[-.434,.076,.071],[-.374,.078,.079],[-.329,.078,.085],[-.231,.086,.093],
    [-.105,.096,.106],[.017,.099,.098]],charcoal,12,.88,.015);
  const shin=part(thigh,0,-.396,0);
  shin.rotation.x=-.14;
  garment(shin,[[-.418,.062,.059],[-.387,.084,.069],[-.335,.072,.069],[-.303,.086,.067],
    [-.209,.073,.075],[-.149,.068,.071],[-.054,.085,.087],[.041,.071,.074]],0x262831,11,.84,.019);
  bar(thigh,[s*.092,-.041,0],[s*.079,-.341,0],.011,0x777979);
  bar(shin,[s*.079,-.032,0],[s*.072,-.372,0],.009,0x6a6d74);
  const shoe=part(shin,0,-.392,0);
  shoe.rotation.x=.1;
  garment(shoe,[[-.097,.069,.153,-.063],[-.06,.07,.153,-.063]],0xaea698,12,.59,.002);
  garment(shoe,[[-.068,.068,.147,-.063],[-.023,.073,.135,-.058],[.014,.064,.091,-.008],
                [.061,.051,.069,0]],0x17181c,12,.6,.003);
  box(shoe,0,-.018,.085,.091,.022,.012,0xb4b2a1);
}
const head=part(jacket,0,.535,-.018);
garment(head,[
  [-.057,.142,.124,.032],[.002,.155,.145,.036],[.052,.128,.145,.006],
  [.113,.133,.154],[.213,.13,.144,-.016],[.269,.107,.116,-.02],[.299,.065,.073,-.026],
  [.307,.034,.042,-.028]
],0x21366b,14,.81,.012);
garment(head,[[.048,.072,.03,-.104],[.118,.099,.038,-.131],[.211,.092,.03,-.136],[.237,.064,.01,-.127]],0x10111a);
garment(head,[[.14,.074,.04,-.144],[.183,.081,.028,-.148]],0xb07c60);
for(const s of [-1,1]){
  box(head,s*.039,.159,-.175,.029,.009,.009,0x161111);
}
garment(head,[[.033,.073,.032,-.114],[.107,.097,.039,-.149],[.149,.082,.044,-.145]],0x151720);
for(const side of [-1,1]){
  const x=side*.144;
  bar(jacket,[x,.286,-.127],[x,.559,-.072],.024,0x956525);
  bar(jacket,[x,.554,-.076],[x,.546,.118],.029,0xffc448);
  bar(jacket,[x,.546,.118],[x,.419,.171],.026,0xce9535);
  bar(jacket,[side*.171,.128,-.044],[side*.155,.152,.173],.023,0x171a20);
}
const pack=part(jacket,0,.084,.188);
garment(pack,[[-.01,.135,.071],[.024,.171,.09],[.27,.167,.089],
  [.353,.154,.073],[.398,.108,.051],[.407,.067,.04]],yellow,18,.5,.005);
garment(pack,[[.033,.144,.035,.092],[.047,.17,.052,.093],
  [.246,.163,.048,.095],[.268,.141,.029,.09]],yellow,16,.47,.003);
for(const sign of [-1,1]){
  bar(pack,[sign*.155,.044,.1],[sign*.158,.247,.093],.008,0x40342a);
}
bar(pack,[-.143,.269,.121],[.143,.269,.121],.008,0x35271c);
bar(pack,[.114,.27,.12],[.121,.224,.139],.009,0x292321);
bar(pack,[-.101,.36,.078],[.09,.36,.078],.014,0x615130);
const patch=texture(128,128,(c,w,h)=>{
 c.fillStyle=yellow;c.fillRect(0,0,w,h);
 c.fillStyle='#fffaec';c.textAlign='center';c.font='bold 110px sans-serif';c.fillText(core.symbols[color],64,99);
});
panel(pack,0,.151,.152,.19,.187,0,patch,7);
const ground=pool(scene,0,.01,0,1.44,1.51);
const lampLight=halo(person,-.31,1.1,-.38,.54,.54,0xffd791,.78);
return {person,legs,arms,ground,lampLight};
}
const avatars=core.palette.map((_,i)=>avatar(i));
bake();
const phantom=faces[5].clone();
const flashFace=faces[2].clone();
scene.add(phantom,flashFace);
// Flashlight model in first-person space.
function barrel(zStart,zEnd,ra,rb,color,kind=11){
  bar(lamp,[0,0,zStart],[0,0,zEnd],ra,color,kind,18,rb);
}
barrel(.143,-.229,.042,.042,0x252730);
barrel(-.18,-.266,.046,.069,0x34343a);
barrel(-.266,-.344,.068,.069,0x1b1c22);
for(let i=0;i<5;i++)barrel(-.186-i*.017,-.192-i*.017,.05+i*.004,.05+i*.004,0x18191d);
for(const z of [-.268,-.294,-.321,-.34])barrel(z,z-.006,.072,.072,0x393942);
barrel(-.345,-.353,.071,.069,0xc49256,9);
beamGlow.position.set(-.043,.053,-.358);
const lens=halo(lamp,-.045,.051,-.357,.118,.123,0xffe6aa,.56);
bar(lamp,[.18,-.176,.176],[.058,-.084,-.062],.157,0x24386c,11,12,.073);
bar(lamp,[.06,-.087,-.044],[.049,-.06,-.068],.078,0x142344,11,12,.074);
for(let i=0;i<4;i++){
  const z=-.019-i*.031;
  bar(lamp,[.059,-.041,z],[-.046,-.024,z-.003],.023,0x141721,11,10,.019);
  bar(lamp,[-.044,-.024,z-.003],[-.052,.014,z-.007],.019,0x3e4148,11,10,.016);
}
bar(lamp,[.047,-.033,-.006],[.046,.033,-.131],.034,0x242429,11,10,.027);
