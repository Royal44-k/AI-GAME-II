// A low-resolution dye field follows the visitor's movement. Rendering the
// soft field separately keeps the fine threads crisp on small screens.
const pigments = {
  noel: { mist: [115, 179, 139], thread: [244, 209, 140], fringe: [161, 193, 150] },
  frost: { mist: [105, 168, 201], thread: [219, 239, 250], fringe: [165, 182, 224] },
  ribbon: { mist: [186, 100, 119], thread: [255, 207, 156], fringe: [196, 142, 139] }
};

function dyeField() {
  const width = 100, height = 64, size = width * height;
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  const paint = surface.getContext('2d');
  const pixels = paint.createImageData(width, height);
  let density = new Float32Array(size), next = new Float32Array(size);
  const windX = new Float32Array(size), windY = new Float32Array(size);
  let expires = 0;

  function stir(x, y, dx, dy, now) {
    if (now >= expires) {
      density.fill(0); next.fill(0);
      windX.fill(0); windY.fill(0);
    }
    const cx = x * width, cy = y * height;
    const speed = Math.min(1, Math.hypot(dx, dy) * 28);
    for (let j = Math.max(1, Math.floor(cy - 7)); j < Math.min(height - 1, cy + 7); j++) {
      for (let i = Math.max(1, Math.floor(cx - 7)); i < Math.min(width - 1, cx + 7); i++) {
        const rx = i - cx, ry = j - cy, at = j * width + i;
        const falloff = Math.exp(-(rx * rx + ry * ry) / 9);
        density[at] = Math.min(1, density[at] + falloff * (.19 + speed * .55));
        windX[at] += (dx * 18 - ry * .075) * falloff;
        windY[at] += (dy * 18 + rx * .075) * falloff;
      }
    }
    expires = now + 2500;
  }
  function render(ctx, w, h, rgb, now, dt) {
    if (now >= expires) return;
    const fade = Math.pow(.96, dt);
    for (let j = 1; j < height - 1; j++) {
      for (let i = 1; i < width - 1; i++) {
        const at = j * width + i;
        const x = Math.max(0, Math.min(width - 1.001, i - dt * (windX[at] + .12 * Math.sin(j * .28 + now * .0004))));
        const y = Math.max(0, Math.min(height - 1.001, j - dt * (windY[at] - .15)));
        const left = Math.floor(x), top = Math.floor(y), offset = top * width + left;
        const tx = x - left, ty = y - top;
        next[at] = fade * ((1 - ty) * (density[offset] * (1 - tx) + density[offset + 1] * tx)
          + ty * (density[offset + width] * (1 - tx) + density[offset + width + 1] * tx));
        windX[at] *= fade;
        windY[at] *= fade;
        const p = at * 4;
        pixels.data[p] = rgb[0]; pixels.data[p + 1] = rgb[1]; pixels.data[p + 2] = rgb[2];
        pixels.data[p + 3] = next[at] * 135 * Math.min(1, (expires - now) / 450);
      }
    }
    [density, next] = [next, density];
    paint.putImageData(pixels, 0, 0);
    ctx.drawImage(surface, 0, 0, w, h);
  }
  return { stir, render };
}

export function winterLight(stage, treeCanvas) {
  const layer = document.createElement('canvas');
  layer.className = 'winter-light';
  layer.setAttribute('aria-hidden', 'true');
  stage.querySelector('#sky').after(layer);
  const ctx = layer.getContext('2d');
  const field = dyeField();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const threads = [], rings = [];
  let width = 1, height = 1, ratio = 1, frame = 0, previous = 0;
  let visible = true, previousTip = null, scene = 'noel';
  let origin = { x: 0, y: 0, width: 0, height: 0 };

  // Fine silk strands curl into a single band behind the paper prints.
  function silkHorizon(time, palette) {
    const t = time * .00013;
    const compact = width <= 650;
    const shift = compact ? -.2 : .2;
    for (let k = 0; k < 24; k++) {
      const s = k / 23;
      ctx.beginPath();
      for (let i = 0; i <= 70; i++) {
        const u = i / 70, x = width * (u * (1.1 - shift) + shift);
        const wave = Math.sin(u * 6.2 + t * .55);
        const crest = Math.sin(u * 9.5 - 1.8 + .24 * Math.sin(t));
        const spread = Math.sin(u * 8.5 + .7 * Math.sin(t)) * (.09 + .04 * wave);
        const y = height * ((compact ? .66 : .46) + .16 * wave + .08 * crest + (s - .5) * spread
          + .023 * Math.sin(u * 14 + s * 3 + t));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const gradient = ctx.createLinearGradient(width * Math.max(shift, 0), 0, width, 0);
      const ink = k % 4 ? palette.fringe : palette.thread;
      gradient.addColorStop(0, 'transparent');
      gradient.addColorStop(.32, 'rgba(' + ink + ',.13)');
      gradient.addColorStop(.70, 'rgba(' + ink + ',.23)');
      gradient.addColorStop(1, 'rgba(' + ink + ',.05)');
      ctx.strokeStyle = gradient;
      ctx.lineWidth = k === 22 ? 1.3 : .65;
      ctx.stroke();
    }
  }
  function addTip(x, y) {
    if (reduced.matches || !visible || document.querySelector('dialog[open]')) return;
    const now = performance.now();
    if (!previousTip || now - previousTip.time > 240) {
      threads.length = 0;
    } else {
      const dx = x - previousTip.x, dy = y - previousTip.y;
      if (Math.hypot(dx, dy) < 2.5 || now - previousTip.time < 12) return;
      field.stir(x / width, y / height, dx / width, dy / height, now);
    }
    previousTip = { x, y, time: now };
    threads.push(previousTip);
    if (threads.length > 32) threads.shift();
  }
  function glidingThreads(now, rgb) {
    while (threads.length && now - threads[0].time > 790) threads.shift();
    if (threads.length < 2) return;
    const end = threads[threads.length - 1];
    for (let lane = -2; lane <= 2; lane++) {
      ctx.beginPath();
      for (let i = 0; i < threads.length; i++) {
        const tip = threads[i], next = threads[i + 1] || tip;
        const age = (now - tip.time) / 790, dx = next.x - tip.x, dy = next.y - tip.y;
        const normal = Math.max(1, Math.hypot(dx, dy));
        const bend = lane * Math.sin(age * Math.PI) * 4.8;
        const x = tip.x - dy / normal * bend, y = tip.y + dx / normal * bend - age * age * 13;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(' + rgb + ',' + (.53 * Math.max(0, 1 - (now - end.time) / 790)) + ')';
      ctx.lineWidth = lane === 0 ? 1.6 : .7;
      ctx.stroke();
    }
  }
  function draw(now) {
    const palette = pigments[scene];
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    silkHorizon(reduced.matches ? 0 : now, palette);
    if (reduced.matches) return;
    ctx.globalCompositeOperation = 'screen';
    field.render(ctx, width, height, palette.mist, now, Math.min(2.4, (now - previous) / 40));
    glidingThreads(now, palette.thread);
    while (rings.length && now - rings[0].time > 1100) rings.shift();
    for (const ring of rings) {
      const progress = Math.min(1, (now - ring.time) / 1100);
      const radius = 6 + (1 - (1 - progress) ** 2) * Math.min(105, origin.height * .22);
      ctx.lineWidth = 1.4 * (1 - progress) + .35;
      ctx.strokeStyle = 'rgba(' + palette.thread + ',' + ((1 - progress) ** 1.7 * .8) + ')';
      ctx.beginPath(); ctx.arc(ring.x, ring.y, radius, 0, 2 * Math.PI); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, x = ring.x + Math.cos(a) * radius, y = ring.y + Math.sin(a) * radius;
        ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x + 2, y); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function animate(now) {
    frame = 0;
    if (document.hidden || !visible || reduced.matches) return;
    if (now - previous >= 40) { draw(now); previous = now; }
    frame = requestAnimationFrame(animate);
  }
  function wake() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (!visible || document.hidden) return;
    draw(performance.now());
    if (!reduced.matches) frame = requestAnimationFrame(animate);
  }
  function fit() {
    const stageBox = stage.getBoundingClientRect(), treeBox = treeCanvas.getBoundingClientRect();
    width = stageBox.width; height = stageBox.height;
    origin = { x: treeBox.left - stageBox.left, y: treeBox.top - stageBox.top, width: treeBox.width, height: treeBox.height };
    ratio = Math.min(devicePixelRatio || 1, 1.35);
    layer.width = Math.max(1, Math.round(width * ratio)); layer.height = Math.max(1, Math.round(height * ratio));
    wake();
  }
  treeCanvas.addEventListener('pointermove', e => {
    const rect = treeCanvas.getBoundingClientRect();
    addTip(origin.x + e.clientX - rect.left, origin.y + e.clientY - rect.top);
  }, { passive: true });
  window.addEventListener('noel:hand', ({detail}) => {
    addTip(origin.x + detail.x * origin.width, origin.y + detail.y * origin.height);
  });
  new ResizeObserver(fit).observe(stage);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(stage);
  reduced.addEventListener('change', wake);
  document.addEventListener('visibilitychange', wake);
  fit();
  return {
    setScene(id) { scene = id; if (reduced.matches) draw(0); },
    resonate() {
      if (!visible || reduced.matches) return;
      const scale = Math.min(origin.height * .82, origin.width * 1.04);
      rings.push({ x: origin.x + origin.width / 2, y: origin.y + (origin.height - scale) * .48 + scale * .016, time: performance.now() });
      if (rings.length > 4) rings.shift();
    }
  };
}
