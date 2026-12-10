// The player's retained clue, painted onto bent paper in the first-person scene.
window.buildFieldNote=function(T,theme){
  const scene=new T.Scene(),lens=new T.PerspectiveCamera(42,1,.02,3);
  const hand=new T.Group();scene.add(hand);
  const sheet=document.createElement('canvas');sheet.width=1152;sheet.height=736;
  const c=sheet.getContext('2d'),old=theme==='palace',school=theme==='school';
  const form=school?'高二三班　随堂练习':old?'芸川驿　药匣签':'釜山 → 汉营　回程联';
  const base=old?'#c3ab80':school?'#d8d6ca':'#d9cdb1';
  c.fillStyle=base;c.fillRect(0,0,1152,736);
  let noise=49317;const random=()=>((noise=Math.imul(noise,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<38000;i++){c.fillStyle=random()>.48?'rgba(75,58,37,.10)':'rgba(255,251,230,.12)';c.fillRect(random()*1152,random()*736,random()*3+1,1);}
  const ink=old?'#483b2d':'#243b44',pencil='#32465a';
  function write(txt,x,y,px,color=ink,family='sans-serif'){c.fillStyle=color;c.font=px+'px '+family;c.fillText(txt,x,y);}
  function rule(x,y,w,color){c.fillStyle=color;c.fillRect(x,y,w,2);}
  write(old?'北渡　药船寄件':school?'송리고등학교　　2-3':'승차권　　돌아오는 표',72,67,26);
  write(form,70,159,61,ink,old?'serif':'sans-serif');
  rule(70,190,1010,ink);rule(70,197,1010,ink);
  const text=old?[
    ['箱记','银钱另装朱漆匣。药丸存旧木匣。'],
    ['西栈','桥未放，劳烦拉绞盘。'],
    ['东塘','船听双磬，先短后长。']
  ]:school?[
    ['金明淑','最后一题借我看。下课还你。'],
    ['朴正浩','西门听得见操场！我翻出去过。'],
    ['我','后门过去就是雨棚，别踩中间那块。']
  ]:[
    ['乘车人','成人　　　普通席　　04 车 12A'],
    ['回程','周五　18:40　釜山始发'],
    ['手写','周五回来吃饭。别光说“再看”。']
  ];
  text.forEach(([a,b],i)=>{
    const y=276+i*107;write(a,76,y,35);write(b,280,y,37,pencil,old?'serif':'sans-serif');rule(70,y+30,1010,'#93998a');
  });
  c.save();c.translate(176,623);c.rotate(-.021);write(old?'把匣子拿回西厢。':school?'这张别交，背面是我们仨的字。':'到家替我拍一下窗。　妈',0,0,34,'#614a36','serif');c.restore();
  c.save();c.translate(984,613);c.rotate(-.11);c.strokeStyle='#975d4b';c.lineWidth=5;c.strokeRect(-67,-36,134,59);write(old?'驿 医':school?'值 日':'车 票',-51,7,33,'#965644','serif');c.restore();
  const fold=c.createLinearGradient(0,350,0,384);fold.addColorStop(0,'rgba(61,56,48,0)');fold.addColorStop(.4,'rgba(61,56,48,.20)');fold.addColorStop(.48,'rgba(255,252,238,.53)');fold.addColorStop(1,'rgba(61,56,48,0)');c.fillStyle=fold;c.fillRect(0,350,1152,34);
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const geometry=new T.PlaneGeometry(.486,.31,28,20),positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i);
    positions.setZ(i,.014*Math.cos(x*13)+.007*Math.abs(y)*6+.004*Math.sin(x*28+y*15));
  }
  geometry.computeVertexNormals();
  const leaf=new T.Group();hand.add(leaf);
  leaf.add(new T.Mesh(geometry,new T.MeshStandardMaterial({map,roughness:.95,side:T.FrontSide})));
  let flipped=false,turn=0;
  if(theme==='rail'){
    const back=sheet.cloneNode(),b=back.getContext('2d');b.fillStyle='#b9ae98';b.fillRect(0,0,1152,736);
    const backMap=new T.CanvasTexture(back);backMap.colorSpace=T.SRGBColorSpace;backMap.anisotropy=4;
    const photo=new Image();photo.onload=()=>{
      b.save();b.translate(432,368);b.rotate(-.021);b.shadowColor='#61564c';b.shadowBlur=6;b.shadowOffsetY=3;
      b.fillStyle='#ecdfc7';b.fillRect(-370,-266,740,532);b.shadowBlur=b.shadowOffsetY=0;b.drawImage(photo,-355,-250,710,474);
      b.fillStyle='#524d49';b.font='24px serif';b.fillText('车辆基地　夜班组',-340,254);b.restore();
      b.save();b.translate(833,194);b.rotate(.036);b.fillStyle='#4b4c52';b.font='37px serif';
      ['送完你，我','去帮阿姨搬','那车行李。'].forEach((line,i)=>b.fillText(line,0,59*i));
      b.font='31px serif';b.fillText('东廊，三号。',0,275);b.strokeStyle='#4b4c52';b.lineWidth=3;b.beginPath();b.moveTo(5,309);b.lineTo(115,309);b.lineTo(115,350);b.lineTo(175,350);b.stroke();b.strokeRect(173,330,37,41);b.restore();backMap.needsUpdate=true;
    };photo.src=window.daybreakStaffPhoto;
    const other=geometry.clone();const uv=other.attributes.uv;for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));
    leaf.add(new T.Mesh(other,new T.MeshStandardMaterial({map:backMap,roughness:.88,side:T.BackSide})));
  }
  const weave=document.createElement('canvas');weave.width=weave.height=128;
  const wc=weave.getContext('2d');wc.fillStyle='#8c8a7a';wc.fillRect(0,0,128,128);
  for(let n=0;n<128;n+=2){wc.fillStyle=n%4?'#958f82':'#777970';wc.fillRect(n,0,1,128);wc.fillStyle='rgba(45,50,48,.23)';wc.fillRect(0,n,128,1);}
  const cloth=new T.CanvasTexture(weave);cloth.colorSpace=T.SRGBColorSpace;
  const glove=new T.MeshStandardMaterial({color:old?0xa78a6d:0x5d665f,map:cloth,bumpMap:cloth,bumpScale:.001,roughness:.90});
  function finger(x,y,z,sx,sy,sz,a){
    const m=new T.Mesh(new T.SphereGeometry(1,20,14),glove);
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.z=a;hand.add(m);
  }
  finger(-.251,-.172,-.021,.042,.084,.030,-.46);finger(-.221,-.139,.014,.026,.043,.022,-.64);
  finger(-.200,-.117,.027,.022,.031,.017,-.66);finger(-.197,-.112,.038,.016,.019,.008,-.68);
  for(let i=0;i<7;i++)finger(-.211+i*.0022,-.132+i*.0028,.041,.0016,.001,.001,-.54);
  scene.add(new T.HemisphereLight(0xfff0d7,0x776b5b,1.35));
  const key=new T.DirectionalLight(0xffe6c6,1.65);key.position.set(-1,2,2);scene.add(key);
  let lift=0;
  return {flip(){if(theme==='rail')flipped=!flipped;},render(renderer,aspect,raised,dt,reduced){
    lift+=((raised?1:0)-lift)*(1-Math.exp(-dt*(reduced?30:11)));
    if(lift<.008)return;
    if(lens.aspect!==aspect){lens.aspect=aspect;lens.updateProjectionMatrix();}
    hand.position.set(-.018,-.47*(1-lift)-.02,-Math.max(.56,.71/aspect));
    hand.rotation.set(-.12-.72*(1-lift),.048,-.032-.18*(1-lift));
    turn+=((flipped?Math.PI:0)-turn)*(1-Math.exp(-dt*(reduced?30:11)));
    leaf.rotation.y=turn;
    const auto=renderer.autoClear;renderer.autoClear=false;
    try{renderer.clearDepth();renderer.render(scene,lens);}finally{renderer.autoClear=auto;}
  }};
};
