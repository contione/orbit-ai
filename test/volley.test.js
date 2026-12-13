const {test}=require('node:test')
const assert=require('node:assert/strict')
const skins=require('../mini/catalog')
const createArena=require('../mini/arena')
const createRuntime=require('../mini/runtime')

const dt=1/60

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
  const runtime=createRuntime(platform,skins.slice(0,1),createArena,paint,()=>{},field,()=>{})
  runtime.resize(600,800,1)
  runtime.act('start')
  const game=runtime.state.game
  game.food.length=0
  game.spikes.length=0
  game.me.shield=game.duration+1
  return {runtime,game}
}

function pair(game,{rearMass=70,frontMass=60,rearX=1300,frontX=1500,rearY=1500,frontY=1500}={}) {
  const player=game.me
  player.cells=[
    {x:rearX,y:rearY,mass:rearMass,vx:0,vy:0},
    {x:frontX,y:frontY,mass:frontMass,vx:0,vy:0}
  ]
  player.mass=rearMass+frontMass
  player.x=(rearMass*rearX+frontMass*frontX)/player.mass
  player.y=(rearMass*rearY+frontMass*frontY)/player.mass
  player.dx=player.dy=0
  player.aimX=1
  player.aimY=0
  player.merge=5.9
  return player.cells
}

function packets(game) {
  return game.food.filter(item=>item.owner===game.me && item.kind==='packet')
}

function advance(runtime,seconds) {
  for(let i=0;i<Math.round(seconds*60);i++) runtime.tick(dt)
}

test('a split cell can feed its sibling across a 200-unit gap',()=>{
  const {game}=session()
  const [rear,front]=pair(game)

  assert.ok(game.eject())
  const packet=packets(game)[0]
  assert.equal(packet.source,rear)
  assert.ok(packet.vx>0)
  assert.equal(rear.mass,60)
  assert.equal(front.mass,60)

  for(let i=0;i<90 && packets(game).length;i++) game.step(dt)
  assert.equal(front.mass,70)
  assert.equal(rear.mass,60)
  assert.equal(packets(game).length,0)
  assert.equal(game.me.mass,130)
})

test('a cell below 32 Token cannot eject even when its sibling is large',()=>{
  const {game}=session()
  const [rear,front]=pair(game,{rearMass:30,frontMass:70})

  assert.equal(game.eject(),false)
  assert.equal(rear.mass,30)
  assert.equal(front.mass,70)
  assert.equal(packets(game).length,0)
})

test('a small rightward joystick nudge feeds the cell on the right from the left cell',()=>{
  const {runtime,game}=session()
  const [rear,front]=pair(game,{rearX:1200,frontX:1650})
  runtime.pointer('down',1,80,400)
  runtime.pointer('move',1,98,400)
  runtime.key('KeyQ',true)

  assert.equal(packets(game).length,1)
  assert.equal(packets(game)[0].source,rear)
  assert.ok(packets(game)[0].vx>0)
  assert.equal(front.mass,60)
  assert.equal(rear.mass,60)
})

test('a full rightward push and keyboard right use the rear cell as the feeder',()=>{
  for(const input of ['touch','keyboard']) {
    const {runtime,game}=session()
    const [rear,front]=pair(game,{rearX:1200,frontX:1650})
    if(input==='touch') {
      runtime.pointer('down',1,80,400)
      runtime.pointer('move',1,180,400)
      runtime.key('KeyQ',true)
    } else {
      runtime.key('ArrowRight',true)
      runtime.key('KeyQ',true)
    }
    assert.equal(packets(game).length,1)
    assert.equal(packets(game)[0].source,rear)
    assert.ok(packets(game)[0].vx>0)
    assert.equal(rear.mass,60)
    assert.equal(front.mass,60)
  }
})

test('F makes two split cells feed each other with two packets',()=>{
  const {runtime,game}=session()
  const [rear,front]=pair(game,{rearX:1200,frontX:1650})
  runtime.key('KeyF',true)

  assert.equal(packets(game).length,2)
  assert.deepEqual(new Set(packets(game).map(packet=>packet.source)),new Set([rear,front]))
  assert.ok(packets(game).every(packet=>packet.x>rear.x && packet.x<front.x))
  assert.ok(packets(game).some(packet=>packet.vx>0))
  assert.ok(packets(game).some(packet=>packet.vx<0))
  assert.equal(rear.mass,60)
  assert.equal(front.mass,50)
})

test('releasing, cancelling, or pausing a held feed stops repeat ejections',()=>{
  for(const stop of ['release','cancel','pause']) {
    const {runtime,game}=session()
    runtime.pointer('down',1,80,400)
    runtime.pointer('down',2,540,740)
    const initial=game.spent
    if(stop==='release') runtime.pointer('up',2,540,740)
    if(stop==='cancel') runtime.pointer('cancel',2,540,740)
    if(stop==='pause') runtime.act('pause')
    advance(runtime,.5)
    assert.equal(game.spent,initial,stop+' stops repeated ejections')
  }
})

test('Q makes two stationary split cells feed each other after a turn',()=>{
  const {runtime,game}=session()
  const [rear,front]=pair(game,{rearX:1300,frontX:1500})
  runtime.key('ArrowUp',true)
  runtime.tick(dt)
  runtime.key('ArrowUp',false)
  runtime.key('KeyQ',true)

  assert.equal(packets(game).length,2)
  assert.deepEqual(new Set(packets(game).map(packet=>packet.source)),new Set([rear,front]))
  assert.ok(packets(game).every(packet=>Math.abs(packet.vy)<1e-6))
  assert.ok(packets(game).some(packet=>packet.vx<0))
  assert.ok(packets(game).some(packet=>packet.vx>0))
  runtime.key('KeyQ',false)
  assert.equal(game.me.mass,110)
  advance(runtime,.3)
  assert.equal(packets(game).length,0)
  assert.equal(rear.mass,70)
  assert.equal(front.mass,60)
})

test('an undersized sibling can receive but cannot send in a center volley',()=>{
  const {runtime,game}=session()
  const [rear,front]=pair(game,{rearMass:30})
  runtime.key('KeyQ',true)
  runtime.key('KeyQ',false)
  assert.equal(packets(game).length,1)
  assert.equal(packets(game)[0].source,front)
  advance(runtime,.3)
  assert.equal(rear.mass,40)
  assert.equal(front.mass,50)
})

test('a single cell keeps the last aim after stopping',()=>{
  const {runtime,game}=session()
  runtime.key('ArrowUp',true)
  runtime.tick(dt)
  runtime.key('ArrowUp',false)
  runtime.key('KeyQ',true)
  assert.equal(packets(game).length,1)
  assert.ok(packets(game)[0].vy<0)
})
