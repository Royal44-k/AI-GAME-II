const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const easeOut = 'cubic-bezier(.2,.74,.22,1)';

// Within the dark mat the enlarged print keeps its original aspect ratio.
function imageBounds(view, image) {
  const box = view.getBoundingClientRect();
  if (!image.naturalWidth || !image.naturalHeight) return box;
  const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  return new DOMRect(box.left + (box.width - width) / 2, box.top + (box.height - height) / 2, width, height);
}

function frameAt(box) {
  return { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' };
}

function visibleThumb(card, reel) {
  if (!card) return null;
  const thumb = card.querySelector('.thumb');
  const box = thumb.getBoundingClientRect();
  const clip = reel.getBoundingClientRect();
  const width = Math.min(box.right, clip.right, innerWidth) - Math.max(box.left, clip.left, 0);
  const height = Math.min(box.bottom, clip.bottom, innerHeight) - Math.max(box.top, clip.top, 0);
  return width > box.width * .7 && height > box.height * .6 ? thumb : null;
}

export function createAlbumMotion(reel, modal, stepPhoto) {
  let tilted = null;
  let pendingFrame = 0;
  let pointer;
  let flight = null;
  let touchStart = null;

  function releaseTilt() {
    cancelAnimationFrame(pendingFrame);
    pendingFrame = 0;
    tilted?.classList.remove('paper-tilt');
    tilted = null;
  }

  function tilt() {
    pendingFrame = 0;
    if (!tilted) return;
    const rect = tilted.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (pointer.x - rect.left) / rect.width * 2 - 1));
    const y = Math.max(-1, Math.min(1, (pointer.y - rect.top) / rect.height * 2 - 1));
    tilted.style.setProperty('--tilt-x', -y * 5 + 'deg');
    tilted.style.setProperty('--tilt-y', x * 6 + 'deg');
    tilted.style.setProperty('--shine-x', 50 + x * 45 + '%');
    tilted.style.setProperty('--shine-y', 50 + y * 45 + '%');
    tilted.style.setProperty('--image-x', x * -3 + 'px');
    tilted.style.setProperty('--image-y', y * -2 + 'px');
    tilted.classList.add('paper-tilt');
  }

  reel.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || reduced.matches || !finePointer.matches) return;
    const card = event.target.closest('.photo-card');
    if (card !== tilted) releaseTilt();
    if (!card) return;
    tilted = card;
    pointer = { x: event.clientX, y: event.clientY };
    if (!pendingFrame) pendingFrame = requestAnimationFrame(tilt);
  });
  reel.addEventListener('pointerleave', releaseTilt);
  reel.addEventListener('scroll', releaseTilt, { passive: true });
  reduced.addEventListener('change', releaseTilt);

  // Only horizontal gestures on the photo turn a page. Vertical gestures scroll the dialog.
  modal.addEventListener('pointerdown', event => {
    touchStart = event.pointerType === 'touch' && event.isPrimary && event.target.closest('.photo-wrap')
      ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
  });
  modal.addEventListener('pointercancel', () => { touchStart = null; });
  modal.addEventListener('pointerup', event => {
    const start = touchStart;
    touchStart = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.6) stepPhoto(dx < 0 ? 1 : -1);
  });

  function cancelFlight() {
    if (flight) { flight.animation.cancel(); flight.node.remove(); flight = null; }
    modal.classList.remove('print-arriving');
  }

  function fly(parent, image, from, to, opening) {
    const copy = document.createElement('img');
    copy.alt = '';
    copy.setAttribute('aria-hidden', 'true');
    copy.className = 'flying-print';
    copy.src = image.currentSrc || image.src;
    Object.assign(copy.style, frameAt(to));
    parent.append(copy);
    const smallFrame = { borderWidth: '5px 5px 9px' };
    const largeFrame = { borderWidth: '0px' };
    const animation = copy.animate([
      { ...frameAt(from), ...(opening ? smallFrame : largeFrame) },
      { ...frameAt(to), ...(opening ? largeFrame : smallFrame) }
    ], { duration: opening ? 390 : 280, easing: easeOut });
    flight = { animation, node: copy };
    animation.onfinish = () => {
      if (flight?.node === copy) cancelFlight();
    };
  }

  function open(card) {
    cancelFlight();
    releaseTilt();
    if (reduced.matches) return;
    const view = modal.querySelector('.preview-photo');
    const thumb = visibleThumb(card, reel);
    if (!thumb) {
      view.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 200 });
      return;
    }
    const image = thumb.querySelector('img');
    modal.classList.add('print-arriving');
    fly(modal, image, thumb.getBoundingClientRect(), imageBounds(view, image), true);
  }

  function close(card) {
    cancelFlight();
    const thumb = visibleThumb(card, reel);
    if (!thumb || reduced.matches) { modal.close(); return; }
    const image = thumb.querySelector('img');
    const from = imageBounds(modal.querySelector('.photo-wrap'), image);
    modal.close();
    fly(document.body, image, from, thumb.getBoundingClientRect(), false);
  }

  function turn(oldPhoto, step) {
    cancelFlight();
    if (reduced.matches || !oldPhoto) return;
    const view = modal.querySelector('.preview-photo');
    oldPhoto.classList.add('departing-print');
    oldPhoto.alt = '';
    oldPhoto.setAttribute('aria-hidden', 'true');
    view.parentNode.append(oldPhoto);
    const outgoing = oldPhoto.animate([
      { transform: 'translateX(0)', opacity: 1 },
      { transform: 'translateX(' + -step * 30 + '%)', opacity: 0 }
    ], { duration: 310, easing: easeOut });
    outgoing.onfinish = () => oldPhoto.remove();
    view.animate([
      { transform: 'translateX(' + step * 60 + '%)', opacity: .18 },
      { transform: 'translateX(0)', opacity: 1 }
    ], { duration: 370, easing: easeOut });
    for (const part of modal.querySelectorAll('.detail h2, .detail-text')) {
      part.animate([
        { transform: 'translateX(' + step * 18 + 'px)', opacity: 0 },
        { transform: 'translateX(0)', opacity: 1 }
      ], { duration: 300, delay: 45, easing: easeOut, fill: 'backwards' });
    }
  }

  return { open, close, turn, cancelFlight };
}
