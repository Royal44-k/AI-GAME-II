import {createTree} from './tree.js';
import {setupCamera} from './assets/camera.js';
import {icon,decorateIcons,drawSky,musicBox} from './atmosphere.js';
import {demoPhotos} from './photos.js';
import {createAlbumMotion} from './assets/album-motion.js';
import {winterLight} from './assets/night-motion.js';
import {motionNotes} from './assets/motion-notes.js';
import {createPhotoLoupe} from './assets/photo-loupe.js';
import {handAlbum} from './assets/hand-album.js';
import {gestureGuide} from './assets/gesture-guide.js';
import {mountPostcard} from './assets/postcard.js';
import {createProjector} from './assets/projector.js';
import {createStoryReel} from './assets/story-reel.js';
import {createLetters} from './assets/winter-letters.js';
import {createHours} from './assets/winter-hours.js';
import {studioNotes} from './assets/art-sources.js';
import {openGiftMaker} from './assets/gift-maker.js';

const $=id=>document.getElementById(id);
function rememberView(key,value){
  const url=new URL(location.href);
  if(url.searchParams.get(key)===value)return;
  if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
  try{history.replaceState(history.state,'',url)}catch{/* Sandboxed readers can still move through the album. */}
}
const themes=[
  {id:'noel',title:'鎏金冬夜',english:'Gilded Noël',color:'#c7a363',description:'层层松针缀上红金挂饰，一束暖灯绕过旧相纸。'},
  {id:'frost',title:'雾凇来信',english:'Frost Letters',color:'#a5c3c8',description:'银蓝枝晶托住照片，把冬天的来信藏进薄霜。'},
  {id:'ribbon',title:'丝绒礼序',english:'Velvet Ribbon',color:'#a45561',description:'酒红丝带盘绕成树，每张相片都是待拆的礼物。'}
];
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const demoIds=new Set(demoPhotos.map(photo=>photo.id));
let photos=[...demoPhotos],theme=themes[0],selected=null,expanded=false,panel='';
let removingPhoto=false;
let toastTimeout;
const modal=$('modal'),content=$('modal-content'),reel=$('reel');
const filmRoll=createStoryReel($('album'));
const letters=createLetters({photos:demoPhotos,openPhoto:id=>showPhoto(id),onMarksChanged:updateTreePhotos});
const paperMotion=createAlbumMotion(reel,modal,stepPhoto);
const loupe=createPhotoLoupe();
let cardBack=null;
const projector=createProjector({getPhotos:()=>photos,onChange:()=>{placeScore();hands.syncView()}});
$('project-album').onclick=()=>projector.open();
let reelOrigin=null;
decorateIcons();
drawSky($('sky'));
const night=winterLight($('tree'),$('tree-canvas'));
const tree=createTree($('tree-canvas'),{onSelect:id=>showPhoto(id),onFocus:id=>{
  const p=photos.find(item=>item.id===id);
  $('tree-canvas').title=p&&!p.story?'翻开 / Open '+p.title:'';
}});
const hours=createHours({
  chapters:demoPhotos.filter(p=>p.story).sort((a,b)=>a.story.chapter-b.story.chapter),
  findPhoto:id=>photos.find(p=>p.id===id),
  onRead:id=>showPhoto(id),
  onSelect(id){
    const story=photos.find(p=>p.id===id)?.story;
    letters.pin(id);
    rememberView('hour',story?.time ?? null);
    tree.seekLetter(id);
    setExpanded(!!id,story?.chapter);
  }
});
const soundButton=$('sound');
let scoreState='paused', startPending=false;
function showScoreState(state){
  scoreState=state;
  const on=state==='playing';
  const label=on?'暂停平安夜 · Pause Silent Night':state==='error'?'重试播放平安夜 · Retry Silent Night':'播放平安夜 · Play Silent Night';
  soundButton.setAttribute('aria-pressed',String(on));
  soundButton.setAttribute('aria-label',label);
  soundButton.title=label;
  soundButton.dataset.state=state;
}
const music=musicBox(showScoreState);
soundButton.onclick=async()=>{
  if(startPending)return;
  if(scoreState==='playing'){music.stop();return}
  startPending=true;
  soundButton.setAttribute('aria-busy','true');
  try{await music.start()}catch{showScoreState('error');notify('乐声暂未响起。点「平安夜」可再试。 · Tap Silent Night to retry.')}
  finally{startPending=false;soundButton.removeAttribute('aria-busy')}
};
function placeScore(){
  const reading=panel==='photo' && modal.open;
  const projecting=projector.isOpen();
  const dock=projecting?$('score-projector'):reading?content.querySelector('.print-register'):$('score-home');
  if(dock && dock!==soundButton.parentElement){
    dock.append(soundButton);
    if(reading && !projecting)dock.removeAttribute('aria-hidden');
  }
  music.setReading(reading && !projecting);
}
$('motion-notes').onclick=()=>{
  display('motion',studioNotes(motionNotes()));
};
$('make-gift').onclick=()=>openGiftMaker({display,content,photos,theme:theme.id});
const db=new Promise((resolve,reject)=>{
  const req=indexedDB.open('noel-archive',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('memories',{keyPath:'id'});
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
});
function notify(message){const t=$('toast');t.textContent=message;t.hidden=false;clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>t.hidden=true,3800)}
async function writeMemories(change){
  const store=await db;
  await new Promise((resolve,reject)=>{
    const tx=store.transaction('memories','readwrite');
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error);
    try { change(tx.objectStore('memories')); }
    catch(error){ tx.abort(); reject(error); }
  });
}
function persist(items){
  return writeMemories(store=>{for(const item of items)store.put(item)});
}
function drawRoll(){
  filmRoll.render(photos);
  updateTreePhotos();
  hours.refreshTitle();
}
function updateTreePhotos(){tree.setPhotos(photos.map(p=>p.story?{...p,revealed:letters.hasRead(p.id)}:p))}
reel.onclick=e=>{const card=e.target.closest('button[data-id]');if(card)showPhoto(card.dataset.id,{card})};
function display(kind,html){
  const titles={photo:'回忆相片',guide:'指尖手记',demos:'场景试映',edit:'编辑回忆',motion:'动效手记',gift:'封一份礼物 · Make a gift'};
  panel=kind;
  loupe.reset();
  cardBack=null;
  content.innerHTML=html;
  modal.className=kind==='photo'?'modal-photo':'';
  modal.setAttribute('aria-label',titles[kind]);
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  if(kind!=='edit')$('close').focus({preventScroll:true});
  hands.syncView();
  placeScore();
}
function close(){
  if(!modal.open || removingPhoto)return;
  loupe.reset();
  if(panel==='photo'&&reelOrigin){
    paperMotion.close(reel.querySelector('[data-id="'+CSS.escape(selected)+'"]'));
  }else{
    paperMotion.cancelFlight();
    modal.close();
  }
}
modal.addEventListener('cancel',event=>{
  if(removingPhoto)event.preventDefault();
  else if(panel==='photo'){event.preventDefault();close()}
});
$('close').onclick=close;modal.addEventListener('click',e=>{const r=modal.getBoundingClientRect();if(e.target===modal&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))close()});
modal.addEventListener('close',()=>{
  if(modal.open)return;
  loupe.reset();cardBack=null;panel='';selected=null;tree.setActive(hours.current());hands.syncView();
  placeScore();
  if(reelOrigin){
    reel.querySelector('[data-id="'+CSS.escape(reelOrigin)+'"]')?.focus({preventScroll:true});
    reelOrigin=null;
  }
});
function showPhoto(id,{card=null,step=0}={}){
  const opening=!modal.open;
  const previousPhoto=step ? content.querySelector('.preview-photo') : null;
  if(opening)reelOrigin=card?.dataset.id || null;
  paperMotion.cancelFlight();
  const idx=photos.findIndex(p=>p.id===id);if(idx<0)return;const p=photos[idx];selected=id;tree.setActive(id);
  const caption=p.story?p.story.clue:p.note, translation=p.story?p.story.clueEn:p.noteEn;
  const folio=p.story?'平安夜 / Christmas Eve · '+p.story.time+' · '+p.story.chapter+' / 6':'相纸 / Print '+String(idx+1).padStart(2,'0');
  display('photo',`<div class="photo-wrap"><img class="preview-photo" src="${escapeHTML(p.src)}" alt="${escapeHTML(p.title)}"></div>
    <div class="detail"><p class="eyebrow dark">${p.story?.time==='00:00'?'圣诞零点 / Christmas midnight · 00:00 · 6 / 6':folio}</p>
    <div class="detail-head"><h2>${escapeHTML(p.title)}${p.titleEn?`<i lang="en">${escapeHTML(p.titleEn)}</i>`:''}</h2><span class="detail-nav"><button class="round" id="before" aria-label="上一张 · Previous">${icon('left')}</button><button class="round" id="after" aria-label="下一张 · Next">${icon('right')}</button></span></div>
    <p class="detail-text">${escapeHTML(caption)}${translation?`<i lang="en">${escapeHTML(translation)}</i>`:''}</p>
    <div class="detail-foot"><time>${escapeHTML(p.date||'')}</time><div><button id="favorite" aria-pressed="${!!p.favorite}" class="${p.favorite?'fav-on':''}">${icon('heart')}${p.favorite?'已收藏 · Saved':'收藏 · Save'}</button> <button id="edit">${icon('edit')}手记 · Edit</button></div></div></div>`);
  $('before').onclick=()=>stepPhoto(-1);$('after').onclick=()=>stepPhoto(1);$('edit').onclick=()=>editPhoto(photos.find(item=>item.id===id));
  const projectPrint=document.createElement('button');
  projectPrint.type='button';
  projectPrint.innerHTML=icon('film')+'从此放映 · Project';
  projectPrint.onclick=()=>projector.open(id);
  $('favorite').before(projectPrint);
  $('favorite').onclick=()=>{
    const current=photos.find(item=>item.id===id);
    if(current)saveFavorite(current,!current.favorite);
  };
  loupe.mount(content);
  cardBack=mountPostcard(content,p.story?{...p,revealed:letters.hasRead(p.id)}:p,p.story?.chapter??idx+1,loupe,letters.reveal);
  placeScore();
  if(p.story)content.querySelector('.postcard-switch')?.focus({preventScroll:true});
  if(p.story){
    const next=photos.find(item=>item.story?.chapter===p.story.chapter+1);
    const continuation=document.createElement('button');
    continuation.className='continue-letter';
    continuation.textContent=next?'下一封来信 · Next letter   '+next.story.time:'收起这卷信 · Close the letters';
    continuation.onclick=()=>{
      if(next)showPhoto(next.id,{step:1});
      else { close(); $('people').scrollIntoView({block:'center'}); }
    };
    content.querySelector('.letter-controls').after(continuation);
  }
  if(opening)paperMotion.open(card);
  else if(step)paperMotion.turn(previousPhoto,step);
}
function stepPhoto(step){const i=photos.findIndex(p=>p.id===selected);showPhoto(photos[(i+step+photos.length)%photos.length].id,{step})}
async function saveFavorite(photo,favorite){
  const updated={...photo,favorite};
  const button=$('favorite');
  if(button)button.disabled=true;
  try{
    await persist([updated]);
    photos=photos.map(p=>p.id===updated.id?updated:p);
    drawRoll();
    if(panel==='photo' && selected===photo.id){
      const current=$('favorite');
      current.setAttribute('aria-pressed',String(favorite));
      current.classList.toggle('fav-on',favorite);
      current.innerHTML=icon('heart')+(favorite?'已收藏 · Saved':'收藏 · Save');
    }
    return true;
  }catch{notify('本地保存失败，请检查浏览器存储空间。');return false}
  finally{if(button)button.disabled=false}
}
async function savePhoto(updated){
  try{await persist([updated]);photos=photos.map(p=>p.id===updated.id?updated:p);drawRoll();if(selected===updated.id)showPhoto(updated.id)}
  catch{notify('本地保存失败，请检查浏览器存储空间。')}
}
function editPhoto(p){
  display('edit',`<h2 class="dialog-title">编辑手记 <i lang="en">Edit this memory</i></h2><form class="edit-form"><label>照片标题 / Title<input name="title" maxlength="80" required></label><label>英文题名 / English title (optional)<input name="titleEn" lang="en" maxlength="160"></label><label>纪念日期 / Date<input name="date" type="date"></label><label>那一刻的故事 / Memory<textarea name="note" maxlength="1500"></textarea></label><label>英文手记 / English memory (optional)<textarea lang="en" name="noteEn" maxlength="3000"></textarea></label><div class="form-actions"><button class="primary" type="submit">保存手记 · Save</button><button type="button" id="cancel-edit">取消 · Cancel</button></div></form>`);
  const form=content.querySelector('form');
  for(const field of ['title','titleEn','date','note','noteEn'])form.elements[field].value=p[field]||'';
  form.elements.title.focus();
  form.onsubmit=async e=>{
    e.preventDefault();
    if(form.inert || form.hidden)return;
    const edits=Object.fromEntries(Array.from(new FormData(form),([key,value])=>[key,value.trim()]));
    if(!edits.title){form.elements.title.focus();return}
    form.inert=true;
    try { await savePhoto({...p,...edits}); }
    finally { form.inert=false; }
  };
  $('cancel-edit').onclick=()=>showPhoto(p.id);
  if(!demoIds.has(p.id))offerPhotoRemoval(form,p);
}
function offerPhotoRemoval(form,photo){
  const entry=document.createElement('button');
  entry.type='button';
  entry.className='remove-photo-entry';
  entry.textContent='移除相片 · Remove';
  form.querySelector('.form-actions').append(entry);
  const confirmation=document.createElement('section');
  confirmation.className='photo-removal';
  confirmation.hidden=true;
  confirmation.setAttribute('aria-labelledby','removal-title');
  confirmation.innerHTML=`<h2 class="dialog-title" id="removal-title">移除这张相片？ <i lang="en">Remove print?</i></h2>
    <p class="dialog-copy">《${escapeHTML(photo.title)}》和它的手记将从本机相册中移除。<br><span lang="en">This removes the photo and its note from this album on this device.</span></p>
    <div class="form-actions"><button type="button" class="primary" data-keep>保留相片 · Keep</button><button type="button" class="remove-photo-confirm">确认移除 · Remove</button></div>
    <p class="dialog-copy" role="status" aria-live="polite"></p>`;
  form.after(confirmation);
  const keep=confirmation.querySelector('[data-keep]');
  const remove=confirmation.querySelector('.remove-photo-confirm');
  const status=confirmation.querySelector('[role=status]');
  entry.onclick=()=>{
    form.hidden=true;
    confirmation.hidden=false;
    status.textContent='';
    keep.focus();
  };
  keep.onclick=()=>{
    confirmation.hidden=true;
    form.hidden=false;
    entry.focus();
  };
  remove.onclick=async()=>{
    if(removingPhoto)return;
    removingPhoto=true;
    keep.disabled=remove.disabled=$('close').disabled=true;
    status.textContent='正在移除… · Removing…';
    try {
      await writeMemories(store=>store.delete(photo.id));
    } catch {
      status.textContent='相片已保留。请重试。 · Your print is still here. Please retry.';
      return;
    } finally {
      removingPhoto=false;
      keep.disabled=remove.disabled=$('close').disabled=false;
    }
    const index=photos.findIndex(item=>item.id===photo.id);
    photos=photos.filter(item=>item.id!==photo.id);
    if(reelOrigin===photo.id)reelOrigin=photos[Math.min(index,photos.length-1)]?.id || null;
    drawRoll();
    close();
    notify('已从本机相册移除。 · Print removed.');
  };
}
function selectScene(id){
  const previousTheme=theme.id;
  theme=themes.find(t=>t.id===id)||themes[0];document.body.dataset.theme=theme.id;tree.setTheme(theme.id);
  rememberView('scene', theme.id);
  $('scene-name').innerHTML=theme.title+'<i lang="en">'+theme.english+'</i>';
  night.setScene(theme.id);
  if(theme.id!==previousTheme){night.resonate();music.accent('scene')}
  $('scene-dots').innerHTML=themes.map(t=>`<button class="swatch" type="button" style="--swatch:${t.color}" aria-label="${t.title}" title="${t.title}" aria-pressed="${t===theme}" data-scene="${t.id}"></button>`).join('');
}
$('scene-dots').onclick=e=>{const b=e.target.closest('[data-scene]');if(b)selectScene(b.dataset.scene)};
$('demos').onclick=()=>{
  display('demos',`<p class="eyebrow dark">SCENE STUDIES</p><h2 class="dialog-title">场景试映</h2>${themes.map(t=>`<button class="demo-option" data-scene="${t.id}"><img class="demo-sample" src="assets/scenes/${t.id}.webp" alt=""><span><strong>${t.title} <em>${t.english}</em></strong><small>${t.description}</small></span><span class="check">${t.id===theme.id?'✓':'→'}</span></button>`).join('')}`);
  content.querySelectorAll('[data-scene]').forEach(b=>b.onclick=()=>{selectScene(b.dataset.scene);close();$('tree').scrollIntoView({block:'start'})});
};
$('guide').onclick=()=>{
  display('guide',gestureGuide());
  const choices=content.querySelectorAll('[data-guide]');
  choices.forEach(choice=>choice.onclick=()=>{
    for(const item of choices){
      const selected=item===choice;
      item.setAttribute('aria-pressed',String(selected));
      document.getElementById(item.getAttribute('aria-controls')).hidden=!selected;
    }
  });
};
function setExpanded(value,chapter){
  if(!value && hours.current()){hours.clear();return}
  const changed=value!==expanded;
  if(changed)night.resonate();
  if(chapter)music.accent('hour',chapter);
  else if(changed)music.accent(value?'open':'gather');
  expanded=value;tree.setExpanded(value);
  const b=$('expand');
  b.setAttribute('aria-pressed',String(value));
  b.setAttribute('aria-label',value?'收拢照片':'展开照片');
  b.title=b.getAttribute('aria-label');
}
$('expand').onclick=()=>setExpanded(!expanded);
function shakeGlobe(){
  if(expanded)setExpanded(false);
  tree.shake();
  music.accent('snow');
}
$('shake-globe').onclick=shakeGlobe;
const hands=handAlbum({
  tree,loupe,projector,stepPhoto,shakeGlobe,postcard:()=>cardBack,
  stepHour:direction=>expanded && hours.step(direction), openHour:hours.open,
  isTreeOpen:()=>expanded,
  readWithTwo(){
    if(hours.open())return true;
    if(!expanded)return false;
    letters.openNext();return true;
  },
  mode(){
    if($('camera-dialog').open)return 'paused';
    if(projector.isOpen())return 'projector';
    return modal.open?(panel==='photo'?'photo':'paused'):'tree';
  },
  selectedPhoto:()=>photos.find(p=>p.id===selected),
  openTree:()=>setExpanded(true),
  returnOneLevel:()=>modal.open?close():setExpanded(false),
  nextScene(){
    selectScene(themes[(themes.indexOf(theme)+1)%themes.length].id);
    return theme.title;
  },
  collectPhoto:p=>saveFavorite(p,true)
});
setupCamera(hands.callbacks);
function setImmersive(on){$('tree').classList.toggle('immersive',on);const b=$('fullscreen');b.title=on?'退出全屏':'沉浸全屏';b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(on))}
$('fullscreen').onclick=async()=>{const on=!$('tree').classList.contains('immersive');setImmersive(on);
  try{if(on)await document.documentElement.requestFullscreen?.();else if(document.fullscreenElement)await document.exitFullscreen()}catch{/* CSS immersive layout also works in embedded browsers. */}};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)setImmersive(false)});
document.addEventListener('keydown',e=>{if(panel==='photo'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();stepPhoto(e.key==='ArrowLeft'?-1:1)}else if(e.key==='Escape'&&!modal.open)setImmersive(false)});
document.querySelectorAll('a.navlink,.brand').forEach(a=>a.onclick=()=>{document.querySelectorAll('a.navlink').forEach(n=>n.classList.toggle('current',n.hash===a.hash))});
async function preparePhoto(file){
  const url=URL.createObjectURL(file);try{const im=new Image();im.src=url;await im.decode();const ratio=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(im.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(im.naturalHeight*ratio));const cx=canvas.getContext('2d');cx.fillStyle='#f5f1e7';cx.fillRect(0,0,canvas.width,canvas.height);cx.drawImage(im,0,0,canvas.width,canvas.height);
    const now=new Date();const date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
    return {id:crypto.randomUUID(),title:file.name.replace(/\.[^.]+$/,'')||'冬日回忆',src:canvas.toDataURL('image/jpeg',.86),note:'',date,created:Date.now()};
  }finally{URL.revokeObjectURL(url)}
}
$('upload').onclick=()=>$('files').click();
$('files').onchange=async e=>{const files=Array.from(e.target.files);e.target.value='';if(!files.length)return;const button=$('upload');button.disabled=true;button.querySelector('span').textContent='保存中…';const added=[];let failed=0;
  try{for(const file of files){try{added.push(await preparePhoto(file))}catch{failed++}}
    if(added.length){await persist(added);photos=[...added,...photos];drawRoll();reel.scrollTo({left:0})}
    notify(added.length?'已挂上 '+added.length+' 张照片'+(failed?'，另有 '+failed+' 张无法读取。':'。'):'无法读取这些图片，请选择 JPG、PNG 或 WebP 照片。')
  }catch{notify('照片未能保存，请检查本地存储空间。 / Could not save. Check browser storage.')}finally{button.disabled=false;button.querySelector('span').textContent='添一张'}
};
selectScene(new URL(location.href).searchParams.get('scene') || 'noel');drawRoll();
hours.restore(new URL(location.href).searchParams.get('hour'));
try{
  const store=await db;const saved=await new Promise((resolve,reject)=>{const req=store.transaction('memories').objectStore('memories').getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
  if(saved.length){
    const changed=new Map(saved.map(p=>[p.id,p]));
    const restored=demoPhotos.map(original=>{
      const entry=changed.get(original.id);
      if(!entry)return original;
      return {...original,...entry,
        titleEn:entry.titleEn??(entry.title===original.title?original.titleEn:''),
        noteEn:entry.noteEn??(entry.note===original.note?original.noteEn:'')};
    });
    photos=[...saved.filter(p=>!demoIds.has(p.id)).sort((a,b)=>b.created-a.created),...restored];
    drawRoll();
  }
}catch{notify('浏览器的本地存储不可用，此次可浏览示例相册。')}
