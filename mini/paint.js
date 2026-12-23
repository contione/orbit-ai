const thornUnit=(()=>{
  const teeth=18, outer=1.08, inner=.86, verts=[]
  for (let i=0;i<teeth*2;i++) {
    const a=i*Math.PI/teeth, rad=i%2?inner:outer
    verts.push(Math.cos(a)*rad,Math.sin(a)*rad)
  }
  const hex=[], spokes=[]
  for (let i=0;i<6;i++) {
    const a=i*Math.PI/3, c=Math.cos(a), s=Math.sin(a)
    hex.push(c*.52,s*.52)
    spokes.push([c*.52,s*.52,c*inner,s*inner])
  }
  return {verts,hex,spokes}
})()
const gemUnit=[4,4,5,6,3,6].map((n,v)=>{
  const angle=v===0?Math.PI/4:0, pts=[]
  for (let k=0;k<n;k++) {
    const a=angle+k*2*Math.PI/n
    pts.push(Math.sin(a),-Math.cos(a))
  }
  return pts
})
const claudeUnit=[
  [-1.92,.88,.145],[-1.46,.84,.128],[-0.85,.92,.145],[-0.17,.88,.138],
  [.24,.84,.125],[.82,.82,.122],[1.24,.78,.118],[1.72,.88,.138],
  [2.16,.84,.128],[2.62,.86,.138],[-2.95,.90,.145],[-2.46,.88,.140]
].map(([angle,len,width])=>{
  const c=Math.cos(angle), s=Math.sin(angle)
  const tip=len, hw=width*.52, base=width*.28
  const rot=(x,y)=>[x*c-y*s,x*s+y*c]
  return [...rot(0,-base),...rot(tip-hw,-hw),...rot(tip+hw*.25,0),...rot(tip-hw,hw),...rot(0,base)]
})

function createPaint(ctx, platform, buttons) {
  const mainCtx=ctx
  const ink='#070e24', white='#f7faff', mint='#43f7fa', violet='#b195ff'
  const coral='#ff9d8c', muted='#aec1df', border='#506489', panel='#0c1732ed'
  const palette=[mint,'#8acfff','#cb87ff','#ff8aaf','#ffcf64','#77fbc0']
  const images = new Map()
  const sprites=new Map(), widths=new Map()
  const rimGrads=new Map(), heroGrads=new Map(), thornGrads=[]
  let unitLight, claudeGrad, geminiGrad, geminiSheen, crownGrad
  let version=0
  function load(id) {
    if (!images.has(id)) {
      const img=platform.image()
      images.set(id,null)
      img.onload=()=>{images.set(id,img);version++}
      img.src=platform.base+'assets/'+id+'.png'
    }
    return images.get(id)
  }
  function image(id,x,y,w,h=w) {
    const img=load(id)
    if (img) ctx.drawImage(img,x-w/2,y-h/2,w,h)
    return Boolean(img)
  }
  // Keys are a fixed set of colors and states, never positions or zoom levels.
  function sprite(key,pixels,draw) {
    if (!platform.surface) return null
    if (sprites.has(key)) return sprites.get(key)
    const canvas=platform.surface()
    if (!canvas || canvas===platform.canvas) return null
    canvas.width=canvas.height=pixels
    const layer=canvas.getContext('2d')
    if (!layer) return null
    const target=ctx
    try {
      ctx=layer
      ctx.lineCap=ctx.lineJoin='round'
      ctx.imageSmoothingEnabled=true
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality='high'
      ctx.translate(pixels/2,pixels/2)
      draw()
    } finally {ctx=target}
    sprites.set(key,canvas)
    return canvas
  }
  // Crisp procedural faceted crystal spike (zero PNG blur at any zoom).
  function thorn(r,danger) {
    const idx=danger?1:0
    let grad=ctx===mainCtx?thornGrads[idx]:null
    if (!grad) {
      grad=ctx.createLinearGradient(-1,-1,1,1)
      grad.addColorStop(0,danger?'#fdba74':'#a3ff4e')
      grad.addColorStop(.52,danger?'#f97316':'#4ade80')
      grad.addColorStop(1,danger?'#c2410c':'#15803d')
      if (ctx===mainCtx) thornGrads[idx]=grad
    }
    ctx.save()
    ctx.scale(r,r)
    line(thornUnit.verts,Math.max(1.5,r*.045)/r,danger?'#ff8652':'#b8ff4d',grad)
    line(thornUnit.hex,Math.max(1,r*.025)/r,'#ffffff55','#ffffff24')
    const spokeW=Math.max(1,r*.02)/r
    ctx.beginPath()
    for (const s of thornUnit.spokes) {ctx.moveTo(s[0],s[1]);ctx.lineTo(s[2],s[3])}
    path(null,'#ffffff42',spokeW)
    disk(-.18,-.18,.24,'#ffffff2e',null)
    ctx.restore()
  }
  function path(fill,stroke,width) {
    if (fill) {ctx.fillStyle=fill; ctx.fill()}
    if (stroke && width) {ctx.lineWidth=width; ctx.strokeStyle=stroke; ctx.stroke()}
  }
  function disk(x,y,r,fill,stroke=ink,width=2) {
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    path(fill,stroke,width)
  }
  function box(x,y,w,h,r=12,fill=white,width=3,line=ink) {
    const left=x-w/2, right=x+w/2, top=y-h/2, bottom=y+h/2
    ctx.beginPath()
    ctx.moveTo(left+r,top)
    ctx.arcTo(right,top,right,bottom,r)
    ctx.arcTo(right,bottom,left,bottom,r)
    ctx.arcTo(left,bottom,left,top,r)
    ctx.arcTo(left,top,right,top,r)
    ctx.closePath()
    path(fill,line,width)
  }
  function line(points, width=1, color=border, fill) {
    ctx.beginPath()
    ctx.moveTo(points[0],points[1])
    for (let i=2;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1])
    if (fill) ctx.closePath()
    path(fill,color,width)
  }
  function text(str,x,y,size,fill=white,max=1000,align='center',weight=600,outline=0) {
    ctx.save()
    ctx.font=weight+' '+size+'px '+platform.font
    ctx.textAlign=align
    ctx.textBaseline='middle'
    const key=weight+'|'+size+'|'+str
    let measured=widths.get(key)
    if (measured===undefined) {
      measured=ctx.measureText(String(str)).width
      if(widths.size>=512) widths.clear()
      widths.set(key,measured)
    }
    ctx.translate(x,y+size*.05)
    if (measured>max) ctx.scale(max/measured,1)
    if (outline) {ctx.lineWidth=outline; ctx.strokeStyle=ink; ctx.strokeText(String(str),0,0)}
    ctx.fillStyle=fill
    ctx.fillText(String(str),0,0)
    ctx.restore()
  }
  function icon(key,x,y,size,ink=white) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(size/24,size/24)
    const stroke=pts=>line(pts,1.9,ink)
    switch(key) {
      case 'fullscreen':
      case 'exitFull':
        for (const dx of [-1,1]) for(const dy of [-1,1]) {
          const outer=key==='fullscreen'?9:3
          stroke([dx*(12-outer),dy*outer,dx*outer,dy*outer,dx*outer,dy*(12-outer)])
        }
        break
      case 'search':
        disk(-2,-2,6.8,null,ink,2.4)
        stroke([3,3,10,10])
        break
      case 'split':
        box(0,0,17,5.2,2.6,ink,0)
        break
      case 'eject':
        line([2,-10.5,-7.5,1,-0.5,1,-3,10.5,7.5,-1,0.5,-1],1.2,ink,ink)
        break
      case 'grid':
        stroke([-10,-7,-5,-8,0,-6,5,-8,10,-7,10,7,5,6,0,8,-5,6,-10,7,-10,-7])
        stroke([0,-6,0,8])
        break
      case 'pen':
        stroke([-9,10,-7,3,6,-10,10,-6,-3,7,-9,10])
        stroke([3,-7,7,-3])
        break
      case 'right':
      case 'left':
        if (key==='left') ctx.scale(-1,1)
        line([-4,-7,4,0,-4,7],2.3,ink)
        break
      case 'help': text('?',0,0,26); break
      case 'close':
        stroke([-7,-7,7,7]); stroke([7,-7,-7,7]); break
      case 'sound':
      case 'listen':
      case 'muted':
        stroke([-10,-4,-6,-4,0,-9,0,9,-6,4,-10,4,-10,-4])
        if (key==='listen') line([5,-4,11,0,5,4],1.4,mint,mint)
        else if (key==='muted') {stroke([5,-3,11,3]);stroke([11,-3,5,3])}
        else for(const r of [6,11]) {
          ctx.beginPath();ctx.arc(-1,0,r,-.77,.77);path(null,ink,2.4)
        }
        break
      case 'trophy':
        stroke([-7,-7,-11,-7,-10,-2,-6,0])
        stroke([7,-7,11,-7,10,-2,6,0])
        stroke([-7,-9,7,-9,6,-2,4,2,0,4,-4,2,-6,-2,-7,-9])
        stroke([0,4,0,9]); stroke([-5,10,5,10]); break
      case 'play': line([-7,-10,10,0,-7,10],3,ink,ink); break
      case 'pause': line([-4,-7,-4,7],4,ink); line([4,-7,4,7],4,ink); break
    }
    ctx.restore()
  }
  function hit(id,label,x,y,w,h) {
    // Coordinates in a scaled layout are resolved to screen pixels by the caller.
    const {scale,ox,oy}=frame
    buttons.push({id,label,x:x*scale+ox,y:y*scale+oy,w:w*scale,h:h*scale})
  }
  const frame={scale:1,ox:0,oy:0,hover:''}
  function layer(x,y,s,paint) {
    ctx.save()
    ctx.translate(x,y);ctx.scale(s,s)
    Object.assign(frame,{scale:s,ox:x,oy:y})
    paint()
    Object.assign(frame,{scale:1,ox:0,oy:0})
    ctx.restore()
  }
  function glass(x,y,w,h,tint=border,active=false,r=14) {
    const grad=ctx.createLinearGradient(x,y-h/2,x,y+h/2)
    grad.addColorStop(0,active?tint+'66':'#18253ef0')
    grad.addColorStop(.32,active?tint+'26':'#0e172bf5')
    grad.addColorStop(.78,active?tint+'16':'#091020f5')
    grad.addColorStop(1,active?tint+'4c':'#121e35f0')
    ctx.save()
    if (active) {ctx.shadowBlur=14;ctx.shadowColor=tint+'55'}
    box(x,y,w,h,r,ink,0)
    box(x,y,w,h,r,grad,active?1.5:1,active?tint:tint===border?'#ffffff28':tint)
    ctx.restore()
    if (w>r*2+12) {
      const topY=y-h/2+1
      line([x-w/2+r+4,topY,x+w/2-r-4,topY],1,active?tint+'77':'#ffffff1c')
    }
  }
  // Crisp vector brand lockup and crown (sharp at any DPR on Web and WeChat).
  function brand(x,y,w,h) {
    ctx.save()
    ctx.translate(x,y)
    const rx=h*.42, ox=-w/2+rx+4
    ctx.save()
    ctx.translate(ox,0)
    ctx.rotate(-.58)
    ctx.scale(1,.54)
    disk(0,0,rx,null,mint,Math.max(1.8,h*.095))
    disk(-rx*.68,-rx*.72,rx*.22,mint,null)
    disk(rx*.68,rx*.72,rx*.22,'#b8ffff',null)
    ctx.restore()
    text('ORBIT AI',ox+rx+h*.34,0,h*.56,white,w-rx*2-h*.5,'left',700)
    ctx.restore()
  }
  function crown(x,y,w,h) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(w/2,h/2)
    let grad=ctx===mainCtx?crownGrad:null
    if (!grad) {
      grad=ctx.createLinearGradient(0,-1,0,1)
      grad.addColorStop(0,'#fff08a')
      grad.addColorStop(.55,'#facc15')
      grad.addColorStop(1,'#d97706')
      if (ctx===mainCtx) crownGrad=grad
    }
    const sw=Math.max(1.2,w*.045)/(w/2)
    line([-.78,.72,-.92,-.28,-.38,.16,0,-.68,.38,.16,.92,-.28,.78,.72],sw,'#78350f',grad)
    ctx.restore()
    ctx.save()
    ctx.translate(x,y)
    const hw=w/2, hh=h/2, jr=Math.max(1,w*.035)
    disk(-hw*.92,-hh*.36,w*.09,'#fef08a','#78350f',jr)
    disk(0,-hh*.76,w*.10,'#fef08a','#78350f',jr)
    disk(hw*.92,-hh*.36,w*.09,'#fef08a','#78350f',jr)
    ctx.restore()
  }
  function button(id,label,x,y,w,h,fill=panel,symbol='',font=18) {
    hit(id,label,x,y,w,h)
    const active=fill===mint || frame.hover===id
    glass(x,y,w,h,active?mint:border,active,Math.min(h*.29,17))
    if (symbol) icon(symbol,x,y,h*.56,active?mint:white)
    else text(label,x,y,font,active?mint:white,w-12)
  }
  function sky(w,h,time,home=false) {
    ctx.fillStyle='#03061b'
    ctx.fillRect(0,0,w,h)
    image('arena',w/2,h/2,w,h)
    ctx.save()
    for(let i=0;i<115;i++) {
      const x=(i*634.893%1021)/1021*w
      const y=(i*i*11.291%541)/541*h
      ctx.globalAlpha=.38+.29*Math.cos(time*1.4+i)
      disk(x,y,i%7?.8:1.4,i%3?'#aebcf7':'#70fafa',null)
    }
    ctx.restore()
    if (home) {
      ctx.save()
      ctx.translate(w/2,h*.44);ctx.scale(w/1000,h/1000)
      ctx.scale(1,.31)
      for (const [width,opacity] of [[12,.055],[5,.12],[1.4,.73]]) {
        ctx.globalAlpha=opacity
        disk(0,0,465,null,'#367ffe',width)
      }
      ctx.restore()
    }
  }
  // Keep the mark separate from the glass so loading and highlights never tint it.
  function sphere(x,y,r,color) {
    if (!ctx.createRadialGradient) return disk(x,y,r*.96,white,color,r*.08)
    let light=ctx===mainCtx?unitLight:null
    if (!light) {
      light=ctx.createRadialGradient(-.18,-.27,0,0,0,1)
      light.addColorStop(0,'#ffffff')
      light.addColorStop(.53,'#ffffff')
      light.addColorStop(.78,'#f3f6ff')
      light.addColorStop(.93,'#bccae6')
      light.addColorStop(1,'#ffffff')
      if (ctx===mainCtx) unitLight=light
    }
    let rim=ctx===mainCtx?rimGrads.get(color):null
    if (!rim) {
      rim=ctx.createRadialGradient(0,0,0,0,0,1)
      rim.addColorStop(.58,color+'00')
      rim.addColorStop(.78,color+'18')
      rim.addColorStop(.89,color+'69')
      rim.addColorStop(.955,color+'eb')
      rim.addColorStop(1,color+'65')
      if (ctx===mainCtx) rimGrads.set(color,rim)
    }
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(r,r)
    disk(0,0,1,light,null)
    disk(0,0,.993,rim,'#ffffffd9',.014)
    ctx.beginPath()
    ctx.arc(0,0,.91,3.66,4.48)
    path(null,'#ffffffd9',.043)
    ctx.beginPath()
    ctx.arc(0,0,.94,.67,1.37)
    path(null,'#ffffff9c',.018)
    ctx.restore()
  }
  const logoScale={claude:1.52,microsoft:1.17,ai21:1.66,langgraph:1.64,siliconcloud:1.64}
  // Crisp native Canvas 2D vector emblems for flagship models (sharp at any size, Web + WeChat).
  function drawOpenAI(x,y,r) {
    ctx.save()
    ctx.translate(x,y)
    const s=r*.58
    ctx.strokeStyle='#0d1720'
    ctx.lineWidth=s*.235
    ctx.lineCap='round'
    ctx.lineJoin='round'
    // Six interlocking petals forming the hexagonal blossom.
    for (let i=0;i<6;i++) {
      if (i) ctx.rotate(Math.PI/3)
      ctx.beginPath()
      ctx.moveTo(0,-s*.46)
      ctx.lineTo(s*.40,-s*.69)
      ctx.arc(s*.40,-s*.23,s*.46,-Math.PI/2,Math.PI/6)
      ctx.lineTo(0,s*.46)
      ctx.stroke()
    }
    ctx.restore()
  }
  function drawClaude(x,y,r) {
    ctx.save()
    ctx.translate(x,y)
    const s=r*.64
    ctx.scale(s,s)
    let grad=ctx===mainCtx?claudeGrad:null
    if (!grad) {
      grad=ctx.createLinearGradient(-1,-1,1,1)
      grad.addColorStop(0,'#e58665')
      grad.addColorStop(1,'#c96342')
      if (ctx===mainCtx) claudeGrad=grad
    }
    ctx.beginPath()
    ctx.arc(0,0,.30,0,Math.PI*2)
    for (const q of claudeUnit) {
      ctx.moveTo(q[0],q[1])
      ctx.lineTo(q[2],q[3])
      ctx.quadraticCurveTo(q[4],q[5],q[6],q[7])
      ctx.lineTo(q[8],q[9])
      ctx.closePath()
    }
    ctx.fillStyle=grad
    ctx.fill()
    ctx.restore()
  }
  function drawGemini(x,y,r) {
    ctx.save()
    ctx.translate(x,y)
    const s=r*.68
    ctx.scale(s,s)
    const traceStar=(size,ox=0,oy=0)=>{
      ctx.beginPath()
      ctx.moveTo(ox,oy-size)
      ctx.quadraticCurveTo(ox+size*.08,oy-size*.08,ox+size,oy)
      ctx.quadraticCurveTo(ox+size*.08,oy+size*.08,ox,oy+size)
      ctx.quadraticCurveTo(ox-size*.08,oy+size*.08,ox-size,oy)
      ctx.quadraticCurveTo(ox-size*.08,oy-size*.08,ox,oy-size)
      ctx.closePath()
    }
    let grad=ctx===mainCtx?geminiGrad:null
    if (!grad) {
      grad=ctx.createLinearGradient(-1,.6,1,-.6)
      grad.addColorStop(0,'#fbbc05')
      grad.addColorStop(.28,'#34a853')
      grad.addColorStop(.62,'#4285f4')
      grad.addColorStop(1,'#ea4335')
      if (ctx===mainCtx) geminiGrad=grad
    }
    traceStar(1)
    ctx.fillStyle=grad
    ctx.fill()
    let sheen=ctx===mainCtx?geminiSheen:null
    if (!sheen) {
      sheen=ctx.createLinearGradient(0,-1,0,1)
      sheen.addColorStop(0,'#ffffff55')
      sheen.addColorStop(.5,'#ffffff00')
      sheen.addColorStop(1,'#0b1d4a18')
      if (ctx===mainCtx) geminiSheen=sheen
    }
    traceStar(.88)
    ctx.fillStyle=sheen
    ctx.fill()
    traceStar(.22,.66,-.64)
    ctx.fillStyle='#93c5fdcc'
    ctx.fill()
    ctx.restore()
  }
  function heroSphere(x,y,r,id,color) {
    if (!ctx.createRadialGradient) return disk(x,y,r*.96,white,color,r*.08)
    let bg=ctx===mainCtx?heroGrads.get(id):null
    if (!bg) {
      bg=ctx.createRadialGradient(-.22,-.28,.05,0,0,1)
      if (id==='openai') {
        bg.addColorStop(0,'#ffffff')
        bg.addColorStop(.60,'#f0fdf9')
        bg.addColorStop(.86,'#b7f0e1')
        bg.addColorStop(.96,'#18a889')
        bg.addColorStop(1,'#5eead4')
      } else if (id==='claude') {
        bg.addColorStop(0,'#fffdfb')
        bg.addColorStop(.62,'#fff3ea')
        bg.addColorStop(.87,'#f5cbb7')
        bg.addColorStop(.96,'#d97757')
        bg.addColorStop(1,'#f3a688')
      } else {
        bg.addColorStop(0,'#ffffff')
        bg.addColorStop(.58,'#f4f8ff')
        bg.addColorStop(.86,'#c8dcff')
        bg.addColorStop(.96,'#4285f4')
        bg.addColorStop(1,'#93c5fd')
      }
      if (ctx===mainCtx) heroGrads.set(id,bg)
    }
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(r,r)
    disk(0,0,1,bg,'#ffffffeb',Math.max(1.2,r*.026)/r)
    ctx.beginPath()
    ctx.arc(0,0,.88,3.62,4.52)
    path(null,'#ffffffe6',Math.max(1,r*.042)/r)
    ctx.beginPath()
    ctx.arc(0,0,.92,.65,1.35)
    path(null,'#ffffff88',Math.max(.8,r*.018)/r)
    ctx.restore()
  }
  function ball(skin,x,y,r) {
    if (!skin) return
    const color=skin.color || mint
    const hero=skin.id==='openai' || skin.id==='claude' || skin.id==='gemini'
    if (hero) {
      if (r<17) disk(x,y,r*.96,white,color,r*.1)
      else heroSphere(x,y,r,skin.id,color)
      if (skin.id==='openai') drawOpenAI(x,y,r)
      else if (skin.id==='claude') drawClaude(x,y,r)
      else drawGemini(x,y,r)
      return
    }
    if (r<17) disk(x,y,r*.96,white,color,r*.08)
    else sphere(x,y,r,color)
    const scale=logoScale[skin.id] || (r<17?1.58:1.43)
    if (!image('icons/'+skin.id,x,y,r*scale)) {
      text(skin.name.slice(0,1),x,y,r*.72,ink,r)
    }
  }
  const colors=['#38bdf8','#f43f8e','#a855f7','#fb7145','#facc15','#34d399']
  function token(x,y,r,kind='token',i=0) {
    if (kind!=='token') {
      paintToken(x,y,r,kind,i)
      return
    }
    const variant=i%6
    if (platform.surface) {
      const bitmap=sprite('token'+variant,96,()=>paintToken(0,0,24,'token',variant))
      if (bitmap) {
        ctx.drawImage(bitmap,x-2*r,y-2*r,4*r,4*r)
        return
      }
    }
    paintToken(x,y,r,kind,i)
  }
  function paintToken(x,y,r,kind,i) {
    if (kind==='gem') {
      const v=i%6, pts=gemUnit[v]
      ctx.beginPath()
      ctx.moveTo(x+r*pts[0],y+r*pts[1])
      for(let k=2;k<pts.length;k+=2) ctx.lineTo(x+r*pts[k],y+r*pts[k+1])
      ctx.closePath()
      ctx.fillStyle=colors[v]
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+r*pts[0],y+r*pts[1])
      ctx.lineTo(x+r*pts[2],y+r*pts[3])
      ctx.closePath()
      ctx.fillStyle='#ffffff38'
      ctx.fill()
      return
    }
    if (kind==='token') {
      const color=palette[i%palette.length]
      disk(x,y,r*1.95,color+'0f',null)
      disk(x,y,r*1.42,color+'26',null)
      disk(x,y,r,color,'#ffffffbd',r*.115)
      disk(x+r*.15,y+r*.17,r*.76,'#1410562b',null)
      disk(x-r*.29,y-r*.34,r*.29,white,null)
      return
    }
    if (kind==='packet') {
      disk(x,y,r*1.22,'#ff78442b',null)
      disk(x,y,r,coral,'#ffe6c0',r*.08)
      disk(x,y-r*.13,r*.82,'#ffa34b',null)
      disk(x-r*.36,y-r*.56,r*.15,white,null)
      text('10',x,y+r*.08,r*.95,ink,r*1.45,'center',800)
      return
    }
    const fill=kind==='gold'?'#ffcf53':kind==='bolt'?violet:palette[i%4]
    ctx.save()
    ctx.translate(x,y);ctx.scale(r/10,r/10)
    disk(0,0,18,fill+'10',null)
    disk(0,0,13,fill+'20',null)
    line([0,-10,8.7,-5,8.7,5,0,10,-8.7,5,-8.7,-5],1,'#ffffffb3',fill)
    line([0,0,8.7,-5,8.7,5,0,10],0,null,'#14216152')
    line([0,0,-8.7,-5,0,-10,8.7,-5],0,null,'#ffffff4a')
    line([-8.7,-5,0,0,8.7,-5],1,'#ffffff96')
    if (kind==='bolt') line([1.4,-6.2,-4.4,.5,-.2,.5,-1.8,6.2,4.4,-.5,.2,-.5],.9,'#1e1042','#ffffff')
    else if (kind!=='token') text('20',0,0,10,ink,16,'center',800)
    ctx.restore()
  }
  function modelTag(skin,x,y,height,progress) {
    const active=progress!==undefined
    const font=height*.52
    const label=skin.model+'  /  '+skin.mode
    ctx.font='600 '+font+'px '+platform.font
    const w=Math.min(height*9.6,ctx.measureText(label).width+height*1.15)
    box(x,y,w,height,height/2,'#0c1732ed',1.2,active?mint:'#425678')
    text(label,x,y-1,font,active?white:'#dceaff',w-height*.65)
    if (active) {
      const base=y+height/2
      line([x-6,base,x,base+7,x+6,base],1,mint,mint)
      if (progress>0) line([x-w*.36,base,x+w*(progress-.5)*.72,base],2,mint)
    }
  }
  // Draw skill controls directly in vector so icons and borders stay razor-sharp at any DPR.
  function skillFace(id,x,y,r,color,active,locked) {
    const tint=locked?'#7e8c9e':color
    ctx.save()
    const fill=ctx.createLinearGradient(x,y-r,x,y+r)
    fill.addColorStop(0,locked?'#1c2330c4':active?'#263650e0':'#1b2434cc')
    fill.addColorStop(1,locked?'#121721cc':active?'#152236e8':'#101724d9')
    disk(x,y,r*.98,fill,locked?'#ffffff28':active?white:tint+'cc',Math.max(1.4,r*(active?.06:.042)))
    ctx.beginPath()
    ctx.arc(x,y,r*.80,Math.PI*1.12,Math.PI*1.88)
    ctx.strokeStyle=locked?'#ffffff14':'#ffffff45'
    ctx.lineWidth=Math.max(1,r*.034)
    ctx.stroke()
    icon(id,x,y,r*(active?1.16:1.06),locked?'#9aa8b8':active?white:'#f2f7ff')
    ctx.restore()
  }
  return {ctx,ink,white,mint,violet,coral,muted,border,panel,frame,sky,glass,brand,crown,layer,path,line,disk,box,button,hit,text,icon,image,ball,token,modelTag,skillFace,thorn,get version(){return version}}
}
if (typeof module !== 'undefined') module.exports = createPaint
