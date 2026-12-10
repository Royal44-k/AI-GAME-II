import assert from 'node:assert/strict';
import test from 'node:test';
import { createGestureInterpreter } from '../assets/gesture-interpreter.js';

// Simple joint chains make trajectories repeatable without a webcam or image assets.
function hand(shape, offset = 0) {
  const p = (x, y, z = 0) => ({ x, y, z });
  const world = [p(0,.073), p(-.014,.05), p(-.033,.032), p(-.048,.015), p(-.063,0)];
  const straight = {point:[0], rotate:[0,1,2], victory:[0,1], open:[0,1,2,3], pinch:[1,2,3], thumb:[], fist:[]};
  for (const [finger, x] of [-.03, -.01, .012, .034].entries()) {
    world.push(p(x,0), p(x,-.026));
    if (straight[shape].includes(finger)) world.push(p(x,-.044),p(x,-.063));
    else world.push(p(x,-.014,-.017),p(x,.008,-.015));
  }
  if (shape === 'thumb') {
    world[2] = p(-.034,0); world[3] = p(-.035,-.035); world[4] = p(-.036,-.067);
  }
  if (shape === 'pinch') {
    world[8] = p(-.052,-.02);
    // Coarse video tracking can infer a depth gap of nearly a palm width.
    world[4] = p(-.053,-.02,-.058);
  }
  const screen = world.map(({x,y,z})=>p(.5+x*3-offset,.55+y*3,z));
  return { world, screen };
}

function frame(interpreter, shape, time, offset) {
  const h = hand(shape, offset);
  return interpreter.sample(h.screen, h.world, time, 1);
}

test('isolates seven poses and emits once while each is held', () => {
  for (const shape of ['point','rotate','victory','open','pinch','thumb','fist']) {
    const interpreter = createGestureInterpreter(), emitted = [];
    for (let t=0; t<=1080; t+=72) {
      const sample = frame(interpreter, shape, t);
      assert.equal(sample.pose, shape);
      if (sample.action) emitted.push(sample.action);
    }
    assert.deepEqual(emitted, [shape]);
  }
});

test('pinch selects the prior point, including when folding the finger moves the tip', () => {
  const interpreter = createGestureInterpreter();
  frame(interpreter,'point',0);
  const target = frame(interpreter,'point',75).pointer;
  frame(interpreter,'pinch',150,.15);
  const selection = frame(interpreter,'pinch',285,.15);
  assert.equal(selection.action,'pinch');
  assert.deepEqual(selection.pinchAnchor,{ x:target.x, y:target.y });
  assert.equal(frame(interpreter,'pinch',345,.15).action,null);
  frame(interpreter,'point',420); frame(interpreter,'point',500);
  frame(interpreter,'pinch',570);
  assert.equal(frame(interpreter,'pinch',690).action,'pinch');
});

test('projected tip overlap alone cannot turn a straight open hand into a pinch', () => {
  const h = hand('open'), indexTip = h.world[8];
  h.screen[4] = { ...h.screen[8] };
  h.world[4] = { ...indexTip, z:indexTip.z - .060 };
  assert.equal(createGestureInterpreter().sample(h.screen,h.world,0,1).pose,'open');
});

test('lateral open-hand sweep fires once per stroke; losing the hand breaks the trajectory', () => {
  for (const sign of [-1,1]) {
    const interpreter = createGestureInterpreter(), swipes = [];
    for (let i=0; i<15; i++) {
      const sample = frame(interpreter,'open',65*i, Math.min(i,5)*.05*sign);
      if (sample.swipe) swipes.push(sample.swipe);
    }
    assert.deepEqual(swipes,[sign < 0 ? 'left' : 'right']);
    interpreter.missing(990);
    for (let i=0; i<6; i++) assert.equal(frame(interpreter,'open',1055+65*i,-.3*sign).swipe,null);
    for (let i=0; i<7; i++) assert.equal(frame(interpreter,'point',1500+65*i,.06*i*sign).swipe,null);
  }
});
