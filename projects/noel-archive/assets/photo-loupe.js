// Keep magnification on a separate layer so reel-to-viewer and page-turn
// animations retain the original photograph's geometry.
const scale = 2;
const clamp = value => Math.max(0, Math.min(1, value));

export function createPhotoLoupe() {
  let session = null;

  function position() {
    if (!session?.magnified) return;
    const { wrap, photo, detail, map, windowFrame, focus } = session;
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (!w || !h || !photo.naturalWidth || !photo.naturalHeight) return;
    const fit = Math.min(w / photo.naturalWidth, h / photo.naturalHeight);
    const zoomW = photo.naturalWidth * fit * scale;
    const zoomH = photo.naturalHeight * fit * scale;
    const travelX = Math.max(0, zoomW - w);
    const travelY = Math.max(0, zoomH - h);
    const x = travelX ? -focus.x * travelX : (w - zoomW) / 2;
    const y = travelY ? -focus.y * travelY : (h - zoomH) / 2;
    detail.style.width = zoomW + 'px';
    detail.style.height = zoomH + 'px';
    detail.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    session.travel = { x: travelX, y: travelY };

    const mapFit = Math.min(Math.min(80, w * .19) / zoomW, 54 / zoomH);
    map.style.width = zoomW * mapFit + 'px';
    map.style.height = zoomH * mapFit + 'px';
    windowFrame.style.width = Math.min(zoomW, w) * mapFit + 'px';
    windowFrame.style.height = Math.min(zoomH, h) * mapFit + 'px';
    windowFrame.style.transform = 'translate(' + Math.max(0, -x) * mapFit + 'px,' + Math.max(0, -y) * mapFit + 'px)';
  }

  function move({ x, y }) {
    if (!session?.magnified || !Number.isFinite(x) || !Number.isFinite(y)) return;
    session.focus = { x: clamp(x), y: clamp(y) };
    position();
  }

  function toggle() {
    if (!session || !session.photo.naturalWidth) return false;
    session.magnified = !session.magnified;
    const { wrap, button, label, glass, magnified } = session;
    session.touch = null;
    session.focus = { x: .5, y: .5 };
    wrap.classList.toggle('photo-magnified', magnified);
    button.setAttribute('aria-pressed', String(magnified));
    button.title = magnified ? '还原全幅相片 · Fit print' : '放大相片，移动指尖细看 · Zoom in and pan';
    label.textContent = magnified ? '还原 · Fit' : '细看 · Zoom 2×';
    glass.hidden = !magnified;
    position();
    return magnified;
  }

  function reset() {
    if (!session) return;
    const { wrap, glass, button, observer, listeners } = session;
    listeners.abort();
    observer.disconnect();
    wrap.classList.remove('photo-magnified');
    glass.remove();
    button.remove();
    session = null;
  }

  function mount(container) {
    reset();
    const wrap = container?.querySelector('.photo-wrap');
    const photo = wrap?.querySelector('.preview-photo:not(.departing-print)');
    if (!photo) return;
    const glass = document.createElement('div');
    glass.className = 'photo-loupe-glass';
    glass.setAttribute('aria-hidden', 'true');
    glass.hidden = true;
    const detail = new Image();
    detail.src = photo.currentSrc || photo.src;
    detail.alt = '';
    detail.draggable = false;
    detail.className = 'photo-loupe-detail';
    const map = document.createElement('span');
    map.className = 'photo-loupe-map';
    const miniature = new Image();
    miniature.src = detail.src;
    miniature.alt = '';
    const windowFrame = document.createElement('i');
    map.append(miniature, windowFrame);
    glass.append(detail, map);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'photo-loupe-button';
    button.setAttribute('aria-label', '相片双倍放大 · Zoom 2×');
    button.setAttribute('aria-pressed', 'false');
    button.title = '放大相片，移动指尖细看 · Zoom in and pan';
    button.innerHTML = '<span class="photo-loupe-icon" aria-hidden="true"></span><span>细看 · Zoom 2×</span>';
    const label = button.lastElementChild;
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const observer = new ResizeObserver(position);
    session = { wrap, photo, detail, glass, button, label, map, windowFrame, listeners, observer,
      magnified: false, focus: { x: .5, y: .5 }, travel: { x: 0, y: 0 }, touch: null };
    wrap.append(glass, button);
    observer.observe(wrap);
    button.disabled = !photo.naturalWidth;
    photo.addEventListener('load', () => { button.disabled = false; position(); }, options);
    button.addEventListener('click', toggle, options);
    // A gesture that starts on the magnifier control must not advance the reel.
    button.addEventListener('pointerdown', e => e.stopPropagation(), options);

    glass.addEventListener('pointerdown', e => {
      if (!e.isPrimary) return;
      e.stopPropagation();
      if (e.pointerType !== 'touch') return;
      glass.setPointerCapture(e.pointerId);
      session.touch = { id: e.pointerId, x: e.clientX, y: e.clientY, focus: { ...session.focus } };
    }, options);
    glass.addEventListener('pointermove', e => {
      if (!e.isPrimary) return;
      if (e.pointerType === 'touch') {
        const start = session.touch;
        if (start?.id !== e.pointerId) return;
        const travel = session.travel;
        move({
          x: travel.x ? start.focus.x - (e.clientX - start.x) / travel.x : .5,
          y: travel.y ? start.focus.y - (e.clientY - start.y) / travel.y : .5
        });
      } else {
        const box = glass.getBoundingClientRect();
        move({ x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height });
      }
    }, options);
    glass.addEventListener('lostpointercapture', () => { session.touch = null; }, options);
  }

  return { mount, toggle, move, reset, get magnified() { return session?.magnified ?? false; } };
}
