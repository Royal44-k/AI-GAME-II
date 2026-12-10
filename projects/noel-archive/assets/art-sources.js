const references = [
  ['手卷的阅读距离','Unrolling a handscroll','The Metropolitan Museum of Art','https://www.metmuseum.org/essays/chinese-handscrolls'],
  ['逐格看的接触印相','Reading a contact sheet','National Gallery of Art · London 28','https://www.nga.gov/artworks/87139-london-28'],
  ['雪景中的人物小事','Finding people in a winter landscape','Rijksmuseum · Fun on the Ice','https://www.rijksmuseum.nl/en/stories/in-detail/story/fun-on-the-ice'],
  ['寄给亲人的圣诞卡','A family Christmas card','Victoria and Albert Museum','https://www.vam.ac.uk/blog/caring-for-our-collections/christmas-factory'],
  ['朱印留下的名字','A name left in red ink','Smithsonian National Museum of Asian Art','https://asia-archive.si.edu/learn/chinas-calligraphic-arts/four-treasures/'],
  ['从窗玻璃看冬天','Looking through glass','Saul Leiter Foundation · Color photographs','https://www.saulleiterfoundation.org/color'],
  ['暧昧停在一句话之前','What remains unsaid','Criterion · Notes on In the Mood for Love','https://www.criterion.com/current/posts/7976-notes-on-in-the-mood-for-love'],
  ['齿孔与手摇放映','Perforations and hand-cranked film','George Eastman Museum · Cinématographe','https://collections.eastman.org/objects/53841/lumiere-cinematographe'],
  ['把走片速度交给读者','Letting the reader pause','W3C WAI · Carousels','https://www.w3.org/WAI/tutorials/carousels/']
];
const newStudies = [
  ['Embla · Auto Scroll','https://www.embla-carousel.com/docs/examples/predefined#auto-scroll','匀速走片','One continuous speed'],
  ['Splide · Auto Scroll','https://splidejs.com/extensions/auto-scroll/','停片后从原处续走','Pause and resume in place'],
  ['GSAP · Draggable','https://gsap.com/docs/v3/Plugins/Draggable/','让胶卷跟着手指移动','Drag the film by hand'],
  ['Keen Slider · Examples','https://keen-slider.io/examples','点选片格直达照片','Select a frame directly'],
  ['PhotoSwipe · Zoom','https://photoswipe.com/adjusting-zoom-level/','在整幅相片与纸面细节之间切换','Switch from a print to its details'],
  ['Motion · AnimatePresence','https://motion.dev/docs/react-animate-presence','换时刻时让新影像慢慢显现','Let the next exposure appear'],
  ['Image Compare Viewer','https://image-compare-viewer.netlify.app/','让相片留在原处，对读线索和来信','Keep the photograph beside the letter'],
  ['OpenSeadragon · Navigator','https://openseadragon.github.io/examples/ui-viewport-navigator/','在细看时保留整张相片的位置参照','Orient the reader during magnification'],
  ['Codrops · Shader on Scroll','https://tympanus.net/Tutorials/ShaderOnScroll/','用细微的色调变化表现显影','Ease from sepia into colour']
];
export function studioNotes(motion) {
  const sourceLink=([title,en,source,url])=>`<li><a href="${url}" target="_blank" rel="noopener noreferrer"><strong>${title}<i lang="en">${en}</i></strong><span lang="en">${source} ↗</span></a></li>`;
  const links = references.map(sourceLink).join('');
  const interactionLinks=newStudies.map(([source,url,title,en])=>sourceLink([title,en,source,url])).join('');
  return `<h2 class="dialog-title">创作手记 <i lang="en">Studio notes</i></h2>
    <p class="studio-intro">这是一个虚构的第一人称冬夜。你添入的照片和手记保存在本机。</p>
    <p class="studio-intro" lang="en">This fictional Christmas Eve is told from behind the camera. Your own photographs and notes stay in this browser.</p>
    <details class="previous-notes"><summary>掌心与乐声 <i lang="en">Hands and music</i></summary><p class="studio-intro">《平安夜》由 Franz Xaver Gruber 作曲。本作以柔和琴声、拨弦和低弦重新编配。手势借鉴了展厅里用掌心翻阅影像档案的方式，读信也可用鼠标与键盘。</p><p class="studio-intro" lang="en">Franz Xaver Gruber’s Silent Night is arranged here for soft keys, plucked strings and low bowed strings. Gesture browsing draws on a museum image archive. Each letter is also accessible by mouse or keyboard.</p><ul class="art-sources">${[
      ['《平安夜》曲谱','The score for Silent Night','Stille Nacht Gesellschaft','https://www.stillenacht.at/en/text-and-music'],
      ['用掌心翻阅影像','Browsing an archive by hand','OhioDance · Urban Arts Space','https://uas.osu.edu/news/dancing-through-time-interview-creators-ohiodances-living-archive'],
      ['小幅手势与就地反馈','Comfort and gesture feedback','Ultraleap','https://docs.ultraleap.com/xr-guidelines/Getting%20started/design-principles.html']
    ].map(sourceLink).join('')}</ul></details>
    <details class="previous-notes" open><summary>九个交互原作 <i lang="en">Nine interaction studies</i></summary><ul class="art-sources">${interactionLinks}</ul></details>
    <details class="previous-notes"><summary>摄影、书画与电影 <i lang="en">Photography, ink and cinema</i></summary><ul class="art-sources">${links}</ul></details>
    <details class="previous-notes"><summary>设计方法 <i lang="en">Design methods</i></summary><ul class="art-sources">${[
      ['让镜头、封印和相纸构成一次阅读','Composition and paper','canvas-design'],
      ['纸色、墨绿与三种树景的强调色','Colour and type across three scenes','theme-factory'],
      ['随着相纸位置弯曲的铜线','Drawing a thread to each hour','algorithmic-art'],
      ['从封面、时间尺到信纸的交互次序','From cover to letter','frontend-design'],
      ['实测走片、取景、键盘与触屏','Browser checks for motion and input','webapp-testing']
    ].map(([zh,en,skill])=>sourceLink([zh,en,'Anthropic · '+skill,'https://github.com/anthropics/skills/tree/main/skills/'+skill])).join('')}</ul></details>
    <details class="previous-notes"><summary>早期动效实验 <i lang="en">Earlier motion studies</i></summary>${motion}</details>`;
}
