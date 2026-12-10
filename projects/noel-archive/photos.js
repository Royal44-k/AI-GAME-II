// The six photographs tell one fictional Christmas Eve from behind the camera.
// An identity is written on the back of a print, its clue belongs on the tree.
const cast = {
  family: { identity: '外婆', identityEn: 'Grandma' },
  friend: { identity: '阿岚', identityEn: 'Lan, my oldest friend' },
  love: { identity: '你', identityEn: 'You' }
};

const winterScenes = [
  {
    time: '17:10', person: 'family',
    title: '一圈橘子皮', titleEn: 'In One Long Peel',
    clue: '她剥橘子，皮从来不断。', clueEn: 'She can peel it in one long curl.',
    note: '我把下巴搁回厨房的老桌子上，看外婆剥橘子。小时候我总想知道，她的拇指怎么知道该往哪儿拐。今天我还是没看懂，第一瓣已经送到了我嘴边。',
    noteEn: 'I rest my chin on the old kitchen table and watch Grandma peel a mandarin. As a kid I could never work out how her thumb knew where to turn. I still can’t. She holds the first wedge to my lips.'
  },
  {
    time: '17:46', person: 'family',
    title: '口袋里还有一颗', titleEn: 'One for the Road',
    clue: '临出门，她总嫌我的口袋太空。', clueEn: 'She never lets me leave with empty pockets.',
    note: '我已经跨过门槛了，外婆又叫住我。她把第二颗橘子按进我的大衣口袋，替我拍了两下，像小时候检查我有没有带钥匙。沿河走了好远，我的手一直揣在那儿。',
    noteEn: 'I already have one foot outside when Grandma calls me back. She slips a second mandarin into my coat and pats the pocket twice, the way she used to check for my keys. I walk halfway down the river with my hand still in there.'
  },
  {
    time: '19:05', person: 'friend',
    title: '沿河的老位置', titleEn: 'Our Usual Spot',
    clue: '没约哪座桥，她也知道。', clueEn: 'We never have to say which bridge.',
    note: '我在石桥上认出那条黄围巾。阿岚举起两只搪瓷杯，问我还喝不喝没加糖的。我们已经两年没在这儿见了。她递过来的，恰好是杯口没磕过的那只。',
    noteEn: 'I spot the yellow scarf on the stone bridge. Lan holds up two enamel cups. “Still no sugar?” We haven’t met here in two years. She gives me the cup without the chip.'
  },
  {
    time: '20:18', person: 'friend',
    title: '分你一半', titleEn: 'Half for You',
    clue: '她的旧相机里，总有一格留给我。', clueEn: 'Her old camera always has one frame left for me.',
    note: '我把口袋里的橘子分给阿岚一半。她举起旧相机，说先别吃。快门响时我正好在笑，倒是跟中学合照上的我一模一样。另一半我用橘皮包好，留给了晚些要见的人。',
    noteEn: 'I split the mandarin with Lan. She lifts her old camera. “Don’t eat it yet.” The shutter catches me laughing, just like in our school photo. I fold the peel around my half. There’s someone I’m seeing later.'
  },
  {
    time: '22:37', person: 'love',
    title: '慢一班的车', titleEn: 'The Bus After This',
    clue: '车到了，我们谁也没招手。', clueEn: 'The bus came. Neither of us waved.',
    note: '我把剩下的半颗橘子递给你。你低头一瓣一瓣地掰，车开过去时，红尾灯从你的围巾上滑了一下。“下一班还有吧？”我问。站牌就在身后，我们谁也没回头看。',
    noteEn: 'I give you the half I saved. You pull the wedges apart one by one. A bus goes by, its red lights slipping across your scarf. “There’s another one, isn’t there?” I ask. The timetable is right behind us. Neither of us turns to look.'
  },
  {
    time: '00:00', person: 'love',
    title: '留到明天', titleEn: 'Saved for Tomorrow',
    clue: '零点，窗边的手机亮了。', clueEn: 'At midnight my phone lights up by the window.',
    note: '零点，我在窗边收到你拍来的照片。白碟里躺着两瓣橘子。隔了一会儿，你又发来一句：“明天，一人一瓣？”我打了很久的字，最后只回了两个。几点？',
    noteEn: 'At midnight a picture from you lights up my window seat. Two mandarin wedges on a white saucer. A moment later, a message. “One each tomorrow?” I type a whole paragraph, erase it, and send two words. What time?'
  }
];

const storyPhotos = winterScenes.map((scene, index) => {
  const { time, person, clue, clueEn, ...writing } = scene;
  const serial = String(index + 1).padStart(2, '0');
  return {
    id: 'winter-' + serial,
    src: 'assets/story/winter-' + serial + '.jpg',
    date: time === '00:00' ? '2025-12-25' : '2025-12-24',
    ...writing,
    story: { chapter: index + 1, time, person, ...cast[person], clue, clueEn }
  };
});

const archivePhotos = [
  ['松枝上的金纹', 'Gold in the Branches', '灯亮起来时，窗边的那棵树，也有了自己的星空。', 'When the lights come on, the tree by the window gets a little sky of its own.'],
  ['雪夜归家', 'Home Through the Snow', '沿着覆雪的台阶走上去，屋檐下的灯已经为归家的人亮起。', 'Up the snow-covered steps, a light under the eaves is waiting for whoever comes home.'],
  ['姜饼出炉', 'Warm Gingerbread', '把刚刚烤好的那一盘，留给推门进来的人。', 'Leave the tray that just came out of the oven for whoever walks in next.'],
  ['一份冬日心意', 'Wrapped by Hand', '拆开礼物之前，先记住系丝带的那双手。', 'Before opening a present, take a moment for the hands that tied the ribbon.'],
  ['冬夜集市', 'The Winter Market', '天色渐暗，我们在亮着灯的小摊前多站了一会儿。', 'As the light went, we stayed a little longer by a lamp in the market.'],
  ['烛光晚餐', 'Supper by Candlelight', '把最后一盏灯关掉，让餐桌上的烛火再亮一会儿。', 'Switch off the last lamp and give the candles a little longer at the table.']
].map(([title, titleEn, note, noteEn], i) => ({
  id: 'print-' + (i + 1), title, titleEn, note, noteEn, date: '',
  src: 'assets/photos/' + String(i + 1).padStart(2, '0') + '.jpg'
}));

export const demoPhotos = [...storyPhotos, ...archivePhotos];
