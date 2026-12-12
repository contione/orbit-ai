function drawField(p,s,platform) {
  const {ctx,ink,yellow,purple,white,grid,box,button,image,ball,disk,line,text,token}=p
  const {w,h,top,t,game:g}=s
  const {me,size,order}=g
  const small=w<690 || h<480
  const zoom=Math.min(1.32,Math.max(.58,Math.min(w/970,h/660)))*Math.pow(100/Math.max(100,me.mass),.24)
  const cx=w/2-me.x*zoom, cy=(h+top)/2-me.y*zoom
  grid(w,h,40*zoom,cx,cy)
  ctx.save()
  ctx.translate(cx,cy);ctx.scale(zoom,zoom)
  box(size/2,size/2,size,size,0,null,9)
  const visible=(q,r)=>Math.abs(q.x-me.x)<w/2/zoom+r && Math.abs(q.y-me.y)<h/2/zoom+r
  for(let i=g.food.length-1;i>=0;i--) {
    const f=g.food[i]
    if(!visible(f,25)) continue
    if (f.kind==='token') token(f.x,f.y,Math.min(14,Math.max(8,6.4/zoom)),f.kind,f.color)
    else {
      const r=f.owner?15:17
      if (f.owner && f.age<.52) {
        line([f.x-f.vx*.09,f.y-f.vy*.09,f.x,f.y],9,'#ff8b454f')
        line([f.x-f.vx*.065,f.y-f.vy*.065,f.x,f.y],3,'#ff6f27')
      }
      token(f.x,f.y+Math.sin(t*4)*1.6,r,f.kind)
      if (f.owner || f.kind==='gold') text(f.owner?'10':'20',f.x,f.y+23,12,ink,40,'center',800,3)
    }
  }
  for (let j=order.length-1;j>=0;j--) {
    const a=order[j]
    for(const c of a.cells) {
      const r=g.radius(c.mass)
      if (!visible(c,r+50)) continue
      if (a.boost || a.haste) {
        ctx.save()
        ctx.translate(c.x,c.y)
        ctx.rotate(Math.atan2(a.aimY,a.aimX))
        const reach=a.boost?3.8:2.4
        for (let k=-2;k<=2;k++) {
          const length=r*(reach-.44*Math.abs(k)+Math.sin(t*33+k*2)*.25)
          const y=k*r*.37
          ctx.globalAlpha=.25
          line([-length,y,-r*.2,y],r*.27,a.skin.color)
          ctx.globalAlpha=.88
          line([-length*.92,y,-r*.2,y],r*.085,k%2?white:a.skin.color)
        }
        ctx.restore()
        if (a===me && a.boost) {
          ctx.globalAlpha=Math.min(.6,a.boost*2)
          disk(c.x,c.y,r+90,null,a.skin.color,2)
          ctx.globalAlpha=1
        }
      }
      if (a.shield>0) disk(c.x,c.y,r+8,'#ffffffaa','#4a93ff',3)
      else if (a!==me && me.cells.some(cell=>cell.mass*1.2<=c.mass)) {
        disk(c.x,c.y,r+4,'#ff726044','#ec412f',3)
      }
      if (a===me) disk(c.x,c.y,r+4,yellow,ink,2)
      ball(a.skin,c.x,c.y,r)
      if (j===0) image('crown',c.x,c.y-r-12,37,28)
      const fs=Math.max(14,12/zoom)
      const label=(a===me?'我 · ':'')+a.name+'  '+Math.round(c.mass)
      text(label,c.x,c.y+r+fs,fs,ink,164,'center',800,4)
    }
  }
  ctx.restore()
  const anchor=me.cells[0]
  if (anchor) {
    const center=Math.max(100,Math.min(w-100,cx+anchor.x*zoom))
    const baseline=cy+(anchor.y-g.radius(anchor.mass))*zoom-(me.burstLabel?64:27)-(me===order[0]?23:0)
    const recent=g.feedback.slice(-3).reverse()
    recent.forEach((e,index)=>{
      const py=baseline-index*22-(.75-e.life)*10
      if (py<top+94) return
      ctx.globalAlpha=Math.min(e.life*2.6,1)
      text(e.label,center,py,small?13:16,e.kind==='eject'?'#c83c06':'#13232b',190,'center',900,4)
    })
    ctx.globalAlpha=1
  }
  // The model stays legible at high mass and on narrow viewports. One per pilot.
  const tags=[]
  for (const a of [me,...order.filter(a=>a!==me)]) {
    if (!a.burstLabel || !a.cells.length || !visible(a,20)) continue
    const c=a.cells[0]
    const margin=small?131:168
    const x=Math.max(margin,Math.min(w-margin,cx+c.x*zoom))
    const tagY=cy+(c.y-g.radius(c.mass))*zoom-(a===order[0]?51:29)
    if (tagY<top+89 || tagY>h-30) continue
    if (a!==me) {
      if ((me.shield || me.haste || s.tip) && tagY<top+121 && Math.abs(x-w/2)<margin+84) continue
      if (!small && tagY<top+315 && x+margin>w-220) continue
      if (tagY>h-(platform.touch?191:95) && x+margin>w-(small?252:394)) continue
    }
    if (a!==me && (Math.abs(tagY-(h+top)/2)<g.radius(me.mass)*zoom+28 && Math.abs(x-w/2)<margin+g.radius(me.mass)*zoom ||
      tags.some(tag=>Math.abs(tag.y-tagY)<35 && Math.abs(tag.x-x)<margin*2))) continue
    tags.push({x,y:tagY})
    ctx.globalAlpha=Math.min(1,a.burstLabel*4)
    p.modelTag(a.skin,x,tagY,small?23:30,a.haste?a.haste/4:a.boost/.6)
    ctx.globalAlpha=1
  }
  const y=top+39
  const sec=Math.ceil(g.time)
  const clock=n=>('0'+n).slice(-2)
  const clockW=small?92:138
  box(w/2+1,y+3,clockW,51,16,ink,3)
  box(w/2,y,clockW,51,16,sec<=10?'#ff8a78':yellow,3)
  text(clock(Math.floor(sec/60))+':'+clock(sec%60),w/2,y-4,small?21:26)
  const start=w/2-clockW*.34, end=w/2+clockW*.34
  line([start,y+14,end,y+14],4,'#00000033')
  line([start,y+14,start+(end-start)*g.time/120,y+14],4)
  const stat=small?Math.min(114,w/2-67):174
  const sx=stat/2+12
  box(sx+1,y+6,stat,56,15,ink,2.5)
  box(sx,y+3,stat,56,15,white,2.5)
  token(small?32:38,y-7,small?12:14,'gold')
  text(Math.round(me.mass)+(small?'':' Token'),small?48:59,y-7,small?18:20,ink,stat-(small?42:57),'left')
  text('第 '+g.rank+' / '+order.length+' 名',sx,y+15,small?12:14,'#49405a',stat-10)
  button('pause','暂停',w-35,y,42,42,white,'pause')
  if (w>=380) button('sound',s.sound?'关闭音效':'开启音效',w-88,y,42,42,white,s.sound?'sound':'muted')
  if (!small) {
    const x=w-118
    box(x+2,y+153,194,213,16,ink,2.5)
    box(x,y+150,194,213,16,'#fffffffa',2.5)
    image('crown',x-61,y+70,29,22)
    text('Token 榜',x+6,y+70,19)
    line([x-79,y+90,x+79,y+90],2)
    order.slice(0,5).forEach((a,i)=>{
      const py=y+110+i*31
      if (a===me) box(x,py,177,28,9,'#fff2a8',0)
      text(i+1,x-77,py,12,'#776e88')
      ball(a.skin,x-55,py,11)
      text(a===me?'我':a.name,x-37,py,14,ink,76,'left')
      text(Math.round(a.mass),x+80,py,14,ink,38,'right')
    })
    box(80,h-80,116,116,12,'#ffffffd9',2)
    for (const a of order) disk(28+104*a.x/size,h-132+104*a.y/size,2.8,a.skin.color,ink,1)
    disk(28+104*me.x/size,h-132+104*me.y/size,5,yellow,ink,2)
    if (!platform.touch && w>980) text('WASD / 鼠标移动',w/2,h-38,16,ink,230,'center',900,5)
  }
  const actionY=h-(platform.touch?81:57)
  const gap=small?81:128
  const right=w-(small?54:82)
  const stack=small && w<440
  const ex=stack?right:right-2*gap, ey=stack?actionY-66:actionY
  const dashX=right-gap
  const dashLabel=me.boost?'冲刺中':me.cooldown?Math.max(.1,me.cooldown).toFixed(1)+'s':'加速'
  const splitLabel=me.merge?Math.ceil(me.merge)+'s 合体':'分裂'
  function skill(id,label,key,x,y,color,progress,locked) {
    const bw=gap-10, bh=55
    const disabled=locked || progress>0
    const bg=disabled?'#e8e6f0':color
    const hover=p.frame.hover===id && !disabled
    const dy=y-(hover?2:0)
    p.hit(id,label+(platform.touch?'':' '+key),x,y,bw,bh)
    box(x+1,y+4,bw,bh,17,ink,2.6)
    box(x,dy,bw,bh,17,bg,2.6)
    if (small || platform.touch) {
      p.icon(id,x,dy-10,20)
      text(label,x,dy+9,14,ink,bw-10)
    } else {
      p.icon(id,x-38,dy-1,21)
      text(label,x+(key==='Space'||progress?8:-3),dy-(key==='Space' && !progress?6:1),16,ink,progress?72:42)
      if (!progress) {
        if(key==='Space') text('SPACE',x+7,dy+15,10)
        else {
          box(x+34,dy-1,26,25,6,white,1.8)
          text(key,x+34,dy-1,14)
        }
      }
    }
    if(progress>0) {
      const span=bw-28
      line([x-span/2,dy+21,x+span/2,dy+21],3,'#c8c2db')
      line([x-span/2,dy+21,x+span*(.5-progress),dy+21],3,'#7650c5')
    }
  }
  skill('dash',dashLabel,'Space',dashX,actionY,me.boost?'#83f2cc':yellow,me.boost?0:me.cooldown/4,false)
  skill('split',splitLabel,'E',right,actionY,purple,me.merge/6,me.mass<80)
  skill('eject','吐出','Q',ex,ey,'#ff9d72',me.ejectWait/.32,!me.cells.some(c=>c.mass>=32))
  if (me.shield || me.haste || s.tip) {
    const str=s.tip || (me.shield?'保护中 '+Math.ceil(me.shield)+'s':'极速 '+Math.ceil(me.haste)+'s')
    const sw=s.tip?166:105
    box(w/2,top+88,sw,27,13,s.tip?'#fff3b1':me.shield?'#d5efff':'#ebdcff',1.8)
    text(str,w/2,top+88,14,ink,sw-10)
  }
  if (platform.touch) {
    const {x,y,dx,dy}=s.stick || {x:77,y:h-91,dx:0,dy:0}
    disk(x,y,44,'#ffffff99','#0b0925a0',2.5)
    disk(x+dx*30,y+dy*30,19,'#c284ffda')
  }
}

if (typeof module !== 'undefined') module.exports = drawField
