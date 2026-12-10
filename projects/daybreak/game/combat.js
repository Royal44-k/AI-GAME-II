// The same optical axis drives the reticle, the animated actor test and surface impacts.
window.buildImpacts = function (T, scene, camera) {
  const ray = new T.Raycaster(), center = new T.Vector2(), up = new T.Vector3(0,0,1);
  const particles=[], stains=[], edited=new Map(), solid=[];
  const group=new T.Group();scene.add(group);
  const markCanvas=document.createElement('canvas');markCanvas.width=markCanvas.height=96;
  const ink=markCanvas.getContext('2d');
  ink.fillStyle='#fffc';ink.beginPath();
  for(let i=0;i<32;i++){const a=i*Math.PI/16,r=25+Math.cos(i*17)*8;ink.lineTo(47+Math.cos(a)*r,47+Math.sin(a)*r);}
  ink.closePath();ink.fill();
  for(let i=0;i<18;i++){ink.beginPath();ink.arc(48+Math.sin(i*2.7)*40,48+Math.cos(i*11)*39,1+(i%3),0,7);ink.fill();}
  const alpha=new T.CanvasTexture(markCanvas), stampGeo=new T.PlaneGeometry(1,1);
  const stain=new T.MeshBasicMaterial({map:alpha,color:0x611c1b,transparent:true,opacity:.86,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const chip=stain.clone();chip.color.setHex(0x282422);
  const pellet=new T.IcosahedronGeometry(1,0), blood=new T.MeshBasicMaterial({color:0x99312c});
  const grit=new T.MeshBasicMaterial({color:0xb8a587});
  function cache(){
    solid.length=0;
    scene.traverse(m=>{
      if(!m.isMesh||m.isSkinnedMesh||m.material?.depthWrite===false||m.material?.side===T.BackSide)return;
      for(let n=m;n;n=n.parent)if(n===group||n.userData.noBullet||n.name==='mother'||n.name==='infected')return;
      if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
      if(m.isInstancedMesh){
        const proxy=new T.Mesh(m.geometry,m.material);
        const instances=Array.from({length:m.count},()=>({box:new T.Box3(),matrix:new T.Matrix4()}));
        solid.push({m,proxy,instances,version:-1});
      }else solid.push({m});
    });
  }
  function visible(m){for(let n=m;n;n=n.parent)if(!n.visible)return false;return true;}
  function spray(point,normal,organic){
    for(let i=0;i<(organic?14:7);i++){
      const m=new T.Mesh(pellet,organic?blood:grit),s=(organic?.015:.009)*(.55+Math.random());
      m.scale.set(s,s*(organic?1.8:1),s);m.position.copy(point);
      const v=normal.clone().multiplyScalar(.4+Math.random()*1.8);
      v.x+=(Math.random()-.5)*1.9;v.z+=(Math.random()-.5)*1.9;v.y+=Math.random()*1.05;
      group.add(m);particles.push({m,v,ttl:.23+Math.random()*.23});
    }
  }
  function mark(point,normal,size,organic){
    const m=new T.Mesh(stampGeo,organic?stain:chip);m.position.copy(point).addScaledVector(normal,.006);
    m.quaternion.setFromUnitVectors(up,normal);m.rotateZ(Math.random()*6.28);m.scale.set(size,size*.81,1);
    group.add(m);stains.push(m);if(stains.length>52)group.remove(stains.shift());
  }
  function wound(hit){
    const mat=hit.object.material, base=mat.map;if(!base?.image||!hit.uv)return;
    if(!edited.has(mat)){
      const c=document.createElement('canvas');c.width=Math.min(1024,base.image.width||512);c.height=Math.min(1024,base.image.height||512);
      const ctx=c.getContext('2d');ctx.drawImage(base.image,0,0,c.width,c.height);
      const map=new T.CanvasTexture(c);map.colorSpace=base.colorSpace;map.flipY=base.flipY;map.anisotropy=base.anisotropy;
      edited.set(mat,{ctx,map,base});mat.map=map;mat.needsUpdate=true;
    }
    const {ctx,map}=edited.get(mat),w=ctx.canvas.width,h=ctx.canvas.height;
    const x=hit.uv.x*w,y=(map.flipY?1-hit.uv.y:hit.uv.y)*h, r=w*.023;
    ctx.fillStyle='rgba(86,15,21,.85)';
    for(let i=0;i<24;i++){const a=Math.random()*6.283,d=Math.random()*r;ctx.beginPath();ctx.arc(x+Math.cos(a)*d,y+Math.sin(a)*d,r*(.035+Math.random()*.33),0,7);ctx.fill();}
    map.needsUpdate=true;
  }
  function cleanActor(){for(const [mat,s] of edited){mat.map=s.base;mat.needsUpdate=true;s.map.dispose();}edited.clear();}
  const enemyRoot=scene.getObjectByName('infected'),bodyMeshes=[],wear=[];
  // Skin each unique vertex once per shot. Testing an indexed animated mesh in
  // Three's generic raycaster otherwise skins shared vertices for every triangle.
  enemyRoot?.traverse(m=>{
    if(!m.isSkinnedMesh){if(m.isMesh&&m.userData.hittableWear)wear.push(m);return;}
    const geo=new T.BufferGeometry(),a=m.geometry.attributes;
    geo.setIndex(m.geometry.index);geo.setAttribute('uv',a.uv);
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(a.position.count*3),3));
    geo.boundingSphere=new T.Sphere(new T.Vector3(),2.2);
    bodyMeshes.push({m,proxy:new T.Mesh(geo,m.material)});
  });
  const middle=new T.Vector3(), tmpMatrix=new T.Matrix4(), intersectAt=new T.Vector3();
  let surfaceDistance=0;
  function skinTrace(){
    middle.copy(enemyRoot.position);middle.y+=.86;
    if(ray.ray.distanceSqToPoint(middle)>2.1)return;
    let best=ray.intersectObjects(wear.filter(visible),false)[0];
    for(const {m,proxy} of bodyMeshes){
      const {position,skinWeight,skinIndex}=m.geometry.attributes,src=position.array,dst=proxy.geometry.attributes.position.array;
      m.skeleton.update();const bones=m.skeleton.boneMatrices,wi=skinIndex.array,wv=skinWeight.array,scale=skinWeight.normalized?1/255:1;
      // HM08 bind-space vertex positions are stored relative to an identity bind matrix.
      for(let j=0,k=0;j<src.length;j+=3,k+=4){
        const x=src[j],y=src[j+1],z=src[j+2];let a=0,b=0,c=0;
        for(let l=k;l<k+4;l++){
          if(!wv[l])continue;const i=16*wi[l],w=wv[l]*scale;
          a+=w*(bones[i]*x+bones[i+4]*y+bones[i+8]*z+bones[i+12]);
          b+=w*(bones[i+1]*x+bones[i+5]*y+bones[i+9]*z+bones[i+13]);
          c+=w*(bones[i+2]*x+bones[i+6]*y+bones[i+10]*z+bones[i+14]);
        }
        dst[j]=a;dst[j+1]=b;dst[j+2]=c;
      }
      proxy.geometry.boundingSphere.center.copy(middle);
      const hits=[];proxy.raycast(ray,hits);
      for(const h of hits)if(!best||h.distance<best.distance){h.object=m;best=h;}
    }
    return best;
  }
  function environment(){
    let nearest;
    function test(m,source,id){
      const hits=[];m.raycast(ray,hits);
      for(const h of hits)if(!nearest||h.distance<nearest.distance){nearest=h;h.object=source;h.instanceId=id;ray.far=h.distance;}
    }
    for(const e of solid){
      const m=e.m;if(!visible(m))continue;
      if(!e.instances){test(m,m);continue;}
      if(e.version!==m.instanceMatrix.version){
        for(let i=0;i<m.count;i++){const inst=e.instances[i];m.getMatrixAt(i,tmpMatrix);inst.matrix.multiplyMatrices(m.matrixWorld,tmpMatrix);
          inst.box.copy(m.geometry.boundingBox).applyMatrix4(inst.matrix);}
        e.version=m.instanceMatrix.version;
      }
      for(let i=0;i<e.instances.length;i++){
        const inst=e.instances[i];
        if(!ray.ray.intersectBox(inst.box,intersectAt))continue;
        if(!inst.box.containsPoint(ray.ray.origin)&&intersectAt.distanceToSquared(ray.ray.origin)>ray.far*ray.far)continue;
        e.proxy.matrixWorld.copy(inst.matrix);test(e.proxy,m,i);
      }
    }
    return nearest;
  }
  function shoot(canHit){
    scene.updateMatrixWorld(true);ray.setFromCamera(center,camera);ray.near=.04;ray.far=65;
    let target=null;
    if(canHit&&enemyRoot.visible)target=skinTrace();
    ray.far=target?target.distance+.005:65;
    const surface=environment();
    surfaceDistance=surface?.distance||0;
    if(target&&(!surface||target.distance<surface.distance+.003)){
      const normal=ray.ray.direction.clone().negate();wound(target);spray(target.point,normal,true);
      return target;
    }
    if(surface?.face){
      const matrix=surface.object.matrixWorld.clone();
      if(surface.object.isInstancedMesh){const inst=new T.Matrix4();surface.object.getMatrixAt(surface.instanceId,inst);matrix.multiply(inst);}
      const normal=surface.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(matrix));
      if(normal.dot(ray.ray.direction)>0)normal.negate();spray(surface.point,normal,false);mark(surface.point,normal,.065,false);
    }
    return null;
  }
  function tick(dt){for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.ttl-=dt;p.v.y-=5.9*dt;p.m.position.addScaledVector(p.v,dt);
    if(p.ttl<=0){group.remove(p.m);particles.splice(i,1);}}}
  function reset(){cleanActor();group.clear();stains.length=particles.length=0;}
  cache();
  return {shoot,tick,reset,cleanActor,get surfaceDistance(){return surfaceDistance;},bloodOnGround(x,y,z){mark(new T.Vector3(x,y+.014,z),new T.Vector3(0,1,0),.48,true);}};
};
