const {test}=require('node:test')
const assert=require('node:assert/strict')
const skins=require('../mini/catalog')
const createArena=require('../mini/arena')

const dt=1/60

function game(count=1) {
  let seed=712
  const g=createArena(skins.slice(0,count),'Push tester',()=>((seed=seed*16807%2147483647)/2147483647))
  g.food.length=0
  g.spikes.length=0
  g.spikes.push({x:1500,y:1500,r:58,cooldown:0})
  for(const p of g.pilots.slice(1)) {
    p.shield=999
    p.think=999
    p.dx=p.dy=0
  }
  return g
}

function pellet(g,x,y,vx,vy) {
  const owner=g.me
  g.food.push({kind:'packet',owner,source:owner.cells[0],age:0,x,y,vx,vy})
  return g.food[g.food.length-1]
}

function advance(g,seconds) {
  for(let i=0;i<Math.round(seconds/dt);i++) g.step(dt)
}

test('idle aim, shot and spike motion agree in cardinal and diagonal directions',()=>{
  for (const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0],[3,-4],[-4,3]]) {
    const g=game(),spike=g.spikes[0]
    const len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len
    const x=g.me.x+ux*200,y=g.me.y+uy*200
    Object.assign(spike,{x,y})
    g.steer(dx,dy)
    g.step(dt,0,0)
    const shooter=g.rearCell()
    assert.ok(g.eject())
    const f=g.food[0]
    assert.strictEqual(f.source,shooter)
    assert.equal(f.vx,ux*1400)
    assert.equal(f.vy,uy*1400)
    advance(g,.3)
    assert.equal(g.food.length,0)
    assert.ok((spike.x-x)*ux+(spike.y-y)*uy>80)
    assert.ok(Math.abs((spike.x-x)*uy-(spike.y-y)*ux)<1e-8)
  }
})

test('one pellet pushes a spike once and is consumed',()=>{
  const g=game(),spike=g.spikes[0]
  const start=spike.x
  const f=pellet(g,start-20,spike.y,1400,0)

  advance(g,.2)

  assert.ok(spike.x>start,'the spike moves in the pellet direction')
  assert.ok(!g.food.includes(f),'the impacting pellet is consumed')
  const coasting=spike.x
  advance(g,1.3)
  const pushed=spike.x
  assert.ok(pushed>coasting && pushed-start<200)
  advance(g,.2)
  assert.equal(spike.x,pushed,'one pellet cannot push the spike repeatedly')
})

test('successive pellets add another push to the same spike',()=>{
  const g=game(),spike=g.spikes[0]
  const start=spike.x
  pellet(g,start-20,spike.y,1400,0)
  advance(g,.2)
  const firstPush=spike.x
  const firstRadius=spike.r

  pellet(g,spike.x-20,spike.y,1400,0)
  advance(g,.2)

  assert.ok(firstPush>start)
  assert.ok(spike.x>firstPush+100,'the second pellet adds momentum in the same direction')
  assert.ok(firstRadius>58 && spike.r>firstRadius)
})

test('repeated pushes at a wall have bounded growth and reset on a burst',()=>{
  const g=game(),spike=g.spikes[0]
  spike.x=g.size-spike.r
  for(let i=0;i<10;i++) {
    pellet(g,spike.x-60,spike.y,1400,0)
    g.step(dt)
    assert.ok(spike.x+spike.r<=g.size)
  }
  assert.equal(spike.r,70)
  Object.assign(g.me.cells[0],{x:spike.x,y:spike.y,mass:150})
  g.step(dt)
  assert.equal(g.me.cells.length,4)
  assert.equal(spike.r,58)
  assert.equal(spike.vx,0)
  assert.ok(spike.cooldown>0)
})

test('a missed pellet and a pellet hitting a cooling spike do not push it',()=>{
  const g=game(),spike=g.spikes[0]
  const start=spike.x
  pellet(g,start-20,spike.y+180,1400,0)
  advance(g,.2)
  assert.equal(spike.x,start,'a pellet that misses the spike has no effect')

  spike.cooldown=2
  pellet(g,spike.x-20,spike.y,1400,0)
  advance(g,.2)
  assert.equal(spike.x,start,'a cooling spike ignores pellet hits')
})

test('a pushed spike stays inside the arena at the wall',()=>{
  const g=game(),spike=g.spikes[0]
  spike.x=g.size-spike.r
  spike.y=1500
  pellet(g,spike.x-20,spike.y,1400,0)
  advance(g,.2)

  assert.ok(spike.x<=g.size-spike.r)
  assert.ok(spike.x>=spike.r)
})

test('a pushed spike bursts an opponent into four cells on contact',()=>{
  const g=game(2),spike=g.spikes[0],bot=g.pilots[1]
  bot.shield=0
  bot.think=999
  bot.mass=180
  bot.cells=[{x:spike.x+150,y:spike.y,mass:180,vx:0,vy:0}]
  pellet(g,spike.x-20,spike.y,1400,0)
  advance(g,.2)

  assert.equal(bot.cells.length,4)
  assert.equal(bot.cells.reduce((sum,c)=>sum+c.mass,0),180)
})
