// Everything here is decorative. Travel is measured in world units, so
// scenery won't drift when a pilot is still or a match is paused.
function scenery(p,s,zoom,cx,cy,reduced) {
  const {ctx,image,line,disk,box}=p
  const {w,h,game:g}=s
  const {size,me}=g
  const dx=me.x/size-.5, dy=me.y/size-.5
  const t=reduced?0:120-g.time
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

  const right=cx+size*zoom,bottom=cy+size*zoom
  const x1=Math.max(0,cx),y1=Math.max(0,cy)
  const x2=Math.min(w,right),y2=Math.min(h,bottom)
  ctx.save()
  // Clip all grid segments, including edge cells, to the true play area.
  box((cx+right)/2,(cy+bottom)/2,size*zoom,size*zoom,0,null,0)
  ctx.clip()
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
    const step=64*zoom
    for(let a=step/2;a<length;a+=step) line([a-7,12,a,17,a+7,12],2,'#ffa79fc2')
    ctx.restore()
  }
  if(cy>0) edge(cx,cy,size*zoom,0)
  if(right<w) edge(right,cy,size*zoom,Math.PI/2)
  if(bottom<h) edge(right,bottom,size*zoom,Math.PI)
  if(cx>0) edge(cx,bottom,size*zoom,-Math.PI/2)
  ctx.restore()
}

function radar(p,g,x,y,r) {
  const {disk,line,ctx,mint,coral}=p
  const {me,order}=g
  disk(x,y,r,'#03142ac9','#79d9ff8a',1.5)
  for (const k of [.35,.69]) disk(x,y,r*k,null,'#5298c974',.8)
  line([x-r,y,x+r,y],.7,'#66bee475')
  line([x,y-r,x,y+r],.7,'#66bee475')
  for(const q of order) {
    if(q===me || !q.cells.length) continue
    const dx=q.x-me.x,dy=q.y-me.y,range=1100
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
if(typeof module!=='undefined') module.exports={scenery,radar}
