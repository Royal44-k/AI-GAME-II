// All coordinates are in globe radii. The moulded glass ends in an oval
// socket before the bottom of the sphere, as on a real snow globe.
const floor = .775
const socket = Math.sqrt(1 - floor * floor)
const join = Math.asin(floor)
const tau = Math.PI * 2
const bound = (value, min, max) => Math.max(min, Math.min(max, value))

function shell(c) {
  c.beginPath()
  c.arc(0, 0, 1, Math.PI - join, tau + join)
  c.ellipse(0, floor, socket, .065, 0, 0, Math.PI)
  c.closePath()
}

function gradient(c, start, end, stops) {
  const paint = c.createLinearGradient(...start, ...end)
  for (const [pos, color] of stops) paint.addColorStop(pos, color)
  return paint
}

function oval(c, x, y, rx, ry, paint) {
  c.fillStyle = paint
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, tau)
  c.fill()
}

function glaze(c, tone) {
  c.save()
  shell(c)
  c.clip()
  const body = c.createRadialGradient(-.1, -.06, .15, 0, 0, 1)
  for (const [at,alpha] of [[0,.015],[.60,.028],[.80,.07],[.91,.14],[.953,.05],[.982,.20],[1,.36]]) {
    body.addColorStop(at,'rgba('+tone+','+alpha+')')
  }
  c.fillStyle=body
  c.fillRect(-1,-1,2,2)
  const ground = gradient(c, [0,.60], [0,.85], [[0,'#d4edd600'],[.45,'#e2e6cb0d'],[.78,'#a6c2ad35'],[1,'#152c2599']])
  oval(c,0,.769,.649,.09,ground)
  c.restore()
}

function glassLip(c, tone) {
  const rim = gradient(c, [-.82,-.86], [.78,.78], [[0,'#eff6e8bf'],[.19,'rgba('+tone+',.21)'],[.46,'#e2f6f556'],[.62,'#688c8d2e'],[.82,'#def6edd9'],[1,'#efce8c59']])
  shell(c)
  c.lineWidth=.005
  c.strokeStyle=rim
  c.stroke()
  c.save()
  shell(c)
  c.clip()
  c.lineCap='round'
  const windowLight=gradient(c,[-.71,-.77],[-.37,-.42],[
    [0,'#f8fff045'],[.29,'#f4fffc30'],[.68,'#d2e3d50a'],[1,'#d8eee800']])
  c.fillStyle=windowLight
  c.beginPath()
  c.moveTo(-.79,-.42)
  c.bezierCurveTo(-.71,-.65,-.52,-.81,-.31,-.88)
  c.quadraticCurveTo(-.34,-.83,-.37,-.79)
  c.bezierCurveTo(-.51,-.74,-.66,-.59,-.73,-.42)
  c.closePath();c.fill()
  const farWindow=gradient(c,[.84,-.36],[.69,-.16],[[0,'#edf6e626'],[.57,'#f5f5df19'],[1,'#e7f2e000']])
  c.fillStyle=farWindow
  c.beginPath();c.moveTo(.74,-.61);c.quadraticCurveTo(.87,-.48,.91,-.27)
  c.lineTo(.87,-.25);c.quadraticCurveTo(.82,-.47,.73,-.57);c.closePath();c.fill()
  // A curved pair of studio windows, clipped to bands at grazing incidence.
  // The lower edge stays clear of the photographic prints in the centre.
  for(const [start,end,r,width,opacity] of [
    [3.32,4.39,.949,.029,.21],[3.47,4.23,.908,.011,.12],
    [3.6,4.18,.966,.006,.73],[3.72,4.10,.887,.007,.21],
    [4.48,4.97,.987,.008,.48],[5.15,5.76,.958,.012,.25],
    [.12,.66,.957,.016,.26],[.20,.59,.931,.005,.33],[2.53,3.16,.985,.008,.28],
  ]) {
    const a=[r*Math.cos(start),r*Math.sin(start)], b=[r*Math.cos(end),r*Math.sin(end)]
    c.strokeStyle=gradient(c,a,b,[[0,'rgba(234,250,245,0)'],[.36,'rgba(234,250,245,'+opacity+')'],[.61,'rgba(234,250,245,'+opacity*.8+')'],[1,'rgba(234,250,245,0)']])
    c.lineWidth=width
    c.beginPath();c.arc(0,0,r,start,end);c.stroke()
  }
  c.restore()
}

function plinth(c, frost) {
  const dark = frost?'#273539':'#33251c'
  const metal=gradient(c,[-.67,0],[.67,0],[
    [0,dark],[.06,frost?'#9aa8a6':'#9e7c48'],[.15,frost?'#46575a':'#59412c'],
    [.37,frost?'#8f9c98':'#9a7542'],[.53,frost?'#d1d4c4':'#dbb77b'],[.62,frost?'#728386':'#8c663e'],
    [.79,dark],[.92,frost?'#9eaba8':'#ad8955'],[1,dark]])
  const ebony=gradient(c,[-.65,0],[.65,0],[[0,'#180f0d'],[.14,'#544037'],[.32,'#322824'],[.50,'#594638'],[.68,'#2c231e'],[.91,'#46362c'],[1,'#1c1714']])
  const shadow = c.createRadialGradient(0,0,0,0,0,.86)
  shadow.addColorStop(0,'#040a09aa');shadow.addColorStop(1,'#040a0900')
  c.save();c.translate(0,1.053);c.scale(1,.127);oval(c,0,0,.86,.86,shadow);c.restore()
  function band(top,bottom,widthTop,widthBottom,paint) {
    c.fillStyle=paint
    c.beginPath();c.moveTo(-widthTop,top)
    c.bezierCurveTo(-widthTop,top+.071,widthTop,top+.071,widthTop,top)
    c.lineTo(widthBottom,bottom)
    c.bezierCurveTo(widthBottom,bottom+.074,-widthBottom,bottom+.074,-widthBottom,bottom)
    c.closePath();c.fill()
  }
  band(.779,.807,socket,.656,metal)
  band(.807,.825,.656,.652,metal)
  band(.825,.852,.652,.591,ebony)
  band(.852,.918,.591,.597,metal)
  // Fine cut fluting follows the convex face of the gilt collar.
  for(let i=-27;i<=27;i++){
    const angle=i/29*Math.PI/2, x=.598*Math.sin(angle), arc=.052*Math.cos(angle)
    c.lineWidth=.0028
    c.strokeStyle='#2a201970'
    c.beginPath();c.moveTo(x,.86+arc);c.lineTo(x-.008,.908+arc);c.stroke()
    c.strokeStyle='#fff0c138'
    c.beginPath();c.moveTo(x+.004,.859+arc);c.lineTo(x-.004,.907+arc);c.stroke()
  }
  band(.918,.936,.597,.645,ebony)
  band(.936,.951,.645,.662,metal)
  band(.951,.968,.662,.647,ebony)
  for(const [y,r,a] of [[.783,socket,.64],[.815,.653,.56],[.854,.592,.47],[.923,.606,.38],[.945,.659,.67]]){
    c.strokeStyle='rgba(237,222,180,'+a+')';c.lineWidth=.003
    c.beginPath();c.ellipse(0,y,r,.054,0,0,Math.PI);c.stroke()
  }
}

function makeGlassTile(radius, dpr, tone, frost, front){
  const extent=2.24, size=Math.max(2,Math.ceil(extent*radius*dpr))
  const tile=document.createElement('canvas')
  tile.width=tile.height=size
  const c=tile.getContext('2d')
  c.translate(size/2,size/2);c.scale(size/extent,size/extent)
  if(front){glassLip(c,tone);plinth(c,frost)}else glaze(c,tone)
  return tile
}

export function createGlobe(random) {
  let back=null,front=null,key='',radius=1,elapsed=10,spin=1
  const flakes=Array.from({length:125},(_,i)=>({
    x:0,y:0,vx:0,vy:0,size:.0026+random()*.0047,
    seed:random()*tau,depth:random(),lane:i%5,history:[],
  }))
  const lanes=Array.from({length:5},()=>random()*tau)
  function bed(x) { return floor-.011+.028*Math.cos(x*4) }
  function settle(f){
    f.x=(random()-.5)*1.19
    f.y=bed(f.x)-random()*.017
    f.vx=0;f.vy=0;f.history.length=0
  }
  flakes.forEach(settle)
  function configure(r,dpr,theme,tone){
    radius=r
    const nextKey=[Math.ceil(r*dpr),theme].join('/')
    if(key===nextKey)return
    key=nextKey
    back=makeGlassTile(r,dpr,tone,theme==='frost',false)
    front=makeGlassTile(r,dpr,tone,theme==='frost',true)
  }
  function shake(reduced) {
    spin=-spin
    elapsed=reduced?10:0
    for(const f of flakes){
      if(reduced){
        // A still, newly scattered arrangement answers an explicit shake.
        const angle=random()*tau, rad=.91*Math.sqrt(random())
        f.x=Math.cos(angle)*rad;f.y=Math.min(bed(f.x),Math.sin(angle)*rad)
        f.vx=0;f.vy=0
      }else{
        f.vx=(random()-.5)*2.1+spin*.42
        f.vy=-(1.0+random()*1.65)
      }
      f.history.length=0
    }
  }
  function tick(dt){
    if(elapsed>=9)return
    elapsed+=dt
    const current=Math.exp(-elapsed*1.12)
    for(const f of flakes){
      if(f.depth>.66){f.history.unshift([f.x,f.y]);if(f.history.length>5)f.history.pop()}
      const wave=lanes[f.lane]+elapsed*(1.5+.06*f.lane)
      f.vx+=(Math.sin(wave+f.y*2.4)*2.1*current+spin*(-f.y)*1.6*current)*dt
      f.vy+=(1.16+spin*f.x*current*.8+Math.cos(wave+f.x*2)*current*.37)*dt
      const damping=Math.exp(-dt*(.43+.28*f.depth))
      f.vx*=damping;f.vy*=damping
      f.x+=f.vx*dt;f.y+=f.vy*dt
      const length=Math.hypot(f.x,f.y)
      if(length>.968){
        const nx=f.x/length,ny=f.y/length,normal=Math.max(0,f.vx*nx+f.vy*ny)
        f.x=.968*nx;f.y=.968*ny
        f.vx-=normal*1.33*nx;f.vy-=normal*1.33*ny
      }
      const land=bed(f.x)-f.size
      if(f.y>land){
        f.y=land;f.vy=-Math.abs(f.vy)*.23;f.vx*=.81
      }
    }
  }
  function layer(c,cx,cy,layer){
    const tile=layer==='back'?back:front
    if(tile)c.drawImage(tile,cx-radius*1.12,cy-radius*1.12,radius*2.24,radius*2.24)
  }
  function inside(c,cx,cy,near,light){
    c.save();c.translate(cx,cy);c.scale(radius,radius)
    for(const f of flakes){
      if((f.depth>.52)!==near)continue
      if(f.history.length>=3 && Math.hypot(f.vx,f.vy)>.32){
        c.strokeStyle='rgba('+light+',.29)';c.lineWidth=f.size*.76;c.lineCap='round'
        c.beginPath();c.moveTo(f.x,f.y)
        for(const point of f.history)c.lineTo(...point)
        c.stroke()
      }
      c.fillStyle=near?'#fff4c7ce':'#ebeee18c'
      c.beginPath();c.arc(f.x,f.y,f.size*(near?1:.72),0,tau);c.fill()
    }
    if(near && elapsed<4.5){
      // Paired highlights ride the rocking liquid along the bottom bevel.
      const energy=Math.exp(-elapsed*1.25), drift=Math.sin(elapsed*6)*energy
      c.strokeStyle='rgba('+light+','+(.58*energy)+')';c.lineWidth=.011
      c.beginPath();c.moveTo(-.62,.76+drift*.025)
      c.bezierCurveTo(-.4,.81-drift*.2,.28,.68+drift*.2,.64,.74-drift*.02);c.stroke()
      c.lineWidth=.004
      c.beginPath();c.moveTo(-.53,.75+drift*.04)
      c.bezierCurveTo(-.25,.79-drift*.14,.32,.73+drift*.12,.59,.75);c.stroke()
    }
    c.restore()
  }
  function offset(){
    return elapsed<1.8 ? Math.sin(18*elapsed)*Math.exp(-4*elapsed)*radius*.027*spin : 0
  }
  return {configure,shake,tick,layer,inside,offset}
}
