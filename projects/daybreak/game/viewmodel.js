/* A fictional depot defence carbine and work gloves, rendered in camera space. */
(function () {
  'use strict';
  window.buildViewmodel = function (T, scene, camera) {
    const overlay = new T.Scene();
    const lens = new T.PerspectiveCamera(54, 1, .014, 4);
    const rig = new T.Group();
    overlay.add(rig);
    const gun = group(rig), cartridge = group(rig), leadHand = group(rig), triggerHand = group(rig);
    const resources = new Set();
    const textures = [];
    let seed = 62031;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function group(parent) {
      const g = new T.Group(); parent.add(g); return g;
    }
    function surface(fabric) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 192;
      const ctx = canvas.getContext('2d');
      const pixels = ctx.createImageData(192, 192);
      for (let y=0;y<192;y++) for (let x=0;x<192;x++) {
        const k=(y*192+x)*4;
        const yarn=(Math.floor(x/6)+Math.floor(y/5))%2;
        const warp = fabric ? yarn*18+(x%12<2?-20:0)+(y%17<2?-16:0)+
          8*Math.sin(x*.12+y*.035)+5*Math.cos(y*.14-x*.048) : 0;
        const value = 205 + Math.floor(random()*32) + warp;
        for(let c=0;c<3;c++)pixels.data[k+c]=value;
        pixels.data[k+3]=255;
      }
      ctx.putImageData(pixels,0,0);
      if(fabric) {
        for(let i=0;i<80;i++){
          ctx.strokeStyle=i%3?'rgba(75,79,71,.28)':'rgba(252,239,210,.48)';
          ctx.lineWidth=i%4?1:2;
          const x=random()*192,y=random()*192;
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+2+random()*11,y+2);ctx.stroke();
        }
      } else {
        for(let i=0;i<60;i++){
          ctx.strokeStyle=i%4?'rgba(26,35,39,.2)':'rgba(250,248,232,.55)';
          const x=random()*192,y=random()*192;
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+2+random()*11,y+random()*2);ctx.stroke();
        }
      }
      const tex = new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
      tex.wrapS=tex.wrapT=T.RepeatWrapping;textures.push(tex);return tex;
    }
    const scratched=surface(false),woven=surface(true);
    function mat(color,roughness,metalness,map) {
      const m = new T.MeshStandardMaterial({color,roughness,metalness,map:map||null});
      if(map){m.bumpMap=map;m.bumpScale=map===woven?.0015:.00065;}
      resources.add(m);return m;
    }
    const frame=mat(0x47535a,.42,.51,scratched), shell=mat(0x343e45,.56,.27,scratched);
    const rail=mat(0x737e80,.35,.55,scratched), barrel=mat(0x252d32,.42,.55,scratched);
    const recess=mat(0x111618,.88,.05), bumper=mat(0x282e2d,.87,.04,scratched);
    const oxide=mat(0xb27b39,.57,.32,scratched), trim=mat(0x998466,.61,.27,scratched);
    const glove=mat(0x667065,.88,.01,woven), leather=mat(0x424a42,.70,.02,scratched);
    const knuckle=mat(0x313a34,.64,.06,scratched), stitch=mat(0xb3a47d,.94,0);
    const edge=mat(0xb5b8b2,.26,.56,scratched), saddle=mat(0x78624e,.78,.02,scratched);
    const sleeves=mat(0x465659,.96,0,woven), hem=mat(0x34434a,.97,0,woven);
    function mesh(parent,g,m,x=0,y=0,z=0){
      const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
    }
    function box(p,m,x,y,z,w,h,d){
      return mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
    }
    function oval(p,m,x,y,z,w,h,d){
      const o=mesh(p,new T.SphereGeometry(1,14,10),m,x,y,z);o.scale.set(w,h,d);return o;
    }
    function link(p,m,a,b,r1,r2,sides=12){
      const v1=new T.Vector3(...a),v2=new T.Vector3(...b),v=v2.clone().sub(v1);
      const o=mesh(p,new T.CylinderGeometry(r2,r1,v.length(),sides,1),m);
      o.position.copy(v1).add(v2).multiplyScalar(.5);
      o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
      return o;
    }
    // Chamfered cross-sections give highlights to the casing and worn corners.
    function casing(p,m,segments){
      const pos=[],uv=[],ix=[];
      const profile=[[-.68,1],[.68,1],[1,.55],[1,-.60],[.62,-1],[-.62,-1],[-1,-.60],[-1,.55]];
      for(let j=0;j<segments.length;j++){
        const [z,width,height,y]=segments[j];
        for(let k=0;k<8;k++){const a=profile[k];pos.push(a[0]*width,y+a[1]*height,z);uv.push(k/8,j/(segments.length-1));}
        if(j){const base=(j-1)*8;
          for(let k=0;k<8;k++){const a=base+k,b=base+(k+1)%8;ix.push(a,a+8,b,b,a+8,b+8);}
        }
      }
      const tail=(segments.length-1)*8;
      for(let k=1;k<7;k++)ix.push(0,k,k+1,tail,tail+k+1,tail+k);
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
      const flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals();return mesh(p,flat,m);
    }
    function pin(x,y,z,r){
      const face=link(gun,rail,[x,y,z],[x-.0022,y,z],r,r,8);
      box(gun,recess,x-.0031,y,z,.001,.0016,r*1.35).rotation.x=.55;
      return face;
    }
    casing(gun,frame,[[-.213,.024,.026,.004],[-.188,.044,.040,.003],[.066,.046,.039,.002],[.100,.034,.032,-.004]]);
    casing(gun,shell,[[-.384,.024,.024,.002],[-.365,.037,.033,.005],[-.191,.043,.039,.005],[-.176,.041,.039,.005]]);
    casing(gun,barrel,[[-.464,.018,.018,.011],[-.446,.021,.021,.011],[-.386,.022,.022,.011],[-.373,.036,.027,.006]]);
    casing(gun,rail,[[-.471,.021,.021,.011],[-.449,.023,.023,.011]]);
    link(gun,recess,[0,.011,-.473],[0,.011,-.471],.013,.013,16);
    // Raised side band, elongated cooling recesses and a replaceable service panel.
    for (const side of [-1,1]){
      box(gun,trim,side*.041,.016,-.277,.004,.008,.155);
      for(let i=0;i<7;i++){
        const z=-.347+i*.022;
        box(gun,recess,side*.039,.000,z,.003,.012,.012).rotation.x=-.19;
        box(gun,rail,side*.040,-.009,z,.002,.0018,.011);
      }
      box(gun,shell,side*.046,-.002,-.069,.003,.029,.142);
      box(gun,oxide,side*.047,.016,-.109,.003,.008,.071);
    }
    pin(-.046,.012,.036,.005);pin(-.046,-.013,-.024,.004);
    pin(-.046,-.012,-.149,.0045);
    box(gun,barrel,0,.047,-.103,.046,.009,.275);
    for(let i=0;i<17;i++)box(gun,rail,0,.056,-.228+i*.015,.050,.009,.008);
    casing(gun,frame,[[.031,.030,.011,.033],[.043,.034,.014,.033],[.076,.033,.014,.031],[.088,.025,.010,.025]]);
    // Two rounded stock spars leave an actual opening above the hand, below the cheek pad.
    for (const side of [-1,1]){
      link(gun,shell,[side*.024,-.015,.076],[side*.026,-.058,.201],.0095,.0085);
      link(gun,frame,[side*.022,.019,.082],[side*.025,-.002,.202],.011,.010);
    }
    casing(gun,bumper,[[.075,.029,.022,-.002],[.088,.032,.022,-.004],[.108,.027,.014,.003]]);
    casing(gun,bumper,[[.176,.025,.014,.000],[.195,.033,.036,-.018],[.207,.039,.049,-.032]]);
    casing(gun,leather,[[.202,.042,.053,-.035],[.217,.040,.052,-.035]]);
    for(let i=0;i<5;i++)box(gun,shell,-.037,-.004-i*.012,.192,.005,.005,.013);
    casing(gun,shell,[[.086,.026,.008,.021],[.104,.032,.011,.021],[.148,.029,.010,.014],[.162,.021,.005,.009]]);
    for(let i=0;i<8;i++){
      const z=.101+i*.0065;
      box(gun,bumper,0,.033-i*.0009,z,.048,.0027,.0025);
    }
    box(gun,trim,0,.049,.058,.013,.0017,.015);
    // External receiver rails, recessed side channel, cam-shaped service latch and sling lug.
    link(gun,barrel,[-.043,.027,-.170],[-.044,.027,.074],.0053,.0061);
    link(gun,rail,[-.045,.028,-.165],[-.045,.028,.032],.0024,.0020);
    box(gun,recess,-.047,.012,.007,.0028,.009,.061);
    box(gun,barrel,-.051,.012,.020,.008,.007,.026);
    oval(gun,shell,-.058,.011,.024,.009,.007,.014);
    pin(-.046,-.016,.056,.0065);
    for(const z of [-.322,-.297,-.272,-.247,-.222]){
      box(gun,recess,-.0435,.000,z,.002,.0135,.015).rotation.x=.20;
      link(gun,rail,[-.045,-.008,z-.006],[-.045,-.006,z+.008],.0009,.0007,6);
    }
    // Worn finish only along the contact edges, with lifted silver chips and dark gaps.
    for(const [a,b] of [[-.182,-.159],[-.151,-.143],[-.131,-.085],[-.067,-.058],[-.021,.001],[.039,.061]]){
      link(gun,edge,[-.031,.043,a],[-.0315,.043,b],.0012,.0007,6);
    }
    for(const [a,b] of [[-.333,-.319],[-.284,-.269],[-.241,-.213]]){
      link(gun,edge,[-.037,.028,a],[-.038,.029,b],.00095,.0007,6);
    }
    link(gun,rail,[-.028,.084,.013],[-.028,.099,.013],.0015,.0020,7);
    link(gun,rail,[-.025,.105,.013],[-.015,.105,.013],.0017,.0009,7);
    const lug=mesh(gun,new T.TorusGeometry(.012,.0026,8,18),rail,-.045,-.023,.078);
    lug.rotation.y=-.7;
    for(let i=0;i<5;i++){
      const z=.104+i*.010;
      box(gun,saddle,-.030,.018-i*.0015,z,.003,.006,.003);
    }
    const grip=box(gun,bumper,.001,-.077,.041,.048,.095,.044);grip.rotation.x=.22;
    link(gun,frame,[-.015,-.03,-.076],[-.015,-.078,-.067],.005,.005);
    link(gun,frame,[-.015,-.078,-.067],[-.015,-.083,.021],.005,.005);
    casing(cartridge,shell,[[-.139,.027,.021,-.088],[-.13,.031,.043,-.071],[-.093,.031,.044,-.072],[-.085,.024,.039,-.071]]);
    for(let i=0;i<3;i++)box(cartridge,rail,-.031,-.084,-.127+i*.012,.002,.043,.003);
    box(cartridge,oxide,0,-.116,-.111,.062,.009,.049);
    // The sight has an open centre; the line of sight is legible when raised.
    function sight(z,w,height){
      box(gun,barrel,0,.063,z,.046,.011,.030);
      for(const side of [-1,1]){
        link(gun,shell,[side*w,.066,z],[side*(w+.001),height-.005,z],.005,.006,8);
        link(gun,rail,[side*(w+.001),height-.005,z],[side*(w-.004),height,z],.0045,.004,8);
      }
      link(gun,shell,[-w+.004,height,z],[w-.004,height,z],.004,.004,8);
    }
    sight(.011,.026,.105);
    link(gun,shell,[0,.048,-.341],[0,.076,-.341],.006,.0025);
    oval(gun,oxide,0,.078,-.341,.003,.002,.003);
    for(const side of [-1,1])link(gun,barrel,[side*.016,.045,-.34],[side*.012,.082,-.34],.004,.003);
    // Fine depot inventory marking on the operator-facing side of the upper housing.
    const plate=document.createElement('canvas');plate.width=256;plate.height=64;
    const pc=plate.getContext('2d');pc.fillStyle='#283638';pc.fillRect(0,0,256,64);
    pc.fillStyle='#d5ccab';pc.font='bold 33px monospace';pc.fillText('R-17',8,37);
    pc.font='12px monospace';pc.fillText('DEPOT  /  04',10,55);
    pc.fillStyle='#aa854f';for(let i=0;i<10;i++)pc.fillRect(166+i*7,15,2+i%3,29);
    const plateMap=new T.CanvasTexture(plate);plateMap.colorSpace=T.SRGBColorSpace;textures.push(plateMap);
    const print=new T.MeshBasicMaterial({map:plateMap});resources.add(print);
    const nameplate=mesh(gun,new T.PlaneGeometry(.080,.020),print,-.048,-.002,-.071);
    nameplate.rotation.y=-Math.PI*.5;

    function finger(p, joints, size) {
      for(let i=0;i<joints.length;i++){
        const [x,y,z]=joints[i];
        const r=size*(1-i*.075);
        oval(p,i===1?knuckle:glove,x,y,z,r,r*.91,r);
        if(i)link(p,glove,joints[i-1],joints[i],r*1.07,r,9);
      }
    }
    function cuff(p,center,wrist,elbow){
      const axis=new T.Vector3(...elbow).sub(new T.Vector3(...wrist));
      const dir=axis.clone().normalize(), origin=new T.Vector3(...wrist);
      function point(t){return origin.clone().addScaledVector(dir,t).toArray();}
      // Cloth folds spiral part-way round the unloaded side of the sleeve.
      const u=new T.Vector3(1,0,0).cross(dir).normalize();
      const v=dir.clone().cross(u).normalize();
      const pos=[],uv=[],indices=[];
      const sections=24,sides=20;
      function sleevePoint(along,azimuth){
        const weight=Math.max(0,Math.sin(Math.PI*along));
        const pleat=Math.sin(along*29+Math.sin(azimuth*1.7)*1.1);
        const radius=.041+.025*along+.0045*weight*pleat*(.6+.4*Math.cos(azimuth+along));
        return origin.clone().addScaledVector(axis,along).addScaledVector(u,radius*Math.cos(azimuth)*1.06)
          .addScaledVector(v,radius*Math.sin(azimuth)*.90).addScaledVector(v,-.007*weight);
      }
      for(let j=0;j<=sections;j++)for(let i=0;i<=sides;i++){
        const at=j/sections, angle=i/sides*Math.PI*2;
        pos.push(...sleevePoint(at,angle).toArray());uv.push(i/sides*1.35,at*1.45);
        if(j<sections&&i<sides){
          const a=j*(sides+1)+i,b=a+sides+1;
          indices.push(a,a+1,b,b,a+1,b+1);
        }
      }
      const sleeveGeometry=new T.BufferGeometry();
      sleeveGeometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      sleeveGeometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      sleeveGeometry.setIndex(indices);sleeveGeometry.computeVertexNormals();mesh(p,sleeveGeometry,sleeves);
      for(let i=0;i<15;i++){
        const a=.18+i*.052;
        const azimuth=-.32;
        const a3=sleevePoint(a,azimuth),b3=sleevePoint(a+.027,azimuth);
        a3.addScaledVector(u,.0011);b3.addScaledVector(u,.0011);
        link(p,stitch,a3.toArray(),b3.toArray(),.00075,.00075,5);
      }
      link(p,hem,point(-.010),point(.035),.044,.049);
      for(const dist of [-.006,.010,.027,.052]) {
        const r=dist<.032?.046:.042+dist*.12;
        link(p,dist<.032?leather:sleeves,point(dist),point(dist+.0038),r,r+.001);
      }
      oval(p,leather,...center,.032,.031,.041);
    }
    // Right hand: padded back faces the viewer, thumb and three curled fingers wrap the grip.
    cuff(triggerHand,[.046,-.108,.102],[.067,-.124,.126],[.177,-.243,.247]);
    oval(triggerHand,glove,.046,-.077,.067,.041,.045,.055);
    oval(triggerHand,leather,.070,-.077,.070,.020,.034,.052);
    for(let i=0;i<4;i++)oval(triggerHand,knuckle,.074,-.068+i*.007,.060+i*.012,.014,.010,.008);
    for(let i=0;i<3;i++){
      const y=-.069-i*.018,z=.048+i*.007;
      finger(triggerHand,[[.064,y,z],[.034,y-.006,z-.027],[.009,y-.003,z-.029],[-.006,y+.002,z-.016]],.012);
      oval(triggerHand,knuckle,.074,y+.004,z+.008,.012,.008,.013);
    }
    finger(triggerHand,[[.058,-.048,.058],[.052,-.043,.021],[.049,-.042,-.011],[.045,-.045,-.035]],.011);
    finger(triggerHand,[[.031,-.059,.103],[.009,-.047,.082],[-.018,-.044,.061],[-.024,-.056,.035]],.014);
    // Off hand has a broad stitched palm under the guard, individual fingertips on its far edge.
    cuff(leadHand,[-.061,-.069,-.212],[-.073,-.089,-.178],[-.194,-.210,.105]);
    oval(leadHand,glove,-.042,-.048,-.242,.046,.032,.057);
    oval(leadHand,saddle,-.065,-.047,-.240,.021,.025,.048);
    for(let i=0;i<4;i++){
      const z=-.288+i*.020;
      finger(leadHand,[[-.047,-.044,z],[-.025,-.051,z-.004],[.001,-.051,z-.005],[.027,-.036,z]],.0116-i*.0005);
      const shield=oval(leadHand,knuckle,-.077,-.042,z,.013,.012,.008);
      shield.rotation.x=.22;
      link(leadHand,stitch,[-.084,-.041,z-.003],[-.083,-.046,z+.002],.0009,.0008,6);
    }
    finger(leadHand,[[-.057,-.045,-.197],[-.059,-.027,-.224],[-.050,-.015,-.249],[-.043,-.010,-.266]],.013);
    oval(leadHand,leather,-.049,-.012,-.253,.011,.011,.018);
    for(let i=0;i<9;i++){
      box(triggerHand,stitch,.079,-.078,.044+i*.005,.002,.0016,.0028);
      box(leadHand,stitch,-.075,-.047,-.264+i*.005,.002,.0015,.0024);
    }

    // Batch the rigid material islands. Four articulated parts keep both arms and the
    // removable cartridge animated without a draw call for every stitch or screw.
    function batch(part) {
      const bins=new Map();
      for(const o of part.children.slice()){
        if(!o.isMesh)continue;
        o.updateMatrix();
        const original=o.geometry;
        const g=original.index?original.toNonIndexed():original.clone();
        g.applyMatrix4(o.matrix);
        let b=bins.get(o.material);
        if(!b){b={p:[],n:[],uv:[]};bins.set(o.material,b);}
        for(const [name,target] of [['position',b.p],['normal',b.n],['uv',b.uv]]) {
          const a=g.attributes[name].array;
          for(let i=0;i<a.length;i++)target.push(a[i]);
        }
        part.remove(o);original.dispose();g.dispose();
      }
      for(const [m,b] of bins){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
        mesh(part,g,m);resources.add(g);
      }
    }
    [gun,cartridge,leadHand,triggerHand].forEach(batch);

    const flashTexCanvas=document.createElement('canvas');flashTexCanvas.width=flashTexCanvas.height=64;
    const fc=flashTexCanvas.getContext('2d'),glow=fc.createRadialGradient(32,32,1,32,32,31);
    glow.addColorStop(0,'#ffffe8');glow.addColorStop(.15,'#fffa9e');glow.addColorStop(.46,'rgba(255,154,47,.70)');glow.addColorStop(1,'rgba(255,118,22,0)');
    fc.fillStyle=glow;fc.fillRect(0,0,64,64);
    const flashTexture=new T.CanvasTexture(flashTexCanvas);textures.push(flashTexture);
    const flashMaterial=new T.SpriteMaterial({map:flashTexture,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    resources.add(flashMaterial);const flash=new T.Sprite(flashMaterial);
    flash.position.set(0,.011,-.484);rig.add(flash);flash.visible=false;
    // Broad overhead fluorescent strips give brushed metal a moving reflection as it tilts.
    const ceiling=document.createElement('canvas');ceiling.width=256;ceiling.height=128;
    const ec=ceiling.getContext('2d'), ceilingFill=ec.createLinearGradient(0,0,0,128);
    ceilingFill.addColorStop(0,'#939f9e');ceilingFill.addColorStop(.38,'#526467');
    ceilingFill.addColorStop(.53,'#242f31');ceilingFill.addColorStop(.82,'#554f40');ceilingFill.addColorStop(1,'#302e27');
    ec.fillStyle=ceilingFill;ec.fillRect(0,0,256,128);
    ec.fillStyle='#fffae5';ec.fillRect(10,27,83,8);ec.fillRect(128,33,76,6);
    const environment=new T.CanvasTexture(ceiling);environment.colorSpace=T.SRGBColorSpace;
    environment.mapping=T.EquirectangularReflectionMapping;textures.push(environment);overlay.environment=environment;
    const fill=new T.HemisphereLight(0xc9d9db,0x474541,.68);overlay.add(fill);
    const overhead=new T.DirectionalLight(0xe4f0e2,1.37);overhead.position.set(-1.4,2.2,-.4);overlay.add(overhead);
    const rim=new T.DirectionalLight(0xffddb4,1.42);rim.position.set(1,.75,.9);overlay.add(rim);

    const clamp=T.MathUtils.clamp;
    let time=0,stride=0,walk=0,raised=.15,aim=0,swayX=0,swayY=0,kick=0;
    function shoot(){kick=1;}
    function update(dt,state){
      dt=Math.min(.09,Math.max(0,dt||0));time+=dt;
      rig.visible=state.visible!==false;
      const mainCamera=state.camera||camera, ar=mainCamera.aspect||1;
      if(lens.aspect!==ar){lens.aspect=ar;lens.updateProjectionMatrix();}
      if(!rig.visible)return;
      const follow=1-Math.exp(-dt*13), lag=1-Math.exp(-dt*8);
      const movement=state.motionScale??1;
      const speed=state.moving?clamp(Number(state.speed)||1,0,5)*movement:0;
      // Move the highlight across the glove as each carriage light passes overhead.
      const lampPool=(1+Math.cos(mainCamera.position.z*1.35))*.5;
      const torchBounce=state.lampOn?.20:0;
      fill.intensity=.40+torchBounce+.20*lampPool;
      overhead.intensity=.55+.8*lampPool+torchBounce;
      overhead.position.set(-1.35*Math.cos(mainCamera.rotation.y),2.2,-1.35*Math.sin(mainCamera.rotation.y));
      rim.intensity=.54+.42*lampPool+(state.fire||0)*2.1;
      walk+=((speed?1:0)-walk)*follow;
      stride+=dt*(speed>3.6?11.8:8.7)*walk;
      raised+=(clamp(state.ready==null?1:state.ready,0,1)-raised)*lag;
      aim+=(clamp(Number(state.ads)||0,0,1)-aim)*follow;
      swayX+=(clamp((state.yawDelta||0)/Math.max(dt,.008),-4,4)*.009*movement-swayX)*follow;
      swayY+=(clamp((state.pitchDelta||0)/Math.max(dt,.008),-4,4)*.007*movement-swayY)*follow;
      kick=Math.max(kick*Math.exp(-dt*19),clamp(Number(state.fire)||0,0,1));
      const t=clamp(Number(state.reload)||0,0,1),dip=Math.sin(t*Math.PI);
      const low=(1-raised)*(1-aim), steady=1-.80*aim;
      const breathing=Math.sin(time*1.37)*movement,bob=Math.sin(stride);
      const recoil=kick*(movement?.99:.16),reach=Math.sin(Math.PI*(state.use||0));
      const offsetX=.180*Math.min(1,ar/1.26);
      rig.position.set(offsetX*(1-aim)+swayX+bob*.005*walk*steady,
        -.121-.093*low+.039*aim+swayY+breathing*.0023+Math.cos(stride*2)*.0035*walk*steady-.023*dip,
        -.483+.023*low+.065*aim+.036*recoil);
      rig.rotation.set(-.045+.063*aim-.38*low+.09*recoil-.14*dip+breathing*.005,
        .235*(1-aim)+swayX*1.55,
        -.038*(1-aim)-.105*low+.43*dip+bob*.009*walk*steady,'YXZ');
      const extraction=t<.18?0:t<.42?(t-.18)/.24:t<.62?1:Math.max(0,1-(t-.62)/.20);
      cartridge.position.set(0,-.093*extraction,.011*extraction);
      cartridge.rotation.x=.12*extraction;
      const reaching=Math.sin(Math.PI*clamp((t-.05)/.84,0,1));
      leadHand.position.set(.007*reaching-.032*reach,-.071*reaching+.004*walk*bob+.075*reach,.107*reaching-.15*reach);
      leadHand.rotation.set(-.21*reaching+.16*reach,-.16*reach,.085*reaching);
      flash.visible=kick>.63;flashMaterial.opacity=clamp((kick-.63)*2.6,0,.94);
      flash.scale.set(.145*kick,.118*kick,1);
    }
    function render(renderer){
      if(!rig.visible)return;
      const autoClear=renderer.autoClear;
      renderer.autoClear=false;
      try { renderer.clearDepth();renderer.render(overlay,lens); }
      finally {renderer.autoClear=autoClear;}
    }
    function dispose(){
      for(const obj of resources)obj.dispose();for(const t of textures)t.dispose();
      overlay.clear();
    }
    return {update,render,shoot,dispose};
  };
})();
