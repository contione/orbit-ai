const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
test('WeChat entry routes touches, keyboard, storage and background pause',t=>{
  const handlers={},labels=[],store={}
  const noop=()=>{}
  const ctx={
    createLinearGradient:()=>({addColorStop:noop}),
    measureText:str=>({width:str.length*12}),
    fillText:str=>labels.push(str)
  }
  for (const f of 'save restore translate scale setTransform transform rotate beginPath closePath fill stroke arc arcTo lineTo moveTo fillRect clip quadraticCurveTo strokeText drawImage'.split(' ')) ctx[f]=noop
  const canvas={getContext:()=>ctx}
  let frame,keyboard,created=false
  global.requestAnimationFrame=cb=>{frame=cb}
  global.wx={
    createCanvas:()=>{
      if(created) return {getContext:()=>ctx}
      created=true
      return canvas
    },
    getWindowInfo:()=>({windowWidth:390,windowHeight:780,pixelRatio:2}),
    getMenuButtonBoundingClientRect:()=>({bottom:60}),
    getStorageSync:key=>store[key],setStorageSync:(key,data)=>{store[key]=JSON.parse(data)},
    showKeyboard:opt=>{keyboard=opt},hideKeyboard:noop,
    createImage:()=>({set src(file){
      assert.ok(fs.existsSync(__dirname+'/../mini/'+file))
      this.onload()
    }})
  }
  for(const name of ['TouchStart','TouchMove','TouchEnd','TouchCancel','KeyboardInput','KeyboardConfirm','Hide','Show','WindowResize']) {
    wx['on'+name]=fn=>{handlers[name]=fn}
  }
  t.after(()=>{delete global.wx;delete global.requestAnimationFrame})
  require('../mini/game')
  function touch(type,x,y,id=1) {
    if(type==='TouchStart') labels.length=0
    handlers[type]({changedTouches:[{identifier:id,clientX:x,clientY:y}]})
    frame()
  }
  const tap=(x,y)=>{touch('TouchStart',x,y);touch('TouchEnd',x,y)}
  assert.equal(canvas.width,780)
  assert.ok(labels.includes('开始游戏'))
  tap(195,355)
  assert.ok(labels.includes('球球图鉴'))
  tap(195,251)
  assert.equal(keyboard.maxLength,32)
  handlers.KeyboardInput({value:'Astra'})
  assert.ok(labels.includes('共 1 款球球'))
  tap(70,352)
  assert.ok(labels.includes('开始游戏'))
  tap(335,328)
  assert.ok(labels.includes('Claude'))
  tap(195,606)
  assert.equal(keyboard.maxLength,10)
  handlers.KeyboardConfirm({value:'玩家甲'})
  tap(195,682)
  assert.equal(store['orbitAI.v1'].name,'玩家甲')
  assert.ok(labels.includes('02:00'))
  tap(336,633)
  assert.ok(labels.includes('−10 Token'))
  tap(337,719)
  assert.ok(labels.some(value=>/Claude Opus 4\.6\s+\/\s+max/.test(value)))
  touch('TouchStart',80,690,12)
  touch('TouchMove',113,690,12)
  touch('TouchStart',262,694,13)
  assert.ok(labels.some(l=>l.includes('玩家甲')))
  assert.ok(!labels.some(l=>['吐出','加速','分裂'].includes(l)))
  touch('TouchEnd',113,690,12)
  handlers.Hide()
  assert.ok(labels.includes('继续游戏'))
  handlers.Show()
  tap(195,402)
  assert.ok(labels.includes('暂停中')===false)
  assert.ok(labels.some(v=>v.endsWith('s')))
})
