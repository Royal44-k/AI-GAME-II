/* Three-dimensional MakeHuman HM08 performers. Parts share an articulated bind-pose
   skeleton; garment, hair and shoe weights follow the same joints as the body. */
(function () {
  'use strict';
  window.buildActors = function (T, scene,theme) {
    const source = window.stationHumans;
    if (!source) throw new Error('角色骨骼资源未载入');
    const resources = new Set(), maps = new Map(), loader = new T.TextureLoader();
    const texture = (name,colorData=true) => {
      if (!maps.has(name)) {
        const map = loader.load(source.textures[name]);
        map.colorSpace = colorData ? T.SRGBColorSpace : T.NoColorSpace;
        map.anisotropy = 2;
        maps.set(name,map); resources.add(map);
      }
      return maps.get(name);
    };
    function decode(text, Type) {
      const raw=atob(text),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      return new Type(bytes.buffer);
    }
    // UV islands split otherwise coincident vertices at the hand, wrist and face.
    // Preserve the islands for texturing while sharing their surface normals.
    function smoothSkinSeams(geometry) {
      const positions=geometry.attributes.position, normals=geometry.attributes.normal;
      const shared=new Map(), entries=[];
      for(let i=0;i<positions.count;i++){
        const key=[positions.getX(i),positions.getY(i),positions.getZ(i)].join(',');
        let value=shared.get(key);
        if(!value){value=new T.Vector3();shared.set(key,value);}
        value.x+=normals.getX(i);value.y+=normals.getY(i);value.z+=normals.getZ(i);
        entries.push(value);
      }
      shared.forEach(value=>value.normalize());
      entries.forEach((value,i)=>normals.setXYZ(i,value.x,value.y,value.z));
    }
    const shadowCanvas=document.createElement('canvas');
    shadowCanvas.width=shadowCanvas.height=64;
    const brush=shadowCanvas.getContext('2d');
    const gradient=brush.createRadialGradient(32,32,1,32,32,31);
    gradient.addColorStop(0,'rgba(8,10,12,.64)');
    gradient.addColorStop(.42,'rgba(9,12,14,.36)');
    gradient.addColorStop(1,'rgba(12,14,16,0)');
    brush.fillStyle=gradient;brush.fillRect(0,0,64,64);
    const shadowMap=new T.CanvasTexture(shadowCanvas);
    const shadowMat=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    const shadowGeo=new T.PlaneGeometry(1,1);
    resources.add(shadowMap);resources.add(shadowMat);resources.add(shadowGeo);
    function createPerformer(id,student=false) {
      const model=source.characters[id], root=new T.Group(), body=new T.Group();
      root.name=id;root.add(body);scene.add(root);
      const shadow=new T.Mesh(shadowGeo,shadowMat);
      shadow.rotation.x=-Math.PI*.5;shadow.position.y=.032;root.add(shadow);
      const bones=[], joint={}, rest={}, tails={};
      model.bones.forEach(([name,parent,x,y,z,tx,ty,tz])=>{
        const bone=new T.Bone(), origin=new T.Vector3(x,y,z);
        bones.push(bone); joint[name]=bone; rest[name]=origin;
        tails[name]=new T.Vector3(tx,ty,tz);
        bone.name=name;bone.position.copy(origin);
        if(parent>=0) {
          const parentBone=bones[parent];
          bone.position.sub(rest[parentBone.name]); parentBone.add(bone);
        } else body.add(bone);
      });
      body.updateMatrixWorld(true);
      const skeleton=new T.Skeleton(bones);
      resources.add(skeleton);
      model.parts.forEach(part=>{
        const geometry=new T.BufferGeometry();
        const xyz=Float32Array.from(decode(part.p,Int16Array), value=>value/8192);
        geometry.setAttribute('position',new T.BufferAttribute(xyz,3));
        geometry.setAttribute('uv',new T.BufferAttribute(decode(part.uv,Uint16Array),2,true));
        geometry.setAttribute('skinIndex',new T.BufferAttribute(decode(part.j,Uint8Array),4));
        geometry.setAttribute('skinWeight',new T.BufferAttribute(decode(part.w,Uint8Array),4,true));
        geometry.setIndex(new T.BufferAttribute(decode(part.tri,Uint16Array),1));
        geometry.computeVertexNormals();
        const skin=part.name==='skin';
        if(skin)smoothSkinSeams(geometry);
        const strands=part.name==='hair'||part.name==='brows';
        const material=new T.MeshStandardMaterial({
          map:texture(student&&skin?'old_asian_female':student&&part.name==='eyes'?'low-poly':part.tex),roughness:part.name==='eyes'?.26:skin?.85:.88,
          normalMap:skin?texture(part.tex+'-surface',false):null,
          normalScale:new T.Vector2(student?.16:.80,student?.16:.80),
          color:skin?0xf5eee9:0xffffff,alphaTest:strands?.19:0,
          alphaToCoverage:strands,
          side:strands||part.name==='garment'?T.DoubleSide:T.FrontSide
        });
        const mesh=new T.SkinnedMesh(geometry,material);
        mesh.name=id+'-'+part.name;mesh.frustumCulled=false;
        body.add(mesh);mesh.bind(skeleton);
        resources.add(geometry);resources.add(material);
      });
      const thumbAxis=new T.Vector3();
      const delta=new T.Vector3(), local=new T.Vector3(), fx=new T.Vector3(), fz=new T.Vector3(), fy=new T.Vector3();
      const pquat=new T.Quaternion(),iBody=new T.Quaternion(),basis=new T.Matrix4(),orient=new T.Quaternion();
      const limbs={};
      for (const suffix of ['L','R']) {
        for(const [a,b] of [['upperarm01','lowerarm01'],['lowerarm01','wrist'],['upperleg01','lowerleg01'],['lowerleg01','foot']]){
          const key=a+'.'+suffix;
          limbs[key]=rest[b+'.'+suffix].clone().sub(rest[key]).normalize();
        }
      }
      // Map palm orientation with both middle-finger direction and thumb-side axis.
      function palmFrame(towardsThumb, towardsFingers, out) {
        fy.copy(towardsFingers).normalize();
        fx.copy(towardsThumb).addScaledVector(fy,-towardsThumb.dot(fy)).normalize();
        fz.crossVectors(fx,fy).normalize();
        return out.setFromRotationMatrix(basis.makeBasis(fx,fy,fz));
      }
      const wristRest={};
      for (const s of ['L','R']) {
        const thumb=rest['finger2-1.'+s].clone().sub(rest['finger5-1.'+s]).normalize();
        const finger=tails['finger3-3.'+s].clone().sub(rest['wrist.'+s]).normalize();
        wristRest[s]=palmFrame(thumb,finger,new T.Quaternion()).invert();
      }
      function aim(key,x,y,z) {
        const b=joint[key];
        local.set(x,y,z).normalize().applyQuaternion(iBody);
        b.parent.getWorldQuaternion(pquat).invert();
        local.applyQuaternion(pquat);
        b.quaternion.setFromUnitVectors(limbs[key],local);
      }
      function orientPalm(side,x,y,z) {
        const sign=side==='L'?1:-1;
        delta.set(x,y,z).normalize();
        palmFrame(thumbAxis.set(-sign,0,0),delta,orient).multiply(wristRest[side]);
        const b=joint['wrist.'+side];
        b.parent.getWorldQuaternion(pquat).invert();
        b.quaternion.copy(pquat.multiply(iBody).multiply(orient));
      }
      return {id,root,body,joint,rest,aim,orientPalm,shadow,
        prepare:()=>body.getWorldQuaternion(iBody),
        previousX:null,previousZ:null,angle:id==='mother'?-Math.PI/2:Math.PI,
        phase:0,walk:0,wipe:0,still:0,fall:0,hit:0};
    }
    const mother=createPerformer('mother'),infected=createPerformer('infected');
    if(theme==='palace')window.dressPalaceInfected?.(T,infected);
    function accessory(actor,bone,geometry,mat,x,y,z) {
      const item=new T.Mesh(geometry,mat);
      item.position.set(x,y,z); actor.joint[bone].add(item);
      resources.add(geometry);resources.add(mat);return item;
    }
    let shoppingBag;
    if(theme==='rail'){
      shoppingBag=new T.Group();scene.add(shoppingBag);
      const cotton=new T.MeshStandardMaterial({color:0xa69b7d,roughness:1,side:T.DoubleSide});
      const handle=new T.MeshStandardMaterial({color:0x5a554a,roughness:.98});
      const wool=new T.MeshStandardMaterial({color:0x923e39,roughness:.99,side:T.DoubleSide});
      function bagPiece(geometry,material,x,y,z){
        const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);shoppingBag.add(mesh);
        resources.add(geometry);resources.add(material);return mesh;
      }
      const sack=new T.SphereGeometry(1,28,21),v=sack.attributes.position;
      for(let i=0;i<v.count;i++){
        const y=v.getY(i),x=v.getX(i),z=v.getZ(i);
        v.setXYZ(i,x*(.19-.023*y),y*.154,z*(.075+.013*Math.sin(13*x+y*4))-.007*Math.cos(x*16));
      }
      sack.computeVertexNormals();bagPiece(sack,cotton,0,-.24,0);
      for(const z of [-.025,.025]){
        const curve=new T.CatmullRomCurve3([[-.125,-.17,z],[-.072,-.025,z],[0,.008,z],[.072,-.025,z],[.125,-.17,z]].map(p=>new T.Vector3(...p)));
        bagPiece(new T.TubeGeometry(curve,22,.009,7,false),handle,0,0,0);
      }
      for(const side of [-1,1]){
        const geo=new T.PlaneGeometry(.053,.21,5,12),points=geo.attributes.position;
        for(let i=0;i<points.count;i++){const y=points.getY(i);points.setZ(i,.012*Math.sin(points.getX(i)*78+y*17));}
        geo.computeVertexNormals();bagPiece(geo,wool,.080+side*.022,-.18,.065).rotation.z=side*.19;
      }
      bagPiece(new T.SphereGeometry(.035,12,8),wool,.085,-.077,.046);
    }
    // Both uniforms carry their identification where it can be read at arm's length.
    function identityCard(actor,title,name){
      const card=document.createElement('canvas');card.width=256;card.height=160;
      const c=card.getContext('2d');c.fillStyle='#c9c6b5';c.fillRect(0,0,256,160);
      c.fillStyle='#254e50';c.fillRect(0,0,256,45);c.fillStyle='#eeeece';
      c.font='bold 27px sans-serif';c.fillText(title,12,33);c.fillStyle='#333e3c';
      c.font='bold 41px sans-serif';c.fillText(name,12,100);
      for(let i=0;i<34;i++)c.fillRect(13+i*5,117,i%3+1,19);
      const map=new T.CanvasTexture(card);map.colorSpace=T.SRGBColorSpace;resources.add(map);
      const plastic=new T.MeshStandardMaterial({map,roughness:.48,side:T.DoubleSide});
      accessory(actor,'spine01',new T.PlaneGeometry(.094,.06),plastic,.076,.064,.136);
    }
    function uniform(actor,boy){
      actor.root.scale.set(boy?1.00:.92,boy?1.04:.99,.94);
      actor.body.traverse(o=>{
        if(o.name==='mother-utility-vest')o.visible=false;
        if(o.name.endsWith('-skin'))o.material.normalScale.set(.16,.16);
        if(o.name.endsWith('-garment')){o.material.color.setHex(boy?0x646e8c:0x9ca8a9);}
        if(boy&&o.name.endsWith('-garment')){o.material.map=null;o.material.roughness=.92;}
      });
      const collar=new T.MeshStandardMaterial({color:0xd9d8c8,roughness:.92});
      for(const side of [-1,1]){
        const flap=accessory(actor,'spine01',new T.BoxGeometry(.061,.077,.016),collar,side*.038,.106,.106);
        flap.rotation.z=side*-.49;
      }
      const tie=new T.MeshStandardMaterial({color:boy?0x393e59:0x783c39,roughness:.91});
      accessory(actor,'spine01',new T.BoxGeometry(.025,.109,.016),tie,0,.043,.144);
      identityCard(actor,'송리고  2-3',boy?'박정호':'김명숙');
    }
    if(theme==='rail')identityCard(mother,'차량기지','환경미화');
    if(theme==='school')uniform(mother,false);
    let attendant;
    function createAttendant(){
      const a=theme==='school'?createPerformer('infected',true):createPerformer('mother');a.root.name='station-attendant';a.root.userData.noBullet=true;
      if(theme==='school'){uniform(a,true);return a;}
      a.root.scale.set(1.09,1.035,1.08);a.body.traverse(o=>{
        if(o.name==='mother-utility-vest')o.material.color.setHex(0xe0b05a);
        if(o.name==='mother-garment')o.material.color.setHex(0x697b87);
      });
      const cap=new T.MeshStandardMaterial({color:0x273940,roughness:.89});
      const crown=accessory(a,'head',new T.SphereGeometry(1,24,14,0,Math.PI*2,0,Math.PI*.52),cap,0,.10,-.009);
      crown.scale.set(.108,.105,.122);
      const brim=accessory(a,'head',new T.SphereGeometry(1,20,8),cap,0,.105,.085);
      brim.scale.set(.102,.009,.098);identityCard(a,'야간 당직','역무원');
      return a;
    }
    let elapsed=0;
    const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
    const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
    function move(actor,s,dt,isMother,camera){
      actor.root.visible=!!(s&&s.visible!==false);
      if(!actor.root.visible) {actor.previousX=null;actor.fall=0;actor.walk=0;return;}
      const x=s.x||0,z=s.z||0;
      const trackTravel=Number.isFinite(s.trackOffset)&&Number.isFinite(actor.previousTrackOffset)?s.trackOffset-actor.previousTrackOffset:0;
      actor.previousTrackOffset=s.trackOffset;
      const dx=actor.previousX===null?0:x-actor.previousX,dz=actor.previousZ===null?0:z-actor.previousZ-trackTravel;
      const distance=Math.hypot(dx,dz),teleport=distance>.9||actor.previousX===null;
      const rolling=!teleport&&distance>.0004;
      const nowWalking=!!(rolling||s.moving)&&!s.dead;
      const atWindow=isMother&&theme==='rail'&&s.gesture!=='meet'&&s.gesture!=='help';
      let desired=actor.angle;
      if(atWindow)desired=-Math.PI*.5;
      else if(Number.isFinite(s.heading))desired=s.heading;
      else if(rolling)desired=Math.atan2(dx,dz);
      else if(teleport)desired=isMother?Math.PI*.5:Math.PI;
      else if(isMother&&camera)desired=Math.atan2(camera.position.x-x,camera.position.z-z);
      const turn=Math.atan2(Math.sin(desired-actor.angle),Math.cos(desired-actor.angle));
      if(!s.dead)actor.angle=teleport?desired:actor.angle+turn*(1-Math.exp(-dt*5.2));
      actor.previousX=x;actor.previousZ=z;
      actor.root.position.set(x+(atWindow?.004:0),s.y||0,z);actor.root.rotation.y=actor.angle;
      const j=actor.joint,body=actor.body;
      actor.walk=damp(actor.walk,nowWalking?1:0,9,dt);
      actor.phase+=rolling?Math.min(.24,distance)*8.5:dt*4.3*actor.walk;
      actor.fall=s.dead?Math.min(1,actor.fall+dt*1.35):0;
      const fall=actor.fall,flat=fall*fall*(3-2*fall);
      actor.shadow.scale.set(.80+flat*.16,.67+flat*1.5,1);
      actor.shadow.position.z=.01-flat*.79;
      const step=Math.sin(actor.phase),w=actor.walk,hit=Number(s.hit)||0;
      const alive=1-flat;
      const distanceToPlayer=camera?Math.hypot(camera.position.x-x,camera.position.z-z):10;
      const lunge=isMother?0:alive*clamp((2.4-distanceToPlayer)/1.3,0,1)*(.68+.32*Math.cos(actor.phase));
      body.position.y=alive*((.014+Math.abs(Math.cos(actor.phase))*.023)*w+Math.sin(elapsed*1.7)*.002)+.095*flat;
      body.rotation.x=-flat*Math.PI*.5;
      body.rotation.z=flat*.34+alive*(step*w*.025-hit*(s.hitSide||1)*.23);
      j.spine01.rotation.x=isMother?.035:(.26+hit*.31+.16*lunge)*alive;
      j.spine02.rotation.x=isMother?0:(.11+.06*step*w)*alive;
      j.spine02.rotation.z=isMother?0:-.11+.073*step*w;
      j.neck01.rotation.x=isMother?-.035:-.23;
      j.head.rotation.y=atWindow ? Math.sin(elapsed*.65)*.055 : .05*Math.sin(elapsed*1.07)*alive;
      j.head.rotation.z=isMother?-.035:-.20+Math.sin(elapsed*1.9)*.076;
      j.head.rotation.x=isMother&&s.nodTime>0?.14*Math.sin(Math.PI*s.nodTime)**2:0;
      j.jaw.rotation.x=isMother?Math.min(.26,(s.voice||0)*.29):.18+.047*Math.sin(elapsed*4)+.09*lunge;
      const sitting=s.pose==='pinned'||s.pose==='seated',bracing=s.pose==='brace',limping=s.pose==='limp';
      actor.seated=teleport?Number(sitting):damp(actor.seated||0,Number(sitting),8,dt);
      body.position.y-=.53*actor.seated;body.rotation.x+=.12*actor.seated;
      if(bracing){body.rotation.x+=.23;j.head.rotation.y=-.23;}
      if(s.pose==='reach'){body.rotation.x+=.29;body.position.y-=.095;j.head.rotation.x=.25;}
      if(limping){body.position.y-=.042*w*(.5+.5*step);body.rotation.z+=.06*w;}
      actor.prepare();
      actor.wipe=damp(actor.wipe,s.gesture==='wipe'?1:0,6,dt);
      actor.still=damp(actor.still,s.gesture==='still'?1:0,8,dt);
      for(const side of ['L','R']){
        const sign=side==='L'?1:-1, stride=step*w*sign;
        const seat=actor.seated,stand=1-seat;
        actor.aim('upperleg01.'+side,sign*((.09+.04*flat)*stand+.15*seat),-1+.84*seat,(.37*stride+.32*flat)*stand+.94*seat);
        actor.aim('lowerleg01.'+side,sign*.028*stand+.01*seat,-1,(-.38*Math.max(0,-stride)-.30*flat)*stand+.16*seat);
        j['foot.'+side].rotation.x=-.14*stride;
        const raised=isMother?Math.max(actor.still,side==='R'?actor.wipe:0):0;
        const swing=side==='R'?Math.sin(elapsed*3)*actor.wipe:0;
        if(isMother) {
          actor.aim('upperarm01.'+side,sign*(.18+.19*raised),-1+.58*raised,.08+.86*raised-.30*stride);
          actor.aim('lowerarm01.'+side,sign*(-.12+.05*raised)+.30*swing,-.96+1.94*raised,.20+.29*raised+.025*swing);
          actor.orientPalm(side,sign*.15,-1+1.97*raised,.22+.04*swing);
          if(s.pose==='reach'&&side==='R'){
            actor.aim('upperarm01.'+side,-.16,-.63,.90);actor.aim('lowerarm01.'+side,.12,-.38,1);actor.orientPalm(side,.20,-.61,.71);
          }else if(bracing||s.pose==='pinned'&&side==='L'){
            actor.aim('upperarm01.'+side,sign*.27,-.28,.94);actor.aim('lowerarm01.'+side,sign*.07,.57,1);
            actor.orientPalm(side,sign*.14,.83,.3);
          }else if(sitting){
            actor.aim('upperarm01.'+side,sign*.24,-.8,.46);actor.aim('lowerarm01.'+side,-sign*.29,.11,.88);
          }
        } else {
          const reach=.45+.34*Math.cos(actor.phase+.7)*sign*w;
          const extended=side==='L'?.78:.38;
          const upperRest=side==='L'?.175:.085, lowerRest=side==='L'?.13:.10;
          actor.aim('upperarm01.'+side,sign*(.21+extended*flat),-.78+lunge*.81,(reach-stride*.28+hit*.38+lunge*.52)*alive-upperRest*flat);
          actor.aim('lowerarm01.'+side,sign*(-.12+extended*flat),-.43+(side==='L'?.42:0)*alive+hit*.34+lunge*.28,(.57+reach)*alive-lowerRest*flat);
          actor.orientPalm(side,sign*(.09+.22*flat),-.78+hit*.5+lunge*.63,(.34+reach)*alive);
          for(let index=2;index<=5;index++){
            j['finger'+index+'-2.'+side].rotation.z=sign*(.14+.025*index+.05*lunge);
          }
        }
      }
    }
    return {
      update(dt,s) {
        elapsed+=dt;move(mother,s.mother,dt,true,s.camera);move(infected,s.infected,dt,false,s.camera);
        if(shoppingBag){
          shoppingBag.visible=mother.root.visible&&s.mother.gesture!=='meet';
          if(shoppingBag.visible){mother.joint['wrist.L'].getWorldPosition(shoppingBag.position);shoppingBag.rotation.y=mother.angle;shoppingBag.rotation.z=.026*Math.sin(elapsed*1.7);}
        }
        if(s.attendant?.visible&&!attendant)attendant=createAttendant();
        if(attendant)move(attendant,s.attendant,dt,true,s.camera);
      },
      dispose(){scene.remove(mother.root,infected.root);if(shoppingBag)scene.remove(shoppingBag);if(attendant)scene.remove(attendant.root);resources.forEach(resource=>resource.dispose());}
    };
  };
})();
