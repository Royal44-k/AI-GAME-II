import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createGestureInterpreter} from '../assets/gesture-interpreter.js';

// HandLandmarker output from the public HaGRID gesture sheet and MediaPipe's
// victory.jpg / thumb_up.jpg. Each joint is [imageX,imageY,worldX,worldY,worldZ].
// https://github.com/hukenovs/hagrid/blob/master/images/gestures.png
// https://github.com/google-ai-edge/mediapipe/tree/master/mediapipe/tasks/testdata/vision
// videoPinch captures the more ambiguous depth estimate at webcam scale
// (235 px wide in a 640 x 480 frame) using the model's VIDEO mode.
const frames=JSON.parse(readFileSync(new URL('./hand-poses.json',import.meta.url),'utf8'));
function sample(tracker,pose,time,dx=0,dy=0) {
  const {joints,aspect}=frames[pose];
  const image=joints.map(([x,y])=>({x:x-dx,y:y+dy}));
  const world=joints.map(([,,x,y,z])=>({x,y,z}));
  return tracker.sample(image,world,time,aspect);
}
test('holding a real hand shape emits its action just once',()=>{
  for(const pose of Object.keys(frames)){
    const tracker=createGestureInterpreter(),actions=[];
    for(let t=0;t<=1100;t+=70){
      const frame=sample(tracker,pose,t);
      if(frame.action)actions.push(frame.action);
    }
    const expected=['tightPinch','videoPinch'].includes(pose)?'pinch':pose;
    assert.deepEqual(actions,[expected],pose);
  }
});
test('both types of fingertip contact select the pre-pinch target',()=>{
  for(const shape of ['pinch','tightPinch','videoPinch']){
    const tracker=createGestureInterpreter();
    let last;
    for(let t=0;t<=320;t+=80)last=sample(tracker,'point',t);
    const events=[];
    for(let t=400;t<=880;t+=80){
      const frame=sample(tracker,shape,t,.045);
      if(frame.action==='pinch')events.push(frame.pinchAnchor);
    }
    assert.deepEqual(events,[{x:last.pointer.x,y:last.pointer.y}]);
  }
});
test('swipes follow mirrored palm movement and never bridge a lost detection',()=>{
  for(const sign of [-1,1]){
    const tracker=createGestureInterpreter(),swipes=[];
    for(let i=0;i<14;i++){
      const frame=sample(tracker,'open',i*75,sign*Math.min(i,4)*.055);
      if(frame.swipe)swipes.push(frame.swipe);
    }
    assert.deepEqual(swipes,[sign<0?'left':'right']);
  }
  const tracker=createGestureInterpreter();
  for(let t=0;t<=240;t+=80)sample(tracker,'open',t);
  tracker.missing(320);
  for(let t=400;t<=880;t+=80)assert.equal(sample(tracker,'open',t,.4).swipe,null);
});

test('a short open-palm stroke selects one axis and tolerates bringing the wrist home',()=>{
  for(const [x,y,direction] of [[-.115,0,'left'],[.115,0,'right'],[0,-.16,'up'],[0,.16,'down']]){
    const tracker=createGestureInterpreter();
    const events=[];
    for(let i=0;i<20;i++){
      const progress=i<5 ? 0 : i<8 ? (i-4)/3 : Math.max(0,1-(i-8)/4);
      const result=sample(tracker,'open',i*65,x*progress,y*progress);
      if(result.swipe)events.push(result.swipe);
    }
    assert.deepEqual(events,[direction]);
  }
});

test('diagonal hand movement and small wrist tremors cannot change the page',()=>{
  for(const [x,y] of [[.135,.135],[.015,.009]]){
    const tracker=createGestureInterpreter();
    for(let i=0;i<25;i++){
      const fraction=Math.sin(i/4);
      const result=sample(tracker,'open',i*65,x*fraction,y*fraction);
      assert.equal(result.swipe,null);
    }
  }
});

test('a small distant palm can rest first and then advance with a 38-pixel glide',()=>{
  const tracker=createGestureInterpreter(),events=[];
  const {joints,aspect}=frames.open;
  for(let i=0;i<36;i++){
    const dx=Math.min(Math.max(0,i-24),4)*.015;
    const image=joints.map(([x,y])=>({x:.5+(x-.5)*.28*aspect/(4/3)-dx,y:.5+(y-.5)*.28,z:0}));
    const world=joints.map(([,,x,y,z])=>({x,y,z}));
    const {swipe}=tracker.sample(image,world,i*65,4/3);
    if(swipe)events.push(swipe);
  }
  assert.deepEqual(events,['right']);
});

test('two fingers can steer, then rest, without triggering a hold command',()=>{
  const tracker=createGestureInterpreter(),actions=[];
  let firstMovement,latest;
  for(let i=0;i<24;i++){
    const position=Math.min(i*.012,.082);
    latest=sample(tracker,'victory',i*65,position);
    if(latest.steering && !firstMovement) firstMovement=i*65;
    if(latest.action)actions.push(latest.action);
  }
  assert.ok(firstMovement>0 && firstMovement<500);
  assert.equal(latest.pointer.pose,'twoMove');
  assert.ok(latest.pointer.steerX>.65);
  assert.deepEqual(actions,[]);
  for(let t=1600;t<2000;t+=65)sample(tracker,'open',t);
  for(let i=0;i<20;i++){
    const still=sample(tracker,'victory',2050+i*65,Math.sin(i)*.005);
    if(still.action)actions.push(still.action);
  }
  assert.deepEqual(actions,['victory']);
});
