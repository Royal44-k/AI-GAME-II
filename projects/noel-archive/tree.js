import {createGlobe} from './assets/glass-globe.js'

const TAU = Math.PI * 2
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const blend = (a, b, t) => a + (b - a) * t

function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const styles = {
  noel: {
    boughs: ['#0c2821','#12382c','#194935','#265a40','#3f6948','#60764d','#a99b65'],
    canopy:['#0a221c','#102e23','#173c2b'],
    light: [255, 202, 120], wire: '#ad8d52', stars: ['#fff4ce','#e7bd72','#a0713c'],
    balls: [['#ffded2','#e05a43','#922e25','#461714'],['#fff3bd','#d7ac60','#946b36','#47351f']],
  },
  frost: {
    boughs: ['#193344','#244354','#355469','#537485','#79949c','#aec4bf','#d6ded1'],
    canopy:['#152d36','#213943','#2d4851'],
    light: [177, 225, 252], wire: '#97b9bf', stars: ['#f4ffff','#c1dbe7','#6793a7'],
    balls: [['#ffffff','#b5dde0','#6596a3','#2a4757'],['#ffffff','#aac9de','#617d99','#304153']],
  },
  ribbon: {
    boughs: ['#242520','#2e352a','#354332','#3c4a34','#4e5638','#6d6742','#94865b'],
    canopy:['#21271e','#2b3021','#353b27'],
    light: [255, 187, 116], wire: '#c89465', stars: ['#fff0b4','#eab878','#a7653a'],
    balls: [['#ffe0dd','#c86661','#862f37','#3d101a'],['#ffe9ad','#d99b54','#94673f','#463323']],
  },
}

// Each bough has a central stem, paired secondary stems and fans of tapered needles.
// Coordinates use tree height as the unit and y increases towards the ground.
function growTree() {
  const rand = seeded(12602)
  const boughs = []
  const points = []
  for (let tier = 0; tier < 13; tier++) {
    const t = .042 + tier * .069
    const count = 6 + Math.round(tier * .68)
    for (let j = 0; j < count; j++) {
      const a = (j / count + tier * .382 + (rand() - .5) * .024) * TAU
      const ca = Math.cos(a), sa = Math.sin(a)
      const length = (.013 + .377 * Math.pow(t, .84)) * (.86 + .21 * rand())
      const root = t - .018 + rand() * .022
      const groups = Array.from({length: 5}, () => [])
      const fins = []
      const line = (g, x, y, z, u, v, w) => groups[g].push(x, y, z, u, v, w)
      let prev = [0,root,0]
      for (let step = 1; step <= 10; step++) {
        const k = step / 10
        const r = k * length
        const x = ca * r, z = sa * r
        const y = root + (.032 + t * .076) * Math.sin(k * 1.9) - .017 * k ** 4
        line(0,...prev,x,y,z)
        prev = [x,y,z]
        for (const side of [-1,1]) {
          const wing = (.006 + length * .23) * (1.04 - k * .65) * (.85 + .28 * rand())
          const dx = (ca * .68 - sa * side * .78) * wing
          const dz = (sa * .68 + ca * side * .78) * wing
          const dy = -wing * (.25 + .25 * rand())
          line(1,x,y,z,x+dx,y+dy,z+dz)
          fins.push(x,y,z,x+dx,y+dy,z+dz,x+ca*wing*.9,y+wing*.04,z+sa*wing*.9)
          for (let n = 0; n < 6; n++) {
            const m = (n + rand() * .4) / 6
            const bx = x + dx * m, bz = z + dz * m, by = y + dy * m
            const pin = (.006 + .014 * (1 - m * .46)) * (.7 + .6 * rand())
            for (const sweep of [-1,1]) {
              const lean = side * (.5 + sweep * .67)
              const u = bx + (ca * .9 - sa * lean) * pin
              const w = bz + (sa * .9 + ca * lean) * pin
              const v = by - pin * (.25 + .83 * rand())
              const group = 1 + Math.floor(rand() * 2.8 + m * .52)
              line(group,bx,by,bz,u,v,w)
              if (rand() < .011) points.push({x:u,y:v,z:w,p:rand()*TAU,size:.0008+rand()*.0018})
            }
          }
        }
      }
      boughs.push({a,depth:0,fins:new Float32Array(fins),groups:groups.map(g=>new Float32Array(g))})
    }
  }
  return {boughs, points}
}

function halo(ctx, x, y, radius, rgb, alpha) {
  const g = ctx.createRadialGradient(x,y,0,x,y,radius)
  g.addColorStop(0,'rgba('+rgb+','+alpha+')')
  g.addColorStop(.24,'rgba('+rgb+','+(alpha*.42)+')')
  g.addColorStop(1,'rgba('+rgb+',0)')
  ctx.fillStyle = g
  ctx.fillRect(x-radius,y-radius,radius*2,radius*2)
}

function ornamentSprite(colors) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 100
  const c = tile.getContext('2d')
  const g = c.createRadialGradient(39,31,0,50,51,37)
  g.addColorStop(0,colors[0])
  g.addColorStop(.17,colors[1])
  g.addColorStop(.55,colors[2])
  g.addColorStop(.92,colors[3])
  g.addColorStop(1,colors[2])
  c.fillStyle = g
  c.beginPath(); c.arc(50,51,36,0,TAU); c.fill()
  c.strokeStyle = colors[1]
  c.lineWidth = .9
  for (let i = -2; i <= 2; i++) {
    c.beginPath(); c.moveTo(50,15); c.bezierCurveTo(50+i*21,22,50+i*22,73,50,87); c.stroke()
  }
  c.fillStyle = '#b29b6c'
  c.fillRect(44,11,12,7)
  c.strokeStyle = '#c4b58a'
  c.lineWidth = 1.6
  c.beginPath(); c.ellipse(50,8,3.3,5,0,0,TAU); c.stroke()
  c.fillStyle = colors[0]
  c.beginPath(); c.ellipse(38,34,3.9,2.2,-.6,0,TAU); c.fill()
  return tile
}

function treeTop(c,x,y,r,theme) {
  const st = styles[theme]
  halo(c,x,y,r*4,st.light,.18)
  c.save(); c.translate(x,y)
  if (theme === 'frost') {
    c.lineCap='round'; c.strokeStyle=st.stars[0]
    c.shadowBlur = 7; c.shadowColor = st.stars[1]; c.lineWidth=r*.095
    for (let i=0;i<6;i++) {
      c.beginPath(); c.moveTo(0,0); c.lineTo(0,-r)
      c.moveTo(-r*.24,-r*.66); c.lineTo(0,-r*.46); c.lineTo(r*.24,-r*.66)
      c.stroke(); c.rotate(TAU/6)
    }
  } else {
    const pts = []
    for (let i=0;i<10;i++) {
      const a = -Math.PI/2 + i*Math.PI/5
      const len = i%2 ? r*.43 : r
      pts.push([Math.cos(a)*len,Math.sin(a)*len])
    }
    for (let i=0;i<10;i++) {
      c.beginPath(); c.moveTo(-r*.07,-r*.02); c.lineTo(...pts[i]); c.lineTo(...pts[(i+1)%10]); c.closePath()
      c.fillStyle = st.stars[i%2 ? 2 : i===0 || i===8 ? 0 : 1]; c.fill()
    }
    c.strokeStyle='#ffdf9e'; c.lineWidth=.65; c.beginPath()
    pts.forEach(([px,py],i)=>i?c.lineTo(px,py):c.moveTo(px,py)); c.closePath(); c.stroke()
  }
  c.restore()
}

function coverImage(ctx,img,x,y,w,h) {
  const s = Math.max(w/img.naturalWidth,h/img.naturalHeight)
  const sw=w/s, sh=h/s
  ctx.drawImage(img,(img.naturalWidth-sw)/2,(img.naturalHeight-sh)/2,sw,sh,x,y,w,h)
}

export function createTree(canvas, {onSelect, onFocus} = {}) {
  const ctx = canvas.getContext('2d', {alpha:true})
  const {boughs,points} = growTree()
  const rand = seeded(8542)
  const globe = createGlobe(seeded(201225))
  const sprite = {}
  for (const [id, s] of Object.entries(styles)) sprite[id] = s.balls.map(ornamentSprite)
  const bulbs = Array.from({length:106},(_,i)=>{
    const t = .06 + .88 * rand()
    return {t, a:rand()*TAU, size:(.005 + .012*rand())*(.65+.35*t), shade:i%5<3?0:1}
  })
  // Three focal planes cross the tree at different apparent speeds.
  const snow = Array.from({length:116},(_,i)=>{
    const plane=i<68?0:i<104?1:2
    return {
      x:rand(),y:rand(),plane,phase:rand()*TAU,
      radius:(.45+rand()*.52)*(1+plane*.88),
      speed:(.7+rand()*.5)*[.006,.020,.047][plane],
    }
  })
  const glowTile = {}
  for (const [id,s] of Object.entries(styles)) {
    const tile=document.createElement('canvas')
    tile.width=tile.height=48
    const tc=tile.getContext('2d')
    halo(tc,24,24,23,s.light,.66)
    halo(tc,24,24,7,s.light,.93)
    tc.fillStyle=s.stars[0]; tc.beginPath();tc.arc(24,24,1.9,0,TAU);tc.fill()
    glowTile[id]=tile
  }
  let w=0,h=0,scale=0,ox=0,oy=0,ratio=1,globeRadius=1,globeY=0
  let theme='noel', photos=[], active=null, focus=null, hitRects=[]
  let sought=null
  let turn=0,target=0,expand=0,expanded=false,drag=null,gestureX=null
  let pointer=null
  let gesturePointing=false
  let rockSource=null,rockSample=[],shakeAfter=0
  let raf=0,last=0,destroyed=false,sleepUntil=0,clock=0
  const match=window.matchMedia('(prefers-reduced-motion: reduce)')
  let ca=1,sa=0
  function resize() {
    const box = canvas.getBoundingClientRect()
    w=box.width; h=box.height
    ratio=Math.min(window.devicePixelRatio||1,1.65)
    canvas.width=Math.max(1,Math.round(w*ratio)); canvas.height=Math.max(1,Math.round(h*ratio))
    globeRadius=Math.max(1,Math.min(h*.462,w*.463))
    globeY=h*.492
    scale=globeRadius*1.57
    ox=w/2;oy=globeY-globeRadius*.79
  }
  function pos(x,y,z) {
    const depth=x*sa+z*ca
    return {x:ox+(x*ca-z*sa)*scale,y:oy+(y+depth*.107)*scale,z:depth}
  }
  function snowfall(front) {
    const nearby=[]
    const reach=Math.min(118,w*.26,h*.24)
    const wind=Math.sin(clock*.00023)
    for(const flake of snow){
      if((flake.plane===2)!==front)continue
      const depth=flake.plane+1
      const fall=clock*flake.speed
      const gust=Math.sin(clock*.0006+flake.phase)*4+Math.sin(clock*.00021+flake.phase)*6
      let x=((flake.x*w+fall*.38+gust*depth+22*depth)%(w+36))-18
      let y=((flake.y*h+fall)%(h+24))-12
      if(pointer && !front && !match.matches){
        const dx=pointer.x*w-x,dy=pointer.y*h-y
        const dist=Math.hypot(dx,dy)
        if(dist<reach){
          const strength=(1-dist/reach)**2
          x+=dx*strength*.29
          y+=dy*strength*.29
          nearby.push({x,y,dist})
        }
      }
      const r=flake.radius
      ctx.fillStyle='rgba(228,232,216,'+([.28,.59,.5][flake.plane])+')'
      if(front){
        const diameter=r*4.6
        ctx.globalAlpha=.34
        ctx.drawImage(glowTile[theme],x-diameter/2,y-diameter/2,diameter,diameter)
        ctx.globalAlpha=1
        ctx.beginPath()
        ctx.ellipse(x,y,r*.48,r,wind*.21-.38,0,TAU)
        ctx.fill()
      }else{
        ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()
      }
    }
    return nearby
  }
  function pointerStars(nearby,st){
    // Connect only the closest motes to the fingertip; distant stars stay quiet.
    const px=pointer.x*w,py=pointer.y*h
    const reach=Math.min(118,w*.26,h*.24)
    nearby.sort((a,b)=>a.dist-b.dist)
    ctx.save()
    halo(ctx,px,py,19,st.light,.17)
    for(const node of nearby.slice(0,4)){
      const visibility=1-node.dist/reach
      ctx.globalAlpha=.18+.6*visibility
      ctx.lineWidth=.85;ctx.strokeStyle=st.wire
      ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(node.x,node.y);ctx.stroke()
      const r=4+6*visibility
      ctx.drawImage(glowTile[theme],node.x-r,node.y-r,r*2,r*2)
    }
    ctx.globalAlpha=.92;ctx.fillStyle=st.stars[0]
    ctx.beginPath();ctx.moveTo(px,py-5);ctx.lineTo(px+1,py-1);ctx.lineTo(px+4,py)
    ctx.lineTo(px+1,py+1);ctx.lineTo(px,py+5);ctx.lineTo(px-1,py+1)
    ctx.lineTo(px-4,py);ctx.lineTo(px-1,py-1);ctx.closePath();ctx.fill()
    ctx.restore()
  }
  function stem(branch, st) {
    const shade = Math.max(0, Math.min(2,Math.round((branch.depth+1)*.88)))
    const fins=branch.fins
    ctx.fillStyle=st.canopy[shade]
    ctx.beginPath()
    for(let i=0;i<fins.length;i+=9) {
      for(let j=i;j<i+9;j+=3) {
        const x=fins[j],y=fins[j+1],z=fins[j+2]
        const px=ox+(x*ca-z*sa)*scale,py=oy+(y+(x*sa+z*ca)*.107)*scale
        if(j===i)ctx.moveTo(px,py)
        else ctx.lineTo(px,py)
      }
      ctx.closePath()
    }
    ctx.fill()
    for (let g=0;g<5;g++) {
      const data=branch.groups[g]
      ctx.strokeStyle=st.boughs[g===0?shade:Math.min(6,g+shade)]
      ctx.lineWidth = Math.max(.55, (g===0?.0026:g===1?.00165:.0013)*scale)
      ctx.beginPath()
      for (let i=0;i<data.length;i+=6) {
        const x=data[i],y=data[i+1],z=data[i+2],u=data[i+3],v=data[i+4],s=data[i+5]
        ctx.moveTo(ox+(x*ca-z*sa)*scale,oy+(y+(x*sa+z*ca)*.107)*scale)
        ctx.lineTo(ox+(u*ca-s*sa)*scale,oy+(v+(u*sa+s*ca)*.107)*scale)
      }
      ctx.stroke()
    }
  }
  function garland(st,front) {
    const ribbon=theme==='ribbon', icy=theme==='frost'
    const loops=ribbon?4.05:icy?3.1:4.5
    const strand = (t,delta=0) => {
      const a=t*loops*TAU+.8+delta
      const r=(.008+.38*Math.pow(t,.89))
      return pos(Math.cos(a)*r,.032+(ribbon?.898:.925)*t + (icy?0:.012*Math.sin(a*2+.3)),Math.sin(a)*r)
    }
    let prev=strand(0)
    for(let i=1;i<=420;i++) {
      const t=i/420
      const pt=strand(t)
      if ((pt.z>=-.025)===front) {
        if (ribbon) {
          const width=scale*(.012+.044*t)*clamp((1.003-t)*27,.1,1)
          const k=Math.sin(t*loops*TAU+turn)*.5+.5
          ctx.fillStyle='rgb('+Math.round(72+92*k)+','+Math.round(17+29*k)+','+Math.round(31+26*k)+')'
          const overlap=(pt.x-prev.x)*.16
          ctx.beginPath();ctx.moveTo(prev.x-overlap,prev.y);ctx.lineTo(pt.x+overlap,pt.y)
          ctx.lineTo(pt.x+overlap,pt.y+width);ctx.lineTo(prev.x-overlap,prev.y+width);ctx.closePath();ctx.fill()
          ctx.lineWidth=.85;ctx.strokeStyle=st.wire
          ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(pt.x,pt.y);ctx.stroke()
        } else {
          ctx.lineWidth=Math.max(.55,scale*.0012)
          ctx.strokeStyle=st.wire
          ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(pt.x,pt.y);ctx.stroke()
        }
        if(i%(ribbon?4:2)===0) {
          const d=scale*(.012+.014*(.5+.5*Math.sin(i*437.115))+(.003*Math.sin(clock*.0017+i)))
          ctx.drawImage(glowTile[theme],pt.x-d,pt.y-d,d*2,d*2)
        }
      }
      prev=pt
    }
  }
  function baubles(st,front) {
    for(const b of bulbs) {
      const r=(.008+.333*b.t**.86) * (1+expand*.54)
      const p=pos(r*Math.cos(b.a),b.t-expand*.04*Math.cos(b.a*3),r*Math.sin(b.a))
      if((p.z>=-.016)!==front) continue
      const sz=scale*b.size
      if(theme==='frost' && b.shade===0) {
        ctx.fillStyle='#a6c6d0';ctx.beginPath();ctx.moveTo(p.x,p.y-sz);ctx.lineTo(p.x+sz*.42,p.y)
        ctx.lineTo(p.x,p.y+sz*2);ctx.lineTo(p.x-sz*.42,p.y);ctx.closePath();ctx.fill()
        ctx.fillStyle='#e2edf0';ctx.beginPath();ctx.moveTo(p.x,p.y-sz);ctx.lineTo(p.x+sz*.42,p.y);ctx.lineTo(p.x,p.y+sz*2);ctx.fill()
      } else {
        ctx.drawImage(sprite[theme][b.shade],p.x-sz*1.39,p.y-sz*1.39,sz*2.78,sz*2.78)
      }
    }
    const starFactor=theme==='noel'?1:.76
    for(let i=0;i<points.length;i++) {
      const b=points[i],spread=expand*(.12+.043*Math.sin(b.p+clock*.00065))
      const p=pos(b.x+spread*Math.cos(b.p),b.y+spread*Math.sin(b.p*2),b.z+spread*Math.sin(b.p))
      if((p.z>=0)!==front) continue
      if (i%3) {
        ctx.fillStyle=st.stars[i%2];ctx.fillRect(p.x,p.y,Math.max(.7,scale*b.size),Math.max(.7,scale*b.size))
      } else {
        const d=scale*b.size*(5+1.1*Math.sin(b.p+clock*.0015))*starFactor
        ctx.drawImage(glowTile[theme],p.x-d,p.y-d,d*2,d*2)
        if(i%24===0) {
          ctx.strokeStyle=st.stars[0];ctx.lineWidth=.7;ctx.beginPath()
          ctx.moveTo(p.x-d*.52,p.y);ctx.lineTo(p.x+d*.52,p.y)
          ctx.moveTo(p.x,p.y-d*.72);ctx.lineTo(p.x,p.y+d*.72);ctx.stroke()
        }
      }
    }
  }
  const layout = [
    [.25,1.26],[.50,2.49],[.61,.57],[.83,1.99],[.86,.15],[.40,3.8],[.72,4.88],[.91,3.4],
  ]
  // A folded letter travels with each story print. A broken seal records a visit.
  function drawLetter(pic,cw,ch) {
    ctx.save()
    ctx.translate(cw*.29,ch*.32)
    ctx.scale(cw,cw)
    ctx.rotate(-.12)
    ctx.fillStyle='#e9d8b7';ctx.fillRect(-.185,-.108,.37,.225)
    ctx.strokeStyle='#977b5e';ctx.lineWidth=.012
    ctx.beginPath();ctx.moveTo(-.185,-.108);ctx.lineTo(0,pic.revealed?-.205:.015)
    ctx.lineTo(.185,-.108)
    if(pic.revealed){ctx.closePath();ctx.fillStyle='#efdfc0';ctx.fill()}
    ctx.stroke()
    ctx.fillStyle='#903d36';ctx.beginPath()
    ctx.arc(pic.revealed ? .09 : 0,pic.revealed ? .058 : .014,.044,0,TAU);ctx.fill()
    ctx.restore()
  }
  function framedPhotos() {
    const selectedIndex=photos.findIndex(p=>p.id===active)
    // On a full revolution a slot exchanges its print behind the tree.
    // Each slot has its own group, so an album of any size can be browsed.
    const shown=layout.slice(0,photos.length).map(([,a],slot)=>{
      const capacity=Math.ceil((photos.length-slot)/layout.length)
      if(selectedIndex>=0 && selectedIndex%layout.length===slot)return photos[selectedIndex]
      const start=Math.floor((a+Math.PI/2)/TAU)
      const revolutions=Math.floor((turn+a+Math.PI/2)/TAU)-start
      const page=((revolutions%capacity)+capacity)%capacity
      return photos[slot+page*layout.length]
    })
    const cards=shown.map((pic,i)=>{
      const [t,a]=layout[i],r=.03+.37*t**.86
      const p=pos(Math.cos(a)*r,t,Math.sin(a)*r)
      const angle=i/Math.max(1,shown.length)*TAU+.25+turn
      const ringX=ox+Math.sin(angle)*Math.min(w*.38,scale*.76)
      const ringY=oy+scale*(.50+.31*Math.cos(angle)+.055*Math.sin(angle*2))
      // A single reversible clock lets each print lift off in sequence. Flipping
      // the gesture halfway reverses the very same arc without resetting it.
      const delay=.36*i/Math.max(1,shown.length-1)
      const phase=clamp((expand-delay)/.64)
      const travel=phase*phase*(3-2*phase)
      const lift=Math.sin(travel*Math.PI)
      const cardW=scale*blend(.092+.047*t,.175+.028*Math.cos(angle),travel)
      const cardH=cardW*1.15
      const arcX=Math.sin(angle)*scale*.046
      const arcY=-scale*(.085+.025*Math.cos(angle))
      const x=blend(p.x,ringX,travel)+arcX*lift
      const y=blend(p.y,ringY,travel)+arcY*lift
      if(lift>.025 && !match.matches){
        ctx.save()
        for(let n=1;n<=7;n++){
          const past=clamp(travel+(expanded?-1:1)*n*.023)
          const arc=Math.sin(past*Math.PI)
          const sx=blend(p.x,ringX,past)+arcX*arc
          const sy=blend(p.y,ringY,past)+arcY*arc
          const radius=(10-n)*scale*.0036
          ctx.globalAlpha=lift*(1-n/9)
          ctx.drawImage(glowTile[theme],sx-radius,sy-radius,radius*2,radius*2)
        }
        ctx.restore()
      }
      const rot=Math.sin((i+3)*4.6)*.145+Math.sin(turn+i*.5)*.04+Math.sin(angle+.6)*.28*lift
      return {pic,x,y,z:blend(Math.sin(a+turn),Math.cos(angle),travel),cardW,cardH,rot,travel}
    })
    if(expand>.015 && cards.length>1){
      // The same thread that wraps the tree unfolds into a constellation of prints.
      ctx.save();ctx.globalAlpha=expand*.66;ctx.strokeStyle=styles[theme].wire
      ctx.lineWidth=.85;ctx.beginPath()
      const pins=cards.map(card=>({
        x:card.x+Math.sin(card.rot)*card.cardH*.68,
        y:card.y-Math.cos(card.rot)*card.cardH*.68
      }))
      ctx.moveTo(pins[0].x,pins[0].y)
      for(let i=0;i<cards.length;i++){
        const cur=pins[i],next=pins[(i+1)%pins.length]
        ctx.quadraticCurveTo((cur.x+next.x)/2,(cur.y+next.y)/2+scale*.042,next.x,next.y)
      }
      ctx.closePath();ctx.stroke();ctx.restore()
    }
    cards.sort((a,b)=>(Number(a.pic.id===sought)-Number(b.pic.id===sought)) || a.z-b.z)
    hitRects=[]
    for(const {pic,x,y,z,cardW:cw,cardH:ch,rot,travel} of cards) {
      const visibility=blend(clamp((z+.4)*3),1,travel)
      if(visibility<.02) continue
      ctx.save();ctx.globalAlpha=visibility
      ctx.translate(x,y);ctx.rotate(rot)
      const hover=pic.id===focus, sel=pic.id===active
      const s=hover?1.09:1
      ctx.scale(s,s)
      ctx.strokeStyle='#b7a078';ctx.lineWidth=.9;ctx.beginPath()
      ctx.moveTo(-cw*.36,-ch*.495);ctx.lineTo(0,-ch*.68);ctx.lineTo(cw*.36,-ch*.495);ctx.stroke()
      ctx.shadowBlur=hover?12:5;ctx.shadowColor=hover?'#d2ab6b':'rgba(0,0,0,.6)';ctx.shadowOffsetY=2
      ctx.fillStyle=sel?'#fff4db':'#e5dfcf';ctx.fillRect(-cw/2,-ch/2,cw,ch)
      ctx.shadowBlur=0;ctx.shadowOffsetY=0
      const pad=Math.max(1,cw*.055),iw=cw-pad*2, ih=ch-pad*2-cw*.105
      if(pic.img.complete && pic.img.naturalWidth) coverImage(ctx,pic.img,-cw/2+pad,-ch/2+pad,iw,ih)
      else {ctx.fillStyle='#41524c';ctx.fillRect(-cw/2+pad,-ch/2+pad,iw,ih)}
      ctx.fillStyle='#a48549';ctx.beginPath();ctx.arc(0,-ch*.495,Math.max(1,cw*.026),0,TAU);ctx.fill()
      if(travel>.8 && cw>45){
        ctx.fillStyle='#4d4b40';ctx.textAlign='center';ctx.textBaseline='middle'
        ctx.font=Math.max(8,cw*.092)+'px SimSun, serif'
        const caption=pic.story ? pic.story.time : Array.from(pic.title||'').slice(0,9).join('')
        ctx.fillText(caption,pic.story?-cw*.12:0,ch/2-pad-cw*.025,cw-2*pad)
      }
      if(pic.story)drawLetter(pic,cw,ch)
      ctx.restore()
      if(visibility>.42) hitRects.push({id:pic.id,title:pic.title,pic,x,y,w:cw*s,h:ch*s,rot})
    }
  }
  let captionCache=null
  // A curl of brass thread tied to the print. Its bends are fixed for each hour.
  function drawHourThread(){
    const print=hitRects.find(p=>p.id===sought)
    if(!print || expand<.1)return
    const {x,y,w:width,h:height}=print
    const side=x>w/2?-1:1
    const endX=x+side*Math.min(w*.18,92),endY=Math.max(20,y-height*.95)
    const bend=14+print.pic.story.chapter*1.7
    const startY=y-height*.61
    ctx.save()
    ctx.globalAlpha=clamp((expand-.1)/.65)
    ctx.strokeStyle='#f9d7a0';ctx.lineWidth=1.45
    ctx.beginPath();ctx.moveTo(x,startY)
    ctx.bezierCurveTo(x-side*bend,startY-bend*1.7,endX+side*bend,endY+bend,endX,endY)
    ctx.stroke()
    ctx.fillStyle='#763b2f';ctx.strokeStyle='#f2c996'
    ctx.fillRect(endX-23,endY-10,46,20);ctx.strokeRect(endX-22.5,endY-9.5,45,19)
    ctx.fillStyle='#fff0ce';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='italic 13px Georgia, serif'
    ctx.fillText(print.pic.story.time,endX,endY+.5)
    ctx.restore()
  }
  function focusCaption(pic) {
    if(captionCache?.pic===pic && captionCache.canvasWidth===w)return captionCache
    const available=Math.max(1,Math.min(296,w-26))
    const lines=[]
    let width=0
    function wrap(text,font,english=false){
      if(!text)return
      ctx.font=font
      const tokens=english ? text.trim().split(/\s+/) : Array.from(text)
      let line=''
      function add(){lines.push({text:line,font,english});width=Math.max(width,ctx.measureText(line).width)}
      for(const token of tokens){
        const candidate=line+(line&&english?' ':'')+token
        if(line && ctx.measureText(candidate).width>available){add();line=token}
        else line=candidate
      }
      if(line)add()
    }
    const story=pic.story
    wrap(story?.clue || pic.title,'13px "Microsoft YaHei", sans-serif')
    wrap(story?.clueEn,'italic 13px Georgia, serif',true)
    captionCache={pic,canvasWidth:w,lines,width:Math.min(available,width)+18}
    return captionCache
  }
  function drawFocus() {
    const print=hitRects.find(rect=>rect.id===focus)
    if(!print)return
    const st=styles[theme]
    const left=-print.w/2-4,top=-print.h/2-4
    const arm=clamp(print.w*.17,7,13)
    ctx.save()
    ctx.translate(print.x,print.y);ctx.rotate(print.rot)
    ctx.strokeStyle=st.stars[0];ctx.lineWidth=1.8
    ctx.shadowBlur=5;ctx.shadowColor='#352d20'
    ctx.beginPath()
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const x=sx*left,y=sy*top
      ctx.moveTo(x+sx*arm,y);ctx.lineTo(x,y);ctx.lineTo(x,y+sy*arm)
    }
    ctx.stroke()
    ctx.restore()
    if(!print.pic.story && (!gesturePointing||!print.title))return

    // Keep the caption upright even on a tilted print.
    ctx.save()
    const {lines,width:labelWidth}=focusCaption(print.pic)
    const labelHeight=lines.length*17+10
    const x=clamp(print.x-labelWidth/2,4,w-labelWidth-4)
    const below=print.y+print.h*.58+7
    const y=clamp(below+labelHeight<=h-4 ? below : print.y-print.h*.58-7-labelHeight,4,h-labelHeight-4)
    ctx.fillStyle='rgba(17,30,26,.94)'
    ctx.fillRect(x,y,labelWidth,labelHeight)
    ctx.strokeStyle=st.wire;ctx.lineWidth=1
    ctx.strokeRect(x+.5,y+.5,labelWidth-1,labelHeight-1)
    ctx.textAlign='center';ctx.textBaseline='middle'
    lines.forEach((line,i)=>{
      ctx.font=line.font;ctx.fillStyle=line.english?'#d8c5a0':'#fff3d7'
      ctx.fillText(line.text,x+labelWidth/2,y+13+i*17,Math.max(1,labelWidth-12))
    })
    ctx.restore()
  }
  function render() {
    if(!w||!h)return
    ca=Math.cos(turn);sa=Math.sin(turn)
    const st=styles[theme]
    globe.configure(globeRadius,ratio,theme,theme==='frost'?'194,221,237':theme==='ribbon'?'255,212,191':'202,226,206')
    ox=w/2+globe.offset()
    ctx.setTransform(ratio,0,0,ratio,0,0)
    ctx.clearRect(0,0,w,h)
    globe.layer(ctx,ox,globeY,'back')
    globe.inside(ctx,ox,globeY,false,st.light)
    ctx.save();ctx.translate(ox,oy+scale*.996);ctx.scale(1,.096)
    halo(ctx,0,0,scale*.54,st.light,.12);ctx.restore()
    const nearby=snowfall(false)
    ctx.globalAlpha=1-expand
    ctx.fillStyle='#473d2c';ctx.fillRect(ox-scale*.012,oy+scale*.69,scale*.024,scale*.283)
    for(const b of boughs)b.depth=Math.sin(b.a+turn)
    boughs.sort((a,b)=>a.depth-b.depth)
    const split=boughs.findIndex(b=>b.depth>=-.12)
    ctx.globalAlpha=1-expand*.96
    for(let i=0;i<split;i++)stem(boughs[i],st)
    ctx.globalAlpha=1-expand*.2
    garland(st,false);baubles(st,false)
    ctx.globalAlpha=1-expand*.96
    for(let i=split;i<boughs.length;i++)stem(boughs[i],st)
    ctx.globalAlpha=1-expand*.2
    garland(st,true);baubles(st,true)
    ctx.globalAlpha=1
    if(pointer && !match.matches)pointerStars(nearby,st)
    framedPhotos()
    treeTop(ctx,ox,oy+scale*.016,scale*.047,theme)
    snowfall(true)
    globe.inside(ctx,ox,globeY,true,st.light)
    globe.layer(ctx,ox,globeY,'front')
    if(sought!==null)drawHourThread()
    if(focus!==null)drawFocus()
  }
  function frame(now) {
    if(destroyed)return
    raf=requestAnimationFrame(frame)
    if(document.hidden||now-last<32)return
    const dt=Math.min(48,now-last);last=now
    if(!match.matches) {
      clock+=dt
      globe.tick(dt/1000)
      if(!expanded && !drag && !gesturePointing && now>sleepUntil && focus===null)target+=dt*.000026
    }
    if(match.matches && turn===target && expand===Number(expanded))return
    turn=blend(turn,target,match.matches?1:1-Math.exp(-dt/100))
    expand=match.matches?Number(expanded):clamp(expand+(expanded?1:-1)*dt/890)
    render()
  }
  function hit(x,y) {
    for(let i=hitRects.length-1;i>=0;i--) {
      const m=hitRects[i],dx=x*w-m.x,dy=y*h-m.y
      const ax=dx*Math.cos(m.rot)+dy*Math.sin(m.rot),ay=dy*Math.cos(m.rot)-dx*Math.sin(m.rot)
      if(Math.abs(ax)<m.w*.54 && Math.abs(ay)<m.h*.54)return m.id
    }
    return null
  }
  // Distance to the edge of the rotated paper, in CSS pixels. The same
  // on-screen margin therefore works at different canvas pixel ratios.
  function edgeDistance(rect,x,y){
    const dx=x*w-rect.x,dy=y*h-rect.y
    const c=Math.cos(rect.rot),s=Math.sin(rect.rot)
    const outsideX=Math.max(0,Math.abs(dx*c+dy*s)-rect.w/2)
    const outsideY=Math.max(0,Math.abs(dy*c-dx*s)-rect.h/2)
    return Math.hypot(outsideX,outsideY)
  }
  function magnetRadius(rect){return clamp(Math.min(rect.w,rect.h)*.52,21,39)}
  function magneticHit(x,y,preferredId,preferAnchor=false){
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)return null
    let closest=null,closestDistance=Infinity,inside=null,previous=null,previousDistance=Infinity
    // Iterate front to back so overlapping prints have the same depth order
    // for the pointer, the initial gesture target and the physical drawing.
    for(let i=hitRects.length-1;i>=0;i--){
      const rect=hitRects[i],distance=edgeDistance(rect,x,y),radius=magnetRadius(rect)
      if(distance===0 && inside===null)inside=rect.id
      if(distance<=radius && distance<closestDistance){
        closest=rect.id;closestDistance=distance
      }
      if(rect.id===preferredId && distance<=radius+12){
        previous=rect.id;previousDistance=distance
      }
    }
    // The index usually folds inward as the fingers meet. Honour the
    // previously aimed print at pinch confirmation, within the release band.
    if(preferAnchor && previous!==null)return previous
    if(inside!==null)return inside
    if(previous!==null && previousDistance<=closestDistance+11)return previous
    return closest
  }
  function gestureAim(x,y){
    if(!Number.isFinite(x)||!Number.isFinite(y)){
      gesturePointing=false;pointer=null;setFocus(null)
      return null
    }
    if(!gesturePointing)target=turn
    gesturePointing=true;gestureX=null
    pointer={x,y}
    const id=magneticHit(x,y,focus)
    setFocus(id)
    return id
  }
  function gesturePick(x,y,preferredId=focus){
    const id=magneticHit(x,y,preferredId,true)
    if(id!==null)onSelect?.(id)
    return id
  }
  function shake(){
    globe.shake(match.matches)
    shakeAfter=performance.now()+850
    rockSample=[]
    render()
  }
  function trackRock(position,source){
    const now=performance.now()
    if(now<shakeAfter)return
    if(rockSource!==source)rockSample=[]
    rockSource=source
    while(rockSample.length && now-rockSample[0].time>720)rockSample.shift()
    const latest=rockSample.at(-1)
    if(latest && now-latest.time<12)return
    rockSample.push({x:position,time:now})
    const start=rockSample[0].x
    let min=start,max=start
    for(const sample of rockSample){min=Math.min(sample.x,min);max=Math.max(sample.x,max)}
    // Two opposite strokes must both travel beyond the wrist-jitter band.
    if((max-start>.13 && max-position>.105)||(start-min>.13 && position-min>.105))shake()
  }
  function gestureRotate(x){
    if(!Number.isFinite(x)){gestureX=null;if(rockSource==='hand')rockSample=[];return}
    gesturePointing=false;pointer=null;setFocus(null)
    const now=performance.now(),position=clamp(x)
    trackRock(position,'hand')
    // A brief jitter around a stationary wrist stays inside this deadband;
    // slow intentional movement accumulates until the threshold is crossed.
    if(!gestureX || now-gestureX.time>480)gestureX={x:position,time:now}
    const delta=position-gestureX.x
    if(Math.abs(delta)>=.006){
      target-=clamp(delta,-.22,.22)*TAU*1.4
      gestureX.x=position
    }
    gestureX.time=now;sleepUntil=now+1800
  }
  function setFocus(id) {
    if(id===focus)return
    focus=id;onFocus?.(id)
    if(match.matches)render()
  }
  function pick(x,y) {
    const id=hit(x,y)
    if(id!==null)onSelect?.(id)
    return id
  }
  function relative(e) {
    const b=canvas.getBoundingClientRect()
    return [(e.clientX-b.left)/Math.max(1,b.width),(e.clientY-b.top)/Math.max(1,b.height)]
  }
  function down(e) {
    if(!e.isPrimary||e.button!==0)return
    gesturePointing=false;gestureX=null
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle:target,moved:false}
    rockSample=[]
    trackRock(relative(e)[0],'drag')
    canvas.setPointerCapture?.(e.pointerId)
    sleepUntil=performance.now()+4500
  }
  function pointerMove(e) {
    const [x,y]=relative(e)
    pointer={x,y}
    if(drag && e.pointerId===drag.id) {
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(Math.hypot(dx,dy)>5)drag.moved=true
      if(drag.moved){
        target=drag.angle-dx/Math.max(120,w)*5.3
        canvas.style.cursor='grabbing';setFocus(null)
        trackRock(x,'drag')
      }
    } else {
      const id=hit(x,y);setFocus(id);canvas.style.cursor=id===null?'grab':'pointer'
    }
  }
  function up(e) {
    if(!drag||e.pointerId!==drag.id)return
    const click=!drag.moved
    drag=null
    if(e.pointerType==='touch')pointer=null
    if(canvas.hasPointerCapture?.(e.pointerId))canvas.releasePointerCapture(e.pointerId)
    if(e.type==='pointerup' && click)pick(...relative(e))
    canvas.style.cursor='grab';sleepUntil=performance.now()+2400
  }
  const leave=()=>{pointer=null;if(!drag)setFocus(null)}
  canvas.style.touchAction='pan-y';canvas.style.cursor='grab'
  const events={pointerdown:down,pointermove:pointerMove,pointerup:up,pointercancel:up,pointerleave:leave,lostpointercapture:up}
  for(const [k,v] of Object.entries(events))canvas.addEventListener(k,v)
  const ro=new ResizeObserver(()=>{resize();render()});ro.observe(canvas);resize();render()
  raf=requestAnimationFrame(frame)
  return {
    gestureAim,gesturePick,gestureRotate,
    shake,
    setTheme(id){if(styles[id]){theme=id;render()}},
    setPhotos(items){
      const cache=new Map(photos.map(p=>[p.src,p.img]))
      photos=items.map(p=>{
        let img=cache.get(p.src)
        if(!img){
          img=new Image();img.decoding='async'
          img.onload=()=>{if(match.matches && !destroyed)render()}
          img.src=p.src
        }
        return {...p,img}
      });render()
    },
    setExpanded(value){expanded=!!value;sleepUntil=performance.now()+1800},
    seekLetter(id){
      sought=id;active=id
      const index=photos.findIndex(photo=>photo.id===id)
      if(index>=0){
        const visible=Math.min(layout.length,photos.length)
        const slot=index%layout.length
        const angle=.84-.25-slot/visible*TAU
        target=angle+Math.round((turn-angle)/TAU)*TAU
      }
      render()
    },
    setActive(id){active=id;render()},
    aim(x,y){
      pointer=Number.isFinite(x)&&Number.isFinite(y)?{x,y}:null
      setFocus(pointer?hit(x,y):null)
    },
    move(x){
      const now=performance.now()
      if(!Number.isFinite(x)){gestureX=null;return}
      if(gestureX && now-gestureX.time<550)target-=(clamp(x)-gestureX.x)*4.1
      gestureX={x:clamp(x),time:now};sleepUntil=now+2200
    },
    pick,
    destroy(){
      destroyed=true;cancelAnimationFrame(raf);ro.disconnect()
      for(const [k,v] of Object.entries(events))canvas.removeEventListener(k,v)
    },
  }
}
