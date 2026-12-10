/* A single continuous walk through the last train, the bridge, and platform 02. */
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const view = el('view'), hud = el('hud');
  const touch = matchMedia('(pointer:coarse)').matches;
  const keys = new Set();
  const input = {stride:0, forward:0, drag:null};
  const books={
    rail:['去南边的车','汉营站 · 06:12','明早要在釜山报到。妈坚持送到车窗边，隔着玻璃指了指你书包的侧袋。'],
    palace:['回春','芸川驿 · 封城前夜','妹妹又把你叫成了爹。她怀里抱着师父给的药匣，你接过来，轻得不对劲。'],
    school:['下课铃','松里高中 · 高二三班 · 14:16','明淑把作业纸折了个角，推到你手边。黑板上的题还没抄完，走廊里有人撞上了门。']
  };
  const theme=window.daybreakChapter||'rail';
  document.querySelector('[data-chapter="'+theme+'"]').setAttribute('aria-current','page');
  document.title=books[theme][0]+' · 天亮以前';
  el('filmTitle').textContent=books[theme][0];document.querySelector('.logline').textContent=books[theme][2];
  document.querySelector('.setting').textContent=books[theme][1];
  document.querySelectorAll('.dialog-kicker').forEach(n=>n.textContent=books[theme][1]+' / '+books[theme][0]);
  const entry = {x:.08,z:-3.24,yaw:-1.64,pitch:-.045};
  const player = {...entry};
  const enemy = {x:0,z:0,y:0,visible:false,dead:false,hit:0,moving:false};
  const mother = {x:2.72,y:0,z:-3.05,visible:true,gesture:'wait'};
  const attendant={visible:false,gesture:'meet',x:0,z:0};
  let localSpeaker=null,journey=9,phoneTime=0;
  let journeyHands=null,paper=null,holdingNote=false,hasNote=false;
  const weapon = {visible:false,moving:false,reload:0,fire:0};
  let mode='menu', chapter='window', muted=false;
  let renderer, camera, scene, world, actors, audio, hands, torch, flash, supplies, expedition, annex, impacts, cameraFinish;
  let saved=null,endingTitle='',endingText='',hitTimer=0,tension=0;
  const magSize=theme==='palace'?1:18, reloadDuration=theme==='palace'?.94:1.48;
  if(theme==='palace')document.querySelector('.ammunition small').textContent='弩矢';
  const saveKey='daybreak-stories-v1.'+theme;
  const logbook=[];
  const mix={music:1,voice:1,effects:1};
  function recordProgress(detail={}){
    try{
      const progress=JSON.parse(localStorage.getItem('daybreak-stories-progress'))||{};
      progress.last=theme;
      const previous=progress[theme]||{};
      if(detail.finished)detail.bestSeconds=Math.min(previous.bestSeconds||Infinity,Math.ceil(elapsed));
      progress[theme]={...previous,...detail};
      localStorage.setItem('daybreak-stories-progress',JSON.stringify(progress));
      window.dispatchEvent(new Event('daybreak-stories-progress'));
    }catch{}
  }
  try{const old=JSON.parse(localStorage.getItem('night-shift-mix'));for(const key of Object.keys(mix))if(Number.isFinite(old?.[key]))mix[key]=Math.max(0,Math.min(1,old[key]));}catch{}
  for(const slider of document.querySelectorAll('[data-mix]')){
    const key=slider.dataset.mix;slider.value=Math.round(mix[key]*100);
    slider.oninput=()=>{mix[key]=Number(slider.value)/100;audio?.setMix?.(mix);try{localStorage.setItem('night-shift-mix',JSON.stringify(mix));}catch{}};
  }
  try{saved=JSON.parse(localStorage.getItem(saveKey));}catch{}
  if(saved?.point)el('continueGame').hidden=false;
  const motion={vx:0,vz:0,speed:0,bob:0,roll:0,step:0,dyaw:0,dpitch:0};
  let aimed=false,trigger=false,turning=null,lampOn=true,doorTime=0,doorMoving=false,doorOpen=0,grab=0;
  let menuTime=0,screenGrace=0,noticeTimer,stationKnock=0,lookHeld=false,windowGaze=0,acknowledged=false;
  let pad=null;
  const isAiming=()=>aimed||Boolean(pad?.aim);
  let hp, rounds, reserve, elapsed, chapterTime, invulnerable, cycle, reloadLeft;
  let moving=false, walked=0, nextStep=0, captionTime=0, cooldown=0, enemyLife=0;
  let shiftStart=0, aligned=0, damage=0, shots=0, revealed=0, routeStep=0;
  let lastTime=0, renderScale=1, sampling=0, sampleFrames=0, aidTime=0, wasLocked=false;
  const cap=(v,l,h)=>Math.max(l,Math.min(h,v));
  const range=(x,z)=>Math.hypot(player.x-x,player.z-z);
  const setText=(id,text)=>{const n=el(id);if(n.textContent!==text)n.textContent=text;};
  function show(id,visible){el(id).hidden=!visible;}
  function cue(name,pan=0,distance=1){if(!muted)audio?.play(name,pan,distance);}
  function speak(text,seconds=4){
    localSpeaker=/^(妈[：“\s]|明淑)/.test(text)?mother:/^(正浩|里面的人)/.test(text)?attendant:null;
    setText('subtitle',text);show('subtitle',true);captionTime=Math.max(seconds,(audio?.voiceDuration?.(text)||0)+.15);
    if(text&&logbook.at(-1)!==text){logbook.push(text);if(logbook.length>18)logbook.shift();}
    if(!muted)audio?.say?.(text);
  }
  function task(text){setText('objective',text);}
  function phase(next,text){chapter=next;chapterTime=0;hud.dataset.chapter=next;task(text);audio?.setStory?.(next);}
  function status(){setText('health',String(hp));el('health').parentNode.style.setProperty('--health',hp+'%');setText('ammo',rounds+' / '+reserve);}
  function keepNote(){
    hasNote=true;
    if(el('noteButton'))show('noteButton',true);
  }
  function holdNote(){
    if(mode!=='play'||!hasNote)return;
    holdingNote=!holdingNote;
    if(holdingNote){paper??=window.buildFieldNote(THREE,theme);aimed=false;trigger=false;}
    cue('paper');
  }
  const compass=document.createElement('span');
  compass.className='direction-hint';el('objective').after(compass);
  const vignette=document.createElement('div');vignette.className='hit-vignette';hud.append(vignette);
  function savePoint(label,point){
    saved={label,point:JSON.parse(JSON.stringify(point)),x:player.x,z:player.z,yaw:player.yaw,pitch:player.pitch,hp:Math.max(hp,65),rounds,reserve,elapsed,notes:logbook.slice(),hasNote};
    try{localStorage.setItem(saveKey,JSON.stringify(saved));}catch{}
    recordProgress({checkpoint:label});
    show('continueGame',true);
  }
  function spawnEnemy(x,z,options={}){
    impacts?.cleanActor(); Object.assign(enemy,{x,z,y:options.y??ground(x,z),visible:true,dead:false,moving:false,hit:0,hitSide:1,stun:.65,nextFoot:.2,lure:null,speed:options.speed??1.25,nav:null,heading:Math.atan2(player.x-x,player.z-z)});
    enemyLife=options.life??3;if(theme!=='rail')weapon.visible=true;hitTimer=0;
  }
  const api={player,enemy,companion:mother,attendant,task,speak,cue,keepNote,spawn:spawnEnemy,storyBeat:name=>audio?.setStory?.(name),
    despawn(){enemy.visible=false;enemy.moving=false;enemy.lure=null;},
    isArmed:()=>weapon.visible,arm(value){weapon.visible=Boolean(value);},checkpoint:savePoint,supply(amount){reserve+=amount;status();},
    win(title,text){endingTitle=title;endingText=text;finish(true);}
  };
  const campaign=()=>expedition||(chapter==='annex'?annex:null);
  function notify(text){setText('systemNotice',text);show('systemNotice',true);clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>show('systemNotice',false),4800);}
  const full=()=>Boolean(document.fullscreenElement||document.webkitFullscreenElement);
  function reflectScreen(){
    const label=full()?'退出全屏':'进入全屏';
    for(const button of document.querySelectorAll('[data-screen]')){
      button.setAttribute('aria-label',label);button.title=label+' · Alt + Enter';
      if(!button.classList.contains('hud-screen'))button.textContent=label;
    }
    if(renderer)setText('fullStartLabel',full()?'开始游戏':'全屏开始');
    resize();
  }
  async function changeScreen(enter=!full()){
    if(enter===full())return;
    screenGrace=performance.now()+900;
    const target=document.documentElement;
    try{
      if(enter){const go=target.requestFullscreen||target.webkitRequestFullscreen;if(!go)throw Error();await go.call(target);}
      else {const leave=document.exitFullscreen||document.webkitExitFullscreen;await leave.call(document);}
    }catch{notify('当前窗口限制全屏。可在独立 Edge 或 Chrome 窗口中打开，按 F11 全屏。');}
    reflectScreen();
  }
  document.addEventListener('fullscreenchange',reflectScreen);document.addEventListener('webkitfullscreenchange',reflectScreen);

  function initialize(){
    if(renderer)return true;
    try {
      if(!window.THREE || !window.buildActors || !window.buildViewmodel)throw new Error('游戏资源未能载入。');
      renderer=new THREE.WebGLRenderer({canvas:view,antialias:true,powerPreference:'high-performance',alpha:false});
      renderer.outputColorSpace=THREE.SRGBColorSpace;
      scene=new THREE.Scene();
      camera=new THREE.PerspectiveCamera(67,1,.045,86);
      camera.rotation.order='YXZ';scene.add(camera);
      cameraFinish=window.buildCameraFinish?.(THREE,renderer,camera);
      if(theme==='rail'){
        world=buildWorld(THREE,scene);world.bakeReflections?.(renderer);
        journeyHands=window.buildJourneyHands(THREE);annex=window.buildRailAnnex(THREE,scene,api);supplies=buildSupplies(THREE,scene);
      }else{
        const build=theme==='palace'?window.buildPalaceChapter:window.buildSchoolChapter;
        expedition=build(THREE,scene,api);Object.assign(entry,expedition.entry);Object.assign(player,entry);mother.visible=false;
      }
      actors=buildActors(THREE,scene,theme);
      hands=(theme==='palace'?window.buildPalaceHands:window.buildViewmodel)(THREE,scene,camera);
      impacts=window.buildImpacts(THREE,scene,camera);
      torch=new THREE.SpotLight(0xffe6be,19,17,.42,.67,1.45);
      torch.position.set(.13,-.14,-.25);torch.target.position.set(.03,-.13,-7);
      camera.add(torch,torch.target);
      flash=new THREE.PointLight(0xffa65a,0,8,1.7);flash.position.set(.18,-.21,-.85);camera.add(flash);
      renderScale=Math.min(devicePixelRatio,1.25,Math.sqrt(1600000/(innerWidth*innerHeight)));
      world?.setJourney(9);resize();
      return true;
    }catch(error){
      console.error(error);
      renderer?.dispose();renderer=null;
      setText('resultTitle','场景未能载入');
      el('resultPanel').classList.remove('completed');
      setText('resultText','请完整解压游戏，用支持 WebGL 的 Edge 或 Chrome 打开。\n'+error.message);
      show('menu',false);show('resultPanel',true);mode='error';return false;
    }
  }
  function resize(){
    if(!renderer||!camera)return;
    camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();
    renderer.setPixelRatio(renderScale);renderer.setSize(innerWidth,innerHeight,false);
  }
  addEventListener('resize',resize);
  function clearInput(){
    keys.clear();pad=null;input.stride=0;input.forward=0;input.drag=null;stickId=null;lookId=null;
    el('stick').style.transform='none';moving=false;trigger=false;aimed=false;lookHeld=false;turning=null;
    Object.assign(motion,{vx:0,vz:0,speed:0,dyaw:0,dpitch:0});
  }
  function capture(){
    view.focus({preventScroll:true});
    if(touch||document.pointerLockElement===view)return;
    try{const p=view.requestPointerLock?.();p?.catch(()=>{});}catch{}
  }
  function release(){if(document.pointerLockElement===view)document.exitPointerLock();}
  function start(restore=false){
    if(!initialize())return;
    const snapshot=restore===true?saved:null;
    recordProgress();
    logbook.length=0;captionTime=0;localSpeaker=null;hasNote=holdingNote=false;if(el('noteButton'))show('noteButton',false);
    attendant.visible=false;mother.pose=null;attendant.pose=null;mother.nodTime=0;show('subtitle',false);
    audio??=window.createDepotAudio?.();audio?.suspend();audio?.setTheme?.(theme);audio?.setMix?.(mix);audio?.setMuted(muted);audio?.start();
    clearInput();mode='play';show('menu',false);show('resultPanel',false);show('pausePanel',false);show('hud',true);
    Object.assign(player,entry);
    Object.assign(mother,{x:2.72,y:0,z:-3.05,gesture:'wait',moving:false,heading:undefined,trackOffset:null,visible:true});
    Object.assign(enemy,{visible:false,dead:false,moving:false,hit:0,x:0,z:.9});
    Object.assign(weapon,{visible:true,moving:false,fire:0,reload:0});
    hp=100;rounds=magSize;reserve=36;elapsed=0;invulnerable=0;cycle=0;reloadLeft=0;
    doorTime=0;doorOpen=0;doorMoving=false;world?.setDoorOpen(0);if(supplies)supplies.visible=true;grab=0;stationKnock=0;windowGaze=0;acknowledged=false;
    motion.bob=motion.roll=0;lampOn=theme==='palace';journey=9;phoneTime=0;world?.setJourney(journey);camera.fov=67;camera.updateProjectionMatrix();flash.intensity=0;
    walked=0;nextStep=0;cooldown=0;aligned=0;revealed=0;shots=0;damage=0;aidTime=0;routeStep=0;
    sampling=0;sampleFrames=0;world?.setWindowReveal(0);impacts.reset();hitTimer=0;tension=0;endingTitle=endingText='';
    if(expedition){mother.visible=false;phase(theme,'');expedition.start(Boolean(snapshot));}
    else {annex.reset();weapon.visible=false;phase('window','跟站台上的妈妈道别');if(!snapshot){
      mother.trackOffset=9;
      Object.assign(attendant,{x:3.34,y:0,z:-.98,trackOffset:9,visible:true,gesture:'meet',pose:null,heading:-.36});
      cue('knock',.15);speak('妈：“饭团还在侧袋里，别又压扁了。”',4);
    }}
    if(snapshot){
      Object.assign(player,{x:snapshot.x,z:snapshot.z,yaw:snapshot.yaw,pitch:snapshot.pitch});
      hp=snapshot.hp;rounds=snapshot.rounds;reserve=snapshot.reserve;elapsed=snapshot.elapsed||0;
      if(!expedition){
        const early=snapshot.point.railStage;
        acknowledged=Boolean(snapshot.point.answered);journey=0;world.setJourney(0,true);
        doorTime=doorOpen=early==='encounter'?0:1;world.setDoorOpen(doorOpen);world.setWindowReveal(1);revealed=1;
        mother.visible=false;weapon.visible=!!(snapshot.point.armed??true);supplies.visible=!weapon.visible;
        if(early==='encounter'){
          phase('encounter','列车停在桥下。车尾侧门通站台');const carried=weapon.visible;spawnEnemy(0,player.z>3.5?player.z-4.4:player.z+4.4);weapon.visible=carried;cue('knockBack',.72);
        }else if(early==='bridge'){phase('bridge','手机在响。接起来');cue('ringPhone');}
        else{phase('annex','');}
      }
      campaign()?.restore?.(snapshot.point);
      if(snapshot.hasNote)keepNote();
      if(Array.isArray(snapshot.notes))logbook.splice(0,logbook.length,...snapshot.notes.slice(-18));
    }
    status();draw(1/60,true);hints();
    capture();
  }
  function pause(){
    if(mode!=='play')return;
    mode='pause';clearInput();release();audio?.suspend();show('pausePanel',true);
    el('notes').replaceChildren(...logbook.slice(-8).reverse().map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));
    document.querySelector('.notes').open=false;el('resume').focus();
  }
  function resume(){
    if(mode!=='pause')return;
    mode='play';audio?.start();clearInput();show('pausePanel',false);capture();
  }
  function home(){
    mode='menu';clearInput();release();audio?.suspend();
    for(const id of ['resultPanel','pausePanel','helpPanel','hud'])show(id,false);
    Object.assign(player,entry);Object.assign(mother,{x:2.72,z:-3.05,gesture:'wait',pose:null,trackOffset:null,moving:false,heading:undefined,visible:theme==='rail'});enemy.visible=false;
    journey=9;world?.setJourney(9);world?.setDoorOpen(0);world?.setWindowReveal(0);if(supplies)supplies.visible=true;
    show('menu',true);el('fullStart').focus();
  }
  function finish(success){
    if(mode!=='play')return;
    mode='result';release();clearInput();if(!success)audio?.suspend();show('hud',false);
    el('resultPanel').classList.toggle('completed',success);
    setText('resultTitle',success?(endingTitle||'收工了。'):'灯灭了');
    let result=success?endingText+'\n\n'+books[theme][0]+'　'+Math.floor(elapsed/60)+' 分 '+(Math.floor(elapsed)%60)+' 秒':'';
    if(!success)result=saved?'上次留下的线索还在。可以从「'+saved.label+'」接着走。':'你听见最后一阵脚步从身旁经过。';
    if(success){recordProgress({finished:true,checkpoint:''});audio?.setStory?.('exit');saved=null;try{localStorage.removeItem(saveKey);}catch{} show('continueGame',false);}
    const next=theme==='rail'?'palace':theme==='palace'?'school':'rail';
    const nextLink=el('nextChapter');nextLink.href='?chapter='+next;nextLink.textContent=(theme==='school'?'回到列车篇':'进入下一篇')+' · '+books[next][0];show('nextChapter',success);
    show('retry',!success&&!!saved);setText('resultText',result);show('resultPanel',true);el(saved?'retry':success?'nextChapter':'restart').focus();
  }
  function inRect(x,z,left,right,near,far){return x>=left&&x<=right&&z>=near&&z<=far;}
  function allowed(x,z){
    if(theme==='rail'&&['window','shift','rail','depart'].includes(chapter)&&x< -1.26)return false;
    if(expedition)return expedition.allowed(x,z);
    if(chapter==='annex'&&annex.allowed(x,z))return true;
    if(x< -1.26&&x> -1.79&&z>4.5&&z<7.1&&Math.abs(z-5.81)>.01+1.23*doorOpen-.22)return false;
    return inRect(x,z,-.62,.62,-8.65,8.65) ||
      inRect(x,z,.1,1.24,-4.28,-1.7) ||
      inRect(x,z,-2.35,.2,4.76,6.85) ||
      inRect(x,z,-5.13,-2.14,-9.6,10.05) ||
      inRect(x,z,-4.66,-2.54,9.85,17.74) ||
      inRect(x,z,-4.66,10.05,16.22,17.82) ||
      inRect(x,z,7.99,10.05,9.85,17.74) ||
      inRect(x,z,7.95,10.97,-9.6,10.05);
  }
  const height=z=>cap((z-10)*.5,0,3);
  function ground(x,z){return expedition?expedition.height(x,z):height(z);}
  function look(dx,dy){if(Math.abs(dx)+Math.abs(dy)>.0001)turning=null;const sens=(isAiming()?.68:1)*(window.NightSettings?.sensitivity||1);player.yaw-=dx*sens;player.pitch=cap(player.pitch-dy*sens,-1.22,1.15);}
  function facing(x,z){const dx=x-player.x,dz=z-player.z;return (-Math.sin(player.yaw)*dx-Math.cos(player.yaw)*dz)/(Math.hypot(dx,dz)||1);}
  function move(dt){
    if(pad&&(pad.lookX||pad.lookY))look(pad.lookX*2.7*dt,pad.lookY*1.95*dt);
    const side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+input.stride+(pad?.x||0);
    const fore=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))+input.forward-(pad?.y||0);
    const norm=Math.max(1,Math.hypot(side,fore));
    const sprint=keys.has('ShiftLeft')||keys.has('ShiftRight');
    const speed=(isAiming()?1.55:sprint?4.4:2.86)/norm;
    const c=Math.cos(player.yaw),s=Math.sin(player.yaw);
    const rate=1-Math.exp(-dt*(fore||side?11:21));
    motion.vx+=((side*c-fore*s)*speed-motion.vx)*rate;
    motion.vz+=((-side*s-fore*c)*speed-motion.vz)*rate;
    const nx=player.x+motion.vx*dt, nz=player.z+motion.vz*dt;
    const oldX=player.x,oldZ=player.z;
    if(allowed(nx,player.z))player.x=nx;
    if(allowed(player.x,nz))player.z=nz;
    const moved=Math.hypot(player.x-oldX,player.z-oldZ);
    motion.speed=moved/Math.max(.001,dt);moving=motion.speed>.12;walked+=moved;cycle+=moved*3.46;
    motion.bob+=(Math.min(1,motion.speed/2.57)-motion.bob)*(1-Math.exp(-dt*9));
    motion.roll+=(-.008*(motion.vx*c-motion.vz*s)-motion.roll)*(1-Math.exp(-dt*8));
    if(walked>=nextStep&&moving){cue(player.z>10?'stepBridge':player.x< -1.58||player.x>7.8?'stepPlatform':'step',Math.sin(cycle)*.2);nextStep=walked+(sprint?.95:.82);}
    player.yaw+=(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')))*dt*2.15;
    player.pitch=cap(player.pitch+(Number(keys.has('PageUp'))-Number(keys.has('PageDown')))*dt*1.3,-1.22,1.15);
    if(turning){
      turning.time=Math.min(1,turning.time+dt/.48);
      const t=turning.time*turning.time*(3-2*turning.time);
      player.yaw=turning.from+turning.arc*t;player.pitch=turning.pitch*(1-t)+turning.toPitch*t;
      if(turning.time===1)turning=null;
    }
  }
  const observe=()=>player.x>-.75&&player.x<1.46&&Math.abs(player.z+3.1)<1.55&&facing(mother.x,mother.z)>.76&&Math.abs(player.pitch)<.62;
  const atCart=()=>player.x>7.5&&range(9.68,-3.3)<2.15;
  const atDoor=()=>range(-1.52,5.81)<2.05&&facing(-1.52,5.81)>.40;
  const atPouch=()=>supplies?.visible&&range(supplies.position.x,supplies.position.z)<1.8&&facing(supplies.position.x,supplies.position.z)>.55&&player.pitch<-.37;
  function noticeMother(){
    shiftStart=player.z;mother.gesture='still';
    phase('shift','往旁边挪一点，让她看见你');

  }
  function interact(){
    if(mode!=='play')return;
    if(holdingNote){if(theme==='rail'){paper.flip();cue('paper');}else holdingNote=false;return;}
    if(campaign()){if(campaign().prompt(player))grab=1;campaign().interact(player);return;}
    if(atPouch()&&['encounter','bridge','meet'].includes(chapter)){
      supplies.visible=false;weapon.visible=true;reserve+=12;grab=1;status();cue('pouch');speak('乘警的应急包还开着。',1.65);
    }else if(atDoor()&&!doorMoving&&doorOpen===0){
      if(chapter==='encounter'){doorMoving=true;grab=1;cue('door',-.4);}
      else speak('车门闭锁灯还亮着。',1.75);
    }else if(chapter==='window'&&observe()){
      noticeMother();
    }else if(chapter==='rail'&&observe()&&!acknowledged){
      acknowledged=true;grab=1;cue('knockSingle',-.16);mother.gesture='nod';mother.nodTime=1;
    }else if(chapter==='bridge'&&phoneTime===0){answerPhone();
    }else if(chapter==='meet'&&atCart()){
      cue('wheel');phase('annex','');annex.start();
    }
  }
  function turn(){
    if(mode!=='play')return;
    if(enemy.visible&&!enemy.dead){
    const to=Math.atan2(player.x-enemy.x,player.z-enemy.z);
      const elevation=(enemy.y||0)+1.28-ground(player.x,player.z)-1.62;
      turning={from:player.yaw,arc:Math.atan2(Math.sin(to-player.yaw),Math.cos(to-player.yaw)),pitch:player.pitch,toPitch:Math.atan2(elevation,Math.max(.45,range(enemy.x,enemy.z))),time:0};
    }else{turning={from:player.yaw,arc:Math.PI,pitch:player.pitch,toPitch:player.pitch*.6,time:0};}
  }
  function fire(){
    if(mode!=='play'||!weapon.visible||cooldown>0||reloadLeft>0||chapter==='ending'||(chapter==='bridge'&&!phoneTime))return;
    holdingNote=false;
    if(!rounds){reload();return;}
    rounds--;shots++;cooldown=theme==='palace'?.59:.16;weapon.fire=1;hands.shoot?.();status();cue(theme==='palace'?'bolt':'fire');
    const hit=impacts.shoot(enemy.visible&&!enemy.dead);
    if(!hit&&impacts.surfaceDistance>0)cue('miss',0,impacts.surfaceDistance);
    if(hit){
      enemy.hit=1;hitTimer=.29;enemy.hitSide=Math.sign((hit.point.x-enemy.x)*Math.cos(enemy.heading||0)-(hit.point.z-enemy.z)*Math.sin(enemy.heading||0))||1;
      enemyLife-=theme==='palace'?2:1;cue('impact');enemy.stun=.38;
      if(enemyLife<=0){enemy.dead=true;enemy.moving=false;impacts.bloodOnGround(enemy.x,enemy.y||0,enemy.z);
        if(campaign())campaign().enemyDown?.();else task('去车尾，打开通往站台的侧门');}
    }
  }
  function reload(){
    if(mode!=='play'||!weapon.visible||rounds===magSize||reserve===0||reloadLeft>0)return;
    reloadLeft=reloadDuration;aimed=false;cue('reload');
  }
  function clearPath(ax,az,bx,bz){
    const n=Math.max(1,Math.ceil(Math.hypot(ax-bx,az-bz)/.33));
    for(let i=1;i<=n;i++)if(!allowed(ax+(bx-ax)*i/n,az+(bz-az)*i/n))return false;
    return true;
  }
  // Replan on obstruction only. Walkable cells use the chapter's actual door state.
  function detour(tx,tz){
    const step=.77,org={i:0,j:0,parent:null};const queue=[org],seen=new Set(['0|0']);let best=org,dist=Infinity;
    for(let i=0;i<queue.length&&i<950;i++){
      const n=queue[i],x=enemy.x+n.i*step,z=enemy.z+n.j*step,d=Math.hypot(x-tx,z-tz);
      if(d<dist){dist=d;best=n;}if(d<1.6&&clearPath(x,z,tx,tz)){best=n;break;}
      for(const [a,b] of [[0,1],[1,0],[0,-1],[-1,0]]){
        const u=n.i+a,v=n.j+b,k=u+'|'+v;if(seen.has(k))continue;seen.add(k);
        if(clearPath(x,z,x+a*step,z+b*step))queue.push({i:u,j:v,parent:n});
      }
    }
    while(best.parent?.parent)best=best.parent;
    return {x:enemy.x+best.i*step,z:enemy.z+best.j*step,ttl:.8};
  }
  function attack(dt){
    if(!enemy.visible||enemy.dead)return;
    enemy.stun=Math.max(0,enemy.stun-dt);
    const local=!!campaign(),canPursue=local||(player.x>-.88&&player.x<1.46&&player.z<9);
    if(enemy.lure&&Number.isFinite(enemy.lure.remaining)){enemy.lure.remaining-=dt;if(enemy.lure.remaining<=0)enemy.lure=null;}
    let destX=enemy.lure?.x??(local?player.x:canPursue?cap(player.x,-.52,.52):-.4);
    let destZ=enemy.lure?.z??(canPursue?player.z:5.8);
    if(local&&!clearPath(enemy.x,enemy.z,destX,destZ)){
      if(!enemy.nav||enemy.nav.ttl<=0||Math.hypot(enemy.x-enemy.nav.x,enemy.z-enemy.nav.z)<.25)enemy.nav=detour(destX,destZ);
      enemy.nav.ttl-=dt;destX=enemy.nav.x;destZ=enemy.nav.z;
    }else enemy.nav=null;
    const dx=destX-enemy.x,dz=destZ-enemy.z,dist=Math.hypot(dx,dz);
    if(dist>.08)enemy.heading=Math.atan2(dx,dz);
    const stop=enemy.nav ? .12 : .62;
    enemy.moving=dist>stop&&enemy.stun<=0&&(local||chapterTime>1.6);
    if(enemy.moving){
      const step=Math.min(dist-stop+.02,dt*(local?(enemy.speed||1.25):(chapterTime<4?.70:1.04)));
      const nx=enemy.x+dx/dist*step,nz=enemy.z+dz/dist*step;
      if(!local||allowed(nx,nz)){enemy.x=nx;enemy.z=nz;enemy.y=ground(nx,nz);}
      enemy.nextFoot-=step;
      if(enemy.nextFoot<=0){const d=range(enemy.x,enemy.z),pan=cap(((enemy.x-player.x)*Math.cos(player.yaw)-(enemy.z-player.z)*Math.sin(player.yaw))/Math.max(d,.1),-.85,.85);cue('infectedStep',pan,d);enemy.nextFoot=.94;}
    }
    if(canPursue&&range(enemy.x,enemy.z)<1.02&&invulnerable<=0&&enemy.stun<=0&&(!local||clearPath(enemy.x,enemy.z,player.x,player.z))){
      hp=Math.max(0,hp-18);damage=1;invulnerable=1.65;cue('hurt');status();
      if(!hp)finish(false);
    }
  }
  function answerPhone(){
    phoneTime=1;cue('switch');speak('电话里，妈说：“妈在候车室。门从外面卡住了。”',4.5);
    task('过天桥，回东廊三号候车室找妈妈');
  }
  function depart(){
    mother.gesture='still';phase('depart','列车起步');cue('trainDepart');
  }
  function story(dt){
    chapterTime+=dt;
    if(campaign()){campaign().update(dt,player);return;}
    if(chapter==='window'){
      windowGaze=observe()&&motion.speed<1.6?windowGaze+dt:0;
      if(windowGaze>1.3||chapterTime>5.5)noticeMother();
    }else if(chapter==='shift'){
      if(Math.abs(player.z-shiftStart)>.38&&observe()||chapterTime>4.5){
        revealed=1;phase('rail','车门已关。你还来得及挥一下手');
      }
    }else if(chapter==='rail'){
      if(chapterTime>(acknowledged?1.0:3.0))depart();
    }else if(chapter==='depart'){
      const u=Math.min(1,chapterTime/6.2),travel=u*u*(3-2*u);
      journey=9*(1-travel);world.setJourney(journey,u>.82);
      const step=cap((u-.17)/.38,0,1),reach=step*step*(3-2*step);
      mother.trackOffset=attendant.trackOffset=journey;
      mother.z=-12.05+journey+.96*reach;mother.x=2.72+.35*reach;
      attendant.z=-9.98+journey-.36*reach;
      if(u>.13)attendant.pose='pinned';
      if(u>.17){mother.gesture='help';mother.pose='reach';mother.heading=.30;mother.moving=step<1;}
      if(chapterTime>4&&stationKnock===0){stationKnock=1;cue('knockBack',.6);speak('身后响了两下。第三下把门玻璃撞白了。',2.2);}
      if(u===1){
        mother.visible=attendant.visible=false;mother.trackOffset=attendant.trackOffset=null;mother.pose=null;lampOn=true;cue('emergencyBrake');phase('encounter','座位下有个乘警应急包。车尾侧门通站台');
        spawnEnemy(.02,player.z>2?player.z-5.9:player.z+5.9);enemy.stun=1.5;weapon.visible=false;
        speak('紧急制动。有人翻过座椅，朝你扑过来。',2.5);
        savePoint('车上 · 紧急制动',{railStage:'encounter',answered:acknowledged,armed:false});
      }
    }else if(chapter==='encounter'&&player.x<-2.08){
      enemy.visible=false;phase('bridge','手机在响。接起来');cue('ringPhone');
      savePoint('一站台 · 未接来电',{railStage:'bridge',answered:acknowledged,armed:weapon.visible});
    }else if(chapter==='bridge'){
      if(!phoneTime&&chapterTime>6)answerPhone();
      if(routeStep===0&&player.z>10.9&&player.x<0){routeStep=1;task('从黄色楼梯过桥，回妈妈送你的那一侧');}
      if(routeStep===1&&player.z>16.1&&player.x>1){routeStep=2;task('从东侧下桥，寻找三号候车室');}
      if(player.x>7.8&&player.z<9.5){
        phase('meet','站台尽头有一盏红灯，下面搭着妈妈的围巾');
        speak('那条围巾是你送的。她总说太扎，从来只拿来系包。',3.8);
      }
    }
    world.setWindowReveal(revealed);
  }
  function target(){
    if(campaign())return campaign().target();
    if(chapter==='window'||chapter==='rail')return [mother.x,mother.z,'车窗'];
    if(chapter==='shift')return [.65,shiftStart> -2.54?-3.43:-2.3,'窗边'];
    if(chapter==='encounter')return player.z<4.8?[0,5.78,'车尾']: [-3.6,5.78,'站台门'];
    if(chapter==='bridge'){
      if(player.x<0&&player.z<9.8)return [-3.6,10.1,'天桥楼梯'];
      if(player.x<0&&player.z<16.35)return [-3.6,17,'桥面'];
      if(player.z>16.1&&player.x<7.98)return [9,17,'对侧楼梯'];
      return [9,9.6,'二站台'];
    }
    return [9.68,-3.3,'红围巾'];
  }
  function hints(){
    let prompt='';
    const padActive=document.documentElement.dataset.input==='pad';
    const use=padActive?'A':touch?'交互':'E';
    if(chapter==='window'&&observe())prompt=use+'　靠近车窗';
    if(chapter==='window'&&elapsed<6&&!observe())prompt=padActive?'左摇杆　移动　　右摇杆　环顾':touch?'左手移动，右手环顾':'W A S D　移动　　鼠标　环顾';
    if(chapter==='shift'&&chapterTime>2.5&&chapterTime<12)prompt=padActive?'左摇杆　沿窗横移':touch?'沿窗横移':'A / D　沿窗横移';
    if(chapter==='rail'&&observe()&&!acknowledged)prompt=use+'　向妈妈挥手';
    if(chapter==='encounter'&&chapterTime>1.3&&chapterTime<4.2&&!enemy.dead&&!turning&&facing(enemy.x,enemy.z)<.62)prompt=padActive?'B　回头':touch?'滑动回头':'Q　回头';
    if(atDoor()&&chapter==='encounter'&&!doorMoving&&doorOpen===0)prompt=use+'　拉开车门';
    if(chapter==='encounter'&&!weapon.visible&&range(supplies.position.x,supplies.position.z)<2.6&&chapterTime>2.6&&!atPouch())prompt='低头　乘警的应急包在脚边';
    if(chapter==='encounter'&&atPouch())prompt=use+'　拿起乘警的装备';
    if(chapter==='bridge'&&!phoneTime)prompt=use+'　接妈妈的电话';
    if(chapter==='meet'&&atCart())prompt=use+'　从围巾下拿起车票';
    if(campaign())prompt=campaign().prompt(player)||'';
    if(touch||padActive)prompt=prompt.replace(/^E\s*[·｜|]?\s*/,use+'　');
    if(reloadLeft>0)prompt=theme==='palace'?'搭箭…':'正在换弹…';
    if(!prompt&&rounds===0&&reserve>0)prompt=padActive?'X　补充弹药':touch?'点按换弹':theme==='palace'?'R　搭箭':'R　换弹';
    if(!padActive&&!touch&&!document.pointerLockElement&&!lookHeld&&!prompt&&elapsed<10)prompt='按住画面拖动环顾，或使用方向键';
    if(holdingNote)prompt=(theme==='rail'?use+' 翻面　':'')+(padActive?'十字键下 收起':touch?'物证 收起':'I 收起');
    hud.classList.toggle('reading',holdingNote);
    positionUseHint(!holdingNote&&(prompt.startsWith(use+' ')||prompt.startsWith(use+'　')));
    setText('prompt',prompt);show('prompt',Boolean(prompt));
    let location='一号车厢';
    if(player.x< -1.6)location='一站台';if(player.z>=10.15)location='人行天桥';
    if(player.x>7.8&&player.z<10.15)location='二站台';
    if(campaign())location=campaign().location(player);
    audio?.setZone?.(expedition?(theme==='palace'?'courtyard':'hall'):chapter==='annex'?'hall':player.z>10?'bridge':player.x< -1.6||player.x>7.8?'platform':'car');
    setText('location',books[theme][0]+' / '+location);
    const hintNeeded=aidTime>0||(window.NightSettings?.navigation==='guided'&&chapterTime>14);
    if(hintNeeded){
      const waypoint=target();if(!waypoint){compass.textContent='';return;}
      const [x,z,name]=waypoint;
      const bearing=Math.atan2(player.x-x,player.z-z);
      const rel=Math.atan2(Math.sin(player.yaw-bearing),Math.cos(player.yaw-bearing));
      const arrow=Math.abs(rel)>2.48?'↓':rel>.65?'→':rel<-.65?'←':'↑';
      compass.textContent=arrow+'  '+name+'  '+Math.round(range(x,z))+' m';
    }else if(compass.textContent)compass.textContent='';
  }
  let projectPoint;
  function positionUseHint(enabled){
    const label=el('prompt');
    let point;
    if(enabled){
      if(campaign())point=campaign().focusPoint?.(player);
      else if(atPouch())point=supplies.position.toArray();
      else if(atDoor()&&chapter==='encounter')point=[-1.42,1.26,5.83];
      else if(chapter==='meet'&&atCart())point=[9.58,.65,-3.3];
      else if(observe())point=[1.49,1.6,-3.05];
    }
    if(point){
      projectPoint??=new THREE.Vector3();
      projectPoint.fromArray(point).project(camera);
      if(projectPoint.z>=-1&&projectPoint.z<1&&Math.abs(projectPoint.x)<.8&&Math.abs(projectPoint.y)<.69){
        label.dataset.anchored='true';
        label.style.setProperty('--use-x',(50+projectPoint.x*50)+'%');
        label.style.setProperty('--use-y',(46-projectPoint.y*50)+'%');
        return;
      }
    }
    if(label.hasAttribute('data-anchored'))label.removeAttribute('data-anchored');
  }
  function draw(dt,playing){
    const prevYaw=camera.rotation.y,prevPitch=camera.rotation.x;
    const motionScale=window.NightSettings?.reducedMotion?0:1;
    const bob=playing?motion.bob*motionScale:0, breathing=motionScale*Math.sin((playing?elapsed:menuTime)*1.3);
    const pitch=player.pitch+weapon.fire*.016*motionScale+bob*Math.sin(cycle*2)*.002+breathing*.0008;
    camera.position.set(player.x+Math.cos(player.yaw)*Math.sin(cycle)*.012*bob,ground(player.x,player.z)+1.62+Math.sin(cycle*2)*.016*bob+breathing*.002,player.z);
    camera.rotation.set(pitch,player.yaw,motion.roll*.5*motionScale,'YXZ');
    const phone=chapter==='bridge'&&!phoneTime&&chapterTime<6,boarding=['window','shift','rail','depart'].includes(chapter);
    const raised=isAiming()&&weapon.visible&&reloadLeft<=0&&!holdingNote&&!phone;
    const nextFov=camera.fov+((raised?52:67)-camera.fov)*(1-Math.exp(-dt*12));
    if(Math.abs(nextFov-camera.fov)>.005){camera.fov=nextFov;camera.updateProjectionMatrix();}
    torch.intensity=lampOn?(theme==='palace'?9:18):0;flash.intensity=theme!=='palace'&&weapon.fire>.48?(weapon.fire-.48)*65:0;
    world?.update(dt,chapter,player);annex?.lightAt(player);if(!playing)expedition?.preview?.(dt);
    const level=playing&&!muted&&localSpeaker?audio?.voiceLevel?.()||0:0;
    mother.voice=localSpeaker===mother?level:0;attendant.voice=localSpeaker===attendant?level:0;
    mother.nodTime=Math.max(0,(mother.nodTime||0)-dt*1.12);
    actors.update(dt,{camera,mother,attendant:playing&&attendant.visible?attendant:null,infected:enemy,weapon:{visible:false}});
    const ready=weapon.fire>.1||enemy.visible&&!enemy.dead?1:motion.speed>3.6?.12:campaign()?.52:chapter==='bridge'?.55:.10;
    hands.update(dt,{camera,moving:playing&&moving,speed:playing?motion.speed:0,
      yawDelta:Math.atan2(Math.sin(player.yaw-prevYaw),Math.cos(player.yaw-prevYaw)),
      pitchDelta:pitch-prevPitch,fire:weapon.fire,reload:weapon.reload,ready:Math.max(0,ready-grab),use:grab,motionScale,lampOn,ads:raised&&!holdingNote?1:0,
      visible:playing&&weapon.visible&&!holdingNote&&!phone});
    if(cameraFinish)cameraFinish.render(scene);else renderer.render(scene,camera);
    hands.render(renderer);
    journeyHands?.render(renderer,camera.aspect,playing&&!holdingNote&&(boarding||phone)?(phone?'phone':'ticket'):null,dt,!motionScale,mother.nodTime);
    if(playing&&paper)paper.render(renderer,camera.aspect,holdingNote,dt,!motionScale);
    el('crosshair').hidden=holdingNote||!weapon.visible||phone;
    el('ammo').parentNode.hidden=!weapon.visible;
  }
  function animate(now){
    requestAnimationFrame(animate);
    const gap=lastTime?(now-lastTime)/1000:1/60;lastTime=now;
    if(!renderer||document.hidden)return;
    const dt=Math.min(.07,gap);
    if(mode==='menu'){menuTime+=dt;weapon.fire=0;player.yaw=entry.yaw;draw(dt,false);return;}
    if(mode==='result'&&el('resultPanel').classList.contains('completed')){menuTime+=dt;draw(dt,false);return;}
    if(mode!=='play')return;
    elapsed+=dt;captionTime-=dt;aidTime-=dt;if(captionTime<=0)show('subtitle',false);
    cooldown=Math.max(0,cooldown-dt);invulnerable=Math.max(0,invulnerable-dt);
    damage=Math.max(0,damage-dt*1.6);
    hitTimer=Math.max(0,hitTimer-dt);impacts.tick(dt);
    weapon.fire=Math.max(0,weapon.fire-dt*8);enemy.hit=Math.max(0,enemy.hit-dt*4);grab=Math.max(0,grab-dt*1.6);
    if(doorMoving){doorTime=Math.min(1,doorTime+dt/.95);doorOpen=doorTime*doorTime*(3-2*doorTime);world.setDoorOpen(doorOpen);if(doorTime===1)doorMoving=false;}
    if(reloadLeft>0){
      reloadLeft=Math.max(0,reloadLeft-dt);
      if(reloadLeft===0){const count=Math.min(magSize-rounds,reserve);rounds+=count;reserve-=count;status();}
    }
    weapon.reload=reloadLeft>0?1-reloadLeft/reloadDuration:0;
    pad=window.NightPad?.read()||null;
    if((trigger||pad?.fire)&&rounds>0)fire();
    move(dt);story(dt);if(mode!=='play')return;
    attack(dt);if(mode!=='play')return;
    draw(dt,true);hints();
    vignette.style.opacity=String(damage*.84);
    const reticle=el('crosshair');reticle.classList.toggle('hit',hitTimer>0);reticle.classList.toggle('fatal',hitTimer>0&&enemy.dead);
    reticle.style.setProperty('--gap',(isAiming()?4:6+motion.bob*2+weapon.fire*5).toFixed(1)+'px');
    const threat=enemy.visible&&!enemy.dead?cap(1-range(enemy.x,enemy.z)/18,.25,1):chapter==='rail'?.5:.08;
    tension+=(threat-tension)*(1-Math.exp(-dt*1.2));audio?.setTension?.(tension);
    if(gap<.5){sampling+=gap;sampleFrames++;}
    if(sampleFrames>=120){
      if(sampling/sampleFrames>.026&&renderScale>.65){
        renderScale=Math.max(.65,renderScale*.89);resize();
      }
      sampling=0;sampleFrames=0;
    }
  }
  const down=e=>{
    if(e.altKey&&e.code==='Enter'){e.preventDefault();if(!e.repeat)changeScreen();return;}
    if(e.code==='Escape'){
      if(!el('helpPanel').hidden){show('helpPanel',false);el('help').focus();return;}
      if(mode==='play')pause();else if(mode==='pause')resume();return;
    }
    if(mode!=='play')return;
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','PageUp','PageDown'].includes(e.code))e.preventDefault();
    keys.add(e.code);if(e.repeat)return;
    if(e.code==='KeyE')interact();if(e.code==='KeyR')reload();if(e.code==='KeyQ')turn();
    if(e.code==='KeyF')fire();if(e.code==='KeyH')aidTime=7;if(e.code==='KeyI')holdNote();
    if(e.code==='KeyL'){lampOn=!lampOn;cue('switch');}
  };
  addEventListener('keydown',down);addEventListener('keyup',e=>keys.delete(e.code));
  document.addEventListener('pointerlockchange',()=>{
    const locked=document.pointerLockElement===view;
    if(wasLocked&&!locked&&mode==='play'&&performance.now()>screenGrace)pause();
    document.documentElement.classList.toggle('captured',locked);
    wasLocked=locked;
  });
  addEventListener('blur',()=>{if(mode==='play')pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause();});
  document.addEventListener('mousemove',e=>{
    if(mode==='play'&&document.pointerLockElement===view)look(e.movementX*.00235,e.movementY*.00235);
  });
  // Mouse button chords get a mousedown for each button. Pointer events alone
  // only report the first button press and the very last release.
  view.addEventListener('mousedown',e=>{
    if(mode!=='play')return;
    if(e.button===2)aimed=true;
    if(e.button===0&&document.pointerLockElement===view){trigger=true;fire();}
  });
  addEventListener('mouseup',e=>{if(e.button===2)aimed=false;if(e.button===0)trigger=false;});
  view.addEventListener('pointerdown',e=>{
    if(mode!=='play'||e.pointerType==='touch'||e.button!==0||document.pointerLockElement===view)return;
    lookHeld=true;
    input.drag={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0};view.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointermove',e=>{
    const d=input.drag;if(!d||e.pointerId!==d.id||mode!=='play'||document.pointerLockElement===view)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;d.travel+=Math.abs(dx)+Math.abs(dy);
    look(dx*.005,dy*.005);d.x=e.clientX;d.y=e.clientY;
  });
  addEventListener('pointerup',e=>{if(e.button===0){lookHeld=false;if(input.drag&&input.drag.travel<7)fire();input.drag=null;}});
  view.addEventListener('contextmenu',e=>e.preventDefault());
  view.addEventListener('pointercancel',()=>input.drag=null);
  let stickId=null,lookId=null,lastLookX=0,lastLookY=0;
  function joystick(e){
    const b=el('movePad').getBoundingClientRect();
    let dx=(e.clientX-b.left-b.width/2)/(b.width*.36),dy=(e.clientY-b.top-b.height/2)/(b.height*.36);
    const norm=Math.max(1,Math.hypot(dx,dy));dx/=norm;dy/=norm;
    input.stride=dx;input.forward=-dy;el('stick').style.transform='translate('+dx*b.width*.26+'px,'+dy*b.height*.26+'px)';
  }
  el('movePad').onpointerdown=e=>{if(stickId!==null)return;stickId=e.pointerId;e.target.setPointerCapture(e.pointerId);joystick(e);};
  el('movePad').onpointermove=e=>{if(e.pointerId===stickId)joystick(e);};
  el('movePad').onpointerup=el('movePad').onpointercancel=e=>{if(e.pointerId===stickId){stickId=null;input.stride=0;input.forward=0;el('stick').style.transform='none';}};
  el('lookPad').onpointerdown=e=>{if(lookId!==null)return;lookId=e.pointerId;lastLookX=e.clientX;lastLookY=e.clientY;e.target.setPointerCapture(e.pointerId);};
  el('lookPad').onpointermove=e=>{if(e.pointerId!==lookId)return;look((e.clientX-lastLookX)*.006,(e.clientY-lastLookY)*.005);lastLookX=e.clientX;lastLookY=e.clientY;};
  el('lookPad').onpointerup=el('lookPad').onpointercancel=e=>{if(lookId===e.pointerId)lookId=null;};
  el('touchUse').onclick=interact;el('touchFire').onclick=fire;el('touchReload').onclick=reload;
  if(el('noteButton'))el('noteButton').onclick=holdNote;
  el('start').onclick=el('restart').onclick=el('pauseRestart').onclick=start;
  el('retry').onclick=el('continueGame').onclick=()=>start(true);
  el('fullStart').onclick=()=>{screenGrace=performance.now()+900;start();changeScreen(true);};
  for(const b of document.querySelectorAll('[data-screen]'))b.onclick=()=>changeScreen();
  el('pause').onclick=pause;el('resume').onclick=resume;el('pauseHome').onclick=el('resultHome').onclick=home;
  el('help').onclick=()=>{show('helpPanel',true);el('helpClose').focus();};
  el('helpClose').onclick=()=>{show('helpPanel',false);el('help').focus();};
  el('sound').onclick=()=>{muted=!muted;audio?.setMuted(muted);setText('sound',muted?'声音 · 关':'声音 · 开');el('sound').setAttribute('aria-pressed',String(!muted));};
  async function warmScene(){
    const textures=new Set();
    scene.traverse(object=>{
      if(!object.material)return;
      const materials=Array.isArray(object.material)?object.material:[object.material];
      for(const material of materials){
        for(const value of Object.values(material)){
          if(value?.isTexture&&!value.isRenderTargetTexture)textures.add(value);
        }
      }
    });
    const ready=renderer.compileAsync(scene,camera);
    let slice=performance.now();
    for(const texture of textures){
      if(texture.image&&(!('complete' in texture.image)||texture.image.complete))renderer.initTexture(texture);
      if(performance.now()-slice>=7){await new Promise(requestAnimationFrame);slice=performance.now();}
    }
    await ready;
    // Compile alone leaves meshes outside the first view without GPU buffers.
    const warmTarget=new THREE.WebGLRenderTarget(48,48);
    warmTarget.texture.colorSpace=THREE.SRGBColorSpace;
    const surrounding=camera.clone(false);surrounding.fov=108;surrounding.aspect=1.5;surrounding.updateProjectionMatrix();
    const previous=renderer.getRenderTarget();
    try{
      for(const turn of [-Math.PI*2/3,Math.PI*2/3,Math.PI]){
        surrounding.rotation.y=camera.rotation.y+turn;
        renderer.setRenderTarget(warmTarget);renderer.render(scene,surrounding);renderer.setRenderTarget(previous);
        await new Promise(requestAnimationFrame);
      }
    }finally{renderer.setRenderTarget(previous);warmTarget.dispose();}
  }
  requestAnimationFrame(async()=>{
    if(!initialize())return;
    hp=100;rounds=magSize;reserve=36;cycle=0;elapsed=0;reloadLeft=0;weapon.fire=0;
    draw(1/60,false);reflectScreen();setText('fullStartLabel','正在准备场景…');
    await new Promise(requestAnimationFrame);
    try{await warmScene();}catch(error){console.warn('部分材质将在进入场景时加载',error);}
    reflectScreen();el('start').disabled=el('fullStart').disabled=false;
    requestAnimationFrame(animate);
  });
})();
