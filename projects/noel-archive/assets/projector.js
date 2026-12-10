import {icon} from '../atmosphere.js';

const minimumExposure = 6500;
const number = value => String(value).padStart(2, '0');

export function createProjector({getPhotos, onChange = () => {}}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'winter-projector';
  dialog.setAttribute('aria-labelledby', 'projector-heading');
  dialog.innerHTML = `
    <header class="projector-header">
      <h2 id="projector-heading"><i class="projector-spool" aria-hidden="true"></i>冬夜放映 <em lang="en">Winter Cinema</em></h2>
      <div id="score-projector"></div><button type="button" data-exit>结束放映 <small lang="en">Exit</small><span aria-hidden="true">×</span></button>
    </header>
    <div class="projector-gate">
      <div class="projector-screen" role="group" aria-label="放映画面"></div>
    </div>
    <div class="projector-console">
      <div class="projector-caption" tabindex="0" role="region" aria-label="放映手记 · Screening notes" aria-live="polite" aria-atomic="true">
        <div class="projector-moment"><span class="projector-act"></span><time></time></div>
        <h3></h3><em class="projector-title-en" lang="en"></em>
        <p class="projector-note"></p><p class="projector-note-en" lang="en"></p>
      </div>
      <div class="projector-transport">
        <output class="projector-counter" aria-label="当前片格"></output>
        <button class="projector-jog" type="button" data-prev aria-label="上一帧 · Previous frame">${icon('left')}</button>
        <button class="projector-play" type="button" data-play autofocus><i aria-hidden="true"></i><span>播放</span><small lang="en">Play</small></button>
        <button class="projector-jog" type="button" data-next aria-label="下一帧 · Next frame">${icon('right')}</button>
      </div>
    </div>
    <div class="projector-exposure" aria-hidden="true"><b></b></div>
    <div class="projector-reel" role="group" aria-label="胶片选片带"></div>
    <p class="projector-hands" hidden>五指左右轻移换片，下移返回。两指停稳，播放或暂停。<br><span lang="en">Slide an open palm sideways to browse or down to leave. Hold two fingers still to play or pause.</span></p>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const screen = find('.projector-screen');
  const reel = find('.projector-reel');
  const caption = find('.projector-caption');
  const meter = find('.projector-exposure b');
  const play = find('[data-play]');
  function setGestureProgress(value) {
    play.style.setProperty('--gesture-hold', String(value));
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let slides = [], at = 0, playing = false, ended = false;
  let elapsed = 0, last = 0, raf = 0, revision = 0, notifiedOpen = false;
  let exposure = minimumExposure;

  function syncTransport() {
    const label = ended ? '重播' : playing ? '暂停' : '播放';
    const english = ended ? 'Replay' : playing ? 'Pause' : 'Play';
    play.querySelector('span').textContent = label;
    play.querySelector('small').textContent = english;
    play.setAttribute('aria-label', label + '放映 · ' + english);
    dialog.classList.toggle('is-playing', playing);
    caption.setAttribute('aria-live', playing ? 'off' : 'polite');
    find('.projector-counter').textContent = number(at + 1) + ' / ' + number(slides.length);
    for (const button of [play, find('[data-prev]'), find('[data-next]')]) {
      button.disabled = slides.length < 2;
    }
    meter.style.transform = 'scaleX(' + (elapsed / exposure) + ')';
  }

  async function project(photo, immediate) {
    const ticket = ++revision;
    const image = new Image();
    image.className = 'projector-image';
    image.alt = photo.title;
    image.src = photo.src;
    try {
      await image.decode();
    } catch {
      if (ticket === revision && dialog.open) {
        const message = document.createElement('p');
        message.className = 'projector-missing';
        message.textContent = '这张照片暂时无法显示，可以移到下一帧。';
        screen.replaceChildren(message);
      }
      return;
    }
    if (ticket !== revision || !dialog.open) return;
    const previous = screen.lastElementChild;
    screen.replaceChildren(...(previous ? [previous, image] : [image]));
    if (previous && !reduced.matches && !immediate) {
      previous.setAttribute('aria-hidden', 'true');
      previous.animate([{opacity: 1}, {opacity: 0}], {duration: 425, fill: 'forwards'});
      const transition = image.animate(
        [{opacity: 0, transform: 'scale(1.018)'}, {opacity: 1, transform: 'scale(1)'}],
        {duration: 540, easing: 'cubic-bezier(.18,.64,.36,1)'}
      );
      transition.onfinish = () => previous.remove();
    } else {
      previous?.remove();
    }
  }

  function show(index, immediate = false) {
    const oldFrame = reel.children[at];
    oldFrame?.removeAttribute('aria-current');
    at = index;
    elapsed = 0;
    ended = false;
    last = performance.now();
    const photo = slides[at];
    const frame = reel.children[at];
    frame.setAttribute('aria-current', 'true');
    const to = frame.offsetLeft - (reel.clientWidth - frame.offsetWidth) / 2;
    reel.scrollTo({left: to, behavior: immediate || reduced.matches ? 'instant' : 'smooth'});
    find('h3').textContent = photo.title;
    const setCaption = (selector, text) => {
      const field = caption.querySelector(selector);
      field.textContent = text || '';
      field.hidden = !text;
    };
    setCaption('.projector-title-en', photo.titleEn);
    setCaption('.projector-act', photo.story ? '第 ' + number(photo.story.chapter) + ' 幕 · Scene ' + number(photo.story.chapter) : '');
    const time = find('time');
    const moment = photo.story?.time || photo.date;
    time.textContent = moment || '';
    time.hidden = !moment;
    if (moment) time.dateTime = moment;
    else time.removeAttribute('datetime');
    setCaption('.projector-note', photo.note);
    setCaption('.projector-note-en', photo.noteEn);
    caption.scrollTop = 0;
    const words = photo.noteEn?.trim().split(/\s+/).filter(Boolean).length || 0;
    exposure = Math.max(minimumExposure, Math.min(60000, (photo.note?.length || 0) * 140 + words * 305));
    project(photo, immediate);
    syncTransport();
  }

  function advanceClock(now) {
    if (!playing || !dialog.open) return;
    elapsed += now - last;
    last = now;
    if (elapsed >= exposure) {
      if (at === slides.length - 1) {
        elapsed = exposure;
        ended = true;
        playing = false;
        syncTransport();
        return;
      }
      show(at + 1);
    }
    meter.style.transform = 'scaleX(' + elapsed / exposure + ')';
    raf = requestAnimationFrame(advanceClock);
  }

  function pause() {
    if (!playing) return;
    elapsed = Math.min(exposure, elapsed + performance.now() - last);
    cancelAnimationFrame(raf);
    playing = false;
    syncTransport();
  }

  function togglePlayback() {
    if (!dialog.open || slides.length < 2) return;
    if (playing) { pause(); return; }
    if (ended) show(0);
    playing = true;
    last = performance.now();
    syncTransport();
    raf = requestAnimationFrame(advanceClock);
  }

  function step(direction) {
    if (dialog.open && slides.length > 1 && direction) {
      show((at + slides.length + Math.sign(direction)) % slides.length);
    }
  }

  function buildReel() {
    const strip = document.createDocumentFragment();
    slides.forEach((photo, index) => {
      const frame = document.createElement('button');
      frame.type = 'button';
      frame.setAttribute('aria-label', '选看第' + (index + 1) + '帧，' + photo.title);
      frame.dataset.index = index;
      const miniature = new Image();
      miniature.alt = '';
      miniature.loading = 'lazy';
      miniature.src = photo.src;
      const mark = document.createElement('span');
      mark.textContent = number(index + 1);
      frame.append(miniature, mark);
      strip.append(frame);
    });
    reel.replaceChildren(strip);
  }

  function open(id) {
    if (dialog.open) return;
    slides = getPhotos().slice();
    if (!slides.length) return;
    buildReel();
    find('.projector-hands').hidden = !document.querySelector('#camera-mirror video')?.srcObject;
    dialog.showModal();
    notifiedOpen = true;
    show(Math.max(0, slides.findIndex(photo => photo.id === id)), true);
    onChange(true);
  }

  function cleanup() {
    if (dialog.open || !notifiedOpen) return;
    cancelAnimationFrame(raf);
    playing = false;
    notifiedOpen = false;
    setGestureProgress(0);
    ++revision;
    slides = [];
    screen.replaceChildren();
    reel.replaceChildren();
    onChange(false);
  }
  function close() {
    if (dialog.open) {
      dialog.close();
      cleanup();
    }
  }

  find('[data-prev]').onclick = () => step(-1);
  find('[data-next]').onclick = () => step(1);
  play.onclick = togglePlayback;
  caption.addEventListener('pointerdown', pause);
  caption.addEventListener('focus', pause);
  caption.addEventListener('wheel', pause, {passive: true});
  find('[data-exit]').onclick = close;
  reel.onclick = event => {
    const frame = event.target.closest('[data-index]');
    if (frame && +frame.dataset.index !== at) show(+frame.dataset.index);
  };
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    } else if (event.key === ' ' && !event.target.closest('button')) {
      event.preventDefault();
      togglePlayback();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  });
  dialog.addEventListener('close', cleanup);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  return {open, close, step, togglePlayback, setGestureProgress, isOpen: () => dialog.open};
}
