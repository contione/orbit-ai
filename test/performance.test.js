const test=require('node:test')
const assert=require('node:assert/strict')
const createRuntime=require('../mini/runtime')
const arena=require('../mini/arena')
const catalog=require('../mini/catalog')

function session(){
  const music=[]
  const ctx={setTransform(){}}
  const canvas={getContext:()=>ctx}
  let paints=0
  const surface={frame:{hover:''},version:0}
  const render=()=>{paints++}
  const runtime=createRuntime({canvas,idle:true,load:()=>null,save(){},
    effects:{status:()=>'ready',play(){},stop(){},soundtrack:on=>music.push(on)}
  },catalog,arena,()=>surface,render,render,render)
  runtime.resize(390,844,3)
  runtime.act('start')
  runtime.state.game.me.shield=runtime.state.game.duration
  return {runtime,canvas,paintCount:()=>paints,surface,music}
}
test('slow frames lower physical resolution only and normal frames restore it',()=>{
  const {runtime,canvas}=session()
  assert.equal(canvas.width,780)
  for(let i=0;i<120;i++) runtime.tick(1/30)
  assert.ok(canvas.width>=390 && canvas.width<780)
  assert.equal(runtime.state.w,390)
  assert.ok(Math.abs(runtime.state.game.time-(runtime.state.game.duration-4))<.01)
  for(let i=0;i<2000;i++) runtime.tick(1/60)
  assert.equal(canvas.width,780)
})
test('paused screen is idle until an asset loads, background audio tracks play state',()=>{
  const {runtime,paintCount,surface,music}=session()
  assert.deepEqual(music,[true])
  runtime.act('pause')
  const mark=paintCount()
  for(let i=0;i<15;i++) runtime.tick(.08)
  assert.equal(paintCount(),mark)
  surface.version++
  runtime.tick(.08)
  assert.equal(paintCount(),mark+2)
  runtime.act('music')
  runtime.act('resume')
  assert.equal(music.at(-1),false)
  runtime.act('pause')
  runtime.act('music')
  runtime.act('resume')
  assert.equal(music.at(-1),true)
  runtime.state.game.time=.01
  runtime.tick(.04)
  assert.equal(music.at(-1),false)
})
test('large high-DPI viewports stay crisp in UI screens and gameplay',()=>{
  const {runtime,canvas}=session()
  runtime.act('home')
  runtime.resize(1920,1080,2)
  assert.equal(canvas.width,3840)
  assert.equal(canvas.height,2160)
  runtime.act('start')
  assert.equal(canvas.width,3840)
  runtime.resize(2560,1440,2)
  assert.ok(canvas.width>=3800 && canvas.width<5120)
  runtime.act('pause')
  assert.equal(canvas.width,5120)
})
