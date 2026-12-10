/* Platform 02 annex. Each cell has a floor, ceiling, and physical perimeter walls. */
window.buildRailAnnex=function(T,scene,api){
  const grid=[
    '   .   ','   .   ',' ..... ',' ... . ',' .   . ',' ... ..','   . ..','   ....',
    ' ..... ',' ..  . ',' ... ..',' . . ..',' ... ..','   ... ','   .   ','   .   '
  ];
  const tile=4,X=c=>9+(c-3)*tile,Z=r=>-26-r*tile;
  const cell=(c,r)=>grid[r]?.[c]==='.';
  const group=new T.Group();group.name='Night dispatch annex';scene.add(group);
  const cube=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(.5,.5,1,16),sphere=new T.SphereGeometry(.5,12,8),batches=new Map(),tmp=new T.Object3D();
  const solid=(color,roughness=.76,metalness=.1)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const texture=(key,shade,n)=>{
    const map=new T.TextureLoader().load(window.DepotSurfaceMaps[key]);map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping;map.repeat.set(n,n);
    return new T.MeshStandardMaterial({color:shade,map,roughness:key==='steel'?.47:.87,metalness:key==='steel'?.51:.04,bumpMap:map,bumpScale:.0018});
  };
  const lower=texture('paint',0x617469,1.3),wall=texture('concrete',0xacaa96,1.3),floor=texture('floor',0x817e69,2),iron=texture('steel',0x727975,1.2),wood=solid(0x655341),black=solid(0x242a29),gold=solid(0xbe9652,.55,.31),paper=solid(0xc9bd99),brown=solid(0x765540),blue=solid(0x37536b);
  const light=new T.MeshBasicMaterial({color:0xe9d8a6}),red=new T.MeshBasicMaterial({color:0xc67757}),green=new T.MeshBasicMaterial({color:0x9bd5ac});
  function put(g,m,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const id=g.uuid+m.uuid;let a=batches.get(id);if(!a){a={g,m,ms:[]};batches.set(id,a);}
    tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz);tmp.scale.set(w,h,d);tmp.updateMatrix();a.ms.push(tmp.matrix.clone());
  }
  const box=(...a)=>put(cube,...a);
  function wallFace(x,z,dx,dz){
    const side=dx!==0,xx=x+dx*2,zz=z+dz*2;
    box(wall,xx,2.1,zz,side?.14:4,2.18,side?4:.14);
    box(lower,xx,.54,zz,side?.15:4,1.10,side?4:.15);
    box(iron,xx-dx*.09,1.05,zz-dz*.09,side?.045:4,.041,side?4:.045);
    box(black,xx-dx*.055,.08,zz-dz*.055,side?.11:4,.16,side?4:.11);
  }
  function board(x,y,z,w,h,lines,bg='#24383b',fg='#e8dfbd',ry=0){
    const cv=document.createElement('canvas');cv.width=768;cv.height=300;const c=cv.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,768,300);
    c.strokeStyle='#c2b17b';c.lineWidth=4;c.strokeRect(10,10,748,280);
    lines.forEach((v,i)=>{c.fillStyle=i?fg:'#eadcb5';c.font=(i?'38':'bold 60')+'px "Microsoft YaHei",sans-serif';c.fillText(v,34,88+i*77,694);});
    const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx,color:0xbbc5b5,side:T.DoubleSide}));
    m.position.set(x,y,z);m.rotation.y=ry;group.add(m);return m;
  }
  function lamp(x,z,amber){
    box(iron,x,3.04,z,1.55,.14,.32);box(amber?light:green,x,2.955,z,1.42,.022,.21);
  }
  for(let r=0;r<grid.length;r++)for(let c=0;c<7;c++)if(cell(c,r)){
    const x=X(c),z=Z(r);box(floor,x,-.093,z,4.01,.18,4.01);box(wall,x,3.24,z,4.01,.22,4.01);
    for(const [dc,dr] of [[0,1],[0,-1],[-1,0],[1,0]])if(!cell(c+dc,r+dr)&&!(r===0&&dr===-1))wallFace(x,z,dc,-dr);
    if((r+c)%3===0)lamp(x,z,r%2);
    if(r%3===0){box(iron,x+1.50,2.87,z,.071,.074,3.98);box(iron,x+1.62,2.87,z,.067,.067,3.98);}
    if((r+c)%4===0)box(gold,x,0.008,z,.075,.009,3.94);
  }
  board(9,2.92,-25.99,2.78,.53,['夜间调度所','야간 운전실     /     NIGHT DISPATCH']);
  board(X(3),1.96,Z(2)+1.2,2.35,.67,['← 调度值班　 行李寄存 →','OPERATIONS　　　　　LOST PROPERTY']);
  const desk={x:X(1),z:Z(3)},keys={x:X(5),z:Z(6)},panel={x:X(1),z:Z(9)},cage={x:X(6),z:Z(11)},exit={x:X(3),z:Z(15)};
  const targets={desk,keys,panel,cage,exit};
  for(let j=0;j<4;j++){box(iron,desk.x-1.6+j*.86,.40,desk.z-.98,.075,.80,.62);}
  box(wood,desk.x,.84,desk.z-.99,3.55,.10,1.02);
  box(black,desk.x-.5,.97,desk.z-1.14,.91,.15,.41);
  for(let i=0;i<5;i++)box(i===3?red:paper,desk.x-.81+i*.15,1.06,desk.z-1.09,.105,.038,.12);
  for(let i=0;i<4;i++){box(paper,desk.x+.6+i*.008,.912+i*.014,desk.z-.84,.46,.012,.31,0,.19,0);}
  board(desk.x,1.70,desk.z-1.48,2.7,.76,['值班簿　末次发车','02 → 职工门　　01 → 旧检修库','钥匙借出　07　｜　失物招领']);
  for(let i=0;i<3;i++){const x=keys.x-1.18+i*1.12;box(i===1?blue:lower,x,1.02,keys.z-1.36,1.07,2.04,.55);
    for(let j=0;j<7;j++)box(black,x,1.73-j*.039,keys.z-1.077,.50,.014,.025);
    box(iron,x+.32,1.04,keys.z-1.045,.04,.18,.05);board(x,1.39,keys.z-1.07,.68,.27,[['03','07','11'][i]]);
    for(const dy of [.27,1.48]){box(iron,x-.43,dy,keys.z-1.071,.11,.14,.035);
      for(const s of [-1,1])put(cyl,black,x-.43,dy+s*.046,keys.z-1.045,.021,.015,.021,Math.PI/2);}
    for(let n=0;n<6;n++)box(iron,x-.24+.064*n,.21+.027*Math.sin(n+i),keys.z-1.075,.088,.005,.009,0,0,n*.23);}
  const keyring=new T.Group();keyring.position.set(keys.x,1.11,keys.z-1.02);group.add(keyring);
  for(const [g,x,y] of [[new T.TorusGeometry(.064,.009,8,24),0,0],[new T.BoxGeometry(.025,.12,.02),-.025,-.103],[new T.BoxGeometry(.053,.028,.022),-.013,-.156]]){
    const m=new T.Mesh(g,gold);m.position.set(x,y,0);keyring.add(m);}
  function instrumentFace(x,y,z,w,h,paint){
    const cv=document.createElement('canvas');cv.width=768;cv.height=600;const c=cv.getContext('2d');
    paint(c,cv.width,cv.height);const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
    const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tx,roughness:.65,metalness:.10}));
    face.position.set(x,y,z);group.add(face);
  }
  const leverArms=[];
  box(iron,panel.x,1.24,panel.z-1.39,3.58,2.32,.62);
  for(let i=0;i<2;i++){const x=panel.x+(i?.84:-.84);box(black,x,1.37,panel.z-1.025,1.08,1.32,.09);
    instrumentFace(x,1.37,panel.z-.975,1.03,1.27,(c,w,h)=>{
      c.fillStyle='#414a45';c.fillRect(0,0,w,h);
      for(let j=0;j<650;j++){c.fillStyle=j%3?'rgba(26,30,27,.17)':'rgba(220,221,194,.13)';c.fillRect(j*221%w,j*179%h,2+j*13%41,1);}
      c.fillStyle='#c9c4a8';c.fillRect(35,35,w-70,136);c.fillStyle='#323a39';c.font='bold 83px monospace';c.fillText(i?'02':'01',60,131);
      c.font='bold 33px "Malgun Gothic",sans-serif';c.fillText(i?'직원 출입문':'정비고',225,94);c.font='20px monospace';c.fillText(i?'STAFF  EXIT':'SERVICE  SHED',228,136);
      c.strokeStyle='#c4c0a4';c.lineWidth=3;c.strokeRect(39,201,w-78,349);
      c.fillStyle='#d5ccab';c.font='19px monospace';c.fillText('CLOSE',76,251);c.fillText('OPEN',76,480);c.fillText('NIGHT / IL-'+(i?'02':'01'),397,530);
      for(let j=0;j<7;j++){c.fillStyle='#b9bca1';c.fillRect(124,289+j*21,j%3?16:31,3);}
    });
    for(const sx of [-.47,.47])for(const sy of [.78,1.96])put(cyl,iron,x+sx,sy,panel.z-.957,.039,.017,.039,Math.PI/2);
    box(iron,x,1.26,panel.z-.933,.27,.54,.07);box(black,x,1.26,panel.z-.887,.159,.413,.023);
    for(const sx of [-.13,.13])put(cyl,gold,x+sx,1.24,panel.z-.868,.101,.047,.101,0,0,Math.PI/2);
    const arm=new T.Group();arm.position.set(x,1.25,panel.z-.856);group.add(arm);leverArms.push(arm);
    for(const [g,m,xx,yy,zz,ww,hh,dd,rz] of [[cube,iron,-.057,0,.135,.029,.045,.30,0],[cube,iron,.057,0,.135,.029,.045,.30,0],[cyl,brown,0,0,.29,.097,.325,.097,Math.PI/2]]){
      const piece=new T.Mesh(g,m);piece.position.set(xx,yy,zz);piece.rotation.z=rz;piece.scale.set(ww,hh,dd);arm.add(piece);}
    arm.rotation.x=.90;
    for(const xx of [-.485,.485])box(iron,x+xx,1.35,panel.z-.952,.028,1.16,.024);
  }
  // Two armoured cable glands and six clipped conductors run from the panel
  // body to the overhead tray. The case has depth and can be seen obliquely.
  for(let i=0;i<6;i++){
    const x=panel.x+.73+i*.102;
    put(cyl,i%2?black:brown,x,2.68,panel.z-1.42,.050,.62,.050);
    put(cyl,iron,x,2.43,panel.z-1.42,.084,.093,.084);
    for(const y of [2.59,2.86])box(iron,x,y,panel.z-1.389,.07,.029,.028);
  }
  for(const s of [-1,1]){box(black,panel.x+s*1.52,1.44,panel.z-1.068,.26,.56,.035);
    for(let i=0;i<9;i++)box(iron,panel.x+s*1.52,1.21+i*.054,panel.z-1.042,.225,.021,.025,-.27);}
  box(black,panel.x,2.10,panel.z-1.053,.56,.327,.105);
  instrumentFace(panel.x,2.10,panel.z-.990,.51,.28,(c,w,h)=>{
    c.fillStyle='#c8c0a1';c.fillRect(0,0,w,h);c.fillStyle='#323832';c.font='bold 65px serif';c.fillText('V',343,438);
    for(let i=0;i<=30;i++){const t=(-.90+i*.06),a=i%5?300:276;c.beginPath();c.strokeStyle=i>24?'#914c3a':'#45483e';c.lineWidth=i%5?3:6;c.moveTo(384+Math.sin(t)*a,421-Math.cos(t)*a);c.lineTo(384+Math.sin(t)*330,421-Math.cos(t)*330);c.stroke();}
    c.font='30px monospace';c.fillText('0',108,209);c.fillText('150',354,120);c.fillText('300',595,212);c.font='23px monospace';c.fillText('DC   1.5    K-73',250,532);
  });
  for(const x of [panel.x-.31,panel.x+.31])for(const y of [1.99,2.21])put(cyl,iron,x,y,panel.z-1.02,.025,.02,.025,Math.PI/2);
  const indicator=new T.Mesh(sphere,red);indicator.scale.set(.086,.086,.055);indicator.position.set(panel.x,1.77,panel.z-1.045);group.add(indicator);
  const meters=new T.Group();meters.position.set(panel.x,2.07,panel.z-.95);group.add(meters);
  const needle=new T.Mesh(cube,red);needle.position.set(-.03,.04,0);needle.scale.set(.012,.14,.012);meters.add(needle);
  board(panel.x,2.7,panel.z-1.72,2.34,.54,['联锁转换台','INTERLOCK　/　接通一条支线']);
  const grille=new T.Group();grille.position.set(cage.x-1.76,0,cage.z-1.32);group.add(grille);
  for(let i=0;i<12;i++){const bar=new T.Mesh(cube,iron);bar.position.set(i*.32,1.28,0);bar.scale.set(.035,2.52,.045);grille.add(bar);}
  for(const y of [.23,1.12,2.49]){const rib=new T.Mesh(cube,iron);rib.position.set(1.76,y,0);rib.scale.set(3.55,.046,.054);grille.add(rib);}
  box(iron,cage.x,2.55,cage.z-1.32,3.76,.11,.09);
  for(const [i,x] of [-1.4,-.78,-.19,.47,1.13].entries()){
    box(i%2?brown:blue,cage.x+x,.33,cage.z-1.66,.47,.65,.3);box(gold,cage.x+x,.69,cage.z-1.66,.19,.042,.055);}
  board(cage.x,2.22,cage.z-1.27,1.62,.45,['候车室　内线 03','WAITING ROOM']);
  for(const side of [-1,1])box(iron,exit.x+side*1.5,1.36,exit.z-.82,.13,2.72,.34);
  box(iron,exit.x,2.64,exit.z-.82,3.1,.17,.34);board(exit.x,2.32,exit.z-.62,1.7,.34,['직원 출구　/　职工出口']);
  const shutter=new T.Mesh(new T.BoxGeometry(2.86,2.13,.14),lower);shutter.position.set(exit.x,1.06,exit.z-.8);group.add(shutter);
  for(const {g,m,ms} of batches.values()){const mesh=new T.InstancedMesh(g,m,ms.length);ms.forEach((mat,i)=>mesh.setMatrixAt(i,mat));mesh.computeBoundingSphere();group.add(mesh);}
  // Only the nearest reading lamp contributes a per-pixel point light.
  const lampSites=[[desk,0xffdb94],[keys,0xaccbd1],[panel,0xe7be85],[exit,0xaec4ba]];
  const reading=new T.PointLight(0xffdb94,0,7,1.65);scene.add(reading);
  function lightAt(p){
    group.visible=p.z< -12;reading.intensity=0;if(!group.visible)return;
    if(state){const powered=state.powered;leverArms[1].rotation.x=powered?-.8:.90;leverArms[0].rotation.x=state.wrong?-.48:.90;}
    let best=64;
    for(const [a,tint] of lampSites){const d=(a.x-p.x)**2+(a.z-p.z)**2;if(d>=best)continue;
      best=d;reading.position.set(a.x,2.82,a.z+.4);reading.color.setHex(tint);reading.intensity=10*Math.min(1,(64-d)/24);}
  }
  // The overturned baggage trolley visibly blocks the waiting room grille.
  const trolley=new T.Group();trolley.position.set(cage.x+.05,0,cage.z-.75);group.add(trolley);
  function cartPart(geo,material,x,y,z,w,h,d){
    const mesh=new T.Mesh(geo,material);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);trolley.add(mesh);return mesh;
  }
  cartPart(cube,iron,0,.32,0,1.48,.085,.59);
  for(const end of [-.60,.60]){
    for(const side of [-.23,.23]){const tyre=cartPart(cyl,black,end,.15,side,.24,.082,.24);tyre.rotation.x=Math.PI/2;}
    cartPart(cube,iron,end,.68,-.22,.044,.7,.044);
  }
  cartPart(cube,iron,0,1.03,-.22,1.25,.04,.04);
  const parcel=cartPart(cube,brown,.08,.56,-.01,.71,.42,.45);parcel.rotation.y=.12;
  for(const x of [-.12,.28])cartPart(cube,paper,x,.78,-.01,.031,.013,.43);
  const luggageStrap=cartPart(cube,iron,-.53,.81,-.19,.07,.43,.042);luggageStrap.rotation.z=-.20;
  let state,open=0,cartSlide=0,callAgain=0,lastFoot=null,trail=[],crewTrail=[];
  const crew=api.attendant,mum=api.companion;
  function reset(){
    state={phase:'find',rescued:false,crewSafe:false,lever:false,wrong:false,powered:false,noise:false};
    open=cartSlide=0;shutter.position.y=1.06;trolley.position.x=cage.x+.05;grille.rotation.y=0;keyring.visible=true;
    trail=[];crewTrail=[];lastFoot=null;callAgain=0;
    Object.assign(crew,{x:cage.x+.85,z:cage.z-1.68,gesture:'meet',trackOffset:null,visible:false,moving:false,pose:'pinned',heading:0});
  }
  reset();
  function tell(){api.task(({find:'去东廊三号候车室。留意里面的敲门声',wedged:'妈在门后拉。再推一次行李车，给她让条缝',
    choose:'带妈妈去南端出口。也可以回门边扶出受伤的值班员',leave:'带人穿过出口的绿灯'})[state.phase]);}
  function checkpoint(label){api.checkpoint(label,{...state,armed:api.isArmed?.()??true});}
  function placeMother(){
    Object.assign(mum,{x:cage.x-.55,z:cage.z-1.66,gesture:'meet',visible:true,moving:false,heading:0});
  }
  function start(){reset();placeMother();api.despawn();api.keepNote();api.speak('围巾底下压着你的回程票。背面用圆珠笔画了一截走廊。',3.3);tell();checkpoint('东站台 · 回程票');}
  function restore(data){reset();Object.assign(state,data);placeMother();
    if(state.rescued){cartSlide=1;grille.rotation.y=1.37;mum.x=api.player.x;mum.z=api.player.z+.75;}
    if(state.crewSafe)Object.assign(crew,{pose:'limp',x:api.player.x,z:api.player.z+1});
    keyring.visible=!state.lever;api.storyBeat?.(state.phase);tell();}
  function allowed(x,z){
    if(x>=7.95&&x<=10.97&&z< -8.7&&z>=-25.9)return true;
    const c=Math.floor((x-9+2)/4)+3,r=Math.floor((-26-z+2)/4);if(!cell(c,r))return false;
    const lx=x-X(c),lz=z-Z(r),pad=1.83;
    if((lx>pad&&!cell(c+1,r))||(lx< -pad&&!cell(c-1,r))||(lz< -pad&&!cell(c,r+1))||(lz>pad&&!cell(c,r-1)&&r!==0))return false;
    for(const p of [desk,keys,panel,cage])if(Math.abs(x-p.x)<1.86&&z<p.z-.46&&z>p.z-1.9)return false;
    if(r===15&&z<exit.z-.46&&state.phase!=='leave')return false;
    return true;
  }
  function near(p,a,range=2.55){const dx=a.x-p.x,dz=a.z-.75-p.z,l=Math.hypot(dx,dz);return l<range&&(-Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)/Math.max(l,.001)>.40;}
  function which(p,spot){const z=spot.z-1.04;const zdir=-Math.cos(p.yaw);
    const x=zdir<-.15?p.x+(z-p.z)/zdir*(-Math.sin(p.yaw)):p.x;return x-spot.x;}
  function use(p){
    if(!state.rescued&&near(p,cage))return state.phase==='wedged'?'push':'cage';
    if(state.rescued&&!state.crewSafe&&near(p,cage))return 'help';
    if(!state.rescued&&!state.lever&&near(p,keys))return 'key';
    if(!state.powered&&near(p,panel))return which(p,panel)>0?'right':'left';
    if(!state.rescued&&near(p,desk))return 'desk';
    if(state.rescued&&state.phase!=='leave'&&near(p,exit))return 'exit';
    return '';
  }
  function focusPoint(p){
    const action=use(p);
    if(action==='desk')return [desk.x+.6,.98,desk.z-.84];
    if(action==='key'||action==='other')return [keys.x+(action==='key'?0:Math.sign(which(p,keys))*1.12),1.16,keys.z-1.02];
    if(action==='right'||action==='left')return [panel.x+(action==='right'?.84:-.84),1.23,panel.z-.84];
    if(['cage','push','help','exit'].includes(action)){const spot=action==='exit'?exit:cage;return [spot.x,1.13,spot.z-.82];}
  }
  function rescue(p){
    state.rescued=true;state.phase='choose';api.cue('door');
    trail=[{x:cage.x-.51,z:cage.z-.2},{x:p.x,z:p.z}];lastFoot=null;
    api.speak('妈：“你怎么还在这儿？手给我。”',3.3);checkpoint('三号候车室 · 找到妈妈');
  }
  function interact(p){
    switch(use(p)){
      case 'desk':if(!api.isArmed?.()){api.arm?.(true);api.supply(8);}api.cue('paper');api.speak('桌上的通话灯还亮着。03，东廊。听筒垂到了地上。',3.5);break;
      case 'key':state.lever=true;keyring.visible=false;api.cue('pouch');api.speak('07 号方钥匙。行李车的脚刹也吃这个方口。',3);break;
      case 'left':if(!state.wrong){state.wrong=true;api.spawn(X(2),Z(8),{life:3,speed:1.6});}api.cue('knockBack');api.speak('检修库的蜂鸣器响了。墙后有东西也撞了一下。',3);break;
      case 'right':state.powered=true;indicator.material=green;api.cue('switch');api.cue('bell',-.70,8);
        if(api.enemy.visible&&!api.enemy.dead)api.enemy.lure={x:X(1),z:Z(8),remaining:34};api.speak('西边的铃响了，脚步往那头去了。',3);break;
      case 'cage':if(state.lever){rescue(p);break;}
        state.phase='wedged';api.cue('wheel');api.speak('车轮动了半寸。妈从门缝里够到车把，朝你点点头。',4);
        if(!state.powered&&!api.enemy.visible)api.spawn(cage.x-3,cage.z+4,{life:3,speed:1.15});break;
      case 'push':rescue(p);break;
      case 'help':state.crewSafe=true;crew.pose='limp';crewTrail=[{x:cage.x+.72,z:cage.z-.25},{x:p.x,z:p.z}];
        api.speak('值班员把胳膊搭上你的肩。妈蹲下来，把那只掉了的鞋给她穿回去。',4.2);checkpoint('东廊 · 三个人');break;
      case 'exit':state.phase='leave';api.cue('door');break;
      default:return;
    }
    api.storyBeat?.(state.phase);tell();
  }
  function prompt(p){const a=use(p);return a?'E　'+({desk:'拿起听筒',key:'拿走备用方钥匙',right:'接通西廊响铃',left:'接通检修库',cage:state.lever?'松开脚刹，接住妈妈':'挪开堵门的行李车',push:'和妈妈一起推',help:'扶值班员起来',exit:'拉开出口卷门'})[a]:'';}
  function update(dt,p){
    meters.rotation.z+=((state.powered?-.72:.73)-meters.rotation.z)*(1-Math.exp(-dt*5));
    if(state.rescued)grille.rotation.y+=(1.37-grille.rotation.y)*(1-Math.exp(-dt*3.1));
    cartSlide+=((state.rescued?1:state.phase==='wedged'?.36:0)-cartSlide)*(1-Math.exp(-dt*3.2));
    trolley.position.x=cage.x+.05-cartSlide*1.72;
    if(!state.noise&&!state.rescued&&p.z<Z(6)){
      state.noise=true;api.spawn(X(3),Z(7),{life:3,speed:1.12});
      if(state.powered)api.enemy.lure={x:X(1),z:Z(8),remaining:34};
    }
    if(!lastFoot||Math.hypot(p.x-lastFoot.x,p.z-lastFoot.z)>.30){lastFoot={x:p.x,z:p.z};if(state.rescued)trail.push(lastFoot);if(state.crewSafe)crewTrail.push(lastFoot);}
    mum.visible=state.rescued||Math.hypot(p.x-mum.x,p.z-mum.z)<17;
    if(crew){
      const gap=Math.hypot(p.x-crew.x,p.z-crew.z);
      crew.visible=gap<18;crew.moving=false;
      if(!state.rescued&&gap<13){
        callAgain-=dt;
        if(callAgain<=0){const side=((crew.x-p.x)*Math.cos(p.yaw)-(crew.z-p.z)*Math.sin(p.yaw))/Math.max(.1,gap);
          api.cue('knockSingle',Math.max(-1,Math.min(1,side)),Math.max(1,gap));callAgain=7.6;}
      }
      if(state.crewSafe&&grille.rotation.y>.72&&crewTrail.length>2){
        const next=crewTrail[0],dx=next.x-crew.x,dz=next.z-crew.z,d=Math.hypot(dx,dz);
        if(d<.15)crewTrail.shift();
        else{const step=Math.min(d,dt*4.65);crew.x+=dx/d*step;crew.z+=dz/d*step;crew.moving=true;crew.heading=Math.atan2(dx,dz);}
      }
    }
    const m=api.companion;if(state.rescued&&trail.length>3){
      const a=trail[0],dx=a.x-m.x,dz=a.z-m.z,d=Math.hypot(dx,dz),step=Math.min(d,dt*4.45);
      if(d<.20)trail.shift();else{m.x+=dx/d*step;m.z+=dz/d*step;m.heading=Math.atan2(dx,dz);m.moving=true;}
    }else m.moving=false;
    if(state.phase==='leave'){open=Math.min(1,open+dt*.88);shutter.position.y=1.06+open*2.35;
      const crewOutside=!state.crewSafe||Math.hypot(p.x-crew.x,p.z-crew.z)<5.5;
      if(open>.92&&p.z<exit.z-.58&&Math.hypot(p.x-m.x,p.z-m.z)<4.8&&crewOutside){
        api.win('站外',state.crewSafe?'妈从你书包侧袋里摸出两个压扁的饭团，掰成三份。值班员接过去，问你明天几点报到。你这才想起来，还没给釜山那边打电话。':'街边的长椅上，妈从你书包侧袋里摸出一个饭团，掰了一半给你。值班员留在候车室的位置，你在救援车的地图上圈了两遍。');
      }}
  }
  function target(){const a=state.rescued?exit:cage;return [a.x,a.z,state.rescued?'职工出口':'东廊三号候车室'];}
  return {start,restore,reset,lightAt,update,interact,prompt,focusPoint,allowed,target,location:p=>p.z> -25?'二站台':p.z> -39?'调度所':p.z> -58?'行李房连廊':'夜班出口'};
};
