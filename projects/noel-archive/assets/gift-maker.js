// All exported bytes are assembled in this browser. The album store is read by
// the caller, and only the photographs explicitly checked here enter the file.
async function localResource(path) {
  const url = new URL(path, document.baseURI);
  if (url.origin !== location.origin) throw new Error('Expected a local album resource');
  const response = await fetch(url);
  if (!response.ok) throw new Error('Album resource unavailable');
  return response;
}

function dataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function embed(path) {
  return dataUrl(await (await localResource(path)).blob());
}

async function packPhoto(photo, index) {
  // Imports in the album are already re-encoded as JPEG without EXIF.
  const src = /^data:image\/(?:jpeg|png|webp);base64,/i.test(photo.src)
    ? photo.src : await embed(photo.src);
  const {title, titleEn, note, noteEn, date} = photo;
  return {id: 'p' + (index + 1), src, title, titleEn, note, noteEn, date};
}

function escapeText(value) {
  const chars = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
  return String(value || '').replace(/[&<>"']/g, char => chars[char]);
}

function paperCopy(letter, prints) {
  const frames = prints.map(photo =>
    '<article><img class="paper-print" src="' + escapeText(photo.src) + '" alt="' + escapeText(photo.title) + '">' +
    '<time>' + escapeText(photo.date) + '</time><h2>' + escapeText(photo.title) + '</h2><i lang="en">' + escapeText(photo.titleEn) +
    '</i><p>' + escapeText(photo.note) + '</p><p lang="en">' + escapeText(photo.noteEn) + '</p></article>'
  ).join('');
  return '<h1>给你的冬夜 <i lang="en">A tree for you</i></h1><p>' + escapeText(letter.to) + '，</p><p>' +
    escapeText(letter.message) + '</p><p class="signature">—— ' + escapeText(letter.from) + '</p>' + frames;
}

async function makeFile(photos, letter, theme) {
  const text = async path => (await localResource(path)).text();
  const [template, player, sphere, tree, music, background, prints] = await Promise.all([
    text('assets/gift-page.html'), text('assets/gift-player.js'), embed('assets/glass-globe.js'),
    text('tree.js'), embed('assets/music/silent-night.mp3'), embed('assets/winter-window.jpg'),
    Promise.all(photos.map(packPhoto))
  ]);
  // Use the same glass, particles, rotations and hit testing as the full
  // edition. Both native modules are data URLs, including on a file: origin.
  const dependency = "'./assets/glass-globe.js'";
  if (!tree.includes(dependency)) throw new Error('Unable to embed tree dependency');
  const treeModule = await dataUrl(new Blob([tree.replace(dependency, () => JSON.stringify(sphere))], {type:'text/javascript'}));
  const playerModule = await dataUrl(new Blob([player], {type:'text/javascript'}));
  const addressed = {to:letter.to || '你', from:letter.from || '我', message:letter.message || '我把一些想和你一起留住的瞬间，藏进了这棵树里。圣诞快乐。'};
  // The static paper copy carries the image bytes exactly once. It remains
  // readable in HTML previews that disable scripts or ES modules.
  const metadata = prints.map(({src, ...writing}) => writing);
  const data = JSON.stringify({letter:addressed, theme, music, photos:metadata}).replace(/</g, '\\u003c');
  const runtime = '<script id="gift-data" type="application/json">' + data + '</script>' +
    '<script type="module">import {createTree} from ' + JSON.stringify(treeModule) +
    ';import {openGift} from ' + JSON.stringify(playerModule) + ';openGift(createTree);</script>';
  const html = template.replace('GIFT_BACKGROUND', () => background)
    .replace('<!-- GIFT_RUNTIME -->', () => runtime)
    .replace('<!-- PAPER_COPY -->', () => paperCopy(addressed, prints));
  return new Blob([html], {type:'text/html;charset=utf-8'});
}

export function openGiftMaker({display, content, photos, theme}) {
  display('gift', `<form class="gift-maker">
    <h2 class="dialog-title">封一份礼物 <i lang="en">A tree in an envelope</i></h2>
    <fieldset><legend>挑选寄出的相片 · Choose your prints</legend><div class="gift-choices"></div></fieldset>
    <div class="gift-fields"><label>写给 · To<input name="to" maxlength="80" placeholder="总是陪我等车的你"></label>
      <label>落款 · From<input name="from" maxlength="80" placeholder="我"></label>
      <label class="wide">信笺 · Your letter<textarea name="message" rows="3" maxlength="4000" placeholder="那天我们错过了末班车，我却一直记得……"></textarea></label></div>
    <p>只有勾选的相片、手记和这封信会随附配乐存进 HTML 文件。礼物支持触摸和鼠标；镜头手势在完整版相册中使用。</p>
    <button class="primary" type="submit" disabled>下载礼物 <small lang="en">Save gift</small></button>
    <p role="status" aria-live="polite">可以从一张相片开始。</p>
  </form>`);
  const form = content.querySelector('form');
  const choices = form.querySelector('.gift-choices');
  const save = form.querySelector('[type=submit]');
  const status = form.querySelector('[role=status]');
  const selected = () => Array.from(choices.querySelectorAll('input:checked'), item => photos[Number(item.value)]);
  for (const [index, photo] of photos.entries()) {
    const label = document.createElement('label');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.value = index;
    const image = new Image();
    image.alt = '';
    image.loading = 'lazy';
    image.src = photo.src;
    const caption = document.createElement('span');
    caption.textContent = photo.title;
    label.append(check, image, caption);
    choices.append(label);
  }
  choices.onchange = () => {
    const count = selected().length;
    save.disabled = !count;
    status.textContent = count ? '信封里已有 ' + count + ' 张相片。' : '可以从一张相片开始。';
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const prints = selected();
    if (!prints.length || form.ariaBusy === 'true') return;
    const fields = form.elements;
    const letter = {to:fields.to.value.trim(), from:fields.from.value.trim(), message:fields.message.value.trim()};
    form.ariaBusy = 'true';
    save.disabled = true;
    form.querySelector('fieldset').disabled = true;
    status.textContent = '正在把相片、信和乐声收进信封……';
    try {
      const file = await makeFile(prints, letter, theme);
      if (!form.isConnected) return;
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = '给你的冬夜.html';
      form.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      status.textContent = '礼物已生成。把下载的「给你的冬夜.html」作为文件发送，对方保存后用桌面浏览器打开即可。相片和信都留在这份文件里。';
    } catch {
      status.textContent = '礼物暂未打包成功。请确认相册仍在运行，再点一次下载。';
    } finally {
      form.ariaBusy = 'false';
      form.querySelector('fieldset').disabled = false;
      save.disabled = !selected().length;
    }
  };
}
