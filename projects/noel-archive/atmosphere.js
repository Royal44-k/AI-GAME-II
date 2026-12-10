const paths = {
  snow:'<path d="M12 2v20M3.4 7l17.2 10M3.4 17 20.6 7M9.3 4.5 12 7l2.7-2.5m-5.4 15L12 17l2.7 2.5M4.2 10.5l3.5-1.1-.8-3.5m10.2 12.2-.8-3.5 3.5-1.1M7 18.1l.7-3.5-3.5-1.1m15.6-3-3.5-1.1.8-3.5"/>',
  film:'<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M6 4v16m12-16v16M3 9h3m-3 6h3m12-6h3m-3 6h3m-11-6 4.6 3-4.6 3z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', x:'<path d="m6 6 12 12M6 18 18 6"/>',
  left:'<path d="m14.5 6-6 6 6 6"/>',right:'<path d="m9.5 6 6 6-6 6"/>',
  soundOff:'<path d="m3 9 4 0 5-4v14l-5-4H3zm13 1 5 5m0-5-5 5"/>',
  sound:'<path d="m3 9 4 0 5-4v14l-5-4H3zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  hand:'<path d="M8 13V6.5a1.45 1.45 0 0 1 2.9 0v5.2-7.4a1.45 1.45 0 0 1 2.9 0v7.2-6a1.4 1.4 0 0 1 2.8 0v6.4-4.2a1.4 1.4 0 0 1 2.8 0v6.8c0 4.3-2 7-6.2 7-2.8 0-4.4-1.3-5.8-3.3L3.7 13a1.45 1.45 0 0 1 2.2-1.8L8 13z"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 4 2c-1 .7-1.6 1-1.6 2.5m0 2h.01"/>',
  rotate:'<path d="M6 5 3 8l3 3M3 8h9c5 0 9 2.2 9 5s-4 5-9 5-9-2.2-9-5"/>',
  scatter:'<rect x="3" y="4" width="6" height="7" rx="1"/><rect x="14" y="3" width="6" height="6" rx="1"/><rect x="12" y="14" width="8" height="7" rx="1"/>',
  full:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  heart:'<path d="M20.5 5.7c-2.5-2.5-6.2-1.4-8.5 1.2-2.3-2.6-6-3.7-8.5-1.2-2.1 2.2-1.6 5.4.5 7.6l8 7.2 8-7.2c2.1-2.2 2.6-5.4.5-7.6z"/>',
  edit:'<path d="m14.5 5.5 4 4M4 20l4.7-1 12-12a1.4 1.4 0 0 0 0-2L19 3.3a1.4 1.4 0 0 0-2 0l-12 12z"/>',
  pinch:'<path d="M4 16c3 .8 4.7 2.6 6 3.8 1.4 1.4 5.4.4 7-1.6l3-3.8V9a1.5 1.5 0 0 0-3 0V7a1.5 1.5 0 0 0-3 0V4.8a1.5 1.5 0 0 0-3 0v7.7L8.3 9.8c-1.8-1.8-4.2.6-2.6 2.3l3.6 4.3"/>',
  fist:'<path d="M5 9V7a2 2 0 0 1 4 0v3-5a2 2 0 0 1 4 0v5-4a2 2 0 0 1 4 0v4-3a2 2 0 0 1 4 0v6c0 4-2 7-6 7h-3c-3 0-4.2-1.2-6-4l-3-4a2 2 0 0 1 3-2l4 3"/>'
};
export const icon=name=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24">'+paths[name]+'</svg>';
export function decorateIcons(root=document){root.querySelectorAll('[data-icon]').forEach(el=>el.replaceWith(document.createRange().createContextualFragment(icon(el.dataset.icon))))}
export function drawSky(canvas){
  function draw(){
    const box=canvas.getBoundingClientRect(),w=box.width,h=box.height,d=Math.min(devicePixelRatio||1,2);
    canvas.width=w*d;canvas.height=h*d;
    const c=canvas.getContext('2d');c.scale(d,d);
    let seed=3459;
    const rnd=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
    for(let i=0;i<w*h/1750;i++){
      const x=rnd()*w,y=rnd()*h,r=rnd();
      c.fillStyle='rgba(229,215,172,'+(.13+rnd()*.43)+')';
      c.beginPath();c.arc(x,y,r*.85+.24,0,Math.PI*2);c.fill();
      if(r>.962){c.beginPath();c.moveTo(x,y-4);c.quadraticCurveTo(x+.2,y-.4,x+3,y);c.quadraticCurveTo(x+.4,y+.2,x,y+4);c.quadraticCurveTo(x-.3,y+.3,x-3,y);c.quadraticCurveTo(x-.2,y-.4,x,y-4);c.fill()}
    }
    // Copperplate hatching follows the contours of distant snowy ridges.
    function ridge(x,layer){const u=x/w;return h-(11+layer*3)-(Math.pow(Math.abs(u-.51)*1.8,2)*h*.11) + Math.sin(u*12+layer*.34)*9+Math.sin(u*31+layer*.29)*3+Math.sin(u*72+.17*layer)*1.4}
    for(let k=0;k<15;k++){c.strokeStyle='rgba(187,180,132,'+(.055+k*.003)+')';c.lineWidth=.7;c.beginPath();for(let x=0;x<=w+4;x+=4){const y=ridge(x,k);if(x===0)c.moveTo(x,y);else c.lineTo(x,y)}c.stroke()}
    // Lightly etched sprays at the edges frame the night sky.
    function sprig(x,y,l,a,alpha){c.save();c.translate(x,y);c.rotate(a);c.strokeStyle='rgba(167,169,125,'+alpha+')';c.lineWidth=.75;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(l*.55,l*.1,l,0);c.stroke();
      for(let i=0;i<65;i++){const t=i/65,base=l*t,mid=Math.sin(t*Math.PI)*l*.045;for(const s of [-1,1]){const len=l*(.2*(1-t)+.032)*(.6+rnd()*.4);c.beginPath();c.moveTo(base,mid);c.quadraticCurveTo(base+len*.52,mid+s*len*.52,base+len*.8,mid+s*len);c.stroke()}}c.restore()}
    if(w>650){sprig(w+10,-12,160,2.15,.26);sprig(w+8,0,120,2.85,.22);sprig(w-16,27,102,1.75,.20);sprig(-10,h-43,100,-.72,.21)}
  }
  const obs=new ResizeObserver(draw);obs.observe(canvas);draw();
}
export {musicBox} from './assets/carol.js';
