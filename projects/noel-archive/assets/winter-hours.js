const locations = [
  ['灶边', 'At the stove'], ['门槛', 'The doorstep'], ['石桥', 'The stone bridge'],
  ['河埠', 'The river steps'], ['车站', 'The bus stop'], ['窗边', 'By the window']
];

export function createHours({chapters, findPhoto, onSelect, onRead}) {
  const stage = document.getElementById('tree');
  const stops = document.getElementById('hour-stops');
  const cover = document.getElementById('cover-title');
  const copy = document.getElementById('hour-copy');
  const wall = document.getElementById('hour-wall');
  const reset = document.getElementById('clock-reset');
  const letter = document.getElementById('dial-letter');
  let current = null;
  let revision = 0;

  const buttons = chapters.map((photo, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hour-stop';
    button.setAttribute('aria-label', [photo.story.time, ...locations[index]].join(' · '));
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = '<span class="dial-pin" aria-hidden="true"></span><time></time><span class="stop-place"></span>';
    button.querySelector('time').textContent = photo.story.time;
    button.querySelector('.stop-place').textContent = locations[index][0];
    button.addEventListener('click', () => choose(index));
    button.addEventListener('keydown', event => {
      const keys = {ArrowRight:(index+1)%chapters.length, ArrowLeft:(index+chapters.length-1)%chapters.length, Home:0, End:chapters.length-1};
      if (!(event.key in keys)) return;
      event.preventDefault();
      const next = keys[event.key];
      buttons[next].focus();
      choose(next);
    });
    stops.append(button);
    return button;
  });

  function choose(index) {
    const photo = chapters[index] ? findPhoto(chapters[index].id) : null;
    current = photo?.id || null;
    const version = ++revision;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    stage.classList.toggle('reading-hour', !!photo);
    document.getElementById('hours').classList.toggle('has-hour', !!photo);
    document.getElementById('clock-invite').hidden = !!photo;
    cover.hidden = !!photo;
    copy.hidden = !photo;
    reset.hidden = !photo;
    letter.hidden = !photo;
    if (photo) {
      const [place, english] = locations[index];
      copy.querySelector('time').textContent = photo.story.time;
      copy.querySelector('.story-dateline span').textContent = place;
      copy.querySelector('.story-dateline i').textContent = english;
      copy.querySelector('h2').textContent = photo.title;
      copy.querySelector('.hour-translation').textContent = photo.titleEn;
      copy.querySelector('.opening-lines p').textContent = photo.story.clue;
      copy.querySelector('.opening-lines p[lang=en]').textContent = photo.story.clueEn;
      letter.setAttribute('aria-label', '读这一封 · Read ' + photo.story.time);
      const image = new Image();
      image.alt = '';
      image.src = photo.src;
      image.decode().then(() => {
        if (version !== revision) return;
        wall.replaceChildren(image);
      }).catch(() => { if (version === revision) wall.replaceChildren(); });
    } else {
      wall.replaceChildren();
    }
    onSelect(current);
  }
  reset.addEventListener('click', () => {
    const previous = buttons[chapters.findIndex(p => p.id === current)];
    choose(-1);
    previous?.focus({preventScroll:true});
  });
  letter.addEventListener('click', () => { if (current) onRead(current); });
  return {
    current:() => current,
    restore(time){
      const index=chapters.findIndex(photo=>photo.story.time===time);
      if(index>=0) choose(index);
    },
    refreshTitle(){
      if (!current) return;
      const photo = findPhoto(current);
      copy.querySelector('h2').textContent = photo.title;
      copy.querySelector('.hour-translation').textContent = photo.titleEn || '';
    },
    step(direction){
      const last = chapters.findIndex(photo => photo.id === current);
      const next = last < 0 ? (direction > 0 ? 0 : chapters.length-1) : (last+direction+chapters.length)%chapters.length;
      choose(next);
      return chapters[next].story.time;
    },
    open(){if (!current) return false; onRead(current); return true;},
    clear(){if (current) choose(-1);}
  };
}
