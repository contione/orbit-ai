function drawLobby(p,s,platform) {
  const {ctx,ink,white,yellow,purple,grid,layer,disk,line,path,box,text,icon,image,hit,button,ball,pellet}=p
  const {w,h,top,t,skins,skin}=s
  const height=h-top
  const compact=w<height*1.12
  const unit=compact ? Math.min(w/397,height/725) : Math.min(w/1470,height/1024)
  const bob=Math.sin(t*2.5)*5
  grid(w,h,Math.max(16,20*unit))
  function rays(x,y,angle,scale=1) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale)
    for (let i=-1;i<=1;i++) {
      ctx.save();ctx.rotate(i*.45)
      line([24,-1, i===0?72:55,-4,i===0?72:55,4,24,1],1,ink,ink)
      ctx.restore()
    }
    ctx.restore()
  }
  function shine(x,y,r) {
    ctx.save();ctx.translate(x,y);ctx.scale(r/25,r/25)
    ctx.beginPath();ctx.moveTo(0,-30)
    for (let i=0;i<4;i++) {
      ctx.quadraticCurveTo(3,-4,30,0)
      ctx.rotate(Math.PI/2)
    }
    path(yellow,ink,3)
    ctx.restore()
  }
  function side(id,x,y,r,label,color) {
    const a=skins.find(item=>item.id===id)
    if (!a) return
    const v=y+Math.sin(t*1.6+x)*5
    const hover=p.frame.hover==='select:'+id
    ball(a,x,v,r*(hover?1.055:1),label,color)
    hit('select:'+id,'选择 '+a.name,x,v,r*1.8,r*1.8)
  }
  if (!compact) {
    const spread=Math.min(280,(w/unit-1536)/2)
    const pad=(height-1024*unit)*.45
    for(const sign of [-1,1]) layer(w/2+sign*spread*unit,top+pad,unit,()=>{
      ctx.save()
      ctx.scale(sign,1)
      if (ctx.setLineDash) ctx.setLineDash([2,15])
      ctx.beginPath();ctx.moveTo(395,190)
      ctx.bezierCurveTo(110,250,710,300,720,445)
      ctx.bezierCurveTo(733,610,205,562,315,718)
      ctx.bezierCurveTo(410,850,830,842,696,704)
      path(null,'#393754',3)
      if (ctx.setLineDash) ctx.setLineDash([])
      ;[[474,115],[324,361],[718,205],[375,348],[645,505],[470,890],[296,577],[561,533],[361,896],[670,914]].forEach(([x,y],i)=>pellet(x,y+(sign>0?20:0),8+i%3,i))
      rays(685,185,-2.25,.85)
      rays(363,458,-.94,.72)
      rays(542,842,2.5,.73)
      ctx.restore()
      if (sign<0) {
        side('claude',-559,284,150,'Claude','#ff744f')
        side('deepseek',-583,697,132,'DeepSeek','#354fff')
        side('perplexity',-415,500,65,'','#24dc7a')
        side('mistral',-392,805,62,'','#ff822d')
      } else {
        side('gemini',526,278,125,'Gemini','#4f74ff')
        side('qwen',438,544,111,'Qwen','#9951ff')
        side('kimi',592,752,105,'Kimi','#111113')
      }
    })
  } else {
    layer(w/2,top+(height-720*unit)/2,unit,()=>{
      ;[[-168,175],[168,260],[-166,406],[143,425],[-62,184],[94,174],[158,512],[-146,549],[-142,650],[141,650]].forEach(([x,y],i)=>pellet(x,y,4+i%2,i))
      side('claude',-143,227,36,'','#ff7555')
      side('gemini',143,210,31,'','#5076ff')
      side('qwen',147,373,33,'','#a154ff')
      side('deepseek',-147,369,27,'','#455fff')
      side('kimi',-152,449,23,'','#141416')
      rays(-117,199,-.88,.32)
    })
  }

  const barScale=compact?Math.min(w/390,1.3):Math.min(w/1130,Math.max(.56,unit))
  layer(0,top,barScale,()=>{
    const width=w/barScale
    image('brand',compact?77:173,compact?32:52,compact?126:300,compact?29:69)
    const bw=compact?44:76,bh=compact?42:62
    ;[['scores','本地战绩','trophy'],['sound',s.sound?'关闭音效':'开启音效',s.sound?'sound':'muted'],['help','玩法说明','help']].forEach(([id,label,key],i)=>{
      button(id,label,width-(compact?35:58)-(2-i)*(compact?53:94),compact?32:52,bw,bh,white,key)
    })
  })

  const offset=compact?(height-720*unit)/2:(height-1024*unit)*.45
  layer(w/2,top+offset,unit,()=>{
    if (compact) image('title',0,116,352,107)
    else image('title',0,132,830,253)
    const y=compact?295:421
    const progress=Math.max(0,Math.min(1,(t-s.changedAt)/.26))
    const radius=(compact?91:150)*(1+.07*Math.sin(progress*Math.PI))
    const gap=compact?136:225
    const arrow=compact?23:36
    ctx.save();ctx.translate(0,y+radius);ctx.scale(1,.135)
    disk(0,0,radius*.8+bob,'#a8b0bc',null);ctx.restore()
    ball(skin,0,y+bob,radius)
    hit('gallery','打开图鉴',0,y,radius*1.7,radius*1.7)
    for(const sign of [-1,1]) {
      const key=sign<0?'left':'right'
      disk(gap*sign,y,arrow,p.frame.hover===key?yellow:white,ink,arrow*.14)
      icon(key,gap*sign,y,arrow*1.2)
      hit(key,sign<0?'上一个球球':'下一个球球',gap*sign,y,arrow*2,arrow*2)
    }
    if (!compact) {
      shine(-192,533,21);shine(151,290,24)
      rays(-155,367,-2.33,.98);rays(149,506,.72,.86)
      pellet(-326,303,9,3);pellet(252,334,9,0)
    } else {shine(-80,382,12);shine(85,228,14)}
    const ny=compact?417:611
    const font=compact?28:43
    ctx.font='900 '+font+'px '+platform.font
    const tw=Math.min(ctx.measureText(skin.name).width,compact?161:330)
    const chipW=compact?73:112,chipH=compact?32:46
    const nameW=Math.min(tw,compact?144:300)
    const chipX=nameW/2+7
    text(skin.name,-chipW/2-7,ny,font,ink,nameW)
    hit('catalog','全部球球',chipX,ny,chipW,chipH+8)
    box(chipX,ny+1,chipW,chipH,chipH/2,p.frame.hover==='catalog'?yellow:'#ede1ff',compact?2:2.7)
    icon('grid',chipX-chipW*.26,ny+1,chipH*.62)
    text('图鉴',chipX+chipW*.13,ny,chipH*.47)
    p.modelTag(skin,0,compact?459:663,compact?26:40)
    const iy=compact?511:731, iw=compact?268:452, ih=compact?47:63
    box(0,iy,iw,ih,ih*.32,white,compact?3:4.5)
    icon('pen',-iw/2+ih*.68,iy,ih*.63)
    hit('nickname','输入昵称',0,iy,iw,ih)
    if (!platform.nativeInput || s.screen!=='lobby') text(s.name||'输入昵称...',-iw/2+ih*1.26,iy,ih*.43,s.name?ink:'#888',iw-ih*1.5,'left')
    const ay=compact?595:843, aw=compact?280:490, ah=compact?65:103
    hit('start','开始游戏',0,ay,aw,ah)
    const lift=p.frame.hover==='start'?-4:0
    const edge=ah*.055
    box(ah*.13,ay+ah*.18,aw,ah,ah*.32,purple,edge)
    box(0,ay+lift,aw,ah,ah*.32,yellow,edge)
    line([-aw*.463,ay-ah*.18+lift,-aw*.45,ay-ah*.29+lift,-aw*.43,ay-ah*.35+lift],ah*.06,white)
    icon('play',-aw*.254,ay+lift,ah*.48)
    ctx.save();ctx.translate(aw*.08,ay+lift);ctx.transform(1,0,-.11,1,0,0)
    text('开始游戏',0,0,ah*.55,ink,aw*.52)
    ctx.lineWidth=ah*.022;ctx.strokeStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='900 '+ah*.55+'px '+platform.font
    ctx.strokeText('开始游戏',0,ah*.027)
    ctx.restore()
    for(const sign of [-1,1]) {
      ctx.save();ctx.translate(sign*aw*.53,ay);ctx.scale(sign*ah/100,ah/100)
      line([13,-22,37,-66,52,-53,18,-18],3,ink,yellow)
      line([19,-5,65,-19,67,-2,20,0],3,ink,yellow)
      ctx.restore()
    }
    if (compact || platform.touch) text(platform.touch?'拖动移动   ·   吸收 Token   ·   争夺榜首':'WASD 移动  ·  空格加速  ·  E 分裂  ·  Q 吐出',0,compact?673:960,compact?15:24)
    else {
      ;[['WASD','移动',-435,108],['Space','加速',-172,113],['E','分裂',55,50],['Q','吐 Token',250,50]].forEach(([key,label,x,width])=>{
        box(x,967,width,37,10,white,3)
        text(key,x,967,24)
        text(label,x+width/2+16,967,23,ink,128,'left')
      })
    }
  })
}
if (typeof module !== 'undefined') module.exports = drawLobby
