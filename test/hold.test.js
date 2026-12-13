const {test}=require('node:test')
const assert=require('node:assert/strict')
const skins=require('../mini/catalog')
const createArena=require('../mini/arena')
const createRuntime=require('../mini/runtime')

function makeRuntime(mass=100) {
  const ctx={setTransform(){},lineCap:'',lineJoin:''}
  const p={frame:{hover:''},buttons:[]}
  const platform={
    canvas:{getContext:()=>ctx},
    nativeInput:false,
    load:()=>null,
    save:()=>{},
    audio:()=>{throw Error('Audio is not needed for this test')},
    controls(){},
  }
  function field(paint,state) {
    paint.buttons.length=0
    paint.buttons.push({id:'eject',label:'吐出',x:540,y:700,w:88,h:64})
  }
  const runtime=createRuntime(platform,skins,createArena,(_ctx,_platform,hitTargets)=>{
    p.buttons=hitTargets
    return p
  },()=>{},field,()=>{})
  runtime.resize(600,800,1)
  runtime.act('start')
  const game=runtime.state.game
  game.me.cells[0].mass=mass
  game.me.mass=mass
  game.food.length=0
  return {runtime,game}
}

function advance(runtime,seconds,step=.04) {
  const count=Math.round(seconds/step)
  for(let i=0;i<count;i++) runtime.tick(step)
}

function pressEject(runtime,id=2) {
  runtime.pointer('down',id,540,700)
}

test('touch press ejects immediately, repeats every 320ms and stops on release',()=>{
  const {runtime,game}=makeRuntime()

  pressEject(runtime)
  assert.equal(game.spent,10,'the first packet is emitted on pointer down')

  advance(runtime,.28)
  assert.equal(game.spent,10,'the hold waits for the repeat interval')

  advance(runtime,.08)
  assert.equal(game.spent,20,'a held button emits after 320ms')

  advance(runtime,.32)
  assert.equal(game.spent,30,'a held button continues at the repeat interval')

  runtime.pointer('up',2,540,700)
  advance(runtime,.8)
  assert.equal(game.spent,30,'releasing the pointer stops repeat')
})

test('a second finger can hold eject while the first finger steers',()=>{
  const {runtime,game}=makeRuntime()
  runtime.pointer('down',1,80,700)
  runtime.pointer('move',1,125,700)
  pressEject(runtime,2)

  assert.equal(game.spent,10,'the second pointer can activate eject')
  assert.ok(runtime.state.stick && runtime.state.stick.id===1,'the first pointer still owns the movement stick')
  const startX=game.me.x
  advance(runtime,.36)
  assert.equal(game.spent,20,'eject repeats while another pointer controls movement')
  assert.ok(game.me.x>startX,'movement remains active during the second pointer hold')

  runtime.pointer('up',2,540,700)
  advance(runtime,.4)
  assert.equal(game.spent,20,'releasing the action finger leaves the movement finger intact and stops eject')
  assert.ok(runtime.state.stick && runtime.state.stick.id===1)
})

test('eject repeats only while the round is active and stops when paused',()=>{
  const {runtime,game}=makeRuntime()
  pressEject(runtime)
  runtime.act('pause')
  advance(runtime,.8)
  assert.equal(game.spent,10,'pause cancels the held action')

  runtime.act('resume')
  advance(runtime,.4)
  assert.equal(game.spent,10,'resume does not resurrect an old hold')
})

test('eject hold respects the minimum mass and can emit after gaining enough mass',()=>{
  const {runtime,game}=makeRuntime(30)
  pressEject(runtime)
  assert.equal(game.spent,0,'a player below the 32 Token minimum cannot eject')

  game.me.cells[0].mass=45
  game.me.mass=45
  runtime.pointer('up',2,540,700)
  pressEject(runtime)
  assert.equal(game.spent,10,'eject becomes available once a cell reaches 32 Token')
})

test('keyboard Q ejects once per press and repeats while held',()=>{
  const {runtime,game}=makeRuntime()
  runtime.key('KeyQ',true)
  assert.equal(game.spent,10,'Q ejects immediately on key down')

  advance(runtime,.36)
  assert.equal(game.spent,20,'holding Q repeats at the same interval as touch')

  runtime.key('KeyQ',false)
  advance(runtime,.4)
  assert.equal(game.spent,20,'key up stops repeated ejects')
})
