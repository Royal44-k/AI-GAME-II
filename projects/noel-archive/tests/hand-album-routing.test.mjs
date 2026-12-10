import assert from 'node:assert/strict';
import test from 'node:test';
import {handAlbum} from '../assets/hand-album.js';

// Only the cursor and its labels need DOM stand-ins. Exercise the same callback
// object passed to the camera controller and observe the commands sent to the UI.
function setup(t, view, hours = {}) {
  const elements = new Map();
  function querySelector(selector) {
    if (!elements.has(selector)) {
      elements.set(selector, {
        querySelector, style: {setProperty() {}}, dataset: {}, classList: {toggle() {}},
        append(child) { child.parentElement = this; }
      });
    }
    return elements.get(selector);
  }
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {configurable: true, value: {querySelector}});
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else delete globalThis.document;
  });
  const commands = [];
  const run = name => (...args) => { commands.push([name, ...args]); };
  const card = {flipped: false, toggle() { this.flipped = !this.flipped; commands.push(['flip', this.flipped]); return this.flipped; }};
  const photo = {id: 'print-1', title: '松枝上的金纹'};
  function changeView(next) {
    view = next;
    viewer.syncView();
  }
  const viewer = handAlbum({
    mode: () => view, selectedPhoto: () => photo,
    tree: {gestureAim() {}, gestureRotate() {}, gesturePick: run('pick')},
    loupe: {move: run('magnifyMove'), toggle: run('zoom')},
    openTree: run('openTree'), returnOneLevel: run('returnOneLevel'),
    nextScene: run('changeScene'), stepPhoto: run('stepPhoto'), collectPhoto: run('favorite'),
    shakeGlobe: run('snow'), postcard: () => card,
    ...hours,
    projector: {
      step: run('stepFilm'), togglePlayback: run('playPause'),
      open(id) { commands.push(['openFilm', id]); changeView('projector'); },
      close() { commands.push(['closeFilm']); changeView('photo'); }
    }
  });
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  viewer.syncView();
  viewer.callbacks.onStateChange('tracking');
  now += 1000; // A fresh gesture after any modal-opening grace period.
  function frame(after, pose = 'rotate') {
    now += after;
    viewer.callbacks.onPose({pose, progress: 1});
    viewer.callbacks.onMove({pose, x: .5, y: .5});
  }
  return {actions: viewer.callbacks, commands, card, photo, frame, changeView, hud: querySelector('#hand-hud')};
}

test('thumb up shakes the snow globe at the tree', async t => {
  const {actions, commands} = setup(t, 'tree');
  await actions.onThumbUp();
  assert.deepEqual(commands, [['snow']]);
});

test('swiping the tree chooses an hour and pinching opens it without an aim target', t => {
  const sequence=[];
  const {actions,commands}=setup(t,'tree',{
    stepHour(step){sequence.push(step);return '22:37';},
    openHour(){sequence.push('read');return true;}
  });
  actions.onSwipe('left');
  actions.onSwipe('right');
  actions.onPinch({x:.2,y:.5});
  assert.deepEqual(sequence,[1,-1,'read']);
  assert.deepEqual(commands,[]);
});

test('a photo victory gesture turns the postcard over and back', t => {
  const {actions, commands, card} = setup(t, 'photo');
  actions.onVictory();
  assert.equal(card.flipped, true);
  actions.onVictory();
  assert.deepEqual(commands, [['flip', true], ['flip', false]]);
});

test('two-finger reading does not instantly unseal the print it just opened',t=>{
  let viewer;
  viewer=setup(t,'tree',{readWithTwo(){ viewer.changeView('photo');return true; }});
  viewer.actions.onVictory();
  assert.equal(viewer.card.flipped,false);
  viewer.actions.onVictory();
  assert.equal(viewer.card.flipped,true);
});

test('upward and downward palm strokes navigate the projector and a still V controls playback',t=>{
  const {actions,commands,changeView}=setup(t,'photo');
  actions.onSwipe('up');
  actions.onVictory();
  actions.onSwipe('down');
  actions.onSwipe('down');
  changeView('paused');
  actions.onSwipe('up');
  actions.onSwipe('down');
  assert.deepEqual(commands,[['openFilm','print-1'],['playPause'],['closeFilm'],['returnOneLevel']]);
});

test('projector swipes, pinch and fist reach its own transport; the tree HUD stays hidden', t => {
  const {actions, commands, hud} = setup(t, 'projector');
  assert.equal(hud.hidden, true);
  actions.onSwipe('left');
  actions.onSwipe('right');
  actions.onPinch({x: .4, y: .5});
  actions.onFist();
  assert.deepEqual(commands, [['stepFilm', 1], ['stepFilm', -1], ['playPause'], ['closeFilm']]);
});

test('paused overlays consume gestures without issuing album or projector commands', async t => {
  const {actions, commands, hud} = setup(t, 'paused');
  actions.onMove({x: .4, y: .5, pose: 'point'});
  actions.onPinch({x: .4, y: .5});
  actions.onVictory();
  actions.onOpenPalm();
  actions.onSwipe('left');
  await actions.onThumbUp();
  actions.onFist();
  assert.equal(hud.hidden, true);
  assert.deepEqual(commands, []);
});

test('only an uninterrupted three-finger hold opens the film at the selected print', t => {
  const {frame, commands, photo} = setup(t, 'photo');
  photo.id = 'custom-winter-photo';
  frame(0);
  frame(620);
  frame(40, 'neutral');
  frame(60);
  frame(700);
  assert.deepEqual(commands, []);
  frame(70);
  assert.deepEqual(commands, [['openFilm', 'custom-winter-photo']]);
});

test('losing a tracked hand clears a partly completed projection hold', t => {
  const {frame, commands, actions} = setup(t, 'photo');
  frame(0);
  frame(610);
  actions.onStateChange('searching');
  actions.onStateChange('tracking');
  frame(540);
  frame(600);
  assert.deepEqual(commands, []);
  frame(160);
  assert.deepEqual(commands, [['openFilm', 'print-1']]);
});

test('closing by button with three fingers still up requires a real release before reopening', t => {
  const {frame, commands, actions, changeView, hud} = setup(t, 'photo');
  frame(0);
  frame(800);
  assert.equal(hud.hidden, true);
  changeView('photo'); // Button exit with the same hand shape.
  frame(50);
  frame(800);
  frame(800);
  assert.deepEqual(commands, [['openFilm', 'print-1']]);
  // A single missing camera frame emits neutral before status changes to searching.
  actions.onPose({pose: 'neutral', progress: 0});
  frame(80);
  frame(800);
  actions.onPinch({x: .3, y: .4});
  actions.onSwipe('left');
  actions.onFist();
  assert.equal(hud.hidden, false);
  actions.onSwipe('right');
  assert.deepEqual(commands, [
    ['openFilm', 'print-1'], ['openFilm', 'print-1'], ['playPause'],
    ['stepFilm', 1], ['closeFilm'], ['stepPhoto', -1]
  ]);
});
