// This module is embedded in the gift alongside the shared tree renderer.
// It must stay usable from an offline file: URL in a fresh browser profile.
export function openGift(createTree) {
  const $ = id => document.getElementById(id);
  const {letter, theme, music, photos} = JSON.parse($('gift-data').textContent);
  const prints = document.querySelectorAll('img.paper-print');
  photos.forEach((photo, index) => { photo.src = prints[index].getAttribute('src'); });
  const recipient = letter.to;
  $('salute').textContent = '致 ' + recipient + ' · For you';
  $('letter-title').textContent = recipient + '，';
  $('message').textContent = letter.message;
  $('signature').textContent = '—— ' + letter.from;
  $('unseal').onclick = () => $('letter').showModal();
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
  }
  const audio = $('music');
  audio.src = music;
  audio.volume = 0.53;
  const sound = $('sound');
  function showMusicState() {
    sound.setAttribute('aria-pressed', String(!audio.paused));
    sound.setAttribute('aria-label', audio.paused ? '播放平安夜 · Play Silent Night' : '暂停平安夜 · Pause Silent Night');
    sound.firstChild.textContent = audio.paused ? '♫ 平安夜 ' : 'Ⅱ 平安夜 ';
  }
  audio.onplay = audio.onpause = showMusicState;
  showMusicState();
  sound.onclick = async () => {
    if (!audio.paused) { audio.pause(); return; }
    try { await audio.play(); }
    catch { sound.firstChild.textContent = '重试播放 · '; }
  };
  let current = 0;
  const tree = createTree($('tree'), {onSelect: id => openPrint(photos.findIndex(photo => photo.id === id))});
  tree.setTheme(theme);
  tree.setPhotos(photos);
  $('shake').onclick = () => tree.shake();
  function openPrint(index) {
    current = (index + photos.length) % photos.length;
    const photo = photos[current];
    $('image').src = photo.src;
    $('image').alt = photo.title;
    $('print-title').textContent = photo.title;
    for (const [id, value] of [['title-en',photo.titleEn], ['note',photo.note], ['note-en',photo.noteEn]]) {
      $(id).textContent = value || '';
      $(id).hidden = !value;
    }
    $('date').textContent = [photo.date, 'PRINT ' + (current + 1) + ' / ' + photos.length].filter(Boolean).join('   ·   ');
    tree.seekLetter(photo.id);
    if (!$('print').open) $('print').showModal();
    $('print').scrollTop = 0;
  }
  $('prev').onclick = () => openPrint(current - 1);
  $('next').onclick = () => openPrint(current + 1);
  document.querySelector('.paging').hidden = photos.length < 2;
  $('print').addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      openPrint(current + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  $('print').addEventListener('close', () => tree.seekLetter(null));
  const track = $('track');
  const group = document.createElement('div');
  group.className = 'group';
  for (const [index, photo] of photos.entries()) {
    const frame = document.createElement('button');
    frame.className = 'frame';
    frame.dataset.index = index;
    const image = new Image();
    image.alt = '';
    image.src = photo.src;
    const caption = document.createElement('span');
    const number = document.createElement('small');
    number.textContent = String(index + 1).padStart(2, '0');
    caption.append(number, document.createTextNode(photo.title));
    frame.append(image, caption);
    group.append(frame);
  }
  track.append(group);
  track.onclick = event => {
    const target = event.target.closest('button[data-index]');
    if (target) openPrint(Number(target.dataset.index));
  };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = $('film-toggle');
  let paused = reduced.matches, animation, groupWidth = 0;
  function syncMotion() {
    toggle.textContent = paused ? '播放胶卷 · Play' : '暂停胶卷 · Pause';
    toggle.setAttribute('aria-pressed', String(paused));
    if (!animation) return;
    const hold = paused || document.hidden || Boolean(document.querySelector('dialog[open]')) ||
      track.matches(':focus-within') || (matchMedia('(hover:hover)').matches && track.matches(':hover'));
    if (hold) animation.pause(); else animation.play();
  }
  function sizeFilm() {
    if (photos.length === 1) {
      toggle.hidden = true;
      track.style.marginInline = 'auto';
      return;
    }
    const width = group.getBoundingClientRect().width;
    if (!width) return;
    const wanted = 1 + Math.ceil(track.parentElement.clientWidth / width);
    while (track.children.length < wanted) {
      const clone = group.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      for (const button of clone.querySelectorAll('button')) button.tabIndex = -1;
      track.append(clone);
    }
    while (track.children.length > wanted) track.lastElementChild.remove();
    if (groupWidth !== width) {
      const position = groupWidth ? (Number(animation?.currentTime || 0) % (groupWidth * 50)) / (groupWidth * 50) : 0;
      animation?.cancel();
      groupWidth = width;
      animation = track.animate([{transform:'translateX(0)'},{transform:'translateX(-' + width + 'px)'}],
        {duration:width * 50, iterations:Infinity, easing:'linear'});
      animation.currentTime = position * width * 50;
    }
    syncMotion();
  }
  toggle.onclick = () => { paused = !paused; syncMotion(); };
  for (const event of ['pointerenter','pointerleave','focusin','focusout']) track.addEventListener(event, () => requestAnimationFrame(syncMotion));
  for (const dialog of document.querySelectorAll('dialog')) new MutationObserver(syncMotion).observe(dialog,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange', syncMotion);
  reduced.addEventListener('change', () => { paused = reduced.matches; syncMotion(); });
  new ResizeObserver(sizeFilm).observe(track.parentElement);
  document.documentElement.classList.add('gift-ready');
  sizeFilm();
}
