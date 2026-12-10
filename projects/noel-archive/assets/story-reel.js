const frameNumber = value => String(value).padStart(2, '0');
const speed = 24 / 1000; // CSS pixels per millisecond on the document timeline.
const wrap = (number, period) => ((number % period) + period) % period;

function node(tag, css, value) {
  const element = document.createElement(tag);
  element.className = css;
  if (value !== undefined) element.textContent = value;
  return element;
}

function makeFrame(photo, index) {
  const button = node('button', 'photo-card' + (photo.favorite ? ' liked' : ''));
  button.type = 'button';
  button.dataset.id = photo.id;
  button.dataset.frame = index;
  button.setAttribute('aria-label', '翻开「' + photo.title + '」 / Open ' + (photo.titleEn || photo.title));
  const exposure = node('span', 'thumb');
  const image = node('img', '');
  image.src = photo.src;
  image.alt = '';
  image.decoding = 'async';
  image.draggable = false;
  exposure.append(image);

  const caption = node('span', 'card-caption');
  const titles = node('span', 'film-titles');
  titles.append(node('strong', '', photo.title));
  if (photo.titleEn) {
    const english = node('span', 'film-title-en', photo.titleEn);
    english.lang = 'en';
    titles.append(english);
  }
  const edge = node('span', 'film-edge');
  const folio = node('span', 'frame-no', frameNumber(index + 1));
  folio.setAttribute('aria-hidden', 'true');
  edge.append(folio);
  const time = photo.story?.time || photo.date;
  if (time) edge.append(node('time', 'film-time', time));
  caption.append(titles, edge);
  button.append(exposure, caption);
  return button;
}

export function createStoryReel(album) {
  const reel = album.querySelector('#reel');
  const prev = album.querySelector('#prev-reel');
  const next = album.querySelector('#next-reel');
  const count = album.querySelector('#count');
  const play = node('button', 'film-playback');
  play.id = 'play-reel';
  play.type = 'button';
  const playText = node('span', '');
  const playIcon = node('i', '');
  playIcon.setAttribute('aria-hidden', 'true');
  play.append(playIcon, playText);
  prev.before(play);
  for (const [button, label] of [[prev,'上一格 / Previous frame'], [next,'下一格 / Next frame']]) {
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-controls', 'reel');
  }
  play.setAttribute('aria-controls', 'reel');
  reel.setAttribute('role', 'region');
  reel.setAttribute('aria-label', '冬夜胶卷 / Winter filmstrip');
  reel.setAttribute('aria-description', '左右方向键选片，回车翻开。Use the arrow keys to choose a print and Enter to open it.');
  reel.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight Home End');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let cards = [];
  let slots = [];
  let animations = [];
  let stride = 0;
  let atRest = 0;
  let started = null;
  let markerTimer = 0;
  let selected = null;
  let running = !reduced.matches;
  let explicitlyPaused = false;
  let inView = false;
  let hovering = false;
  let reading = false;
  let keyboard = false;
  let modalOpen = false;
  let drag = null;
  let pendingTouchPrint = null;
  let suppressClick = false;
  let manualAnimation = 0;
  let manualTarget = null;

  const clock = () => document.timeline.currentTime ?? performance.now();
  const position = (now = clock()) => atRest + (started === null ? 0 : (now - started) * speed);

  function select(index) {
    const card = cards[index];
    if (card === selected) return;
    selected?.removeAttribute('aria-current');
    if (selected) selected.tabIndex = -1;
    selected = card;
    if (card) {
      card.setAttribute('aria-current', 'true');
      card.tabIndex = 0;
    }
  }

  function updateMarker() {
    clearTimeout(markerTimer);
    if (!stride || !cards.length) return;
    const phase = position() / stride;
    const nearest = Math.floor(phase + .5);
    select(wrap(nearest, cards.length));
    if (started !== null) {
      markerTimer = setTimeout(updateMarker, Math.max(20, (nearest + .5 - phase) * stride / speed + 4));
    }
  }

  function syncButton() {
    playText.textContent = running ? '暂停' : '走片';
    play.dataset.english = running ? 'Pause' : 'Play';
    const name = running ? '暂停胶卷 / Pause filmstrip' : '继续走片 / Play filmstrip';
    play.title = name;
    play.setAttribute('aria-label', name);
    play.dataset.playing = String(running);
    for (const button of [prev,next,play]) button.disabled = cards.length < 2;
  }

  function reconcile() {
    const shouldMove = running && inView && !document.hidden && !modalOpen &&
      !hovering && !reading && !drag && !manualAnimation && animations.length > 0;
    if (shouldMove === (started !== null)) return;
    const now = clock();
    atRest = position(now);
    started = shouldMove ? now : null;
    for (const animation of animations) {
      if (shouldMove) {
        animation.play();
        animation.startTime = now - atRest / speed;
      } else {
        animation.pause();
        animation.currentTime = atRest / speed;
      }
    }
    updateMarker();
  }

  function seek(pixels) {
    atRest = slots.length && stride ? wrap(pixels, slots.length * stride) : 0;
    if (started !== null) started = clock();
    for (const animation of animations) animation.currentTime = atRest / speed;
    updateMarker();
  }

  function stopWinding() {
    cancelAnimationFrame(manualAnimation);
    manualAnimation = 0;
    manualTarget = null;
  }

  function windTo(index, focus = false, nearest = true) {
    if (!stride || !cards.length) return;
    stopWinding();
    const start = position();
    const cycle = stride * cards.length;
    let destination = index * stride;
    if (nearest) destination += Math.round((start - destination) / cycle) * cycle;
    running = false;
    explicitlyPaused = true;
    syncButton();
    reconcile();
    if (focus) {
      reading = true;
      cards[index].focus({preventScroll:true});
    }
    if (reduced.matches || focus || Math.abs(start - destination) < .5) {
      seek(destination);
      return;
    }
    const began = performance.now();
    function advance(now) {
      const progress = Math.max(0, Math.min(1, (now - began) / 330));
      seek(start + (destination - start) * (1 - (1 - progress) ** 3));
      manualAnimation = progress < 1 ? requestAnimationFrame(advance) : 0;
      if (!manualAnimation) manualTarget = null;
    }
    manualTarget = index;
    manualAnimation = requestAnimationFrame(advance);
  }

  function step(direction, focus = false, frame = null) {
    if (cards.length < 2) return;
    const index = frame ? Number(frame.dataset.frame) : manualTarget ?? Math.round(position() / stride);
    windTo(wrap(index + direction, cards.length), focus, !focus);
  }
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  play.onclick = () => {
    stopWinding();
    running = !running;
    explicitlyPaused = !running;
    hovering = reading = false;
    syncButton();
    reconcile();
  };

  function makeSlot(card) {
    const slot = node('div', 'film-slot');
    slot.append(card);
    return slot;
  }

  // Every exposure follows the same compositor clock. Its jump between
  // iterations takes place beyond both edges of the viewport.
  function layout(phaseInFrames = stride ? position() / stride : 0) {
    stopWinding();
    for (const animation of animations) animation.cancel();
    animations = [];
    started = null;
    clearTimeout(markerTimer);
    for (const slot of slots.slice(cards.length)) slot.remove();
    slots.length = cards.length;
    if (!cards.length) { stride = atRest = 0; return; }
    const style = getComputedStyle(reel);
    const width = slots[0].getBoundingClientRect().width;
    stride = width + parseFloat(style.columnGap);
    const leader = parseFloat(style.paddingLeft);
    atRest = phaseInFrames * stride;
    if (cards.length === 1 || !reel.clientWidth || !stride) { select(0); return; }
    // A short personal roll may fit entirely on a wide screen. Extra prints
    // fill the paper at the splice but only the original buttons enter the tab order.
    const copies = Math.ceil((reel.clientWidth + stride) / (cards.length * stride));
    for (let copy = 1; copy < copies; copy++) {
      for (const card of cards) {
        const print = node('span', card.className);
        print.dataset.echo = card.dataset.frame;
        print.setAttribute('aria-hidden', 'true');
        for (const child of card.children) print.append(child.cloneNode(true));
        const slot = makeSlot(print);
        slots.push(slot);
        reel.append(slot);
      }
    }
    const circumference = slots.length * stride;
    atRest = wrap(atRest, circumference);
    const from = circumference - stride - leader;
    const to = -stride - leader;
    for (const [index, slot] of slots.entries()) {
      const effect = new KeyframeEffect(slot, [
        {transform:'translate3d(' + from + 'px,0,0)'},
        {transform:'translate3d(' + to + 'px,0,0)'}
      ], {
        duration:circumference / speed, iterations:Infinity, fill:'both', easing:'linear',
        delay:-wrap(from - index * stride, circumference) / speed
      });
      const animation = new Animation(effect, document.timeline);
      animation.currentTime = atRest / speed;
      animations.push(animation);
    }
    updateMarker();
    reconcile();
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Tab' || e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') keyboard = true;
  }, true);
  document.addEventListener('pointerdown', () => { keyboard = false; }, true);
  reel.addEventListener('focusin', event => {
    const card = event.target.closest('button[data-frame]');
    if (!card || !keyboard) return;
    reading = true;
    reconcile();
    const box = card.getBoundingClientRect();
    const clip = reel.getBoundingClientRect();
    if (box.left < clip.left || box.right > clip.right) seek(Number(card.dataset.frame) * stride);
  });
  reel.addEventListener('focusout', event => {
    if (!reel.contains(event.relatedTarget)) { reading = false; reconcile(); }
  });
  reel.addEventListener('keydown', event => {
    const card = event.target.closest('button[data-frame]');
    if (!card || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    if (event.key.startsWith('Arrow')) step(event.key === 'ArrowRight' ? 1 : -1, true, card);
    else windTo(event.key === 'Home' ? 0 : cards.length - 1, true, false);
  });
  play.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      step(event.key === 'ArrowRight' ? 1 : -1);
    }
  });

  // A pointer parked over the reel during page load does not stop the film.
  reel.addEventListener('pointermove', event => {
    if (!drag) {
      if (event.pointerType === 'mouse' && (event.movementX || event.movementY) && !hovering) {
        hovering = true;
        reconcile();
      }
      return;
    }
    if (event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(event.clientY - drag.y))) return;
    if (!drag.moved) {
      drag.moved = true;
      reel.classList.add('hand-winding');
      drag.surface.setPointerCapture(event.pointerId);
    }
    seek(drag.start - dx);
  });
  reel.addEventListener('pointerleave', () => { hovering = false; reconcile(); });
  reel.addEventListener('pointerdown', event => {
    pendingTouchPrint = null;
    if (!event.isPrimary || event.button !== 0 || cards.length < 2) return;
    stopWinding();
    suppressClick = false;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, start:position(), time:event.timeStamp,
      moved:false, surface:event.target.closest('.photo-card') || reel};
    reconcile();
  });
  function release(event) {
    if (!drag || event.pointerId !== drag.id) return;
    suppressClick = drag.moved;
    if (!drag.moved && event.type === 'pointerup' && event.pointerType === 'touch' &&
        event.timeStamp - drag.time < 550 && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 9 &&
        drag.surface.matches('.photo-card') &&
        drag.surface.contains(document.elementFromPoint(event.clientX, event.clientY))) {
      pendingTouchPrint = drag.surface;
    }
    drag = null;
    reel.classList.remove('hand-winding');
    reconcile();
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  // Browsers may discard the first compatibility click just after a swipe.
  // Complete a stationary tap here while preserving native scroll and pinch.
  reel.addEventListener('touchend', event => {
    const print = pendingTouchPrint;
    pendingTouchPrint = null;
    if (!print || !event.cancelable || event.touches.length || event.changedTouches.length !== 1) return;
    event.preventDefault();
    print.focus({preventScroll:true});
    print.click();
  }, {passive:false});
  reel.addEventListener('wheel', event => {
    const delta = event.deltaX || (event.shiftKey ? event.deltaY : 0);
    if (!delta || !stride || cards.length < 2) return;
    event.preventDefault();
    stopWinding();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? reel.clientWidth : 1;
    seek(position() + delta * unit);
  }, {passive:false});
  reel.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) {
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const echo = event.target.closest('[data-echo]');
    if (echo) cards[Number(echo.dataset.echo)]?.click();
  }, true);

  reduced.addEventListener('change', () => {
    stopWinding();
    running = !reduced.matches && !explicitlyPaused;
    syncButton();
    reconcile();
  });
  document.addEventListener('visibilitychange', reconcile);
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; reconcile(); }).observe(reel);
  new MutationObserver(() => {
    modalOpen = !!document.querySelector('dialog[open]');
    if (modalOpen) hovering = false;
    reconcile();
  }).observe(document.body, {subtree:true, attributes:true, attributeFilter:['open']});
  let measuredWidth = 0;
  new ResizeObserver(() => {
    if (reel.clientWidth !== measuredWidth) {
      measuredWidth = reel.clientWidth;
      layout();
    }
  }).observe(reel);

  function render(photos) {
    const sameRoll = cards.length > 0 && cards[0].dataset.id === photos[0]?.id;
    const phase = sameRoll && stride ? position() / stride : 0;
    const focused = reel.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    cards = photos.map((photo, index) => {
      const card = makeFrame(photo, index);
      card.tabIndex = -1;
      return card;
    });
    slots = cards.map(makeSlot);
    reel.replaceChildren(...slots);
    selected = null;
    layout(phase);
    if (focused) cards.find(card => card.dataset.id === focused)?.focus({preventScroll:true});
    count.textContent = photos.length + ' 帧 / frames';
    syncButton();
  }
  return {render};
}
