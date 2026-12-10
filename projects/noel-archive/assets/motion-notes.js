const groups = [
  ['摇一摇雪景球', [
    ['WebGL Water', 'https://madebyevan.com/webgl-water/', '玻璃里的折光', '点「摇落星雪」，沿球底看两道光怎样摇摆、渐渐收住。'],
    ['Paper.js · Tadpoles', 'https://paperjs.org/examples/tadpoles/', '追一缕雪流', '视线跟住树前一颗亮雪，近处的雪粒在转弯时留下短尾迹。'],
    ['Matter.js · Avalanche', 'https://brm.io/matter-js/demo/#avalanche', '让雪落定', '树前竖起拇指，积雪从底座扬起，碰到球壁折返，最后落回雪床。']
  ]],
  ['翻看一张相背', [
    ['StPageFlip', 'https://nodlik.github.io/StPageFlip/', '把信纸展开', '点封印或比 V，观看纸页沿折线展开。整张照片仍可对照。'],
    ['Splitting.js', 'https://splitting.js.org/', '看署名落印', '读信时可留意署名旁的朱印，它在信纸展开后落定。'],
    ['Hover.css', 'https://ianlunn.github.io/Hover/', '摸到封印', '鼠标停在封口，印面会略微抬起。按 Tab 也能选中同一处。']
  ]],
  ['坐进冬夜放映厅', [
    ['reveal.js · Fade', 'https://revealjs.com/demo/?transition=fade', '两帧交叠', '打开「冬夜放映」，向左挥手或点下一帧，看前一张退暗时，下一张怎样浮现。'],
    ['Keen Slider · Thumbnails', 'https://keen-slider.io/examples#thumbnails', '沿齿孔选片', '点胶片带里的任意一格，可直接跳到那一张。选中标记跟着画面移动。'],
    ['Splide · Autoplay', 'https://splidejs.com/guides/autoplay/', '读一格放映时间', '捏合或点播放，进度线沿片格向前走。再捏一次就能停住，握拳结束放映。']
  ]]
];

const earlierStudies = [
  ['Silk', 'https://weavesilk.com/', '金丝留痕', '移动指尖，几缕细丝从同一道轨迹舒展开来，片刻后消散。'],
  ['WebGL Fluid Simulation', 'https://paveldogreat.github.io/WebGL-Fluid-Simulation/', '拨动夜雾', '划过树旁，淡色光雾随移动方向卷起，松手后仍会漂移片刻。'],
  ['Three.js', 'https://threejs.org/examples/webgl_points_sprites.html', '远近落雪', '远雪如尘，近雪迎风掠过树前。'],
  ['tsParticles', 'https://particles.js.org/demos/recipes/links', '指尖星座', '指向一处，附近的星点向指尖靠近，牵出几道金线。'],
  ['Anime.js', 'https://animejs.com/', '次第绽放', '张掌时相纸依次离开树梢，握拳时错落归枝。'],
  ['Patatap', 'https://patatap.com/', '星铃回响', '展开、合拢或切换树景时，树顶泛起光环。播放《平安夜》时，还能听见对应的铃音。'],
  ['Codrops', 'https://tympanus.net/Development/TiltHoverEffects/index.html', '掠过相纸', '鼠标移过胶卷，照片微微倾斜，一束柔光沿纸面移动。'],
  ['PhotoSwipe', 'https://photoswipe.com/opening-or-closing-transition/#zoom', '相片入镜', '点开胶卷中的照片，它从原来的位置来到眼前。关掉时回到相册。'],
  ['Swiper', 'https://swiperjs.com/demos/360-parallax/core', '胶卷换帧', '翻到邻近相片时，画面与文字按翻页方向错速移入。']
];

function studyList(studies) {
  const items = studies.map(([site, href, label, note]) =>
    '<li><a href="' + href + '" target="_blank" rel="noopener noreferrer"><strong>' + label +
    '</strong><span>' + site + ' <i aria-hidden="true">↗</i></span></a><p>' + note + '</p></li>'
  ).join('');
  return '<ul class="study-links">' + items + '</ul>';
}

export function motionNotes() {
  const sections = groups.map(([heading, studies]) =>
    '<section class="study-group"><h3>' + heading + '</h3>' + studyList(studies) + '</section>'
  ).join('');
  return '<p class="eyebrow dark">MOTION STUDIES</p><h2 class="dialog-title">动效手记</h2>' + sections +
    '<details class="study-archive"><summary>翻阅早先的九个动效原作</summary>' + studyList(earlierStudies) + '</details>' +
    '<p class="study-approach">从实物决定画面的做法，贯穿玻璃球的折光、相纸的折角和胶片的齿孔。设计方法参考 ' +
    '<a href="https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md" target="_blank" rel="noopener noreferrer">Anthropic 前端设计指南 ↗</a>。</p>';
}
