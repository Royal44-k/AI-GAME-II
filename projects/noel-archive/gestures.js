import { createGestureInterpreter } from './assets/gesture-interpreter.js'

// MediaPipe loads only after the visitor requests the camera. Every inference
// asset is served by the same local server as the album.
const assetRoot = new URL('./vendor/handtracking/', import.meta.url)
const noop = () => {}

function captureIssue(error) {
  switch (error.name) {
    case 'NotAllowedError':
    case 'SecurityError': return ['permission', '浏览器没有交付镜头画面。']
    case 'NotFoundError':
    case 'OverconstrainedError': return ['device', '没有找到可用的镜头。']
    case 'NotReadableError':
    case 'AbortError': return ['busy', '镜头暂时无法传来画面。']
    default: return ['device', '这次未能连接到镜头。']
  }
}

export function createGestureController({
  onState = noop, onMove = noop, onPinch = noop, onOpenPalm = noop, onFist = noop,
  onVictory = noop, onSwipe = noop, onThumbUp = noop, onPose = noop,
  onLandmarks = noop, onPreview = noop
} = {}) {
  const actions = { pinch: onPinch, open: onOpenPalm, fist: onFist, victory: onVictory, thumb: onThumbUp }
  let session
  let state = 'off'

  function status(next, message, issue) {
    if (state === next) return
    state = next
    onState(next, message, issue)
  }

  function release(current) {
    if (!current) return
    clearTimeout(current.promptTimer)
    clearTimeout(current.prepareTimer)
    cancelAnimationFrame(current.frame)
    current.stream?.getTracks().forEach(track => track.stop())
    current.video.pause()
    current.video.srcObject = null
    onPreview(null)
    onLandmarks(null)
    onPose({ pose: 'neutral', progress: 0 })
    current.model?.close()
    window.removeEventListener('pagehide', stop)
  }

  function stop() {
    const current = session
    session = null
    release(current)
    status('off', '')
  }

  function fail(current, issue, message) {
    if (session !== current) return
    session = null
    release(current)
    status('error', message, issue)
  }

  function handleFrame(current, now) {
    if (session !== current) return
    const video = current.video
    if (video.readyState >= 2 && now - current.lastFrame >= 65 && video.currentTime !== current.videoTime) {
      current.lastFrame = now
      current.videoTime = video.currentTime
      try {
        const result = current.model.detectForVideo(video, now)
        const landmarks = result.landmarks[0]
        if (landmarks && result.worldLandmarks[0]) {
          status('tracking', '星光已落在指尖，张开手掌便能舒展相纸。')
          current.lastSeen = now
          const gesture = current.interpreter.sample(landmarks, result.worldLandmarks[0], now, video.videoWidth / video.videoHeight)
          onLandmarks(landmarks)
          onPose({ pose: gesture.pose, progress: gesture.progress, steering: gesture.steering })
          onMove(gesture.pointer)
          actions[gesture.action]?.(gesture.action === 'pinch' ? gesture.pinchAnchor : gesture.pointer)
          if (gesture.swipe) onSwipe(gesture.swipe)
        } else {
          current.interpreter.missing(now)
          onLandmarks(null)
          onPose({ pose: 'neutral', progress: 0 })
          if (now - current.lastSeen > 240) status('searching', '把手掌举进小窗，等一颗星落在指尖。')
        }
      } catch {
        fail(current, 'model', '指尖的星光暂停了，可以重新连接识别器。')
        return
      }
    }
    if (session === current) current.frame = requestAnimationFrame(time => handleFrame(current, time))
  }

  async function enable(current) {
    let phase = 'capture'
    try {
      const policy = document.permissionsPolicy || document.featurePolicy
      if (policy?.allowsFeature('camera') === false) {
        fail(current, 'policy', '当前预览窗口限制了镜头访问。')
        return false
      }
      if (!window.isSecureContext) {
        fail(current, 'context', '镜头需要本机地址或 HTTPS 页面。')
        return false
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        fail(current, 'unsupported', '这个窗口没有提供镜头接口。')
        return false
      }
      current.promptTimer = setTimeout(() => {
        if (current === session) status('waiting', '还在等候镜头回应。没有弹窗？', 'waiting')
      }, 8000)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { ...(current.deviceId ? {deviceId: {exact: current.deviceId}} : {facingMode: 'user'}), width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } },
        audio: false
      })
      clearTimeout(current.promptTimer)
      if (current !== session) {
        stream.getTracks().forEach(track => track.stop())
        return false
      }
      current.stream = stream
      const track = stream.getVideoTracks()[0]
      if (!track) {
        fail(current, 'device', '镜头没有返回视频轨道。')
        return false
      }
      track.addEventListener('ended', () => fail(current, 'device', '与镜头的连接已断开。'), { once: true })
      phase = 'playback'
      current.video.srcObject = stream
      onPreview(current.video)
      status('preparing', '镜头已连接，正在冲洗第一帧星光…')
      current.prepareTimer = setTimeout(() => fail(current, 'playback', '镜头已连接，但第一帧画面一直没有到达。'), 12000)
      await current.video.play()
      clearTimeout(current.prepareTimer)
      if (current !== session) return false
      phase = 'model'
      current.prepareTimer = setTimeout(() => fail(current, 'model', '镜头已连接，本地手部识别器仍未就绪。'), 30000)
      const { FilesetResolver, HandLandmarker } = await import(new URL('vision_bundle.mjs', assetRoot).href)
      if (current !== session) return false
      const wasm = await FilesetResolver.forVisionTasks(new URL('wasm', assetRoot).href)
      const model = await HandLandmarker.createFromOptions(wasm, {
        baseOptions: { modelAssetPath: new URL('hand_landmarker.task', assetRoot).href, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.58,
        minTrackingConfidence: 0.55
      })
      clearTimeout(current.prepareTimer)
      if (current !== session) {
        model.close()
        return false
      }
      current.model = model
      status('searching', '把手掌举进小窗，等一颗星落在指尖。')
      current.frame = requestAnimationFrame(time => handleFrame(current, time))
      return true
    } catch (error) {
      if (phase === 'capture') {
        let [issue, reason] = captureIssue(error)
        if (issue === 'permission') {
          try {
            const permission = await navigator.permissions.query({name:'camera'})
            if (permission.state === 'denied') reason = '浏览器报告：本站的镜头访问已被阻止。'
            if (permission.state === 'granted') {
              issue = 'system'
              reason = '网站已获镜头权限，但系统或宿主窗口仍未提供画面。'
            }
          } catch { /* Some browsers do not expose the camera permission separately. */ }
        }
        fail(current, issue, reason)
      }
      else if (phase === 'playback') fail(current, 'playback', '镜头已连接，画面播放未能开始。')
      else fail(current, 'model', '镜头已连接，本地手部识别器未能载入。')
      return false
    }
  }

  function start(deviceId) {
    if (session) return session.ready
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    const current = { video, deviceId, frame: 0, lastSeen: 0, lastFrame: -Infinity, videoTime: -1, interpreter: createGestureInterpreter() }
    session = current
    window.addEventListener('pagehide', stop, { once: true })
    status('loading', '请在浏览器询问时允许摄像头，让镜头遇见你的指尖。')
    current.ready = enable(current)
    return current.ready
  }

  return { start, stop }
}
