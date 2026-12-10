/* Recorded Foley, character perspectives and a three-cue score for each chapter. */
(() => {
  'use strict';
  const lines=[
    '哎，妈在这儿。晃眼，你往旁边挪挪。','看见那截黄栏杆没？对，就从那儿过。','我上二站台等你。听见没？别下轨道。',
    '值班室还亮着。你听，有人按铃。','亮了。别晃，我看见你了。','哎，踩一下！这破轮子……又跑。','这下好了。',
    '灯低些。还有个孩子没出来。','嘘。东廊……有人摇铃。','门闩我来。你照着点儿，台阶滑。','孩子都进来了。把灯留给后面的人。',
    '等会儿。西边那只喇叭，谁忘了关？','咦？少了两个。你看一眼值日栏。','别推正门！听着，我敲两下。',
    '有人问起，就说夜班的人都出来了。','过了河，我还能接着找他。','一盏低，一盏高。中间那盏留黑，他们才认得。',
    '我鞋带……好了。路过广播室的话，让我留句话，省得他们回来找。','今天这堂课，咱们改日补。',
    '饭团还在侧袋里，别又压扁了。','妈在候车室。门从外面卡住了。','你怎么还在这儿？手给我。',
    '哥，你怎么还穿着爹的鞋？','他们抬走的是钱箱。药在那只破的里头。','你站稳，我把船撑过来。','这回我没叫错吧，哥。',
    '别开门！我顶着，你把明淑拉出来。','书包带卡住了。拉我，别拉包！','西门有人。要走那边，我来叫他们。','你先过去。我抓着门呢。'
  ];
  const clean=s=>s.replace(/[\s\p{P}]/gu,'');
  const phrases=lines.map(clean), random=(min,max)=>min+Math.random()*(max-min);
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const palettes={
    rail:{air:'room_rail',airGain:.29},
    palace:{air:'room_palace',airGain:.24},
    school:{air:'room_school',airGain:.20}
  };
  const attentive=new Set(['window','shift','bridge','meet','bedside','physician','lesson','pinned','knock','listen','bell','chimes','lamps','files','screen','hush']);
  const relieved=new Set(['release','choose','wake','leave','guide','gather','escort','egress','ending','exit','done']);
  const spaces={
    glass: {cut:3400,hp:135,pan:-.35,level:.92,wet:.13,taps:[.009,.022,.044]},
    radio: {cut:3700,hp:290,pan:-.13,level:.90,wet:.055,taps:[.022,.052,.09]},
    phone: {cut:3150,hp:370,pan:-.07,level:.98,wet:.015,taps:[.008,.014,.025]},
    classroom: {cut:7650,hp:110,pan:.21,level:.96,wet:.16,taps:[.019,.044,.090]},
    pa: {cut:3500,hp:300,pan:-.30,level:.86,wet:.32,taps:[.053,.115,.196]},
    gate: {cut:4700,hp:160,pan:.34,level:.91,wet:.18,taps:[.024,.058,.094]},
    garden: {cut:6600,hp:95,pan:.13,level:.96,wet:.11,taps:[.038,.091,.157]},
    close: {cut:9200,hp:75,pan:.05,level:.96,wet:.035,taps:[.015,.034,.057]}
  };
  const perspectives=['glass','glass','radio','radio','radio','close','close','garden','garden','garden','garden','pa','pa','gate','close','close','gate','close','pa',
    'glass','phone','close','close','garden','garden','close','classroom','close','classroom','gate'];
  window.createDepotAudio=function(){
    let ctx, master, limiter, reflections, effects, score, dialogue, airBus, musicDuck, airDuck;
    let active=false,muted=false,theme='rail',zone='car',tension=0,epoch=0;
    let airSource=null,voiceSource=null,voiceToken=0,clock,duckUntil=0;
    let story='',nextCue=0,hushUntil=0,scoreToken=0,scoreSource=null,scoreGain=null;
    let highSince=null,lowSince=null,inDanger=false,releasePlayed=false;
    let mouth, mouthWave, mouthUntil=0;
    let lastVoice='',lastVoiceAt=-10,nextGrowl=0,nextImpactVoice=0;
    const mix={music:1,voice:1,effects:1},buffers=new Map(),voices=new Set(),lastVariation=new Map();
    function slide(param,value,tc=.085){
      const t=ctx.currentTime;param.cancelScheduledValues(t);param.setTargetAtTime(value,t,tc);
    }
    function init(){
      if(ctx)return true;
      const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return false;
      try{ctx=new Context({latencyHint:'interactive'});}catch{return false;}
      const bus=(output,gain=1)=>{const b=ctx.createGain();b.gain.value=gain;b.connect(output);return b;};
      master=bus(ctx.destination,0); limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-8;limiter.knee.value=9;limiter.ratio.value=5;limiter.attack.value=.003;limiter.release.value=.15;limiter.connect(master);
      effects=bus(limiter);score=bus(limiter);dialogue=bus(limiter);musicDuck=bus(score);airDuck=bus(effects);airBus=bus(airDuck);
      // Filtered stereo early reflections share the effects fader. Distinct,
      // non-repeating taps suggest the lengths of the corridor and carriage.
      reflections=ctx.createGain();reflections.gain.value=.18;
      for(const [seconds,pan,level] of [[.031,-.63,.67],[.069,.79,.51],[.113,-.26,.27],[.18,.36,.15]]){
        const d=ctx.createDelay(.3);d.delayTime.value=seconds;const l=ctx.createBiquadFilter();l.type='lowpass';l.frequency.value=2800-seconds*5100;
        const g=ctx.createGain();g.gain.value=level; const p=ctx.createStereoPanner();p.pan.value=pan;reflections.connect(d).connect(l).connect(g).connect(p).connect(effects);
      }
      mouth=ctx.createAnalyser(); mouth.fftSize=512; mouth.smoothingTimeConstant=0;
      mouthWave=new Float32Array(mouth.fftSize);
      applyMix();return true;
    }
    function applyMix(){
      if(!ctx)return;
      slide(master.gain,active&&!muted?.86:0,.018);
      slide(effects.gain,mix.effects);slide(dialogue.gain,mix.voice);slide(score.gain,mix.music);
      slide(reflections.gain,theme==='palace'&&zone!=='car'?.07:zone==='bridge'?.09:zone==='platform'?.135:.23);
      slide(airBus.gain,palettes[theme].airGain*(theme==='rail'&&zone==='car'?.48:1),.38);
    }
    function getBuffer(key){
      if(buffers.has(key))return buffers.get(key);
      const encoded=window.DepotRecordings?.[key];if(!encoded)return Promise.resolve(null);
      const raw=atob(encoded),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      const ready=ctx.decodeAudioData(bytes.buffer).catch(()=>null);buffers.set(key,ready);return ready;
    }
    function stopVoice(source){
      if(!source)return;
      try{
        const now=ctx.currentTime;
        if(source.outputLevel){
          const gain=source.outputLevel.gain;
          gain.cancelScheduledValues(now);gain.setTargetAtTime(0,now,.005);
        }
        source.stop(now+.023);
      }catch{}
    }
    async function sample(key,options={}){
      if(!active||!ctx)return null;
      const generation=epoch,buf=await getBuffer(key);if(!buf||!active||generation!==epoch)return null;
      if(options.voiceToken!=null&&options.voiceToken!==voiceToken)return null;
      const start=Math.max(ctx.currentTime+.002,options.at||0),s=ctx.createBufferSource();
      s.buffer=buf;s.loop=!!options.loop;s.playbackRate.value=options.rate||1;
      const level=ctx.createGain(),pan=ctx.createStereoPanner();s.outputLevel=level;
      const amp=options.level??.36;
      const duration=Math.min(options.duration||Infinity,buf.duration/s.playbackRate.value);
      level.gain.setValueAtTime(options.attack?0:amp,start);
      if(options.attack)level.gain.linearRampToValueAtTime(amp,start+Math.min(options.attack,duration*.45));
      if(!s.loop&&options.release){const fade=Math.min(duration*.45,options.release);level.gain.setValueAtTime(amp,start+duration-fade);level.gain.linearRampToValueAtTime(0,start+duration);}
      pan.pan.value=clamp(options.pan||0,-1,1);
      const nodes=[level,pan];let end=s;
      if(options.cut){const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=options.cut;filter.Q.value=.45;end.connect(filter);end=filter;nodes.push(filter);}
      if(options.space){
        const sp=options.space;const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=sp.hp;hp.Q.value=.50;end.connect(hp);end=hp;nodes.push(hp);
        end.connect(mouth);
        sp.taps.forEach((time,i)=>{
          const delay=ctx.createDelay(.3),wall=ctx.createBiquadFilter(),tail=ctx.createGain(),side=ctx.createStereoPanner();
          delay.delayTime.value=time;wall.type='lowpass';wall.frequency.value=2700-i*350;
          tail.gain.value=sp.wet*(1-i*.27);side.pan.value=i%2?.54:-.50;
          end.connect(delay).connect(wall).connect(tail).connect(side).connect(dialogue);nodes.push(delay,wall,tail,side);
        });
      }
      end.connect(level).connect(pan).connect(options.bus||effects);
      if(!options.bus&&options.reflect!==false)pan.connect(reflections);
      voices.add(s);s.onended=()=>{voices.delete(s);s.disconnect();nodes.forEach(n=>n.disconnect());};
      s.start(start);if(!s.loop&&options.duration)s.stop(start+duration+.01);
      return s;
    }
    function variant(stem){
      const prev=lastVariation.get(stem)??Math.floor(Math.random()*3);
      const index=(prev+1+Math.floor(Math.random()*2))%3;lastVariation.set(stem,index);return stem+index;
    }
    function ambient(){
      stopVoice(airSource);airSource=null;
      if(!active)return;
      const generation=epoch;sample(palettes[theme].air,{bus:airBus,loop:true,level:1,cut:theme==='rail'?1250:theme==='palace'?4500:2650,attack:.8})
        .then(s=>{if(generation===epoch)airSource=s;else stopVoice(s);});
    }
    function fadeScore(seconds=.45){
      scoreToken++; const source=scoreSource,gain=scoreGain;
      scoreSource=scoreGain=null;
      if(!source)return;
      const t=ctx.currentTime;
      gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,Math.max(.015,seconds/4));
      try{source.stop(t+seconds);}catch{}
    }
    function hush(seconds){
      if(!ctx)return;
      const now=ctx.currentTime;hushUntil=Math.max(hushUntil,now+seconds);
      fadeScore(.33);
      nextCue=now+seconds;
    }
    function setStory(id){
      const stage=String(id||'');if(story===stage)return;
      const enteringRelief=relieved.has(stage)&&!relieved.has(story);
      story=stage;
      if(!relieved.has(stage))releasePlayed=false;
      if(!active)return;
      if(attentive.has(stage))hush(stage==='window'?7:3.3);
      if(enteringRelief&&!inDanger)nextCue=ctx.currentTime+.32;
    }
    async function scoreCue(kind){
      if(!active)return;
      fadeScore(kind==='danger'?.55:1.05);
      const token=scoreToken,generation=epoch;
      nextCue=Infinity;
      const buf=await getBuffer('score_'+theme+'_'+kind);
      if(token!==scoreToken||epoch!==generation||!active)return;
      if(!buf){nextCue=ctx.currentTime+3;return;}
      const t=ctx.currentTime,s=ctx.createBufferSource(),g=ctx.createGain();
      s.buffer=buf;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(kind==='danger'?.72:.82,t+(kind==='danger'?.27:.65));
      s.connect(g).connect(musicDuck);scoreSource=s;scoreGain=g;
      s.onended=()=>{s.disconnect();g.disconnect();if(s===scoreSource)scoreSource=scoreGain=null;};
      s.start(t);if(kind==='release')releasePlayed=true;
      nextCue=t+buf.duration+(kind==='danger'?random(1.8,4.6):kind==='release'?random(16,25):random(8,21));
    }
    function runClock(){
      if(!active)return;
      const now=ctx.currentTime;
      if(duckUntil&&now>=duckUntil){duckUntil=0;slide(musicDuck.gain,1,.56);slide(airDuck.gain,1,.41);}
      if(tension>.57){highSince??=now;lowSince=null;if(!inDanger&&now-highSince>.65){inDanger=true;nextCue=now;}}
      else if(tension<.23){lowSince??=now;highSince=null;if(inDanger&&now-lowSince>3.1){inDanger=false;nextCue=now+.46;}}
      else {highSince=null;lowSince=null;}
      if(now<hushUntil)return;
      let kind=inDanger?'danger':relieved.has(story)&&!releasePlayed?'release':'wait';
      if(now>=nextCue)scoreCue(kind);
    }
    function stopAll(){fadeScore(.04);epoch++;voiceToken++;mouthUntil=0;hushUntil=0;nextCue=0;highSince=lowSince=null;inDanger=false;for(const s of voices)stopVoice(s);airSource=voiceSource=null;duckUntil=nextImpactVoice=nextGrowl=0;lastVoice='';}
    function start(){
      if(!init())return;if(ctx.state!=='running')ctx.resume().catch(()=>{});
      if(active)return;active=true;nextCue=ctx.currentTime+(attentive.has(story)?4.5:2.2);
      slide(musicDuck.gain,1);slide(airDuck.gain,1);applyMix();ambient();runClock();clearInterval(clock);clock=setInterval(runClock,85);
    }
    function suspend(){
      if(!ctx||!active)return;active=false;clearInterval(clock);applyMix();stopAll();
      setTimeout(()=>{if(!active&&ctx.state==='running')ctx.suspend().catch(()=>{});},65);
    }
    function setTheme(id){
      if(!Object.hasOwn(palettes,id)||id===theme)return;
      theme=id;story='';releasePlayed=false;tension=0;
      if(ctx){stopAll();nextCue=ctx.currentTime+2.6;slide(musicDuck.gain,1);slide(airDuck.gain,1);applyMix();ambient();}
    }
    function setZone(id){if(id===zone)return;zone=id;applyMix();}
    function setTension(value){tension=clamp(Number(value)||0,0,1);}
    function setMix(values){for(const key of Object.keys(mix))if(Number.isFinite(values?.[key]))mix[key]=clamp(values[key],0,1);applyMix();}
    function setMuted(v){muted=!!v;applyMix();}
    function play(name,pan=0,distance=1){
      if(!active||muted)return;
      const now=ctx.currentTime+.005;
      const metres=clamp(Number(distance)||1,1,65);
      const attenuation=1/(1+.092*(metres-1));
      const airCut=16000/(1+.16*(metres-1));
      const hit=(key,amp,delay=0,rate=1,panOffset=0,cut=0,limit)=>sample(key,{at:now+delay,rate,pan:pan+panOffset,level:amp*attenuation,cut:Math.min(cut||16000,airCut),duration:limit,release:limit?.06:0});
      const take=(key,amp,delay=0,rate=1,add=0,cut=0)=>hit(variant(key),amp,delay,rate*random(.96,1.04),add,cut);
      switch(name){
        case 'trainDepart':hit('train_depart',.66,0,1,0,6700);break;
        case 'emergencyBrake':hush(2.4);hit('emergency_brake',.85,0,1,0,8200);break;
        case 'ringPhone':hush(1.7);hit('phone_ring',.50,0,1,-.12,3600);break;
        case 'knockSingle':hush(1.75);take('beam',.53,0,.92);break;
        case 'knock':case 'knockBack': {
          hush(name==='knockBack'?3.5:2.75);const beats=theme==='school'&&name==='knock'?[0,.34]:[0,name==='knock'?.16:.26,.51];
          const material=name==='knockBack'?'tin':theme==='rail'?'glass':'beam';
          beats.forEach((dt,i)=>take(material,i===beats.length-1?.44:.34,dt,name==='knock'?.83:.66));
          break;}
        case 'step':case 'stepPlatform':case 'stepBridge':{
          const floor=theme==='palace'?(zone==='car'?'wood':'grass'):theme==='school'?'concrete':name==='step'?'rubber':name==='stepBridge'?'wood':'concrete';
          take(floor,.37,0,.98,0,6100);if(name==='stepBridge'&&theme==='rail')take('plate',.075,.013,.59,0,1900);break;}
        case 'infectedStep':
          take(theme==='palace'?'grass':'concrete',.29,0,.72,0,2300);hit('cloth2',.14,.11,.73,.11,1400);
          if(now>=nextGrowl){take('growl',.32,.08,.91,0,3300);nextGrowl=now+random(3.9,6.1);}
          break;
        case 'fire':take('report',.97,0,1,0,13400);break;
        case 'bolt':hit('knifeSlice',.43,0,1.29);take('beam',.53,0,.9);hit('cloth1',.14,.045,1.7);break;
        case 'impact':
          take('thud',.70,0,.91);hit('cloth1',.31,.025,.78);
          if(now>=nextImpactVoice){take('growl',.45,.07,1.10,0,5300);nextImpactVoice=now+1.25;nextGrowl=now+2.6;}
          break;
        case 'miss':case 'ricochet':take(theme==='palace'?'beam':'plate',.26,.035,1.29);break;
        case 'reload':hit(theme==='palace'?'beltHandle1':'metalLatch',.45);hit('cloth2',.28,.27,.87);hit(theme==='palace'?'creak2':'metalClick',.49,.89,.84);break;
        case 'hurt':take('soft',.61,0,.80);take('thud',.23,.03,.72);break;
        case 'door':hit('metalLatch',.44);hit(theme==='rail'?'creak2':'doorOpen_2',.47,.07,theme==='rail'?1.3:.85);take(theme==='rail'?'clang':'beam',.40,.79,.75);break;
        case 'wheel':hit('creak1',.38,0,1.13);hit('metalLatch',.45,.24,.89);break;
        case 'pouch':case 'pickup':hit('handleSmallLeather',.45,0,1.1);hit('metalClick',.21,.17,.85);break;
        case 'switch':hit('metalClick',.34,0,1.41);break;
        case 'wipe':hit('cloth1',.37,0,.93);hit('cloth2',.29,.43,.84);break;
        case 'paper':case 'page':hit('bookFlip1',.52);break;
        case 'schoolBell':hit('instrument_bell',.46,0,.98,-.07,3200,1.65);hit('instrument_bell',.38,.46,.74,.12,2800,1.75);break;
        case 'bell':case 'chimeHigh':case 'chimeLow':hit(name==='chimeLow'?'instrument_gong':'instrument_bell',.55,0,name==='chimeHigh'?1.20:name==='bell'?.8:.83,0,4600,3.8);break;
        case 'intercom':hit('metalClick',.28,0,1.5);hit('cloth2',.16,.045,2.3,0,3000,.24);break;
        case 'meet':setStory('meet');break;
      }
    }
    function lineIndex(text){
      const plain=clean(String(text||''));return phrases.findIndex(s=>plain.includes(s));
    }
    function voiceDuration(text){return window.DepotVoiceLengths?.[lineIndex(text)]||0;}
    async function say(text){
      if(!active||muted||mix.voice<=.001||!text)return false;
      const index=lineIndex(text);if(index<0)return false;
      const key='voice-'+String(index+1).padStart(2,'0'),t=ctx.currentTime;
      if(lastVoice===key&&t-lastVoiceAt<1.6)return true;
      const token=++voiceToken;const audio=await getBuffer(key);
      if(!audio||token!==voiceToken||!active||muted)return false;
      lastVoice=key;lastVoiceAt=ctx.currentTime;stopVoice(voiceSource);
      const space=spaces[perspectives[index]];
      mouthUntil=ctx.currentTime+audio.duration;
      duckUntil=mouthUntil+.24;slide(musicDuck.gain,.22,.058);slide(airDuck.gain,.66,.082);
      voiceSource=await sample(key,{voiceToken:token,bus:dialogue,level:space.level,cut:space.cut,pan:space.pan,space});
      return !!voiceSource;
    }
    function voicePlaying(){return !!(active&&!muted&&mix.voice>.001&&ctx&&ctx.currentTime<mouthUntil);}
    function voiceLevel(){
      if(!voicePlaying())return 0;
      mouth.getFloatTimeDomainData(mouthWave);let squares=0;
      for(const value of mouthWave)squares+=value*value;
      return clamp((Math.sqrt(squares/mouthWave.length)-.008)*5.8,0,1);
    }
    return {start,suspend,setZone,setTheme,setStory,setTension,setMix,setMuted,play,say,voiceDuration,voiceLevel,voicePlaying};
  };
})();
