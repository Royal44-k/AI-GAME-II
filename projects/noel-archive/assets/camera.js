import {createGestureController} from '../gestures.js';
import {demoPhotos} from '../photos.js';
import {fingerChains} from './gesture-guide.js';

const advice = {
  policy: '这个预览页的嵌入策略限制了摄像头。请用独立浏览器打开相册，再点「点缀此夜」。',
  unsupported: '请在独立的 Chrome 或 Edge 中打开相册，再点「点缀此夜」。',
  context: '请通过本机启动器打开相册，或使用 HTTPS 地址，然后重新邀请镜头。',
  permission: '点地址栏左侧的网站权限，将摄像头设为「允许」后重试。若侧栏没有这个选项，可在独立浏览器中继续。Windows 用户也可检查「设置 → 隐私和安全性 → 相机」中的桌面应用访问开关。',
  system: '如果正在使用预览侧栏，请在独立浏览器中再试一次。Windows 用户可在「设置 → 隐私和安全性 → 相机」检查相机及桌面应用的访问开关，再点「再邀星光」。',
  busy: '请先结束正在占用镜头的视频通话，打开镜头挡片，再点「再邀星光」。',
  device: '请检查摄像头连接与设备开关。重新连接后，点「再邀星光」使用默认镜头。',
  playback: '请让相册保持在前台，再点「再邀星光」播放镜头画面。',
  model: '请确认本地相册服务仍在运行，再点「再邀星光」重新加载手部模型。',
  waiting: '请查看浏览器地址栏旁的权限询问。如果当前窗口始终没有询问，可以把相册带到独立浏览器。'
};
const recovery = {
  policy: ['Camera access is limited in this preview.', 'Open the album in a separate browser and choose Hand gestures.'],
  unsupported: ['This window cannot access a camera.', 'Open the album in Chrome or Edge, then choose Hand gestures.'],
  context: ['A local or HTTPS address is required.', 'Use the local album launcher or an HTTPS address, then try again.'],
  permission: ['Camera permission was not granted.', 'Allow Camera in the site settings beside the address bar, then retry. On Windows, also check desktop app access under Privacy & security → Camera.'],
  system: ['The browser has permission but has no video.', 'Try a separate browser, then check desktop app access under Windows Settings → Privacy & security → Camera.'],
  busy: ['The camera is unavailable.', 'Close any other video session, open the camera cover and retry.'],
  device: ['No camera image is available.', 'Check the camera connection and its physical switch, then retry.'],
  playback: ['The camera connected but video did not start.', 'Keep this tab in front and retry.'],
  model: ['Hand tracking is unavailable.', 'Check that the local album is running, then retry to reload hand tracking.'],
  waiting: ['Waiting for camera permission.', 'Check the browser’s camera prompt. If none appears, open the album in a separate window.']
};
const arrival = {
  reason: ['让第一束光落在掌心。','Let the first light find your palm.'],
  advice: ['点「点缀此夜」并允许浏览器取景。五指张开，看见相纸离枝后，伸出食指与中指停稳半秒，就能读信。画面仅在本机识别。','Choose Light the night and allow the camera. Open your palm to unfold the prints, then hold two fingers still to read. Video stays on this device.']
};
const cameraEnglish = {
  loading: 'Allow camera access when prompted.',
  waiting: 'Waiting for camera permission.',
  preparing: 'Camera connected. Preparing hand tracking.',
  searching: 'Hold one hand in view.',
  tracking: 'Hand in view. Open your palm.'
};
function englishLine(node, text) {
  const line = document.createElement('span');
  line.lang = 'en';
  line.textContent = text;
  node.append(line);
}

export function setupCamera({onStateChange, onMove, onPinch, onOpenPalm, onFist, onSwipe, onThumbUp, onVictory, onPose}){
  const byId = id => document.getElementById(id);
  const button = byId('camera'), help = byId('camera-help'), message = byId('camera-state');
  const monitor = byId('camera-monitor'), mirror = byId('camera-mirror'), devices = byId('camera-device');
  const dialog = byId('camera-dialog'), urlField = byId('camera-url');
  const retry = byId('camera-retry');
  const edge = document.createElement('button');
  edge.id = 'camera-edge'; edge.type = 'button';
  byId('camera-edge').replaceWith(edge);
  const idleMessage = message.textContent;
  const buttonEnglish = button.querySelector('[lang="en"]');
  const idleEnglish = buttonEnglish?.textContent || 'Hand gestures';
  const copyButton = byId('camera-copy');
  byId('camera-dismiss').setAttribute('aria-label','关闭镜头帮助 · Close camera help');
  byId('camera-title').textContent = '镜头来信';
  englishLine(byId('camera-title'), 'Camera help');
  const externalLabel = '移步浏览器取景 · Open in browser ↗';
  const localLauncher = location.protocol === 'http:' && ['127.0.0.1','localhost'].includes(location.hostname) && /Windows/i.test(navigator.userAgent);
  const viaInvitation = new URL(location.href).searchParams.get('viewfinder') === '1';
  const preferBrowser = () => localLauncher && (['policy','unsupported'].includes(issue) || (issue === 'system' && !viaInvitation));
  edge.textContent = externalLabel;
  devices.setAttribute('aria-label', '选择摄像头 · Choose camera');
  urlField.setAttribute('aria-label', '相册地址 · Album address');
  const instructions = byId('camera-other').querySelector('.dialog-copy');
  if (localLauncher) {
    englishLine(instructions, 'Paste this address into Chrome or Edge, or open 启动相册.cmd in the album folder.');
  } else {
    instructions.textContent = '可把链接复制到独立浏览器取景，也可以直接点击相纸。';
    englishLine(instructions, 'Try the link in a separate browser, or tap a print to read.');
  }
  englishLine(monitor.querySelector('figcaption'), 'Viewfinder');
  let active = false;
  let issue = null, dialogMode = '', sending = false;
  const trace = document.createElement('canvas');
  trace.className = 'hand-trace';
  trace.setAttribute('aria-hidden','true');
  const ink = trace.getContext('2d');
  const sign = byId('hand-silhouette');
  const signInk = sign.getContext('2d');

  function drawHand(points){
    signInk.clearRect(0,0,sign.width,sign.height);
    const video = mirror.querySelector('video');
    if (!video || !video.videoWidth) return;
    const width = mirror.clientWidth, height = mirror.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const pixelsX = Math.round(width * ratio), pixelsY = Math.round(height * ratio);
    if (trace.width !== pixelsX || trace.height !== pixelsY) {
      trace.width = pixelsX; trace.height = pixelsY;
    }
    ink.setTransform(ratio,0,0,ratio,0,0);
    ink.clearRect(0,0,width,height);
    if (!points?.length) return;
    const scale = Math.min(width/video.videoWidth,height/video.videoHeight);
    const w=video.videoWidth*scale,h=video.videoHeight*scale;
    const xy=points.map(p=>[(width-w)/2+(1-p.x)*w,(height-h)/2+p.y*h]);
    traceSkeleton(ink,xy,1);
    const xs=xy.map(([x])=>x),ys=xy.map(([,y])=>y);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    const fit=60/Math.max(1,right-left,bottom-top);
    const closeUp=xy.map(([x,y])=>[36+(x-(left+right)/2)*fit,36+(y-(top+bottom)/2)*fit]);
    traceSkeleton(signInk,closeUp,1.4);
  }
  function traceSkeleton(context,points,weight){
    context.beginPath();
    for(const chain of fingerChains){
      context.moveTo(...points[chain[0]]);
      for(const index of chain.slice(1))context.lineTo(...points[index]);
    }
    context.lineWidth=1.5*weight;context.strokeStyle='#f2d181';context.stroke();
    for(const index of [0,4,8,12,16,20]){
      context.beginPath();context.arc(...points[index],(index===8?2.5:1.7)*weight,0,2*Math.PI);
      context.fillStyle=index===8?'#fffbe6':'#e5d9bc';context.fill();
    }
  }

  function setLines(id, zh, en){
    const node = byId(id);
    node.textContent = zh;
    englishLine(node, en);
  }
  function albumAddress(){
    const url = new URL(location.protocol === 'file:' || !window.isSecureContext ? 'http://127.0.0.1:4173/' : location.href);
    const hour = new URLSearchParams(location.search).get('hour');
    url.search = ''; url.hash = '';
    url.searchParams.set('scene',document.body.dataset.theme || 'noel');
    if(hour && demoPhotos.some(photo => photo.story?.time === hour)) url.searchParams.set('hour',hour);
    url.searchParams.set('viewfinder','1');
    return url;
  }
  function showCameraDialog(mode){
    dialogMode = mode;
    const arriving = mode === 'arrival';
    const windowLimited = ['policy','unsupported'].includes(issue);
    urlField.value = albumAddress().href;
    if(arriving){
      setLines('camera-reason',...arrival.reason);
      setLines('camera-advice',...arrival.advice);
    }else{
      byId('camera-reason').replaceChildren(...Array.from(message.childNodes, node=>node.cloneNode(true)));
      setLines('camera-advice', advice[issue] || advice.waiting, (recovery[issue] || recovery.waiting)[1]);
    }
    retry.textContent = arriving ? '点缀此夜 · Light the night' : issue === 'waiting' ? '继续等候 · Keep waiting' : '再邀星光 · Retry';
    retry.hidden = windowLimited && localLauncher && !arriving;
    retry.classList.toggle('primary', arriving || !preferBrowser());
    byId('camera-other').hidden = arriving;
    edge.hidden = arriving || !localLauncher;
    edge.disabled = sending;
    edge.textContent = externalLabel;
    edge.classList.toggle('primary',preferBrowser() && !arriving);
    copyButton.textContent = '复制 · Copy';
    if (!dialog.open) dialog.showModal();
    if(arriving) retry.focus();
    else if(preferBrowser()) edge.focus();
  }

  async function showPreview(video){
    mirror.replaceChildren();
    monitor.hidden = !video;
    devices.hidden = true;
    devices.replaceChildren();
    if (!video) return;
    video.setAttribute('aria-label','镜像取景画面 · Mirrored camera preview');
    mirror.append(video,trace);
    try {
      const inputs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId);
      if (video.parentNode !== mirror || inputs.length < 2) return;
      const current = video.srcObject?.getVideoTracks()[0]?.getSettings().deviceId;
      inputs.forEach((input, i) => {
        const option = new Option(input.label || '摄像头 · Camera ' + (i+1), input.deviceId);
        devices.add(option);
      });
      if (current) devices.value = current;
      devices.hidden = false;
    } catch { /* Cameras without device enumeration still provide a live preview. */ }
  }

  const gesture = createGestureController({
    onMove, onPinch, onOpenPalm, onFist, onVictory, onThumbUp, onSwipe, onPose,
    onLandmarks:drawHand, onPreview:showPreview,
    onState(status, text, problem){
      active = !['off','error'].includes(status);
      issue = problem;
      message.textContent = status === 'off' ? idleMessage : text;
      if (status !== 'off') {
        const reasonEnglish = cameraEnglish[status] || (recovery[problem] || recovery.device)[0];
        englishLine(message, reasonEnglish);
      }
      button.querySelector('span').textContent = active ? '收起星光' : status === 'error' ? '再邀星光' : '点缀此夜';
      if (buttonEnglish) buttonEnglish.textContent = active ? 'Close camera' : status === 'error' ? 'Try again' : idleEnglish;
      if(status === 'error' && preferBrowser()){
        button.querySelector('span').textContent = '移步寻光';
        if(buttonEnglish) buttonEnglish.textContent = 'Open in browser';
      }
      button.title = active ? '停止镜头与手势识别 · Stop camera' : status === 'error' && preferBrowser() ? externalLabel : '使用摄像头，让树随指尖绽放 · Use camera gestures';
      button.setAttribute('aria-pressed', String(active));
      help.hidden = !problem;
      monitor.dataset.tracking = String(status === 'tracking');
      onStateChange(status);
      if (['waiting','error'].includes(status) && (dialog.open || !document.querySelector('dialog[open]'))) showCameraDialog('recovery');
      if (status === 'preparing' && dialog.open) dialog.close();
    }
  });

  button.onclick = () => {
    if(active) gesture.stop();
    else if(preferBrowser()) { showCameraDialog('recovery'); edge.click(); }
    else gesture.start();
  };
  devices.onchange = () => {const deviceId = devices.value; gesture.stop(); gesture.start(deviceId)};
  byId('camera-dismiss').onclick = () => dialog.close();
  retry.onclick = () => {
    dialog.close();
    if(issue === 'waiting' && active) return;
    if (active) gesture.stop();
    gesture.start();
  };
  byId('camera-copy').onclick = async () => {
    try {await navigator.clipboard.writeText(urlField.value); copyButton.textContent = '已复制 · Copied'}
    catch {urlField.focus(); urlField.select(); copyButton.textContent = '请复制 · Copy selection'}
  };
  edge.onclick = async () => {
    if(sending) return;
    sending = true; edge.disabled = true;
    const mode = dialogMode;
    try {
      const target = new URL('/api/open-viewfinder',location.origin);
      const selection = albumAddress().searchParams;
      target.searchParams.set('scene',selection.get('scene'));
      if(selection.has('hour')) target.searchParams.set('hour',selection.get('hour'));
      const response = await fetch(target,{method:'POST',headers:{'X-Noel-Intent':'open-viewfinder'},signal:AbortSignal.timeout(7000)});
      if(!response.ok) throw new Error('launch');
      if(active) gesture.stop();
      if(dialog.open && mode===dialogMode){
        setLines('camera-reason','取景邀请已送到浏览器。','Your viewfinder invitation has opened in the browser.');
        setLines('camera-advice','请在新窗口点「点缀此夜」。若浏览器在后台，可以从任务栏切换过去，或复制下方地址。','Choose Light the night in the new window. If it opened in the background, switch to your browser or copy the address below.');
        edge.textContent = '再次打开 · Open again ↗';
        retry.hidden = true;
      }
    }catch{
      setLines('camera-advice','请复制下方取景地址到 Chrome 或 Edge，或双击「启动相册.cmd」打开相册。','Copy the viewfinder address into Chrome or Edge, or run 启动相册.cmd from the album folder.');
      urlField.select();
    }finally{sending=false;edge.disabled=false}
  };
  help.onclick = () => showCameraDialog('recovery');
  if(viaInvitation) showCameraDialog('arrival');
}
