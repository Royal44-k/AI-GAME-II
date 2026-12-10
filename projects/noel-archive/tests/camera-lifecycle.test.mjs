import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGestureController} from '../gestures.js';

function cameraPage(t, {allowed = true, capture}) {
  const activity = [], notices = [];
  let asks = 0, pendingNotice;
  const replace = (name, value) => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {value, configurable:true});
    t.after(() => descriptor ? Object.defineProperty(globalThis, name, descriptor) : delete globalThis[name]);
  };
  replace('window', Object.assign(new EventTarget(), {isSecureContext:true}));
  replace('document', {
    featurePolicy:{allowsFeature:() => allowed},
    createElement:() => ({pause(){}, srcObject:null})
  });
  replace('navigator', {
    mediaDevices:{getUserMedia:options => {asks++; return capture(options)}},
    permissions:{query:async () => ({state:'denied'})}
  });
  replace('cancelAnimationFrame', () => {});
  const nativeTimer = globalThis.setTimeout;
  replace('setTimeout', (callback, delay, ...args) => {
    if (delay === 8000) {pendingNotice = callback; return undefined}
    return nativeTimer(callback, delay, ...args);
  });
  const gesture = createGestureController({onState:(state, message, issue) => {
    activity.push(state); if (issue) notices.push(issue);
  }});
  return {gesture, activity, notices, asks:() => asks, waitForPrompt:() => pendingNotice()};
}

test('an embedding policy that forbids camera does not request the device', async t => {
  const page = cameraPage(t, {allowed:false, capture:() => assert.fail('camera request')});
  assert.equal(await page.gesture.start(), false);
  assert.equal(page.asks(), 0);
  assert.deepEqual(page.notices, ['policy']);
});

test('ignoring a prompt can be cancelled and a late stream is immediately released', async t => {
  let resolve, stopped = false;
  const page = cameraPage(t, {capture:() => new Promise(done => {resolve = done})});
  const request = page.gesture.start();
  page.waitForPrompt();
  assert.equal(page.gesture.start(), request);
  page.gesture.stop();
  resolve({getTracks:() => [{stop:() => {stopped = true}}]});
  assert.equal(await request, false);
  assert.equal(stopped, true);
  assert.equal(page.asks(), 1);
  assert.deepEqual(page.activity, ['loading','waiting','off']);
});

test('a denied permission returns to a retryable state', async t => {
  const page = cameraPage(t, {capture:() => Promise.reject(new DOMException('Denied','NotAllowedError'))});
  assert.equal(await page.gesture.start(), false);
  assert.deepEqual(page.notices, ['permission']);
  assert.equal(await page.gesture.start(), false);
  assert.equal(page.asks(), 2);
  assert.deepEqual(page.activity, ['loading','error','loading','error']);
});
