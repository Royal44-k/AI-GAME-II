const holdTime = {
  point: 65, rotate: 140, pinch: 100, open: 190, fist: 225,
  victory: 500, thumb: 500, neutral: 145
};
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function jointCosine(base, joint, tip) {
  const dot = (base.x - joint.x) * (tip.x - joint.x)
    + (base.y - joint.y) * (tip.y - joint.y)
    + (base.z - joint.z) * (tip.z - joint.z);
  return dot / Math.max(1e-8, distance(base, joint) * distance(joint, tip));
}

function fingerShape(hand, base) {
  const mcp = hand[base], pip = hand[base + 1], dip = hand[base + 2], tip = hand[base + 3];
  const length = distance(mcp, pip) + distance(pip, dip) + distance(dip, tip);
  const reach = distance(mcp, tip) / Math.max(.0001, length);
  const wristRatio = distance(tip, hand[0]) / Math.max(.0001, distance(pip, hand[0]));
  return {
    extended: reach > .82 && wristRatio > 1.11 && jointCosine(mcp, pip, tip) < -.46,
    curled: reach < .78 || wristRatio < 1.09
  };
}

function projectedDistance(a, b, aspect) {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

function handShape(screen, world, aspect, preceding, wasPointing) {
  const fingers = [5, 9, 13, 17].map(base => fingerShape(world, base));
  const [index, middle, ring, little] = fingers;
  const width = Math.max(distance(world[5], world[17]), distance(world[0], world[9]) * .62, .0001);
  const width2d = Math.max(projectedDistance(screen[5], screen[17], aspect),
    projectedDistance(screen[0], screen[9], aspect) * .62, .0001);
  const gap3d = distance(world[4], world[8]) / width;
  const gap2d = projectedDistance(screen[4], screen[8], aspect) / width2d;
  // Depth can jitter precisely when thumb and index overlap. Let clear image
  // contact soften that error, while keeping a 3D guard against overlap alone.
  const gap = Math.max(gap3d * .48, gap3d * .38 + Math.min(gap2d, gap3d + .12) * .62);
  const curledCount = fingers.filter(finger => finger.curled).length;
  const fistLike = curledCount >= 3 && fingers.every(finger => !finger.extended);
  const thumbRise = screen[2].y - screen[4].y;
  const thumbUp = fistLike && gap > .55 && gap2d > .36 && jointCosine(world[2], world[3], world[4]) < -.5
    && thumbRise > Math.abs(screen[4].x - screen[2].x) * aspect * .75
    && thumbRise > width2d * .45
    && screen[4].y < Math.min(screen[5].y, screen[9].y) - width2d * .20
    && distance(world[4], world[5]) > width * .67;

  if (thumbUp) return { pose: 'thumb', gap };
  const indexReach = distance(world[8], world[0]) / Math.max(.0001, distance(world[5], world[0]));
  const indexOutsidePalm = indexReach > 1.12 || (indexReach > 1.02 && (wasPointing || preceding === 'pinch'));
  // At webcam resolution the tracker often puts the two touching tips on
  // different depth planes. A bent index with three extended fingers identifies
  // an OK sign. With the other fingers tucked, the thumb and index must form
  // their loop beyond the knuckles; a closed fist tucks the tips into the palm.
  const okShape = middle.extended && ring.extended && little.extended;
  const loopBeyondKnuckles = indexReach > 1.10 && distance(world[4], world[5]) > width * .72;
  const imageContact = index.curled && (okShape || loopBeyondKnuckles)
    && gap2d < (preceding === 'pinch' ? .35 : .27) && gap3d < 1.18;
  const pinch = imageContact || gap < (preceding === 'pinch' ? .49 : .36);
  if (pinch && (!fistLike || indexOutsidePalm)) {
    return { pose: 'pinch', gap };
  }
  if (fistLike) return { pose: 'fist', gap };
  if (fingers.every(f => f.extended)) return { pose: 'open', gap };
  if (index.extended && middle.extended && ring.extended && little.curled) return { pose: 'rotate', gap };
  if (index.extended && middle.extended && ring.curled && little.curled) return { pose: 'victory', gap };
  if (index.extended && !middle.extended && !ring.extended && !little.extended
    && curledCount >= 2) return { pose: 'point', gap };
  return { pose: 'neutral', gap };
}

function palmCenter(screen) {
  const bases = [0, 5, 9, 13, 17];
  let x = 0, y = 0;
  for (const i of bases) { x += 1 - screen[i].x; y += screen[i].y; }
  return { x: x / bases.length, y: y / bases.length };
}

// Compare travel to palm size, in units of video height. A hand nearer the
// lens needs the same small physical stroke as one resting farther away.
function swipeTracker() {
  let path = [], locked = false, resting = null, firedAt = 0;
  return {
    clear(release = false) { path = []; resting = null; if (release) locked = false; },
    update(center, now, span, armed) {
      if (locked) {
        // Let the wrist come back after one stroke without undoing the action.
        if (!resting || Math.hypot(center.x-resting.x, center.y-resting.y) > .023)
          resting = {...center,time:now};
        if (now-firedAt < 360 || now-resting.time < 170) return null;
        locked = false;
        path = [];
      }
      path.push({ ...center, time: now });
      while (path.length > 1 && now - path[0].time > 520) path.shift();
      const first = path[0], duration = now - first.time;
      if (!armed || path.length < 3 || duration < 85) return null;
      const dx = center.x - first.x, dy = center.y - first.y;
      const horizontal = Math.abs(dx) >= Math.abs(dy);
      const axis = horizontal ? 'x' : 'y';
      const travel = Math.abs(horizontal ? dx : dy);
      const cross = Math.abs(horizontal ? dy : dx);
      // Vertical strokes cross a view boundary, so use a slightly firmer
      // threshold than for scrubbing left or right.
      const threshold = horizontal ? clamp(span*.42,.068,.106) : clamp(span*.60,.10,.15);
      if (travel < threshold || cross > travel*.54) return null;
      // Rest time before the stroke should not penalize a small, unhurried hand.
      const departed = path.findIndex(p => Math.abs(p[axis]-first[axis]) > threshold*.18);
      const movingFor = now - path[Math.max(0,departed-1)].time;
      if (travel/Math.max(1,movingFor) < .00016) return null;
      let total = 0;
      for (let i=1;i<path.length;i++) total+=Math.abs(path[i][axis]-path[i-1][axis]);
      if (total > travel*1.35) return null;
      path = [];
      locked = true; resting = null; firedAt = now;
      return horizontal ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    }
  };
}

export function createGestureInterpreter() {
  const swipe = swipeTracker();
  let candidate = null, confirmed = null, since = 0, lastTime = -Infinity;
  let pointer = null, pointTarget = null, pinchAnchor = null;
  let twoOrigin = null, twoMoving = false;

  function reset() {
    candidate = confirmed = pointer = pointTarget = pinchAnchor = null;
    twoOrigin = null; twoMoving = false;
    lastTime = -Infinity;
    swipe.clear(true);
  }
  function missing(now) {
    // Never join two segments of a swipe across even one lost hand frame.
    swipe.clear();
    if (now - lastTime > 240) reset();
    else if (candidate !== confirmed) { candidate = null; pinchAnchor = null; }
  }
  function sample(screen, world, now, aspect = 4 / 3) {
    if (now - lastTime > 410) reset();
    const dt = now - lastTime;
    lastTime = now;
    const hasTarget = pointTarget && now - pointTarget.time < 520;
    const {pose, gap} = handShape(screen, world, aspect, candidate, !!hasTarget);
    const palm = palmCenter(screen);
    const span = Math.max(projectedDistance(screen[5],screen[17],aspect), projectedDistance(screen[0],screen[9],aspect)*.62);
    const steadyWrist = pose === 'rotate' || pose === 'victory';
    const sourceX = steadyWrist ? palm.x : 1 - screen[8].x;
    const sourceY = steadyWrist ? palm.y : screen[8].y;
    // A comfortable central camera rectangle covers the full interaction area.
    const x = clamp((sourceX - .12) / .76), y = clamp((sourceY - .13) / .70);
    const lastPointer = pointer;
    const alpha = 1 - Math.exp(-dt / 44);
    pointer = pointer ? { x: pointer.x + (x - pointer.x) * alpha, y: pointer.y + (y - pointer.y) * alpha } : { x, y };
    if (pose !== candidate) {
      candidate = pose;
      since = now;
      if (pose === 'victory') { twoOrigin = palm; twoMoving = false; }
      // Bending the index to meet the thumb moves the fingertip away from
      // the print. Keep the target from the pointing phase for selection.
      pinchAnchor = pose === 'pinch' ? (hasTarget ? { x: pointTarget.x, y: pointTarget.y } : lastPointer || pointer) : null;
    }
    if (pose === 'point' && gap > .53) pointTarget = { ...pointer, time: now };
    if (pose !== 'point' && pose !== 'neutral' && pose !== 'pinch') pointTarget = null;

    // Holding two fingers confirms. Moving those fingers first reserves this
    // pose for steering until release, even when the wrist comes to rest.
    if (pose === 'victory' && Math.hypot((palm.x-twoOrigin.x)*aspect,palm.y-twoOrigin.y) > clamp(span*.19,.03,.046)) {
      twoMoving = true;
      confirmed = pose;
    }
    const steering = pose === 'victory' && twoMoving;
    const progress = steering ? 0 : confirmed === pose ? 1 : clamp((now - since) / holdTime[pose]);
    let action = null;
    if (progress === 1 && confirmed !== pose) {
      confirmed = pose;
      action = pose;
    }
    const active = steering ? 'twoMove' : confirmed === pose ? pose : 'neutral';
    const aim = pose === 'pinch' && (active !== 'pinch' || action === 'pinch') ? pinchAnchor : pointer;
    let direction = null;
    if (pose === 'open') direction = swipe.update({x:palm.x*aspect,y:palm.y}, now, span, confirmed === 'open');
    else swipe.clear();
    const motionPointer = { ...aim, pose: active };
    if (steering) motionPointer.steerX = clamp(.5+(palm.x-twoOrigin.x)*2.1);
    return { pose, progress, steering, pointer: motionPointer, action, pinchAnchor, swipe: direction };
  }
  return { sample, missing, reset };
}
