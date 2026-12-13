function drawLobby(p,s,platform) {
  const {ctx,white,mint,muted,border,panel,layer,box,text,icon,image,hit,button,ball,token}=p
  const {w,h,top,skins,skin}=s
  const height=h-top
  const mobile=w<height*1.1
  const unit=mobile ? Math.min(w/390,height/720) : Math.min(w/1340,height/942)
  const t=platform.reduced?0:s.t
  const originY=top+(height-unit*(mobile?720:942))/2
  p.sky(w,h,t,true)
  const bar=mobile?54:Math.min(75,Math.max(40,62*unit))
  const bh=Math.min(43,bar*.72,w/9.5)
  box(w/2,top+bar/2,w,bar,0,'#060d23d9',0)
  p.line([0,top+bar,w,top+bar],1,'#3b598d')
  const actions=[['scores','本地战绩','trophy'],['sound',s.soundLabel,s.soundIcon],['help','玩法说明','help']]
  if(s.fullLabel) actions.unshift(['fullscreen',s.fullLabel,s.fullLabel==='退出全屏'?'exitFull':'fullscreen'])
  const logoWidth=Math.min(bar*2.74,w-30-actions.length*(bh+12))
  image('orbit',12+logoWidth/2,top+bar/2,logoWidth,logoWidth*.21)
  actions.forEach(([id,label,key],i)=>{
    button(id,label,w-12-bh*.55-(actions.length-1-i)*(bh+12),top+bar/2,bh*1.13,bh,panel,key)
  })
  layer(w/2,originY,unit,()=>{
    const y=mobile?268:365, bob=Math.sin(t*2)*3
    const distance=mobile?140:185
    const radius=(mobile?82:120)*(platform.reduced?1:1+.055*Math.sin(Math.min(1,(s.t-s.changedAt)/.26)*Math.PI))
    const logo=mobile?330:height<540?517:617
    image('wordmark',0,mobile?125:159,logo,logo*.277)
    const spread=Math.min(1060,w/unit/2)
    const sparks=mobile?[[-148,207,0],[139,186,2],[-165,320,1],[163,341,0]]:
      [[-.68,267,0],[-.45,291,2],[.31,277,3],[.71,277,2],[-.65,503,3],[-.35,524,0],[.52,513,0]]
    for (const [x,v,i] of sparks) token(mobile?x:x*spread,v+Math.cos(t+i)*3,mobile?5:10,'token',i)
    ;['claude','deepseek','kimi','gemini','qwen','grok'].forEach((id,i)=>{
      const a=skins.find(item=>item.id===(id===skin.id?'openai':id))
      const step=(spread-426)/2
      const slot=i<3?2-i:i-3
      const x=mobile?(i-2.5)*55:(i<3?-1:1)*(306+step*slot)
      const cy=(mobile?385:y+slot*6)+Math.sin(t*1.45+i)*3
      const r=mobile?22:Math.min(56,step*.37)
      ball(a,x,cy,r*(p.frame.hover==='select:'+a.id?1.08:1))
      hit('select:'+a.id,'选择 '+a.name,x,cy,r*2,r*2)
    })
    ctx.save()
    ctx.shadowBlur=radius*.36
    ctx.shadowColor=skin.color
    p.disk(0,y+bob,radius*.99,skin.color,null)
    ctx.restore()
    ball(skin,0,y+bob,radius)
    hit('gallery','打开图鉴',0,y,radius*1.8,radius*1.8)
    for(const sign of [-1,1]) {
      const key=sign<0?'left':'right', x=distance*sign
      const hover=p.frame.hover===key
      p.disk(x,y,mobile?20:28,hover?'#144160':'#0c1834d9',hover?mint:border,1.4)
      icon(key,x,y,mobile?23:32,hover?mint:white)
      hit(key,sign<0?'上一个球球':'下一个球球',x,y,mobile?56:80,mobile?64:88)
    }
    const ny=mobile?440:527, font=mobile?26:39
    const chipW=mobile?72:118, chipH=mobile?32:42
    ctx.font='700 '+font+'px '+platform.font
    const nameW=Math.min(ctx.measureText(skin.name).width,mobile?201:335)
    const chipX=nameW/2+12
    text(skin.name,-chipW/2-9,ny,font,white,nameW,'center',700)
    hit('catalog','全部球球',chipX,ny,chipW,Math.max(chipH+8,36/unit))
    p.glass(chipX,ny,chipW,chipH,mint,p.frame.hover==='catalog',chipH/2)
    icon('grid',chipX-chipW*.26,ny,chipH*.6,mint)
    text('图鉴',chipX+chipW*.13,ny,chipH*.46)
    p.modelTag(skin,0,mobile?480:583,mobile?28:40)
    const iy=mobile?546:663, iw=mobile?298:474, ih=mobile?48:60
    p.glass(0,iy,iw,ih,border,false,14)
    icon('pen',-iw/2+ih*.57,iy,ih*.4,muted)
    hit('nickname','输入昵称',0,iy,iw,ih)
    if (!platform.nativeInput || s.screen!=='lobby') text(s.name||'输入昵称...',-iw/2+ih*1.18,iy,ih*.4,s.name?white:muted,iw-ih*1.45,'left',500)
    const ay=mobile?622:772, ah=mobile?62:98
    hit('start','开始游戏',0,ay,iw,ah)
    const lift=p.frame.hover==='start'?-3:0
    ctx.save()
    ctx.shadowColor='#00dbe84d';ctx.shadowBlur=20
    const glow=ctx.createLinearGradient(0,ay-ah/2,0,ay+ah/2)
    glow.addColorStop(0,lift?'#b4fff6':'#7ffef3')
    glow.addColorStop(1,'#1dcde7')
    box(0,ay+lift,iw,ah,ah/2,glow,1.6,'#b9ffff')
    ctx.restore()
    icon('play',-ah*1.06,ay+lift,ah*.38,p.ink)
    ctx.save()
    ctx.translate(ah*.28,ay+lift);ctx.transform(1,0,-.14,1,0,0)
    text('开始游戏',0,0,ah*.44,p.ink,iw*.58,'center',800)
    ctx.restore()
    if (mobile || platform.touch) text('拖动移动   ·   长按连吐   ·   十分钟争夺榜首',0,mobile?689:870,mobile?14:19,muted)
    else for (const [key,label,x,width] of [['A','向左选择',-260,39],['D','向右选择',-64,39],['Enter','开始游戏',142,68]]) {
      box(x,873,width,30,6,panel,1,border)
      text(key,x,873,17)
      text(label,x+width/2+17,873,17,muted,120,'left')
    }
  })
}
if (typeof module !== 'undefined') module.exports = drawLobby
