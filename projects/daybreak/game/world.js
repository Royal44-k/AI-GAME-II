/* The depot is in metres. Car floors and both platforms share y = 0. */
(function () {
  "use strict";

  window.buildWorld = function buildWorld(T, scene) {
    const root = new T.Group();
    root.name = "Night depot";
    scene.add(root);
    const station=new T.Group();root.add(station);let interior=true;
    scene.background = new T.Color(0x171f29);
    scene.fog = new T.FogExp2(0x253441, 0.016);

    let seed = 19331;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function canvasTexture(width, height, paint) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      paint(canvas.getContext("2d"), width, height);
      const tex = new T.CanvasTexture(canvas);
      if ("colorSpace" in tex && T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
      else if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
      tex.anisotropy = 2;
      return tex;
    }

    function surface(base, type) {
      return canvasTexture(256, 256, (c, w, h) => {
        c.fillStyle = base;
        c.fillRect(0, 0, w, h);
        for (let i = 0; i < 5100; i++) {
          const x = random() * w;
          const y = random() * h;
          const value = random() < 0.48 ? "5,12,16" : "220,229,223";
          c.fillStyle = "rgba(" + value + "," + (random() * 0.11) + ")";
          c.fillRect(x, y, type === "alloy" ? 1 + random() * 62 : 0.7 + random() * 2.2, 0.7 + random() * 1.6);
        }
        if (type === "seat") {
          for (let y = 0; y < 256; y += 3) {
            c.fillStyle = "rgba(165,188,198,.12)";
            c.fillRect(0, y, 256, 1);
          }
          for (let i = 0; i < 950; i++) {
            c.fillStyle = ["#344857","#445363","#77715d","#506971","#334e67"][Math.floor(random() * 5)];
            c.save();
            c.translate(random() * w, random() * h);
            c.rotate(-0.4);
            c.fillRect(0, 0, 1 + random() * 4, 1 + random() * 2);
            c.restore();
          }
        } else {
          for (let i = 0; i < 65; i++) {
            const x = random() * w;
            const y = random() * h;
            c.strokeStyle = random() < 0.65 ? "rgba(8,15,20,.14)" : "rgba(215,218,206,.22)";
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + 2 + random() * 14, y + random() * 4 - 2);
            c.lineWidth = 0.65;
            c.stroke();
          }
        }
      });
    }

    // A small light-probe atlas gives polished trim a broad roof reflection and
    // narrow tube highlights even without a dynamic mirror or a network asset.
    const probeFaces=[];
    for(let i=0;i<6;i++) {
      const cv=document.createElement("canvas");
      cv.width=128;cv.height=128;
      const c=cv.getContext("2d"),g=c.createLinearGradient(0,0,0,128);
      g.addColorStop(0,"#425662");g.addColorStop(.24,"#9eaca5");g.addColorStop(.43,"#273232");
      g.addColorStop(.57,"#16262e");g.addColorStop(.70,"#728185");g.addColorStop(1,"#48483e");
      c.fillStyle=g;c.fillRect(0,0,128,128);
      if(i!==3){
        c.fillStyle="#c0d0c8";c.fillRect(6,23,115,3);c.fillRect(4,17,85,2);
        c.fillStyle="#929887";c.fillRect(56,81,48,1);
        c.fillStyle="#283332";c.fillRect(25,28,5,49);c.fillRect(99,28,5,49);
      }
      probeFaces.push(cv);
    }
    const probe=new T.CubeTexture(probeFaces);probe.needsUpdate=true;
    if(T.SRGBColorSpace)probe.colorSpace=T.SRGBColorSpace;
    const loader=new T.TextureLoader();
    const photos=new Map();
    function photo(surfaceName) {
      if(photos.has(surfaceName))return photos.get(surfaceName);
      const src=window.DepotSurfaceMaps && window.DepotSurfaceMaps[surfaceName];
      if(typeof src!=="string"||!src.startsWith("data:image/"))return null;
      const map=loader.load(src);
      if(T.SRGBColorSpace)map.colorSpace=T.SRGBColorSpace;
      map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
      photos.set(surfaceName,map);return map;
    }
    // Warehouse fixtures repeat down each platform. Model the local pools by
    // evaluating only the nearest pair, keeping per-pixel cost independent of
    // the length of the train. All positions are in metres so the pool spans
    // the seats, wall and floor continuously.
    // Keep the handheld spot's material response separate from the baked
    // ambience. Only the train's general fill should disappear in an unlit bay.
    const spotStart="#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )";
    const spotEnd="#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )";
    const directLighting=T.ShaderChunk.lights_fragment_begin
      .replace(spotStart,"vec3 beforeSpot=reflectedLight.directDiffuse+reflectedLight.directSpecular;\n"+spotStart)
      .replace(spotEnd,"vec3 handheldLight=max(vec3(0.),reflectedLight.directDiffuse+reflectedLight.directSpecular-beforeSpot);\n"+spotEnd);
    function litMaterial(material,repeat=0,wet=0) {
      const tone=material.userData.surfaceTone||"";
      material.customProgramCacheKey=()=> "depot-room-v6:"+repeat+":"+wet+":"+tone;
      material.onBeforeCompile=shader=>{
        shader.vertexShader="varying vec3 depotPoint;\n"+shader.vertexShader;
        const metric=repeat>0?`
          #if defined(USE_MAP) && defined(USE_INSTANCING)
            vec3 meterSize=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
            vec3 na=abs(normal);
            vec2 tileScale=na.x>=max(na.y,na.z)?meterSize.zy:(na.y>=na.z?meterSize.xz:meterSize.xy);
            vMapUv=uv*tileScale*${repeat.toFixed(3)}+vec2(instanceMatrix[3].x*.37+instanceMatrix[3].z*.14,instanceMatrix[3].z*.23);
            #ifdef USE_BUMPMAP
              vBumpMapUv=vMapUv;
            #endif
          #endif`:"";
        shader.vertexShader=shader.vertexShader.replace("#include <uv_vertex>","#include <uv_vertex>"+metric).replace("#include <project_vertex>",`
          vec4 depotWorld=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          depotWorld=instanceMatrix*depotWorld;
          #endif
          depotPoint=(modelMatrix*depotWorld).xyz;
          #include <project_vertex>`);
        shader.fragmentShader="varying vec3 depotPoint;\n"+shader.fragmentShader.replace("#include <lights_fragment_begin>",directLighting);
        if(tone==="paint"||tone==="cloth"){
          const tint=tone==="paint"?"mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.23,.66,.11)))*vec3(.83,.88,.90),.88)":"mix(diffuseColor.rgb,vec3(.028,.048,.060),.25)";
          shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>","#include <map_fragment>\n diffuseColor.rgb="+tint+";");
        }
        const patch=`
          vec3 dp=depotPoint;
          vec3 wn=inverseTransformDirection(normal,viewMatrix);
          float nearestCar=dp.x<2.6?0.:5.5;
          float room=(1.-smoothstep(1.48,1.76,abs(dp.x-nearestCar)))*(1.-smoothstep(8.95,9.30,abs(dp.z)))*(1.-smoothstep(2.62,2.81,dp.y));
          float nearFlag=1.-step(2.0,nearestCar);
          vec3 winD=vec3(nearestCar+mix(-.93,.93,nearFlag),2.49,-2.68)-dp;
          vec3 exitD=vec3(nearestCar+mix(.93,-.93,nearFlag),2.49,5.30)-dp;
          vec3 endD=vec3(nearestCar-.93,2.50,-8.0)-dp;
          vec3 sideD=vec3(dp.x<2.?-3.78:9.55,4.52,floor((dp.z+27.+3.10)/6.20)*6.20-27.)-dp;
          float sideFace=max(0.,dot(wn,normalize(sideD)));
          float aroundWindow=(.16+.94*max(0.,dot(wn,normalize(winD))))/(1.+dot(winD,winD)*.70);
          float aroundExit=(.19+.93*max(0.,dot(wn,normalize(exitD))))/(1.+dot(exitD,exitD)*.51);
          float aroundEnd=(.09+.92*max(0.,dot(wn,normalize(endD))))/(1.+dot(endD,endD)*1.12);
          float sideLight=(.09+1.6*sideFace)/(1.+dot(sideD,sideD)*.23);
          float sideZone=.30+.70*smoothstep(-.4,.72,cos((dp.z+2.7)*.51));
          vec3 fixedLamps=mix(vec3(1.75,1.36,.74),vec3(.43,.69,.70),nearFlag)*aroundWindow
            +mix(vec3(.55,.79,.80),vec3(1.85,1.20,.54),nearFlag)*aroundExit
            +vec3(.18,.26,.33)*aroundEnd;
          vec3 nightAmbient=mix(vec3(.40,.48,.51),vec3(.085,.132,.134),room);
          outgoingLight=outgoingLight*nightAmbient+handheldLight*(vec3(1.)-nightAmbient)*.48;
          outgoingLight+=diffuseColor.rgb*(fixedLamps*room+vec3(1.18,1.06,.83)*sideLight*sideZone*(1.-room));
          ${wet>0?`
          if(wn.y>.76){
            vec3 refl=reflect(normalize(dp-cameraPosition),wn);
            vec3 hit=dp+refl*(mix(4.72,2.50,room)-dp.y)/max(.035,refl.y);
            float stripeX=mix(dp.x<2.?-3.83:9.55,nearestCar+sign(hit.x-nearestCar)*.93,room);
            float fall=abs(hit.x-stripeX);
            float bar=1.-smoothstep(.045,.23,fall);
            float shine=.25*bar+.10*exp(-fall*2.7);
            float windowStrip=(1.-smoothstep(.85,1.18,abs(hit.z+2.68)))*(1.-smoothstep(.15,.55,abs(hit.x-nearestCar-mix(-.93,.93,nearFlag))));
            float exitStrip=(1.-smoothstep(.85,1.18,abs(hit.z-5.3)))*(1.-smoothstep(.15,.55,abs(hit.x-nearestCar-mix(.93,-.93,nearFlag))));
            float lamps=room>.5?max(windowStrip,exitStrip):sideZone*smoothstep(.05,.4,cos((hit.z+25.)*1.013)-.1);
            float sweep=.55+.45*sin(dp.x*17.+dp.z*.4+1.2*sin(dp.z*1.8));
            outgoingLight+=vec3(.74,.82,.77)*shine*lamps*sweep*${wet.toFixed(2)}*smoothstep(.1,.42,refl.y);
          }`:""}
        `;
        const out=shader.fragmentShader.includes("#include <opaque_fragment>")?"#include <opaque_fragment>":"#include <output_fragment>";
        shader.fragmentShader=shader.fragmentShader.replace(out,patch+out);
      };
      return material;
    }
    const matte = color => litMaterial(new T.MeshLambertMaterial({color}));
    const glow = color => new T.MeshBasicMaterial({color});
    function paint(base,type,shiny,source,repeat=1,reflect=0,wet=0) {
      const map=photo(source)||surface(base,type);
      map.wrapS=map.wrapT=T.RepeatWrapping;
      const m=new T.MeshPhongMaterial({map,specular:shiny?0x727d7b:0x252c2b,shininess:shiny?65:14});
      m.userData.surfaceTone=source;
      if(reflect>0){m.envMap=probe;m.combine=T.MixOperation;m.reflectivity=reflect;}
      if(type==="seat"||type==="concrete"||type==="floor"){m.bumpMap=map;m.bumpScale=type==="seat"?.0011:.0017;}
      return litMaterial(m,repeat,wet);
    }
    const mat = {
      body:paint("#868f8e", "alloy", true,"steel",1.20,.36), panel:paint("#9b9d92", "alloy", false,"paint",1.1,.07),
      aluminum:paint("#8b9394", "alloy", true,"steel",1.6,.24), brightMetal:litMaterial(new T.MeshPhongMaterial({color:0xa4a8a2,specular:0xaec3c7,shininess:80,envMap:probe,combine:T.MixOperation,reflectivity:.59})),
      rubber:matte(0x242c2d), deep:matte(0x151d22), seal:matte(0x323e40), cool:matte(0x576564),
      blue:matte(0x304756), blueAccent:matte(0x416878), floor:paint("#62655d","floor",false,"floor",1.21,.06,.75),
      bench:paint("#354d5e","seat",false,"cloth",3.25), rail:paint("#aa813d","alloy",true,"rail",1.5,.18), stripe:matte(0xb39455),
      concrete:paint("#737676","concrete",false,"concrete",.58,.04,1.05), brick:paint("#505e61","concrete",false,"wall",.69),
      truss:matte(0x48545a), darkSteel:matte(0x303b40), ballast:paint("#515253","rock",false,"ballast",1.60),
      tactile:paint("#bca66c","floor",false,"tactile",2), white:matte(0xc8cac0),
      whiteLight:glow(0xe2eee6), yellowLight:glow(0xdac99b), dimLight:glow(0x737e79),
      red:glow(0xab4f43), aqua:glow(0x8ac7c2), nightGlass:matte(0x2f434a),
      bag:matte(0x242d32), cleanVest:matte(0x80596a), darkWood:matte(0x665848)
    };

    const unit = new T.BoxGeometry(1,1,1);
    const cylinder = new T.CylinderGeometry(1,1,1,10);
    const ring = new T.TorusGeometry(0.10,0.014,6,14);
    // Scale a rounded unit shell into cushions, molded plastics, handles and
    // diffuser lenses. The sides meet the corners with continuous normals.
    function roundedBlock(radius,divisions) {
      const geo=new T.BoxGeometry(1,1,1,divisions,divisions,divisions);
      const pos=geo.attributes.position,norm=geo.attributes.normal,edge=.5-radius;
      const p=new T.Vector3(),q=new T.Vector3(),n=new T.Vector3();
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i);
        q.set(Math.max(-edge,Math.min(edge,p.x)),Math.max(-edge,Math.min(edge,p.y)),Math.max(-edge,Math.min(edge,p.z)));
        n.subVectors(p,q).normalize();
        p.copy(q).addScaledVector(n,radius);
        pos.setXYZ(i,p.x,p.y,p.z);norm.setXYZ(i,n.x,n.y,n.z);
      }
      return geo;
    }
    const cushion=roundedBlock(.26,4),molded=roundedBlock(.18,3);
    const lampLens=roundedBlock(.22,3);
    function roundedContour(path,left,bottom,right,top,r){
      path.moveTo(left+r,bottom);path.lineTo(right-r,bottom);path.quadraticCurveTo(right,bottom,right,bottom+r);
      path.lineTo(right,top-r);path.quadraticCurveTo(right,top,right-r,top);
      path.lineTo(left+r,top);path.quadraticCurveTo(left,top,left,top-r);
      path.lineTo(left,bottom+r);path.quadraticCurveTo(left,bottom,left+r,bottom);
      return path;
    }
    function windowGasket(margin,radius) {
      const frame=roundedContour(new T.Shape(),-.5,-.5,.5,.5,radius*.57);
      frame.holes.push(roundedContour(new T.Path(),-.5+margin,-.5+margin*1.50,.5-margin,.5-margin*1.50,radius));
      const geo=new T.ExtrudeGeometry(frame,{depth:1,bevelEnabled:false,curveSegments:4});
      geo.translate(0,0,-.5);
      return geo;
    }
    const gasket=windowGasket(.023,.055),retainer=windowGasket(.011,.042);
    const windowRubber=paint("#222c2d","rubber",false,"rubber",2.0,.07);
    const thread=matte(0x677a7c),headcloth=matte(0x696b60);
    const sleeve=matte(0x485754);
    const palePlastic=litMaterial(new T.MeshPhongMaterial({color:0xb6b8a9,specular:0x7f857c,shininess:27,envMap:probe,combine:T.MixOperation,reflectivity:.09}));
    const groups = new Map(),movingDoor=[];
    let activeLeaf=0,doorAmount=0;
    const transform = new T.Object3D();
    // Keep repeated furniture, fittings and architecture to one draw per material/shape.
    function addShape(geo, material, x,y,z, sx,sy,sz, rx=0,ry=0,rz=0) {
      const key = geo.uuid + material.uuid + (interior?"car":"station");
      if (!groups.has(key)) groups.set(key, {geo, material, parent:interior?root:station, matrices:[]});
      transform.position.set(x,y,z);
      transform.rotation.set(rx,ry,rz);
      transform.scale.set(sx,sy,sz);
      transform.updateMatrix();
      const batch=groups.get(key),matrix=transform.matrix.clone();
      if(activeLeaf)movingDoor.push({batch,index:batch.matrices.length,closed:matrix.clone(),leaf:activeLeaf});
      batch.matrices.push(matrix);
    }
    function box(x,y,z,w,h,d,m,rx=0,ry=0,rz=0) { addShape(unit,m,x,y,z,w,h,d,rx,ry,rz); }
    function round(x,y,z,r,h,m,rx=0,ry=0,rz=0) { addShape(cylinder,m,x,y,z,r,h,r,rx,ry,rz); }
    const up = new T.Vector3(0,1,0);
    function rod(x1,y1,z1,x2,y2,z2,r,m) {
      const v = new T.Vector3(x2-x1,y2-y1,z2-z1);
      const len = v.length();
      const rot = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()));
      round((x1+x2)/2,(y1+y2)/2,(z1+z2)/2,r,len,m,rot.x,rot.y,rot.z);
    }
    function individual(geometry,material,x,y,z,ry=0) {
      const mesh = new T.Mesh(geometry,material);
      mesh.position.set(x,y,z);
      mesh.rotation.y = ry;
      (interior?root:station).add(mesh);
      return mesh;
    }
    function sign({bg,fg,title,detail,accent}) {
      const map=canvasTexture(768,192,c=>{
        c.fillStyle=bg;c.fillRect(0,0,768,192);
        c.fillStyle=accent || fg;c.fillRect(0,0,12,192);
        c.fillStyle=fg;c.font='bold 73px "Malgun Gothic","Microsoft YaHei",sans-serif';
        c.textBaseline="alphabetic";c.fillText(title,32,97,704);
        c.font='27px "Microsoft YaHei",sans-serif';c.fillText(detail,36,151,692);
        c.fillStyle="rgba(210,223,218,.35)";c.fillRect(32,166,690,2);
      });
      return new T.MeshBasicMaterial({map,side:T.DoubleSide});
    }
    function plaque(x,y,z,w,h,angle,material) {
      return individual(new T.PlaneGeometry(w,h),material,x,y,z,angle);
    }
    const signs = {
      depot:sign({bg:"#34454b",fg:"#e1e4d7",title:"한영역",detail:"HANYEONG   /   汉营站",accent:"#8fa5a2"}),
      exit:sign({bg:"#314b40",fg:"#f3eed8",title:"나가는 곳   →",detail:"WAY OUT     /     出站通道",accent:"#ddc17e"}),
      bridge:sign({bg:"#27383b",fg:"#eee9d9",title:"연결 통로",detail:"FOOTBRIDGE    /    站台连廊",accent:"#d4af64"}),
      car1:sign({bg:"#cecfc2",fg:"#35413e",title:"부산행　BUSAN",detail:"06:12    汉营 → 釜山   /   04",accent:"#526d75"}),
      car2:sign({bg:"#c5c6b8",fg:"#394640",title:"04    한영선",detail:"HANYEONG LINE      ·      0412",accent:"#6f8372"}),
      map:sign({bg:"#b9c1b9",fg:"#385056",title:"● ━ ● ━ ● ━ ●",detail:"한 영       서 원       진 남       종 점",accent:"#608583"}),
      platform:sign({bg:"#293b42",fg:"#e5e9d8",title:"02   승강장",detail:"PLATFORM 02     /     对侧站台",accent:"#d4ad61"})
    };

    const pane = new T.PlaneGeometry(1,1);
    const glass = new T.MeshPhongMaterial({color:0x283c42,transparent:true,opacity:.18,shininess:75,specular:0x798684,depthWrite:false,side:T.DoubleSide,envMap:probe,combine:T.MixOperation,reflectivity:.89});
    glass.onBeforeCompile=shader=>{
      const out=shader.fragmentShader.includes("#include <opaque_fragment>")?"#include <opaque_fragment>":"#include <output_fragment>";
      shader.fragmentShader=shader.fragmentShader.replace(out,"diffuseColor.a*=.54+.98*pow(1.-abs(dot(normalize(vViewPosition),normal)),2.0);\n"+out);
    };
    const windowMap=canvasTexture(512,256,(c,w,h)=>{
      // Transparent centre; irregular beads and a residue at the perimeter catch the practical light.
      const gradient=c.createLinearGradient(0,0,0,h);
      gradient.addColorStop(0,"rgba(202,214,207,.30)");gradient.addColorStop(.24,"rgba(190,207,204,.05)");
      gradient.addColorStop(.78,"rgba(197,218,220,.02)");gradient.addColorStop(1,"rgba(191,203,191,.25)");
      c.fillStyle=gradient;c.fillRect(0,0,w,h);
      for(let i=0;i<160;i++){
        const x=random()*w,y=(random()>.5?0:h)+(random()-.5)*35,s=.4+random()*.7;
        c.fillStyle="rgba(178,198,193,.22)";c.fillRect(x,y,s,s*1.6);
      }
      for(let i=0;i<9;i++){
        c.fillStyle="rgba(176,193,189,.08)";c.fillRect(random()*w,random()*h,.7,random()*26+4);
      }
    });
    const sheen = new T.MeshBasicMaterial({map:windowMap,transparent:true,opacity:.28,depthWrite:false,side:T.DoubleSide});
    const condensate=canvasTexture(384,192,(c,w,h)=>{
      const mist=c.createRadialGradient(w*.50,h*.48,h*.20,w*.50,h*.48,w*.59);
      mist.addColorStop(0,"rgba(177,190,181,.02)");mist.addColorStop(.58,"rgba(178,190,185,.09)");
      mist.addColorStop(1,"rgba(179,194,185,.40)");c.fillStyle=mist;c.fillRect(0,0,w,h);
      // Wide soft blooms from condensation and the arcing path of a cloth. Individual
      // droplets live near the edges, leaving the observer and route marker legible.
      for(let i=0;i<28;i++){
        const x=random()*w,y=random()*h;
        if(Math.abs(x-w*.5)<w*.23&&Math.abs(y-h*.52)<h*.23)continue;
        const radius=13+random()*34,g=c.createRadialGradient(x,y,0,x,y,radius);
        g.addColorStop(0,"rgba(180,198,193,.115)");g.addColorStop(1,"rgba(148,176,168,0)");
        c.fillStyle=g;c.fillRect(x-radius,y-radius,radius*2,radius*2);
      }
      for(let i=0;i<22;i++){
        const x=random()*w;const y=random()*h*.18;
        c.strokeStyle="rgba(167,196,185,.19)";c.lineWidth=.6;
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-.8,y+9,x+.4,y+12+random()*18);c.stroke();
      }
      c.globalCompositeOperation="destination-out";
      c.lineCap="round";
      for(let i=0;i<32;i++){
        c.strokeStyle="rgba(0,0,0,"+(.08+random()*.16)+")";
        c.lineWidth=random()*16+2;
        c.beginPath();c.moveTo(40,102+i*.4);c.quadraticCurveTo(150,19+i,245,65+i*.8);c.stroke();
      }
      c.globalCompositeOperation="source-over";
      // The glass is sheltered. Water collects under the seal and only a few
      // heavy drops find their way down the pane beside the cleared eyeline.
      for(let i=0;i<126;i++){
        const left=i%3!==0, u=random()**1.8*.20;
        const x=(left?u:1-u)*w,y=random()**1.45*h,rad=.45+random()**3*1.35;
        c.fillStyle="rgba(38,59,61,.38)";
        c.beginPath();c.ellipse(x,y,rad,rad*1.34,.14,0,Math.PI*2);c.fill();
        c.fillStyle="rgba(211,227,217,.68)";c.fillRect(x-rad*.56,y-rad*.69,rad*.66,rad*.52);
        if(i%16===0){c.strokeStyle="rgba(205,225,222,.26)";c.lineWidth=.65;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+2,y-9,x-3,y-17,x-.7,y-31);c.stroke();}
      }
    });
    const localCondensation = new T.MeshBasicMaterial({map:condensate,depthWrite:false,transparent:true,opacity:.53,side:T.DoubleSide});
    const signAngle = Math.PI / 2;
    const softShadow=canvasTexture(96,96,(c,w,h)=>{
      const g=c.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);
      g.addColorStop(0,"rgba(9,15,19,.78)");g.addColorStop(.52,"rgba(10,16,19,.58)");
      g.addColorStop(.78,"rgba(10,15,19,.22)");g.addColorStop(1,"rgba(10,16,19,0)");
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const ao=new T.MeshBasicMaterial({map:softShadow,transparent:true,opacity:.86,depthWrite:false});
    function shadow(x,z,width,depth,y=.022) {
      addShape(pane,ao,x,y,z,width,depth,1,-Math.PI/2,0,0);
    }
    const ribbed=canvasTexture(128,128,(c,w,h)=>{
      c.fillStyle="#8b8b7b";c.fillRect(0,0,w,h);
      for(let y=0;y<128;y+=4){c.fillStyle="#333d40";c.fillRect(0,y,w,1);c.fillStyle="#737771";c.fillRect(0,y+1,w,1);}
    });
    const grille=litMaterial(new T.MeshPhongMaterial({map:ribbed,specular:0x777d70,shininess:47}));
    function carriageDoor() {
      const x=-1.582,cz=5.81,half=1.285;
      box(x-.012,.010,cz,.24,.05,half*2.15,mat.aluminum);
      for(const s of [-1,1]){
        activeLeaf=s;
        const z=cz+s*half/2;
        box(x,.49,z,.12,.98,half-.007,mat.body);
        box(x,2.117,z,.12,.225,half-.007,mat.body);
        for(const e of [-1,1])box(x,1.49,z+e*(half/2-.100),.12,1.035,.199,mat.body);
        addShape(gasket,windowRubber,x,1.50,z,half-.30,1.105,.140,0,signAngle,0);
        addShape(retainer,mat.aluminum,x+.071,1.50,z,half-.30,1.105,.010,0,signAngle,0);
        addShape(pane,glass,x,1.49,z,half-.33,1.08,1,0,signAngle,0);
        addShape(pane,sheen,x+.009,1.49,z,half-.33,1.08,1,0,signAngle,0);
        box(x,.97,z-s*(half/2-.018),.134,1.95,.035,windowRubber);
        box(x-.064,.51,z,.015,.115,half-.043,mat.blueAccent);
        box(x+.065,.25,z,.012,.16,half-.045,mat.aluminum);
        addShape(molded,mat.rubber,x+.070,1.067,z-s*.455,.030,.180,.052);
        for(const k of [-1,1])round(x+.069,.065,z+k*.49,.011,.014,mat.rubber,0,0,Math.PI/2);
        activeLeaf=0;
      }
      box(x+.034,2.265,cz,.27,.12,2.67,mat.seal);
      box(x+.17,2.266,cz,.018,.048,.22,mat.yellowLight);
    }

    function bench(x,side,z,len) {
      addShape(molded,mat.darkSteel,x+side*1.18,.345,z,.38,.15,len-.07);
      rod(x+side*.96,.355,z-len*.45,x+side*.96,.355,z+len*.45,.023,mat.brightMetal);
      const count=Math.max(2,Math.round(len/.54)),pitch=len/count;
      for(let j=0;j<count;j++){
        const pos=z-len/2+pitch*(j+.5);
        // Individual molded pans and wrapped cushions leave a shallow crevice
        // between seats. The seam follows the curved front nose.
        addShape(molded,mat.seal,x+side*1.072,.452,pos,.60,.115,pitch-.012);
        addShape(cushion,mat.bench,x+side*1.06,.535,pos,.565,.163,pitch-.023,0,0,side*.025);
        addShape(molded,mat.seal,x+side*1.34,.836,pos,.15,.73,pitch-.024,0,0,-side*.135);
        addShape(cushion,mat.bench,x+side*1.275,.839,pos,.14,.67,pitch-.040,0,0,-side*.15);
        addShape(molded,mat.blue,x+side*1.323,1.16,pos,.139,.108,pitch-.052,0,0,-side*.11);
        // Fine piping at the ends of the pad; keep the central sitting surface clear.
        for(const s of [-1,1]){
          const seamZ=pos+s*(pitch*.5-.050);
          rod(x+side*.837,.569,seamZ,x+side*1.199,.566,seamZ,.0035,thread);
          rod(x+side*1.173,.58,seamZ,x+side*1.257,1.106,seamZ,.0037,thread);
        }
        if(j%2===0){
          rod(x+side*1.15,.06,pos,x+side*1.15,.38,pos,.036,mat.aluminum);
          addShape(molded,mat.rubber,x+side*1.15,.029,pos,.165,.044,.14);
        }
        shadow(x+side*1.07,pos,1.18,pitch*2.35);
      }
      for(const end of [-1,1]){
        const pos=z+end*(len/2+.011);
        rod(x+side*.78,.39,pos,x+side*.78,.749,pos,.021,mat.brightMetal);
        rod(x+side*.78,.749,pos,x+side*.84,.797,pos,.021,mat.brightMetal);
        rod(x+side*.84,.797,pos,x+side*1.31,.797,pos,.021,mat.brightMetal);
        addShape(molded,palePlastic,x+side*1.02,.802,pos,.36,.065,.060);
      }
    }
    const edges=[-8.94,-6.27,-4.47,-1.45,1.35,4.52,7.10,8.94];
    function buildCar(x,number) {
      const near=number===1;
      box(x,-.088,0,3.04,.17,18.16,mat.floor);
      box(x,-.35,0,2.88,.37,17.90,mat.darkSteel);
      box(x,2.67,0,3.1,.18,18.10,mat.aluminum);
      box(x,2.57,0,2.70,.07,17.95,mat.panel);
      for(const end of [-1,1]){
        const wz=end*9.02;
        box(x,1.27,wz,3.01,2.55,.09,mat.panel);
        box(x,1.10,wz-end*.058,.83,2.14,.03,mat.rubber);
        box(x,1.10,wz-end*.080,.77,2.07,.025,mat.aluminum);
        box(x,1.54,wz-end*.099,.54,.79,.015,mat.nightGlass);
        box(x+.30,1.03,wz-end*.124,.043,.19,.04,mat.brightMetal);
        box(x,-.39,wz+end*.13,2.83,.24,.31,mat.rubber);
        for(const s of [-1,1]){
          box(x+s*1.14,.57,wz+end*.06,.15,.07,.07,mat.red);
          for(const d of [5.9,7.1])round(x+s*1.04,-.48,end*d,.34,.16,mat.deep,0,0,Math.PI/2);
        }
      }
      for(const side of [-1,1]){
        const wx=x+side*1.52;
        const inward=wx-side*.064;
        for(let i=0;i<edges.length-1;i++){
          const low=edges[i],hi=edges[i+1],len=hi-low,z=(low+hi)/2;
          const opening=(near&&side===-1&&i===5)||(!near&&side===1&&i===2);
          box(wx,2.42,z,.1,.33,len,mat.panel);
          box(wx+side*.06,2.49,z,.037,.13,len,mat.body);
          box(wx,2.23,z,.12,.07,len,mat.rubber);
          if(opening){
            box(wx,-.003,z,.28,.035,len,mat.tactile);
            for(const end of [low,hi]){
              box(wx,.99,end,.14,2.03,.057,mat.stripe);
              box(wx+side*.05,1.24,end,.07,2.42,.09,mat.body);
            }
            if(near)carriageDoor();
            continue;
          }
          box(wx,.42,z,.11,.84,len,mat.panel);
          box(wx,.86,z,.13,.10,len,mat.rubber);
          box(wx,.932,z,.147,.044,len,mat.brightMetal);
          box(wx+side*.068,.51,z,.026,.13,len,near?mat.blueAccent:mat.cool);
          for(const y of [.15,.20,.25]){
            box(wx+side*.063,y,z,.022,.021,len,mat.brightMetal);
          }
          box(wx,1.55,low,.13,1.34,.095,mat.rubber);
          box(inward,1.56,low,.034,1.28,.036,mat.aluminum);
          addShape(pane,glass,wx,1.566,z,len-.12,1.29,1,0,-side*signAngle,0);
          addShape(pane,sheen,wx-side*.011,1.566,z,len-.12,1.28,1,0,-side*signAngle,0);
          const clearNearWindow=near&&side===1&&i===2;
          const clearFarWindow=!near&&i===2;
          if(!clearNearWindow&&!clearFarWindow && len>1.65)bench(x,side,z,len-.28);
          addShape(gasket,windowRubber,wx,1.56,z,len-.076,1.32,.141,0,signAngle,0);
          addShape(retainer,mat.aluminum,inward-side*.015,1.56,z,len-.076,1.32,.017,0,signAngle,0);
          for(const zz of [low+.10,hi-.10]){
            round(inward-side*.05,.87,zz,.010,.009,mat.aluminum,0,0,Math.PI/2);
          }
          if(i%2===0){
            rod(x+side*.80,.03,low+.09,x+side*.80,2.56,low+.09,.018,mat.brightMetal);
            round(x+side*.8,.037,low+.09,.052,.04,mat.aluminum);
            round(x+side*.8,1.11,low+.09,.022,.47,sleeve);
          }
        }
        box(x+side*.92,2.27,0,.026,.032,17.45,mat.brightMetal);
        for(let z=-8.28;z<=8.4;z+=.92){
          const px=x+side*.92;
          box(px,2.19,z,.037,.14,.032,mat.darkWood);
          box(px,2.103,z,.043,.033,.040,mat.aluminum);
          addShape(ring,palePlastic,px,2.004,z,.82,.92,.78,.024*Math.sin(z*1.57),Math.PI*.5,0);
        }
        for(let z=-8;z<=8;z+=2.66){
          addShape(molded,mat.aluminum,x+side*.93,2.515,z,.245,.112,2.22);
          const windowBay=Math.abs(z+2.68)<.1&&side===(near?1:-1);
          const exitBay=Math.abs(z-5.30)<.1&&side===(near?-1:1);
          const rearBay=Math.abs(z+8)<.1&&side===-1;
          const lamp=windowBay?(near?mat.whiteLight:mat.yellowLight):exitBay?(near?mat.yellowLight:mat.whiteLight):rearBay?mat.dimLight:sleeve;
          addShape(lampLens,lamp,x+side*.93,2.464,z,.145,.041,2.10);
          for(const pos of [z-.96,z+.96])box(x+side*.93,2.455,pos,.159,.036,.023,mat.aluminum);
          for(let off=-.39;off<=.42;off+=.14){
            box(x+side*.55,2.528,z+off,.16,.022,.028,mat.cool);
          }
        }
        // Open luggage racks cast a distinct double line above the windows.
        // Interrupt them at the doors so the exit reads differently from a seat bay.
        for(const [a,b] of [[-8.73,-6.42],[-6.05,-4.64],[-4.34,-1.62],[-1.31,1.20],[1.49,4.35],[7.25,8.77]]){
          const nearSide=near&&side===1&&a===-4.34;
          const y=nearSide?2.206:2.175;
          for(let k=0;k<4;k++){
            const reach=1.48-k*.121;
            rod(x+side*reach,y,a,x+side*reach,y,b,k===3?.021:.011,mat.brightMetal);
          }
          for(const zz of [a+.04,b-.04]){
            rod(x+side*1.44,y+.23,zz,x+side*1.105,y,zz,.016,mat.aluminum);
            rod(x+side*1.44,y,zz,x+side*1.105,y,zz,.019,mat.aluminum);
            addShape(molded,mat.seal,x+side*1.445,y+.22,zz,.035,.092,.063);
          }
        }
        // Curved coves join the high wall and shallow roof, with an air return at each end.
        addShape(molded,mat.panel,x+side*1.31,2.49,0,.37,.11,17.92,0,0,side*.37);
        for(const zz of [-7.72,7.69]){
          box(x+side*.37,2.515,zz,.47,.050,1.12,mat.rubber);
          box(x+side*.37,2.482,zz,.434,.022,1.07,grille);
        }
        plaque(inward-side*.023,2.413,1.5,1.24,.24,-side*signAngle,signs.map);
      }
      plaque(x,2.29,-8.948,.94,.25,0,near?signs.car1:signs.car2);
      for(let z=-8.28;z<=8.5;z+=2.06)box(x,.003,z,2.81,.004,.014,mat.seal);
      for(let z=-7.65;z<=7.9;z+=2.9)box(x,2.528,z,1.44,.022,.027,mat.cool);
      // Stamped access panel, speaker and narrow safety rail on the end wall.
      for(const end of [-1,1]){
        const zz=end*8.944;
        addShape(molded,mat.cool,x-.98,1.52,zz,.48,.72,.034);
        box(x-.98,1.51,zz-end*.023,.43,.65,.021,mat.panel);
        for(const d of [-.16,.16])round(x-.98+d,1.80,zz-end*.041,.010,.01,mat.brightMetal,Math.PI/2,0,0);
        box(x+.88,1.70,zz,.49,.30,.055,grille);
        rod(x+.54,.89,zz-end*.081,x+1.24,.89,zz-end*.081,.024,mat.brightMetal);
        box(x,2.45,zz,.56,.11,.058,mat.seal);
        box(x,2.447,zz-end*.031,.43,.032,.017,mat.yellowLight);
      }
    }
    buildCar(0,1);
    interior=false;buildCar(5.5,2);interior=true;
    // Items left by the night shift: a folded commuter paper and a small case on the rack.
    const caseLeather=litMaterial(new T.MeshPhongMaterial({color:0x55403a,specular:0x454239,shininess:12}));
    addShape(cushion,caseLeather,-1.28,2.37,2.53,.32,.32,.61);
    for(const z of [2.35,2.71])addShape(molded,mat.darkWood,-1.28,2.38,z,.326,.33,.041);
    for(const end of [-1,1])rod(-1.28,2.50,2.53+end*.092,-1.28,2.57,2.53+end*.092,.011,mat.darkWood);
    rod(-1.28,2.57,2.44,-1.28,2.57,2.62,.011,mat.darkWood);
    const paperAtlas=canvasTexture(256,256,(c,w,h)=>{
      c.fillStyle="#c1bba4";c.fillRect(0,0,w,h);c.fillStyle="#464840";c.fillRect(12,10,218,8);
      c.font='bold 22px "Malgun Gothic",sans-serif';c.fillText("야간 소식",13,47);
      for(let col=0;col<3;col++)for(let row=0;row<28;row++){
        c.fillStyle=random()>.5?"#6e7061":"#858577";
        c.fillRect(12+col*80,57+row*6,39+random()*30,1.7);
      }
    });
    const news=litMaterial(new T.MeshLambertMaterial({map:paperAtlas}));
    addShape(molded,news,1.052,.634,2.82,.31,.017,.41,.019,-.28,0);
    // A night-shift worker's canvas bag sags into the seat. Both straps pass
    // under the bag and pull its top up towards the two carrying handles.
    const bagWeave=canvasTexture(384,256,(c,w,h)=>{
      c.fillStyle="#a17f64";c.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=2){c.fillStyle=y%4?"rgba(183,153,126,.36)":"rgba(62,51,43,.18)";c.fillRect(0,y,w,1);}
      for(let x=0;x<w;x+=3){c.fillStyle=x%6?"rgba(69,61,51,.18)":"rgba(204,179,148,.22)";c.fillRect(x,0,1,h);}
      for(let i=0;i<80;i++){const x=random()*w,y=random()*h;c.strokeStyle=i%4?"rgba(85,67,55,.14)":"rgba(213,190,154,.29)";c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+7,y-1,x+13,y+1);c.stroke();}
    });
    const canvasBag=litMaterial(new T.MeshPhongMaterial({map:bagWeave,shininess:8,specular:0x28251f,emissive:0x191510}));
    const oxblood=litMaterial(new T.MeshPhongMaterial({color:0x993f32,shininess:25,specular:0x604841}));
    const webbing=litMaterial(new T.MeshPhongMaterial({color:0xb68b60,shininess:8,specular:0x25231c}));
    function holdallGeometry(){
      const positions=[],indices=[],uv=[],n=24;
      const outline=[[-.42,.45],[-.395,.81],[-.335,.98],[-.19,1],[0,.94],[.17,1.01],[.32,.95],[.395,.77],[.42,.37]];
      for(const [j,[z,r]] of outline.entries())for(let i=0;i<=n;i++){
        const t=i/n*Math.PI*2,cs=Math.cos(t),sn=Math.sin(t),sag=.016*Math.cos(t*3+z*11);
        positions.push(Math.sign(cs)*Math.pow(Math.abs(cs),.79)*(.20+sag)*r,Math.sign(sn)*Math.pow(Math.abs(sn),.74)*.203*r+.018*Math.cos(z*5),z);
        uv.push(i/n*2,j/(outline.length-1)*1.5);
        if(i<n&&j<outline.length-1){const a=j*(n+1)+i,b=a+n+1;indices.push(a,a+1,b,a+1,b+1,b);}
      }
      for(const row of [0,outline.length-1]){
        const centre=positions.length/3,start=row*(n+1);positions.push(0,.01,outline[row][0]);uv.push(.5,.5);
        for(let i=0;i<n;i++){if(row===0)indices.push(centre,start+i+1,start+i);else indices.push(centre,start+i,start+i+1);}
      }
      const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();return geo;
    }
    const bx=-1.03,bz=1.89;
    addShape(holdallGeometry(),canvasBag,bx,.82,bz,1,1,1);
    for(const s of [-1,1]){
      const z=bz+s*.192;
      addShape(molded,webbing,bx+.198,.819,z,.018,.30,.043,0,0,.045);
      addShape(molded,webbing,bx-.195,.822,z,.019,.29,.043,0,0,-.045);
      for(const dx of [-.167,.167]){
        rod(bx+dx,.963,z,bx+dx*.61,1.07,bz+s*.14,.018,webbing);
        rod(bx+dx*.61,1.07,bz+s*.14,bx+dx*.62,1.07,bz,.017,caseLeather);
      }
      addShape(molded,mat.brightMetal,bx+.203,.925,z,.016,.045,.054);
    }
    rod(bx,1.034,bz-.31,bx,1.028,bz+.34,.008,mat.brightMetal);
    rod(bx+.03,1.024,bz+.27,bx+.077,.997,bz+.32,.007,mat.rail);
    rod(bx+.174,1.02,bz+.175,bx+.207,.938,bz+.215,.004,thread);
    addShape(molded,mat.white,bx+.211,.887,bz+.221,.008,.102,.069,.17,.08,.08);
    for(const y of [.873,.888,.909])box(bx+.218,y,bz+.221,.002,.003,.045,mat.cool,.17,.08,.08);
    const dotDisplay=canvasTexture(768,110,(c,w,h)=>{
      const source=document.createElement("canvas");source.width=130;source.height=18;
      const ctx=source.getContext("2d");ctx.font='bold 14px "Malgun Gothic",sans-serif';ctx.fillStyle="white";ctx.fillText("운행 종료   23:17",4,14);
      const pixels=ctx.getImageData(0,0,130,18).data;c.fillStyle="#151c19";c.fillRect(0,0,w,h);
      for(let j=0;j<18;j++)for(let i=0;i<130;i++){
        c.fillStyle=pixels[(j*130+i)*4+3]>90?"#cf9657":"#30372e";
        c.fillRect(8+i*5.77,4+j*5.74,3.8,3.58);
      }
    });
    addShape(molded,mat.seal,0,2.335,8.919,1.64,.286,.088);
    plaque(0,2.335,8.867,1.52,.213,Math.PI,new T.MeshBasicMaterial({map:dotDisplay,color:0xdfd1af}));
    // Flush-mounted passenger intercom with a perforated handset cradle,
    // armoured return cord and service seals at the near window mullion.
    const phoneZ=-4.31;
    addShape(molded,mat.darkSteel,1.463,1.456,phoneZ,.117,.674,.318);
    addShape(molded,mat.aluminum,1.395,1.456,phoneZ,.024,.634,.293);
    const phoneFace=canvasTexture(256,512,(c,w,h)=>{
      c.fillStyle="#a5a9a0";c.fillRect(0,0,w,h);
      for(let i=0;i<1200;i++){c.fillStyle=i%2?"rgba(53,66,61,.10)":"rgba(229,234,216,.14)";c.fillRect(random()*w,random()*h,random()*17+1,.7);}
      c.fillStyle="#353d3c";c.fillRect(12,13,232,72);c.fillStyle="#e0e0cb";c.font='bold 30px "Malgun Gothic",sans-serif';c.fillText("승무원 통화",23,52,206);
      c.font='13px monospace';c.fillText("CREW INTERCOM   03C",23,74,210);
      for(let iy=0;iy<11;iy++)for(let ix=0;ix<10;ix++){const x=116+ix*10+iy%2*4,y=119+iy*9;c.fillStyle="#c2c7b9";c.fillRect(x,y+1,4,4);c.fillStyle="#343c3b";c.fillRect(x,y,4,3);}
      c.fillStyle="#464d48";c.font='16px monospace';c.fillText("0317",156,337);c.fillRect(111,375,117,1);c.fillRect(111,411,117,1);
      c.font='11px monospace';c.fillText("HANYEONG  RAIL",113,440);
    });
    plaque(1.379,1.456,phoneZ,.276,.599,-signAngle,litMaterial(new T.MeshPhongMaterial({map:phoneFace,shininess:28})));
    for(const dy of [-.265,.263])for(const dz of [-.113,.113])round(1.371,1.459+dy,phoneZ+dz,.008,.009,mat.darkSteel,0,0,signAngle);
    for(const y of [1.32,1.54])addShape(molded,mat.seal,1.341,y,phoneZ-.063,.079,.070,.108);
    addShape(cushion,oxblood,1.312,1.433,phoneZ-.065,.062,.243,.058,0,0,-.035);
    for(const y of [1.308,1.564])addShape(cushion,oxblood,1.299,y,phoneZ-.065,.112,.084,.085);
    for(let i=0;i<44;i++){
      const t=i/44,tn=(i+1)/44,w=t*Math.PI*12,wn=tn*Math.PI*12;
      const cord=(a,b)=>[1.33+.010*Math.cos(b),1.276-.19*Math.sin(Math.PI*a*.9),phoneZ-.065+.16*a+.011*Math.sin(b)];
      rod(...cord(t,w),...cord(tn,wn),.0044,mat.rubber);
    }
    round(1.371,1.542,phoneZ+.099,.012,.014,mat.aqua,0,0,signAngle);
    rod(1.454,1.80,phoneZ,1.454,2.258,phoneZ,.014,mat.aluminum);
    // A rain umbrella leans against the sill. The twist, uneven folded panels,
    // ferrule and hooked handle retain their silhouettes in a side-on view.
    const umbrella=new T.LatheGeometry([new T.Vector2(.014,0),new T.Vector2(.034,.12),new T.Vector2(.052,.40),new T.Vector2(.076,.65),new T.Vector2(.065,.70)],48);
    const verts=umbrella.attributes.position;
    for(let i=0;i<verts.count;i++){const x=verts.getX(i),y=verts.getY(i),z=verts.getZ(i),t=Math.atan2(z,x),q=.86+.19*Math.cos(t*8+y*2);
      verts.setXYZ(i,x*q,y+.014*Math.cos(t*8)*Math.max(0,(y-.53)/.17),z*q);}
    umbrella.computeVertexNormals();
    addShape(umbrella,oxblood,1.19,.075,-3.96,1,1,1,.20,0,-.16);
    rod(1.19,.046,-3.965,1.202,.14,-3.946,.010,mat.brightMetal);
    rod(1.295,.739,-3.826,1.32,.895,-3.79,.011,mat.brightMetal);
    const hook=[];for(let i=0;i<=10;i++){let t=Math.PI*i/10;hook.push([1.32+.045*(1-Math.cos(t)),.895+.044*Math.sin(t),-3.79]);}
    for(let i=1;i<hook.length;i++)rod(...hook[i-1],...hook[i],.016,mat.darkWood);
    round(1.267,.54,-3.865,.052,.034,mat.rubber,.20,0,-.16);
    const wetTrace=canvasTexture(384,192,(c,w,h)=>{
      for(let i=0;i<37;i++){const x=w*(.5+(random()-.5)*random()*.94),y=h*(.5+(random()-.5)*random()*.79),r=2+random()**2*20;
        c.fillStyle="rgba(11,26,27,.48)";c.beginPath();c.ellipse(x,y,r,r*.49,0,0,Math.PI*2);c.fill();
        c.strokeStyle="rgba(143,168,158,.38)";c.lineWidth=1.25;c.beginPath();c.ellipse(x,y,r,r*.49,0,Math.PI*.98,Math.PI*1.61);c.stroke();}
    });
    addShape(pane,new T.MeshBasicMaterial({map:wetTrace,transparent:true,opacity:.77,depthWrite:false}),1.17,.029,-3.91,.54,.32,1,-signAngle);
    // A convex rubber door edging, steel threshold and separate grab hardware above are tangible up close.
    plaque(1.49,1.565,-2.96,2.92,1.23,-signAngle,localCondensation);
    // Safety transfers sit on the near glass. This one covers the small distant
    // bridge sign from the starting eye point; parallax takes care of the reveal.
    const transfer=canvasTexture(512,144,(c,w,h)=>{
      c.fillStyle="#a6ada5";c.fillRect(0,0,w,h);
      c.fillStyle="#566265";c.fillRect(0,0,9,h);
      c.strokeStyle="#74807d";c.lineWidth=2;c.strokeRect(12,5,w-18,h-11);
      c.fillStyle="#354348";c.font='bold 48px "Malgun Gothic","Microsoft YaHei",sans-serif';
      c.fillText("기대지 마세요",34,71,w-62);
      c.font='23px sans-serif';c.fillText("PLEASE DO NOT LEAN ON GLASS",36,111,w-63);
      for(let i=0;i<200;i++){
        c.fillStyle="rgba(226,226,209,.30)";
        c.fillRect(random()*w,random()*h,random()*3+1,1);
      }
    });
    // Ink bonded to glass does not light up like an emissive placard under the torch.
    const transferInk=new T.MeshBasicMaterial({map:transfer,color:0x6a7472,side:T.DoubleSide});
    plaque(1.477,1.669,-3.738,.422,.123,-signAngle,transferInk);

    // Plastic-wrapped rice rolls in an open lunch tin left on the window ledge.
    const wrap=litMaterial(new T.MeshPhongMaterial({color:0xb8b3a5,shininess:85,specular:0x9ca9a6}));
    const nori=litMaterial(new T.MeshPhongMaterial({color:0x26392e,shininess:24}));
    addShape(molded,wrap,1.18,1.006,-2.62,.25,.056,.16);
    for(const n of [-1,1]){
      addShape(cushion,nori,1.17,1.047,-2.62+n*.038,.17,.062,.063);
      round(1.086,1.047,-2.62+n*.038,.025,.007,mat.panel,0,0,Math.PI/2);
    }
    const ticket=sign({bg:"#ddd0ac",fg:"#46554e",title:"승차권  BUSAN",detail:"06:12    04 CAR     12 A",accent:"#b86253"});
    const stub=plaque(1.17,1.043,-2.47,.16,.075,0,ticket);stub.rotation.x=-Math.PI*.49;stub.rotation.z=.17;
    interior=false;
    // The departure island and the far coach pass the player's window together.
    box(2.77,-.18,-10,2.38,.35,25,mat.concrete);
    box(1.69,.019,-10,.13,.022,25,mat.yellowLight);
    for(let n=0;n<12;n++)box(3.84,.92,-21+n*2.15,.038,1.8,.038,mat.rail);
    rod(3.84,1.81,-21,3.84,1.81,2.65,.025,mat.rail);
    function verticalLight(x,y,z,len,color) {
      box(x,y,z,0.21,.10,len,mat.darkSteel);
      box(x,y-.064,z,.13,.031,len-.12,color);
    }
    function floorGlow() {
      const tex=canvasTexture(128,128,(c,w,h)=>{
        const g=c.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);
        g.addColorStop(0,"rgba(205,226,217,.45)");g.addColorStop(.35,"rgba(194,216,215,.19)");
        g.addColorStop(1,"rgba(155,190,195,0)");c.fillStyle=g;c.fillRect(0,0,w,h);
      });
      return new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.38,depthWrite:false});
    }
    const spill=floorGlow();
    function lightPool(x,z,width,depth,y=0) {
      const m=individual(new T.PlaneGeometry(width,depth),spill,x,y+.017,z);
      m.rotation.x=-Math.PI/2;
    }
    for (const x of [-3.6,9.3]) for (const z of [-8,-2,4.5,10]) lightPool(x,z,2.9,5.6);
    for (const z of [-5,1.5,6.4]) lightPool(0,z,2.55,4);

    // The thin granular gap between cars makes it clear they occupy separate tracks.
    box(2,-.89,2,41,.3,81,mat.ballast);
    for(const cx of [0,5.5]){
      for(const s of [-1,1]){
        box(cx+s*.69,-.55,1,.072,.10,65,mat.brightMetal);
        box(cx+s*.69,-.62,1,.12,.04,65,mat.darkSteel);
      }
      for(let z=-31;z<=33;z+=.78)box(cx,-.69,z,2.16,.13,.18,mat.darkWood);
    }
    for(const side of [-1,1]){
      const px=side===-1?-3.83:9.55;
      const edgeX=side===-1?-1.66:7.23;
      const width=side===-1?4.4:4.7;
      box(px,-.34,1,width,.64,60,mat.concrete);
      box(edgeX,-.12,1,.09,.19,60,mat.cool);
      box(edgeX+side*.12,-.005,1,.11,.028,60,mat.white);
      box(edgeX+side*.39,.002,1,.28,.026,60,mat.tactile);
      // Embossed guide strips and slab joints.
      for(let n=0;n<3;n++)box(edgeX+side*(.29+n*.075),.024,1,.019,.016,60,mat.stripe);
      for(let z=-26;z<30;z+=2.41)box(px,.001,z,width-.08,.014,.025,mat.cool);
      for(let z=-25;z<=27;z+=6.2) {
        const pole=side===-1?-5.62:11.48;
        box(pole,2.59,z,.19,5.16,.22,mat.truss);
        box(pole,.60,z,.226,1.16,.258,mat.cool);
        box(pole,.12,z,.37,.22,.40,mat.darkSteel);
        box(pole,4.87,z,1.27,.14,.26,mat.truss);
        rod(pole,4.05,z,pole-side*1.29,5.14,z,.049,mat.truss);
        box(pole,5.20,z,5.2,.15,.11,mat.darkSteel);
        verticalLight(px,4.73,z,2.68,z<0?mat.whiteLight:mat.yellowLight);
        shadow(pole,z,.88,1.64,.030);
        if(z<4){
          // Service conduits against the outer wall, with clamps at each pier.
          for(let pipe=0;pipe<2;pipe++){
            rod(pole+side*.20,3.54+pipe*.095,z,pole+side*.20,3.54+pipe*.095,z+6.21,.025,mat.aluminum);
          }
          box(pole+side*.21,3.58,z,.09,.19,.075,mat.rubber);
          addShape(molded,mat.cool,pole+side*.03,1.75,z+.17,.20,.63,.36);
          box(pole-side*.074,1.74,z+.16,.018,.48,.28,grille);
        }
      }
      box(px,5.35,1,width+1,.13,60,mat.truss);
      for(let i=-1;i<=1;i++)box(px+i*1.57,5.21,1,.075,.11,60,mat.darkSteel);
      box(px+side*2.35,2.10,-8,.10,4.21,31,mat.brick);
      for(let z=-21;z<=5;z+=2.4){
        box(px+side*2.27,2.31,z,.07,.86,1.44,mat.nightGlass);
        box(px+side*2.21,2.31,z,.06,.05,1.46,mat.aluminum);
      }
    }
    // Boarding threshold, preserved as a clear route between the carriage and platform.
    box(-1.60,-.045,5.80,.44,.085,2.42,mat.aluminum);
    for(let i=0;i<5;i++)box(-1.77+i*.084,.004,5.81,.017,.007,2.35,mat.cool);
    plaque(-5.96,2.72,-2.3,3.5,.87,signAngle,signs.depot);
    plaque(11.82,2.78,-3.1,2.1,.52,-signAngle,signs.platform);
    // At the player's initial eye position this marker lies behind the cleaner.
    // A lateral step separates the two projections across both sets of windows.
    const stairGraphic=canvasTexture(512,144,(c,w,h)=>{
      c.fillStyle="#dec16b";c.fillRect(0,0,w,h);
      c.fillStyle="#283435";c.fillRect(8,8,w-16,h-16);
      c.strokeStyle="#f1ca68";c.lineWidth=7;c.lineJoin="round";
      c.beginPath();c.moveTo(24,111);c.lineTo(53,111);c.lineTo(53,92);
      c.lineTo(82,92);c.lineTo(82,73);c.lineTo(111,73);c.lineTo(111,54);
      c.lineTo(141,54);c.stroke();
      c.beginPath();c.moveTo(28,78);c.lineTo(124,29);c.stroke();
      c.fillStyle="#eadcb7";c.font='bold 34px "Malgun Gothic","Microsoft YaHei",sans-serif';
      c.fillText("연결 통로",165,66);c.font='19px sans-serif';c.fillText("FOOTBRIDGE",168,104);
      c.strokeStyle="#f1ca68";c.lineWidth=10;
      c.beginPath();c.moveTo(360,73);c.lineTo(474,73);c.moveTo(441,42);c.lineTo(474,73);c.lineTo(441,104);c.stroke();
    });
    const stairSign=new T.MeshBasicMaterial({map:stairGraphic,side:T.DoubleSide});
    box(11.74,2.03,-1.56,.09,.66,2.29,mat.darkSteel);
    plaque(11.68,2.03,-1.56,2.24,.63,-signAngle,stairSign);
    // Yellow grab rail alongside the modest service plinth on the outer wall.
    for(let i=0;i<5;i++){
      const stepH=.085*(i+1);
      box(11.40,stepH*.5,-3.34+i*.29,.54,stepH,.292,mat.concrete);
    }
    box(11.40,.2125,-1.65,.54,.425,.81,mat.concrete);
    rod(11.10,.83,-3.5,11.10,1.26,-2.04,.042,mat.rail);
    rod(11.10,1.26,-2.04,11.10,1.26,-1.30,.042,mat.rail);
    for(const [z,y] of [[-3.47,.84],[-2.06,1.25],[-1.33,1.26]]){
      rod(11.10,0,z,11.10,y,z,.025,mat.aluminum);
    }

    // A continuous yellow line ties the far-side landmark to the return staircase.
    for(const pair of [[-5.22,7.58,10.05],[10.23,-4.60,9.96]]){
      const [x,start,end]=pair;
      rod(x,.93,start,x,.93,end,.032,mat.rail);
      rod(x,.49,start,x,.49,end,.018,mat.aluminum);
      for(let z=start;z<end;z+=1.55)rod(x,.02,z,x,.93,z,.025,mat.aluminum);
    }
    for(const x of [-3.6,9]){
      const width=2.53;
      const count=21;
      for(let i=0;i<count;i++){
        const depth=6/count;
        const h=(i+1)*3/count;
        const z=10+(i+.5)*depth;
        box(x,h-.087,z,width,.174,depth+.005,mat.concrete);
        box(x,h+.002,z-depth*.45,width-.035,.008,.035,mat.tactile);
      }
      for(const s of [-1,1]){
        const rx=x+s*width*.49;
        rod(rx,.05,10,rx,3.05,16,.077,mat.darkSteel);
        rod(rx,1.00,9.85,rx,4.00,15.85,.039,mat.rail);
        rod(rx,.52,9.85,rx,3.52,15.85,.021,mat.aluminum);
        for(let j=0;j<=6;j++){
          rod(rx,.5*j,10+j,rx,.5*j+.91,10+j,.028,mat.truss);
        }
        rod(rx,3.98,15.85,rx,3.98,16.04,.039,mat.rail);
      }
      signHanger(x,3.0,9.52,1.36,.34,Math.PI,signs.bridge);
      shadow(x,9.85,3.58,2.80,.039);
    }
    function signHanger(x,y,z,w,h,angle,material) {
      for(const signSide of [-1,1])rod(x+signSide*w*.40,y+.13,z,x+signSide*w*.40,y+.73,z,.015,mat.darkSteel);
      box(x,y,z,w+.055,h+.05,.045,mat.darkSteel);
      plaque(x,y,z+(angle===0?.025:-.025),w,h,angle,material);
    }
    box(2.72,2.895,17.04,15.2,.21,2.18,mat.concrete);
    for(const z of [16.02,18.08]){
      const ranges=z>17?[[-4.86,10.30]]:[[-2.34,7.75]];
      for(const [a,b] of ranges){
        rod(a,3.99,z,b,3.99,z,.035,mat.rail);
        rod(a,3.52,z,b,3.52,z,.021,mat.aluminum);
        for(let x=a;x<=b;x+=1.3)rod(x,3.00,z,x,3.98,z,.025,mat.truss);
        box((a+b)/2,2.75,z,b-a,.25,.13,mat.darkSteel);
      }
    }
    for(const x of [-4.84,10.30]){
      rod(x,3.99,16.03,x,3.99,18.08,.034,mat.rail);
      for(const z of [16.07,18.06])box(x,1.50,z,.18,3,.18,mat.truss);
    }
    signHanger(3.2,5.05,17.85,2.01,.50,Math.PI,signs.exit);
    // Corrugated sheds alternate with office wings; rows of window mullions stay readable from the bridge.
    function facade(variant) {
      const map=canvasTexture(512,512,(c,w,h)=>{
        c.fillStyle=["#26333b","#2c393f","#253039"][variant];c.fillRect(0,0,w,h);
        for(let x=0;x<w;x+=5){
          c.fillStyle="rgba(170,186,183,.045)";c.fillRect(x,0,1,h);
          c.fillStyle="rgba(4,10,14,.08)";c.fillRect(x+2,0,2,h);
        }
        for(let row=0;row<5;row++){
          const y=25+row*94;
          c.fillStyle="#1d282e";c.fillRect(0,y+54,w,4);
          c.fillStyle="#38464b";c.fillRect(0,y+58,w,2);
          for(let col=0;col<7;col++){
            const x=14+col*72;
            c.fillStyle="#1b272d";c.fillRect(x-3,y-3,56,47);
            const lit=random();
            const warm=lit>.77 && ((row+variant)%3!==0);
            const paneColor=warm?["#bbac89","#cbb692","#9caeaa"][Math.floor(random()*3)]:lit<.23?"#44585e":"#304249";
            c.fillStyle=paneColor;c.fillRect(x,y,48,37);
            c.fillStyle=warm?"rgba(49,48,40,.48)":"rgba(22,33,38,.68)";c.fillRect(x,y,48,4+random()*11);
            c.fillStyle="#263239";c.fillRect(x+23,y,2,37);c.fillRect(x,y+24,48,2);
            c.fillStyle="#4a585b";c.fillRect(x-2,y+38,53,2);
          }
        }
        c.fillStyle="#414e51";c.fillRect(0,3,w,4);
      });
      return new T.MeshBasicMaterial({map});
    }
    const facades=[facade(0),facade(1),facade(2)];
    for(const side of [-1,1]){
      for(let i=0;i<14;i++){
        const h=4+random()*7;
        const x=side*(18+random()*7)+2;
        const z=-36+i*5+random()*2;
        const w=4+random()*3, d=3.0+random()*1.8;
        box(x,h*.5-.8,z,w,h,d,facades[i%3]);
        box(x,h-.76,z,w+.14,.12,d+.14,mat.truss);
        box(x+side*.4,h-.52,z+.65,1.10,.44,1.04,mat.truss);
        if(i%4===0){
          rod(x,h-.8,z-1.1,x,h+1.6,z-1.1,.035,mat.darkSteel);
          box(x,h+1.63,z-1.1,.057,.063,.057,mat.red);
        }
      }
    }
    const twilight=canvasTexture(512,256,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,"#101a23");g.addColorStop(.24,"#1d303e");g.addColorStop(.44,"#344654");
      g.addColorStop(.51,"#4c575c");g.addColorStop(.57,"#34424a");g.addColorStop(1,"#1a2631");
      c.fillStyle=g;c.fillRect(0,0,w,h);
      for(let x=0;x<w;){
        const width=2+random()*7,height=random()*8;
        c.fillStyle="#39474f";c.fillRect(x,129-height,width,14+height);
        for(let j=0;j<3;j++){
          c.fillStyle=random()>.66?"#b9a176":"#657b7a";c.fillRect(x+random()*width,130-height+random()*height,0.8,.7);
        }
        x+=width+random()*2;
      }
    });
    const horizon=new T.MeshBasicMaterial({map:twilight,side:T.BackSide,depthWrite:false,fog:false});
    const skyDome=individual(new T.SphereGeometry(64,28,12),horizon,0,0,0);
    skyDome.renderOrder=-5;
    // Platform 02 continues through the old shed into the night dispatch offices.
    box(-2.93,3.50,-26.2,20.54,8.5,.28,mat.brick);
    box(15.10,3.50,-26.2,7.40,8.5,.28,mat.brick);
    box(9.37,5.53,-26.2,4.06,4.44,.28,mat.brick);
    // The tracks disappear into a maintenance shed at the far end of the depot.
    // Its shutter bays keep the route framed by buildings in every direction.
    box(2.8,3.2,29.3,36,7.92,.34,mat.brick);
    for(const x of [-4.78,1.8,8.47]){
      box(x,2.28,29.06,5.87,5.8,.11,mat.darkSteel);
      box(x,2.18,28.96,5.41,5.39,.085,grille);
      box(x,5.38,29.0,5.67,.17,.22,mat.truss);
      verticalLight(x,5.04,28.50,1.33,mat.yellowLight);
      for(const s of [-1,1]){
        round(x+s*2.85,.56,28.10,.094,1.27,mat.rail);
        round(x+s*2.85,.77,28.10,.098,.16,mat.darkSteel);
      }
    }
    for(let x=-10;x<=15;x+=2.9){
      box(x,4.2,-26,2.52,2.15,.10,mat.nightGlass);
      box(x,4.2,-25.9,2.54,.065,.09,mat.truss);
      box(x,4.2,-25.9,.065,2.16,.09,mat.truss);
    }
    for(let z=-24;z<29;z+=6.4){
      box(2.22,7.03,z,23,.18,.18,mat.truss);
      for(let k=0;k<8;k++)rod(-8+k*2.8,7.08,z,-5.2+k*2.8,7.60,z,.035,mat.truss);
      rod(-8,7.64,z,14.4,7.64,z,.06,mat.darkSteel);
    }
    for(const x of [-7,13.3])box(x,7.54,.1,.095,.095,62,mat.truss);

    // Mother's cleaning trolley: separate wheels, wringer, faded cloth, bucket and mop.
    const tx=9.79,tz=-3.30;
    shadow(tx,tz,1.32,1.58,.032);
    for(const zz of [tz-.33,tz+.33])shadow(tx,zz,.92,.44,.037);
    for(const sx of [-.25,.25])for(const sz of [-.32,.32]){
      round(tx+sx,.105,tz+sz,.105,.065,mat.rubber,0,0,Math.PI/2);
      round(tx+sx,.105,tz+sz,.051,.071,mat.aluminum,0,0,Math.PI/2);
    }
    box(tx,.235,tz,.63,.11,.84,mat.darkSteel);
    for(const sx of [-.27,.27]){
      rod(tx+sx,.26,tz+.32,tx+sx,1.02,tz+.37,.023,mat.brightMetal);
      rod(tx+sx,.26,tz-.33,tx+sx,.77,tz-.33,.020,mat.brightMetal);
    }
    rod(tx-.27,1.02,tz+.37,tx+.27,1.02,tz+.37,.028,mat.rubber);
    box(tx,.48,tz-.08,.49,.38,.45,mat.blueAccent);
    box(tx,.68,tz-.08,.52,.034,.48,mat.rubber);
    box(tx+.07,.70,tz-.08,.22,.05,.27,mat.cleanVest);
    rod(tx-.08,.38,tz,tx-.30,1.43,tz-.22,.017,mat.darkWood);
    const bag=individual(new T.SphereGeometry(1,12,10),mat.bag,tx,.56,tz+.28);
    bag.scale.set(.24,.26,.17);

    const scarfRed=litMaterial(new T.MeshLambertMaterial({color:0x9e3b39}));
    addShape(molded,scarfRed,tx+.04,.754,tz-.07,.42,.055,.23,.04,.12,.02);
    addShape(molded,scarfRed,tx+.25,.61,tz-.08,.058,.30,.18,-.07,0,.06);
    for(let i=0;i<8;i++)rod(tx+.252,.49,tz-.155+i*.019,tx+.267,.438-i%3*.009,tz-.159+i*.019,.004,scarfRed);
    // Less costly than casting dozens of nearly identical shadows from fluorescent fixtures.
    const sky=new T.HemisphereLight(0xc0d1dc,0x605847,0.66);
    scene.add(sky);
    const moon=new T.DirectionalLight(0xb7d2df,.34);
    moon.position.set(-7,16,-14);scene.add(moon);
    const windowLight=new T.PointLight(0xf0e3c9,1.35,12,1.25);
    windowLight.position.set(4.42,2.35,-3.20);scene.add(windowLight);
    const aisleLight=new T.PointLight(0xcadbd6,1.1,13,1.20);
    aisleLight.position.set(-.37,2.36,2.8);scene.add(aisleLight);
    const returnLight=new T.PointLight(0xffdf9a,1.5,14,1.20);
    returnLight.position.set(8.8,3.12,-2.95);scene.add(returnLight);

    groups.forEach(batch=>{
      const {geo,material,matrices,parent}=batch;
      if (T.InstancedMesh) {
        const mesh=new T.InstancedMesh(geo,material,matrices.length);
        batch.mesh=mesh;
        matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));
        mesh.instanceMatrix.needsUpdate=true;
        mesh.computeBoundingSphere();
        // Door leaves slide along Z; reserve their complete travel once.
        // Static props outside the player's view can then be culled normally.
        mesh.boundingSphere.radius+=1.27;
        parent.add(mesh);
      } else {
        // Keeps this scene usable in older Three builds.
        batch.fallback=[];
        matrices.forEach(matrix=>{
          const mesh=new T.Mesh(geo,material);
          mesh.matrixAutoUpdate=false;
          mesh.matrix.copy(matrix);
          parent.add(mesh);
          batch.fallback.push(mesh);
        });
      }
    });
    let time=0,windowTarget=0,windowOpen=0,renderedProbe=null;
    return {
      setJourney(offset,braking=false){
        station.position.z=offset;
        aisleLight.color.setHex(braking?0xffab7d:0xcadbd6);
        windowLight.position.set(2.52,2.22,-12.05+offset);
        windowLight.intensity=2.3;
      },
      bakeReflections(renderer) {
        if(renderedProbe||!renderer||!T.WebGLCubeRenderTarget||!T.CubeCamera)return;
        const target=new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
        const probeCam=new T.CubeCamera(.11,60,target);
        probeCam.position.set(.03,1.54,-2.61);
        try {
          probeCam.update(renderer,scene);
          renderedProbe=target;
          for(const m of [glass,mat.brightMetal,mat.aluminum,mat.body,mat.panel,mat.rail,mat.floor,mat.concrete,palePlastic]){
            m.envMap=target.texture;m.needsUpdate=true;
          }
        }catch(error){
          target.dispose();
          console.warn("Depot reflection capture unavailable; using the static light probe.",error);
        }
      },
      setWindowReveal(t) { windowTarget=Math.max(0,Math.min(1,Number(t)||0)); },
      setDoorOpen(amount) {
        const value=Math.min(1,Math.max(0,Number(amount)||0));
        if(value===doorAmount)return;
        doorAmount=value;
        for(const it of movingDoor){
          const m=it.batch.matrices[it.index];
          m.copy(it.closed);
          m.elements[14]+=it.leaf*1.27*value;
          if(it.batch.mesh){
            it.batch.mesh.setMatrixAt(it.index,m);
            it.batch.mesh.instanceMatrix.needsUpdate=true;
          }else if(it.batch.fallback){
            const mesh=it.batch.fallback[it.index];mesh.matrix.copy(m);mesh.matrixWorldNeedsUpdate=true;
          }
        }
      },
      update(dt) {
        const delta=Math.min(.10,Math.max(0,Number(dt)||0));
        time+=delta;
        windowOpen+=(windowTarget-windowOpen)*(1-Math.exp(-delta*5));
        localCondensation.opacity=.53-windowOpen*.45;
        aisleLight.intensity=1.10+.014*Math.sin(time*5.2)+.008*Math.sin(time*23);
      }
    };
  };
})();
