function drawPanel(p,s,buttons) {
  const {w,h,top,screen,game,skin,skins}=s
  const {ctx,white,panel,violet,mint,border,box,text,button,hit,ball,layer}=p
  const titles={gallery:'球球图鉴',scores:'本地战绩',help:'怎么玩',pause:'暂停中',over:'本局结算'}
  const tall=screen==='gallery', width=tall?532:404
  const height=tall?705:screen==='pause'?(s.fullLabel?434:372):screen==='help'?526:466
  const scale=Math.min((w-26)/width,(h-top-28)/height,1.25)
  buttons.length=0
  ctx.fillStyle='#00041acc';ctx.fillRect(0,0,w,h)
  layer(w/2,(h+top-height*scale)/2,scale,()=>{
    p.glass(0,height/2,width,height,'#6282ae',false,24)
    p.line([-width*.37,67,width*.37,67],1,'#314463')
    text(titles[screen],0,43,29)
    if(!game) button('back','关闭',width/2-38,40,38,38,panel,'close')
    if(tall) {
      const groups=['全部','国内','国际','Agent']
      const query=s.query.trim().toLowerCase()
      const list=skins.filter(a=>(!s.group || groups[s.group]===a.group) &&
        (!query || (a.name+' '+a.id+' '+a.model).toLowerCase().includes(query)))
      const pages=Math.max(1,Math.ceil(list.length/16))
      if (s.page>=pages) s.page=pages-1
      box(0,105,476,53,16,'#060e27',1.5,border)
      p.icon('search',-211,105,28)
      hit('search','搜索球球或模型',-11,105,385,48)
      if (!s.nativeInput) text(s.query||'搜索球球或模型',-182,105,21,s.query?white:'#92a4c9',355,'left',700)
      if (s.query) {
        hit('clear','清除搜索',209,105,50,50)
        p.icon('close',209,105,24)
      }
      groups.forEach((v,i)=>button('group:'+i,v,-180+i*120,175,107,47,
        i===s.group?mint:panel,'',21))
      list.slice(s.page*16,s.page*16+16).forEach((a,i)=>{
        const x=-183+i%4*122, y=253+Math.floor(i/4)*105
        const id='select:'+a.id
        const selected=a===skin
        if(selected || p.frame.hover===id) box(x,y+14,115,97,16,selected?'#10324a':'#232e52',selected?1.8:1,selected?mint:border)
        ball(a,x,y,30)
        const shortName=a.id==='githubcopilot'?'Copilot':a.id==='deepmind'?'DeepMind':a.name
        text(shortName,x,y+45,17,selected?mint:white,109)
        hit(id,a.name,x,y+13,115,97)
      })
      if (!list.length) {
        p.icon('search',0,362,58)
        text('没有找到匹配的球球',0,430,25)
        button('reset','查看全部',0,500,188,52,mint)
      } else if (pages===1) text('共 '+list.length+' 款球球',0,655,20)
      else {
        button('previous','上一页',-132,651,82,50,panel,'left')
        text((s.page+1)+' / '+pages,0,651,23)
        button('next','下一页',132,651,82,50,panel,'right')
      }
      s.pages=pages
    } else if(screen==='help') {
      const tips=[
        ['胜负','十分钟内争夺 Token 榜首，被吞噬即出局。'],
        ['移动','拖动摇杆，或用鼠标、WASD、方向键。'],
        ['吞噬','吸入 Token 成长，高出对方 20% 可吞噬。'],
        ['吐出','满 32 按 Q 吐 10，长按连吐，轻推喂前球。','eject'],
        ['互喂','停下按 Q 向中心吐，移动中按 F 也可中吐。'],
        ['推刺','瞄准绿刺吐球，连吐可把刺推向对手。'],
        ['分裂','单球满 80 按 E，可连分，最多 16 个。','split'],
        ['合体','分身冷却后自动碰合，散球越多冷却越久。'],
        ['刺球','满 150 撞刺分 4 份，8 秒后可合体。','spike']
      ]
      tips.forEach(([label,str,symbol],i)=>{
        const y=88+i*35
        box(-147,y,61,32,10,i%2?'#352869':'#104458',1,i%2?violet:mint)
        text(label,-147,y,15)
        if(symbol==='spike') {
          ctx.save();ctx.translate(-96,y);p.thorn(12,false);ctx.restore()
        }
        else if(symbol) p.icon(symbol,-96,y,22,symbol==='split'?violet:p.coral)
        text(str,symbol?-77:-103,y,15,white,symbol?256:285,'left',600)
      })
      p.token(-159,416,13,s.map==='grid'?'gem':'token');text('+2',-120,416,16)
      p.token(-57,416,16,'gold');text('+20',-13,416,16)
      p.token(57,416,16,'bolt');text('极速 4 秒',125,416,16)
      button('back','知道了',0,477,300,49,mint)
    } else if(screen==='scores') {
      if (!s.scores.length) {
        p.crown(0,170,114,84)
        text('完成第一局，留下你的战绩',0,268,19)
      } else {
        text('按单局最高 Token 排名',0,88,15,'#b6c9e8')
        s.scores.forEach((r,i)=>{
          const y=138+i*50
          box(0,y,352,42,12,i===0?'#facc1514':'#ffffff0a',1,i===0?'#facc1544':'#ffffff16')
          if (i<3) {
            const cols=[['#facc1528','#facc15','#fde047'],['#cbd5e128','#cbd5e1','#e2e8f0'],['#d9770628','#f59e0b','#fbbf24']][i]
            p.disk(-152,y,11,cols[0],cols[1],1.2)
            text(String(i+1),-152,y,13,cols[2],20,'center',800)
          } else text(String(i+1),-152,y,15,'#9fb2cf')
          ball(skins.find(a=>a.id===r.id)||skin,-116,y,16)
          text(r.name,-90,y,16,white,104,'left',600)
          text('第 '+r.rank+' 名',63,y,13.5,r.rank===1?'#fde047':'#9fb2cf')
          text(r.peak,162,y,19,white,62,'right',700)
        })
      }
      button('back','返回大厅',0,416,300,49,mint)
    } else if(screen==='pause') {
      p.token(-97,100,13,'gold')
      text(Math.round(game.me.mass)+' Token    第 '+game.rank+' 名',14,100,19)
      button('resume','继续游戏',0,167,305,56,mint,'',23)
      button('map',s.map==='grid'?'地图 · 方格':'地图 · 星云',-80,235,145,48,panel,'',16)
      button('music',s.sound && s.music?'背景音 · 开':'背景音 · 关',80,235,145,48,s.sound && s.music?mint:panel,'',16)
      if (s.fullLabel) button('fullscreen',s.fullLabel,0,299,305,48)
      button('home','放弃本局，返回大厅',0,s.fullLabel?365:303,305,49)
    } else {
      ball(skin,0,124,43)
      if (game.rank===1) p.crown(0,76,46,34)
      if (s.newBest) {
        box(0,173,84,22,11,'#facc1524',1,'#facc1588')
        text('★ 新纪录',0,173,12.5,'#fde047',76,'center',700)
      }
      text(game.end,0,s.newBest?204:199,23,white,360,undefined,700)
      ;[['排名',game.rank+'/'+game.order.length,game.rank===1?'#fde047':white],
        ['峰值 Token',game.peak,s.newBest?'#fde047':mint],['吞噬对手',game.kills,white]].forEach(([a,b,col],i)=>{
        const cx=(i-1)*118
        box(cx,255,110,66,13,'#ffffff0c',1,'#ffffff1c')
        text(a,cx,239,13,'#b6c9e8')
        text(b,cx,266,23,col,98,'center',700)
      })
      text('吸入 '+game.collected+'   ·   吐出 '+game.spent+'   ·   截获 '+game.stolen,0,305,14,'#b6c9e8',358)
      button('start','再来一局',0,354,310,54,mint,'',23)
      button('home','返回大厅',0,418,310,45)
    }
  })
}
if (typeof module !== 'undefined') module.exports = drawPanel
