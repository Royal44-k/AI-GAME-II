/* Menu input and preferences shared by all three chapters. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const html = document.documentElement;
  const settingsKey = 'daybreak-settings';
  const storyKey = 'daybreak-stories-progress';
  function load(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  }
  const saved = load(settingsKey);
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const options = window.NightSettings = {
    sensitivity: Number.isFinite(saved.sensitivity) ? clamp(saved.sensitivity, .5, 1.8) : 1,
    reducedMotion: typeof saved.reducedMotion === 'boolean' ? saved.reducedMotion : matchMedia('(prefers-reduced-motion: reduce)').matches,
    largeSubtitles: saved.largeSubtitles === true,
    navigation: saved.navigation === 'guided' ? 'guided' : 'manual'
  };
  function renderSettings() {
    byId('sensitivity').value = String(options.sensitivity);
    byId('sensValue').value = options.sensitivity.toFixed(2) + '×';
    byId('reducedMotion').checked = options.reducedMotion;
    byId('largeSubtitles').checked = options.largeSubtitles;
    byId('navigation').checked = options.navigation === 'guided';
    html.classList.toggle('large-subtitles', options.largeSubtitles);
    for(const slider of document.querySelectorAll('[data-mix]')) slider.nextElementSibling.value = slider.value;
  }
  for(const key of Object.keys(options)) {
    const field = byId(key);
    field.addEventListener('input', () => {
      if(key === 'navigation') options.navigation = field.checked ? 'guided' : 'manual';
      else options[key] = field.type === 'checkbox' ? field.checked : Number(field.value);
      try { localStorage.setItem(settingsKey, JSON.stringify(options)); } catch {}
      renderSettings();
    });
  }
  for(const slider of document.querySelectorAll('[data-mix]')) {
    slider.addEventListener('input', () => { slider.nextElementSibling.value = slider.value; });
  }
  const panels = ['optionsPanel','helpPanel','pausePanel','resultPanel','menu'];
  const currentPanel = () => panels.map(byId).find(panel => !panel.hidden);
  function refreshChapters() {
    const story = load(storyKey);
    const requested = new URLSearchParams(location.search).get('chapter');
    html.dataset.story = [requested,story.last].find(k=>['rail','palace','school'].includes(k)) || 'rail';
    for(const link of document.querySelectorAll('[data-chapter]')) {
      const id = link.dataset.chapter;
      const progress = story[id] || {};
      link.dataset.finished = String(!!progress.finished);
      if(id === html.dataset.story) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
      const detail = [link.querySelector('span').textContent, link.querySelector('strong').textContent];
      let status = link.querySelector('.chapter-state');
      if(!status) {
        status = document.createElement('small');
        status.className = 'chapter-state';
        status.setAttribute('aria-hidden','true');
        link.append(status);
      }
      status.textContent = progress.finished ? '已通关' : progress.checkpoint ? '待续' : '';
      if(progress.finished) {
        detail.push('已通关');
        if(Number.isFinite(progress.bestSeconds)) {
          const s = Math.max(0,Math.floor(progress.bestSeconds));
          detail.push('最佳 '+Math.floor(s/60)+' 分 '+(s%60)+' 秒');
        }
      }
      if(progress.checkpoint) detail.push('已有检查点');
      link.setAttribute('aria-label',detail.join(' · '));
      link.title = detail.join(' · ');
    }
    const last = story[html.dataset.story];
    const restore = byId('continueGame');
    restore.title = typeof last?.checkpoint === 'string' ? '从「'+last.checkpoint+'」继续' : '从本章检查点继续';
  }
  addEventListener('storage', e => { if(e.key === storyKey) refreshChapters(); });
  addEventListener('daybreak-stories-progress', refreshChapters);
  new MutationObserver(() => { if(!byId('menu').hidden) refreshChapters(); }).observe(byId('menu'), {attributes:true,attributeFilter:['hidden']});
  let restoreFocus;
  function openSettings(button) {
    restoreFocus = button;
    renderSettings();
    byId('optionsPanel').hidden = false;
    byId('sensitivity').focus({preventScroll:true});
  }
  function closeSettings() {
    byId('optionsPanel').hidden = true;
    restoreFocus?.focus({preventScroll:true});
  }
  for(const button of document.querySelectorAll('[data-options]')) button.onclick = () => openSettings(button);
  byId('optionsClose').onclick = closeSettings;
  const focusable = panel => Array.from(panel.querySelectorAll('a[href],button:not(:disabled),input,summary'))
    .filter(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden');
  function focusInDirection(panel, dx, dy) {
    const candidates = focusable(panel);
    if(!candidates.length) return;
    const here = document.activeElement;
    if(!candidates.includes(here)) {
      const first = panel.id === 'menu' ? byId('fullStart') : candidates[0];
      first.focus();
      return;
    }
    if(dx && here.matches('input[type=range]')) {
      dx<0 ? here.stepDown() : here.stepUp();
      here.dispatchEvent(new Event('input',{bubbles:true}));
      return;
    }
    const rect = here.getBoundingClientRect(), x = rect.x + rect.width/2, y = rect.y + rect.height/2;
    let best = null, cost = Infinity;
    for(const target of candidates) {
      if(target===here) continue;
      const r = target.getBoundingClientRect(), tx = r.x+r.width/2-x, ty = r.y+r.height/2-y;
      const forward = dx*tx+dy*ty, lateral = Math.abs(dx*ty-dy*tx);
      if(forward<2 || (Math.abs(dy) && Math.abs(ty)<Math.min(rect.height,r.height)*.4)) continue;
      if(dx && lateral > Math.max(28,forward*.95)) continue;
      const distance = forward + lateral*2.7;
      if(distance < cost) { cost = distance; best = target; }
    }
    best?.focus();
  }
  function panelBack(panel) {
    if(panel.id==='optionsPanel') closeSettings();
    else if(panel.id==='helpPanel') byId('helpClose').click();
    else if(panel.id==='pausePanel') byId('resume').click();
    else if(panel.id==='resultPanel') byId('resultHome').click();
  }
  addEventListener('keydown', e => {
    if(!e.isTrusted) return;
    html.dataset.input = 'keyboard';
    const panel = currentPanel();
    if(!panel || e.altKey || e.ctrlKey || e.metaKey) return;
    if(e.code==='Escape' && panel.id==='optionsPanel') {
      e.preventDefault(); e.stopImmediatePropagation(); closeSettings(); return;
    }
    if(e.code==='Tab') {
      const list=focusable(panel), idx=list.indexOf(document.activeElement);
      if(list.length && (idx<0 || (e.shiftKey?idx===0:idx===list.length-1))) {
        e.preventDefault();list[e.shiftKey?list.length-1:0].focus();
      }
    }
    const dir = {ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.code];
    if(dir && !e.shiftKey) { e.preventDefault();focusInDirection(panel,...dir); }
  },true);
  addEventListener('pointerdown', e => { if(e.isTrusted) html.dataset.input=e.pointerType==='touch'?'touch':'keyboard'; }, true);
  addEventListener('pointermove', e => {
    if(e.isTrusted && e.pointerType==='mouse' && (e.movementX || e.movementY)) html.dataset.input='keyboard';
  }, true);
  const axes = {x:0,y:0,lookX:0,lookY:0,fire:false,aim:false};
  const neutral = () => Object.assign(axes,{x:0,y:0,lookX:0,lookY:0,fire:false,aim:false});
  window.NightPad = {read:() => axes};
  const previous = new Map();
  let activePad = -1, nextMove = 0, oldDirection = '', nextFrame = 0;
  let previousPanel = '';
  function axisPair(x,y) {
    const r=Math.hypot(x,y), magnitude=clamp((r-.17)/.83,0,1);
    return r ? [x/r*magnitude,y/r*magnitude] : [0,0];
  }
  function keyTap(code,key=code) {
    for(const event of ['keydown','keyup']) window.dispatchEvent(new KeyboardEvent(event,{code,key,bubbles:true}));
  }
  byId('touchHint').onclick=()=>keyTap('KeyH','h');
  byId('touchLight').onclick=()=>keyTap('KeyL','l');
  function pollPad(now) {
    nextFrame=requestAnimationFrame(pollPad);
    let list;
    try { list = navigator.getGamepads?.(); } catch { neutral(); return; }
    const pads=Array.from(list||[]).filter(p=>p && p.mapping==='standard');
    const pad=pads.find(p=>p.buttons.some(b=>b.pressed)||p.axes.some(a=>Math.abs(a)>.22)) || pads.find(p=>p.index===activePad) || pads[0];
    if(!pad){ neutral(); previous.clear();activePad=-1;return; }
    if(pad.index!==activePad){ activePad=pad.index;previous.clear(); }
    const held = i => !!pad.buttons[i]?.pressed;
    const pressed = i => held(i) && !previous.get(i);
    const [x,y]=axisPair(pad.axes[0]||0,pad.axes[1]||0);
    const [lookX,lookY]=axisPair(pad.axes[2]||0,pad.axes[3]||0);
    const activity=pad.buttons.some(b=>b.pressed) || x || y || lookX || lookY;
    if(activity){html.dataset.input='pad';}
    const panel=currentPanel();
    if(panel) {
      neutral();
      const direction = held(12)||y<-.55?'up':held(13)||y>.55?'down':held(14)||x<-.55?'left':held(15)||x>.55?'right':'';
      if(panel.id!==previousPanel){oldDirection='';nextMove=0;}
      if(direction && (direction!==oldDirection || now>=nextMove)){
        const delta={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[direction];
        focusInDirection(panel,...delta);nextMove=now+(direction===oldDirection?155:365);
      }
      oldDirection=direction;
      if(pressed(1))panelBack(panel);
      else if(pressed(9) && panel.id==='pausePanel')byId('resume').click();
      else if(pressed(0)||pressed(9) && panel.id==='menu'){
        const candidate=document.activeElement;
        const chosen=focusable(panel).includes(candidate)?candidate:panel.id==='menu'?byId('fullStart'):focusable(panel)[0];
        if(chosen?.matches('input[type=range]')) chosen.focus(); else chosen?.click();
      }
    } else {
      Object.assign(axes,{x,y,lookX,lookY,fire:held(7),aim:held(6)});
      if(pressed(9))byId('pause').click();
      else {
        for(const [button,code,key] of [[0,'KeyE','e'],[2,'KeyR','r'],[1,'KeyQ','q'],[3,'KeyL','l'],[12,'KeyH','h'],[13,'KeyI','i']]){
          if(pressed(button))keyTap(code,key);
        }
      }
    }
    previousPanel=panel?.id||'';
    for(let i=0;i<pad.buttons.length;i++)previous.set(i,held(i));
  }
  document.addEventListener('visibilitychange',()=>{
    cancelAnimationFrame(nextFrame);neutral();previous.clear();
    if(!document.hidden)nextFrame=requestAnimationFrame(pollPad);
  });
  renderSettings();refreshChapters();nextFrame=requestAnimationFrame(pollPad);
})();
