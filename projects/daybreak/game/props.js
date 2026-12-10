// A loose canvas ammunition pouch on the vestibule floor.
window.buildSupplies = function (T, scene) {
  const pouch = new T.Group();
  const canvas = new T.MeshStandardMaterial({color:0x8c4c34,roughness:.96});
  const straps = new T.MeshStandardMaterial({color:0x333629,roughness:.88});
  const metal = new T.MeshStandardMaterial({color:0xaca78c,metalness:.61,roughness:.42});
  const cloth = new T.TextureLoader().load(window.DepotSurfaceMaps.cloth);
  cloth.colorSpace=T.SRGBColorSpace;
  canvas.bumpMap=cloth; canvas.bumpScale=.0008;
  function part(geometry,material,x,y,z) {
    const obj=new T.Mesh(geometry,material);obj.position.set(x,y,z);pouch.add(obj);return obj;
  }
  const outline=new T.Shape();
  outline.moveTo(-.145,0);outline.quadraticCurveTo(-.17,.01,-.16,.055);
  outline.lineTo(-.14,.135);outline.quadraticCurveTo(-.14,.154,-.095,.159);
  outline.lineTo(.11,.15);outline.quadraticCurveTo(.144,.146,.152,.118);
  outline.lineTo(.169,.031);outline.quadraticCurveTo(.167,0,.142,0);outline.closePath();
  part(new T.ExtrudeGeometry(outline,{depth:.20,bevelThickness:.017,bevelSize:.014,bevelSegments:3}),canvas,0,.025,-.10);
  for(const x of [-.087,.085]){
    part(new T.BoxGeometry(.035,.014,.219),straps,x,.192,.005);
    part(new T.BoxGeometry(.036,.113,.012),straps,x,.128,.116);
    part(new T.BoxGeometry(.041,.02,.014),metal,x,.106,.125);
  }
  const tag=document.createElement('canvas');tag.width=256;tag.height=96;
  const c=tag.getContext('2d');c.fillStyle='#b8af88';c.fillRect(0,0,256,96);c.fillStyle='#3d3f32';
  c.font='bold 46px sans-serif';c.fillText('철도경찰',8,60,158);
  c.fillRect(178,19,3,58);c.fillRect(185,19,8,58);c.fillRect(196,19,4,58);c.fillRect(205,19,2,58);c.fillRect(211,19,10,58);
  const label=new T.CanvasTexture(tag);label.colorSpace=T.SRGBColorSpace;
  part(new T.PlaneGeometry(.116,.046),new T.MeshStandardMaterial({map:label,roughness:.94}),.008,.124,.12);
  pouch.position.set(-.48,.014,-2.36);pouch.rotation.y=.35;scene.add(pouch);
  return pouch;
};

window.buildJourneyHands=function(T){
  const scene=new T.Scene(),lens=new T.PerspectiveCamera(54,1,.02,3),rig=new T.Group();
  scene.add(rig);
  const ticket=new T.Group(),phone=new T.Group();rig.add(ticket,phone);
  const source=window.stationHumans,model=source.characters.infected;
  const part=model.parts.find(p=>p.name==='skin');
  const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  function decode(raw,Type){
    return new Type(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)).buffer);
  }
  const pos=decode(part.p,Int16Array),uv=decode(part.uv,Uint16Array),joint=decode(part.j,Uint8Array);
  const weight=decode(part.w,Uint8Array),tri=decode(part.tri,Uint16Array);
  const bones=model.bones.map(([name,parent,x,y,z,tx,ty,tz])=>({name,parent,head:v(x,y,z),tail:v(tx,ty,tz)}));
  const named=Object.fromEntries(bones.map(b=>[b.name,b]));
  const wrist=named['wrist.L'],forearm=named['lowerarm02.L'];
  const atlas=new T.TextureLoader();
  const skinMap=atlas.load(source.textures[part.tex]);
  skinMap.colorSpace=T.SRGBColorSpace;skinMap.anisotropy=4;
  const detail=atlas.load(source.textures[part.tex+'-surface']);detail.anisotropy=4;
  const skin=new T.MeshStandardMaterial({map:skinMap,normalMap:detail,normalScale:new T.Vector2(.43,.43),roughness:.72});
  skin.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 gripAnatomy; varying vec3 fingerSurface;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfingerSurface=gripAnatomy;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 fingerSurface;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        float u=fingerSurface.x, side=fingerSurface.y, digit=fingerSurface.z;
        float joint=fract(u+.5)-.5+.026*sin(side*220.0)+.011*sin(side*480.0);
        float centre=exp(-joint*joint*1230.0);
        float c1=(joint-.083)*38.0, c2=(joint+.082)*41.0;
        float crease=centre*.10+exp(-c1*c1)*.052+exp(-c2*c2)*.040;
        float flesh=digit*smoothstep(-.40,.25,u)*(1.0-smoothstep(2.40,2.89,u));
        diffuseColor.rgb*=vec3(1.29,.94,.87)*mix(vec3(1.0),vec3(1.075,.965,.949),flesh*exp(-joint*joint*15.0));
        diffuseColor.rgb*=1.0-flesh*crease;`);
  };
  const cuff=new T.MeshStandardMaterial({color:0x37484e,roughness:.94});
  const coat=new T.MeshStandardMaterial({color:0x45535b,roughness:.91});
  const ribMap=atlas.load(window.DepotSurfaceMaps.cloth);
  ribMap.wrapS=ribMap.wrapT=T.RepeatWrapping;ribMap.repeat.set(4,2);
  cuff.bumpMap=coat.bumpMap=ribMap;cuff.bumpScale=.00085;coat.bumpScale=.00042;
  function basis(across,up){
    const y=up.clone().normalize(),x=across.clone().addScaledVector(y,-across.dot(y)).normalize();
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)));
  }
  const restPalm=basis(named['finger2-1.L'].head.clone().sub(named['finger5-1.L'].head),
    named['finger3-1.L'].head.clone().sub(wrist.head)).invert();
  const indices=[],sourceIds=[],used=new Map();
  const fore= wrist.head.clone().sub(forearm.head).normalize(),p=v();
  function useVertex(i){
    if(used.has(i))return used.get(i);
    const id=sourceIds.length;used.set(i,id);sourceIds.push(i);return id;
  }
  const keep=new Uint8Array(pos.length/3);
  for(let i=0;i<keep.length;i++){
    p.fromArray(pos,i*3).multiplyScalar(1/8192).sub(wrist.head);
    if(p.lengthSq()>.244**2||p.dot(fore)<-.068)continue;
    for(let k=0;k<4;k++){
      const b=bones[joint[i*4+k]];
      if(weight[i*4+k]&&/^(lowerarm02|wrist|finger.+|metacarpal.+)\.L$/.test(b.name)){keep[i]=1;break;}
    }
  }
  for(let i=0;i<tri.length;i+=3){
    if(keep[tri[i]]&&keep[tri[i+1]]&&keep[tri[i+2]])indices.push(useVertex(tri[i]),useVertex(tri[i+1]),useVertex(tri[i+2]));
  }
  // The sleeve follows the actual forearm in bind space. Its inner band overlaps
  // the cut so a reverse angle inside the cuff never exposes the open wrist.
  function sleeve(group,origin,direction){
    const tangent=direction.clone().normalize(),u=v(0,0,1).cross(tangent).normalize(),w=tangent.clone().cross(u);
    function tube(rings,mat,pleats){
      const vertices=[],st=[],ix=[],N=48;
      for(let j=0;j<rings.length;j++){
        const [distance,width,thick]=rings[j];
        for(let i=0;i<=N;i++){
          const a=i/N*Math.PI*2;
          const fold=1+(pleats?.017*Math.cos(24*a):.022*Math.cos(7*a+j*.24)+.012*Math.cos(5*a-j*.60));
          const point=origin.clone().addScaledVector(tangent,distance).addScaledVector(u,width*fold*Math.cos(a)).addScaledVector(w,thick*fold*Math.sin(a));
          vertices.push(...point.toArray());st.push(i/N,j/(rings.length-1));
          if(i<N&&j<rings.length-1){const a=j*(N+1)+i,b=a+1,c=a+N+1;ix.push(a,b,c,b,c+1,c);}
        }
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(st,2));g.setIndex(ix);g.computeVertexNormals();
      group.add(new T.Mesh(g,mat));
    }
    tube([[-.245,.071,.058],[-.15,.058,.050],[-.109,.054,.044],[-.097,.058,.045],[-.091,.055,.044],[-.086,.052,.044],[-.072,.053,.044],[-.064,.047,.040]],coat,false);
    tube([[-.082,.047,.040],[-.055,.046,.039],[-.027,.041,.036],[-.023,.041,.035],[-.022,.035,.030]],cuff,true);
  }
  function grip(group,isPhone){
    const scale=.86;
    const origin=isPhone?v(-.104,-.098,-.013):v(-.142,-.114,-.014);
    const palm=basis(isPhone?v(.89,.07,.53):v(.78,.04,.65),isPhone?v(.12,.95,-.14):v(.48,.84,-.16)).multiply(restPalm);
    const world=point=>point.clone().sub(wrist.head).multiplyScalar(scale).applyQuaternion(palm).add(origin);
    const posed=bones.map(b=>({head:world(b.head),q:palm.clone()}));
    // Pose each anatomical phalanx using the measured bone length. The distal
    // pair meets a specified contact on the paper/glass; the pole sets its curl.
    const tip=isPhone?[
      [-.042,-.010,.012],[-.010,.022,-.010],[.015,.009,-.012],[.019,-.015,-.012],[.010,-.039,-.012]
    ]:[
      [-.074,-.021,.008],[-.075,-.020,-.006],[-.056,-.043,-.014],[-.065,-.059,-.014],[-.078,-.069,-.010]
    ];
    const knuckle=isPhone?[
      [.22,.74,.64],[.65,.45,-.66],[.65,.37,-.69],[.63,.32,-.70],[.64,.18,-.71]
    ]:[
      [.80,.46,.39],[.72,.53,-.42],[.70,.47,-.55],[.68,.42,-.57],[.64,.38,-.55]
    ];
    const poles=isPhone?[v(-.7,.28,1),v(.7,-.2,-1)]:[v(-.67,.27,1),v(.78,-.22,-1)];
    for(let digit=1;digit<=5;digit++){
      const chain=[1,2,3].map(n=>named['finger'+digit+'-'+n+'.L']);
      const lengths=chain.map(b=>b.tail.distanceTo(b.head)*scale);
      const h=world(chain[0].head),goal=v(...tip[digit-1]),first=v(...knuckle[digit-1]).normalize();
      const p1=h.clone().addScaledVector(first,lengths[0]);
      const axis=goal.clone().sub(p1);const distance=Math.max(Math.abs(lengths[1]-lengths[2])+.0001,Math.min(axis.length(),lengths[1]+lengths[2]-.0001));axis.normalize();
      const pole=poles[digit===1?0:1].clone();pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const along=(lengths[1]**2-lengths[2]**2+distance**2)/(2*distance);
      const p2=p1.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,lengths[1]**2-along**2)));
      const stops=[h,p1,p2,p1.clone().addScaledVector(axis,distance)];let parentQ=palm;
      for(let n=0;n<3;n++){
        const b=chain[n],rest=b.tail.clone().sub(b.head).normalize().applyQuaternion(parentQ);
        const dir=stops[n+1].clone().sub(stops[n]).normalize();
        const q=new T.Quaternion().setFromUnitVectors(rest,dir).multiply(parentQ);
        posed[bones.indexOf(b)]={head:stops[n],q};parentQ=q;
      }
    }
    const coords=[],tex=[],anatomy=[],point=v(),bind=v(),sum=v();
    const across=named['finger2-1.L'].head.clone().sub(named['finger5-1.L'].head).normalize();
    const segments=bones.filter(b=>/^finger\d-\d\.L$/.test(b.name)).map(b=>{
      const axis=b.tail.clone().sub(b.head),length=axis.length();axis.normalize();
      return {head:b.head,axis,length,side:across.clone().addScaledVector(axis,-axis.dot(across)).normalize(),n:Number(b.name[8])-1};
    });
    for(const i of sourceIds){
      bind.fromArray(pos,i*3).multiplyScalar(1/8192);sum.set(0,0,0);let total=0;
      let nearest=Infinity,arc=-1,side=0;
      for(const s of segments){
        point.copy(bind).sub(s.head);const t=point.dot(s.axis)/s.length;
        point.addScaledVector(s.axis,-Math.max(0,Math.min(1,t))*s.length);
        const d=point.lengthSq();if(d<nearest){nearest=d;arc=s.n+t;side=point.dot(s.side);}
      }
      anatomy.push(arc,side,1-T.MathUtils.smoothstep(Math.sqrt(nearest),.014,.028));
      for(let k=0;k<4;k++){
        const wi=weight[i*4+k]/255;if(!wi)continue;const bi=joint[i*4+k],posedBone=posed[bi];
        point.copy(bind).sub(bones[bi].head).multiplyScalar(scale).applyQuaternion(posedBone.q).add(posedBone.head);
        sum.addScaledVector(point,wi);total+=wi;
      }
      coords.push(...sum.divideScalar(total||1).toArray());tex.push(uv[i*2]/65535,uv[i*2+1]/65535);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));g.setAttribute('gripAnatomy',new T.Float32BufferAttribute(anatomy,3));g.setIndex(indices);g.computeVertexNormals();
    const normals=g.attributes.normal,seams=new Map(),normal=v();
    sourceIds.forEach((i,j)=>{
      const key=pos[i*3]+','+pos[i*3+1]+','+pos[i*3+2],sum=seams.get(key)||v();
      seams.set(key,sum.add(normal.fromBufferAttribute(normals,j)));
    });
    sourceIds.forEach((i,j)=>{const n=seams.get(pos[i*3]+','+pos[i*3+1]+','+pos[i*3+2]).normalize();normals.setXYZ(j,n.x,n.y,n.z);});
    const mesh=new T.Mesh(g,skin);mesh.name='commuter-left-hand';group.add(mesh);
    sleeve(group,origin,fore.clone().applyQuaternion(palm));
  }
  grip(ticket,false);grip(phone,true);
  function canvasMap(w,h,paint){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;paint(cv.getContext('2d'));
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
  }
  const thermal=canvasMap(1024,522,c=>{
    c.fillStyle='#ded9c6';c.fillRect(0,0,1024,522);
    let s=13297;function rnd(){s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;}
    for(let i=0;i<16000;i++){c.fillStyle=rnd()>.5?'rgba(75,64,43,.029)':'rgba(255,255,255,.065)';c.fillRect(rnd()*1024,rnd()*522,1+rnd()*3,1);}
    c.fillStyle='#345552';c.fillRect(0,0,1024,61);c.fillStyle='#eeeada';c.font='bold 30px "Malgun Gothic",sans-serif';c.fillText('승차권   일반실',30,43);c.font='24px sans-serif';c.fillText('KOREA RAIL     /     PASSENGER TICKET',427,42);
    c.fillStyle='#283c3a';c.font='bold 80px "Malgun Gothic",sans-serif';c.fillText('汉营　→　釜山',38,170);c.font='27px monospace';c.fillText('HANYEONG                         BUSAN',43,215);
    c.strokeStyle='#9aa49a';c.lineWidth=2;c.beginPath();c.moveTo(40,244);c.lineTo(984,244);c.stroke();
    c.font='21px sans-serif';c.fillText('출발 / DEPARTURE',40,284);c.fillText('호차 / CAR',487,284);c.fillText('좌석 / SEAT',763,284);
    c.font='bold 49px monospace';c.fillText('06:12',40,343);c.fillText('04',485,343);c.fillText('12 A',760,343);
    let x=43;c.fillStyle='#394440';for(let i=0;i<125;i++){const w=1+Math.floor(rnd()*4);c.fillRect(x,392,w,60);x+=w+2+Math.floor(rnd()*3);}
    c.font='20px monospace';c.fillText('0612  04  012A',43,487);c.fillText('1인 / ADULT',820,475);
    c.save();c.translate(61,453);c.rotate(-.64);c.scale(1,1.90);
    const contact=c.createRadialGradient(0,0,2,0,0,77);contact.addColorStop(0,'rgba(63,47,38,.22)');contact.addColorStop(.63,'rgba(63,47,38,.09)');contact.addColorStop(1,'rgba(63,47,38,0)');
    c.fillStyle=contact;c.fillRect(-80,-80,160,160);c.restore();
  });
  const paper=new T.PlaneGeometry(.184,.094,24,10),sheet=paper.attributes.position;
  for(let i=0;i<sheet.count;i++){
    const x=sheet.getX(i),y=sheet.getY(i),u=(x+.092)/.184;
    sheet.setZ(i,.00075+.006*u*u+.0017*Math.sin(u*6+y*22)*u+.0011*y/.047*u);
  }
  paper.computeVertexNormals();
  ticket.add(new T.Mesh(paper,new T.MeshStandardMaterial({map:thermal,color:0xf7f5e9,side:T.DoubleSide,roughness:.96})));
  function rounded(w,h,r){
    const s=new T.Shape(),x=-w/2,y=-h/2;
    s.moveTo(x+r,y);s.lineTo(-x-r,y);s.quadraticCurveTo(-x,y,-x,y+r);
    s.lineTo(-x,-y-r);s.quadraticCurveTo(-x,-y,-x-r,-y);s.lineTo(x+r,-y);
    s.quadraticCurveTo(x,-y,x,-y-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;
  }
  const device=new T.Group();device.position.set(-.018,.007,0);phone.add(device);
  const rubber=new T.MeshStandardMaterial({color:0x252a29,metalness:.25,roughness:.56});
  const glass=new T.MeshStandardMaterial({color:0x101815,metalness:.25,roughness:.22});
  const caseGeo=new T.ExtrudeGeometry(rounded(.082,.154,.009),{depth:.0072,bevelSize:.0016,bevelThickness:.00135,bevelSegments:3,steps:1,curveSegments:8});
  const shell=new T.Mesh(caseGeo,rubber);shell.position.z=-.0043;device.add(shell);
  function panel(w,h,r,z,material){
    const g=new T.ShapeGeometry(rounded(w,h,r),10),a=g.attributes.position,uv=g.attributes.uv;
    for(let i=0;i<a.count;i++)uv.setXY(i,a.getX(i)/w+.5,a.getY(i)/h+.5);
    const m=new T.Mesh(g,material);m.position.z=z;device.add(m);return m;
  }
  panel(.081,.153,.008,.0044,glass);
  const display=canvasMap(512,968,c=>{
    const col=c.createLinearGradient(0,0,480,950);col.addColorStop(0,'#677e78');col.addColorStop(.52,'#344e56');col.addColorStop(1,'#21313e');c.fillStyle=col;c.fillRect(0,0,512,968);
    c.fillStyle='#dbe4dc';c.font='23px sans-serif';c.fillText('06:14',35,50);c.fillRect(429,30,38,16);c.fillRect(468,34,3,8);
    c.textAlign='center';c.font='24px "Malgun Gothic",sans-serif';c.fillText('来电',256,190);c.font='bold 90px "Malgun Gothic",sans-serif';c.fillText('妈',256,302);c.font='27px sans-serif';c.fillText('手机',256,360);
    c.fillStyle='#98b8a8';c.beginPath();c.arc(256,750,50,0,Math.PI*2);c.fill();
    c.strokeStyle='#203d36';c.lineWidth=12;c.lineCap='round';c.beginPath();c.moveTo(239,730);c.quadraticCurveTo(226,742,249,763);c.quadraticCurveTo(267,779,279,765);c.lineTo(269,757);c.stroke();
    c.font='23px sans-serif';c.fillStyle='#e2e8e2';c.fillText('接听',256,839);c.fillRect(193,938,126,5);
  });
  panel(.076,.146,.006,.0048,new T.MeshBasicMaterial({map:display}));
  const speaker=panel(.015,.0021,.001,.0050,glass);speaker.position.y=.0695;
  const button=new T.Mesh(new T.BoxGeometry(.0025,.022,.0031),rubber);button.position.set(.042,.025,-.0007);device.add(button);
  scene.add(new T.HemisphereLight(0xfff0dd,0x7d8b8e,1.58));const key=new T.DirectionalLight(0xffefd9,1.6);key.position.set(-.8,1,1.35);scene.add(key);
  let lift=0,clock=0;
  return {render(r,aspect,item,dt,quiet,wave){
    lift+=((item?1:0)-lift)*(1-Math.exp(-dt*9));if(lift<.01)return;
    if(item){phone.visible=item==='phone';ticket.visible=!phone.visible;}
    clock+=dt;const tremor=quiet?0:Math.sin(clock*1.6)*.002;
    rig.position.set(-.105*Math.min(1,aspect),-.120-(1-lift)*.24+tremor+(wave?.052*Math.sin(Math.PI*wave):0),-.43);
    rig.rotation.set(-.23,-.14,-.12+(wave?.16*Math.sin(Math.PI*2*wave):0));
    if(lens.aspect!==aspect){lens.aspect=aspect;lens.updateProjectionMatrix();}
    const clear=r.autoClear;r.autoClear=false;try{r.clearDepth();r.render(scene,lens);}finally{r.autoClear=clear;}
  }};
};
