function drawPanel(p,s,buttons) {
  const {w,h,top,screen,game,skin,skins}=s
  const {ctx,ink,white,purple,yellow,box,text,button,hit,ball,image,layer}=p
  const titles={gallery:'球球图鉴',scores:'本地战绩',help:'怎么玩',pause:'暂停中',over:'本局结算'}
  const tall=screen==='gallery', width=tall?532:404
  const height=tall?705:screen==='pause'?306:466
  const scale=Math.min((w-26)/width,(h-top-28)/height,1.25)
  buttons.length=0
  ctx.fillStyle='#20203f70';ctx.fillRect(0,0,w,h)
  layer(w/2,(h+top-height*scale)/2,scale,()=>{
    box(6,height/2+7,width,height,25,purple,4)
    box(0,height/2,width,height,25,white,4)
    text(titles[screen],0,43,29)
    if(!game) button('back','关闭',width/2-38,40,38,38,white,'close')
    if(tall) {
      const groups=['全部','国内','国际','Agent']
      const query=s.query.trim().toLowerCase()
      const list=skins.filter(a=>(!s.group || groups[s.group]===a.group) &&
        (!query || (a.name+' '+a.id+' '+a.model).toLowerCase().includes(query)))
      const pages=Math.max(1,Math.ceil(list.length/16))
      box(0,105,476,53,16,'#f5f6fe',2.5)
      p.icon('search',-211,105,28)
      hit('search','搜索球球或模型',-11,105,385,48)
      if (!s.nativeInput) text(s.query||'搜索球球或模型',-182,105,21,s.query?ink:'#766e86',355,'left',700)
      if (s.query) {
        hit('clear','清除搜索',209,105,50,50)
        p.icon('close',209,105,24)
      }
      groups.forEach((v,i)=>button('group:'+i,v,-180+i*120,175,107,47,
        i===s.group?yellow:white,'',21))
      list.slice(s.page*16,s.page*16+16).forEach((a,i)=>{
        const x=-183+i%4*122, y=253+Math.floor(i/4)*105
        const id='select:'+a.id
        if(a===skin || p.frame.hover===id) box(x,y+14,115,97,16,a===skin?'#fff58a':'#f0e5ff',0)
        ball(a,x,y,30)
        const shortName=a.id==='githubcopilot'?'Copilot':a.id==='deepmind'?'DeepMind':a.name
        text(shortName,x,y+45,17,ink,111)
        hit(id,a.name,x,y+13,115,97)
      })
      if (!list.length) {
        p.icon('search',0,362,58)
        text('没有找到匹配的球球',0,430,25)
        button('reset','查看全部',0,500,188,52,yellow)
      } else if (pages===1) text('共 '+list.length+' 款球球',0,655,20)
      else {
        button('previous','上一页',-132,651,82,50,white,'left')
        text((s.page+1)+' / '+pages,0,651,23)
        button('next','下一页',132,651,82,50,white,'right')
      }
      s.pages=pages
    } else if(screen==='help') {
      const tips=[
        ['胜负','两分钟内争夺 Token 榜首，被吞噬即出局。'],
        ['移动','拖动摇杆，或用鼠标、WASD、方向键。'],
        ['吞噬','吸入 Token 成长，高出对方 20% 可吞噬。'],
        ['吐出','Q 吐出 10 Token。截获对手的可重置加速。'],
        ['加速','按空格冲刺，扩大吸附范围，显示模型。'],
        ['分裂','满 80 Token 按 E 分裂，6 秒自动合体。']
      ]
      tips.forEach(([label,str],i)=>{
        const y=90+i*43
        box(-147,y,61,32,10,i%2?'#e0c1ff':yellow,2)
        text(label,-147,y,15);text(str,-103,y,15,ink,285,'left',700)
      })
      p.token(-159,357,16);text('+2',-120,357,16)
      p.token(-57,357,16,'gold');text('+20',-13,357,16)
      p.token(57,357,16,'bolt');text('极速 4 秒',125,357,16)
      button('back','知道了',0,418,300,49,yellow)
    } else if(screen==='scores') {
      if (!s.scores.length) {
        image('crown',0,170,114,87)
        text('完成第一局，留下你的战绩',0,268,19)
      } else {
        text('按单局最高 Token 排名',0,88,15,'#56566a')
        s.scores.forEach((r,i)=>{
          const y=138+i*50
          text(i+1,-162,y,19)
          ball(skins.find(a=>a.id===r.id)||skin,-122,y,17)
          text(r.name,-94,y,16,ink,104,'left')
          text('第 '+r.rank+' 名',63,y,14)
          text(r.peak,165,y,20,ink,60,'right')
        })
      }
      button('back','返回大厅',0,416,300,49,yellow)
    } else if(screen==='pause') {
      p.token(-97,100,13,'gold')
      text(Math.round(game.me.mass)+' Token    第 '+game.rank+' 名',14,100,19)
      button('resume','继续游戏',0,167,305,56,yellow,'',23)
      button('home','放弃本局，返回大厅',0,241,305,49)
    } else {
      ball(skin,0,124,43)
      if (game.rank===1) image('crown',0,78,46,35)
      text(game.end,0,199,23,ink,360)
      box(0,255,354,67,15,'#f2edff',0)
      ;[['排名',game.rank+'/'+game.order.length],['峰值 Token',game.peak],['吞噬对手',game.kills]].forEach(([a,b],i)=>{
        text(a,(i-1)*117,240,15,'#504e65')
        text(b,(i-1)*117,267,25)
      })
      text('吸入 '+game.collected+'   ·   吐出 '+game.spent+'   ·   截获 '+game.stolen,0,303,15,'#504e65',358)
      button('start','再来一局',0,354,310,54,yellow,'',23)
      button('home','返回大厅',0,418,310,45)
    }
  })
}
if (typeof module !== 'undefined') module.exports = drawPanel
