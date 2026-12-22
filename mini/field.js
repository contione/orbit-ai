const worldMap=typeof module!=='undefined'?require('./scenery'):{scenery,radar,spikes}
const tagXs=[],tagYs=[]
const clock=n=>('0'+n).slice(-2)
const skillControls=[
  ['split','分裂','E','violet',55,63,38],
  ['eject','吐出','Q','coral',139,90,32]
]

function largestCell(a) {
  let largest=a.cells[0]
  for (const c of a.cells) if (c.mass>largest.mass) largest=c
  return largest
}

function drawAim(p,angle,x,y,r,scale,ready,primary=true) {
  const {ctx,mint}=p
  const color=ready?mint:'#9fb0c4'
  const ring=r+6.5, span=Math.min(.48,14*scale/ring)
  ctx.save()
  if (!primary) ctx.globalAlpha=.56
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.beginPath()
  ctx.arc(0,0,ring,-span,span)
  p.path(null,'#070c1680',3.6*scale)
  p.path(null,color,1.9*scale)
  ctx.translate(ring+4.5*scale,0)
  ctx.scale(scale,scale)
  ctx.beginPath()
  ctx.moveTo(0,-5.4)
  ctx.quadraticCurveTo(3.2,-3.8,7.4,0)
  ctx.quadraticCurveTo(3.2,3.8,0,5.4)
  ctx.quadraticCurveTo(1.6,0,0,-5.4)
  ctx.closePath()
  p.path(ready?'#e2fffc':color,'#070c1690',1.6)
  ctx.restore()
}

function updateCamera(s,reduced,compact) {
  const {w,h,top,game:g}=s
  const {me}=g,height=h-top
  let left=0,right=0,above=0,below=0
  for (const c of me.cells) {
    const r=g.radius(c.mass),dx=c.x-me.x,dy=c.y-me.y
    left=Math.max(left,r-dx)
    right=Math.max(right,r+dx)
    above=Math.max(above,r-dy)
    below=Math.max(below,r+dy)
  }
  // Base the view on the same bounded radius as collisions. Extra mass at the
  // limit must never make the ball shrink on screen.
  const base=Math.min(1.55,Math.max(.72,Math.min(w/840,height/550)))
  const radius=g.radius(Math.max(45,me.mass))
  const solo=Math.max(1.1*Math.max(w,height)/g.size,base*Math.pow(g.radius(45)/radius,.52))
  const spanX=left+right,spanY=above+below
  const spread=Math.min(1,Math.max(0,Math.max(spanX,spanY)/(2*radius)-1))
  const headroom=Math.max(height*.1,Math.min(height*.24,me.cells.length>1?96:64))
  const floor=height*.1
  const available=height-headroom-floor
  const target=Math.min(solo/(1+.2*spread),w*.78/spanX,available*.825/spanY)
  if(s.camera?.game!==g || w!==s.camera.w || h!==s.camera.h || top!==s.camera.top) {
    s.camera={game:g,w,h,top,zoom:target,time:g.time,radii:new WeakMap(),angles:new WeakMap(),
      focusX:me.x,focusY:me.y}
  }
  const camera=s.camera
  const elapsed=Math.max(0,camera.time-g.time)
  const rate=target<camera.zoom?10:3.5
  const eased=camera.zoom+(target-camera.zoom)*(reduced?1:1-Math.exp(-rate*elapsed))
  // Leave room for arrows even on the first frame of a rapid chain of splits.
  camera.zoom=Math.min(eased,w*.9/spanX,available/spanY)
  camera.time=g.time
  const zoom=camera.zoom
  const follow=reduced?1:1-Math.exp(-16*elapsed)
  camera.focusX+=(me.x-camera.focusX)*follow
  camera.focusY+=(me.y-camera.focusY)*follow
  // Keep the actual pilot origin for aiming, even while following a new
  // center of mass. Push away from walls only as far as the group allows.
  function project(position,focus,viewport,limit,before,after,start,end) {
    const pull=gap=>Math.max(0,1-2*gap*zoom/viewport)**2
    const inset=viewport*limit*(pull(g.size-focus)-pull(focus))
    const center=viewport/2+inset+(position-focus)*zoom
    return Math.max(start+before*zoom,Math.min(viewport-end-after*zoom,center))
  }
  camera.x=project(me.x,camera.focusX,w,compact ? .23 : .25,left,right,w*.05,w*.05)
  const verticalLimit=height<480 ? .09 : height<640 ? .14 : .21
  camera.y=top+project(me.y,camera.focusY,height,compact?verticalLimit:.24,above,below,headroom,floor)
  return elapsed
}

function drawField(p,s,platform) {
  const {ctx,white,mint,coral,muted,box,image,ball,disk,line,text,token}=p
  const {w,h,top,game:g}=s
  const {me,order}=g
  const t=platform.reduced?0:s.t
  const compact=w<920 || h-top<610
  const elapsed=updateCamera(s,platform.reduced,compact)
  const {camera}=s,zoom=camera.zoom
  const ease=platform.reduced?1:1-Math.exp(-22*elapsed)
  const turnEase=platform.reduced?1:1-Math.exp(-26*elapsed)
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
  const ejectPlan=g.planEject(me,s.ejectMode||'aim')
  const shotByCell=new Map()
  for (const shot of ejectPlan.shots) shotByCell.set(shot.cell,shot)
  const primary=largestCell(me)
  const aimY=c=>shotByCell.get(c)?.dy ?? me.aimY
  const changedCount=camera.count!==me.cells.length
  camera.count=me.cells.length
  for (let j=order.length-1;j>=0;j--) {
    const a=order[j]
    if(a.merge>0 && a.merge<1.3 && !platform.reduced) {
      for (const c of a.cells) {
        line([a.x,a.y,c.x,c.y],7,'#4fe8fb2a')
        line([a.x,a.y,c.x,c.y],1.5,'#85fffba9')
      }
    }
  }
  const labels=[]
  function drawPilotCells(aboveSpike) {
    for (let j=order.length-1;j>=0;j--) {
      const a=order[j]
      const main=a===me?primary:largestCell(a)
      for (const c of a.cells) {
        if ((c.mass>=g.spikeThreshold)!==aboveSpike) continue
        let r=g.radius(c.mass)
        if (a===me && !platform.reduced) {
          // Ease small changes only. Splits and merges need their new outline immediately.
          const prev=camera.radii.get(c)
          if (!changedCount && prev && Math.abs(prev-r)<r*.25) r=prev+(r-prev)*ease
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
        if (c===ejectPlan.receiver) disk(c.x,c.y,r+8/zoom,null,'#72ffcf',2.5/zoom)
        if (c===main) labels.push({a,c,r,top1:j===0})
        else if (a===me && me.cells.length===2 && r*zoom>40 && Math.abs(c.x-main.x)*zoom>96) {
          labels.push({a,c,r,massOnly:true})
        }
      }
    }
  }
  // Small cells can hide under spikes; cells big enough to burst render above them.
  drawPilotCells(false)
  worldMap.spikes(p,g,visible,zoom,platform.reduced)
  drawPilotCells(true)
  ctx.restore()
  // Keep labels clear of siblings in the same column as the marked cell.
  function labelEdge(c,side,halfWidth) {
    let edge=side*c.y+(camera.radii.get(c) || g.radius(c.mass))
    for (const other of me.cells) {
      if (other===c) continue
      const r=camera.radii.get(other) || g.radius(other.mass)
      if (Math.abs(other.x-c.x)<r+halfWidth/zoom) edge=Math.max(edge,side*other.y+r)
    }
    return cy+side*edge*zoom
  }
  // Render crowns, names and mass tags in 1:1 screen space so text is never scaled blurry.
  for (const {a,c,r,top1,massOnly} of labels) {
    const sx=Math.round(cx+c.x*zoom), sy=Math.round(cy+c.y*zoom), sr=r*zoom
    const direction=a===me?aimY(c):0
    const upper=a===me?labelEdge(c,-1,16):sy-sr
    const lower=a===me?labelEdge(c,1,massOnly?36:60):sy+sr
    if (top1) p.crown(sx,Math.round(upper-12-(direction<-.52?24:0)),Math.max(22,Math.min(32,sr*.55)),Math.max(16,Math.min(24,sr*.4)))
    const label=a.name+(a===me?' (我)':'')
    const fs=compact?13:15
    const ly=Math.round(lower+fs+4+(direction>.52?22:0))
    if (!massOnly) text(label,sx,ly,fs,a===me?mint:white,146,'center',700,3.2)
    if (a.cells.length===1 || sr>40) {
      const pop=compact?10:11.5
      const cyLabel=Math.round(ly+fs+5)
      box(sx,cyLabel,compact?60:72,pop+6,9,'#0a111ed4',1,'#ffffff26')
      text(Math.round(c.mass)+' Token',sx,cyLabel,pop,white,compact?52:64,'center',600)
    }
  }
  // Show smooth directional arrows on every split cell, emphasizing active eject sources.
  const crowded=me.cells.length>2
  for (const cell of me.cells) {
    const shot=shotByCell.get(cell)
    const dx=shot?shot.dx:me.aimX, dy=shot?shot.dy:me.aimY
    const targetAngle=Math.atan2(dy,dx)
    let angle=camera.angles.get(cell)
    if (angle===undefined || turnEase>=1) angle=targetAngle
    else {
      let diff=targetAngle-angle
      while (diff>Math.PI) diff-=Math.PI*2
      while (diff<-Math.PI) diff+=Math.PI*2
      angle+=diff*turnEase
    }
    camera.angles.set(cell,angle)
    const r=camera.radii.get(cell) || g.radius(cell.mass)
    const isShooter=Boolean(shot)
    const scale=crowded?(isShooter?.78:.64):(compact?1:1.17)*(isShooter?1:.84)
    drawAim(p,angle,cx+cell.x*zoom,cy+cell.y*zoom,r*zoom,scale,cell.mass>=32,isShooter)
  }
  let lastX,lastY
  for(let i=g.feedback.length-1,shown=0;i>=0 && shown<2;i--) {
    const e=g.feedback[i]
    const anchor=me.cells.includes(e.cell)?e.cell:primary
    if (!anchor) break
    const half=e.label.length<=10?52:92
    const x=Math.max(half,Math.min(w-half,cx+anchor.x*zoom))
    const nearPrimary=Math.abs(x-(cx+primary.x*zoom))<half+16
    const crown=me===order[0] && nearPrimary
    let y=labelEdge(anchor,-1,half)-(me.haste?69:27)-(crown?22:0)
    if (aimY(anchor)<-.52) y-=26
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
    const c=largestCell(a)
    const margin=compact?116:158
    const x=Math.max(margin,Math.min(w-margin,cx+c.x*zoom))
    const upper=a===me?labelEdge(c,-1,margin):cy+(c.y-g.radius(c.mass))*zoom
    const y=upper-(a===order[0]?54:33)-(a===me && aimY(c)<-.52?26:0)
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

  const hud=(x,y,w,h,r=14)=>box(x,y,w,h,r,'#0c121dd4',1,'#ffffff24')
  const y=top+(compact?35:44)
  const sec=Math.ceil(g.time)
  const clockW=compact?Math.min(132,w*.255):178
  hud(w/2,y,clockW,compact?42:50,15)
  text(clock(Math.floor(sec/60))+':'+clock(sec%60),w/2,y-4,compact?19:26,sec<=10?coral:white,clockW-16,'center',700)
  const start=w/2-clockW*.34, end=w/2+clockW*.34
  const barY=y+(compact?12:15)
  line([start,barY,end,barY],2.6,'#ffffff22')
  line([start,barY,start+(end-start)*g.time/g.duration,barY],2.6,sec<=10?coral:mint)
  const pad=w<360?25:33
  hud(w-pad-23,y,90,42,16)
  line([w-pad-23,y-9,w-pad-23,y+9],1,'#ffffff26')
  function control(id,label,x,symbol) {
    p.hit(id,label,x,y,44,44)
    p.icon(symbol,x,y,21,p.frame.hover===id?mint:white)
  }
  control('pause','暂停',w-pad,'pause')
  control('sound',s.soundLabel,w-pad-46,s.soundIcon)
  const status=s.tip || (me.shield?'保护中 '+Math.ceil(me.shield)+'s':me.haste?'极速 '+Math.ceil(me.haste)+'s':me.cells.length>1 && me.merge>0?'合体 '+Math.ceil(me.merge)+'s':'')
  if (compact) {
    const stat=Math.min(120,w*.31),sx=stat/2+10
    hud(sx,y,stat,46)
    token(sx-stat*.25,y-8,7)
    text(Math.round(me.mass),sx+10,y-9,17,white,stat*.56)
    text('第 '+g.rank+' / '+order.length+' 名',sx,y+11,12,muted,stat-9)
    // Compact leaderboard in the top-right corner, matching mobile arena layouts.
    const rows=h-top<430?4:5
    const showSelf=g.rank>rows
    const rowH=21, headH=20
    const boardW=Math.min(170,Math.max(134,w*.36))
    const boardH=headH+(rows+(showSelf?1:0))*rowH+8
    const bx=w-boardW/2-10, by=y+28
    if (by+boardH<h-116) {
      box(bx,by+boardH/2,boardW,boardH,12,'#0c121dc0',1,'#ffffff1e')
      text('排行榜',bx-boardW/2+10,by+11,11,muted,64,'left',700)
      text('TOKEN',bx+boardW/2-10,by+11,10,muted,48,'right',600)
      line([bx-boardW/2+8,by+headH,bx+boardW/2-8,by+headH],1,'#ffffff16')
      const drawCompactRow=(a,rankNum,py)=>{
        if (a===me) box(bx,py,boardW-10,rowH-2,6,'#43f7fa20',0)
        const rx=bx-boardW/2+17
        if (rankNum===1) {
          disk(rx,py,7.5,'#facc1528','#facc15',1)
          text('1',rx,py,10,'#fde047',14,'center',800)
        } else if (rankNum===2) {
          disk(rx,py,7.5,'#cbd5e128','#cbd5e1',1)
          text('2',rx,py,10,'#e2e8f0',14,'center',800)
        } else if (rankNum===3) {
          disk(rx,py,7.5,'#d9770628','#f59e0b',1)
          text('3',rx,py,10,'#fbbf24',14,'center',800)
        } else {
          text(String(rankNum),rx,py,10.5,a===me?mint:muted,20,'center',700)
        }
        text(a===me?'我':a.name,bx-boardW/2+30,py,11.5,a===me?mint:white,boardW-74,'left',a===me?700:600)
        text(Math.round(a.mass),bx+boardW/2-9,py,11.5,a===me?mint:white,38,'right',700)
      }
      for (let i=0;i<Math.min(rows,order.length);i++) {
        drawCompactRow(order[i],i+1,by+headH+12+i*rowH)
      }
      if (showSelf) {
        const py=by+headH+12+rows*rowH
        line([bx-boardW/2+8,py-11,bx+boardW/2-8,py-11],1,'#ffffff16')
        drawCompactRow(me,g.rank,py)
      }
    }
  } else {
    const brandW=w>1160?351:192
    hud(15+brandW/2,y,brandW,48)
    p.brand(106,y,177,37)
    if(w>1160) text('T O K E N   A R E N A',220,y,13,muted,153,'left')
    const rail=top+84
    worldMap.radar(p,g,92,rail+70,68,camera)
    hud(98,rail+176,154,44)
    token(41,rail+176,7)
    text(Math.round(me.mass),82,rail+175,21,white,59)
    text(clock(g.rank)+' / '+order.length,140,rail+175,13,muted,53)
    const x=w-143
    const showSelf=g.rank>5
    const boardH=showSelf?254:222
    hud(x,rail+boardH/2,248,boardH,16)
    p.icon('trophy',x-94,rail+20,18,'#facc15')
    text('实时排名',x-73,rail+20,15,white,120,'left',700)
    text('TOKEN',x+102,rail+20,11,muted,66,'right',600)
    line([x-109,rail+38,x+109,rail+38],1,'#ffffff1c')
    for(let i=0;i<Math.min(5,order.length);i++) {
      const a=order[i]
      const py=rail+58+i*35
      if (a===me) box(x,py,230,30,9,'#43f7fa20',0)
      if (i===0) {
        disk(x-95,py,10,'#facc1528','#facc15',1.2)
        text('1',x-95,py,12,'#fde047',18,'center',800)
      } else if (i===1) {
        disk(x-95,py,10,'#cbd5e128','#cbd5e1',1.2)
        text('2',x-95,py,12,'#e2e8f0',18,'center',800)
      } else if (i===2) {
        disk(x-95,py,10,'#d9770628','#f59e0b',1.2)
        text('3',x-95,py,12,'#fbbf24',18,'center',800)
      } else {
        text(String(i+1),x-95,py,13,muted)
      }
      ball(a.skin,x-64,py,11.5)
      text(a===me?'我':a.name,x-41,py,14,a===me?mint:white,88,'left',a===me?700:600)
      text(Math.round(a.mass),x+102,py,14,a===me?mint:white,50,'right',700)
    }
    if (showSelf) {
      const py=rail+234
      line([x-109,py-18,x+109,py-18],1,'#ffffff18')
      box(x,py,230,28,9,'#43f7fa1c',0)
      text(String(g.rank),x-95,py,13,mint,24,'center',700)
      ball(me.skin,x-64,py,11)
      text('我',x-41,py,14,mint,88,'left',700)
      text(Math.round(me.mass),x+102,py,14,mint,50,'right',700)
    }
  }
  if (compact && h-top>570) worldMap.radar(p,g,49,top+115,35,camera)
  if (status) {
    const warn=Boolean(s.tip)
    const sy=y+(compact?43:49)
    const tint=warn?coral:'#88f9d0'
    const sw=warn?Math.min(184,w*.56):102
    box(w/2,sy,sw,26,13,'#091627ed',1,tint+'50')
    text(status,w/2,sy,13,tint,sw-12)
  }
  drawSkills(p,s,platform,ejectPlan)
}

function drawSkills(p,s,platform,ejectPlan) {
  const {w,h,game:g}=s
  const {me}=g
  const {line,disk,white}=p
  const canEject=ejectPlan.shots.some(shot=>shot.cell.mass>=32)
  const scale=Math.min(w/360,h/360,platform.touch?1:1.22)
  for(const [id,label,key,colorName,dx,dy,radius] of skillControls) {
    const color=p[colorName]
    const cool=id==='eject'?me.ejectWait/g.ejectInterval:0
    const locked=id==='split'?me.cells.length>=g.maxCells || !me.cells.some(c=>c.mass>=g.splitThreshold):!canEject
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
    disk(x,y,48,'#0a0f188c','#ffffff26',1.4)
    disk(x+dx*30,y+dy*30,20,s.stick?'#ffffff':'#ffffffdc','#0a0f1838',1.2)
  }
}
if (typeof module !== 'undefined') module.exports = drawField
