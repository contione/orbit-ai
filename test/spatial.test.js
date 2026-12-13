const {test}=require('node:test')
const assert=require('node:assert/strict')
const skins=require('../mini/catalog')
const createArena=require('../mini/arena')

function makeArena(count=1) {
  let seed=27
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const game=createArena(skins.slice(0,count),'空间测试',random)
  game.me.shield=100
  game.food.length=0
  const cell=game.me.cells[0]
  Object.assign(cell,{x:119,y:1500,mass:100,vx:0,vy:0})
  Object.assign(game.me,{x:119,y:1500,mass:100,dx:0,dy:0,aimX:1,aimY:0})
  return game
}

test('two pilots can collect different packets after a same-tick index shift',()=>{
  const game=makeArena(2)
  const bot=game.pilots[1]
  Object.assign(bot,{think:1,dx:0,dy:0,mass:100})
  Object.assign(bot.cells[0],{x:800,y:1500,mass:100,vx:0,vy:0})
  const packet=x=>({kind:'packet',owner:bot,age:1,x,y:1500,vx:0,vy:0})
  const spare=packet(1300)
  game.food.push(packet(119),packet(800),spare)
  game.step(1/60)
  assert.equal(game.me.mass,110)
  assert.equal(game.stolen,10)
  assert.equal(bot.mass,110)
  assert.equal(game.food.length,1)
  assert.strictEqual(game.food[0],spare)
})

test('equal masses use pilot order even after a bot led the rankings',()=>{
  const game=makeArena(2)
  const bot=game.pilots[1]
  bot.think=1
  bot.cells[0].mass=120
  game.step(1/60)
  assert.equal(game.rank,2)
  bot.cells[0].mass=100
  game.step(1/60)
  assert.equal(game.rank,1)
  assert.strictEqual(game.order[0],game.me)
})

test('indexed food sees both sides of a cell edge and tracks direct coordinate changes',()=>{
  const game=makeArena()
  const token={kind:'token',x:120.5,y:1500}
  game.food.push(token)
  assert.ok(Array.isArray(game.food))
  assert.strictEqual(game.food[0],token)
  game.step(1/60)
  assert.equal(game.me.mass,102)
  assert.equal(game.collected,2)

  // Public food entries remain mutable. Moving an indexed item into range
  // updates its bucket immediately before the next simulation step.
  const moved={kind:'gold',x:1000,y:1000}
  game.food.push(moved)
  moved.x=120
  moved.y=1500
  game.step(1/60)
  assert.equal(game.me.mass,122)
  assert.equal(game.collected,22)
})

test('lightning attraction reindexes a token when it crosses a cell boundary',()=>{
  const game=makeArena()
  const token={kind:'token',x:202,y:1500}
  game.food.push(token)
  const startMass=game.me.mass
  game.me.haste=4
  game.step(1/60)
  assert.ok(token.x<202)
  for(let i=0;i<50&&game.me.mass===startMass;i++) game.step(1/60)
  assert.equal(game.me.mass,startMass+2)
  assert.equal(game.collected,2)
})

test('ejected packets move across buckets, expire, and leave the index usable',()=>{
  const game=makeArena()
  game.spikes.length=0 // Keep the entire flight path clear for the expiry check.
  assert.ok(game.eject())
  const packet=game.food[0]
  const start=packet.x
  for(let i=0;i<30;i++) game.step(1/60)
  assert.ok(packet.x>start+180)
  for(let i=0;i<720;i++) game.step(1/60)
  assert.equal(game.food.length,0)

  const token={kind:'token',x:120,y:1500}
  game.food.push(token)
  game.step(1/60)
  assert.equal(game.collected,2)
  assert.equal(game.me.mass,92)
})

test('consumed food respawn updates its bucket while keeping array identity',()=>{
  const game=makeArena()
  const token={kind:'gold',x:119,y:1500}
  game.food.push(token)
  game.step(1/60)
  assert.equal(game.me.mass,120)
  assert.equal(game.food.length,1)
  assert.strictEqual(game.food[0],token)
  assert.ok(Math.hypot(token.x-game.me.x,token.y-game.me.y)>300)

  const list=game.food
  list.splice(0,1,{kind:'token',x:120,y:1500})
  game.step(1/60)
  assert.equal(game.me.mass,122)
})
