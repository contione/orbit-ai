const {test}=require('node:test')
const assert=require('node:assert/strict')
const skins=require('../mini/catalog')
const createArena=require('../mini/arena')

const dt=1/60

function arena(pilots=1) {
  let seed=173
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const game=createArena(skins.slice(0,pilots),'喂球测试',random)
  game.food.length=0
  game.spikes.length=0
  game.me.shield=game.duration+1
  return game
}

function pair(game,{rearMass=70,frontMass=60,rearX=1300,frontX=1700,rearY=1500,frontY=1500}={}) {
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

function advance(game,seconds) {
  for(let i=0;i<Math.round(seconds*60);i++) game.step(dt)
}

test('a large cell can swallow multiple overlapping siblings immediately in either order',()=>{
  for(const reverse of [false,true]) {
    const game=arena()
    const [big,small]=pair(game,{rearMass:90,frontMass:30,rearX:1500,frontX:1515})
    const distant={...small,x:1700}
    game.me.cells.push({...small,x:1485},distant)
    if(reverse) game.me.cells.reverse()
    game.step(dt)
    assert.equal(game.me.cells.length,2)
    assert.ok(game.me.cells.includes(distant))
    assert.equal(big.mass,150)
    assert.equal(game.me.mass,180)
    assert.ok(game.me.merge>5)
  }
})

test('overlap needs a 20 percent advantage until normal merging unlocks',()=>{
  for (const mass of [59,60]) {
    const game=arena()
    pair(game,{rearMass:mass,frontMass:50,rearX:1500,frontX:1510})
    game.step(dt)
    assert.equal(game.me.cells.length,mass===60?1:2)
    assert.equal(game.me.mass,mass+50)
  }
})

test('the timer permits contact merging without absorbing a distant cell',()=>{
  const game=arena()
  pair(game,{rearMass:50,frontMass:50})
  game.me.merge=dt
  game.step(dt)
  assert.equal(game.me.cells.length,2)
  advance(game,1)
  assert.equal(game.me.cells.length,1)
  assert.equal(game.me.mass,100)
})

test('a rear cell ejects mass and the leading cell grows only after receiving it',()=>{
  const game=arena()
  const [rear,front]=pair(game,{rearMass:70,frontMass:60})
  assert.ok(game.eject())
  const packet=game.food[0]
  assert.equal(packet.owner,game.me)
  assert.equal(rear.mass,60)
  assert.equal(front.mass,60)

  // The packet needs to travel across the gap before the front cell can grow.
  advance(game,.1)
  assert.equal(front.mass,60)
  advance(game,.8)
  assert.equal(front.mass,70)
  assert.equal(game.food.length,0)
  assert.equal(game.me.mass,130)
})

test('repeated feeding removes each packet from the rear and transfers both to the front',()=>{
  const game=arena()
  const [rear,front]=pair(game,{rearMass:80,frontMass:60})
  assert.ok(game.eject())
  advance(game,game.ejectInterval)
  assert.ok(game.eject())
  assert.equal(rear.mass,60)
  assert.equal(front.mass,60)

  advance(game,.9)
  assert.equal(rear.mass,60)
  assert.equal(front.mass,80)
  assert.equal(game.me.mass,140)
  assert.equal(game.food.length,0)
})

test('a full-speed split can feed the moving lead cell twice during separation',()=>{
  for (const delay of [0,6,12,18,24,30]) {
    const game=arena()
    game.split()
    const [rear,front]=game.me.cells
    for(let i=0;i<delay+54;i++) {
      if(i===delay || i===delay+12) assert.ok(game.eject())
      game.step(dt,1,0)
    }
    assert.equal(front.mass,70,'both packets received after a '+delay+' frame delay')
    assert.equal(rear.mass,30)
    assert.equal(game.me.mass,100)
    assert.equal(game.food.length,0)
  }
})

test('a close leading cell receives the packet on contact',()=>{
  const game=arena()
  const [rear,front]=pair(game,{rearMass:50,frontMass:50,rearX:1450,frontX:1530})
  assert.ok(game.eject())
  assert.equal(rear.mass,40)
  assert.equal(front.mass,50)
  advance(game,.08)
  assert.equal(front.mass,60)
  assert.equal(game.food.length,0)
})

test('the rear cell follows the facing direction when the player turns around',()=>{
  const game=arena()
  const cells=pair(game,{rearMass:70,frontMass:60,rearX:1700,frontX:1300})
  const right=cells[0],left=cells[1]
  game.steer(-1,0)
  assert.ok(game.eject())
  assert.equal(right.mass,60)
  assert.equal(left.mass,60)
  advance(game,.9)
  assert.equal(left.mass,70)
  assert.equal(right.mass,60)
})

test('a small rear cell cannot borrow mass from the leading cell to eject',()=>{
  const game=arena()
  const [rear,front]=pair(game,{rearMass:30,frontMass:70})
  assert.equal(game.eject(),false)
  assert.equal(rear.mass,30)
  assert.equal(front.mass,70)
  assert.equal(game.food.length,0)
})

test('turning after ejection does not redirect an airborne packet',()=>{
  const game=arena()
  const [rear,front]=pair(game)
  assert.ok(game.eject())
  const packet=game.food[0], start=packet.x
  game.step(dt,-1,0)
  assert.equal(game.me.aimX,-1)
  assert.ok(packet.vx>0 && packet.x>start)
  assert.equal(rear.mass,60)
  assert.equal(front.mass,60)
  assert.equal(game.food.length,1)
})

test('an offset leading cell does not receive a packet that misses its pickup range',()=>{
  const game=arena()
  const [rear,front]=pair(game,{rearMass:70,frontMass:60,rearY:1300,frontY:1700})
  assert.ok(game.eject())
  advance(game,.3)
  assert.equal(rear.mass,60)
  assert.equal(front.mass,60)
  assert.equal(game.food.length,1)
})

test('an opponent can intercept a packet between the two cells',()=>{
  const game=arena(2)
  const [rear,front]=pair(game,{rearMass:70,frontMass:60,rearX:1300,frontX:1700})
  const opponent=game.pilots[1]
  Object.assign(opponent,{x:1470,y:1500,mass:100,think:10,dx:0,dy:0,shield:0})
  Object.assign(opponent.cells[0],{x:1470,y:1500,mass:100,vx:0,vy:0})
  assert.ok(game.eject())
  advance(game,.3)
  assert.equal(front.mass,60)
  assert.equal(opponent.mass,110)
  assert.equal(game.food.length,0)
})
