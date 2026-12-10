/* A mountain posting station. Coordinates are in metres, north is negative Z. */
(() => {
  'use strict';
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function atelier(T,root) {
    const cube=new T.BoxGeometry(1,1,1), barrel=new T.CylinderGeometry(1,1,1,16), ball=new T.SphereGeometry(1,16,12);
    const batch=new Map(), dummy=new T.Object3D(), up=new T.Vector3(0,1,0), dir=new T.Vector3();
    function part(g,m,x,y,z,sx,sy,sz,a=0,b=0,c=0,parent) {
      dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(a,b,c);
      dummy.updateMatrix();
      if(parent){const mesh=new T.Mesh(g,m);mesh.applyMatrix4(dummy.matrix);parent.add(mesh);return mesh;}
      const key=g.uuid+m.uuid;
      if(!batch.has(key))batch.set(key,{g,m,transforms:[]});
      batch.get(key).transforms.push(dummy.matrix.clone());
    }
    const box=(...args)=>part(cube,...args),ell=(...args)=>part(ball,...args),cyl=(...args)=>part(barrel,...args);
    function pole(m,x1,y1,z1,x2,y2,z2,r,parent) {
      dir.set(x2-x1,y2-y1,z2-z1);const length=dir.length();if(length<.00001)return;
      const rotation=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.multiplyScalar(1/length)));
      return cyl(m,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,r,length,r,rotation.x,rotation.y,rotation.z,parent);
    }
    function finish() {
      batch.forEach(({g,m,transforms})=>{
        const mesh=new T.InstancedMesh(g,m,transforms.length);
        transforms.forEach((v,i)=>mesh.setMatrixAt(i,v));mesh.computeBoundingSphere();root.add(mesh);
      });batch.clear();
    }
    return {box,ell,cyl,pole,part,finish};
  }
  function materials(T) {
    const flat=(color,roughness=.88,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
    const loader=new T.TextureLoader();
    function mapped(key,color,repeatX=1,repeatY=1,bump=.025) {
      const m=flat(color);if(!window.PalaceMaps)return m;
      const tex=loader.load(window.PalaceMaps[key]);tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
      tex.repeat.set(repeatX,repeatY);tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace;
      m.map=tex;m.bumpMap=tex;m.bumpScale=bump;return m;
    }
    return {flat,wood:mapped('wood',0xbba18b),redWood:mapped('wood',0x96594b),paper:mapped('paper',0xc7bda0),
      tile:mapped('tile',0x676f80,2.4,1.3),paving:mapped('stone',0x858780,17,19,.045),granite:mapped('stone',0x88877b,1,.6),
      turquoise:flat(0x35615a),lacquer:flat(0x492f2c),ink:flat(0x262727),rope:flat(0xaa8e60),bronze:flat(0x9b7750,.53,.45),
      brass:flat(0xbdaa70,.40,.65),ash:flat(0x777878),blue:flat(0x384849),ochre:flat(0xac8d69),
      porcelain:flat(0xb6b8a5,.32),jar:flat(0x51463c,.31),iron:flat(0x514b49,.49,.5)};
  }
  function lanternPaper(T,color,lit) {
    return new T.MeshStandardMaterial({color:lit?color:0x9c937d,emissive:lit?color:0x1d1b14,emissiveIntensity:lit?.83:.07,roughness:.88});
  }
  function plaque(T,root,text,w,h,bg='#302c24',fg='#eee0b2',sub='') {
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=256;
    const c=canvas.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,768,256);c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(12,13,744,230);
    c.globalAlpha=.19;for(let i=0;i<130;i++){c.beginPath();c.moveTo(i*37%768,i*49%256);c.lineTo(i*37%768+40,i*49%256+2);c.stroke();}c.globalAlpha=1;
    c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font='600 '+(text.length>6?'76':'107')+'px SimSun, serif';c.fillText(text,384,sub?103:128,700);
    if(sub){c.font='42px SimSun,serif';c.fillText(sub,384,200,700);}
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:texture,roughness:.92,side:T.DoubleSide}));
    root.add(mesh);return mesh;
  }
  window.buildPalaceChapter=function(T,scene,api) {
    const root=new T.Group();root.name='芸川驿';scene.add(root);
    const a=atelier(T,root),m=materials(T),{box,ell,cyl,pole,part}=a;
    let skyDome;
    const sky=window.PalaceMaps&&new T.TextureLoader().load(window.PalaceMaps.ridge);
    if(sky){sky.colorSpace=T.SRGBColorSpace;sky.wrapS=T.MirroredRepeatWrapping;sky.repeat.x=3;
      skyDome=new T.Mesh(new T.SphereGeometry(66,96,32),new T.MeshBasicMaterial({map:sky,side:T.BackSide,color:0xa8b5c7,fog:false,depthWrite:false}));
      skyDome.scale.y=.48;skyDome.position.set(-3,6,26);skyDome.renderOrder=-5;skyDome.userData.noBullet=true;skyDome.raycast=()=>{};root.add(skyDome);}
    scene.background=new T.Color(0x1c2a3e);scene.fog=new T.FogExp2(0x293443,.012);
    const skyLight=new T.HemisphereLight(0xc9d9f3,0x897963,1.03);root.add(skyLight);
    const moon=new T.DirectionalLight(0xb9d2fa,1.05);moon.position.set(-23,32,-14);root.add(moon);
    const blocks=[],lanterns=[],signalMats=[],signalFlames=[],signals=[[-1.65,1.0],[0,1.60],[1.65,2.18]];
    function barrier(x,z,w,d){blocks.push([x-w/2,z-d/2,x+w/2,z+d/2]);}
    function label(text,x,y,z,w=2,h=.55,yaw=0,sub='') {
      const obj=plaque(T,root,text,w,h,undefined,undefined,sub);obj.position.set(x,y,z);obj.rotation.y=yaw;return obj;
    }
    function lamp(x,y,z,lit=true,source=false,r=.36) {
      const g=new T.Group();g.position.set(x,y,z);root.add(g);lanterns.push(g);
      const shell=lanternPaper(T,0xffbb60,lit), shade=new T.CylinderGeometry(r*.80,r,.71,8);
      part(shade,shell,0,0,0,1,1,1,0,0,0,g);
      for(const sy of [-.40,.065,.40])cyl(m.lacquer,0,sy,0,r*(sy<0?1.06:.92),.045,r*(sy<0?1.06:.92),0,0,0,g);
      for(let i=0;i<8;i++){const t=i*Math.PI/4;pole(m.lacquer,Math.cos(t)*r*.985,-.36,Math.sin(t)*r*.985,Math.cos(t)*r*.8,.36,Math.sin(t)*r*.8,.012,g);}
      cyl(m.rope,0,.62,0,.012,.43,.012,0,0,0,g);
      if(source){const light=new T.PointLight(0xffae5c,15,12,1.6);light.position.set(x,y-.15,z);root.add(light);}
      return shell;
    }
    function glowPool(x,z,w,d,strength=.34,y=.027){
      const o=new T.Mesh(new T.PlaneGeometry(w,d),poolMaterial.clone());o.material.opacity=strength;o.rotation.x=-Math.PI/2;o.position.set(x,y,z);o.userData.noBullet=true;o.raycast=()=>{};root.add(o);
    }
    const poolCanvas=document.createElement('canvas');poolCanvas.width=poolCanvas.height=128;
    const pc=poolCanvas.getContext('2d'),grad=pc.createRadialGradient(64,64,3,64,64,64);
    grad.addColorStop(0,'rgba(239,170,91,.58)');grad.addColorStop(.4,'rgba(200,141,74,.32)');grad.addColorStop(1,'rgba(145,90,44,0)');pc.fillStyle=grad;pc.fillRect(0,0,128,128);
    const poolMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(poolCanvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
    const sc=shadowCanvas.getContext('2d'),sg=sc.createRadialGradient(64,64,14,64,64,64);
    sg.addColorStop(0,'rgba(12,13,16,.91)');sg.addColorStop(.58,'rgba(15,18,21,.74)');sg.addColorStop(1,'rgba(16,19,21,0)');
    sc.fillStyle=sg;sc.fillRect(0,0,128,128);
    const shadeMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}),decal=new T.PlaneGeometry(1,1);
    function shade(x,z,w,d,y=.014){part(decal,shadeMat,x,y,z,w,d,1,-Math.PI/2,0,0);}
    box(m.paving,0,-.17,2.4,60,.32,60.8);
    box(m.granite,0,-.28,-33.5,9,.48,2.8);
    function wall(x,z,w,d,h=2.15){
      box(m.granite,x,.38,z,w,.76,d);box(m.paper,x,h/2+.24,z,w,h-.48,d*.98);
      box(m.wood,x,h-.02,z,w+.14,.12,d+.12);box(m.tile,x,h+.13,z,w+.3,.23,d+.36);
    }
    wall(-29.9,-1,.44,68);wall(29.9,-1,.44,68);wall(0,32.6,60,.5);
    wall(-18,-35,23,.5);wall(18,-35,23,.5);
    wall(-25,0,9,.48);wall(5.9,0,43.9,.48);wall(29,0,1.4,.48);
    barrier(-25,0,9,.54);barrier(5.9,0,43.9,.54);barrier(28.7,0,1.9,.55);
    // Hand-laid roof sheets have raised corners, a concave pitch and rounded rows of giwa.
    function roof(cx,z,w,d,eave) {
      const hw=w/2+.75,hd=d/2+.72,rise=Math.min(2.42,hd*.70);
      const at=(u,v)=>eave+rise*(1-Math.pow(Math.abs(v),.64))+.65*Math.pow(Math.abs(u),4)*(.26+.74*Math.abs(v));
      const nx=16,nz=12,verts=[],uv=[],ids=[];
      for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
        const u=(i/nx)*2-1,v=(j/nz)*2-1;verts.push(cx+u*hw,at(u,v),z+v*hd);uv.push(i/nx*3,j/nz*1.7);
        if(i<nx&&j<nz){const k=j*(nx+1)+i;ids.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);}
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ids);geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,m.tile);root.add(mesh);
      const soffit=geo.clone(),vpos=soffit.attributes.position;
      for(let k=0;k<vpos.count;k++)vpos.setY(k,vpos.getY(k)-.105);
      const lining=new T.Mesh(soffit,new T.MeshStandardMaterial({color:0x5c4235,map:m.wood.map,roughness:.89,side:T.BackSide}));root.add(lining);
      for(const s of [-1,1]){
        const px=cx+s*w/2,profile=[],ti=[];
        for(let seg=0;seg<=12;seg++){const v=seg/6-1;
          profile.push(px,2.88,z+v*d/2, px,at(s*w/(2*hw),v*d/(2*hd))-.13,z+v*d/2);
          if(seg>0){const k=seg*2;ti.push(k-2,k-1,k,k,k-1,k+1);}
        }
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(profile,3));g.setIndex(ti);g.computeVertexNormals();
        const gable=new T.Mesh(g,new T.MeshStandardMaterial({color:0x4e3e32,roughness:.96,side:T.DoubleSide}));root.add(gable);
        for(let seg=0;seg<=8;seg++){const v=seg/4-1,zz=z+v*d/2,top=at(s*w/(2*hw),v*d/(2*hd))-.12;
          box(m.redWood,px+.015*s,(top+2.9)/2,zz,.12,top-2.9,.10);}
      }
      const columns=Math.ceil(w/.46);
      for(let c=0;c<=columns;c++){
        const u=2*c/columns-1,px=cx+u*hw;
        for(const s of [-1,1]){
          for(let seg=0;seg<3;seg++){
            const v0=s*seg/3,v1=s*(seg+1)/3;pole(m.tile,px,at(u,v0)+.035,z+v0*hd,px,at(u,v1)+.035,z+v1*hd,.072);
          }
          ell(m.tile,px,at(u,s)+.015,z+s*hd,.095,.089,.092);
          if(c%2===0)pole(m.redWood,px,at(u,s)-.10,z+s*hd,px,at(u,s*.72)-.14,z+s*hd*.72,.079);
        }
      }
      for(let i=0;i<8;i++){const u=i/4-1,v=(i+1)/4-1;pole(m.tile,cx+u*hw,at(u,0)+.14,z,cx+v*hw,at(v,0)+.14,z,.18);}
    }
    // A front veranda stays open; walls and furniture have their own collision footprints.
    function hall(x,z,w,d,sign,light=true){
      const front=z+d/2,back=z-d/2, eave=3.45;
      shade(x,z+.20,w+4.4,d+3.0);
      box(m.granite,x,.16,z,w+.25,.32,d+.3);
      box(m.wood,x,.37,z,w,.13,d);
      box(m.paper,x,1.65,back,w,2.6,.15);barrier(x,back,w,.28);
      for(const signX of [-1,1]){
        const xx=x+signX*w/2;box(m.paper,xx,1.61,z,.17,2.55,d);barrier(xx,z,.22,d);
        const face=xx+signX*.11;
        for(const y of [.52,1.03,2.46,2.88])box(m.redWood,face,y,z,.091,.085,d);
        const top=2.36,bottom=1.12,span=d*.58;
        box(m.lacquer,face+signX*.048,(top+bottom)/2,z,.046,top-bottom+.12,span+.16);
        box(m.paper,face+signX*.082,(top+bottom)/2,z,.03,top-bottom,span);
        for(let i=0;i<10;i++)box(m.wood,face+signX*.105,(top+bottom)/2,z-span/2+span*i/9,.05,top-bottom,.039);
        for(let j=0;j<5;j++)box(m.wood,face+signX*.11,bottom+(top-bottom)*j/4,z,.047,.033,span);
      }
      box(m.granite,x,.10,front+.31,w+.5,.20,.64);
      shade(x,front-.7,w*1.03,2.1,.442);
      for(const yy of [.53,2.87,3.05]){box(yy===3.05?m.turquoise:m.redWood,x,yy,back,w+.18,.13,.23);box(m.redWood,x,yy,front,w+.42,.18,.23);}
      const bays=Math.max(2,Math.round(w/2.5));
      for(let i=0;i<=bays;i++){
        const xx=x+w*(i/bays-.5);
        for(const zz of [back,front]){
          cyl(m.granite,xx,.22,zz,.21,.42,.21);cyl(m.redWood,xx,1.84,zz,.13,2.83,.13);
          box(m.turquoise,xx,3.0,zz,.48,.20,.42);box(m.redWood,xx,3.16,zz,.79,.15,.57);
        }
        if(i<bays){
          const mid=xx+w/bays/2;
          box(m.lacquer,mid,1.65,back+.10,w/bays-.18,1.78,.075);
          box(m.paper,mid,1.65,back+.16,w/bays-.31,1.59,.05);
          for(let k=1;k<7;k++)box(m.wood,xx+(w/bays)*k/7,1.65,back+.215,.031,1.68,.041);
          for(let k=0;k<5;k++)box(m.wood,mid,1.0+k*.3,back+.216,w/bays-.22,.033,.042);
        }
      }
      roof(x,z,w,d,eave);
      if(sign)label(sign,x,2.81,front+.16,2.1,.60);
      if(light){lamp(x+w*.33,2.53,front+.22,true,true,.29);glowPool(x+w*.33,front+1.12,6,6);}
    }
    hall(-19,18.3,9.3,5,'惠民署');hall(-22,5.3,8.4,4.2,'火房',false);
    hall(18,9.0,9,4.35,'候燈間',false);hall(2,1.9,10,3.8,'雲川驛');
    hall(-17,-18.5,8,4.2,'絞盤間',false);hall(19,-18.5,8.7,4.6,'聽雪亭',false);
    hall(0,-14,9,7,'驛倉',false);hall(5,-30,8.5,5,'北渡',false);
    // Two paper screens separate the refugees from the yard. Light travels through
    // their worn lower paper before the people behind the screens slide them aside.
    const screens=[],paperPane=m.paper.clone();
    paperPane.emissive=new T.Color(0x754421);paperPane.emissiveIntensity=.33;
    for(const dir of [-1,1]){
      const screen=new T.Group();screen.position.set(-19+dir*.82,1.52,20.87);root.add(screen);screens.push(screen);
      box(paperPane,0,0,0,1.58,2.0,.049,0,0,0,screen);
      for(const sy of [-1.01,-.54,.99])box(m.redWood,0,sy,.04,1.65,.060,.078,0,0,0,screen);
      for(const sx of [-.795,.795])box(m.redWood,sx,0,.043,.052,2.08,.085,0,0,0,screen);
      for(let i=0;i<7;i++)box(m.wood,-.66+i*.22,.20,.044,.035,1.55,.041,0,0,0,screen);
      for(let i=0;i<4;i++)box(m.wood,0,-.4+i*.28,.048,1.54,.033,.039,0,0,0,screen);
      box(m.bronze,-dir*.61,-.22,.084,.048,.12,.028,0,0,0,screen);
    }
    // The clinic has passed bundles of medicine through this window all night.
    // The herb tray occupies the existing porch footprint beside the opening.
    const trayX=-20.93,trayZ=21.14;
    for(const s of [-1,1])for(const k of [-1,1])
      box(m.wood,trayX+s*.43,.56,trayZ+k*.17,.045,.58,.045);
    box(m.wood,trayX,.843,trayZ,1.04,.05,.48);
    for(const s of [-1,1])box(m.redWood,trayX,.878,trayZ+s*.225,1.04,.044,.024);
    const parcelPaper=m.paper.clone();parcelPaper.color.setHex(0xc5ac78);
    const parcels=[[-.30,-.02,.04],[.18,-.045,-.045],[.29,.115,.08]];
    for(const [i,[ox,oz,tw]] of parcels.entries()){
      const xx=trayX+ox,zz=trayZ+oz,yy=.93+(i===2?.093:0);
      box(parcelPaper,xx,yy,zz,.29,.12,.21,tw*.4,tw,tw*.2);
      box(m.rope,xx+.048,yy,zz,.013,.126,.216,tw*.4,tw,tw*.2);
      box(m.rope,xx,yy,zz-.025,.293,.123,.009,tw*.4,tw,tw*.2);
      pole(m.rope,xx+.04,yy+.063,zz-.02,xx+.091,yy+.090,zz+.056,.006);
    }
    for(let i=0;i<8;i++){
      const xx=trayX-.13+.011*i,zz=trayZ-.02+i*.012;
      pole(m.ochre,xx-.072,.90,zz+.10,xx+.022,.961+i*.004,zz-.15,.006);
      ell(m.blue,xx+.018,.963+i*.004,zz-.128,.018,.009,.044,0,-.55,0);
    }
    const clinicPull=new T.TorusGeometry(.062,.008,8,24);
    for(const s of [-1,1]){part(clinicPull,m.bronze,s*.609,-.279,.104,1,1.16,1,0,0,0,screens[s<0?1:0]);}
    roof(-18.4,0,5.9,2.2,3.2);roof(23.6,2.7,3.4,3.2,3.1);
    for(const x of [-21.2,-15.7]){cyl(m.redWood,x,1.53,0,.19,3.05,.19);cyl(m.granite,x,.22,0,.32,.44,.32);}
    // East service hatch is visually narrow and sealed; the western gate opens into two pockets.
    box(m.wood,27.7,1,0,2.4,2,.34);barrier(27.5,0,3.1,.58);
    const leaves=[];
    for(const side of [-1,1]){
      const group=new T.Group();group.position.set(-18.38+side*1.33,0,0);root.add(group);leaves.push(group);
      box(m.wood,0,1.38,0,2.59,2.70,.22,0,0,0,group);
      for(let n=0;n<6;n++)box(m.ink,-1.05+n*.42,1.40,.128,.018,2.61,.02,0,0,0,group);
      for(const y of [.42,1.46,2.36])box(m.redWood,0,y,.19,2.62,.16,.12,0,0,0,group);
    }
    const bolt=new T.Group();root.add(bolt);bolt.position.set(-18.38,1.37,.35);
    box(m.wood,0,0,0,2.6,.13,.14,0,0,0,bolt);
    label('西 閂',-17.45,2.11,.20,.69,.36);
    // Weathered courtyard well and domestic details provide real depth at hand distance.
    const vessel=new T.LatheGeometry([new T.Vector2(.29,0),new T.Vector2(.38,.09),new T.Vector2(.54,.51),new T.Vector2(.49,.72),new T.Vector2(.34,.83),new T.Vector2(.34,.91),new T.Vector2(.25,.91)],24);
    for(const [x,z,r] of [[-13,17,1],[-13.65,17.4,.78],[-25.9,5.5,.9],[-24.8,5.1,.76],[13.2,9.8,.89],[12.6,10.3,.65],[4,-9,1],[4.9,-9.6,.72],[8,-29,1]]){
      part(vessel,m.jar,x,.03,z,r,r,r);cyl(m.wood,x,.92*r,z,.33*r,.047,.33*r);barrier(x,z,r*.78,r*.78);}
    for(let i=0;i<18;i++){const th=i*Math.PI/9;box(m.granite,Math.sin(th)*1.12,.49,15+Math.cos(th)*1.12,.45,.90,.38,0,th,0);}
    cyl(m.ink,0,.13,15,1.01,.04,1.01);barrier(0,15,2.6,2.6);
    for(const x of [-1.4,1.4])cyl(m.wood,x,1.34,15,.10,2.68,.10);
    pole(m.wood,-1.6,2.72,15,1.6,2.72,15,.11);
    // A lower windlass actually carries the rope. Its weight is borne by
    // the two side posts, with a forged crank and an open stave bucket below.
    const spindleY=2.04;
    pole(m.wood,-1.58,spindleY,15,1.66,spindleY,15,.080);
    for(const s of [-1,1]){
      box(m.wood,s*1.40,spindleY-.10,15,.25,.30,.31);
      cyl(m.iron,s*1.52,spindleY,15,.13,.05,.13,0,0,Math.PI/2);
      cyl(m.wood,s*.49,spindleY,15,.21,.068,.21,0,0,Math.PI/2);
      pole(m.wood,s*1.40,2.34,15,s*.99,2.69,15,.061);
      for(const yz of [[1.94,.13],[2.12,-.12]])cyl(m.iron,s*1.542,yz[0],15+yz[1],.023,.025,.023,0,0,Math.PI/2);
    }
    cyl(m.wood,0,spindleY,15,.148,.98,.148,0,0,Math.PI/2);
    const winding=[];
    for(let i=0;i<=200;i++){const f=i/200,r=.163+.006*Math.cos(f*17),t=f*17*Math.PI*2;
      winding.push(new T.Vector3(-.435+f*.835,spindleY+Math.sin(t)*r,15+Math.cos(t)*r));}
    part(new T.TubeGeometry(new T.CatmullRomCurve3(winding),224,.021,5,false),m.rope,0,0,0,1,1,1);
    pole(m.iron,1.64,2.04,15,1.64,1.69,15.10,.033);
    pole(m.wood,1.63,1.69,15.10,1.92,1.69,15.10,.055);
    pole(m.rope,.40,2.04,15.16,.393,1.56,15.16,.018);
    const bucketX=.392,bucketZ=15.16,bucketY=.80,nStaves=15;
    for(let i=0;i<nStaves;i++){const t=i*2*Math.PI/nStaves,xx=bucketX+Math.sin(t)*.206,zz=bucketZ+Math.cos(t)*.206;
      box(i%4===0?m.ochre:m.wood,xx,bucketY+.202,zz,.090,.40+.009*Math.sin(i*2),.034,.073*Math.cos(t),t,-.073*Math.sin(t));}
    for(const [r,dy] of [[.218,.08],[.226,.32]]){
      part(new T.TorusGeometry(r,.012,5,32),m.iron,bucketX,bucketY+dy,bucketZ,1,1,1,Math.PI/2);}
    cyl(m.blue,bucketX,bucketY+.33,bucketZ,.191,.011,.191);
    const bail=[];
    for(let i=0;i<=14;i++){const th=Math.PI*i/14;bail.push(new T.Vector3(bucketX+.211*Math.cos(th),bucketY+.34+.405*Math.sin(th),bucketZ));}
    part(new T.TubeGeometry(new T.CatmullRomCurve3(bail),18,.012,6,false),m.iron,0,0,0,1,1,1);
    // Polished cap stones overhang the old dark wall; the joints extend across
    // the entire annulus, including the lip nearest the suspended name token.
    const rimCap=new T.Shape();for(let i=0;i<=4;i++){const t=(-.5+i/4)*Math.PI*2/18*.974;
      if(i===0)rimCap.moveTo(Math.sin(t)*1.32,Math.cos(t)*1.32);else rimCap.lineTo(Math.sin(t)*1.32,Math.cos(t)*1.32);}
    for(let i=4;i>=0;i--){const t=(-.5+i/4)*Math.PI*2/18*.974;rimCap.lineTo(Math.sin(t)*.883,Math.cos(t)*.883);}rimCap.closePath();
    const stoneCap=new T.ExtrudeGeometry(rimCap,{depth:.097,bevelEnabled:true,bevelSegments:1,bevelThickness:.013,bevelSize:.009});
    stoneCap.rotateX(-Math.PI/2);
    const lip=m.granite.clone();lip.color.setHex(0xb7b9ac);lip.roughness=.63;
    for(let i=0;i<18;i++)part(stoneCap,lip,0,.933+.004*Math.sin(i*2),15,1,1,1,0,i*Math.PI/9);
    const token=new T.Group();token.position.set(.03,1.01,16.0);token.rotation.set(-.33,.16,.12);root.add(token);
    box(m.ochre,0,0,0,.135,.30,.038,0,0,0,token);pole(m.rope,0,.10,0,.025,.27,0,.008,token);
    for(let i=0;i<3;i++)box(m.lacquer,0,.026-i*.047,.021,.059-i*.006,.007,.004,0,0,i===1?.4:0,token);
    // Abandoned luggage just inside the entrance and the well's low, wet stone shadow.
    shade(0,15,4.7,4.8);shade(-7.3,22.4,4.7,3.8);
    const cartX=-7.4,cartZ=22.3;
    for(const s of [-1,1]){
      const xx=cartX+s*.75;
      part(new T.TorusGeometry(.61,.054,8,36),m.ink,xx,.65,cartZ,1,1,1,0,Math.PI/2,0);
      for(let j=0;j<10;j++){const v=j*Math.PI/5;pole(m.wood,xx,.65,cartZ,xx,.65+Math.cos(v)*.58,cartZ+Math.sin(v)*.58,.024);}
      cyl(m.iron,xx,.65,cartZ,.099,.21,.099,0,0,Math.PI/2);
      pole(m.wood,cartX+s*.56,.90,cartZ-.83,cartX+s*.56,.13,cartZ+2.42,.065);
      for(const zOff of [-.61,.12,.65]){cyl(m.wood,cartX+s*.59,1.09,cartZ+zOff,.035,.56,.035);}
      pole(m.wood,cartX+s*.6,1.32,cartZ-.7,cartX+s*.6,1.32,cartZ+.74,.035);
    }
    box(m.wood,cartX,.88,cartZ,1.42,.14,1.58);barrier(cartX,cartZ,1.7,1.65);
    for(const [xx,yy,zz,r] of [[-.35,1.03,.22,.33],[.27,1.07,-.19,.39],[.07,1.28,-.05,.30]]){
      ell(m.ochre,cartX+xx,yy,cartZ+zz,r,r*.65,r*.8,-.12,.32,0);
      cyl(m.rope,cartX+xx,yy+r*.62,cartZ+zz,.073,.04,.055);
    }
    cyl(m.redWood,-6.14,1.74,21.54,.115,3.48,.115);pole(m.wood,-6.25,3.34,21.54,-6.91,3.34,21.54,.068);
    lamp(-6.81,2.68,21.54,true,true,.31);glowPool(-6.81,21.54,5.6,5.0);
    for(let i=0;i<6;i++)box(m.wood,-8.4+i*.22,.035,22.6+i*.08,.14,.035,.49,0,i*.32-.4,0);
    // Storehouse footpath, mortised rails and medicinal herb drying baskets.
    for(const s of [-1,1]){for(let i=0;i<7;i++){
      const x=-9+s*1.32,z=11-i*1.05;
      if(i%2===0)cyl(m.wood,x,.40,z,.08,.8,.08);
      if(i<6)pole(m.rope,x,.62,z,x,.60,z-1.05,.024);
    }}
    for(let i=0;i<5;i++){
      const xx=-21.8+i*1.22;
      cyl(m.rope,xx,.55,19.5,.41,.13,.41);ell(m.ochre,xx,.67,19.5,.34,.12,.34);
      for(let k=0;k<8;k++){const t=k*Math.PI/4;pole(m.rope,xx,.68,19.5,xx+.36*Math.cos(t),.67,19.5+.36*Math.sin(t),.014);}
    }
    const bowl=new T.LatheGeometry([new T.Vector2(.18,0),new T.Vector2(.30,.09),new T.Vector2(.44,.33),new T.Vector2(.46,.40),new T.Vector2(.39,.40),new T.Vector2(.22,.15)],20);
    const hot=new T.MeshBasicMaterial({color:0xff9f49});
    cyl(m.granite,-22,.31,7.88,.45,.6,.45);part(bowl,m.iron,-22,.59,7.88,1,1,1);
    for(let i=0;i<9;i++)ell(i%3?m.ink:hot,-22+Math.sin(i*12.7)*.23,.84+(i%3)*.035,7.88+Math.cos(i*8)*.21,.13,.09,.11);
    const coalLamp=new T.PointLight(0xff8945,13,10,1.8);coalLamp.position.set(-22,1.17,7.94);root.add(coalLamp);glowPool(-22,8.3,5,4);
    // Every signal has a different physical height; colour vision and hearing are optional.
    for(const [off,h] of signals){
      const x=18+off,z=11.94;
      cyl(m.granite,x,.16,z,.31,.32,.31);cyl(m.wood,x,h/2,z,.085,h,.085);pole(m.wood,x,h+.88,z,x+.36,h+.88,z,.04);
      signalMats.push(lamp(x+.24,h+.34,z,false,false,.23));signalFlames.push([x+.24,z]);
    }
    label('封 驛',18,2.62,11.46,2.34,.40);
    // Suspended bronze bell with a forged lip and raised bands; it really swings.
    const bellGroup=new T.Group();bellGroup.position.set(23.6,2.63,3.0);root.add(bellGroup);
    const bellGeo=new T.LatheGeometry([new T.Vector2(.08,0),new T.Vector2(.23,-.14),new T.Vector2(.40,-.48),new T.Vector2(.46,-.91),new T.Vector2(.57,-1.12),new T.Vector2(.59,-1.22),new T.Vector2(.48,-1.20),new T.Vector2(.42,-.75)],28);
    part(bellGeo,m.bronze,0,0,0,1,1,1,0,0,0,bellGroup);
    for(const [r,y] of [[.45,-.76],[.54,-1.07],[.28,-.22]])cyl(m.brass,0,y,0,r,.032,r,0,0,0,bellGroup);
    for(const x of [22.2,25.0])cyl(m.redWood,x,1.55,3,.13,3.1,.13);pole(m.wood,22,2.85,3,25.2,2.85,3,.14);
    pole(m.wood,23.14,1.74,4.18,24.26,1.74,4.18,.12);pole(m.rope,23.45,1.78,4.18,23.45,2.78,4.11,.019);
    // Dry branch-shaped crank ratchet on the west; three tuned stone chimes on the east.
    const crank=new T.Group();root.add(crank);crank.position.set(-17,1.12,-15.26);
    for(let i=0;i<6;i++)pole(m.wood,0,0,0,Math.sin(i*Math.PI/3)*.51,Math.cos(i*Math.PI/3)*.51,0,.041,crank);
    const rim=new T.TorusGeometry(.51,.058,8,40);part(rim,m.iron,0,0,0,1,1,1,0,0,0,crank);
    cyl(m.brass,-17,1.12,-15.45,.14,.56,.14,Math.PI/2);box(m.wood,-17,.57,-15.62,.56,1.12,.44);
    const dial=plaque(T,root,'刻  •  合',1.8,.36);dial.position.set(-17,1.99,-15.53);
    const needle=new T.Group();needle.position.set(-17,2.34,-15.39);root.add(needle);
    pole(m.brass,0,0,0,0,.37,0,.031,needle);box(m.ochre,-17,2.74,-15.40,.12,.14,.07);
    for(let i=0;i<3;i++){const x=17.4+i*1.39;pole(m.rope,x,2.84,-15.31,x,2.49,-15.31,.016);
      box(m.granite,x,2.25-i*.18,-15.31,.39,.63+i*.24,.105,0,0,-.11);
      label(['上','中','下'][i],x,1.02,-15.20,.49,.42);}
    label('渡 口',0,2.45,-32.67,2.28,.65);
    const exitLight=lamp(0,1.83,-32.16,false,false);
    const bridge=new T.Group();bridge.position.set(0,.035,-27.86);root.add(bridge);
    for(let i=0;i<9;i++)box(m.wood,0,.035,-.26-i*.61,3.4,.10,.57,0,.009*Math.sin(i),0,bridge);
    for(const s of [-1,1])for(let i=0;i<6;i++){cyl(m.wood,s*1.72,.62,-.3-i*.98,.075,1.24,.075,0,0,0,bridge);if(i<5)pole(m.rope,s*1.72,.93,-.3-i*.98,s*1.72,.86,-.3-(i+1)*.98,.023,bridge);}
    bridge.rotation.x=1.08;
    lamp(-11,2.4,-5.1,true);lamp(9.0,2.4,-5.1,true);
    label('西棧   ←',-11,1.49,-5.3,1.52,.43);label('→   東塘',9,1.49,-5.3,1.52,.43);
    for(const x of [-11,9,0]){const z=x===0?-32.5:-5.5;cyl(m.wood,x,1.39,z,.093,2.79,.093);}
    // River beyond the quay. Reed heads, mooring poles and lights visible from above.
    box(m.flat(0x25383d,.22,.21),0,-.85,-37,75,.08,20);
    for(let i=0;i<60;i++){const x=(i*17.814%56)-28,z=-34.8-(i*7.77%2.1);
      if(Math.abs(x)<4)continue;const y=.55+(i*3.17%1);pole(m.ochre,x,0,z,x+.15,y,z-.13,.015);ell(m.ochre,x+.15,y,z-.13,.044,.14,.044);}
    const foliage=document.createElement('canvas');foliage.width=256;foliage.height=144;
    const needles=foliage.getContext('2d');let seed=52715;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    function twig(x,y,angle,len,lev){
      const xx=x+Math.cos(angle)*len,yy=y+Math.sin(angle)*len;
      needles.strokeStyle=lev>1?'#574b35':'#576148';needles.lineWidth=lev+1;needles.beginPath();needles.moveTo(x,y);needles.lineTo(xx,yy);needles.stroke();
      if(lev){for(let i=1;i<=5;i++){const t=i/5;twig(x+(xx-x)*t,y+(yy-y)*t,angle+(i%2?1:-1)*(.46+rand()*.45),len*(.3+rand()*.23),lev-1);}}
      else for(let j=0;j<39;j++){
        const t=rand(),ax=x+(xx-x)*t,ay=y+(yy-y)*t,b=angle+(rand()-.5)*2.5;
        const l=2+rand()*12;needles.strokeStyle=['#35452f','#6c7151','#45553b','#596448'][j%4];needles.lineWidth=1.5;
        needles.beginPath();needles.moveTo(ax,ay);needles.lineTo(ax+l*Math.cos(b),ay+l*Math.sin(b));needles.stroke();
      }
    }
    twig(8,108,-.17,151,3);
    const foliageMap=new T.CanvasTexture(foliage);foliageMap.colorSpace=T.SRGBColorSpace;
    const leavesMat=new T.MeshStandardMaterial({map:foliageMap,color:0x8a968e,alphaTest:.29,roughness:.97,side:T.DoubleSide});
    const needlesPlane=new T.PlaneGeometry(1,1);
    for(const [x,z] of [[25,23],[-27,24],[-10,-25],[25,-28],[-7,4]]){
      cyl(m.wood,x,1.93,z,.19,3.86,.19);barrier(x,z,.44,.44);
      for(let j=0;j<21;j++){
        const angle=j*2.39,y=1.65+(j%8)*.28,len=1.6+(j%4)*.39;
        const xx=x+Math.sin(angle)*len,zz=z+Math.cos(angle)*len;
        pole(m.wood,x,y,z,xx,y+.77,zz,.07-(j%3)*.012);
        pole(m.wood,xx,y+.77,zz,xx+.53,y+1.15,zz+.38,.032);
        for(let k=0;k<4;k++)part(needlesPlane,leavesMat,xx+Math.sin(angle+k)*.32,y+.94+k*.13,zz+Math.cos(angle+k)*.32,2.8,1.4,1,-.60+k*.27,angle+k*1.41,.03*k);
      }
    }
    a.finish();
    const flesh=m.flat(0xb3947a),hair=m.flat(0x282522),whiteCotton=m.flat(0xb0a38b);
    const residents=[];
    // Reuse the packaged CC0 MakeHuman heads and their original UVs. The
    // courtyard figures walk on the chapter's own articulated clothing rig.
    const portraits=new Map(), portraitSurfaces=new Map(), portraitLoader=new T.TextureLoader();
    function portrait(modelName){
      if(portraits.has(modelName))return portraits.get(modelName).clone();
      const source=window.stationHumans,model=source.characters[modelName];
      const male=modelName==='infected',neck=male?1.453:1.350,shiftY=male?-.046:.075;
      const head=new T.Group();
      function read(data,Type){const str=atob(data),bytes=new Uint8Array(str.length);for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);return new Type(bytes.buffer);}
      for(const src of model.parts){
        if(!['skin','eyes','brows','hair'].includes(src.name))continue;
        const xyz=read(src.p,Int16Array),uv=read(src.uv,Uint16Array),tri=read(src.tri,Uint16Array);
        const ids=new Map(),indices=[],coords=[],texcoords=[];
        function index(i){
          if(!ids.has(i)){ids.set(i,ids.size);coords.push(xyz[i*3]/8192,xyz[i*3+1]/8192+shiftY,xyz[i*3+2]/8192-.046);
            texcoords.push(uv[i*2]/65535,uv[i*2+1]/65535);}
          return ids.get(i);
        }
        for(let i=0;i<tri.length;i+=3){
          const a=tri[i],b=tri[i+1],c=tri[i+2];
          if(src.name==='skin'&&([a,b,c].some(j=>xyz[j*3+1]<neck*8192||Math.abs(xyz[j*3])>1300)))continue;
          indices.push(index(a),index(b),index(c));
        }
        const shape=new T.BufferGeometry();shape.setAttribute('position',new T.Float32BufferAttribute(coords,3));
        shape.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2));shape.setIndex(indices);shape.computeVertexNormals();
        const mapName=src.name==='skin'?'old_asian_female':src.name==='eyes'?'low-poly':src.tex;
        if(!portraitSurfaces.has(mapName)){
          const tex=portraitLoader.load(source.textures[mapName]);tex.colorSpace=T.SRGBColorSpace;
          const fiber=src.name==='hair'||src.name==='brows';
          portraitSurfaces.set(mapName,new T.MeshStandardMaterial({map:tex,color:src.name==='skin'?0xf1e8dc:0xffffff,
            roughness:src.name==='eyes'?.32:.84,side:fiber?T.DoubleSide:T.FrontSide,alphaTest:fiber?.28:0}));
        }
        head.add(new T.Mesh(shape,portraitSurfaces.get(mapName)));
      }
      portraits.set(modelName,head);return head.clone();
    }
    const weave=document.createElement('canvas');weave.width=128;weave.height=256;
    const wc=weave.getContext('2d');wc.fillStyle='#d2cfc0';wc.fillRect(0,0,128,256);
    for(let i=0;i<128;i++){wc.fillStyle=i%3?'#c9c7ba':'#b8b8ac';wc.fillRect(i,0,.50,256);}
    for(let i=0;i<256;i+=2){wc.fillStyle=i%4?'rgba(246,242,217,.3)':'rgba(126,127,116,.26)';wc.fillRect(0,i,128,.7);}
    const coatTexture=new T.CanvasTexture(weave);coatTexture.wrapS=coatTexture.wrapT=T.RepeatWrapping;coatTexture.repeat.set(3,3);coatTexture.colorSpace=T.SRGBColorSpace;
    const dye=[0x697778,0xb39772,0xc0b099].map(color=>new T.MeshStandardMaterial({color,map:coatTexture,roughness:.97,bumpMap:coatTexture,bumpScale:.0018}));
    function resident(i) {
      const base=new T.Group(),torso=new T.Group();root.add(base);base.add(torso);
      const young=i===2,cloth=dye[i],s=i===1?.93:1.0;
      if(young)base.scale.set(.78,.86,.84);else base.scale.setScalar(s);
      // Folded, belted outer robe and tied cotton headcloth shelter the travelers' faces.
      const robe=new T.LatheGeometry([new T.Vector2(.29,.26),new T.Vector2(.284,.36),new T.Vector2(.266,.53),new T.Vector2(.21,.76),new T.Vector2(.19,.93),new T.Vector2(.242,1.30),new T.Vector2(.16,1.42),new T.Vector2(.082,1.45)],40);
      const rp=robe.attributes.position;
      for(let j=0;j<rp.count;j++){const x=rp.getX(j),y=rp.getY(j),z=rp.getZ(j),ang=Math.atan2(z,x);
        const pleat=1+(.064+.065*Math.max(0,.95-y))*Math.cos(ang*11+y*2.7+i);
        rp.setXYZ(j,x*pleat,y+(y<.27?.014*Math.cos(ang*6+i):0),z*pleat);}
      robe.computeVertexNormals();
      part(robe,cloth,0,0,0,1.03,1,.75,0,0,0,torso);
      cyl(m.lacquer,0,.98,0,.193,.07,.155,0,0,0,torso);
      const head=portrait(i===1||young?'mother':'infected');torso.add(head);
      head.rotation.y=[-.18,.065,.24][i];
      if(young){
        // A plait tied at the nape, a short indigo vest and a narrow shoulder
        // distinguish the younger passenger across the courtyard.
        for(let k=0;k<4;k++)ell(hair,.009*Math.sin(k*2),1.52-k*.057,-.099,.044-k*.003,.059,.041,0,0,0,torso);
        box(m.redWood,0,1.33,-.105,.065,.037,.046,0,0,.24,torso);
        const vest=new T.LatheGeometry([new T.Vector2(.223,.98),new T.Vector2(.264,1.29),new T.Vector2(.181,1.406)],28);
        part(vest,dye[0],0,0,0,1.09,1,.88,0,0,0,torso);
        pole(whiteCotton,.147,1.36,.116,-.045,1.14,.233,.014,torso);
      }else if(i===0){ell(hair,0,1.731,-.052,.041,.045,.047,0,0,0,torso);}
      pole(whiteCotton,-.071,1.418,.085,.12,1.22,.13,.024,torso);
      const arms=[];
      for(const sign of [-1,1]){
        const arm=new T.Group();arm.position.set(sign*.19,1.32,0);torso.add(arm);arms.push(arm);
        pole(cloth,0,0,0,sign*.05,-.325,.071,.093,arm);
        pole(cloth,sign*.05,-.325,.071,-sign*.07,-.35,.189,.077,arm);
        ell(flesh,-sign*.085,-.35,.179,.048,.045,.066,0,0,0,arm);
        ell(flesh,-sign*.117,-.328,.192,.019,.016,.034,-.22,sign*.18,0,arm);
      }
      if(i===1){ell(m.wood,.035,1.12,-.19,.25,.26,.12,0,0,.22,torso);pole(m.rope,-.15,1.38,.064,.11,.99,.14,.019,torso);}
      const feet=[];
      for(const sign of [-1,1]){
        const pivot=new T.Group();pivot.position.set(sign*.10,.44,0);base.add(pivot);feet.push(pivot);
        cyl(cloth,0,-.17,0,.064,.34,.058,0,0,0,pivot);ell(m.ink,0,-.38,.035,.077,.055,.140,0,0,0,pivot);
      }
      return {base,torso,feet,arms};
    }
    for(let i=0;i<3;i++)residents.push(resident(i));
    // The paper doors and lanterns move as single assemblies. Draw repeated
    // lattice bars, lantern ribs and paired sleeves once in each local space.
    // Their parent groups still provide all opening and walking animation.
    function instanceRigidPieces(g){
      const byShape=new Map();
      for(const child of g.children){
        if(!child.isMesh||child.isInstancedMesh)continue;
        const key=child.geometry.uuid+child.material.uuid;
        if(!byShape.has(key))byShape.set(key,[]);
        byShape.get(key).push(child);
      }
      for(const parts of byShape.values()){
        if(parts.length<2)continue;
        const mesh=new T.InstancedMesh(parts[0].geometry,parts[0].material,parts.length);
        parts.forEach((p,i)=>{p.updateMatrix();mesh.setMatrixAt(i,p.matrix);g.remove(p);});
        mesh.computeBoundingSphere();g.add(mesh);
      }
    }
    for(const g of [...lanterns,...screens,...leaves,bridge,crank,bellGroup])instanceRigidPieces(g);
    for(const r of residents)for(const g of [r.torso,...r.feet,...r.arms])instanceRigidPieces(g);
    const carriedLight=new T.PointLight(0xffbb69,0,8,1.7);root.add(carriedLight);
    // The clinic can be visited before and after the crossing. The same sister and
    // bedding stay in place, so her recovery is visible from the player's own camera.
    const sister=residents[2], master=residents[1], orderly=residents[0];
    const ferrywoman=resident(1);
    const bed={x:-19.15,z:17.65},clinicY=.43, mattressTop=.82;
    const cloth=mappedCloth(0x697f80), hem=mappedCloth(0xb8a681), sheet=mappedCloth(0xc3b89e);
    function mappedCloth(color){return new T.MeshStandardMaterial({color,map:coatTexture,bumpMap:coatTexture,bumpScale:.0018,roughness:.96});}
    // Indigo scraps were pieced together by hand; seams bend with the blanket.
    const quilt=document.createElement('canvas');quilt.width=quilt.height=640;
    const qc=quilt.getContext('2d');qc.fillStyle='#849391';qc.fillRect(0,0,640,640);
    const cuts=[0,118,260,391,521,640],dyes=['#668080','#7c8e8a','#587470','#728688','#6d7980'];
    for(let row=0;row<5;row++)for(let col=0;col<5;col++){
      const x=cuts[col],y=cuts[row],w=cuts[col+1]-x,h=cuts[row+1]-y;
      qc.fillStyle=dyes[(row*7+col*13+row*col)%5];qc.fillRect(x,y,w,h);
      qc.strokeStyle='rgba(228,225,199,.44)';qc.lineWidth=.9;qc.setLineDash([4,3]);
      qc.strokeRect(x+4,y+4,w-8,h-8);qc.setLineDash([]);
      for(let j=12;j<h-10;j+=20)for(let k=12;k<w-10;k+=20){
        qc.strokeStyle=(col+row)%3?'#a1aaa04d':'#344e505e';qc.beginPath();
        qc.moveTo(x+k-4,y+j);qc.quadraticCurveTo(x+k,y+j-7,x+k+4,y+j);
        qc.quadraticCurveTo(x+k,y+j+6,x+k-4,y+j);qc.stroke();
      }
    }
    for(let i=0;i<640;i+=2){qc.fillStyle='rgba(43,54,51,.10)';qc.fillRect(0,i,640,1);qc.fillStyle='rgba(226,224,200,.11)';qc.fillRect(i,0,1,640);}
    const quiltMap=new T.CanvasTexture(quilt);quiltMap.colorSpace=T.SRGBColorSpace;quiltMap.anisotropy=4;
    cloth.color.setHex(0xf1eddb);cloth.map=quiltMap;cloth.bumpMap=quiltMap;cloth.bumpScale=.0024;
    box(m.wood,bed.x,.62,bed.z,1.05,.14,1.97);
    for(const xx of [-.42,.42])for(const zz of [-.86,.86])box(m.wood,bed.x+xx,.52,bed.z+zz,.12,.19,.12);
    box(sheet,bed.x,.744,bed.z,1.02,.135,1.92);
    ell(hem,bed.x,.85,bed.z-.68,.39,.11,.21);
    const quiltGeometry=new T.PlaneGeometry(1.04,1.10,32,28);quiltGeometry.rotateX(-Math.PI/2);
    const quiltPositions=quiltGeometry.attributes.position;
    for(let i=0;i<quiltPositions.count;i++){
      const x=quiltPositions.getX(i),z=quiltPositions.getZ(i);
      quiltPositions.setY(i,.14*Math.exp(-x*x*10)+.026*Math.cos(x*31+z*2)+.016*Math.sin(z*16+x*5));
    }
    quiltGeometry.computeVertexNormals();cloth.side=T.DoubleSide;
    part(quiltGeometry,cloth,bed.x,.934,bed.z+.36,1,1,1);
    for(let k=0;k<31;k++){const dx=-.50+k/30,x=bed.x+dx,z=.49;
      const y=.934+.14*Math.exp(-dx*dx*10)+.026*Math.cos(dx*31+z*2)+.016*Math.sin(z*16+dx*5);
      box(hem,x,y+.002,bed.z+.36+z,.014,.002,.003);}
    barrier(bed.x,bed.z,1.03,1.95);
    // Her shoes are paired on the floor, the younger girl's heel repaired with twine.
    for(const s of [-1,1]){
      ell(m.ink,bed.x+s*.105,.49,bed.z+1.18,.088,.062,.160);
      ell(hem,bed.x+s*.105,.528,bed.z+1.176,.062,.031,.083);
    }
    for(let i=0;i<3;i++)pole(m.rope,bed.x+.029,.54,bed.z+1.243+i*.018,bed.x+.179,.54,bed.z+1.243+i*.018,.006);
    const dish=new T.LatheGeometry([new T.Vector2(.055,0),new T.Vector2(.112,.018),new T.Vector2(.146,.087),new T.Vector2(.132,.088),new T.Vector2(.073,.029)],32);
    part(dish,m.porcelain,bed.x+.54,.50,bed.z-.65,1,1,1);
    part(dish,m.porcelain,-21.45,.90,7.92,.9,.9,.9);
    lamp(-20.22,2.24,17.20,true,false,.17);
    const bedsideLight=new T.PointLight(0xffcb90,2.5,4,1.8);bedsideLight.position.set(-19.89,2.13,17.32);root.add(bedsideLight);
    pole(m.iron,-20.22,2.80,17.20,-20.22,3.54,17.20,.012);
    const locks=new T.TorusGeometry(.051,.008,8,24);
    function medicineBox(parent,x,y,z,w,rich){
      const body=new T.Group();body.position.set(x,y,z);parent.add(body);
      const shell=rich?m.redWood:m.wood;const d=w*.62,h=w*.43;
      box(shell,0,.022,0,w,.044,d,0,0,0,body);
      for(const s of [-1,1]){
        box(shell,0,h*.50,s*(d-.025)/2,w,h,.025,0,0,0,body);
        box(shell,s*(w-.027)/2,h*.50,0,.027,h,d,0,0,0,body);
      }
      for(const s of [-1,1])box(rich?m.brass:m.iron,s*w*.33,h*.46,0,.027,h*.98,d+.015,0,0,0,body);
      const lid=new T.Group();body.add(lid);lid.position.set(0,h,-d/2);
      box(shell,0,.022,d/2,w+.024,.049,d+.022,0,0,0,lid);
      for(const s of [-1,1])box(rich?m.brass:m.rope,s*w*.33,.052,d/2,.029,.008,d+.02,0,0,0,lid);
      part(locks,rich?m.brass:m.ink,0,h*.72,d*.51,1,1,1,0,0,0,body);
      if(rich){for(const s of [-1,1])for(const t of [-1,1])box(m.brass,s*w*.445,.053,t*d*.50,w*.12,.10,.018,0,0,0,body);}
      else{for(let k=0;k<11;k++)box(hem,(k%4-1.6)*w*.19,.052,(k%3)*d*.23+.042,.038+(k%4)*.009,.003,.006,0,k*.46,0,lid);}
      return {base:body,lid};
    }
    const emptyCase=medicineBox(root,bed.x-.39,.847,bed.z+.43,.23,false);emptyCase.lid.rotation.x=-1.52;
    const deskChest=medicineBox(root,-21.24,.44,7.2,.53,true);deskChest.lid.rotation.x=-1.12;
    const loan=new T.Group();loan.position.set(-20.38,.83,7.13);loan.rotation.set(.16,.42,-.22);root.add(loan);
    box(m.wood,0,0,0,.065,.063,.67,0,0,0,loan);
    pole(m.iron,-.29,.018,-.22,0,.06,-.28,.022,loan);pole(m.iron,0,.06,-.28,.29,.018,-.22,.022,loan);
    pole(m.rope,-.29,.018,-.22,0,.039,.08,.005,loan);pole(m.rope,0,.039,.08,.29,.018,-.22,.005,loan);
    const thinCord=new T.TorusGeometry(.24,.012,8,36);
    // The grain scale outside the quarantine gate can be struck from the river side.
    const alarmX=-23,alarmZ=-5.4;
    for(const s of [-1,1])box(m.wood,alarmX+s*.49,1.14,alarmZ,.085,2.28,.085);
    box(m.wood,alarmX,2.32,alarmZ,1.24,.11,.11);
    const pan=new T.Group();pan.position.set(alarmX,2.30,alarmZ);root.add(pan);
    pole(m.rope,-.15,-.08,0,-.31,-.72,0,.012,pan);
    pole(m.rope,.15,-.08,0,.31,-.72,0,.012,pan);
    cyl(m.bronze,0,-1.01,0,.441,.047,.441,Math.PI/2,0,0,pan);
    ell(m.brass,0,-1.01,-.032,.105,.105,.048,0,0,0,pan);
    pole(m.wood,alarmX-.49,1.12,alarmZ+.2,alarmX-.17,1.49,alarmZ+.06,.035);
    const ferry=new T.Group();root.add(ferry);
    // Raised ends, lapped planks, ribs, and a plank gangway silhouette the boat against water.
    const keel=new T.LatheGeometry([new T.Vector2(.05,0),new T.Vector2(.68,.16),new T.Vector2(.96,.43),new T.Vector2(1,.52)],32);
    part(keel,m.wood,0,-.52,0,3.55,1,.99,0,0,0,ferry);
    for(let k=0;k<21;k++){
      const x=(k-10)*.325,d=Math.sqrt(Math.max(.02,1-Math.pow(x/3.55,2)))*1.78;
      box(k%3?m.wood:m.redWood,x,-.035,0,.313,.064,d,0,0,0,ferry);
    }
    for(const side of [-1,1])for(let i=0;i<18;i++){
      const a=i/18*Math.PI,b=(i+1)/18*Math.PI;
      pole(m.wood,3.55*Math.cos(a),.12+.25*Math.pow(Math.cos(a),6),side*.94*Math.sin(a),3.55*Math.cos(b),.12+.25*Math.pow(Math.cos(b),6),side*.94*Math.sin(b),.055,ferry);
    }
    for(let i=0;i<4;i++)part(thinCord,m.rope,1.67,.077+i*.018,-.44,1-i*.11,1-i*.16,1,-Math.PI/2,0,i*.16,ferry);
    for(const x of [-2.4,-1.35,1.4,2.4])box(m.wood,x,.13,0,.19,.17,1.22,0,0,0,ferry);
    const redCase=medicineBox(ferry,-.87,.05,.13,.69,true),drugs=medicineBox(ferry,.77,.08,.23,.63,false);
    for(let k=0;k<15;k++){const x=-.23+(k%5)*.084,z=-.109+Math.floor(k/5)*.078;part(locks,m.brass,x,.13+(k%4)*.009,z,.66,.66,.65,Math.PI/2+.11*(k%3),0,k*.46,redCase.base);}
    const packets=new T.Group();ferry.add(packets);packets.position.set(.77,.25,.24);
    for(let j=0;j<2;j++){box(hem,-.075+j*.16,.005,0,.125,.045,.18,0,(j-1)*.12,0,packets);box(m.rope,-.075+j*.16,.03,0,.012,.007,.18,0,0,0,packets);}
    const gift=new T.Group();ferry.add(gift);box(hem,-1.86,.17,.28,.21,.08,.26,0,.23,0,gift);box(m.rope,-1.86,.212,.28,.015,.008,.26,0,.23,0,gift);
    const punt=new T.Group();punt.position.set(-2.28,.68,-.46);ferry.add(punt);pole(m.wood,0,-1.24,0,.48,1.45,.07,.032,punt);
    ferrywoman.base.removeFromParent();ferry.add(ferrywoman.base);ferrywoman.base.position.set(-2.12,.02,-.11);
    ferrywoman.base.rotation.y=.48;
    const passenger=resident(0);passenger.base.removeFromParent();ferry.add(passenger.base);
    passenger.base.scale.setScalar(.91);passenger.base.rotation.set(-1.28,-.85,.06);passenger.base.position.set(1.69,.22,-.57);
    part(quiltGeometry,cloth,1.96,.29,-.09,.75,.70,.9,0,-1.34,.08,ferry);
    const sickMan=resident(0);sickMan.base.rotation.x=-1.44;sickMan.base.rotation.z=.13;
    sickMan.base.position.set(-21.7,.64,18.55);
    box(hem,-21.7,.50,17.91,1.01,.115,1.98);
    ell(sheet,-21.7,.59,17.17,.39,.11,.21);
    part(quiltGeometry,cloth,-21.7,.75,18.19,.95,1,1.20);
    const bedsideCase=medicineBox(root,bed.x+.29,.844,bed.z+.47,.27,false);
    for(const s of [emptyCase,deskChest,drugs,redCase,bedsideCase]){
      instanceRigidPieces(s.base);instanceRigidPieces(s.lid);
    }
    for(const g of [ferry,punt,packets,gift,loan,ferrywoman.torso,passenger.torso,sickMan.torso])instanceRigidPieces(g);
    a.finish();

    const entry={x:-17.62,z:18.20,yaw:1.04,pitch:-.49};
    const phases={
      bedside:['看看妹妹手里攥着什么',bed.x,bed.z-.27,'阿兰的病榻'],
      physician:['去火房问师父，昨夜的药去了哪里',-21.1,7.98,'火房'],
      gate:['解开西门，让自己赶上药船',-18.38,1.48,'西门闩'],
      crossing:['西栈放桥，或去东塘叫船',-17,-14.85,'西栈绞盘'],
      cargo:['药船靠了岸。找师父留下的药匣',.77,-32.72,'北渡药船'],
      home:['把药带回西厢，妹妹还在等',bed.x,bed.z-.27,'西厢病榻'],
      quarantine:['隔开堵住西门的病卒，再叫师父开闩。河侧挂着一面铜盘',-18.38,-.55,'西门外'],
      wake:['留下来，听阿兰把话说完',bed.x,bed.z-.27,'阿兰']
    };
    const chimeSpots=[[17.4,-15.31],[18.79,-15.31],[20.18,-15.31]];
    let phase='bedside',time=0,gate=0,bridgeDown=0,boatAt=0,swing=0,handle=0,turning=false;
    let route='',chimeCount=0,openedRed=false,shared=false,homebound=false,recovery=0,alive=true,age=0;
    let returnThreat=false,returnGate=false,holdingHand=false,alarmSwing=0,clinicDelay=0,actionBeat=0;
    const [sx,sz]=[bed.x,bed.z-.27];
    function near(p,x,z,r=2.5){
      const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
      return d<r&&(d<.65||(-Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)/d>.18);
    }
    function stage(next){
      phase=next;age=0;api.task(phases[phase][0]);
      const soundPhase=({bedside:'hush',physician:'listen',gate:'bar',crossing:'winch',cargo:'listen',home:'bar',quarantine:'bell',wake:'release'})[next];
      api.storyBeat?.(soundPhase);
    }
    function say(text,seconds=4.2){api.speak(text,seconds);}
    function save(label){
      api.checkpoint?.(label,{story:2,phase,route,openedRed,shared,homebound,returnThreat,returnGate});
    }
    function poseSister(){
      // Rotate the figure about her hip rather than sliding her feet along the bed.
      const bend=-1.48+recovery*1.25,hip=.77;
      sister.base.rotation.set(bend,0,.025*Math.sin(time*(recovery>.65?1.6:4.7))*(1-recovery));
      sister.base.position.set(bed.x,mattressTop-hip*Math.cos(bend)+.068,bed.z-hip*Math.sin(bend));
      sister.torso.position.y=(.011+recovery*.002)*Math.sin(time*(recovery>.65?1.65:3.3));
      sister.arms[1].rotation.x=-.14-.07*Math.sin(time*2.7)*(1-recovery)-.91*recovery;
      sister.arms[1].rotation.z=.34*recovery;
    }
    function placeFigures(){
      master.base.position.set(-20.76,.43,7.02);master.base.rotation.y=.52;
      orderly.base.position.set(-17.27,0,1.24);orderly.base.rotation.set(-1.51,.03,-.08);
      orderly.base.position.y=.35;orderly.base.visible=phase==='bedside'||phase==='physician';
      sister.base.visible=true;poseSister();
    }
    function moveDoctor(dt){
      if(!route)return;
      const end=returnGate||phase==='wake',tx=end?-20.71:-18.64,tz=end?17.15:1.04;
      const b=master.base,dx=tx-b.position.x,dz=tz-b.position.z,d=Math.hypot(dx,dz);
      if(d>.07){
        const step=Math.min(d,dt*1.52);b.position.x+=dx/d*step;b.position.z+=dz/d*step;
        const bearing=Math.atan2(dx,dz);b.rotation.y+=Math.atan2(Math.sin(bearing-b.rotation.y),Math.cos(bearing-b.rotation.y))*Math.min(1,dt*8);
        master.feet[0].rotation.x=Math.sin(time*7)*.32;master.feet[1].rotation.x=-master.feet[0].rotation.x;
      }else{
        const facing=end?1.54:Math.PI;b.rotation.y+=Math.atan2(Math.sin(facing-b.rotation.y),Math.cos(facing-b.rotation.y))*Math.min(1,dt*5);
        master.feet[0].rotation.x=master.feet[1].rotation.x=0;
      }
      b.position.y=height(b.position.x,b.position.z);
    }
    const lightPaper=(mat,on)=>{mat.color.setHex(on?0xffbe71:0x9c937d);mat.emissive.setHex(on?0xffa754:0x1d1b14);mat.emissiveIntensity=on?.88:.07;};
    function props(){
      const postGate=['crossing','cargo','home','quarantine','wake'].includes(phase);
      leaves.forEach((g,i)=>g.position.x=-18.38+(i?-1:1)*(-1.33-2.6*gate));bolt.position.x=-18.38-3.78*gate;bolt.visible=gate<.98;
      screens.forEach((s,i)=>s.position.x=-19+(i?1:-1)*2.21);
      bridge.rotation.x=1.08*(1-bridgeDown);
      ferry.position.set(7.5*(1-boatAt),-.02+.036*Math.sin(time*1.1),-33.12-.72*(1-boatAt));
      ferry.rotation.z=.008*Math.sin(time*1.34);punt.rotation.z=.12*Math.sin(time*.82);
      ferrywoman.arms[0].rotation.x=shared?-.62:-.89-.11*Math.sin(time*.82);
      master.arms[1].rotation.x=phase==='gate'?-.64*Math.exp(-age*.25):-.08;
      redCase.lid.rotation.x=openedRed?-1.35:0;
      drugs.lid.rotation.x=phase==='home'||phase==='quarantine'||phase==='wake'?-1.50:0;
      packets.visible=phase==='cargo'||(phase==='home'&&age<.55);gift.visible=shared;
      bedsideCase.base.visible=phase==='wake';emptyCase.base.visible=phase==='bedside';
      loan.visible=phase==='bedside'||phase==='physician';
      passenger.base.rotation.x=shared?-.89+.027*Math.sin(time*.85):-1.28;
      sickMan.base.rotation.x=-1.44+(!shared&&phase==='wake'?recovery*.65:0);
      lightPaper(exitLight,postGate&&boatAt>.65);
      for(let i=0;i<signalMats.length;i++)lightPaper(signalMats[i],i===0||postGate);
      token.visible=false;
    }
    function spawn(x,z,speed=1.04){api.spawn(x,z,{life:2,speed,y:0});}
    function start(restoring=false){
      time=gate=bridgeDown=boatAt=swing=handle=chimeCount=recovery=age=clinicDelay=actionBeat=0;
      route='';openedRed=shared=homebound=returnThreat=returnGate=turning=holdingHand=false;alarmSwing=0;alive=true;phase='bedside';
      placeFigures();props();api.despawn();api.arm?.(false);stage('bedside');
      if(!restoring)say('阿兰刚喊了一声爹，又改口。“哥，你怎么还穿着爹的鞋？”',4.4);
    }
    function restore(data){
      if(data?.story!==2||!phases[data.phase]){Object.assign(api.player,entry);start();return;}
      phase=data.phase;route=data.route||'';openedRed=!!data.openedRed;shared=!!data.shared;homebound=!!data.homebound;returnThreat=!!data.returnThreat;returnGate=!!data.returnGate;
      gate=['crossing','cargo','home','wake'].includes(phase)?1:0;
      boatAt=bridgeDown=route?1:0;recovery=phase==='wake'?1:0;
      if(phase==='gate')spawn(-17.27,1.24,.84);
      if(phase==='crossing'||phase==='cargo'||phase==='home')api.arm?.(true);
      if(phase==='quarantine')spawn(-18.1,-2.8,1.08);
      if(phase!=='bedside')api.keepNote?.();
      placeFigures();props();stage(phase);
    }
    function closestChime(p){
      let best=-1,dist=2;
      chimeSpots.forEach(([x,z],i)=>{const d=Math.hypot(x-p.x,z-p.z);if(d<dist&&near(p,x,z,2)){best=i;dist=d;}});return best;
    }
    function boxAim(p){
      let best=null,score=-Infinity;
      for(const [id,x] of [['red',-.87],['medicine',.77]]){
        const z=ferry.position.z+.20,dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
        if(!near(p,x,z,2.45))continue;
        const aim=(-Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)/Math.max(.05,d)-.16*d;
        if(aim>score){best=id;score=aim;}
      }
      return best;
    }
    function action(p){
      if(!alive)return '';
      if(phase==='bedside'&&near(p,sx,sz,2.8))return 'sister';
      if(phase==='physician'&&near(p,-20.76,7.02,2.8))return 'doctor';
      if(phase==='gate'&&near(p,-18.38,.35,2.75))return 'gate';
      if(phase==='gate'&&near(p,23.6,3.8,2.75))return 'bell';
      if(phase==='crossing'){
        if(near(p,-17,-15.25,2.5))return 'winch';
        const k=closestChime(p);if(k>=0)return 'stone'+k;
      }
      if(phase==='cargo'&&boatAt>.93&&bridgeDown>.94)return boxAim(p)||'';
      if(phase==='quarantine'){
        if(near(p,alarmX,alarmZ,2.75))return 'alarm';
        if(near(p,-18.38,-.16,2.75))return 'call';
      }
      if(phase==='home'){
        if(!shared&&!homebound&&near(p,-1.98,-33.16,2.5))return 'share';
        if(near(p,sx,sz,2.75))return 'dose';
      }
      if(phase==='wake'&&!holdingHand&&recovery>.88&&near(p,sx,sz,2.9))return 'answer';
      return '';
    }
    const verbs={sister:'张开妹妹的手',doctor:'把空药匣交给师父',gate:'抽开西门闩',bell:'敲铃引开病卒',
      stone0:'轻叩上磬',stone1:'轻叩中磬',stone2:'轻叩下磬',red:'揭开朱漆匣',medicine:'打开磨白的旧药匣',
      share:'给船家留下一封药',alarm:'敲响秤盘，把病卒引开',call:'隔门叫师父开闩',dose:'把回春丸交给阿兰',answer:'握住妹妹伸来的手'};
    function prompt(p){
      const id=action(p);if(!id)return '';
      if(id==='winch')return 'E　'+(turning?'指针到白刻时落爪':'推起绞盘');
      return 'E　'+verbs[id];
    }
    function focusPoint(p){
      const id=action(p);
      if(id==='alarm')return [alarmX,1.3,alarmZ];
      if(id==='call')return [-18.38,1.45,-.16];
      if(id?.startsWith('stone')){const [x,z]=chimeSpots[Number(id.slice(-1))];return [x,2.18,z];}
      const points={sister:[sx+.18,.94,bed.z+.29],doctor:[-20.76,1.36,7.02],gate:[-18.38,1.37,.35],bell:[23.6,1.65,3],winch:[-17,1.2,-15.26],red:[-.87,.54,-32.99],medicine:[.77,.5,-32.89],share:[-1.98,.96,-33.16],dose:[sx+.18,1,bed.z+.29],answer:[sx+.18,1.11,bed.z+.21]};
      return points[id];
    }
    function bringBoat(way){
      route=way;turning=false;stage('cargo');api.cue('door',-.45);api.cue('wheel',.42,6);
      say('船娘：“你站稳，我把船撑过来。”',3.3);
      if(way==='west')spawn(-10,-19,.93);else if(api.enemy.visible&&!api.enemy.dead)api.enemy.lure={x:18.8,z:-15.3,remaining:24};
      save(way==='west'?'北渡 · 绞盘落桥':'北渡 · 药船应磬');
    }
    function interact(p){
      const id=action(p);
      switch(id){
        case 'sister':{
          const spoke=age>=4.4;
          api.cue('paper');api.keepNote?.();stage('physician');
          if(spoke)say('掌心里只有一只空匣。匣底刻着两道歪杠。师父给你们兄妹做东西，总怕拿混。',4.8);
          save('西厢 · 妹妹的空匣');break;
        }
        case 'doctor':
          api.cue('pouch');api.supply(3);api.arm?.(true);stage('gate');actionBeat=1;clinicDelay=0;
          say('师父把门边的短弩推给你。“他们抬走的是钱箱。药在那只破的里头。”',4.7);save('火房 · 药船未走');break;
        case 'bell':
          swing=1;api.cue('bell',.56);if(api.enemy.visible&&!api.enemy.dead)api.enemy.lure={x:22,z:5,remaining:30};break;
        case 'gate':
          api.cue('door',-.4);stage('crossing');save('西门 · 江边');break;
        case 'winch':
          if(!turning){turning=true;handle=0;api.cue('wheel');}
          else if(Math.abs(Math.cos(handle))<.32){bringBoat('west');}
          else{api.cue('wheel');say('木齿滑过了白刻。等铜针竖直。',2.2);}
          break;
        case 'stone0':case 'stone1':case 'stone2':{
          const n=Number(id.slice(-1));api.cue(n===0?'chimeHigh':n===2?'chimeLow':'bell',n*.48-.47);
          if(n===0){chimeCount=1;}
          else if(n===2&&chimeCount===1){bringBoat('east');}
          else{chimeCount=0;say('桨声停了一下，又远了。签上说，先敲短的，再敲最长的。',3.7);}
          break;
        }
        case 'red':openedRed=true;api.cue('pouch');say('一串方孔钱撞在匣沿。船娘侧过脸，把那只磨白的木匣推向你。',3.7);break;
        case 'medicine':
          api.cue('pouch');stage('home');say('隔板底下是两封回春丸。船娘把一只空碗放到船头，回身扶住舱里咳嗽的人。',5.3);save('北渡 · 两封回春丸');break;
        case 'share':
          shared=true;api.cue('paper');say('你留下一封。她拿粗布裹好，塞进里襟，腾出手替你稳住船板。',3.6);save('北渡 · 留下一封药');break;
        case 'alarm':
          alarmSwing=1;api.cue('bell',-.42);
          if(api.enemy.visible&&!api.enemy.dead)api.enemy.lure={x:alarmX,z:alarmZ,remaining:23};
          say('秤盘砸上木架。门边的脚步歇了半拍，随后朝铜响走去。',3);break;
        case 'call':{
          const e=api.enemy;
          if(e.visible&&!e.dead&&Math.hypot(e.x+18.38,e.z+.2)<3.8){api.cue('knockSingle');say('门闩刚抬起来，又重重落下。病卒还守在门口。',2.4);break;}
          returnGate=true;api.cue('door',-.1);stage('home');say('门缝里伸出一只带着炭灰的手，朝你招了两下。',2.4);
          save('西门 · 带药回驿');break;
        }
        case 'dose':
          api.despawn();api.arm?.(false);api.cue('pouch');stage('wake');recovery=0;
          say('她的手已经握不住匣子。你坐到褥子边，把药递到她嘴边。过了一会儿，她自己按着床沿，撑了起来。',5.6);break;
        case 'answer':holdingHand=true;api.task('阿兰攥住了你的手');api.cue('wipe');break;
      }
      props();
    }
    function update(dt,p){
      time+=dt;age+=dt;swing=Math.max(0,swing-dt*.24);
      if(skyDome){skyDome.position.x=p.x;skyDome.position.z=p.z;}
      bellGroup.rotation.z=.21*Math.sin(time*5.6)*swing;
      lanterns.forEach((g,i)=>g.rotation.z=Math.sin(time*1.3+i*.91)*.018);
      carriedLight.intensity=phase==='bedside'||phase==='wake'?0:4.5+.15*Math.sin(time*8);
      carriedLight.position.set(p.x+.34,1.04,p.z+.10);coalLamp.intensity=13+.52*Math.sin(time*8.9)+.43*Math.sin(time*14.1);
      if(['crossing','cargo','home','wake'].includes(phase))gate=Math.min(1,gate+dt*.88);
      if(phase==='quarantine')gate=Math.max(0,gate-dt*1.35);
      alarmSwing=Math.max(0,alarmSwing-dt*.42);pan.rotation.x=.32*alarmSwing*Math.sin(time*8.15);
      if(route){bridgeDown=Math.min(1,bridgeDown+dt*.62);boatAt=Math.min(1,boatAt+dt*.37);}
      if(turning){handle+=dt*2.35;crank.rotation.z=handle*.7;needle.rotation.z=Math.cos(handle)*1.12;}
      if(phase==='gate'&&actionBeat===1){
        clinicDelay+=dt;
        if(clinicDelay>2.5&&Math.hypot(p.x+17.27,p.z-1.24)<8){
          actionBeat=0;orderly.base.visible=false;spawn(-17.27,1.24,.93);api.cue('infectedStep',-.13,4);
        }
      }
      if(phase==='crossing'){orderly.base.visible=false;}
      if(phase==='home'){
        if(p.z> -28)homebound=true;
        if(!returnGate&&!returnThreat&&p.z> -16){
          returnThreat=true;spawn(-18.1,-2.8,1.08);api.cue('door',-.60,8);stage('quarantine');
          say('西门在你眼前关上。病卒在闩眼上抓了一把。师父就在门里，攥着门闩不敢松手。',4.2);
        }
      }
      if(phase==='wake'){
        const previous=recovery;recovery=clamp((age-1.2)/2.8,0,1);
        if(previous<1&&recovery===1)say('阿兰：“这回我没叫错吧，哥。”',3.8);
        if(alive&&holdingHand&&age>8){
          alive=false;api.win('她认出你了。',shared?
            '回程那双草鞋进了水。阿兰把干的一只脱下来，塞给你。第二天船娘来还空碗，身后跟着昨夜那个咳嗽的人。':
            '阿兰把床沿让开，师父拆了剩下一封，叫隔壁那人也坐过来。直到吃早饭，你才想起船娘搁在船头的空碗。');
        }
      }
      moveDoctor(dt);poseSister();props();
    }
    function allowed(x,z){
      if(x< -29.45||x>29.45||z< -33.15||z>32.14)return false;
      if(Math.abs(z-20.87)<.27&&screens.some(s=>Math.abs(x-s.position.x)<.96))return false;
      if(z< -27.82&&(Math.abs(x)>1.49||bridge.rotation.x>.19))return false;
      if(Math.abs(z)<.49&&x> -21.2&&x< -15.68&&gate<.85)return false;
      return !blocks.some(b=>x>b[0]-.21&&x<b[2]+.21&&z>b[1]-.21&&z<b[3]+.21);
    }
    function target(){
      if(phase==='crossing'&&api.player.x>1)return [18.8,-14.7,'东塘石磬'];
      if(phase==='home'&&api.player.z<-.6)return [-18.38,.78,'返回西门'];
      const s=phases[phase];return [s[1],s[2],s[3]];
    }
    function location(p){return p.z>0?(p.x< -12?'芸川驿 · 西厢':p.x>11?'芸川驿 · 东廊':'芸川驿 · 前庭'):(p.z< -25?'北渡 · 药船':'芸川驿 · 后院');}
    placeFigures();props();

    function height(x,z){
      for(const [cx,cz,w,d] of [[-19,18.3,9.3,5],[-22,5.3,8.4,4.2],[18,9,9,4.35],[2,1.9,10,3.8],[-17,-18.5,8,4.2],[19,-18.5,8.7,4.6],[0,-14,9,7],[5,-30,8.5,5]]){
        if(Math.abs(x-cx)<w/2&&z>=cz-d/2&&z<cz+d/2+.63)return .43*clamp((cz+d/2+.63-z)/.64,0,1);
      }
      return 0;
    }
    return {entry,start,update,interact,prompt,focusPoint,allowed,height,target,location,restore,preview(dt){time+=dt;bellGroup.rotation.z=.012*Math.sin(time);},enemyDown(){}};
  };
  window.dressPalaceInfected=function(T,rig) {
    const j=rig.joint,rest=rig.rest;
    const fabric=document.createElement('canvas');fabric.width=fabric.height=384;
    const fc=fabric.getContext('2d');fc.fillStyle='#748080';fc.fillRect(0,0,384,384);
    for(let i=0;i<384;i++){
      fc.fillStyle=i%3?'#29393135':'#c8c0a736';fc.fillRect(i,0,1,384);
      fc.fillStyle=i%2?'#36372c30':'#cbbeab24';fc.fillRect(0,i,384,1);
    }
    for(let i=0;i<2200;i++){
      const x=(i*17.822%1)*384,y=(i*38.4447%1)*384;
      fc.fillStyle=i%3?'#3b3e374a':'#d0c8b13b';fc.fillRect(x,y,1,i%5+1);
    }
    const weave=new T.CanvasTexture(fabric);weave.colorSpace=T.SRGBColorSpace;
    const hemp=new T.MeshStandardMaterial({map:weave,color:0xbbc5c2,roughness:.97,side:T.DoubleSide});
    const cuff=new T.MeshStandardMaterial({color:0xaaa188,roughness:.96});
    const belt=new T.MeshStandardMaterial({color:0x3e3230,roughness:.96});
    const hair=new T.MeshStandardMaterial({color:0x262421,roughness:.92});
    const art=atelier(T,rig.body),{ell,cyl,pole,part}=art;
    const cover=rig.body.children.find(n=>n.name==='infected-garment');
    if(cover){cover.material=cover.material.clone();cover.material.color.setHex(0x5c615c);}
    const torso=new T.LatheGeometry([new T.Vector2(.29,-.65),new T.Vector2(.286,-.52),new T.Vector2(.217,-.23),
      new T.Vector2(.195,-.06),new T.Vector2(.233,.22),new T.Vector2(.192,.26),new T.Vector2(.105,.32)],24);
    const robe=part(torso,hemp,0,.0,.057,1.05,1,.91,0,0,0,j.spine02);
    robe.userData.hittableWear=true;
    cyl(belt,0,-.165,.057,.220,.075,.198,0,0,0,j.spine02);
    pole(cuff,-.084,.285,.175,.093,.10,.234,.025,j.spine02);
    pole(hemp,.08,.28,.17,-.09,.12,.228,.025,j.spine02);
    for(const s of ['L','R']){
      for(const [key,to,width] of [['upperarm01.','lowerarm01.',.102],['lowerarm01.','wrist.',.085]]){
        const d=rest[to+s].clone().sub(rest[key+s]);
        const sleeve=pole(hemp.clone(),0,0,0,d.x,d.y,d.z,width,j[key+s]);
        sleeve.userData.hittableWear=true;
        pole(cuff,d.x*.88,d.y*.88,d.z*.88,d.x,d.y,d.z,width*1.03,j[key+s]);
      }
    }
    ell(hair,0,.13,-.015,.104,.057,.091,.04,0,0,j.head);
    ell(hair,0,.204,-.03,.047,.045,.045,0,0,0,j.head);
    cyl(belt,0,.107,-.004,.104,.035,.095,0,0,.035,j.head);
  };
  window.buildPalaceHands=function(T,scene,camera) {
    const overlay=new T.Scene(),lens=new T.PerspectiveCamera(54,1,.01,4),rig=new T.Group();overlay.add(rig);
    const art=atelier(T,rig),{box,ell,pole,cyl,part}=art,m=materials(T);
    // A fictional courier's hunting bow with a carved body; the dark string and shaft recoil as one.
    const shaft=new T.Group(),bowString=new T.Group(),leftHand=new T.Group(),rightHand=new T.Group();
    rig.add(shaft,bowString,leftHand,rightHand);
    const edge=m.flat(0x4e3b2b,.58),wrap=m.flat(0x665848),fletch=m.flat(0xb7b8a3),hemp=m.flat(0x454947),hide=m.flat(0x655449),finger=m.flat(0x987862);
    const stock=new T.Shape();stock.moveTo(-.28,-.022);stock.quadraticCurveTo(-.31,-.027,-.32,-.051);
    stock.lineTo(-.387,-.13);stock.quadraticCurveTo(-.405,-.14,-.42,-.124);stock.lineTo(-.43,-.10);
    stock.lineTo(-.414,-.037);stock.quadraticCurveTo(-.43,-.02,-.52,-.003);
    stock.lineTo(-.52,.021);stock.quadraticCurveTo(-.25,.04,.16,.022);stock.lineTo(.18,.001);
    stock.lineTo(.156,-.031);stock.lineTo(-.28,-.022);
    const woodBody=new T.ExtrudeGeometry(stock,{depth:.046,bevelEnabled:true,bevelSize:.006,bevelThickness:.004,bevelSegments:2,steps:1});
    part(woodBody,m.wood,.023,-.01,-.32,1,1,1,0,Math.PI/2,0);
    // Tapered laminated limbs curve forward from the centre along a swept profile.
    for(const sign of [-1,1]){
      const pos=[],uv=[],indices=[];
      for(let i=0;i<13;i++){
        const t=i/12,x=sign*(.019+.326*t),z=-.467+.155*t*t-.041*Math.sin(Math.PI*t),y=.005+.035*t*t;
        const thick=.012-.007*t,wide=.025-.017*t;
        const ring=[[-thick,-wide],[thick,-wide],[thick,wide],[-thick,wide]];
        ring.forEach(([dy,dz],k)=>{pos.push(x,y+dy,z+dz);uv.push(t,k/3);});
        if(i>0)for(let k=0;k<4;k++){const a=(i-1)*4+k,b=(i-1)*4+(k+1)%4;indices.push(a,b,b+4,a,b+4,a+4);}
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();m.wood.side=T.DoubleSide;
      part(g,m.wood,0,0,0,1,1,1);
      for(let i=0;i<5;i++){const t=.07+i*.04;
        box(m.rope,sign*(.019+.326*t),.005,-.467+.155*t*t-.041*Math.sin(Math.PI*t),.008,.029,.056,0,sign*.08,0);}
      pole(m.rope,sign*.344,.04,-.311,0,.028,-.16,.0026,bowString);
    }
    pole(m.iron,0,.015,-.448,0,.016,-.053,.005);
    for(let i=0;i<10;i++){const z=.102-i*.0068;cyl(wrap,0,-.008,z,.029,.0063,.027,Math.PI/2,0,0);}
    for(let i=0;i<3;i++){box(m.brass,0,.005,-.448+i*.012,.065,.044,.0063);}
    for(const x of [-.033,.033]){ell(m.brass,x,-.003,-.149,.004,.012,.012);}
    pole(m.wood,0,.030,-.635,0,.029,-.115,.0055,shaft);
    const arrowhead=new T.ConeGeometry(.0115,.04,4);
    part(arrowhead,m.iron,0,.03,-.655,1,1,1,-Math.PI/2,0,Math.PI/4,shaft);
    for(const side of [-1,1])box(fletch,side*.005,.037,-.138,.004,.026,.057,.06,0,side*.48,shaft);
    // Textile cuffs, mittens with individual fingertips and a leather wrist binding.
    function arm(group,x,y,z,sign){
      group.position.set(x,y,z);
      pole(hemp,sign*.15,-.13,.16,sign*.018,-.015,.015,.065,group);
      pole(wrap,sign*.038,-.05,.05,sign*.017,-.021,.021,.051,group);
      ell(hide,0,-.008,-.006,.051,.041,.067,0,sign*.3,.1,group);
      for(let i=0;i<4;i++){const px=sign*.023,zz=-.057+i*.027;
        pole(finger,px,.014,zz,-sign*.009,.022,zz-.004,.013,group);
        ell(finger,-sign*.013,.014,zz-.002,.014,.017,.013,0,0,0,group);}
      pole(hide,sign*.024,.02,.025,-sign*.008,.038,-.015,.019,group);
    }
    arm(leftHand,-.026,-.056,-.301,-1);arm(rightHand,.004,-.057,.002,1);
    art.finish();
    const ambient=new T.HemisphereLight(0xc5d5e0,0x806848,1.52);overlay.add(ambient);
    const key=new T.DirectionalLight(0xffcb89,1.7);key.position.set(-1.4,1.2,-.25);overlay.add(key);
    const rimLight=new T.DirectionalLight(0xbed9f5,1.09);rimLight.position.set(1,.8,.5);overlay.add(rimLight);
    let time=0,stride=0,kick=0,aim=0,walk=0,raising=.8;
    function update(dt,state){
      time+=dt;rig.visible=state.visible!==false;
      if(lens.aspect!==camera.aspect){lens.aspect=camera.aspect;lens.updateProjectionMatrix();}
      if(!rig.visible)return;
      const f=1-Math.exp(-dt*12);aim+=((state.ads||0)-aim)*f;walk+=((state.moving?1:0)-walk)*f;
      raising+=((state.ready??.8)-raising)*f;stride+=dt*(state.speed>3.1?11.2:8.1)*walk;
      kick=Math.max(kick*Math.exp(-dt*13),state.fire||0);
      const movement=state.motionScale??1, recoil=kick*(movement?.99:.16),reach=Math.sin(Math.PI*(state.use||0));
      const reload=Math.sin(Math.PI*(state.reload||0)),wave=Math.sin(stride)*movement;
      rig.position.set(.131*(1-aim)+wave*.004*walk,-.145-.060*(1-raising)+aim*.089+(Math.sin(time*1.4)*.002+Math.cos(stride*2)*.003*walk)*movement,-.390+.043*recoil+.022*aim);
      rig.rotation.set(-.057+.058*aim+.088*recoil-.25*reload-.13*(1-raising)*(1-aim),.173*(1-aim),-.038*(1-aim)+.32*reload+wave*.006*walk,'YXZ');
      bowString.scale.z=1-.31*kick;shaft.visible=kick<.70&&reload<.8;
      leftHand.position.y=-.056-.035*reload+.047*reach;leftHand.position.z=-.301+.14*reload-.083*reach;
    }
    return {update,shoot(){kick=1;},render(renderer){if(!rig.visible)return;const clear=renderer.autoClear;renderer.autoClear=false;try{renderer.clearDepth();renderer.render(overlay,lens);}finally{renderer.autoClear=clear;}},
      dispose(){const geos=new Set(),mats=new Set();rig.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)mats.add(o.material);});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());overlay.clear();}};
  };
})();
