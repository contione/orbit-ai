// Keep scenery and visual effects anchored to world coordinates.
const lerpPos=(v,pv,a)=>pv===undefined||a>=1?v:pv+(v-pv)*a
const burstDirs=Array.from({length:24},(_,i)=>[Math.cos(i*2.4),Math.sin(i*2.4)])
let gridCtx,gridW=0,gridH=0,gridFill

function space(p,s,zoom,cx,cy,reduced,alpha=1) {
  const {ctx,image,line,disk}=p
  const {w,h,game:g}=s
  const {size,me}=g
  const mx=lerpPos(me.x,me.px,alpha), my=lerpPos(me.y,me.py,alpha)
  const dx=mx/size-.5, dy=my/size-.5
  const t=reduced?0:g.duration-g.time
  const slim=w<h
  const span=Math.min(w,h*1.55)
  const backX=reduced?0:dx*.24,backY=reduced?0:dy*.23
  ctx.fillStyle='#020922'
  ctx.fillRect(0,0,w,h)
  if (slim) {
    ctx.save()
    ctx.translate(w*(.5-backX),h*(.5-backY))
    ctx.rotate(Math.PI/2)
    image('nebula',0,0,h*1.25,w*1.25)
    ctx.restore()
  } else image('nebula',w*(.5-backX),h*(.5-backY),w*1.25,h*1.24)
  ctx.save()
  ctx.globalCompositeOperation='screen'
  const shiftX=reduced?0:dx, shiftY=reduced?0:dy
  function planet(id,x,y,width,depth,brightness,aspect=1) {
    const px=(x-shiftX*depth)*w, py=(y-shiftY*depth)*h
    const d=span*width
    if(px<-d/2 || px>w+d/2 || py<-d/2 || py>h+d/2) return
    ctx.globalAlpha=brightness
    image(id,px,py,d,d*aspect)
  }
  planet('azure',.079,slim ? .09 : -.14,slim ? .98 : .78,.83,.63)
  planet('rings',.9,slim?.34:.48,slim?.46:.32,1.05,.72,.78125)
  planet('moon',.12,.87,.127,1.4,.47)
  planet('ember',.66,1.30,.43,1.29,.74)
  // Intermediate layer of pinprick stars, independent of the collision grid.
  for(let i=1;i<=104;i++) {
    const x=(i*.618034+1-shiftX*.48)%1*w
    const y=(i*i*.39177+1-shiftY*.53)%1*h
    const a=.55+.38*Math.sin(t*1.4+i)
    ctx.globalAlpha=a
    if(i%13===0) {
      line([x-4,y,x+4,y],.7,'#80b6ff')
      line([x,y-4,x,y+4],.7,'#80b6ff')
    }
    disk(x,y,i%5?.65:1.2,'#ccdfff',null)
  }
  ctx.restore()
}

function scenery(p,s,zoom,cx,cy,reduced,alpha=1) {
  const {ctx,line,box}=p
  const size=s.game.size,{w,h}=s
  if(s.map==='grid') {
    if (ctx!==gridCtx || w!==gridW || h!==gridH) {
      gridFill=ctx.createLinearGradient(0,0,w,h)
      gridFill.addColorStop(0,'#23262b')
      gridFill.addColorStop(.53,'#282b30')
      gridFill.addColorStop(1,'#1e2126')
      gridCtx=ctx;gridW=w;gridH=h
    }
    ctx.fillStyle=gridFill
    ctx.fillRect(0,0,w,h)
  } else space(p,s,zoom,cx,cy,reduced,alpha)
  const right=cx+size*zoom,bottom=cy+size*zoom
  const x1=Math.max(0,cx),y1=Math.max(0,cy)
  const x2=Math.min(w,right),y2=Math.min(h,bottom)
  ctx.save()
  // Clip all grid segments, including edge cells, to the true play area.
  box((cx+right)/2,(cy+bottom)/2,size*zoom,size*zoom,0,null,0)
  ctx.clip()
  if(s.map==='grid') squareMesh(p,w,h,cx,cy,zoom)
  else {
    const r=42*zoom, pitch=r*Math.sqrt(3)
    const minI=Math.floor((x1-cx)/(1.5*r))-1, maxI=Math.ceil((x2-cx)/(1.5*r))+1
    const minJ=Math.floor((y1-cy)/pitch)-1, maxJ=Math.ceil((y2-cy)/pitch)+1
    ctx.beginPath()
    // Three edges per hexagon, each drawn once. Batch the entire mesh.
    for(let i=minI;i<=maxI;i++) {
      const x=cx+i*r*1.5
      for(let j=minJ;j<=maxJ;j++) {
        const y=cy+(j+(i&1)*.5)*pitch
        ctx.moveTo(x-r,y)
        ctx.lineTo(x-r*.5,y-pitch*.5)
        ctx.lineTo(x+r*.5,y-pitch*.5)
        ctx.lineTo(x+r,y)
      }
    }
    p.path(null,'#96ceff26',.85)
    ctx.fillStyle='#aceaef63'
    for(let i=minI;i<=maxI;i++) for(let j=minJ;j<=maxJ;j++) {
      if ((i*17+j*23)%5===0) ctx.fillRect(cx+(1.5*i-1)*r-1,cy+(j+(i&1)*.5)*pitch-1,2,2)
    }
  }
  ctx.restore()
  if(x1===0 && y1===0 && x2===w && y2===h) return
  ctx.save()
  ctx.fillStyle='#020518d9'
  ctx.fillRect(0,0,w,y1);ctx.fillRect(0,y2,w,h-y2)
  ctx.fillRect(0,y1,x1,y2-y1);ctx.fillRect(x2,y1,w-x2,y2-y1)
  // Inward warning bands make the edge readable before contacting it.
  function edge(x,y,length,angle) {
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(angle)
    const fade=ctx.createLinearGradient(0,0,0,48)
    fade.addColorStop(0,'#ff647959');fade.addColorStop(1,'#ff617900')
    ctx.fillStyle=fade
    ctx.fillRect(0,0,length,48)
    line([0,0,length,0],3,'#ff8fa4')
    const step=Math.max(24,64*zoom)
    for(let a=step/2;a<length;a+=step) line([a-7,12,a,17,a+7,12],2,'#ffa79fc2')
    ctx.restore()
  }
  if(cy>0) edge(cx,cy,size*zoom,0)
  if(right<w) edge(right,cy,size*zoom,Math.PI/2)
  if(bottom<h) edge(right,bottom,size*zoom,Math.PI)
  if(cx>0) edge(cx,bottom,size*zoom,-Math.PI/2)
  ctx.restore()
}

function squareMesh(p,w,h,cx,cy,zoom) {
  const {ctx}=p
  // Fixed world-space tiles: squares look larger when small/zoomed in and shrink smoothly as you grow.
  const step=56*zoom
  const dx=cx%step,dy=cy%step
  ctx.beginPath()
  for(let x=dx;x<w;x+=step) {const px=Math.round(x)+.5;ctx.moveTo(px,0);ctx.lineTo(px,h)}
  for(let y=dy;y<h;y+=step) {const py=Math.round(y)+.5;ctx.moveTo(0,py);ctx.lineTo(w,py)}
  p.path(null,'#bbd5e218',1)
  const unit=step*4
  ctx.fillStyle='#c8e5f340'
  for(let x=cx%unit;x<w;x+=unit) for(let y=cy%unit;y<h;y+=unit) {
    ctx.fillRect(Math.round(x)-1,Math.round(y)-1,2,2)
  }
}

const spikeProbe={x:0,y:0}
function spikes(p,g,visible,zoom,reduced,alpha=1) {
  const {ctx,disk,line,mint}=p
  const t=reduced?0:g.duration-g.time
  for (const s of g.spikes) {
    const sx=lerpPos(s.x,s.px,alpha), sy=lerpPos(s.y,s.py,alpha)
    spikeProbe.x=sx;spikeProbe.y=sy
    if(!visible(spikeProbe,s.r+28)) continue
    if(s.cooldown>0) {
      if(s.cooldown<2) {
        disk(sx,sy,s.r*.85,null,'#b6f86e77',1.5/zoom)
        disk(sx,sy,s.r*(1-s.cooldown/2)*.85,'#bdff4722',null)
      }
      continue
    }
    const danger=g.me.cells.length<g.maxCells && !g.me.spikeGuard &&
      g.me.cells.some(c=>c.mass>=g.spikeThreshold && Math.hypot(c.x-sx,c.y-sy)<s.r+g.radius(c.mass)+175)
    const phase=s.phase || 0
    const pulse=Math.sin(t*7+phase)
    const r=s.r
    if (!reduced && (s.vx || s.vy)) {
      const tail=Math.min(.15,130/Math.hypot(s.vx,s.vy))
      line([sx-s.vx*tail,sy-s.vy*tail,sx,sy],r*.72,'#a1ff432e')
      line([sx-s.vx*tail,sy-s.vy*tail,sx,sy],r*.16,'#c4ff7377')
    }
    if(danger) {
      disk(sx,sy,r+10+pulse*3,'#ff62502e','#ff7c53',2/zoom)
      disk(sx,sy,r+16+pulse*4,null,'#ff714d80',1/zoom)
    }
    ctx.save()
    ctx.translate(sx,sy)
    ctx.rotate(t*.08+phase)
    p.thorn(r,danger)
    ctx.restore()
  }
  for(const e of g.effects) {
    if(!visible(e,240)) continue
    if (e.kind==='eat') {
      const u=1-e.life/.38, base=e.r||32, tint=e.color||mint
      ctx.save()
      ctx.globalAlpha=(1-u)*.85
      disk(e.x,e.y,base*(.75+u*.7),tint+'1e',tint,Math.max(1.5,2.6/zoom))
      if (!reduced) disk(e.x,e.y,base*(1.05+u*.35),null,'#ffffffb0',Math.max(1,1.3/zoom))
      ctx.restore()
      continue
    }
    if (e.kind==='merge') {
      const u=1-e.life/.36, base=e.r||42
      ctx.save()
      ctx.globalAlpha=(1-u)*.88
      disk(e.x,e.y,base*(1+u*.42),'#43f7fa18',mint,Math.max(1.6,2.8/zoom))
      ctx.restore()
      continue
    }
    const u=1-e.life/.65
    ctx.save()
    ctx.globalAlpha=1-u
    disk(e.x,e.y,reduced?55:45+u*128,'#bafd4518','#c8ff87',3)
    if(!reduced) for(let i=0;i<24;i++) {
      const [dx,dy]=burstDirs[i],d=48+(1-(1-u)**3)*(57+i%4*24)
      const x=e.x+d*dx,y=e.y+d*dy
      line([x+dx*17,y+dy*17,x-dy*4,y+dx*4,x+dy*4,y-dx*4],1,'#e1ffac',i%2?'#8fe633':'#d7ff63')
    }
    ctx.restore()
  }
}

function radar(p,g,x,y,r,camera,alpha=1) {
  const {disk,line,ctx,mint,coral}=p
  const {me,order}=g
  const mx=lerpPos(me.x,me.px,alpha), my=lerpPos(me.y,me.py,alpha)
  const range=1100
  disk(x,y,r,'#03142ac9','#79d9ff8a',1.5)
  for (const k of [.35,.69]) disk(x,y,r*k,null,'#5298c974',.8)
  line([x-r,y,x+r,y],.7,'#66bee475')
  line([x,y-r,x,y+r],.7,'#66bee475')
  // The radar keeps its range. Show how much of it the camera currently sees.
  if (camera) {
    const scale=(r-4)/range
    const left=x-Math.min(mx,camera.x/camera.zoom)*scale
    const right=x+Math.min(g.size-mx,(camera.w-camera.x)/camera.zoom)*scale
    const top=y-Math.min(my,(camera.y-camera.top)/camera.zoom)*scale
    const bottom=y+Math.min(g.size-my,(camera.h-camera.y)/camera.zoom)*scale
    ctx.save()
    ctx.beginPath()
    ctx.arc(x,y,r-1,0,Math.PI*2)
    ctx.clip()
    p.box((left+right)/2,(top+bottom)/2,right-left,bottom-top,0,'#70eaff10',1,'#91edff85')
    ctx.restore()
  }
  for(const q of order) {
    if(q===me || !q.cells.length) continue
    const dx=lerpPos(q.x,q.px,alpha)-mx,dy=lerpPos(q.y,q.py,alpha)-my
    if(dx*dx+dy*dy>range*range) continue
    const danger=q.cells.some(c=>me.cells.some(m=>c.mass>=m.mass*1.2))
    disk(x+dx/range*(r-4),y+dy/range*(r-4),Math.max(1.9,r*.049),danger?coral:'#b5adff',null)
  }
  ctx.save()
  ctx.translate(x,y);ctx.rotate(Math.atan2(me.aimY,me.aimX))
  line([10,0,5,-3,5,3],1,mint,mint)
  disk(0,0,3,mint,'#fff',1)
  ctx.restore()
}
if(typeof module!=='undefined') module.exports={scenery,radar,spikes}
