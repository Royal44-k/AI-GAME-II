// The stereo performance is bundled so music never depends on a streaming service.
const recording = new URL('./music/silent-night.mp3', import.meta.url);
const webRecording = new URL('./music/silent-night-web.mp3', import.meta.url);
const accents = {
  open:[74,78,81], gather:[76,69,62], scene:[69,76], snow:[85,81,78,74]
};
// In story order the six hour markers quote the carol's opening notes in D.
const hourNotes=[[81],[83],[81],[78],[81],[83]];

export function musicBox(onState = () => {}) {
  let audio, context, master;
  let downloadedRecording;
  let state = 'paused', reading = false, pendingStop = null, serial = 0;
  let lastAccent = -Infinity;

  function report(value) {
    if (state === value) return;
    state = value;
    if (navigator.mediaSession) navigator.mediaSession.playbackState = value === 'playing' ? 'playing' : 'paused';
    onState(value);
  }
  function clearFade() {
    clearTimeout(pendingStop);
    pendingStop = null;
  }
  function volume(level, seconds) {
    if (!master) { if (audio) audio.volume = level; return; }
    const now = context.currentTime;
    const gain = master.gain;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else { gain.cancelScheduledValues(now); gain.setValueAtTime(gain.value, now); }
    gain.linearRampToValueAtTime(level, now + seconds);
  }
  function listeningLevel() { return reading ? .42 : .70; }
  function failed() {
    clearFade();
    audio?.pause();
    report('error');
  }
  function configure() {
    audio = new Audio();
    audio.preload = 'none';
    audio.loop = true;
    if (location.protocol !== 'https:') audio.src = recording.href;
    audio.addEventListener('play', () => {
      if (context?.state === 'suspended') context.resume().catch(() => { if (!audio.paused) failed(); });
    });
    audio.addEventListener('playing', () => {
      if (audio.paused || audio.error || pendingStop !== null) return;
      volume(listeningLevel(), .22);
      report('playing');
    });
    audio.addEventListener('pause', () => {
      if (!audio.paused) return;
      clearFade();
      if (context?.state === 'running') context.suspend().catch(() => {});
      if (!audio.error && state !== 'error') report('paused');
    });
    audio.addEventListener('ended', () => report('paused'));
    audio.addEventListener('error', failed);
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (AudioEngine) {
      try {
        context = new AudioEngine();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
        context.createMediaElementSource(audio).connect(master);
        context.addEventListener('statechange', () => {
          if (context.state === 'interrupted' && !audio.paused) audio.pause();
        });
      } catch {
        context?.close().catch(() => {});
        context = master = null;
      }
    }
    if (navigator.mediaSession) {
      if (window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({
        title:'平安夜 · Silent Night', artist:'Noël Archive', album:'掌心里的圣诞树'
      });
      for (const [action,handler] of [['play', () => start().catch(() => {})], ['pause', stop]]) {
        try { navigator.mediaSession.setActionHandler(action,handler); } catch { /* Optional OS controls. */ }
      }
    }
    window.addEventListener('pagehide', event => {
      serial++;
      clearFade();
      audio.pause();
      if (!event.persisted && downloadedRecording) URL.revokeObjectURL(downloadedRecording);
    });
  }

  async function start() {
    const request = ++serial;
    clearFade();
    if (!audio) configure();
    volume(listeningLevel(), .24);
    try {
      const resume = context && context.state !== 'running' ? context.resume() : null;
      if (location.protocol === 'https:' && !downloadedRecording) {
        // Fetch once so playback does not depend on a static host's media range handling.
        const [response] = await Promise.all([fetch(webRecording, {signal:AbortSignal.timeout(30000)}), resume]);
        if (!response.ok) throw new Error('The score could not be loaded');
        const bytes = await response.arrayBuffer();
        if (request !== serial) return;
        downloadedRecording = URL.createObjectURL(new Blob([bytes], {type:'audio/mpeg'}));
        audio.src = downloadedRecording;
        await audio.play();
      } else {
        if (audio.error) audio.load();
        await Promise.all([audio.play(), resume]);
      }
    } catch (error) {
      if (request !== serial) return;
      failed();
      throw error;
    }
  }
  function stop() {
    serial++;
    clearFade();
    if (!audio || audio.paused) return;
    if (!master || state !== 'playing') { audio.pause(); return; }
    volume(0, .11);
    pendingStop = setTimeout(() => { pendingStop = null; audio.pause(); }, 120);
  }
  function setReading(value) {
    reading = Boolean(value);
    if (audio && !audio.paused && pendingStop === null) volume(listeningLevel(), .48);
  }
  function accent(action, chapter) {
    if (!master || state !== 'playing' || audio.paused || pendingStop !== null) return;
    const notes = action === 'hour' ? hourNotes[chapter - 1] : accents[action];
    if (!notes || context.state !== 'running') return;
    const now = context.currentTime;
    if (now - lastAccent < .22) return;
    lastAccent = now;
    notes.forEach((note,i) => {
      const at = now + .065*i;
      const bell = context.createOscillator(), envelope = context.createGain();
      bell.frequency.value = 440 * 2 ** ((note-69)/12);
      envelope.gain.setValueAtTime(.0001, at);
      envelope.gain.exponentialRampToValueAtTime(.029 - i*.003, at+.013);
      envelope.gain.exponentialRampToValueAtTime(.0001, at+.78);
      bell.connect(envelope).connect(master);
      bell.onended = () => { bell.disconnect(); envelope.disconnect(); };
      bell.start(at);
      bell.stop(at+.8);
    });
  }
  return {start, stop, setReading, accent};
}
