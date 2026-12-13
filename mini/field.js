const worldMap=typeof module!=='undefined'?require('./scenery'):{scenery,radar}

function drawField(p,s,platform) {
  const {ctx,ink,white,mint,coral,muted,panel,box,button,image,ball,disk,line,text,token,glass}=p
  const {w,h,top,game:g}=s
  const {me,order}=g
  const t=platform.reduced?0:s.t
  const compact=w<920 || h-top<610
  const target=Math.min(1.65,Math.max(.74,Math.min(w/840,(h-top)/550)))*Math.pow(100/Math.max(100,me.mass),.24)
  if(s.camera?.game!==g || w!==s.camera.w || h!==s.camera.h) s.camera={game:g,w,h,zoom:target,time:g.time}
  const camera=s.camera
  camera.zoom+=(target-camera.zoom)*(platform.reduced?1:1-Math.exp(-6*(camera.time-g.time)))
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
  worldMap.scenery(p,s,zoom,cx,cy,platform.reduced)
  ctx.save()
  ctx.translate(cx,cy);ctx.scale(zoom,zoom)
  const visible=(q,r)=>Math.abs(q.x*zoom+cx-w/2)<w/2+r*zoom && Math.abs(q.y*zoom+cy-h/2)<h/2+r*zoom
  for (let i=g.food.length-1;i>=0;i--) {
    const f=g.food[i]
    if(!visible(f,27)) continue
    if (f.kind==='token') token(f.x,f.y,Math.min(10,Math.max(4.3,3.8/zoom))*(.88+(i%4)*.075),f.kind,f.color)
    else {
      if (f.owner && f.age<.6) {
        line([f.x-f.vx*.13,f.y-f.vy*.13,f.x,f.y],11,'#ff876145')
        line([f.x-f.vx*.105,f.y-f.vy*.105,f.x,f.y],3,coral)
      }
      token(f.x,f.y+Math.sin(t*4)*1.6,Math.max(16,11/zoom),f.kind)
    }
  }
  for (let j=order.length-1;j>=0;j--) {
    const a=order[j]
    for (const c of a.cells) {
      const r=g.radius(c.mass)
      if (!visible(c,r+45)) continue
      if (a.boost || a.haste) {
        ctx.save()
        ctx.translate(c.x,c.y)
        ctx.rotate(Math.atan2(a.aimY,a.aimX))
        const length=r*(a.boost?4.7:2.9)
        image('trail',-length*.52,0,length,r*2.22)
        ctx.restore()
      }
      const threat=a!==me && !a.shield && me.cells.some(cell=>cell.mass*1.2<=c.mass)
      disk(c.x,c.y+r*.16,r*1.04,'#03081e70',null)
      if (a.shield) disk(c.x,c.y,r+5,null,'#6cabffe0',1.4/zoom)
      else if (threat) disk(c.x,c.y,r+4,null,'#ff7658',2/zoom)
      ball(a.skin,c.x,c.y,r,a===me?'mint':threat?'rose':a.skin.id.length%2?'blue':'violet')
      if (j===0) image('crown',c.x,c.y-r-9,27,20)
      const label=a.name+(a===me?' (我)':'')
      const fs=compact?13:16
      const ly=c.y+r+(fs+3)/zoom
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
  const anchor=me.cells[0]
  if (anchor) {
    const center=Math.max(92,Math.min(w-92,cx+anchor.x*zoom))
    const baseline=cy+(anchor.y-g.radius(anchor.mass))*zoom-(me.burstLabel?69:27)-(me===order[0]?22:0)
    g.feedback.slice(-2).reverse().forEach((e,index)=>{
      const py=baseline-index*22-(.75-e.life)*14
      if (py<top+94) return
      ctx.globalAlpha=Math.min(e.life*2.6,1)
      text(e.label,center,py,compact?14:17,e.kind==='eject'?coral:mint,185,'center',700,4)
    })
    ctx.globalAlpha=1
  }
  const tags=[]
  for (const a of [me,...order.filter(a=>a!==me)]) {
    if (!a.burstLabel || !a.cells.length || !visible(a,0)) continue
    const c=a.cells[0]
    const margin=compact?116:158
    const x=Math.max(margin,Math.min(w-margin,cx+c.x*zoom))
    const y=cy+(c.y-g.radius(c.mass))*zoom-(a===order[0]?54:33)
    if (y<top+82 || y>h-30) continue
    if (a!==me) {
      if (y<top+119 || y>h-165) continue
      if (!compact && y<top+418 && (x+margin>w-270 || x-margin<176)) continue
      if (Math.abs(y-camera.y)<g.radius(me.mass)*zoom+30 && Math.abs(x-camera.x)<margin+g.radius(me.mass)*zoom) continue
      if (tags.some(k=>Math.abs(k.y-y)<38 && Math.abs(k.x-x)<margin*2)) continue
    }
    tags.push({x,y})
    ctx.globalAlpha=Math.min(1,a.burstLabel*4)
    p.modelTag(a.skin,x,y,compact?24:32,a.haste?a.haste/4:a.boost/.6)
    ctx.globalAlpha=1
  }

  const y=top+(compact?36:49)
  const sec=Math.ceil(g.time)
  const clock=n=>('0'+n).slice(-2)
  const clockW=compact?Math.min(144,w*.266):Math.min(w*.205,300)
  glass(w/2,y,clockW,compact?48:70)
  text(clock(Math.floor(sec/60))+':'+clock(sec%60),w/2,y-6,compact?20:34,sec<=10?coral:white)
  const start=w/2-clockW*.4, end=w/2+clockW*.4
  const barY=y+(compact?13:22)
  line([start,barY,end,barY],compact?4:6,'#354963')
  line([start,barY,start+(end-start)*g.time/120,barY],compact?4:6,sec<=10?coral:mint)
  const pad=w<360?25:33
  button('pause','暂停',w-pad,y,41,41,panel,'pause')
  if (w>=330) button('sound',s.sound?'关闭音效':'开启音效',w-pad-52,y,41,41,panel,s.sound?'sound':'muted')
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
    order.slice(0,5).forEach((a,i)=>{
      const py=rail+59+i*35
      if (a===me) glass(x,py,230,32,mint,true,10)
      text(clock(i+1),x-95,py,14,muted)
      ball(a.skin,x-63,py,12)
      text(a===me?'我':a.name,x-38,py,14,white,82,'left')
      token(x+56,py,6)
      text(Math.round(a.mass),x+102,py,14,white,37,'right')
    })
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
  const {text,icon,line,box,disk,white,mint,violet,coral,muted}=p
  const mobile=platform.touch || w<850 || h<580
  const step=mobile?Math.min(84,w*.241):Math.min(128,(w-315)/3)
  const height=mobile?64:94
  const buttonW=height
  const baseline=h-(mobile?76:90)
  const right=w-(mobile?step*.5+13:0)
  const stacked=mobile && w<480
  const controls=[
    ['dash','加速','Space',mint,me.cooldown/4,me.boost?'冲刺中':me.cooldown?Math.max(.1,me.cooldown).toFixed(1)+'s':'吸附冲刺'],
    ['split','分裂','E',violet,me.merge/6,me.merge?Math.ceil(me.merge)+'s 合体':me.mass<80?'需要 80':'6 秒合体'],
    ['eject','吐出','Q',coral,me.ejectWait/.32,!me.cells.some(c=>c.mass>=32)?'需要 32':s.ejectPointer!==null?'连吐中':'长按连吐']
  ]
  controls.forEach(([id,label,key,color,cool,info],i)=>{
    const x=mobile?right-(i===0?step:i===2&&!stacked?step*2:0):w/2+(i-1)*step
    const y=baseline-(stacked&&i===2?71:0)
    const locked=info.startsWith('需要')
    const active=p.frame.hover===id || info==='连吐中'
    p.hit(id,label+(platform.touch?'':' '+key),x,y,buttonW,height)
    const tint=locked?'#657797':color
    const r=height/2
    const ctx=p.ctx
    ctx.save()
    ctx.shadowBlur=active?22:11
    ctx.shadowColor=tint+'b0'
    disk(x,y,r,p.ink,tint,2)
    ctx.restore()
    const surface=ctx.createLinearGradient(x,y-r,x,y+r)
    surface.addColorStop(0,tint+'ba')
    surface.addColorStop(.28,tint+'52')
    surface.addColorStop(.78,tint+'27')
    surface.addColorStop(1,tint+'98')
    disk(x,y,r-1,surface,null)
    icon(id,x,y-r*.32,r*.77,locked?muted:color)
    const desc=cool || locked || info==='连吐中'?info:label
    text(desc,x,y+r*.42,mobile?13:17,white,buttonW-13)
    if(cool>0) {
      ctx.beginPath()
      ctx.arc(x,y,r-3,-Math.PI/2,Math.PI*(1.5-2*cool))
      p.path(null,white,2)
    }
    if(!mobile) {
      box(x,y+67,key==='Space'?68:32,25,6,p.panel,1,p.border)
      text(key,x,y+67,14)
    }
  })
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
