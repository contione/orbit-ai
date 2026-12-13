const worldMap=typeof module!=='undefined'?require('./scenery'):{scenery,radar,spikes}
const tagXs=[],tagYs=[]
const clock=n=>('0'+n).slice(-2)
const skillControls=[
  ['split','分裂','E','violet',55,63,38],
  ['eject','吐出','Q','coral',139,90,32]
]

function drawField(p,s,platform) {
  const {ctx,ink,white,mint,coral,muted,panel,box,button,image,ball,disk,line,text,token,glass}=p
  const {w,h,top,game:g}=s
  const {me,order}=g
  const t=platform.reduced?0:s.t
  const compact=w<920 || h-top<610
  const target=Math.min(1.65,Math.max(.74,Math.min(w/840,(h-top)/550)))*Math.pow(100/Math.max(100,me.mass),.24)
  if(s.camera?.game!==g || w!==s.camera.w || h!==s.camera.h) s.camera={game:g,w,h,zoom:target,time:g.time,radii:new WeakMap()}
  const camera=s.camera
  const elapsed=camera.time-g.time
  const ease=platform.reduced?1:1-Math.exp(-22*elapsed)
  camera.zoom+=(target-camera.zoom)*(platform.reduced?1:1-Math.exp(-6*elapsed))
  camera.time=g.time
  const zoom=camera.zoom
  // Ease the camera towards the playable area near walls. Keep the pilot
  // in the central lane vertically to stay above the touch controls.
  function inset(position,viewport,limit) {
    const margin=viewport*.5
    const toward=position-g.size/2
    const gap=(g.size/2-Math.abs(toward))*zoom
    const pull=Math.max(0,1-gap/margin)
    return Math.sign(toward)*viewport*limit*pull*pull
  }
  camera.x=w/2+inset(me.x,w,compact ? .23 : .25)
  const verticalLimit=h-top<480 ? .09 : h-top<640 ? .14 : .21
  camera.y=(h+top)/2+inset(me.y,h-top,compact ? verticalLimit : .24)
  const cx=camera.x-me.x*zoom, cy=camera.y-me.y*zoom
  const viewLeft=-cx/zoom,viewRight=(w-cx)/zoom
  const viewTop=-cy/zoom,viewBottom=(h-cy)/zoom
  worldMap.scenery(p,s,zoom,cx,cy,platform.reduced)
  ctx.save()
  ctx.translate(cx,cy);ctx.scale(zoom,zoom)
  const visible=(q,r)=>q.x>viewLeft-r && q.x<viewRight+r && q.y>viewTop-r && q.y<viewBottom+r
  const tokenSize=Math.min(10,Math.max(5,4.4/zoom))
  const tokenWave=Math.sin(t*4)*1.6
  for (let i=g.food.length-1;i>=0;i--) {
    const f=g.food[i]
    if(!visible(f,27)) continue
    if (f.kind==='token') token(f.x,f.y,tokenSize*(.88+(i%4)*.075),s.map==='grid'?'gem':f.kind,f.color)
    else {
      if (f.owner && f.age<.45 && !platform.reduced) {
        const tail=Math.min(.055,f.age)
        line([f.x-f.vx*tail,f.y-f.vy*tail,f.x,f.y],10,'#ff876167')
        line([f.x-f.vx*tail*.8,f.y-f.vy*tail*.8,f.x,f.y],3,coral)
      }
      token(f.x,f.owner?f.y:f.y+tokenWave,Math.max(16,11/zoom),f.kind)
    }
  }
  worldMap.spikes(p,g,visible,zoom,platform.reduced)
  const shooter=g.rearCell()
  const aimUp=me.aimY<-.52
  for (let j=order.length-1;j>=0;j--) {
    const a=order[j]
    if(a.merge>0 && a.merge<1.3 && !platform.reduced) {
      for (const c of a.cells) {
        line([a.x,a.y,c.x,c.y],7,'#4fe8fb2a')
        line([a.x,a.y,c.x,c.y],1.5,'#85fffba9')
      }
    }
    for (const c of a.cells) {
      let r=g.radius(c.mass)
      if (a===me && !platform.reduced) {
        // Ease small changes only. Splits and merges need their new outline immediately.
        const prev=camera.radii.get(c)
        if (prev && Math.abs(prev-r)<r*.25) r=prev+(r-prev)*ease
        camera.radii.set(c,r)
      }
      if (!visible(c,r+45)) continue
      if (a.haste) {
        ctx.save()
        ctx.translate(c.x,c.y)
        ctx.rotate(Math.atan2(a.aimY,a.aimX))
        const length=r*2.9
        image('trail',-length*.52,0,length,r*2.22)
        ctx.restore()
      }
      const threat=a!==me && !a.shield && me.cells.some(cell=>cell.mass*1.2<=c.mass)
      disk(c.x,c.y+r*.16,r*1.04,'#03081e70',null)
      ball(a.skin,c.x,c.y,r)
      if (a.shield) disk(c.x,c.y,r+5/zoom,null,'#89bdff',1.8/zoom)
      else if (threat) disk(c.x,c.y,r+4/zoom,null,'#ff7658',2/zoom)
      else if (a===me) disk(c.x,c.y,r+4/zoom,null,mint,2/zoom)
      if (j===0 && c===a.cells[0]) image('crown',c.x,c.y-r-9-(c===shooter && aimUp?26/zoom:0),27,20)
      if(a.cells.length>1 && c!==a.cells[0]) continue
      const label=a.name+(a===me?' (我)':'')
      const fs=compact?13:16
      const ly=c.y+r+(fs+3+(c===shooter && me.aimY>.52?24:0))/zoom
      text(label,c.x,ly,fs/zoom,a===me?mint:white,146/zoom,'center',700,3/zoom)
      if (a.cells.length===1 || r*zoom>40) {
        const pop=compact?10:12
        const cyLabel=ly+(fs+5)/zoom
        box(c.x,cyLabel,(compact?61:76)/zoom,(pop+6)/zoom,9/zoom,'#091834ce',.7/zoom,'#8bc6f9a0')
        text(Math.round(c.mass)+' Token',c.x,cyLabel,pop/zoom,white,(compact?54:69)/zoom)
      }
    }
  }
  ctx.restore()
  // Keep the pointer legible at every zoom and anchored to the actual donor.
  if (shooter) {
    const r=camera.radii.get(shooter) || g.radius(shooter.mass)
    ctx.save()
    ctx.translate(cx+shooter.x*zoom,cy+shooter.y*zoom)
    ctx.rotate(Math.atan2(me.aimY,me.aimX))
    ctx.translate(r*zoom+10,0)
    if (!compact) ctx.scale(1.2,1.2)
    line([0,-9,19,0,0,9,4,0],3,ink,g.ejectSource()?mint:'#a8bad2')
    line([3,-6,15,0,3,6],1.5,white)
    ctx.restore()
  }
  let lastX,lastY
  for(let i=g.feedback.length-1,shown=0;i>=0 && shown<2;i--) {
    const e=g.feedback[i]
    const anchor=me.cells.includes(e.cell)?e.cell:me.cells[0]
    if (!anchor) break
    const half=e.label.length<=10?52:92
    const x=Math.max(half,Math.min(w-half,cx+anchor.x*zoom))
    const crown=me===order[0] && anchor===me.cells[0]
    let y=cy+(anchor.y-g.radius(anchor.mass))*zoom-(me.haste?69:27)-(crown?22:0)
    if (anchor===shooter && aimUp) y-=26
    if (!platform.reduced) y-=(.75-e.life)*14
    if (shown && Math.abs(x-lastX)<150 && Math.abs(y-lastY)<22) y=lastY-22
    if (y<top+94 || y>h-15) continue
    ctx.globalAlpha=Math.min(e.life*2.6,1)
    text(e.label,x,y,compact?14:17,e.kind==='eject'?coral:mint,185,'center',700,4)
    lastX=x; lastY=y; shown++
  }
  ctx.globalAlpha=1
  let tagCount=0
  for (let i=-1;i<order.length;i++) {
    const a=i===-1?me:order[i]
    if(i>=0 && a===me) continue
    if (!a.haste || !a.cells.length || !visible(a,0)) continue
    const c=a.cells[0]
    const margin=compact?116:158
    const x=Math.max(margin,Math.min(w-margin,cx+c.x*zoom))
    const y=cy+(c.y-g.radius(c.mass))*zoom-(a===order[0]?54:33)-(c===shooter && aimUp?26:0)
    if (y<top+82 || y>h-30) continue
    if (a!==me) {
      if (y<top+119 || y>h-165) continue
      if (!compact && y<top+418 && (x+margin>w-270 || x-margin<176)) continue
      if (Math.abs(y-camera.y)<g.radius(me.mass)*zoom+30 && Math.abs(x-camera.x)<margin+g.radius(me.mass)*zoom) continue
      let overlaps=false
      for(let k=0;k<tagCount;k++) {
        if(Math.abs(tagYs[k]-y)<38 && Math.abs(tagXs[k]-x)<margin*2) {overlaps=true;break}
      }
      if(overlaps) continue
    }
    tagXs[tagCount]=x;tagYs[tagCount++]=y
    ctx.globalAlpha=Math.min(1,a.haste*4)
    p.modelTag(a.skin,x,y,compact?24:32,a.haste/4)
    ctx.globalAlpha=1
  }

  const y=top+(compact?36:49)
  const sec=Math.ceil(g.time)
  const clockW=compact?Math.min(144,w*.266):Math.min(w*.205,300)
  glass(w/2,y,clockW,compact?48:70)
  text(clock(Math.floor(sec/60))+':'+clock(sec%60),w/2,y-6,compact?20:34,sec<=10?coral:white)
  const start=w/2-clockW*.4, end=w/2+clockW*.4
  const barY=y+(compact?13:22)
  line([start,barY,end,barY],compact?4:6,'#354963')
  line([start,barY,start+(end-start)*g.time/g.duration,barY],compact?4:6,sec<=10?coral:mint)
  const pad=w<360?25:33
  button('pause','暂停',w-pad,y,41,41,panel,'pause')
  button('sound',s.soundLabel,w-pad-48,y,41,41,panel,s.soundIcon)
  const status=s.tip || (me.shield?'保护中 '+Math.ceil(me.shield)+'s':me.haste?'极速 '+Math.ceil(me.haste)+'s':'')
  if (compact) {
    const stat=Math.min(120,w*.31),sx=stat/2+10
    glass(sx,y,stat,50)
    token(sx-stat*.28,y-8,9)
    text(Math.round(me.mass),sx+10,y-9,17,white,stat*.56)
    text('第 '+g.rank+' / '+order.length+' 名',sx,y+11,12,muted,stat-9)
  } else {
    const brandW=w>1160?351:192
    box(15+brandW/2,y,brandW,49,16,'#05142be6',1,'#46779c')
    image('orbit',106,y,177,37)
    if(w>1160) text('T O K E N   A R E N A',220,y,13,muted,153,'left')
    const rail=top+94
    worldMap.radar(p,g,92,rail+70,68)
    glass(98,rail+176,154,48)
    token(41,rail+176,7)
    text(Math.round(me.mass),82,rail+175,21,white,59)
    text(clock(g.rank)+' / '+order.length,140,rail+175,13,muted,53)
    const x=w-143
    glass(x,rail+111,248,222)
    p.icon('trophy',x-94,rail+20,19,muted)
    text('实时排名',x-73,rail+20,15,white,120,'left')
    text('TOKEN',x+102,rail+20,12,muted,66,'right')
    line([x-109,rail+39,x+109,rail+39])
    for(let i=0;i<Math.min(5,order.length);i++) {
      const a=order[i]
      const py=rail+59+i*35
      if (a===me) glass(x,py,230,32,mint,true,10)
      text(clock(i+1),x-95,py,14,muted)
      ball(a.skin,x-63,py,12)
      text(a===me?'我':a.name,x-38,py,14,white,82,'left')
      token(x+56,py,6)
      text(Math.round(a.mass),x+102,py,14,white,37,'right')
    }
  }
  if (compact && h-top>570) worldMap.radar(p,g,49,top+115,35)
  if (status) {
    const warn=Boolean(s.tip)
    const sy=compact?top+82:top+109
    box(w/2,sy,warn?184:108,28,12,ink,1,warn?coral:'#5ff9b5')
    text(status,w/2,sy,14,warn?coral:'#89ffbd',175)
  }
  drawSkills(p,s,platform)
}

function drawSkills(p,s,platform) {
  const {w,h,game:g}=s
  const {me}=g
  const {line,disk,white}=p
  const scale=Math.min(w/360,h/360,platform.touch?1:1.22)
  for(const [id,label,key,colorName,dx,dy,radius] of skillControls) {
    const color=p[colorName]
    const cool=id==='eject'?me.ejectWait/g.ejectInterval:0
    const locked=id==='split'?me.cells.length>=g.maxCells || !me.cells.some(c=>c.mass>=g.splitThreshold):!g.ejectSource()
    const x=w-dx*scale,y=h-dy*scale,r=radius*scale
    const held=id==='eject' && s.ejectPointer!==null
    const active=p.frame.hover===id || held
    p.hit(id,label+(platform.touch?'':' '+key),x,y,r*2,r*2)
    const ctx=p.ctx
    p.skillFace(id,x,y,r,color,active,locked)
    if(cool>0) {
      ctx.beginPath()
      ctx.arc(x,y,r-3,-Math.PI/2,Math.PI*(1.5-2*cool))
      p.path(null,white,2)
    }
  }
  if (platform.touch) {
    const {x,y,dx,dy}=s.stick || {x:70,y:h-82,dx:0,dy:0}
    disk(x,y,48,'#0e203bae','#7595b9',1.5)
    for (const sign of [-1,1]) {
      line([x+35*sign,y-5,x+40*sign,y,x+35*sign,y+5],2,'#bad9ff92')
      line([x-5,y+35*sign,x,y+40*sign,x+5,y+35*sign],2,'#bad9ff92')
    }
    disk(x+dx*30,y+dy*30,20,'#6486a8da',white,1.6)
  }
}
if (typeof module !== 'undefined') module.exports = drawField
