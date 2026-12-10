export const fingerChains = [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]];

const handPrints = {
  open:{
    edge:'M25 67C25 60 17 56 13 48L6 35C4 31 8 28 11 31L21 42 13 15Q12 10 16 10Q19 10 20 14L27 32 24 7Q24 3 28 3Q31 3 32 7L35 30 37 8Q37 4 41 5Q44 5 44 9L43 32 49 17Q51 13 54 15Q56 16 55 20L50 40C49 48 46 55 43 59L43 67Z',
    crease:'M20 42Q28 43 30 53M26 36Q35 40 46 34M30 59Q36 61 41 58'
  },
  victory:{
    edge:'M25 67C25 62 20 60 16 53Q11 46 13 39Q14 36 18 37L24 40 15 11Q14 6 18 5Q21 4 23 10L32 32 38 7Q39 2 43 3Q47 4 46 9L41 34Q45 30 48 34L49 37Q53 34 55 38Q57 44 54 50C53 57 46 60 45 67Z',
    crease:'M17 39L31 43Q36 46 32 49Q30 51 24 47L20 45M41 34L38 42Q37 47 41 47Q44 47 49 37M49 40L46 46Q45 49 48 50Q51 51 54 45M28 58Q34 61 41 57'
  }
};
const studies = {
  tree:[
    ['open','展','展开枝头相纸','Unfold the tree','五指自然张开即可。想换时刻，再把手掌向左或向右轻移一小段。','Open your hand. Slide left for a later hour, right for an earlier one.'],
    ['victory','读','在原处读一封信','Read a letter','相纸展开后，伸出食指和中指，停稳半秒。没选时刻时，会打开下一封未读信。','Once the prints unfold, hold two fingers still for half a second to read.']
  ],
  photo:[
    ['open','翻','轻移掌心翻页','Browse the prints','向左轻移看下一张，向右看上一张。向上轻推进入放映，向下返回树前。','Slide left or right to turn a page, up to project, or down to return.'],
    ['victory','启','揭开信纸的封印','Break the seal','食指和中指停稳半秒，看见署名就可以把手放下。再做一次即可合起信纸。','Hold two fingers still until the signature appears. Relax, then repeat to fold the letter.']
  ],
  film:[
    ['open','映','在银幕间漫游','Browse the film','手掌向左或向右轻移换片。想回到刚才那张照片，掌心轻轻向下。','Slide an open palm sideways to change frames or down to leave the screening.'],
    ['victory','停','停在喜欢的画面','Hold a frame','两指停稳半秒开始放映；放松后再做一次，画面便停在这里。','Hold two fingers still to play. Relax and repeat to pause on this frame.']
  ]
};
const otherActions = {
  tree:['转树时，伸出两指就开始向左右移动。在收拢的树前，两指停稳可切换树景。单指指住相纸可打开；竖拇指摇雪，握拳归枝。','Move two fingers sideways straight away to turn the tree. A still pair changes the scene while the tree is gathered. Point and hold to open an individual print, raise a thumb for snow, or make a fist to gather.'],
  photo:['拇指与食指轻捏放大，移动两指浏览细节，再捏一次还原。竖起拇指收藏，或握拳返回。','Pinch to magnify, steer with two fingers, and pinch again to reset. Give a thumbs-up to save, or close your fist to return.'],
  film:['轻捏也可以播放或暂停；握拳结束放映。','A pinch also controls playback. A fist leaves the projector.']
};
function illustration(pose) {
  const {edge,crease}=handPrints[pose];
  return '<svg viewBox="0 0 64 72" aria-hidden="true"><path class="hand-outline" d="'+edge+'"/><path class="hand-crease" d="'+crease+'"/></svg>';
}
export function gestureGuide() {
  const group=([id,items])=>'<section class="pose-list" id="guide-'+id+'" '+(id==='tree'?'':'hidden')+'><div class="hand-plates">'+
    items.map(([pose,mark,title,en,detail,english])=>`<article class="hand-plate"><div class="hand-print"><span class="pose-sketch">${illustration(pose)}</span><span class="hand-stamp" aria-hidden="true">${mark}</span></div><div class="hand-caption"><p>${pose==='open'?'五指 · Open palm':'两指 · Two fingers'}</p><h3>${title}</h3><i lang="en">${en}</i></div><div class="hand-directions"><p>${detail}</p><p lang="en">${english}</p></div></article>`).join('')+
    '</div><details class="other-hands"><summary>其他手势 <i lang="en">More gestures</i></summary><p>'+otherActions[id][0]+'</p><p lang="en">'+otherActions[id][1]+'</p></details></section>';
  return '<h2 class="dialog-title">指尖手记 <i lang="en">Gesture guide</i></h2>'+
    '<div class="guide-choices" aria-label="查看手势"><button aria-pressed="true" aria-controls="guide-tree" data-guide="tree">在树前<small lang="en">Tree</small></button><button aria-pressed="false" aria-controls="guide-photo" data-guide="photo">看相片时<small lang="en">Print</small></button><button aria-pressed="false" aria-controls="guide-film" data-guide="film">放映时<small lang="en">Projector</small></button></div>'+
    Object.entries(studies).map(group).join('')+
    '<p class="pose-note">肘部可以靠着桌面。让整只手入镜，动作生效后就能放松。<span lang="en">Rest your elbow if you like. Keep your hand in view, then relax after each action.</span></p>';
}
