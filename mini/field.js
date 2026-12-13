function drawField(p,s,platform) {
  const {ctx,ink,white,mint,coral,muted,panel,box,button,image,ball,disk,line,text,token,glass}=p
  const {w,h,top,game:g}=s
  const {me,size,order}=g
  const t=platform.reduced?0:s.t
  const compact=w<920 || h-top<610
  const zoom=Math.min(1.6,Math.max(.68,Math.min(w/845,(h-top)/560)))*Math.pow(100/Math.max(100,me.mass),.24)
  const cx=w/2-me.x*zoom, cy=(h+top)/2-me.y*zoom
  p.sky(w,h,t)
  ctx.save()
  ctx.translate(cx,cy);ctx.scale(zoom,zoom)
  box(size/2,size/2,size,size,0,null,7,'#5d87fc')
  const visible=(q,r)=>Math.abs(q.x-me.x)<w/2/zoom+r && Math.abs(q.y-me.y)<h/2/zoom+r
  for (let i=g.food.length-1;i>=0;i--) {
    const f=g.food[i]
    if(!visible(f,27)) continue
    if (f.kind==='token') token(f.x,f.y,Math.min(12,Math.max(6,4.5/zoom)),f.kind,f.color)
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
      if (a.shield) disk(c.x,c.y,r+5,null,'#6cabffe0',1.4/zoom)
      else if (threat) disk(c.x,c.y,r+4,null,'#ff7658',2/zoom)
      ball(a.skin,c.x,c.y,r,a===me?'mint':threat?'rose':j%2?'blue':'violet')
      if (j===0) image('crown',c.x,c.y-r-9,27,20)
      const label=(a===me?'我 · ':'')+a.name+'  '+Math.round(c.mass)
      text(label,c.x,c.y+r+15/zoom,Math.max(12/zoom,11),a===me?mint:white,150/zoom,'center',600,3/zoom)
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
      if (Math.abs(y-(h+top)/2)<g.radius(me.mass)*zoom+30 && Math.abs(x-w/2)<margin+g.radius(me.mass)*zoom) continue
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
    image('orbit',106,y,177,37)
    if(w>1160) text('T O K E N   A R E N A',220,y,13,muted,153,'left')
    const left=92, rail=top+103
    glass(left,rail+157,148,314)
    ball(me.skin,left,rail+61,43,'mint')
    text(me.name,left,rail+126,17,white,126)
    line([36,rail+150,148,rail+150])
    text('T O K E N',40,rail+175,12,muted,107,'left')
    token(49,rail+209,10)
    text(Math.round(me.mass),68,rail+207,28,white,78,'left')
    line([36,rail+232,148,rail+232])
    text('R A N K',40,rail+253,12,muted,107,'left')
    text(clock(g.rank)+' / '+order.length,40,rail+283,23,white,110,'left')
    const x=w-143
    glass(x,rail+147,248,294)
    text('T O K E N   R A N K',x-100,rail+25,14,white,180,'left')
    line([x-122,rail+48,x+122,rail+48])
    order.slice(0,5).forEach((a,i)=>{
      const py=rail+74+i*47
      if (a===me) glass(x,py,230,42,mint,true,10)
      else if (i>0) line([x-107,py-23,x+107,py-23],.75,'#2a3956')
      text(clock(i+1),x-95,py,14,muted)
      ball(a.skin,x-63,py,15)
      text(a===me?'我':a.name,x-38,py,14,white,82,'left')
      token(x+56,py,6)
      text(Math.round(a.mass),x+102,py,14,white,37,'right')
    })
    glass(79,h-80,116,116)
    for (const a of order) disk(28+104*a.x/size,h-132+104*a.y/size,2.8,a.skin.color,'#b8d1ff',.7)
    disk(28+104*me.x/size,h-132+104*me.y/size,5,mint,white,1.5)
  }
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
  const {text,icon,glass,line,box,disk,white,mint,violet,coral,muted}=p
  const mobile=platform.touch || w<850 || h<580
  const step=mobile?Math.min(84,w*.241):Math.min(290,(w-315)/3)
  const height=mobile?60:74
  const buttonW=step-(mobile?8:18)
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
    const active=p.frame.hover===id || id==='dash' || info==='连吐中'
    p.hit(id,label+(platform.touch?'':' '+key),x,y,buttonW,height)
    glass(x,y,buttonW,height,locked?'#53617e':color,active&&!locked,16)
    const tx=mobile?x:x+18
    icon(id,mobile?x-16:x-buttonW*.31,mobile?y-9:y,mobile?19:36,locked?muted:color)
    text(label,mobile?x+11:tx,y-10,mobile?15:22,white,buttonW*.56)
    text(info,tx,y+12,mobile?11.5:14,locked?muted:color,buttonW-6)
    if(cool>0) {
      const span=buttonW-30
      line([x-span/2,y+height/2-5,x+span/2,y+height/2-5],2,'#425270')
      line([x-span/2,y+height/2-5,x+span*(.5-cool),y+height/2-5],2,color)
    }
    if(!mobile) {
      box(x,y+61,key==='Space'?68:32,26,6,p.panel,1,p.border)
      text(key,x,y+61,14)
    }
  })
  if (platform.touch) {
    const {x,y,dx,dy}=s.stick || {x:70,y:h-82,dx:0,dy:0}
    disk(x,y,44,'#0e203bd9','#6180b3',1.5)
    disk(x+dx*30,y+dy*30,20,'#18617ee3',mint,2)
  }
}
if (typeof module !== 'undefined') module.exports = drawField
