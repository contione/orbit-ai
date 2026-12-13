function createPaint(ctx, platform, buttons) {
  const ink='#070e24', white='#f7faff', mint='#43f7fa', violet='#b195ff'
  const coral='#ff9d8c', muted='#aec1df', border='#506489', panel='#0c1732ed'
  const palette=[mint,'#8acfff','#cb87ff','#ff8aaf','#ffcf64','#77fbc0']
  const images = new Map()
  const sprites=new Map(), widths=new Map()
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
    const teeth=18, outer=r*1.08, inner=r*.86
    const verts=[]
    for (let i=0;i<teeth*2;i++) {
      const a=i*Math.PI/teeth
      const rad=i%2?inner:outer
      verts.push(Math.cos(a)*rad,Math.sin(a)*rad)
    }
    const rim=danger?'#ff8652':'#b8ff4d'
    const core=danger?'#f97316':'#4ade80'
    const deep=danger?'#c2410c':'#15803d'
    const grad=ctx.createLinearGradient(-r,-r,r,r)
    grad.addColorStop(0,danger?'#fdba74':'#a3ff4e')
    grad.addColorStop(.52,core)
    grad.addColorStop(1,deep)
    line(verts,Math.max(1.5,r*.045),rim,grad)
    // Inner faceted crystal rings for depth like classic arena spikes.
    const hex=[]
    for (let i=0;i<6;i++) {
      const a=i*Math.PI/3
      hex.push(Math.cos(a)*r*.52,Math.sin(a)*r*.52)
    }
    line(hex,Math.max(1,r*.025),'#ffffff55','#ffffff24')
    for (let i=0;i<6;i++) {
      const a=i*Math.PI/3
      line([Math.cos(a)*r*.52,Math.sin(a)*r*.52,Math.cos(a)*inner,Math.sin(a)*inner],Math.max(1,r*.02),'#ffffff42')
    }
    disk(-r*.18,-r*.18,r*.24,'#ffffff2e',null)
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
    const hw=w/2, hh=h/2
    const grad=ctx.createLinearGradient(0,-hh,0,hh)
    grad.addColorStop(0,'#fff08a')
    grad.addColorStop(.55,'#facc15')
    grad.addColorStop(1,'#d97706')
    line([-hw*.78,hh*.72,-hw*.92,-hh*.28,-hw*.38,hh*.16,0,-hh*.68,hw*.38,hh*.16,hw*.92,-hh*.28,hw*.78,hh*.72],Math.max(1.2,w*.045),'#78350f',grad)
    disk(-hw*.92,-hh*.36,w*.09,'#fef08a','#78350f',Math.max(1,w*.035))
    disk(0,-hh*.76,w*.10,'#fef08a','#78350f',Math.max(1,w*.035))
    disk(hw*.92,-hh*.36,w*.09,'#fef08a','#78350f',Math.max(1,w*.035))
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
    const light=ctx.createRadialGradient(x-r*.18,y-r*.27,0,x,y,r)
    light.addColorStop(0,'#ffffff')
    light.addColorStop(.53,'#ffffff')
    light.addColorStop(.78,'#f3f6ff')
    light.addColorStop(.93,'#bccae6')
    light.addColorStop(1,'#ffffff')
    disk(x,y,r,light,null)
    const rim=ctx.createRadialGradient(x,y,0,x,y,r)
    rim.addColorStop(.58,color+'00')
    rim.addColorStop(.78,color+'18')
    rim.addColorStop(.89,color+'69')
    rim.addColorStop(.955,color+'eb')
    rim.addColorStop(1,color+'65')
    disk(x,y,r*.993,rim,'#ffffffd9',r*.014)
    ctx.beginPath()
    ctx.arc(x,y,r*.91,3.66,4.48)
    path(null,'#ffffffd9',r*.043)
    ctx.beginPath()
    ctx.arc(x,y,r*.94,.67,1.37)
    path(null,'#ffffff9c',r*.018)
  }
  const logoScale={claude:1.52,microsoft:1.17,ai21:1.66,langgraph:1.64,siliconcloud:1.64}
  // Crisp native Canvas 2D vector emblems for flagship models (sharp at any size, Web + WeChat).
  const claudeRays=[
    [-1.92,.88,.145],[-1.46,.84,.128],[-0.85,.92,.145],[-0.17,.88,.138],
    [.24,.84,.125],[.82,.82,.122],[1.24,.78,.118],[1.72,.88,.138],
    [2.16,.84,.128],[2.62,.86,.138],[-2.95,.90,.145],[-2.46,.88,.140]
  ]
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
      ctx.save()
      ctx.rotate(i*Math.PI/3)
      ctx.beginPath()
      ctx.moveTo(0,-s*.46)
      ctx.lineTo(s*.40,-s*.69)
      ctx.arc(s*.40,-s*.23,s*.46,-Math.PI/2,Math.PI/6)
      ctx.lineTo(0,s*.46)
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  }
  function drawClaude(x,y,r) {
    ctx.save()
    ctx.translate(x,y)
    const s=r*.64
    const grad=ctx.createLinearGradient(-s,-s,s,s)
    grad.addColorStop(0,'#e58665')
    grad.addColorStop(1,'#c96342')
    ctx.fillStyle=grad
    disk(0,0,s*.30,grad,null)
    for (const [angle,len,width] of claudeRays) {
      ctx.save()
      ctx.rotate(angle)
      const tip=s*len, hw=s*width*.52, base=s*width*.28
      ctx.beginPath()
      ctx.moveTo(0,-base)
      ctx.lineTo(tip-hw,-hw)
      ctx.quadraticCurveTo(tip+hw*.25,0,tip-hw,hw)
      ctx.lineTo(0,base)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }
  function drawGemini(x,y,r) {
    ctx.save()
    ctx.translate(x,y)
    const s=r*.68
    const traceStar=(size,ox=0,oy=0)=>{
      ctx.beginPath()
      ctx.moveTo(ox,oy-size)
      ctx.quadraticCurveTo(ox+size*.08,oy-size*.08,ox+size,oy)
      ctx.quadraticCurveTo(ox+size*.08,oy+size*.08,ox,oy+size)
      ctx.quadraticCurveTo(ox-size*.08,oy+size*.08,ox-size,oy)
      ctx.quadraticCurveTo(ox-size*.08,oy-size*.08,ox,oy-size)
      ctx.closePath()
    }
    const grad=ctx.createLinearGradient(-s,s*.6,s,-s*.6)
    grad.addColorStop(0,'#fbbc05')
    grad.addColorStop(.28,'#34a853')
    grad.addColorStop(.62,'#4285f4')
    grad.addColorStop(1,'#ea4335')
    traceStar(s)
    ctx.fillStyle=grad
    ctx.fill()
    // Subtle inner specular sheen for depth.
    const sheen=ctx.createLinearGradient(0,-s,0,s)
    sheen.addColorStop(0,'#ffffff55')
    sheen.addColorStop(.5,'#ffffff00')
    sheen.addColorStop(1,'#0b1d4a18')
    traceStar(s*.88)
    ctx.fillStyle=sheen
    ctx.fill()
    // Tiny companion glint.
    traceStar(s*.22,s*.66,-s*.64)
    ctx.fillStyle='#93c5fdcc'
    ctx.fill()
    ctx.restore()
  }
  function heroSphere(x,y,r,id,color) {
    if (!ctx.createRadialGradient) return disk(x,y,r*.96,white,color,r*.08)
    const bg=ctx.createRadialGradient(x-r*.22,y-r*.28,r*.05,x,y,r)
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
    disk(x,y,r,bg,'#ffffffeb',Math.max(1.2,r*.026))
    ctx.beginPath()
    ctx.arc(x,y,r*.88,3.62,4.52)
    path(null,'#ffffffe6',Math.max(1,r*.042))
    ctx.beginPath()
    ctx.arc(x,y,r*.92,.65,1.35)
    path(null,'#ffffff88',Math.max(.8,r*.018))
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
      const color=colors[i%6]
      const n=[4,4,5,6,3,6][i%6], angle=i%6===0?Math.PI/4:0
      const vertices=[]
      for(let k=0;k<n;k++) {
        const a=angle+k*2*Math.PI/n
        vertices.push(x+r*Math.sin(a),y-r*Math.cos(a))
      }
      line(vertices,0,null,color)
      line([x,y,vertices[0],vertices[1],vertices[2],vertices[3]],0,null,'#ffffff38')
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
