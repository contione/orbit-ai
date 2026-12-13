const {test}=require('node:test')
const assert=require('node:assert/strict')
const skins=require('../mini/catalog')
const createArena=require('../mini/arena')
const createRuntime=require('../mini/runtime')

function session() {
  const ctx={setTransform(){},lineCap:'',lineJoin:''}
  const canvas={getContext:()=>ctx}
  const platform={
    canvas,load:()=>null,save(){},nativeInput:false,idle:false,
    effects:{status:()=>'ready',play(){},stop(){},soundtrack(){}}
  }
  const paint=(_ctx,_platform,buttons)=>({frame:{hover:''},buttons})
  function field(p) {
    p.buttons.length=0
    p.buttons.push({id:'eject',label:'吐出',x:540,y:740,w:88,h:64})
  }
  const runtime=createRuntime(platform,skins,createArena,paint,
    ()=>{},field,()=>{})
  runtime.resize(600,800,1)
  runtime.act('start')
  const game=runtime.state.game
  game.food.length=0
  game.me.shield=game.duration+1
  return {runtime,game}
}

function advance(runtime,seconds) {
  const steps=Math.round(seconds*60)
  for(let i=0;i<steps;i++) runtime.tick(1/60)
}

test('a keyboard turn followed by Q ejects along the new aim direction',()=>{
  const {runtime,game}=session()
  runtime.key('ArrowUp',true)
  runtime.key('KeyQ',true)

  const packet=game.food.find(item=>item.owner===game.me)
  assert.ok(packet,'Q emits a packet immediately')
  assert.ok(packet.y<game.me.y-20,'the packet follows the latest upward aim')
  assert.ok(Math.abs(packet.x-game.me.x)<8,'the packet is not sent along the old horizontal aim')
})

test('Space has no action and E can split twice in the new direction before a tick',()=>{
  const {runtime,game}=session()
  game.me.cells[0].mass=game.me.mass=160
  runtime.key('Space',true)
  assert.equal(game.dash,undefined)
  assert.equal(game.me.haste,0)
  assert.equal(game.me.cells.length,1)
  runtime.key('ArrowUp',true)
  runtime.key('KeyE',true)
  assert.ok(game.me.cells[1].vy<0)
  assert.equal(game.me.cells[1].vx,0)
  runtime.key('KeyE',false)
  runtime.key('KeyE',true)
  assert.equal(game.me.cells.length,4)
  assert.equal(game.me.mass,160)
})

test('a second finger can steer while a held eject button repeats',()=>{
  const {runtime,game}=session()
  runtime.pointer('down',1,80,400)
  runtime.pointer('move',1,160,400)
  runtime.pointer('down',2,540,740)
  assert.equal(game.spent,10)

  advance(runtime,.36)
  assert.equal(game.spent,20)
  assert.ok(game.me.x>1500,'movement continues while the other finger holds eject')

  runtime.pointer('cancel',2,540,740)
  const spent=game.spent
  advance(runtime,.4)
  assert.equal(game.spent,spent,'cancelling the action pointer stops repeated packets')
  assert.ok(runtime.state.stick && runtime.state.stick.id===1,'the movement pointer remains active')
})

test('a three-pixel touch drift at the joystick center does not move the player',()=>{
  const {runtime,game}=session()
  const start={x:game.me.x,y:game.me.y}
  runtime.pointer('down',1,100,400)
  runtime.pointer('move',1,103,400)
  advance(runtime,.3)

  assert.equal(game.me.x,start.x)
  assert.equal(game.me.y,start.y)
})

test('pulling back fifty pixels after a long drag reverses movement immediately',()=>{
  const {runtime,game}=session()
  runtime.pointer('down',1,80,400)
  runtime.pointer('move',1,280,400)
  advance(runtime,.2)
  const afterLongDrag=game.me.x
  assert.ok(afterLongDrag>1500)

  runtime.pointer('move',1,230,400)
  advance(runtime,.1)
  assert.ok(game.me.x<afterLongDrag,'the pullback reverses the active movement direction')
})

test('releasing the movement pointer keeps eject active until pause',()=>{
  const {runtime,game}=session()
  game.me.cells[0].mass=game.me.mass=100
  runtime.pointer('down',1,80,400)
  runtime.pointer('down',2,540,740)
  assert.equal(game.spent,10)
  runtime.pointer('up',1,80,400)
  advance(runtime,.4)
  assert.equal(game.spent,30,'the action finger can continue after steering is released')

  runtime.act('pause')
  const spent=game.spent
  advance(runtime,.5)
  assert.equal(game.spent,spent,'pausing clears the held action')
  runtime.act('resume')
  advance(runtime,.5)
  assert.equal(game.spent,spent,'resuming does not restore the previous hold')
})
