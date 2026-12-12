function createPaint(ctx, platform, buttons) {
  const ink = '#08080b', yellow = '#ffe000', purple = '#bc78ff', white = '#fff'
  const palette = ['#65e8cc','#81ccff','#ccadff','#ffb196']
  const images = new Map()
  function image(id,x,y,w,h=w) {
    if (!images.has(id)) {
      const img=platform.image()
      images.set(id,null)
      img.onload=()=>images.set(id,img)
      img.src=platform.base+'assets/'+id+'.png'
    }
    const img=images.get(id)
    if (img) ctx.drawImage(img,x-w/2,y-h/2,w,h)
    return Boolean(img)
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
  function line(points, width=3, color=ink, fill) {
    ctx.beginPath()
    ctx.moveTo(points[0],points[1])
    for (let i=2;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1])
    if (fill) ctx.closePath()
    path(fill,color,width)
  }
  function text(str,x,y,size,fill=ink,max=1000,align='center',weight=900,outline=0) {
    ctx.save()
    ctx.font=weight+' '+size+'px '+platform.font
    ctx.textAlign=align
    ctx.textBaseline='middle'
    const measured=ctx.measureText(String(str)).width
    ctx.translate(x,y+size*.05)
    if (measured>max) ctx.scale(max/measured,1)
    if (outline) {ctx.lineWidth=outline; ctx.strokeStyle=white; ctx.strokeText(String(str),0,0)}
    ctx.fillStyle=fill
    ctx.fillText(String(str),0,0)
    ctx.restore()
  }
  function icon(key,x,y,size) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(size/24,size/24)
    const stroke=pts=>line(pts,2.6)
    switch(key) {
      case 'search':
        disk(-2,-2,6.8,null,ink,2.4)
        stroke([3,3,10,10])
        break
      case 'dash':
        line([2,-10,-7,1,0,1,-2,10,8,-2,1,-2],2.3,ink,ink)
        break
      case 'split':
        disk(-4,3,6,white,ink,2.3)
        disk(5,-5,4.3,white,ink,2.3)
        break
      case 'eject':
        disk(-5,4,5.5,white,ink,2.3)
        disk(4,-3,2.6,ink,null)
        disk(9,-8,1.8,ink,null)
        break
      case 'grid':
        for (const u of [-5,5]) for (const v of [-5,5]) box(u,v,6,6,1,null,2.3)
        break
      case 'pen':
        stroke([-9,10,-7,3,6,-10,10,-6,-3,7,-9,10])
        stroke([3,-7,7,-3])
        break
      case 'right':
      case 'left':
        if (key==='left') ctx.scale(-1,1)
        line([-4,-7,4,0,-4,7],4)
        break
      case 'help': text('?',0,0,26); break
      case 'close':
        stroke([-7,-7,7,7]); stroke([7,-7,-7,7]); break
      case 'sound':
      case 'muted':
        stroke([-10,-4,-6,-4,0,-9,0,9,-6,4,-10,4,-10,-4])
        if (key==='muted') {stroke([5,-3,11,3]);stroke([11,-3,5,3])}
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
      case 'pause': line([-4,-7,-4,7],5); line([4,-7,4,7],5); break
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
  function button(id,label,x,y,w,h,fill=white,symbol='',font=18) {
    hit(id,label,x,y,w,h)
    box(x+1,y+Math.max(2,h*.05),w,h,Math.min(h*.29,18),ink,Math.max(2,h*.055))
    box(x,y,w,h,Math.min(h*.29,18),frame.hover===id?'#f5eaff':fill,Math.max(2,h*.055))
    if (symbol) icon(symbol,x,y,h*.64)
    else text(label,x,y,font,ink,w-12)
  }
  function grid(w,h,g=20,dx=0,dy=0) {
    ctx.fillStyle='#fdfdff'
    ctx.fillRect(0,0,w,h)
    ctx.beginPath()
    for(let x=dx%g;x<w;x+=g) {ctx.moveTo(x,0);ctx.lineTo(x,h)}
    for(let y=dy%g;y<h;y+=g) {ctx.moveTo(0,y);ctx.lineTo(w,y)}
    path(null,'#dae5f1',.85)
  }
  function ball(skin,x,y,r,label='',override) {
    if (!skin) return
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(r/100,r/100)
    const color=override || skin.color
    if (r<20) {
      disk(0,0,99,white,null)
      image('icons/'+skin.id,0,0,185)
      ctx.restore()
      return
    }
    if (r>=60) disk(1,3.5,99,'#24214632',null)
    // Tinted glass rim, neutral enamel core. Never tint the actual trademark.
    const shade=ctx.createLinearGradient(-42,-98,45,95)
    shade.addColorStop(0,'rgba(255,255,255,.54)')
    shade.addColorStop(.28,'rgba(255,255,255,.02)')
    shade.addColorStop(.8,'rgba(14,17,50,.04)')
    shade.addColorStop(1,'rgba(14,17,50,.41)')
    disk(0,0,98,color,ink,Math.max(3.9,125/r))
    disk(0,0,96,shade,null)
    const glass=ctx.createLinearGradient(0,-83,0,84)
    glass.addColorStop(0,white)
    glass.addColorStop(.65,'#fdfdff')
    glass.addColorStop(1,'#dce3ef')
    disk(0,-3,r<55?87:83,glass,'#20203466',1.4)
    if (r>40) {
      ctx.beginPath();ctx.arc(0,0,90,3.72,4.28);path(null,white,5)
      ctx.beginPath();ctx.arc(0,0,90,.32,1.11);path(null,'#ffffff85',2)
      disk(-26,-86,2.7,white,null)
    }
    if (!image('icons/'+skin.id,0,label?-20:-3,label?100:128)) {
      text(skin.name.slice(0,1),0,label?-20:-3,72,color,100)
    }
    if (label) text(label,0,42,23,ink,119)
    ctx.restore()
  }
  function token(x,y,r,kind='token',i=0) {
    const fill=kind==='packet'?'#ff8356':kind==='gold'?yellow:kind==='bolt'?purple:palette[i%4]
    ctx.save()
    ctx.translate(x,y);ctx.scale(r/10,r/10)
    line([0,-10,8.7,-5,8.7,5,0,10,-8.7,5,-8.7,-5],1.25,'#232138',fill)
    line([-6,-4,0,-7.5,6,-4],1.1,'#ffffffc9')
    line([-7,4,0,8,7,4],1.5,'#1616373d')
    if (kind==='bolt') image('bolt',0,0,10,14)
    else {
      line([-3.5,-3.5,3.5,-3.5],2.1,'#181931')
      line([0,-3,0,4],2.1,'#181931')
    }
    ctx.restore()
  }
  function modelTag(skin,x,y,height,progress) {
    const active=progress!==undefined
    const font=height*.51
    ctx.font='800 '+font+'px '+platform.font
    const mode=Math.max(height*1.7,ctx.measureText(skin.mode).width+height*.7)
    const model=Math.min(height*6.4,ctx.measureText(skin.model).width+height*.6)
    const w=mode+model+height*1.1
    box(x,y,w,height,height*.45,active?ink:white,active?0:1.6)
    image('bolt',x-w/2+height*.55,y,height*.44,height*.61)
    text(skin.model,x-w/2+height*.95+model/2,y,font,active?white:ink,model-height*.35,'center',800)
    const mx=x+w/2-mode/2-height*.14
    box(mx,y,mode,height*.75,height*.34,active?yellow:'#e4d4ff',0)
    text(skin.mode,mx,y,font,ink,mode-height*.29)
    if (active && progress>0) {
      const left=x-w*.41
      line([left,y+height*.55,left+w*.82*progress,y+height*.55],3,skin.color)
    }
  }
  const pellet=(x,y,r,i)=>token(x,y,r*1.2,'token',i)
  return {ctx,ink,yellow,purple,white,frame,grid,layer,path,line,disk,box,button,hit,text,icon,image,ball,pellet,token,modelTag}
}
if (typeof module !== 'undefined') module.exports = createPaint
