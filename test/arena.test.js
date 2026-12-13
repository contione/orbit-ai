const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const skins=require('../mini/catalog')
const arena=require('../mini/arena')
const dt=1/60
function game(n=1) {
  let seed=364
  const g=arena(skins.slice(0,n),'小星',()=>((seed=seed*16807%2147483647)/2147483647))
  g.food.length=0
  return g
}
function advance(g,seconds,dx=0) {
  for(let i=0;i<seconds*60;i++) g.step(dt,dx,0)
}
test('all 67 skins are unique with 192 x 192 local PNGs',()=>{
  assert.equal(new Set(skins.map(a=>a.id)).size,skins.length)
  assert.ok(skins.length>=67)
  for(const id of ['openai','gemini','kimi','claude','qwen','deepseek','manus','cursor','codex']) {
    assert.ok(skins.some(a=>a.id===id))
  }
  for(const a of skins){
    const png=fs.readFileSync(__dirname+'/../mini/assets/icons/'+a.id+'.png')
    assert.equal(png.readUInt32BE(16),192)
    assert.equal(png.readUInt32BE(20),192)
  }
})
test('every skin has a model and burst tier, including the custom Astra preset',()=>{
  assert.ok(skins.every(a=>a.model && a.mode))
  const astra=skins.find(a=>a.id==='openai')
  assert.equal(astra.model,'GPT-6.3-Astra')
  assert.equal(astra.mode,'xhigh')
  assert.equal(skins.find(a=>a.id==='claude').model,'Claude Opus 4.6')
})
test('ejected tokens move, cost 10, respect the pickup lock and can be recovered',()=>{
  const g=game()
  assert.ok(g.eject())
  assert.equal(g.spent,10)
  assert.equal(g.me.mass,90)
  assert.equal(g.food.length,1)
  assert.equal(g.eject(),false)
  const packet=g.food[0], start=packet.x
  advance(g,.2)
  assert.ok(packet.x>start+70)
  Object.assign(packet,{x:g.me.x,y:g.me.y,vx:0,vy:0})
  advance(g,.3)
  assert.equal(g.me.mass,90)
  advance(g,.4)
  assert.equal(g.food.length,0)
  assert.equal(g.me.mass,100)
  assert.equal(g.stolen,0)
})
test('a stolen packet is consumed once and restores dash',()=>{
  const g=game(2)
  const bot=g.pilots[1]
  assert.ok(g.eject(bot))
  assert.ok(g.dash())
  Object.assign(g.food[0],{x:g.me.x,y:g.me.y,vx:0,vy:0})
  g.step(dt)
  assert.equal(g.food.length,0)
  assert.equal(g.me.mass,110)
  assert.equal(g.collected,10)
  assert.equal(g.stolen,10)
  assert.equal(g.me.cooldown,0)
  assert.ok(g.dash())
})
test('burst pulls distant tokens and an unclaimed packet expires',()=>{
  const g=game()
  g.food.push({kind:'token',x:1500,y:1588})
  advance(g,.2)
  assert.equal(g.food[0].y,1588)
  assert.ok(g.dash())
  g.step(dt)
  assert.ok(g.me.burstLabel>1)
  assert.ok(g.food[0].y<1588)
  g.food.length=0
  advance(g,1)
  g.eject()
  advance(g,13)
  assert.equal(g.food.length,0)
  assert.equal(g.me.mass,90)
})
test('dash moves, cools down and respects walls',()=>{
  const g=game()
  assert.ok(g.dash())
  advance(g,.5)
  assert.ok(g.me.x>1700)
  assert.ok(!g.dash())
  advance(g,10,1)
  assert.equal(g.me.x,g.size-g.radius(g.me.mass))
  assert.ok(g.dash())
})
test('split halves separate and merge after six seconds with conserved mass',()=>{
  const g=game()
  assert.ok(g.split())
  assert.ok(!g.split())
  advance(g,.3)
  assert.ok(g.me.cells[1].x-g.me.cells[0].x>120)
  assert.equal(g.me.cells.length,2)
  advance(g,5.8)
  assert.equal(g.me.cells.length,1)
  assert.equal(g.me.mass,100)
})
test('standard, gold and lightning tokens',()=>{
  const g=game()
  for (const kind of ['gold','bolt','token']) g.food.push({x:1500,y:1500,kind})
  g.step(dt)
  assert.equal(g.me.mass,124)
  assert.equal(g.collected,24)
  assert.equal(g.me.haste,4)
  advance(g,4.1)
  assert.equal(g.me.haste,0)
})
function contact(g,mass) {
  const bot=g.pilots[1]
  Object.assign(bot,{mass,think:10,dx:0,dy:0,shield:0})
  Object.assign(bot.cells[0],{x:g.me.x,y:g.me.y,mass})
}
test('spawn protection and 20% threshold, elimination and bot respawn',()=>{
  const g=game(2)
  contact(g,50)
  g.step(dt)
  assert.equal(g.kills,0)
  g.me.shield=0
  contact(g,90)
  g.step(dt)
  assert.equal(g.kills,0)
  contact(g,50)
  g.step(dt)
  assert.equal(g.kills,1)
  assert.equal(g.me.mass,140)
  assert.ok(g.pilots[1].shield>0)
  contact(g,180)
  g.step(dt)
  assert.match(g.end,/吞噬了你/)
  assert.equal(g.peak,140)
  assert.equal(g.rank,2)
  const time=g.time
  advance(g,1)
  assert.equal(g.time,time)
})
test('a surviving half can continue and grow back',()=>{
  const g=game(2)
  g.split()
  advance(g,.5)
  g.me.shield=0
  contact(g,65)
  g.pilots[1].cells[0].x=g.me.cells[0].x
  g.step(dt)
  assert.equal(g.me.cells.length,1)
  assert.equal(g.me.mass,50)
  assert.equal(g.end,'')
  assert.equal(g.split(),false)
})
test('late-game cells stay inside the arena without capping their score',()=>{
  const g=game()
  const c=g.me.cells[0]
  g.spikes.length=0
  c.mass=g.me.mass=1e6
  c.x=c.y=0
  g.step(dt)
  const r=g.radius(c.mass)
  assert.equal(r,g.size/12)
  assert.ok(c.x>=r && c.y>=r)
  assert.ok(g.me.mass>900000)
})
test('full ten-minute match, real bots, rank and final whistle',()=>{
  let seed=27
  const g=arena(skins,'player',()=>((seed=seed*16807%2147483647)/2147483647))
  assert.equal(g.pilots.length,24)
  assert.equal(g.time,600)
  // Keep the player safe to isolate the timeout branch from elimination.
  g.me.shield=g.duration+1
  advance(g,599,1)
  assert.equal(g.end,'')
  assert.ok(g.order[0].mass>155)
  advance(g,1)
  assert.equal(g.time,0)
  assert.ok(g.end)
  assert.equal(g.order[g.rank-1],g.me)
  for(const a of g.pilots) assert.ok(a.mass>0 && Number.isFinite(a.x) && Number.isFinite(a.y))
})
test('the top player wins on timeout',()=>{
  const g=game()
  advance(g,g.duration)
  assert.equal(g.end,'登顶成功！')
})
