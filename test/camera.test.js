const {test}=require('node:test')
const assert=require('node:assert/strict')
const arena=require('../mini/arena')
const skins=require('../mini/catalog')
const drawField=require('../mini/field')

function scene(w,h,mass,top=0) {
  let seed=364
  const game=arena(skins.slice(0,1),'test',()=>((seed=seed*16807%2147483647)/2147483647))
  game.food.length=game.spikes.length=0
  const {me}=game
  me.mass=me.cells[0].mass=mass
  me.shield=0
  const state={w,h,top,game,map:'grid',t:0}
  const noop=()=>{}
  const ctx={createLinearGradient:()=>({addColorStop:noop})}
  for (const name of 'save restore translate rotate scale beginPath closePath clip moveTo lineTo arc quadraticCurveTo fillRect'.split(' ')) ctx[name]=noop
  const p={ctx,frame:{},box:noop,disk:noop,text:noop,ball:noop,crown:noop,token:noop,
    brand:noop,icon:noop,hit:noop,line:noop,skillFace:noop,path:noop}
  function render(reduced=false) {
    drawField(p,state,{reduced})
    const {x,y,zoom}=state.camera
    return me.cells.map(c=>({
      x:x+(c.x-me.x)*zoom,y:y+(c.y-me.y)*zoom,r:game.radius(c.mass)*zoom
    }))
  }
  return {game,state,render}
}

test('growing through the old radius limit never shrinks a settled ball on screen',()=>{
  const {game,render}=scene(1280,720,45)
  let last=0
  for (const mass of [45,100,770,780,1200,3000,5000,10000,20000,1e6]) {
    game.me.mass=game.me.cells[0].mass=mass
    const [{r}]=render(true)
    assert.ok(r>=last)
    last=r
  }
})

test('heavy halves look smaller, then the camera returns gradually after merging',()=>{
  for (const mass of [10000,1e6]) {
    const {game,state,render}=scene(1280,720,mass)
    const [source]=render()
    const initial=state.camera.zoom
    game.split()
    for(let i=0;i<24;i++) {
      game.step(1/60)
      const [a,b]=render()
      assert.equal(a.r,b.r)
      assert.ok(a.r<source.r)
    }
    const wide=state.camera.zoom
    assert.ok(wide<initial)
    render()
    assert.equal(state.camera.zoom,wide)
    while (game.me.cells.length>1 && game.time>590) {
      game.step(1/60)
      render()
    }
    assert.equal(game.me.cells.length,1)
    assert.ok(state.camera.zoom<initial)
    for(let i=0;i<90;i++) {
      game.step(1/60)
      render()
    }
    assert.ok(state.camera.zoom>initial*.99)
  }
})

test('rapid splits stay in frame in both orientations, including at a wall',()=>{
  for (const [w,h,top] of [[390,844,60],[844,390,0]]) {
    for (const atWall of [false,true]) {
      const {game,render}=scene(w,h,10000,top)
      const {me}=game
      if (atWall) me.cells[0].x=me.cells[0].y=me.x=me.y=game.size-game.radius(me.mass)
      game.steer(w<h?1:0,w<h?0:1)
      render()
      for (let i=0;i<80;i++) {
        if (i<20 && i%5===0) assert.ok(game.split())
        game.step(1/60)
        for (const {x,y,r} of render()) {
          assert.ok(x-r>=0 && x+r<=w)
          assert.ok(y-r>=top && y+r<=h)
        }
      }
      assert.equal(me.cells.length,16)
      const across=me.cells.map(c=>w<h?c.y:c.x)
      assert.ok(Math.max(...across)-Math.min(...across)>game.radius(me.cells[0].mass))
    }
  }
})

test('rotating the viewport resets framing without waiting for the next step',()=>{
  const {game,state,render}=scene(844,390,5000)
  game.split()
  render()
  Object.assign(state,{w:390,h:844,top:60})
  const cells=render()
  assert.ok(cells.every(c=>c.x>=c.r && c.x+c.r<=390 && c.y-c.r>=60 && c.y+c.r<=844))
  assert.deepEqual(render(true),cells)
})
