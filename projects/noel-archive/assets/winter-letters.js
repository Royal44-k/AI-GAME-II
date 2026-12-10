const marksKey = 'noel-archive:winter-letters:v1';

export function createLetters({photos, openPhoto, onMarksChanged}) {
  const chapters = photos.filter(p => p.story).sort((a,b) => a.story.chapter - b.story.chapter);
  const chapterIds = new Set(chapters.map(p => p.id));
  const slips = document.getElementById('people-slips');
  const read = document.getElementById('read-story');
  let opened = readMarks();
  let pinned = null;
  function readMarks() {
    try {
      const list = JSON.parse(localStorage.getItem(marksKey) || '[]');
      return new Set(Array.isArray(list) ? list.filter(id => chapterIds.has(id)) : []);
    } catch { return new Set(); }
  }
  function nextIn(list) { return list.find(p => !opened.has(p.id)) || list[0]; }
  const threads = [
    ['family','灶边的橘香','Orange peel by the stove','家','Kin'],
    ['friend','石桥上的黄围巾','The yellow scarf on the bridge','友','Friend'],
    ['love','错过的那班车','The bus we let go','念','Beloved']
  ];
  const buttons = threads.map(([person, clue, english, seal, relation]) => {
    const pair = chapters.filter(p => p.story.person === person);
    const button = document.createElement('button');
    button.className = 'person-slip';
    button.innerHTML = '<span class="slip-print"><img alt="" loading="lazy"><span class="wax" aria-hidden="true">封</span></span><span class="slip-copy"><time></time><strong></strong><i lang="en"></i></span><span class="slip-arrow" aria-hidden="true">↗</span>';
    button.querySelector('img').src = pair[0].src;
    button.querySelector('time').textContent = pair.map(p => p.story.time).join(' / ');
    button.onclick = () => openPhoto(nextIn(pair).id);
    slips.append(button);
    return () => {
      const known = pair.some(p => opened.has(p.id));
      button.classList.toggle('identified',known);
      button.querySelector('.wax').textContent = known ? seal : '封';
      button.querySelector('strong').textContent = known ? pair[0].story.identity : clue;
      button.querySelector('i').textContent = known ? pair[0].story.identityEn + ' · ' + relation : english;
      return known;
    };
  });
  function draw() {
    const found = buttons.map(fn => fn()).filter(Boolean).length;
    document.getElementById('people-count').textContent = found + ' / 3 位相认 · Recognised';
    document.getElementById('story-afterword').hidden = opened.size !== chapters.length;
    const finished = opened.size === chapters.length;
    read.querySelector('span').textContent = pinned ? '读这一封' : finished ? '重读这一夜' : opened.size ? '接着读信' : '展开这一夜';
    read.querySelector('small').textContent = pinned ? 'Read letter' : finished ? 'Read it again' : opened.size ? 'Continue reading' : 'Begin the story';
  }
  const openNext = () => openPhoto(pinned || nextIn(chapters).id);
  read.onclick = openNext;
  function reveal(photo) {
    if (!chapterIds.has(photo.id) || opened.has(photo.id)) return;
    for (const id of readMarks()) opened.add(id);
    opened.add(photo.id);
    try { localStorage.setItem(marksKey,JSON.stringify([...opened])); } catch { /* Preserve this reading session when storage is unavailable. */ }
    draw();
    onMarksChanged();
  }
  window.addEventListener('storage', event => {
    if (event.key !== marksKey && event.key !== null) return;
    opened = readMarks();
    draw();
    onMarksChanged();
  });
  draw();
  return {reveal,openNext,hasRead:id=>opened.has(id),pin(id){pinned=id;draw()}};
}
