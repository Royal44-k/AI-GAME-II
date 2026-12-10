// Coordinates come from the local, mirrored hand tracker. A point stays on
// its print while the index curls towards the thumb.
export function handAlbum({tree, loupe, mode, selectedPhoto, openTree, returnOneLevel, nextScene, stepPhoto, collectPhoto, shakeGlobe, postcard, projector, stepHour, openHour, readWithTwo, isTreeOpen}) {
  const cursor = document.querySelector('#hand-cursor');
  const hud = document.querySelector('#hand-hud');
  const stage = document.querySelector('.tree-space');
  const label = hud.querySelector('strong');
  const hint = hud.querySelector('small');
  hint.lang = 'en';
  const meter = hud.querySelector('i');
  const poseNames = { neutral:'张掌展开相纸', point:'指住相纸', pinch:'轻捏选中', open:'掌心轻移换时刻', fist:'握拳归枝', rotate:'转动树身', victory:'双指停住', thumb:'拇指摇雪' };
  const photoPoseNames = {neutral:'两指停住读信',open:'横移翻页 · 上移放映',point:'指尖细看',victory:'两指停住启合信纸',rotate:'从此放映',fist:'合上相片',thumb:'拇指珍藏',pinch:'轻捏细看'};
  const treeHints = { rotate:'Move your hand to turn.',thumb:'Thumbs up for snow.',pinch:'Aim first, then pinch.',point:'Point at a print to select it.',open:'Glide sideways to choose a time.',fist:'Close your fist to gather.' };
  const photoHints = { open:'Sideways to browse. Up to project.',thumb:'Hold your thumb up to save.',victory:'Hold two fingers still to unfold or fold.',rotate:'Hold three fingers to project.',fist:'Make a fist to go back.',pinch:'Pinch once to toggle zoom.' };
  let tracking = false, searching = false, lastPose = 'neutral', progress = 0;
  let target = null, targetSince = 0, lastAim = 0;
  let announcement = '', announcementEn = '', announceUntil = 0;
  let viewerOpenedAt = -Infinity;
  let steering = false, turning = false;
  let projectionHold = null;
  let projectionNeedsRelease = false;
  const dwell = 1150;

  function resetAim() {
    target = null;
    targetSince = lastAim = 0;
    tree.gestureAim(null, null);
    tree.gestureRotate(null);
    turning = false;
    cursor.style.setProperty('--hold', '0deg');
  }
  function status(text, detail, amount = 0) {
    if (label.textContent !== text) label.textContent = text;
    if (hint.textContent !== detail) hint.textContent = detail;
    meter.style.transform = 'scaleX(' + Math.max(0, Math.min(1, amount)) + ')';
  }
  function updateHud() {
    const context = mode();
    if(context === 'projector'){
      const confirming=tracking && lastPose==='victory' && !steering && progress<1;
      projector.setGestureProgress?.(confirming ? progress : 0);
    }
    hud.hidden = !(tracking || searching) || context === 'paused' || context === 'projector';
    if (hud.hidden) return;
    if (searching) {
      status('请让整只手入镜', 'Hold one open hand in view.');
      return;
    }
    const now = performance.now();
    const preparing = progress > 0 && progress < 1;
    if (now < announceUntil && !steering && !(lastPose === 'victory' && preparing)) {
      status(announcement, announcementEn, 1);
      return;
    }
    const name = (context === 'photo' ? photoPoseNames : poseNames)[lastPose] || poseNames.neutral;
    if (lastPose === 'victory' && steering) {
      if (context === 'tree') status('双指移动转树','Glide two fingers to turn.');
      else if (loupe.magnified) status('双指移动细看','Move two fingers to pan.');
      else status('松手后再稳住读信','Release, then hold two fingers to read.');
      return;
    }
    if (context === 'photo') {
      const detail = photoHints[lastPose] || (loupe.magnified ? 'Move two fingers to pan.' : 'Hold two fingers still to read.');
      const holding = projectionHold !== null && lastPose === 'rotate';
      status(holding ? '从此放映' : name, detail, holding ? (now - projectionHold) / 750 : preparing ? progress : 0);
    } else if (target && lastPose === 'point') {
      const fraction = Math.min(1, (now - targetSince) / dwell);
      status('轻捏或指住翻开', 'Pinch or hold to open.', fraction);
    } else if(lastPose==='victory') {
      const reading = isTreeOpen?.();
      status(reading?'两指停住读信':'两指停住换景',reading?'Hold two fingers still to read.':'Hold two fingers still for a new scene.',preparing?progress:0);
    } else {
      status(name, treeHints[lastPose] || 'Open your palm to unfold.', preparing ? progress : 0);
    }
  }
  function say(text, english) {
    announcement = text;
    announcementEn = english;
    announceUntil = performance.now() + 1300;
    updateHud();
  }
  function syncView() {
    projectionHold = null;
    const context = mode();
    const slot = context === 'photo' ? document.querySelector('#modal .detail') : null;
    const home = slot || stage;
    if (hud.parentElement !== home) home.append(hud);
    hud.classList.toggle('in-viewer', Boolean(slot));
    cursor.hidden = !tracking || context !== 'tree';
    resetAim();
    updateHud();
    if (context === 'photo') viewerOpenedAt = performance.now();
  }
  function selectPrint(point, id) {
    const opened = tree.gesturePick(point.x, point.y, id);
    if (opened == null) say('靠近相纸，让金框亮起', 'Point closer to a print.');
    else say('已翻开相纸', 'Print opened.');
    return opened;
  }
  function onMove(point) {
    const { x, y, pose } = point;
    const context = mode();
    cursor.hidden = !tracking || context !== 'tree';
    if (context === 'paused' || context === 'projector') return;
    if (context === 'photo') {
      if (pose === 'rotate' && !projectionNeedsRelease) {
        const now = performance.now();
        projectionHold ??= now;
        if (now - projectionHold >= 750) {
          projectionHold = null;
          projectionNeedsRelease = true;
          projector.open(selectedPhoto()?.id);
          return;
        }
      } else {
        projectionHold = null;
      }
      if (pose === 'point' || pose === 'pinch' || pose === 'twoMove') loupe.move(point);
      updateHud();
      return;
    }
    cursor.style.left = x * 100 + '%';
    cursor.style.top = y * 100 + '%';
    cursor.dataset.pose = pose;
    window.dispatchEvent(new CustomEvent('noel:hand', {detail:{x,y}}));
    const now = performance.now();
    if (pose === 'rotate' || pose === 'twoMove') {
      target = null; targetSince = lastAim = 0;
      if(pose === 'twoMove' && !turning) tree.gestureRotate(.5);
      turning = pose === 'twoMove';
      tree.gestureRotate(turning ? point.steerX : x);
    } else if (pose === 'point') {
      turning = false;
      tree.gestureRotate(null);
      const id = tree.gestureAim(x, y);
      if (id !== target || now - lastAim > 250) targetSince = now;
      target = id; lastAim = now;
      if (id != null && now - targetSince >= dwell) {
        selectPrint(point, id);
        return;
      }
    } else {
      turning = false;
      tree.gestureRotate(null);
      targetSince = now;
      // Keep only a recent point during the brief closing movement.
      if ((lastAim && now - lastAim > 380) || !['pinch','neutral'].includes(pose)) resetAim();
    }
    const fraction = target && pose === 'point' ? Math.min(1, (now - targetSince) / dwell) : 0;
    cursor.style.setProperty('--hold', fraction * 360 + 'deg');
    updateHud();
  }
  return {
    syncView,
    callbacks: {
      onStateChange(state) {
        tracking = state === 'tracking';
        searching = state === 'searching';
        if (!tracking) {
          projectionHold = null;
          projectionNeedsRelease = false;
          resetAim();
          lastPose = 'neutral'; progress = 0; steering = false;
          announceUntil = 0;
        }
        cursor.hidden = !tracking || mode() !== 'tree';
        updateHud();
      },
      onMove,
      onPose(event) {
        if (event.pose !== 'rotate') {
          projectionHold = null;
          projectionNeedsRelease = false;
        }
        lastPose = event.pose; progress = event.progress; steering = Boolean(event.steering);
        updateHud();
      },
      onPinch(point) {
        if (mode() === 'projector') {
          projector.togglePlayback();
        } else if (mode() === 'tree') {
          const aimed = performance.now() - lastAim < 400 ? target : null;
          if (aimed || !openHour?.()) selectPrint(point, aimed);
        } else if (mode() === 'photo' && performance.now() - viewerOpenedAt > 380) {
          if (postcard()?.flipped) postcard().toggle();
          if (loupe.toggle()) say('两倍细看 · 移动指尖探索', 'Zoomed in. Point to explore.');
          else say('已还原整张相纸', 'Full print restored.');
        }
      },
      onVictory() {
        const context=mode();
        if (context === 'tree') {
          resetAim();
          if(readWithTwo?.()) say('相纸已展开 · 再比两指启封','Print opened. Release and hold two fingers to unseal.');
          else say('换景 · ' + nextScene(), 'Scene changed.');
        } else if(context === 'projector') projector.togglePlayback();
        else if (context === 'photo') {
          if (postcard()?.toggle()) say('信纸已展开', 'Letter opened.');
          else say('信纸已合起', 'Letter folded.');
        }
      },
      onOpenPalm() {
        if (mode() === 'tree') { resetAim(); openTree(); say('掌心轻移选时 · 两指定住读信', 'Glide to choose a time. Hold two fingers to read.'); }
      },
      onFist() {
        if (mode() === 'paused') return;
        if (mode() === 'projector') { projector.close(); return; }
        const wasPhoto = mode() === 'photo';
        returnOneLevel();
        if (wasPhoto) say('已回到树前', 'Back at the tree.');
        else say('相纸已归枝', 'Prints gathered.');
      },
      onSwipe(direction) {
        const context=mode();
        if(context === 'paused') return;
        if(direction === 'down') {
          if(context === 'projector') projector.close();
          else returnOneLevel();
          return;
        }
        if(direction === 'up') {
          if(context === 'photo') projector.open(selectedPhoto()?.id);
          return;
        }
        const step = direction === 'left' ? 1 : -1;
        if (mode() === 'projector') { projector.step(step); return; }
        if (mode() === 'tree') {
          const time = stepHour?.(step);
          if (time) { resetAim(); say(time+' 的来信 · 两指定住翻开', 'Hold two fingers to read the '+time+' letter.'); }
          return;
        }
        if (mode() !== 'photo') return;
        stepPhoto(step);
        const photo = selectedPhoto();
        say((step === 1 ? '下一张 · ' : '上一张 · ') + photo.title,
          (step === 1 ? 'Next' : 'Previous') + (photo.titleEn ? ' · ' + photo.titleEn : ' print'));
      },
      async onThumbUp() {
        if (mode() === 'tree') { shakeGlobe(); say('星雪已扬起', 'Snow is falling.'); return; }
        if (mode() !== 'photo') return;
        const photo = selectedPhoto();
        if (!photo) return;
        if (photo.favorite) { say('这张相纸已珍藏', 'Already in your favorites.'); return; }
        const saved = await collectPhoto(photo);
        if (mode() === 'photo' && selectedPhoto()?.id === photo.id) {
          if (saved) say('已将这张相纸珍藏', 'Saved to favorites.');
          else say('收藏未保存，请检查本地空间', 'Storage is full. Try again later.');
        }
      }
    }
  };
}
