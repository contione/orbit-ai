const {test}=require('node:test')
const assert=require('node:assert/strict')
const skins=require('../mini/catalog')
const createArena=require('../mini/arena')
const createPaint=require('../mini/paint')
const drawLobby=require('../mini/lobby')
const drawField=require('../mini/field')
const drawPanel=require('../mini/panels')
const createRuntime=require('../mini/runtime')

function createMockPlatform() {
  const noop=()=>{}
  const strokes=[]
  const balls=[]
  const haptics=[]
  const ctx={
    setTransform:noop,save:noop,restore:noop,translate:noop,scale:noop,
    transform:noop,rotate:noop,beginPath:noop,closePath:noop,fill:noop,
    stroke(){strokes.push(this.strokeStyle)},
    arc:noop,arcTo:noop,lineTo:noop,moveTo:noop,fillRect:noop,clip:noop,
    quadraticCurveTo:noop,strokeText:noop,fillText:noop,drawImage:noop,
    createLinearGradient:()=>({addColorStop:noop}),
    createRadialGradient:()=>({addColorStop:noop}),
    measureText:str=>({width:String(str).length*10})
  }
  const canvas={getContext:()=>ctx}
  const platform={
    canvas,base:'mini/',font:'sans-serif',nativeInput:false,idle:true,reduced:false,
    load:()=>null,save:noop,edit:noop,finishEdit:noop,
    haptic:kind=>haptics.push(kind),
    image:()=>({set src(_v){}}),
    effects:{status:()=>'ready',play:noop,stop:noop,soundtrack:noop,unlock:noop}
  }
  function wrappedPaint(c,plat,buttons) {
    const p=createPaint(c,plat,buttons)
    const origBall=p.ball
    p.ball=(skin,x,y,r)=>{
      balls.push({id:skin?.id,x,y,r})
      return origBall(skin,x,y,r)
    }
    return p
  }
  const runtime=createRuntime(platform,skins,createArena,wrappedPaint,drawLobby,drawField,drawPanel)
  runtime.resize(1280,720,2)
  return {runtime,strokes,balls,haptics}
}

test('120Hz sub-step frames interpolate movement smoothly and steer with zero tick latency',()=>{
  const {runtime,balls}=createMockPlatform()
  runtime.act('start')
  const g=runtime.state.game
  g.pilots.length=1
  g.order.length=1
  g.food.length=0
  g.spikes.length=0
  const id=runtime.state.skin.id

  runtime.key('KeyD',true)
  runtime.tick(1/60)
  balls.length=0
  runtime.tick(1/120)
  const midBall=balls.find(b=>b.id===id && b.r>15)
  assert.ok(midBall)
  assert.ok(midBall.x>g.me.px && midBall.x<g.me.x,'odd 120Hz frame interpolates between previous and current step')

  balls.length=0
  runtime.tick(1/120)
  const nextBall=balls.find(b=>b.id===id && b.r>15)
  assert.ok(nextBall.x>midBall.x,'subsequent 120Hz frame continues advancing smoothly')

  runtime.key('KeyD',false)
  runtime.key('ArrowUp',true)
  runtime.tick(1/120)
  assert.equal(g.me.aimY,-1,'sub-frame directional input updates aim immediately before next physics step')
})

test('stationary desktop mouse cursor updates steering when camera shifts near arena edge',()=>{
  const {runtime}=createMockPlatform()
  runtime.act('start')
  const g=runtime.state.game
  g.pilots.length=1
  g.order.length=1
  g.food.length=0
  g.spikes.length=0

  // Place cursor at x=760 (right of centered camera x=640).
  runtime.pointer('move','mouse',760,360)
  assert.ok(runtime.state.stick.dx>0)

  // Move player near right wall so camera.x projects past x=800 while mouse stays at x=760.
  g.me.x=g.me.px=g.me.cells[0].x=g.me.cells[0].px=2940
  runtime.tick(1/60)
  assert.ok(runtime.state.camera.x>780)
  runtime.tick(1/60)
  assert.ok(runtime.state.stick.dx<0,'stationary cursor now steers left of the shifted ball position')
})

test('wheel, touch swipe, new-best record badge and settlement keyboard shortcuts work end-to-end',()=>{
  const {runtime,haptics}=createMockPlatform()
  const firstSkin=runtime.state.skin
  runtime.wheel(1)
  assert.notEqual(runtime.state.skin,firstSkin,'wheel switches skins in lobby')
  runtime.wheel(-1)
  assert.equal(runtime.state.skin,firstSkin)

  runtime.act('gallery')
  assert.equal(runtime.state.screen,'gallery')
  const startPage=runtime.state.page
  runtime.wheel(1)
  assert.notEqual(runtime.state.page,startPage,'wheel flips pages in gallery')
  // Horizontal touch swipe on empty backdrop flips back.
  runtime.pointer('down',7,20,360)
  runtime.pointer('move',7,90,360)
  runtime.pointer('up',7,90,360)
  assert.equal(runtime.state.page,startPage,'horizontal touch swipe flips gallery page')
  runtime.key('Escape',true)
  assert.equal(runtime.state.screen,'lobby')

  runtime.act('start')
  runtime.key('Escape',true)
  assert.equal(runtime.state.screen,'pause')
  runtime.key('Enter',true)
  assert.equal(runtime.state.screen,'play')

  // Finish round with a new personal-best peak score.
  runtime.state.game.me.mass=runtime.state.game.me.cells[0].mass=320
  runtime.state.game.time=1/120
  runtime.tick(1/60)
  assert.equal(runtime.state.screen,'over')
  assert.equal(runtime.state.newBest,true)
  assert.ok(haptics.includes('medium'))

  // Escape exits settlement to lobby; Enter on settlement starts a rematch.
  runtime.key('Escape',true)
  assert.equal(runtime.state.screen,'lobby')
  runtime.act('start')
  runtime.state.game.time=1/120
  runtime.tick(1/60)
  assert.equal(runtime.state.screen,'over')
  assert.equal(runtime.state.newBest,false)
  runtime.key('Enter',true)
  assert.equal(runtime.state.screen,'play')
})

test('edible opponents show prey ring and devour/merge actions emit burst effects',()=>{
  const {runtime,strokes}=createMockPlatform()
  runtime.act('start')
  const g=runtime.state.game
  g.food.length=0
  g.spikes.length=0
  const me=g.me, prey=g.pilots[1], predator=g.pilots[2]
  g.pilots.length=3
  me.shield=prey.shield=predator.shield=0
  me.x=me.px=me.cells[0].x=me.cells[0].px=1500
  me.y=me.py=me.cells[0].y=me.cells[0].py=1500
  me.mass=me.cells[0].mass=120

  prey.x=prey.px=prey.cells[0].x=prey.cells[0].px=1620
  prey.y=prey.py=prey.cells[0].y=prey.cells[0].py=1500
  prey.mass=prey.cells[0].mass=80
  prey.think=10

  predator.x=predator.px=predator.cells[0].x=predator.cells[0].px=1360
  predator.y=predator.py=predator.cells[0].y=predator.cells[0].py=1500
  predator.mass=predator.cells[0].mass=200
  predator.think=10

  strokes.length=0
  runtime.tick(1/60)
  assert.ok(strokes.includes('#5efca1b8'),'edible opponent renders emerald prey ring')
  assert.ok(strokes.includes('#ff7658'),'dangerous opponent renders coral threat ring')

  // Devouring prey emits an eat burst effect.
  prey.x=prey.cells[0].x=me.x
  prey.y=prey.cells[0].y=me.y
  g.step(1/60)
  assert.ok(g.effects.some(e=>e.kind==='eat'))
})
