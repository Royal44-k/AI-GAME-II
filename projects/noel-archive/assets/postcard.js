function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function english(tag, className, text) {
  const node = element(tag, className, text);
  node.lang = 'en';
  return node;
}

function printMat(wrap, detail, frame) {
  const mat = element('section', 'reading-plate');
  const heading = detail.querySelector('.detail-head');
  const caption = heading.querySelector('h2');
  caption.id = 'print-caption';
  mat.setAttribute('aria-labelledby', caption.id);
  const register = element('div', 'print-register');
  register.setAttribute('aria-hidden', 'true');
  register.append(element('span', '', '冬夜印相'), english('i', '', 'Winter Prints'), element('span', '', 'Nº ' + frame));
  wrap.before(mat);
  mat.append(register, wrap, heading);
}

function makeLetter(photo) {
  const story = photo.story;
  const letter = element('article', 'postcard-back');
  letter.id = 'reading-letter';
  letter.hidden = true;
  const letterhead = element('div', 'postcard-letterhead');
  const words = element('div', 'postcard-signature');
  const title = element('h3', 'postcard-person', story ? story.identity : '我的手记');
  const translation = english('i', 'postcard-person-en', story ? story.identityEn : 'My inscription');
  title.id = 'letter-signature';
  words.append(title, translation);
  const seal = element('span', 'postcard-seal', ({ family:'家', friend:'友', love:'念' })[story?.person] || '记');
  seal.setAttribute('aria-hidden', 'true');
  letterhead.append(words, seal);
  letter.setAttribute('aria-labelledby', title.id);
  const note = element('p', 'postcard-note', photo.note || '在下方的「手记」里，写下这张相片的故事。');
  const message = element('div', 'postcard-message');
  message.tabIndex = 0;
  message.setAttribute('role', 'region');
  message.setAttribute('aria-label', '相片手记 · Letter text');
  message.append(note);
  if (photo.noteEn || !photo.note) message.append(english('p', 'postcard-note-en', photo.noteEn || 'Choose Edit below to write on this print.'));
  letter.append(letterhead, message);
  return letter;
}

export function mountPostcard(container, photo, number, loupe, onReveal) {
  const wrap = container.querySelector('.photo-wrap');
  const detail = container.querySelector('.detail');
  const story = photo.story;
  const frame = String(story?.chapter ?? number).padStart(2, '0');
  printMat(wrap, detail, frame);
  const plate = wrap.parentElement;
  const clue = detail.querySelector('.detail-text');
  const front = element('section', 'letter-clue');
  const question = element('h3', 'letter-question', story ? '镜头里，是谁？' : '写在相背');
  const translation = english('i', 'letter-question-en', story ? 'Who is in this memory?' : 'A note on the back');
  front.append(question, translation);
  clue.before(front);
  if (story) front.append(clue);
  else clue.remove();
  const gesture = element('p', 'letter-gesture', '也可以伸出食指与中指，停稳半秒启封。');
  gesture.append(english('i', '', 'Or hold two fingers still for half a second.'));
  front.append(gesture);

  const back = makeLetter(photo);
  const control = element('button', 'postcard-switch');
  const impression = element('span', 'envelope-wax', '封');
  impression.setAttribute('aria-hidden','true');
  const caption = element('span', 'postcard-switch-caption');
  const englishLabel = english('small', 'postcard-switch-en', '');
  const labelGroup = element('span', 'envelope-label');
  labelGroup.append(caption, englishLabel);
  const arrow = element('span', 'envelope-arrow', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  control.type = 'button';
  control.setAttribute('aria-controls', back.id);
  control.setAttribute('aria-pressed', 'false');
  control.append(impression, labelGroup, arrow);

  // Keep one real button for touch, keyboard and the tracked V gesture.
  // Its focus survives the change from wax seal to "fold letter" control.
  const letterNav = element('div', 'letter-controls');
  letterNav.append(control);
  front.after(back, letterNav);
  const status = element('span', 'postcard-accessible');
  status.setAttribute('role', 'status');
  detail.append(status);
  const tools = detail.querySelector('.detail-foot');
  const date = tools.querySelector('time');
  if (photo.date) date.dateTime = photo.date;
  else date.remove();
  wrap.classList.add('postcard-stage');
  let flipped = false;
  let revealed = Boolean(photo.revealed);

  function label() {
    caption.textContent = flipped ? '合起信纸' : story ? revealed ? '重读这封信' : '启封，认出那个人' : '翻读手记';
    englishLabel.textContent = flipped ? 'Fold letter' : story ? revealed ? 'Read again' : 'Break the seal' : 'Read the inscription';
    control.title = caption.textContent + ' · ' + englishLabel.textContent;
    control.setAttribute('aria-label', control.title);
    control.setAttribute('aria-expanded', String(flipped));
  }

  function toggle() {
    flipped = !flipped;
    if (flipped && loupe.magnified) loupe.toggle();
    front.hidden = flipped;
    back.hidden = !flipped;
    detail.classList.toggle('reading-open', flipped);
    wrap.classList.toggle('postcard-is-back', flipped);
    plate.classList.toggle('postcard-is-back', flipped);
    control.setAttribute('aria-pressed', String(flipped));
    if (flipped && story && !revealed) {
      revealed = true;
      onReveal?.(photo);
    }
    status.textContent = flipped
      ? (story ? [story.identity, story.identityEn].join(' · ') : '手记已展开 · Letter opened')
      : '';
    label();
    const modal = container.closest('dialog');
    const start = (flipped ? back : front).getBoundingClientRect();
    if (modal && start.top < modal.getBoundingClientRect().top + 9) modal.scrollTop += start.top - modal.getBoundingClientRect().top - 19;
    return flipped;
  }
  label();
  control.addEventListener('click', toggle);
  return { toggle, get flipped() { return flipped; } };
}
