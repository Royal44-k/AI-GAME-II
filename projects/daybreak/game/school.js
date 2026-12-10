/* Sori High School. One continuous floor with two circulation routes:
   the glazed front hall and the covered service gallery behind the classrooms. */
window.buildSchoolChapter = function buildSchoolChapter(T,scene,api) {
  'use strict';
  const root=new T.Group(); root.name='Sori high school'; scene.add(root);
  scene.background=new T.Color(0xadb9b8);
  scene.fog=new T.FogExp2(0xabb7b5,.010);
  const entry={x:-17.73,z:-4.68,yaw:.34,pitch:-.115};
  let seed=13941;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const PI=Math.PI, clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const loader=new T.TextureLoader();
  function photo(key) {
    const src=window.SchoolSurfaceArt?.[key]||window.DepotSurfaceMaps?.[key];
    if(!src)return null;
    const t=loader.load(src); t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }
  function ink(w,h,paint) {
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;paint(cv.getContext('2d'),w,h);
    const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }
  function mat(c,map=null,sheen=0) {
    const m=new T.MeshPhongMaterial({color:c,map,shininess:8+sheen*62,specular:new T.Color().setScalar(.035+sheen*.24)});
    // The light pools belong to physical fixtures, and remain in world space
    // when the camera travels from one side of the school to the other.
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 schoolP;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        vec4 schoolWorld=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        schoolWorld=instanceMatrix*schoolWorld;
        #endif
        schoolP=(modelMatrix*schoolWorld).xyz;
        #include <project_vertex>`);
      shader.fragmentShader='varying vec3 schoolP;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float aisle=1.-smoothstep(2.2,3.8,abs(schoolP.z));
        float nearx=floor((schoolP.x+28.+4.8)/9.6)*9.6-28.;
        vec3 lum=vec3(nearx,3.40,.1)-schoolP;
        float diffuseFacing=max(0.,dot(inverseTransformDirection(normal,viewMatrix),normalize(lum)));
        float pool=(.18+.82*diffuseFacing)/(1.+dot(lum,lum)*.24);
        float altern=step(.49,fract((nearx+28.)/19.2+.02));
        outgoingLight+=diffuseColor.rgb*aisle*pool*mix(vec3(.48,.83,.92),vec3(1.3,.96,.46),altern);
        float floorMask=1.-smoothstep(.035,.12,abs(schoolP.y));
        float windowBar=1.-smoothstep(.05,.30,abs(mod(schoolP.x-schoolP.z*.78+2.,4.)-2.));
        float glassLight=exp(-abs(schoolP.z-1.10))*(.62+.38*cos(schoolP.x*.42));
        outgoingLight+=floorMask*aisle*glassLight*(1.-windowBar)*vec3(.014,.028,.041);
        float classroom=step(schoolP.x,-8.1)*step(-26.95,schoolP.x)*step(-11.82,schoolP.z)*step(schoolP.z,-2.62);
        float windowDepth=max(0.,schoolP.x+26.96);
        float mullion=smoothstep(.04,.18,abs(mod(schoolP.z-windowDepth*.32+.67,1.34)-.67));
        float sunPatch=(1.-smoothstep(.75,8.,windowDepth))*(.36+.64*mullion);
        outgoingLight+=classroom*floorMask*sunPatch*vec3(.106,.093,.070);
        #include <opaque_fragment>`);
    };
    return m;
  }
  const schoolWood=photo('wood'),plaster=photo('plaster');
  const terrazzo=ink(512,512,(c,w,h)=>{
    c.fillStyle='#777773';c.fillRect(0,0,w,h);
    for(let i=0;i<11000;i++){const x=rand()*w,y=rand()*h,r=rand()*2.9;
      c.fillStyle=['#a4aaa2','#5a615f','#9a8b7b','#c4bca7','#72736b'][i%5];
      c.beginPath();c.moveTo(x,y);c.lineTo(x+r*1.6,y+.37*r);c.lineTo(x+.58*r,y+1.1*r);c.closePath();c.fill();}
    c.strokeStyle='#5e615a';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2);
    for(let i=0;i<26;i++){c.strokeStyle='rgba(185,180,167,.18)';c.beginPath();const x=rand()*w,y=rand()*h;c.moveTo(x,y);c.lineTo(x+12+rand()*50,y+rand()*7);c.stroke();}
  });
  const M={
    cream:mat(0xe4ddca,plaster),celadon:mat(0x87a5a0,plaster),trim:mat(0x70827a,null,.42),
    floor:mat(0xb9c2c2,terrazzo,.56),wood:mat(0xa6a084,schoolWood,.18),edge:mat(0x473e35),
    steel:mat(0x758586,null,.60),silver:mat(0xb3b6af,null,.83),iron:mat(0x3e4444,null,.38),
    green:mat(0x3c5a51),paper:mat(0xddd2b6),maroon:mat(0x774140),black:mat(0x202426),
    navy:mat(0x33404c), locker:mat(0x879a91,null,.36), chalk:mat(0xc8cec3), bedding:mat(0xadbbae),
    amber:new T.MeshBasicMaterial({color:0xe6b77d}),mint:new T.MeshBasicMaterial({color:0xc2dddd}),
    glow:new T.MeshBasicMaterial({color:0x84b29b}), rust:mat(0x746451),rubber:mat(0x343737),
    board:mat(0xc1cdc5,photo('board')),notice:mat(0xc9c3aa,photo('notice')),concrete:mat(0x7d8482,photo('concrete')),
  };
  const G={box:new T.BoxGeometry(1,1,1),round:new T.CylinderGeometry(.5,.5,1,12), flat:new T.PlaneGeometry(1,1),
    sphere:new T.SphereGeometry(.5,12,8),pipe:new T.CylinderGeometry(.5,.5,1,8)};
  const bins=new Map(), dummy=new T.Object3D();
  function piece(geo,material,x,y,z,w,h,d,ry=0,rx=0,rz=0){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix();
    const key=geo.uuid+material.uuid;
    if(!bins.has(key))bins.set(key,{geo,material,instances:[]});
    bins.get(key).instances.push(dummy.matrix.clone());
  }
  const box=(x,y,z,w,h,d,m,ry=0,rx=0,rz=0)=>piece(G.box,m,x,y,z,w,h,d,ry,rx,rz);
  const cyl=(x,y,z,w,h,d,m,ry=0,rx=0,rz=0)=>piece(G.round,m,x,y,z,w,h,d,ry,rx,rz);
  const plane=(x,y,z,w,h,m,ry=0,rx=0)=>piece(G.flat,m,x,y,z,w,h,1,ry,rx);
  const soft=ink(96,96,(c,w,h)=>{const g=c.createRadialGradient(w/2,h/2,4,w/2,h/2,w/2);g.addColorStop(0,'rgba(15,15,12,.60)');g.addColorStop(.55,'rgba(17,17,14,.30)');g.addColorStop(1,'rgba(15,15,12,0)');c.fillStyle=g;c.fillRect(0,0,w,h);});
  const shadowMat=new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const shade=(x,z,w,d)=>plane(x,.016,z,w,d,shadowMat,0,-PI/2);
  function card(lines,bg='#ded6b5',fg='#323c37',accent='#977055',width=768){
    return mat(0xe4e8db,ink(width,256,(c,w,h)=>{
      c.fillStyle=bg;c.fillRect(0,0,w,h);
      for(let i=0;i<850;i++){c.fillStyle=rand()<.5?'rgba(246,239,220,.13)':'rgba(34,40,36,.12)';c.fillRect(rand()*w,rand()*h,rand()*3+1,1);}
      c.fillStyle=accent;c.fillRect(0,0,9,h);c.fillStyle=fg;
      const fs=lines.length<=2?64:44,sp=lines.length<=2?83:62;
      lines.forEach((s,i)=>{c.font=(i===0?'600 ':'')+(i===0?fs:Math.round(fs*.77))+'px "Malgun Gothic","Microsoft YaHei",sans-serif';c.fillText(s,26,54+i*sp+(lines.length===2?19:0),w-50);});
    }));
  }
  function dynamic(geo,material,x,y,z,w,h,d,ry=0) {
    const o=new T.Mesh(geo,material);o.scale.set(w,h,d);o.position.set(x,y,z);o.rotation.y=ry;root.add(o);return o;
  }
  const blocks=[];
  function obstacle(x,z,w,d){blocks.push([x-w/2-.16,x+w/2+.16,z-d/2-.16,z+d/2+.16]);}
  const wallZ=(x1,x2,z)=>{const x=(x1+x2)/2,w=x2-x1;
    box(x,2.24,z,w,2.52,.17,M.cream);box(x,.5,z,w,1.0,.18,M.celadon);box(x,.98,z,w,.065,.204,M.trim);box(x,.08,z,w,.15,.214,M.iron);};
  const wallX=(x,z1,z2)=>{const z=(z1+z2)/2,d=z2-z1;
    box(x,2.18,z,.17,2.68,d,M.cream);box(x,.50,z,.18,1,d,M.celadon);box(x,.98,z,.205,.07,d,M.trim);box(x,.08,z,.211,.16,d,M.iron);};
  function doorFrame(x,z,w,back=false){
    for(const dx of [-w/2,w/2]){
      box(x+dx,1.21,z,.104,2.42,.27,M.trim);box(x+dx,1.22,z+.044,.041,2.42,.27,M.silver);
    }
    box(x,2.47,z,w+.14,.12,.27,M.trim);box(x,3.0,z,w,1.02,.16,M.cream);
    box(x,.008,z,w,.016,.32,M.steel);
  }
  const roomDefs=[{a:-27,b:-8,front:-16,back:-10.3,name:'2학년 3반',detail:'高二三班　2–3'},{a:-7,b:7,front:2,back:2,name:'보 건 실',detail:'保健室　H-01'},{a:8,b:27,front:15,back:23,name:'방 송 실',detail:'广播室　A-01'}];
  // Painted dividing walls, walk-through portals, slim door leaves stowed inside the rooms.
  for(const r of roomDefs){
    if(r.a===-27){
      box(-27,.53,-7.2,.18,1.06,9.6,M.celadon);box(-27,3.2,-7.2,.18,.63,9.6,M.cream);
      box(-26.94,1.09,-7.2,.31,.095,9.6,M.wood);box(-26.98,2.88,-7.2,.18,.08,9.6,M.trim);
      const frosted=new T.MeshPhongMaterial({color:0xb0cad4,opacity:.30,transparent:true,depthWrite:false,shininess:85});
      box(-27,1.98,-7.2,.02,1.76,9.55,frosted);
      for(let z=-11.75;z<-2.35;z+=1.34){box(-26.98,1.98,z,.13,1.78,.061,M.silver);box(-26.90,2.53,z+.64,.060,.034,1.24,M.trim);}
      for(let z=-11.88;z<-2.4;z+=3.21){box(-26.80,2.62,z+.14,.26,.7,.31,M.bedding);box(-26.82,1.65,z+.13,.14,1.19,.13,M.bedding);}
    }else wallX(r.a,-12,-2.36);
    wallX(r.b,-12,-2.36);
    if(r.a===-27){
      for(const [a,b] of [[r.a,r.front-1.08],[r.front+1.08,r.b]]){
        const x=(a+b)/2,w=b-a;
        box(x,.62,-2.36,w,1.24,.18,M.celadon);box(x,3,-2.36,w,.98,.18,M.cream);
        for(const y of [1.25,2.52])box(x,y,-2.36,w,.07,.19,M.trim);
        for(let xx=a;xx<b;xx+=1.36)box(xx,1.88,-2.36,.055,1.22,.13,M.silver);
        const pane=new T.MeshPhongMaterial({color:0xc2dddd,transparent:true,opacity:.10,depthWrite:false,shininess:85});
        box(x,1.88,-2.36,w,1.24,.025,pane);
      }
    }else{wallZ(r.a,r.front-1.08,-2.36);wallZ(r.front+1.08,r.b,-2.36);}
    doorFrame(r.front,-2.36,2.16);
    if(r.back===null)wallZ(r.a,r.b,-12);else{wallZ(r.a,r.back-1.08,-12);wallZ(r.back+1.08,r.b,-12);doorFrame(r.back,-12,2.16,true);}
    box(r.front+1.13,1.12,-3.28,.092,2.24,1.78,M.wood);box(r.front+1.075,1.57,-3.3,.028,.60,.81,M.navy);
    box(r.front+1.039,1.02,-4.02,.1,.047,.18,M.silver);obstacle(r.front+1.13,-3.28,.092,1.78);
    plane(r.front,2.81,-2.247,1.71,.54,card([r.name,r.detail],'#364b48','#edecdc','#969a85'));
    box((r.a+r.b)/2,3.51,-7.2,r.b-r.a,.17,9.58,M.cream);
  }
  for(const [a,b] of [[-32,-27],[-8,-7],[7,8],[27,32]])wallZ(a,b,-2.36);
  // Individual terrazzo slabs retain plausible texture scale.
  for(let x=-32;x<32;x+=1.6){for(let z=-16;z<3;z+=1.6)box(x+.8,-.057,z+.8,1.6,.11,1.6,M.floor);}
  box(0,3.57,.14,64,.18,5.25,M.cream);box(0,3.57,-14.12,59,.18,4.35,M.concrete);
  wallX(32,-2.36,2.78);wallX(-32,-2.36,-1.03);wallX(-32,1.22,2.78);box(-32,3.01,.095,.2,.98,2.25,M.cream);
  const XGA=card(['정 문　←','正门　／　MAIN GATE'],'#325a4d','#e1e9d8','#cdc683');
  const XGB=card(['후 문　→','雨棚后门　／　SERVICE EXIT'],'#325a4d','#e1e9d8','#cdc683');
  const gateLeaves=[];
  for(const [x,ry,m] of [[-31.86,PI/2,XGA],[31.86,-PI/2,XGB]]){
    if(x<0){const leaf=new T.Group();leaf.position.set(x,0,.1);root.add(leaf);gateLeaves.push(leaf);for(const [g,y,w,h,d,m] of [[0,1.14,.13,2.27,2.08,M.trim],[0,1.55,.15,.65,1.51,M.navy],[0,.94,.18,.08,1.84,M.silver]]){const part=new T.Mesh(new T.BoxGeometry(w,h,d),m);part.position.y=y;leaf.add(part);}}else{box(x,1.12,.1,.14,2.23,1.90,M.trim);box(x,1.55,.1,.19,.61,.90,M.navy);}
    plane(x+(x<0?.12:-.12),2.65,.17,1.66,.52,m,ry);
  }
  // Bank of corridor windows. Outside is wet asphalt, sports fencing and lit apartments.
  const windowMat=new T.MeshPhongMaterial({color:0x9fafb3,transparent:true,opacity:.10,shininess:80,depthWrite:false});
  for(let x=-30;x<32;x+=4){
    box(x,.5,2.77,4,1,.20,M.celadon);box(x,1.02,2.72,4,.09,.39,M.steel);
    box(x,3.15,2.77,4,.69,.19,M.cream);box(x,2.03,2.82,.104,2.16,.11,M.trim);
    box(x+1.90,2.02,2.85,.034,1.9,.070,M.steel);box(x,2.46,2.85,4,.04,.066,M.steel);
    box(x,1.96,2.83,3.89,1.78,.02,windowMat);
  }
  for(let x=-28;x<28;x+=9.6){
    box(x,3.43,.04,1.52,.14,.41,M.steel);
    for(const dz of [-.11,.11])cyl(x,3.35,.04+dz,.052,1.43,.052,Math.floor(x+30)%3===1?M.amber:M.mint,0,0,PI/2);
  }
  for(let x=-27;x<=28;x+=5.5){
    box(x,1.77,-16.08,.22,3.54,.22,M.concrete);
    for(const zz of [0,.16])box(x+2.75,.91-zz,-16.08,5.54,.042,.044,M.trim);
    for(let i=1;i<=5;i++)cyl(x+i*.93,.47,-16.08,.029,.9,.029,M.iron);
  }
  box(0,-.17,26,85,.17,45,M.green);box(0,-.2,-37,92,.18,48,M.concrete);
  const skyline=new T.MeshBasicMaterial({map:photo('horizon'),color:0xc9d2cc,fog:true});
  plane(0,3.8,29,116,29,skyline,PI);plane(0,3.8,-39,139,32,skyline);
  plane(46,4,0,85,27,skyline,-PI/2);plane(-48,4,-3,85,28,skyline,PI/2);
  const drops=new Float32Array(2*3*520);
  const ends=new Float32Array(520*2);
  for(let i=0;i<520;i++){
    const x=-43+rand()*86,y=rand()*6.4,z=i%2?3.4+rand()*8:-16.5-rand()*8;
    drops.set([x,y,z,x-.014,y,z+.012],6*i);ends[2*i+1]=-.13-rand()*.13;
  }
  const rainGeo=new T.BufferGeometry();rainGeo.setAttribute('position',new T.BufferAttribute(drops,3));rainGeo.setAttribute('endOffset',new T.BufferAttribute(ends,1));
  const rainMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0}},
    vertexShader:'attribute float endOffset;uniform float clock;void main(){vec3 p=position;p.y=mod(p.y-clock*4.8,6.4)+endOffset;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:'void main(){gl_FragColor=vec4(.55,.65,.73,.11);}'});
  const rain=new T.LineSegments(rainGeo,rainMat);rain.frustumCulled=false;root.add(rain);
  // Painted lockers, their vents, serial plates, latches and scuffed lower edges.
  function lockers(x,z,n){
    for(let j=0;j<n;j++){const xx=x+j*.58;
      box(xx,.92,z,.55,1.82,.42,M.locker);box(xx,.94,z+.224,.51,1.68,.026,M.trim);
      box(xx,.94,z+.241,.485,1.65,.02,M.locker);
      for(let k=0;k<4;k++)box(xx,1.58-k*.043,z+.254,.24,.014,.006,M.iron);
      box(xx+.15,.89,z+.263,.048,.12,.03,M.silver);box(xx,.18,z+.256,.32,.012,.008,M.rust,-.01);
      box(xx,1.31,z+.259,.114,.055,.013,M.paper);shade(xx,z+.05,.68,.86);
    }
    obstacle(x+(n-1)*.29,z,n*.58,.44);
  }
  lockers(-13.7,-2.03,8);lockers(4.10,-2.03,5);lockers(18.9,-2.03,10);
  const chalkboard=()=>{box(-20,1.74,-11.865,7.88,1.71,.14,M.wood);plane(-20,1.75,-11.778,7.7,1.55,M.board);
    box(-20,.89,-11.72,7.86,.047,.22,M.silver);for(let j=0;j<7;j++)cyl(-21.61+j*.19,.93,-11.68,.018,.104,.018,M.chalk,0,0,PI/2);};
  chalkboard();
  const boardMath=mat(0xe4e7d8,ink(1280,380,(c,w,h)=>{
    c.fillStyle='#324a40';c.fillRect(0,0,w,h);
    for(let i=0;i<14500;i++){c.fillStyle=i%3?'rgba(181,182,155,.12)':'rgba(34,45,38,.22)';c.fillRect(rand()*w,rand()*h,rand()*5+.5,1);}
    c.strokeStyle='#d5dac3';c.lineWidth=4;c.beginPath();c.moveTo(764,301);c.lineTo(1195,301);c.moveTo(850,343);c.lineTo(850,40);c.stroke();
    c.beginPath();for(let x=-38;x<=179;x++){let y=116+(.009*(x-70)*(x-70));if(x===-38)c.moveTo(850+x,335-y);else c.lineTo(850+x,335-y);}c.stroke();
    c.font='37px serif';c.fillStyle='#c9d4c2';c.fillText('수학 II     二次函数',42,64);
    c.font='italic 49px Georgia';c.fillText('y = a (x − h)² + k',78,157);c.fillText('A (1, 3)     B (3, 3)',84,243);
    c.font='28px serif';c.fillStyle='#dbcda2';c.fillText('第 4 题　谁愿意上来画？',75,332);c.fillText('2–3',1155,53);
  }));
  plane(-20,1.74,-11.754,7.44,1.48,boardMath);
  plane(-12.54,1.78,-11.864,2,1.22,M.notice);
  function desk(x,z,w=.98,depth=.57,ry=0){
    const c=Math.cos(ry),s=Math.sin(ry);
    const part=(dx,y,dz,ww,hh,dd,m)=>box(x+dx*c+dz*s,y,z-dx*s+dz*c,ww,hh,dd,m,ry);
    part(0,.747,0,w,.064,depth,M.wood);part(0,.697,0,w-.04,.041,depth-.035,M.edge);
    part(0,.56,-depth*.30,w-.13,.21,.038,M.locker);
    for(const dx of [-w*.40,w*.40])for(const dz of [-depth*.35,depth*.35]){
      part(dx,.34,dz,.034,.64,.034,M.steel);part(dx,.045,dz,.046,.069,.046,M.rubber);}
    shade(x,z,w+.31,depth+.34);obstacle(x,z,ry?depth:w,ry?w:depth);
  }
  function chair(x,z,ry=0){
    const c=Math.cos(ry),s=Math.sin(ry);const part=(dx,y,dz,w,h,d,m)=>box(x+dx*c+dz*s,y,z-dx*s+dz*c,w,h,d,m,ry);
    part(0,.452,0,.43,.045,.41,M.wood);part(0,.73,.182,.44,.28,.044,M.wood);
    for(const dx of [-.17,.17]){part(dx,.43,.169,.028,.82,.028,M.steel);part(dx,.21,-.15,.028,.4,.028,M.steel);}
    shade(x,z,.58,.61);
  }
  for(const x of [-24.3,-20.4,-12.2]) for(const z of [-8.7,-6.5,-4.4]){desk(x,z);chair(x+.1,z+.54,.11-rand()*.22);}
  box(-26.72,1.13,-5.7,.45,2.25,4.5,M.trim);obstacle(-26.72,-5.7,.45,4.5);
  for(let j=0;j<12;j++){const z=-7.65+j*.35;box(-26.43,1.30,z,.24,.48,.29,j%4?M.navy:M.maroon);box(-26.302,1.32,z,.018,.22,.11,M.paper);}
  function tag(x,y,z,w,h,lines,ry=0,bg,fg,accent){plane(x,y,z,w,h,card(lines,bg,fg,accent),ry);}
  tag(-26.265,1.38,-6.76,.86,.31,['白夹 · 金明淑','KIM M.S.'],PI/2,'#d7cdb5','#2a3c35','#bcb7a1');
  tag(-26.265,1.38,-4.62,.86,.31,['蓝夹 · 朴正浩','PARK J.H.'],PI/2,'#46627a','#e4e6d9','#acc0b6');
  // Folded mattress, enamel tray, cart and cloth screen in the medical room.
  for(const x of [-4.94,5.07])for(const z of [-5.95,-9.41]){
    box(x,.58,z,1.12,.16,2.12,M.bedding);box(x,.46,z,1.10,.08,2.07,M.steel);box(x,.69,z-.70,.76,.14,.46,M.paper);
    for(const dx of [-.44,.44])for(const dz of [-.91,.91])cyl(x+dx,.23,z+dz,.039,.41,.039,M.steel);
    box(x,.93,z+.94,1.11,.056,.055,M.silver);shade(x,z,1.55,2.55);obstacle(x,z,1.13,2.11);
  }
  const screenGroup=new T.Group();screenGroup.position.set(-3.04,0,-8.29);root.add(screenGroup);
  const curtainGeometry=new T.PlaneGeometry(2.19,1.81,30,4);const curtainV=curtainGeometry.attributes.position;for(let i=0;i<curtainV.count;i++){const x=curtainV.getX(i);curtainV.setXYZ(i,x+1.095,curtainV.getY(i)+1.34,.075*Math.cos(x*31.4));}curtainGeometry.computeVertexNormals();const curtainMat=mat(0xa6b6ad);curtainMat.side=T.DoubleSide;screenGroup.add(new T.Mesh(curtainGeometry,curtainMat));
  box(-1.98,2.34,-8.30,2.36,.051,.056,M.silver);
  tag(-2,1.60,-8.20,1.05,.34,['值班室　DUTY','敲门后等回应'],0,'#67756c','#e3e3d4','#c5b579');
  desk(-26.6,1.76,2.12,.76);cyl(-27.26,.94,1.63,.18,.29,.18,M.chalk);
  const rollMat=card(['来访登记　14:11','保健室　／　校医签收'],'#ccbe9b','#343c39','#915e4c');
  const roll=dynamic(G.flat,rollMat,-26.4,.789,1.69,.67,.40,1);roll.rotation.set(-PI/2,0,-.12);
  box(-23.74,2.19,-2.23,2.85,1.22,.08,M.edge);plane(-23.74,2.19,-2.176,2.77,1.14,M.notice);
  tag(-27.8,2.72,-2.251,2.1,.54,['수 위 실','门卫室　　→'],0,'#334d49','#e7e6d4','#bdad78');
  // The mixer is an object. Each channel has a fader slot, knob, signal lamps,
  // screw heads and a separately operable panel on the same console.
  const cyanLED=new T.MeshBasicMaterial({color:0x66ccad}), amberLED=new T.MeshBasicMaterial({color:0xd9a14d});
  const leds=[];
  for(const x of [13,17,21]){
    desk(x,-10.65,2.36,1.05);
    box(x,.92,-10.70,2.13,.27,.87,M.iron);
    if(x!==17)for(let i=0;i<10;i++){const xx=x-.83+i*.18;
      box(xx,1.071,-10.65,.028,.012,.38,M.black);box(xx,1.096,-10.57-rand()*.19,.072,.036,.057,i%4?M.paper:M.maroon);
      cyl(xx,1.09,-10.98,.061,.064,.061,M.black);}
    if(x!==17)box(x,1.33,-11.04,1.89,.41,.11,M.black);
    leds.push(dynamic(G.box,cyanLED,x+.77,1.35,x===17?-10.535:-10.968,.061,.061,.018));
  }
  tag(13,1.33,-10.974,1.45,.30,['CH 1　西门前廊','WEST HALL'],0,'#253936','#e2dfbd','#7a9c92');
  tag(21,1.33,-10.974,1.45,.30,['CH 2　保健室','HEALTH ROOM'],0,'#253936','#e2dfbd','#7a9c92');
  // Felt-lined perforated baffles behind the announcer absorb reflections.
  const baffleFace=mat(0xc5c3af,ink(256,256,(c,w,h)=>{
    c.fillStyle='#67716e';c.fillRect(0,0,w,h);
    for(let j=0;j<30;j++)for(let i=0;i<30;i++){const x=i*9+4*(j%2),y=j*9;c.fillStyle='#828a7e';c.fillRect(x,y+1,3,3);c.fillStyle='#3d4644';c.fillRect(x,y,3,2);}
  }));
  for(let i=0;i<6;i++){
    const x=14.85+i*.87;box(x,2.21,-11.865,.858,1.25,.080,M.iron);
    plane(x,2.21,-11.819,.823,1.22,baffleFace);
    for(const edge of [-.40,.40])cyl(x+edge,1.65,-11.81,.019,.009,.019,M.silver,0,PI/2);
  }
  box(17.70,2.31,-11.715,1.11,.335,.20,M.iron);box(17.70,2.31,-11.602,1.05,.289,.036,M.maroon);
  const redLens=mat(0xe4ddca,ink(640,152,(c,w,h)=>{
    c.fillStyle='#6b3733';c.fillRect(0,0,w,h);for(let y=3;y<h;y+=4){c.fillStyle='rgba(190,139,112,.14)';c.fillRect(0,y,w,1);}
    c.fillStyle='#d5bc9c';c.font='bold 76px "Malgun Gothic",sans-serif';c.fillText('방송중',28,100);c.font='bold 49px monospace';c.fillText('ON AIR',319,99);
  }),.5);
  plane(17.70,2.31,-11.579,1.00,.244,redLens);
  const faceClock=mat(0xe7e2c7,ink(384,384,(c,w,h)=>{
    c.fillStyle='#d6d3bc';c.fillRect(0,0,w,h);c.translate(w/2,h/2);c.textAlign='center';c.textBaseline='middle';
    for(let i=0;i<60;i++){const a=i*PI/30;c.save();c.rotate(a);c.fillStyle='#37423e';c.fillRect(-1.7,-168,i%5?2.3:5,i%5?7:13);c.restore();
      if(i%5===0){c.font='36px sans-serif';c.fillText(String(i?i/5:12),133*Math.sin(a),-133*Math.cos(a));}}
    c.font='13px monospace';c.fillText('HANYEONG',0,60);
  }));
  cyl(16.03,2.33,-11.714,.53,.18,.53,M.black,0,PI/2);
  const clockCircle=new T.CircleGeometry(.5,40);
  piece(clockCircle,faceClock,16.03,2.33,-11.616,.478,.478,1);
  box(16.112,2.33,-11.601,.17,.008,.007,M.iron);
  box(15.970,2.349,-11.597,.139,.014,.009,M.black,0,0,-.28);
  cyl(16.03,2.33,-11.591,.020,.013,.020,M.iron,0,PI/2);
  for(const x of [10.33,25.94]){
    box(x,1.08,-9.40,.71,2.1,.57,M.iron);obstacle(x,-9.40,.71,.57);
    for(let i=0;i<12;i++){box(x,.2+i*.15,-9.10,.63,.123,.07,i%2?M.steel:M.black);box(x+.23,.2+i*.15,-9.064,.04,.017,.024,i%3?M.glow:M.amber);}
  }
  for(const x of [11.4,24.5]){for(const z of [-5.34,-7.30]){chair(x,z,.32);}}
  const tapeTableX=-25.3;
  box(tapeTableX,.44,-14.73,2.3,.86,.69,M.trim);box(tapeTableX,.90,-14.73,2.37,.08,.75,M.wood);
  obstacle(tapeTableX,-14.73,2.3,.74);
  const reel=new T.Group();reel.position.set(tapeTableX,.944,-14.70);root.add(reel);
  const cassette=new T.Mesh(new T.BoxGeometry(.37,.042,.23),M.black);reel.add(cassette);
  for(const dx of [-.082,.082]){const r=new T.Mesh(new T.CylinderGeometry(.038,.038,.015,14),M.paper);r.position.set(dx,.023,0);reel.add(r);}
  tag(-25.26,1.61,-15.88,2.09,.52,['시청각 보관　视听柜','学期末　／　放学铃母带'],0,'#525e53','#e5e3cc','#a9a27d');
  for(let i=0;i<9;i++){box(-25.98+i*.12,.998,-14.90,.075,.16,.28,i%2?M.navy:M.maroon);}
  const backLeaf=new T.Group();backLeaf.position.set(28.55,0,-14.17);root.add(backLeaf);gateLeaves.push(backLeaf);
  for(const [dx,y,w,h,d,m] of [[0,1.30,.17,2.60,3.69,M.trim],[-.10,1.44,.08,.80,1.36,M.navy],[-.14,.96,.08,.06,2.12,M.silver]]){const part=new T.Mesh(new T.BoxGeometry(w,h,d),m);part.position.set(dx,y,0);backLeaf.add(part);}
  box(-33.72,-.07,.1,3.52,.14,3.32,M.concrete);box(30.42,-.07,-14.17,4.14,.14,3.65,M.concrete);
  plane(28.33,2.22,-14.17,1.65,.50,XGB,-PI/2);
  for(const x of [-25,-7.7,10.05,25]){box(x,2.98,-2.14,.47,.44,.22,M.black);
    for(let i=0;i<6;i++)box(x,2.84+i*.048,-2.013,.39,.015,.013,M.steel);}
  const outdoor=ink(256,256,(c,w,h)=>{c.fillStyle='#29393c';c.fillRect(0,0,w,h);for(let i=0;i<400;i++){c.strokeStyle='rgba(145,162,165,.23)';const x=rand()*w,y=rand()*h;c.beginPath();c.moveTo(x,y);c.lineTo(x+1,y+rand()*16);c.stroke();}});
  const puddle=mat(0x718984,outdoor,.9);
  for(let j=0;j<15;j++)box(-27+j*3.1,.005,-13.97+rand()*.65,.8+rand()*1.46,.008,.28+rand()*.48,puddle);
  // The school still operates evening classes. Objects sit where someone
  // actually used them, rather than forming an evenly spaced prop scatter.
  const rulePaper=mat(0xe1dfd0,ink(256,320,(c,w,h)=>{
    c.fillStyle='#cdcbb7';c.fillRect(0,0,w,h);for(let y=21;y<h;y+=14){c.fillStyle='#a5afaa';c.fillRect(6,y,w-12,1);}
    c.fillStyle='#987f78';c.fillRect(27,0,1,h);c.fillStyle='#586660';c.font='19px serif';c.fillText('송리 고등학교',34,42);
    for(let i=0;i<42;i++){c.fillStyle='rgba(53,61,57,.48)';const x=37+rand()*100,y=55+Math.floor(rand()*10)*14;c.fillRect(x,y,rand()*44+3,1+rand());}
  }));
  const bookColors=[M.navy,M.green,M.maroon];
  for(const [x,z,r,i] of [[-24.28,-8.7,.12,0],[-12.17,-8.71,-.28,1],[-20.31,-6.47,.07,2],[-24.32,-4.40,-.12,1],[-12.18,-4.39,.14,0]]){
    box(x,.804,z,.32,.034,.23,bookColors[i],r);box(x,.823,z,.30,.009,.21,M.paper,r);
    plane(x-.13,.837,z+.015,.24,.25,rulePaper,r,-PI/2);box(x+.28,.798,z+.09,.155,.011,.013,M.maroon,r+.13);
  }
  for(const [x,z,r] of [[-22.8,-7.42,.4],[-14,-3.9,-.64],[-23.2,.52,.52],[-26.5,-.4,-.23],[-.7,-9.6,.38],[17.7,-8.7,-.24]]){
    plane(x,.014,z,.25,.35,rulePaper,r,-PI/2);
  }
  // The corridor map is mirrored to match a person facing north from the hall.
  const mapPanel=mat(0xd1d7bf,ink(896,384,(c,w,h)=>{
    c.fillStyle='#c2c6af';c.fillRect(0,0,w,h);c.fillStyle='#365451';c.fillRect(0,0,w,64);
    c.fillStyle='#e2e4cd';c.font='bold 34px sans-serif';c.fillText('1층 안내　／　一层疏散图',22,45);
    const xs=[49,300,550],names=['高二三班','H-01 保健室','A-01 广播室'];
    for(let j=0;j<3;j++){c.fillStyle=['#7b9482','#a49a73','#8a9599'][j];c.fillRect(xs[j],135,217,105);
      c.fillStyle='#263c3a';c.font='bold 23px sans-serif';c.fillText(names[j],xs[j]+9,191);}
    c.fillStyle='#647c72';c.fillRect(27,242,789,34);c.fillRect(29,109,786,17);
    c.strokeStyle='#eddfac';c.setLineDash([12,8]);c.lineWidth=3;c.beginPath();c.moveTo(50,260);c.lineTo(780,260);c.stroke();
    c.fillStyle='#314842';c.font='21px sans-serif';c.fillText('← 正门　　　　　　　　前廊　　　　　　　　　　　　雨棚后门 ↗',33,317);
  }));
  for(const x of [-27.80,9.82]){box(x,1.66,-2.239,2.52,1.17,.071,M.edge);plane(x,1.66,-2.194,2.43,1.08,mapPanel);}
  // Moderately glossy wall clocks, emergency luminaires and painted conduit.
  const clockFace=mat(0xdedbc8,ink(256,256,(c,w,h)=>{
    c.fillStyle='#263835';c.fillRect(0,0,w,h);c.fillStyle='#c9cbb6';c.beginPath();c.arc(128,128,119,0,2*PI);c.fill();
    c.translate(128,128);for(let i=0;i<60;i++){c.save();c.rotate(i*PI/30);c.fillStyle='#40534d';c.fillRect(-1.5,-105,3,i%5?7:14);c.restore();}
    for(const [angle,len,thick] of [[-.85,59,7],[1.9,82,4]]){c.save();c.rotate(angle);c.fillRect(-thick*.5,-len,thick,len+11);c.restore();}
  }));
  for(const [x,y,z] of [[-14.88,2.48,-11.87],[11.68,2.42,-11.87],[-23.6,2.91,-2.19]]){
    cyl(x,y,z,.49,.055,.49,M.iron,0,PI/2);plane(x,y,z+.035,.44,.44,clockFace);
  }
  for(let x=-28;x<28;x+=5.2){box(x,3.01,-2.15,5.15,.036,.035,M.trim);box(x+1.1,3.01,-2.15,.08,.096,.073,M.iron);}
  for(let x=-27;x<28;x+=8.7){
    box(x,3.37,.14,.26,.23,4.90,M.cream);box(x,.08,2.52,.83,.08,.18,M.trim);
    for(let k=0;k<8;k++)box(x-.32+k*.093,.48,2.51,.062,.77,.15,M.paper);
    for(const y of [.13,.79])box(x,y,2.52,.83,.028,.14,M.silver);
  }
  // The AV equipment has a cassette transport, a talkback microphone and a CRT
  // displaying signal levels, all with separate silhouettes at working distance.
  for(const x of [13,21]){
    cyl(x-.80,1.098,-10.51,.16,.03,.16,M.black);cyl(x-.80,1.235,-10.55,.019,.29,.019,M.steel,0,-.28);
    piece(G.sphere,M.black,x-.80,1.39,-10.59,.07,.095,.07,0,-.35);
  }
  const crtScreen=mat(0xb4c1a8,ink(384,240,(c,w,h)=>{
    c.fillStyle='#152828';c.fillRect(0,0,w,h);c.strokeStyle='#35534a';c.lineWidth=1;
    for(let x=10;x<w;x+=22)c.strokeRect(x,10,1,h-20);for(let y=10;y<h;y+=20)c.fillRect(5,y,w-10,1);
    c.strokeStyle='#8cbd99';c.lineWidth=2;c.beginPath();for(let x=0;x<w;x++){const y=h*.53+(5+16*Math.pow(Math.sin(x*.027),2))*Math.sin(x*.24)+rand()*3;if(x)c.lineTo(x,y);else c.moveTo(x,y);}c.stroke();
    c.fillStyle='#9cae92';c.font='19px monospace';c.fillText('AUDIO MON   VU / 02',17,39);
  }));
  desk(24.68,-7.55,1.34,.83);box(24.68,1.13,-7.56,.69,.52,.50,M.iron);box(24.68,1.12,-7.285,.60,.44,.08,M.trim);
  plane(24.68,1.13,-7.235,.49,.32,crtScreen);box(24.68,.846,-7.50,.34,.11,.31,M.black);
  for(let j=0;j<4;j++)box(24.94,.994+j*.048,-7.244,.055,.021,.015,M.steel);
  // The school AV room retained an analogue desk. Its front projects in
  // front of the rack ears, so the deck, controls and tape well read at an angle.
  const deckZ=-10.538,deckY=1.335,deckW=1.82,deckH=.49;
  box(17,deckY,-10.755,1.91,.55,.39,M.black);
  box(17,deckY,-10.554,deckW+.04,deckH+.027,.042,M.silver);
  box(17,1.59,-10.79,1.80,.019,.34,M.steel);
  for(let i=0;i<21;i++)box(16.19+i*.079,1.603,-10.815,.024,.016,.155,M.black);
  const fascia=mat(0xe4ddca,ink(1536,428,(c,w,h)=>{
    c.fillStyle='#b9b9ab';c.fillRect(0,0,w,h);
    for(let j=0;j<3600;j++){c.fillStyle=j%3?'rgba(246,242,219,.13)':'rgba(34,40,39,.10)';c.fillRect(j*157%w,j*193%h,3+j*17%70,.72);}
    c.fillStyle='#373c3b';c.fillRect(10,9,w-20,55);c.fillStyle='#dedbcb';c.font='bold 30px monospace';
    c.fillText('HANYEONG   /   TC-7',32,47);c.font='18px monospace';c.fillText('STEREO CASSETTE TRANSPORT   •   SCHOOL BROADCAST',682,43);
    for(const mx of [80,336]){
      c.fillStyle='#292d2a';c.fillRect(mx,92,232,133);c.fillStyle='#bb9e68';c.fillRect(mx+5,97,222,123);
      const g=c.createLinearGradient(0,97,0,220);g.addColorStop(0,'#a89063');g.addColorStop(.28,'#ebd3a1');g.addColorStop(1,'#c7af85');c.fillStyle=g;c.fillRect(mx+9,100,214,115);
      for(let j=0;j<26;j++){const v=-.89+j*.07,r=j%5?97:88;c.beginPath();c.strokeStyle=j>19?'#8f4032':'#4a493c';c.lineWidth=j%5?1.5:2.4;c.moveTo(mx+116+Math.sin(v)*r,215-Math.cos(v)*r);c.lineTo(mx+116+Math.sin(v)*105,215-Math.cos(v)*105);c.stroke();}
      c.font='13px monospace';c.fillStyle='#4b4c40';c.fillText('−20    −7    0  +3',mx+35,170);c.font='bold 15px serif';c.fillText('VU',mx+103,200);
    }
    c.fillStyle='#343a38';c.font='bold 16px monospace';c.fillText('OUTPUT  L / R',88,256);
    c.strokeStyle='#53584f';c.strokeRect(70,278,458,119);c.font='17px monospace';c.fillText('MON',94,371);c.fillText('PHONES',300,371);
    c.fillRect(620,87,535,247);c.fillStyle='#6c7469';c.fillRect(632,96,511,226);
    c.fillStyle='#303831';c.fillRect(656,104,465,170);c.fillStyle='#d3cbb0';c.font='bold 19px monospace';c.fillText('TYPE I  /  NORMAL',666,306);
    c.fillStyle='#444b43';c.font='15px monospace';c.fillText('EJECT',631,379);c.fillText('REW  /  PLAY  /  STOP  /  REC',761,379);
    c.fillText('SOURCE',1221,127);c.fillText('RETURN',1357,127);c.fillText('REC  LEVEL',1236,363);c.fillText('STEREO     MIC',1221,402);
  }),.31);
  plane(17,deckY,deckZ+.009,deckW,deckH,fascia);
  const toFace=(u,v)=>[17+(u/1536-.5)*deckW,deckY+(.5-v/428)*deckH,deckZ+.016];
  for(const x of [16.033,17.967]){
    box(x,deckY,deckZ-.021,.087,.54,.062,M.iron);
    for(const y of [1.124,1.552])cyl(x,y,deckZ+.020,.028,.014,.028,M.silver,0,PI/2);
  }
  const needles=[];
  for(const px of [196,452]){
    const [x,y,z]=toFace(px,210);const pivot=new T.Group();pivot.position.set(x,y,z);root.add(pivot);
    const needle=new T.Mesh(G.box,M.maroon);needle.scale.set(.0028,.091,.0025);needle.position.y=.0455;pivot.add(needle);pivot.rotation.z=.67;needles.push(pivot);
  }
  const tapeHubs=new T.Group();root.add(tapeHubs);
  for(const px of [752,1016]){
    const [x,y,z]=toFace(px,193);cyl(x,y,z,.097,.012,.097,M.iron,0,PI/2);
    cyl(x,y,z+.009,.032,.02,.032,M.silver,0,PI/2);
    const hub=new T.Mesh(G.round,M.paper);hub.rotation.x=PI/2;hub.position.set(x,y,z+.018);hub.scale.set(.071,.013,.071);tapeHubs.add(hub);
    for(let k=0;k<3;k++){const a=k*2*PI/3,ax=x+Math.sin(a)*.020,ay=y+Math.cos(a)*.020;
      const cut=new T.Mesh(G.box,M.black);cut.position.set(ax,ay,z+.026);cut.scale.set(.010,.014,.004);cut.rotation.z=-a;tapeHubs.add(cut);}
  }
  for(const px of [1227,1381,331,442]){
    const [x,y,z]=toFace(px,px>1000?204:314);
    cyl(x,y,z+.013,.055,.024,.055,M.black,0,PI/2);cyl(x,y,z+.034,.045,.027,.045,M.iron,0,PI/2);
    box(x-.006,y+.009,z+.049,.004,.013,.003,M.paper);
  }
  // The transport keys actually project below the tape hatch on the plinth.
  for(let j=0;j<6;j++){const x=16.78+j*.091;
    box(x,1.076,-10.41,.082,.043,.144,j===5?M.maroon:j===2?M.paper:M.iron,0,-.078);
    box(x,1.101,-10.394,.027,.002,.013,j===2?M.black:M.chalk);
  }
  // An angled gooseneck talkback microphone and its screened lead occupy
  // the left side of the desk. Capsule and vents are visible at hand distance.
  const micCurve=new T.CatmullRomCurve3([[0,0,0],[.016,.12,0],[.09,.24,.013],[.15,.36,.017],[.23,.41,.071]].map(v=>new T.Vector3(...v)));
  box(16.0,.840,-10.25,.25,.098,.25,M.black);
  piece(new T.TubeGeometry(micCurve,20,.017,8,false),M.iron,15.99,.876,-10.24,1,1,1);
  piece(G.sphere,M.black,16.245,1.300,-10.151,.110,.080,.131,-.62,-.54);
  for(let j=0;j<4;j++)box(16.22+j*.013,1.326-j*.004,-10.104,.006,.011,.035,M.steel,-.57,-.44);
  const cordCurve=new T.CatmullRomCurve3([[-.01,0,0],[-.18,-.034,-.14],[-.24,-.05,-.38],[-.12,-.027,-.56],[.19,-.012,-.65]].map(v=>new T.Vector3(...v)));
  piece(new T.TubeGeometry(cordCurve,20,.009,6,false),M.rubber,16.0,.817,-10.22,1,1,1);
  // Acoustic wall strips catch alternating ridges of the work light.
  for(const x of [9.58,23.91])for(let i=0;i<12;i++){
    box(x+i*.17,1.88,-11.85,.13,1.44,.095,i%3===0?M.edge:M.wood);
  }
  // Private rooms have a different ceiling and colour rhythm from the corridors.
  for(let x=-26;x<26;x+=1.2)box(x,3.404,-7.24,.022,.021,9.2,M.trim);
  for(let z=-11.6;z< -2.6;z+=1.2)for(const r of roomDefs)box((r.a+r.b)*.5,3.402,z,r.b-r.a-.14,.027,.02,M.trim);
  for(const [x,z] of [[-17.23,-4.46],[-6.3,-4.71],[26.29,-3.98]]){
    cyl(x,.24,z,.34,.48,.34,M.steel);cyl(x,.486,z,.315,.019,.315,M.black);shade(x,z,.56,.58);
  }
  // Rear gallery has downpipes, utility grilles and a green canvas cover over stored chairs.
  for(let x=-24;x<27;x+=8.4){
    cyl(x,1.69,-12.23,.09,3.36,.09,M.steel);
    for(const y of [.4,2.45])box(x,y,-12.20,.16,.055,.18,M.iron);
    box(x+1.06,2.09,-12.17,1.14,.55,.13,M.trim);
    for(let j=0;j<8;j++)box(x+1.06,1.91+j*.054,-12.255,1.02,.024,.021,M.iron);
  }
  for(let i=0;i<3;i++){box(-16.5+i*.62,.43,-15.10,.58,.82,.67,M.green);shade(-16.5+i*.62,-15.1,.82,.92);}
  obstacle(-15.88,-15.10,1.82,.67);
  // Props in this row travel with their pivots. The collapsed desk occupies
  // the same corner when the player returns via the gallery.
  function prop(x,y,z){const g=new T.Group();g.position.set(x,y,z);root.add(g);return g;}
  function bit(parent,g,m,x,y,z,w,h,d){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
  }
  const tipped=prop(-18.45,0,-6.40);
  bit(tipped,G.box,M.wood,0,.76,0,1.04,.063,.62);
  bit(tipped,G.box,M.edge,0,.714,0,.99,.029,.59);
  bit(tipped,G.box,M.locker,0,.59,-.19,.90,.19,.04);
  for(const x of [-.40,.40])for(const z of [-.22,.22]){
    bit(tipped,G.round,M.steel,x,.35,z,.034,.70,.034);
    bit(tipped,G.round,M.rubber,x,.031,z,.046,.054,.046);
  }
  const exercise=mat(0xf1eddd,ink(640,448,(c,w,h)=>{
    c.fillStyle='#dedccd';c.fillRect(0,0,w,h);for(let y=64;y<h;y+=26){c.fillStyle='#a5b8b4';c.fillRect(14,y,w-29,1);}
    c.fillStyle='#48626c';c.font='30px serif';c.fillText('수학　2학년 3반',28,42);c.font='italic 31px Georgia';c.fillText('f(x) = (x − 2)²',49,109);
    c.strokeStyle='#4b6061';c.lineWidth=2;c.beginPath();c.moveTo(98,346);c.lineTo(327,346);c.moveTo(158,386);c.lineTo(158,162);c.moveTo(120,202);c.quadraticCurveTo(226,452,310,161);c.stroke();
    c.font='27px serif';c.fillText('你又把图画反了！',326,211);c.fillStyle='#805b53';c.font='22px serif';c.fillText('—— 明淑',428,248);
  }));
  bit(tipped,G.box,M.navy,-.10,.81,.04,.45,.037,.31);
  bit(tipped,G.flat,exercise,-.10,.833,.04,.44,.30,1).rotation.x=-PI/2;
  const pencil=bit(tipped,G.round,M.maroon,.31,.802,-.07,.009,.155,.009);pencil.rotation.z=1.42;
  bit(tipped,G.sphere,M.navy,.28,.817,.15,.23,.069,.083);
  chair(-18.05,-5.85,-.23);
  // Notebooks, folded jumpers and bags are staggered so the middle aisle
  // remains open through the interrupted lesson.
  for(const [x,z,r,i] of [[-24.65,-8.32,.19,0],[-20.22,-8.01,-.16,1],[-12.56,-8.35,.17,2],[-24.4,-5.75,-.18,1],[-20.6,-4.01,.22,2]]){
    piece(G.sphere,bookColors[i],x,.21,z,.39,.45,.27,r);
    piece(G.sphere,M.edge,x+.025,.20,z+.096,.27,.25,.13,r);
    box(x,.33,z+.126,.24,.014,.025,M.silver,r);
  }
  for(const [x,z,r] of [[-24,-6.51,-.14],[-20.57,-4.4,.03],[-12,-8.70,.22]]){
    cyl(x,.89,z,.070,.21,.070,M.bedding);cyl(x,1.013,z,.042,.034,.042,M.navy);
    box(x-.17,.801,z+.14,.20,.02,.03,M.rust,r+.31);
  }
  desk(-22.86,-10.51,.94,.46);
  const triangle=new T.Shape();triangle.moveTo(0,0);triangle.lineTo(.40,0);triangle.lineTo(0,.27);triangle.closePath();
  const hole=new T.Path();hole.moveTo(.034,.036);hole.lineTo(.034,.206);hole.lineTo(.30,.036);hole.closePath();triangle.holes.push(hole);
  piece(new T.ExtrudeGeometry(triangle,{depth:.006,bevelEnabled:false}),M.wood,-23.32,1.13,-11.63,1,1,1,0,0,-.14);
  box(-20.94,.954,-11.68,.22,.07,.092,M.green);box(-20.94,.923,-11.68,.22,.018,.095,M.bedding);
  const stuckBag=prop(-17.86,.13,-6.45);
  bit(stuckBag,G.sphere,M.maroon,0,0,0,.40,.31,.24);bit(stuckBag,G.sphere,M.rust,.012,-.037,.101,.31,.18,.063);
  const strap=new T.CatmullRomCurve3([[-.10,.06,0],[-.18,.15,-.08],[-.35,.067,-.14],[-.41,.016,-.05]].map(v=>new T.Vector3(...v)));
  bit(stuckBag,new T.TubeGeometry(strap,15,.013,6,false),M.maroon,0,0,0,1,1,1);
  const classDoor=prop(-17.02,0,-2.36);
  bit(classDoor,G.box,M.wood,1.01,1.11,0,2.01,2.18,.075);
  bit(classDoor,G.box,M.trim,1.48,1.57,-.045,.48,.54,.014);bit(classDoor,G.box,M.silver,1.8,1.03,-.076,.22,.036,.08);
  const backSlide=prop(-10.3,0,-11.99);
  bit(backSlide,G.box,M.locker,0,1.15,0,2.07,2.28,.074);
  bit(backSlide,G.box,M.iron,.77,1.08,.063,.05,.22,.055);bit(backSlide,G.box,M.silver,0,.20,.045,2.02,.37,.017);
  bit(backSlide,G.flat,card(['옥외 복도','雨棚'],'#35534a','#dee0ca','#749179'),0,1.65,.046,.81,.31,1);
  const braceCart=prop(-15.19,0,-4.57); 
  for(const x of [-.37,.37])for(const z of [-.24,.24])bit(braceCart,G.sphere,M.rubber,x,.075,z,.12,.14,.08);
  bit(braceCart,G.box,M.steel,0,.19,0,.92,.07,.63);bit(braceCart,G.box,M.wood,0,.46,0,.82,.44,.57);
  bit(braceCart,G.flat,card(['3반　공책','三班作业本'],'#b6a384','#434639','#8b6656'),0,.50,.29,.57,.22,1);
  const radioCase=prop(-10.31,.10,-12.85);
  const rescueCanvas=mat(0xb7663e,schoolWood,.04);
  bit(radioCase,G.box,rescueCanvas,0,0,0,.62,.18,.38);bit(radioCase,G.box,M.paper,0,.099,0,.43,.012,.09);
  bit(radioCase,G.box,M.iron,.12,.16,-.02,.24,.086,.14);bit(radioCase,G.box,M.silver,-.16,.101,.10,.043,.039,.043);
  const wrap=prop(4.98,1.04,-6.77);bit(wrap,G.round,M.paper,0,0,0,.15,.088,.15);bit(wrap,G.round,M.bedding,0,.049,0,.072,.013,.072);
  const bedside=prop(-1.02,0,-10.50);
  bit(bedside,G.box,M.bedding,0,.86,0,.87,.054,.47);
  for(const x of [-.32,.32])for(const z of [-.16,.16])bit(bedside,G.round,M.silver,x,.44,z,.031,.84,.031);
  bit(bedside,G.box,M.navy,-.10,.99,-.007,.39,.19,.16);
  bit(bedside,G.flat,card(['FM 93.9','●　　○　　○'],'#b8b2a1','#38413a','#76634f'),-.097,.99,.083,.32,.13,1);
  const aerial=bit(bedside,G.round,M.silver,.10,1.17,-.06,.007,.32,.007);aerial.rotation.z=-.42;
  const dialLamp=bit(bedside,G.sphere,amberLED,.01,1.042,.09,.019,.012,.011);
  obstacle(-1.02,-10.5,.87,.47);
  const cartDoor=prop(27.27,0,-13.68);bit(cartDoor,G.box,M.steel,0,.24,0,.53,.08,.75);bit(cartDoor,G.box,M.green,0,.48,0,.45,.42,.64);
  for(const x of [-.17,.17])for(const z of [-.25,.25])bit(cartDoor,G.sphere,M.rubber,x,.12,z,.13,.20,.10);
  // Rain-lit, painted apartment blocks beyond the sports fence. The nearest
  // railing and court markings establish the distance to the far façades.
  for(let i=0;i<7;i++){const x=-40+i*13,depth=19+(i%3)*1.8;
    box(x,4.35,depth,8.7,8.7,3.8,M.cream);box(x,8.79,depth,8.94,.18,4.0,M.concrete);
    for(let j=0;j<4;j++)for(let k=0;k<6;k++){box(x-3.68+k*1.41,1.17+j*1.92,depth-1.92,.93,.92,.08,M.trim);box(x-3.68+k*1.41,1.17+j*1.92,depth-1.97,.78,.74,.03,M.navy);}
  }
  for(let i=0;i<6;i++)box(-26+i*10,.017,7,9.86,.014,.042,M.chalk);
  for(let i=0;i<5;i++){const xx=-24+i*12;box(xx,1.45,10,.065,2.9,.065,M.trim);for(let j=0;j<7;j++)box(xx+6,.45+j*.35,10,12,.013,.013,M.trim);}
  for(const {geo,material,instances} of bins.values()){const mesh=new T.InstancedMesh(geo,material,instances.length);instances.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);}
  const light=new T.HemisphereLight(0xd8e5e9,0x9a8b73,.88);root.add(light);
  const sun=new T.DirectionalLight(0xffe6c6,.88);sun.position.set(6,14,9);root.add(sun);
  const classroomLight=new T.PointLight(0xe4eeeb,13,16,1.65);classroomLight.position.set(-17.8,2.93,-6.7);root.add(classroomLight);
  for(const [x,z,c,power] of [[-20,-8.4,0xe9cf9e,14],[18,-9.5,0xa9d0dc,17],[-1,-6.3,0xe9ddc0,10],[-25,-14.7,0xf2bc74,9]]){
    const l=new T.PointLight(c,power,12,1.76);l.position.set(x,3.06,z);root.add(l);
    dynamic(G.box,c===0xa9d0dc?M.mint:M.amber,x,3.28,z,1.24,.037,.14);
  }

  const ming=api.companion,ho=api.attendant;
  const extras=prop(0,0,0);extras.userData.noBullet=true;
  const backgroundCast=window.buildActors(T,extras,'school');
  extras.getObjectByName('infected').name='classroom-unused-performer';
  const teacher={x:-19.62,z:-10.98,y:0,heading:PI,gesture:'meet',visible:true,pose:''};
  const runner={x:-20.34,z:-6.01,y:0,heading:PI,gesture:'meet',visible:true,pose:'seated'};
  const chalkChip=dynamic(G.round,M.chalk,-19.95,1.44,-11.27,.016,.076,.016);
  const chalkEnd=dynamic(G.round,M.chalk,-19.96,1.44,-11.27,.016,.036,.016);
  const teacherMesh=extras.getObjectByName('mother');teacherMesh.name='classroom-teacher';teacherMesh.scale.set(1.09,1.06,1.04);
  teacherMesh.traverse(o=>{
    if(o.name==='mother-garment')o.material.color.setHex(0xb4a38c);
    if(o.material?.map&&o.geometry?.parameters?.width===.094)o.visible=false;
  });
  let guestClock=0;
  function backgroundPeople(dt,active){
    guestClock+=active?dt:0;
    const t=guestClock;
    teacher.visible=t<10.0;runner.visible=t<8.5;extras.visible=teacher.visible||runner.visible;
    if(!extras.visible)return;
    const moveAlong=(actor,stops)=>{
      let n=1;while(n<stops.length-1&&t>stops[n][0])n++;
      const [a,x,z]=stops[n-1],[b,tx,tz]=stops[n],s=clamp((t-a)/(b-a),0,1);
      actor.x=x+(tx-x)*s;actor.z=z+(tz-z)*s;actor.moving=t>=a&&t<b&&(x!==tx||z!==tz);
      actor.heading=actor.moving?Math.atan2(tx-x,tz-z):PI;
    };
    moveAlong(teacher,[[0,-19.62,-10.98],[3.1,-19.62,-10.98],[4.4,-18.3,-9.6],[5.9,-16.3,-7.2],[7.3,-15.86,-3.15],[8,-15.86,-1.62],[10,-20.4,-.23]]);
    moveAlong(runner,[[0,-20.34,-5.97],[3.25,-20.34,-5.97],[4.8,-18.6,-4.92],[6.02,-15.98,-3.31],[6.8,-15.90,-1.47],[8.5,-11.6,-.38]]);
    if(t<3.1)teacher.heading=2.61+Math.sin(t*1.1)*.19;
    runner.pose=t<3.25?'seated':'';backgroundCast.update(dt,{mother:teacher,attendant:runner,infected:null});
    const fall=Math.min(.59,Math.max(0,t-2.95));
    chalkChip.position.set(-19.95+fall*.41,Math.max(.022,1.44-4.9*fall*fall),-11.27+fall*.37);
    chalkEnd.position.set(-19.96-fall*.19,Math.max(.013,1.44-5.3*fall*fall),-11.27+fall*.21);
    chalkChip.rotation.z=.92+fall*8;chalkEnd.rotation.z=.92+fall*6;
    if(t<3.1){const arm=teacherMesh.getObjectByName('upperarm01.R'),elbow=teacherMesh.getObjectByName('lowerarm01.R');
      arm.rotateX(-.82);arm.rotateZ(.20);elbow.rotateX(-.91+.15*Math.sin(t*4.7));}
  }
  backgroundPeople(1/60,false);
  const points={
    page:[-18.47,.84,-6.39,'折角的作业纸','class'],bag:[-17.86,.35,-6.45,'明淑的书包','class'],
    brace:[-16.04,1.05,-2.62,'正浩抵着的门','class'],hatch:[-9.57,1.05,-11.89,'雨棚门闩','class'],
    kit:[-10.31,.27,-12.85,'救援员递进来的包','gallery'],guard:[2.02,1.2,-12.58,'保健室雨棚门','gallery'],
    radio:[-1.10,1.0,-10.40,'床头的收音机','clinic'],wrap:[4.98,1.06,-6.77,'校医的绷带','clinic'],
    mic:[16.24,1.28,-10.16,'话筒','studio'],bell:[13.02,1.1,-10.46,'西廊的送出键','studio'],
    front:[-31.72,1.1,.12,'值班岗正门','hall'],back:[27.24,.47,-13.68,'卡住后门的推车','gallery']
  };
  const brief={
    lesson:'数学课还没下。明淑把作业纸推到你手边。',
    pinned:'明淑被压住了。拉她出来。',
    brace:'到正浩身边顶住门，让他把书箱推过来。',
    hatch:'去黑板右边。你拉门闩，正浩推开雨棚门。',
    kit:'雨棚下有个急救包。拿上电台，带他们走。',
    crossing:'正浩在扶明淑。到保健室后门接应他们，或进屋打开收音机引走脚步。',
    support:'照应两名同学，让他们穿过雨棚、进保健室。',
    studio:'去广播室找出口。路过保健室可以给明淑拿绷带。',
    calling:'守住广播室，让正浩把话说完。',
    escortFront:'带两人穿过前廊，到西门接应等在外面的同学。',
    escortBack:'沿雨棚向东，到球场那扇侧门。',
    opening:'等两个人到齐，推开出口。',
    egress:'穿过门，等两名同学都出来。'
  };
  const fresh=()=>({stage:'lesson',clock:0,age:0,read:false,wrapped:false,choice:'',crossing:'',armed:false,freed:false,gate:0,alert:0,openRear:false,thud:false,warned:false});
  let state=fresh(),deskTilt=0,cartPush=0,hatchOpen=0,lastThreat=false;
  const people=[ming,ho],routes=new Map();
  const dist=(a,x,z)=>Math.hypot(a.x-x,a.z-z);
  function stage(k){state.stage=k;state.age=0;api.task(brief[k]);api.storyBeat?.(k==='calling'?'danger':k==='egress'?'egress':k);}
  function say(s,t=4){api.speak(s,t);}
  const inRange=(x,z,a,b,c,d)=>x>a&&x<b&&z>c&&z<d;
  function allowed(x,z){
    let inside=inRange(x,z,-31.67,31.67,-2.14,2.52)||inRange(x,z,-28.63,28.28,-15.86,-12.22);
    if(!inside)for(const r of roomDefs){
      if(inRange(x,z,r.a+.25,r.b-.25,-11.78,-2.60)||
        (r.a!==-27&&inRange(x,z,r.front-.88,r.front+.88,-2.75,-1.91))||
        ((r.a!==-27||state.openRear)&&inRange(x,z,r.back-.88,r.back+.88,-12.45,-11.51))){inside=true;break;}
    }
    if(!inside&&state.stage==='egress'&&state.gate>.78){
      inside=state.choice==='front'?inRange(x,z,-35.05,-31.4,-.78,1.01):inRange(x,z,27.98,32,-15.66,-12.41);
    }
    if(!inside)return false;
    if(inRange(x,z,-3.18,-.78,-8.51,-8.06))return false;
    if(inRange(x,z,-18.95,-18.0,-6.72,-6.10))return false;
    return !blocks.some(b=>inRange(x,z,b[0],b[1],b[2],b[3]));
  }
  function roomAt(p){
    if(p.z< -12)return 'gallery';
    if(p.z< -2.35)return p.x< -7?'class':p.x<7.5?'clinic':'studio';
    return 'hall';
  }
  const names={hall:'一层前廊',gallery:'后楼雨棚',class:'高二三班',clinic:'保健室',studio:'广播室'};
  const location=p=>'松里高中 / '+names[roomAt(p)];
  function options(){
    switch(state.stage){
      case 'lesson':return state.read?[]:[['page','展开同桌的纸条']];
      case 'pinned':return [['bag','抬起桌角，拉出明淑']];
      case 'brace':return [['brace','替正浩抵住门']];
      case 'hatch':return [['hatch','向上抬住门闩']];
      case 'kit':return [['kit','接过电台和防卫装备']];
      case 'crossing':return [['guard','举手招呼他们，守住这扇门'],['radio','拧开床头收音机，把脚步引开']];
      case 'studio':return [...(state.wrapped?[]:[['wrap','拿绷带给明淑']]),['mic','接通校外广播，让同学来西门'],['bell','把铃声送去西廊，三人走雨棚']];
      case 'escortFront':return [['front','接住外面同学递来的门把']];
      case 'escortBack':return [['back','抬车轮，让明淑拉开后门']];
      default:return [];
    }
  }
  function focus(p){
    let nearest=null,best=Infinity;
    for(const pair of options()){
      const [x,y,z,,room]=points[pair[0]],d=dist(p,x,z);
      if(room!==roomAt(p)||d>2.20||d>best)continue;
      if(d>.6&&(-Math.sin(p.yaw)*(x-p.x)-Math.cos(p.yaw)*(z-p.z))/d<.50)continue;
      best=d;nearest=pair;
    }
    return nearest;
  }
  const prompt=p=>{const f=focus(p);return f?'E　'+f[1]:'';};
  const focusPoint=p=>{const f=focus(p);return f&&points[f[0]].slice(0,3);};
  function target(){
    const p=api.player;
    if(state.stage==='egress')return state.choice==='front'?[-34,.12,'门外值班岗']:[30.55,-14.17,'篮球场'];
    const k=({lesson:'page',pinned:'bag',brace:'brace',hatch:'hatch',kit:'kit',crossing:roomAt(p)==='clinic'?'radio':'guard',support:'guard',studio:'mic',calling:'mic',escortFront:'front',escortBack:'back'})[state.stage]||state.choice;
    const goal=points[k];if(!goal)return null;
    const here=roomAt(p),there=goal[4];if(here===there)return [goal[0],goal[2],goal[3]];
    if(here==='class')return [-10.3,-12.82,'黑板右边的雨棚门'];
    if(here==='studio')return there==='hall'?[15,-.1,'广播室前门']:[23,-13.05,'广播室后门'];
    if(here==='clinic')return there==='hall'?[2,-.12,'保健室前门']:[2,-13.12,'保健室后门'];
    if(here==='gallery')return there==='class'?[-10.3,-11.0,'高二三班后门']:there==='clinic'?[2,-11.15,'保健室后门']:[23,-11.10,'广播室后门'];
    return [there==='clinic'?2:15,-3.21,there==='clinic'?'保健室':'广播室'];
  }
  function checkpoint(label){
    const threat=api.enemy?.visible&&!api.enemy.dead?{x:api.enemy.x,z:api.enemy.z,lure:api.enemy.lure}:null;
    api.checkpoint?.(label,{version:2,stage:state.stage,read:state.read,wrapped:state.wrapped,choice:state.choice,crossing:state.crossing,armed:state.armed,freed:state.freed,openRear:state.openRear,alert:state.alert,
      classmates:people.map(c=>({x:c.x,z:c.z,heading:c.heading})),threat});
  }
  function spawn(x,z,speed=1.04){
    api.spawn(x,z,{life:3,speed,y:0});api.arm?.(state.armed);
  }
  function outbreak(){
    stage('pinned');api.cue('knockBack',.47);api.cue('door',.32,4);
    Object.assign(ming,{pose:'pinned',x:-17.87,z:-6.61,heading:.55});
    ho.pose='brace';spawn(-15.9,-1.18,.85);
    api.enemy.lure={x:-16,z:-1.72};
    say('正浩：“别开门！我顶着，你把明淑拉出来。”',4.6);
  }
  function propsAtRest(){
    deskTilt=state.stage==='lesson'?0:state.freed?-.48:-1.06;
    cartPush=['lesson','pinned','brace'].includes(state.stage)?0:1;hatchOpen=state.openRear?1:0;
    tipped.rotation.z=deskTilt;braceCart.position.set(-15.19-cartPush*.92,0,-4.57+cartPush*1.52);
    backSlide.position.x=-10.3+2.03*hatchOpen;stuckBag.visible=true;radioCase.visible=!state.armed;wrap.visible=!state.wrapped;
    gateLeaves[0].position.z=.1;backLeaf.position.z=-14.17;cartDoor.position.z=-13.68;
    classDoor.rotation.y=state.stage==='lesson'?1.43:0;screenGroup.scale.x=.32;tapeHubs.visible=true;reel.visible=false;roll.visible=true;dialLamp.visible=state.crossing==='radio';
    leds.forEach((v,i)=>v.material=i===0&&state.choice?amberLED:cyanLED);
  }
  function start(restoring=false){
    state=fresh();routes.clear();lastThreat=false;guestClock=0;api.despawn?.();api.arm?.(false);
    Object.assign(ming,{x:-17.94,y:0,z:-5.91,visible:true,pose:'seated',gesture:'meet',heading:PI,moving:false});
    Object.assign(ho,{x:-15.92,y:0,z:-4.68,visible:true,pose:'',gesture:'meet',heading:PI,moving:false});
    stage('lesson');propsAtRest();if(!restoring)say('粉笔断了半截。明淑低头把笑憋进袖口，往你这边推了推练习本。',3.3);
  }
  function restore(data){
    if(!data||data.version!==2||!brief[data.stage]){Object.assign(api.player,entry);return;}
    Object.assign(state,{choice:data.choice||'',crossing:data.crossing||'',freed:!!data.freed,openRear:!!data.openRear,read:!!data.read,armed:!!data.armed,wrapped:!!data.wrapped,alert:data.alert||0});
    people.forEach((c,i)=>{const a=data.classmates?.[i];if(a&&Number.isFinite(a.x)&&Number.isFinite(a.z))Object.assign(c,a);});
    api.arm?.(state.armed);Object.assign(ming,{pose:state.freed?(state.wrapped?'':'limp'):'pinned'});ho.pose=state.openRear?'':'brace';
    if(data.threat){spawn(data.threat.x,data.threat.z);api.enemy.lure=data.threat.lure;}
    routes.clear();guestClock=12;backgroundPeople(0,false);stage(data.stage);propsAtRest();
  }
  function interact(p){
    const pair=focus(p);if(!pair)return;const k=pair[0];
    switch(k){
      case 'page':
        state.read=true;api.keepNote?.();api.cue('paper');say('纸边有正浩的铅笔字：“别举手，拜托。”你把它塞进口袋。',2.4);break;
      case 'bag':
        state.freed=true;state.read=true;api.keepNote?.();api.cue('wheel');ming.pose='limp';
        stage('brace');say('明淑：“书包带卡住了。拉我，别拉包！”',4);break;
      case 'brace':
        api.cue('wheel');stage('hatch');say('书箱顶住门的时候，正浩的手才敢松开。明淑朝黑板右边指了指。',4);
        checkpoint('高二三班 · 书箱抵住门');break;
      case 'hatch':
        if(dist(ho,-10.64,-11.08)>2.7){say('门闩已经抬起。正浩正从课桌之间挤过来。',1.8);return;}
        state.openRear=true;api.cue('door');stage('kit');ho.pose='';say('门开了一条缝。雨棚下，一个橙色的包被人从墙外推进来，电台还响着。',4.5);break;
      case 'kit':
        state.armed=true;api.arm?.(true);api.cue('pouch');radioCase.visible=false;
        spawn(10.2,-14.15,1.05);stage('crossing');say('铁栏后有一双脚停住了。正浩把明淑的胳膊架上肩，等你招手。',3.9);
        checkpoint('雨棚 · 三人脱困');break;
      case 'guard':case 'radio':
        state.crossing=k;stage('support');
        if(k==='radio'){
          dialLamp.visible=true;api.cue('intercom');api.cue('schoolBell',-.29,3.8);
          if(api.enemy.visible&&!api.enemy.dead)api.enemy.lure={x:-1.05,z:-9.56,remaining:16};
          say('播报天气的声音从保健室里冒出来。正浩听着栏杆外的脚步，扶明淑往门里走。',4);
        }else{api.cue('knockSingle');say('正浩看见你的手。明淑抓紧了他的校服袖口。',2.8);}
        break;
      case 'wrap':
        if(dist(p,ming.x,ming.z)>5){say('明淑还在后面。等她过来。',1.8);return;}
        state.wrapped=true;wrap.visible=false;ming.pose='';api.cue('pouch');say('明淑在床沿坐了一下，重新系紧球鞋。这回她自己站了起来。',4);
        checkpoint('保健室 · 重新站起来');break;
      case 'mic':
        state.choice='front';api.cue('intercom');stage('calling');
        say('正浩：“西门有人。要走那边，我来叫他们。”',4);break;
      case 'bell':
        state.choice='back';api.cue('schoolBell',-.87);stage('escortBack');
        spawn(-6,.48,1.12);api.enemy.lure={x:-28.2,z:.4};
        say('西廊响起下课铃。明淑听到第一串脚步转了弯，才向你招手。',3.7);
        checkpoint('广播室 · 雨棚绕行');break;
      case 'front':case 'back':
        if(people.some(c=>dist(c,p.x,p.z)>5.6)){say('身后还有脚步。先把门扶住，等他们跟上。',2);return;}
        api.cue(k==='front'?'knockSingle':'wheel');stage('opening');ming.pose='brace';ho.pose='brace';say('明淑：“你先过去。我抓着门呢。”',3.6);break;
    }
  }
  function swept(x,z,tx,tz){
    const count=Math.ceil(Math.hypot(x-tx,z-tz)/.21);
    for(let i=1;i<=count;i++)if(!allowed(x+(tx-x)*i/count,z+(tz-z)*i/count))return false;
    return true;
  }
  // Seek through the same doors as the player. A companion may have been
  // separated by desks, or still be on the other side of a courtyard wall.
  function pathFor(c,tx,tz){
    const h=.48,queue=[[0,0,-1]],seen=new Set(['0,0']);let best=0,bestD=dist(c,tx,tz);
    for(let j=0;j<queue.length&&j<6800;j++){
      const [i,k]=queue[j],x=c.x+i*h,z=c.z+k*h,d=Math.hypot(x-tx,z-tz);
      if(d<bestD){bestD=d;best=j;}
      if(d<3.2&&swept(x,z,tx,tz)){best=j;break;}
      for(const [di,dk] of [[0,1],[1,0],[0,-1],[-1,0]]){
        const ni=i+di,nk=k+dk,key=ni+','+nk;if(seen.has(key))continue;seen.add(key);
        if(swept(x,z,x+di*h,z+dk*h))queue.push([ni,nk,j]);
      }
    }
    if(!best)return [];
    const way=[];for(let j=best;j>0;j=queue[j][2])way.push([c.x+queue[j][0]*h,c.z+queue[j][1]*h]);return way.reverse();
  }
  function steer(c,tx,tz,dt,stop,speed){
    c.moving=false;
    const distance=dist(c,tx,tz);if(distance<=stop)return;
    let x=tx,z=tz;
    if(!swept(c.x,c.z,tx,tz)){
      let nav=routes.get(c);
      if(!nav||state.clock>=nav.until||Math.hypot(tx-nav.x,tz-nav.z)>3){
        nav={path:pathFor(c,tx,tz),x:tx,z:tz,until:state.clock+1.6};routes.set(c,nav);
      }
      while(nav.path.length&&dist(c,...nav.path[0])<.13)nav.path.shift();
      if(!nav.path.length)return;
      [x,z]=nav.path[0];
    }else routes.delete(c);
    const dx=x-c.x,dz=z-c.z,d=Math.hypot(dx,dz);if(d<.02)return;
    const step=Math.min(d,dt*speed,Math.max(.05,distance-stop+.02));
    c.heading=Math.atan2(dx,dz);c.x+=dx*step/d;c.z+=dz*step/d;c.moving=true;
  }
  function update(dt,p){
    state.clock+=dt;state.age+=dt;rainMat.uniforms.clock.value=state.clock;backgroundPeople(dt,true);
    const k=state.stage;
    const tilt=k==='lesson'?0:state.freed?-.48:-1.06;
    deskTilt+=(tilt-deskTilt)*(1-Math.exp(-dt*5.2));tipped.rotation.z=deskTilt;
    const wedged=!['lesson','pinned','brace'].includes(k);
    cartPush+=((wedged?1:0)-cartPush)*(1-Math.exp(-dt*2.7));braceCart.position.set(-15.19-cartPush*.92,0,-4.57+cartPush*1.52);
    stuckBag.position.y=state.freed?.075:.13;
    hatchOpen+=((state.openRear?1:0)-hatchOpen)*(1-Math.exp(-dt*3.1));backSlide.position.x=-10.3+2.03*hatchOpen;
    classDoor.rotation.y=k==='lesson'?1.43:k==='pinned'?1.43*Math.exp(-state.age*7)+.026*Math.max(0,Math.sin(state.clock*5.1))**8:k==='brace'?.026*Math.max(0,Math.sin(state.clock*5.1))**8:0;
    classroomLight.intensity=k==='pinned'&&state.age<1.1?6+7*Math.abs(Math.sin(state.age*22)):13;
    for(const n of needles)n.rotation.z=k==='calling'?.31+.3*Math.sin(state.clock*17):.67;
    if(k==='lesson'){
      if(state.age>.6)steer(ho,-16.31,-3.17,dt,.18,1.4);
      if(state.age>2.95&&!state.thud){state.thud=true;api.cue('knockBack',.54,8.0);}
      if(state.age>8.05){state.thud=false;outbreak();}return;
    }
    if(k==='pinned'){
      steer(ho,-16.31,-2.95,dt,.18,2.8);ho.heading=0;
      if(!state.thud&&state.age>6.8){api.cue('knockBack',.3);state.thud=true;}
      return;
    }
    if(k==='brace'){steer(ming,p.x,p.z,dt,1.15,2);return;}
    if(k==='hatch'){
      ho.pose='';steer(ho,-10.61,-11.14,dt,.24,2.72);
      steer(ming,p.x,p.z,dt,1.24,2.55);return;
    }
    if(k==='crossing'){
      ho.pose='';ming.pose='limp';steer(ho,-7.60,-13.05,dt,.26,2.2);steer(ming,-8.23,-13.38,dt,.26,1.9);return;
    }
    if(k==='support'){
      const protectedPath=state.crossing==='radio'||api.enemy.dead||!api.enemy.visible||dist(p,2.02,-12.58)<4.4;
      if(!protectedPath){ming.moving=ho.moving=false;return;}
      steer(ming,1.23,-9.41,dt,.40,2.20);steer(ho,.48,-9.19,dt,.44,2.23);
      if(dist(ming,1.23,-9.41)<.70&&dist(ho,.48,-9.19)<.75){
        stage('studio');say('正浩把明淑放在床沿。广播室的灯还亮着，她用手比了一个话筒。',3.6);checkpoint('保健室 · 三个人齐了');
      }
      return;
    }
    if(k==='calling'){
      steer(ho,16.18,-9.61,dt,.32,2.8);steer(ming,p.x,p.z,dt,1.3,2.6);
      if(dist(ho,16.18,-9.61)<.62){
        state.alert+=dt;
        if(!state.warned){state.warned=true;api.cue('intercom');spawn(15,-.15,1.18);api.enemy.lure={x:15.10,z:-7.9,remaining:12};}
        if(state.alert>4.1){api.cue('knock',-.65,12);stage('escortFront');say('院墙那边传来三声口哨。正浩马上回了两声。他们认得他。',3.8);checkpoint('广播室 · 西门有人接应');}
      }
      return;
    }
    if(k==='opening'){
      const gx=state.choice==='front'?-30.96:27.32,gz=state.choice==='front'?.45:-14.27;
      steer(ming,gx,gz,dt,.32,2.8);steer(ho,gx+.14,gz+.65,dt,.42,3.2);
      if(state.age>.8&&people.every(c=>dist(c,gx,gz)<1.9)){stage('egress');api.cue('door');}
      return;
    }
    if(k==='egress'){
      state.gate=Math.min(1,state.gate+dt*.88);
      const ease=state.gate*state.gate*(3-2*state.gate);
      if(state.choice==='front')gateLeaves[0].position.z=.1+2.42*ease;
      else{cartDoor.position.z=-13.68+.98*ease;backLeaf.position.z=-14.17+3.68*ease;}
      if(state.gate<.8)return;
      const front=state.choice==='front',crossed=front?p.x< -33.15:p.x>29.55;
      if(crossed){
        const x=front?-33.55:30.02,z=front?.12:-14.15;
        ho.pose='';ming.pose=state.wrapped?'':'limp';steer(ming,x,z,dt,.48,2.75);steer(ho,x,z+.31,dt,.62,3.15);
        if(people.every(c=>dist(c,x,z)<1.27)){
          state.stage='done';api.despawn?.();
          const last=state.wrapped?'明淑自己下了最后一级台阶，把沾灰的绷带塞进校服口袋。':'正浩弯下腰让明淑搭住肩。她一路只穿着一只鞋。';
          api.win(front?'西门的口哨':'穿过篮球场',front?'门卫桌后冒出一只手，把正浩拽进来。是隔壁班的守门员。他还在喘：“你吹的什么呀？难听死了。”'+last:'你们钻出雨棚，湿篮球还卡在篮筐上。明淑忽然笑起来：“还是你上周投的那个。”'+last);
        }
      }
      return;
    }
    if(k==='done')return;
    ming.pose=state.wrapped?'':'limp';ho.pose='';
    steer(ming,p.x,p.z,dt,1.08,state.wrapped?3.7:dist(ming,p.x,p.z)>4?3.42:2.5);
    steer(ho,p.x,p.z,dt,2.05,4.0);
    if(k==='escortBack'&&!lastThreat&&p.z< -12.1&&p.x>21.5){lastThreat=true;api.cue('knockBack',.48,6);}
  }
  return {entry,start,restore,update,interact,prompt,focusPoint,allowed,height:()=>0,target,location,
    preview(dt){rainMat.uniforms.clock.value+=dt;if(!state.clock)backgroundPeople(dt,false);},
    enemyDown(){if(state.stage==='studio')api.cue('intercom',.36,8);}};
};
