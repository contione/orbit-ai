const {test}=require('node:test')
const assert=require('node:assert/strict')
const skins=require('../mini/catalog')
const createArena=require('../mini/arena')

const dt=1/60

function game(count=1) {
  let seed=712
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const g=createArena(skins.slice(0,count),'Spike tester',random)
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

function locate(p,x,y) {
  p.x=x;p.y=y
  for(const c of p.cells) {
    c.x=x;c.y=y;c.vx=0;c.vy=0
  }
}

function advance(g,seconds) {
  for(let i=0;i<Math.round(seconds/dt);i++) g.step(dt)
}

function close(actual,expected,epsilon=.02) {
  assert.ok(Math.abs(actual-expected)<=epsilon,actual+' is not close to '+expected)
}

test('a 149 Token cell passes through a spike and leaves it available',()=>{
  const g=game()
  const spike=g.spikes[0]
  g.me.mass=149
  g.me.cells[0].mass=149
  locate(g.me,spike.x,spike.y)
  g.step(dt)
  assert.equal(g.me.cells.length,1)
  assert.equal(g.me.mass,149)
  assert.equal(spike.cooldown,0)
})

test('a 150 Token cell bursts into four equal shards without losing mass, through spawn protection',()=>{
  const g=game()
  const spike=g.spikes[0]
  g.me.mass=150
  g.me.cells[0].mass=150
  g.me.shield=7
  locate(g.me,spike.x,spike.y)
  g.step(dt)
  assert.equal(g.me.cells.length,4)
  for(const cell of g.me.cells) close(cell.mass,37.5)
  close(g.me.mass,150)
  assert.ok(spike.cooldown>11.9 && spike.cooldown<=12)
  for(const cell of g.me.cells) assert.ok(Number.isFinite(cell.vx+cell.vy))
})

test('a cooling spike does not burst a second large cell and is reusable after 12 seconds',()=>{
  const g=game()
  const spike=g.spikes[0]
  g.me.mass=150
  g.me.cells[0].mass=150
  locate(g.me,spike.x,spike.y)
  g.step(dt)
  assert.equal(g.me.cells.length,4)
  g.me.cells=[{x:spike.x,y:spike.y,mass:150,vx:0,vy:0}]
  g.me.mass=150
  advance(g,11.75)
  assert.equal(g.me.cells.length,1)
  advance(g,.3)
  assert.equal(g.me.cells.length,4)
  assert.ok(spike.cooldown>11.9 && spike.cooldown<=12)
})

test('an opponent can trigger the same spike and its cooldown protects both teams',()=>{
  const g=game(2)
  const spike=g.spikes[0], bot=g.pilots[1]
  g.me.shield=999
  bot.shield=5
  bot.mass=180
  bot.cells=[{x:spike.x,y:spike.y,mass:180,vx:0,vy:0}]
  locate(bot,spike.x,spike.y)
  g.step(dt)
  assert.equal(bot.cells.length,4)
  close(bot.mass,180)
  assert.equal(g.me.cells.length,1)
  g.me.shield=0
  g.me.mass=180
  g.me.cells=[{x:spike.x,y:spike.y,mass:180,vx:0,vy:0}]
  locate(g.me,spike.x,spike.y)
  g.step(dt)
  assert.equal(g.me.cells.length,1)
})

test('losing one of four shards does not cancel the remaining shards merging after eight seconds',()=>{
  const g=game(2)
  const spike=g.spikes[0], bot=g.pilots[1]
  g.me.mass=180
  g.me.cells[0].mass=180
  locate(g.me,spike.x,spike.y)
  g.step(dt)
  assert.equal(g.me.cells.length,4)
  const [victim,...survivors]=g.me.cells
  victim.x=spike.x-64;victim.y=spike.y
  survivors[0].x=spike.x+64;survivors[0].y=spike.y
  survivors[1].x=spike.x;survivors[1].y=spike.y-64
  survivors[2].x=spike.x;survivors[2].y=spike.y+64
  g.me.x=spike.x;g.me.y=spike.y;g.me.mass=180
  Object.assign(bot,{
    x:victim.x,y:victim.y,mass:70,cells:[{x:victim.x,y:victim.y,mass:70,vx:0,vy:0}],
    shield:0,think:999,dx:0,dy:0,aimX:1,aimY:0
  })
  g.me.shield=0
  g.spikes.length=0
  g.step(dt)
  assert.equal(g.me.cells.length,3)
  assert.equal(g.me.mass,135)
  assert.equal(g.end,'')
  locate(bot,400,400)
  advance(g,7.5)
  assert.equal(g.me.cells.length,3)
  advance(g,.6)
  assert.equal(g.me.cells.length,1)
  close(g.me.mass,135)
})

test('a spike beside two map edges cannot send any resulting shard outside the arena',()=>{
  const g=game()
  const spike=g.spikes[0]
  spike.x=24;spike.y=24
  g.me.mass=200
  g.me.cells[0].mass=200
  locate(g.me,45,45)
  g.step(dt)
  assert.equal(g.me.cells.length,4)
  for(const cell of g.me.cells) {
    const r=g.radius(cell.mass)
    assert.ok(cell.x>=r && cell.y>=r)
    assert.ok(cell.x<=g.size-r && cell.y<=g.size-r)
  }
})

test('a spike near the 16-cell cap bursts into the remaining available slots',()=>{
  const g=game()
  const spike=g.spikes[0]
  g.me.cells=Array.from({length:13},(_,i)=>({x:400+i*20,y:400,mass:40,vx:0,vy:0,merge:6}))
  g.me.cells.push({x:spike.x,y:spike.y,mass:180,vx:0,vy:0,merge:6})
  g.me.merge=6
  g.me.mass=13*40+180
  g.step(dt)
  assert.equal(g.me.cells.length,16)
  close(g.me.mass,700)
  assert.ok(spike.cooldown>11.9)
})
