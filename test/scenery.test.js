const {test}=require('node:test')
const assert=require('node:assert/strict')
const {scenery,radar}=require('../mini/scenery')

function scene(x,y,reduced=false) {
  const images={},edges=[]
  const noop=()=>{}
  const ctx={
    save:noop,restore:noop,translate:noop,rotate:noop,fillRect:noop,
    beginPath:noop,moveTo:noop,lineTo:noop,clip:noop,
    createLinearGradient:()=>({addColorStop:noop})
  }
  const p={ctx,image:(id,x,y)=>{images[id]={x,y}},disk:noop,box:noop,path:noop,
    line:(points,width,color)=>{if(color==='#ff8fa4') edges.push(points)}}
  scenery(p,{w:1000,h:700,game:{me:{x,y},size:3000,duration:600,time:590}},1,500-x,350-y,reduced)
  return {images,edges}
}

test('planets move faster than the distant nebula but slower than the arena',()=>{
  const start=scene(1500,1500), end=scene(1600,1500)
  const delta=id=>start.images[id].x-end.images[id].x
  assert.ok(0<delta('nebula') && delta('nebula')<delta('rings') && delta('rings')<100)
  assert.deepEqual(scene(1600,1500,true).images,scene(1500,1500,true).images)
})
test('boundary warnings only appear at visible walls',()=>{
  assert.equal(scene(1500,1500).edges.length,0)
  assert.equal(scene(2750,1500).edges.length,1)
  assert.equal(scene(100,90).edges.length,2)
})
test('nearby radar respects split-cell risk and ignores distant pilots',()=>{
  const colors=[],noop=()=>{}
  const p={ctx:{save:noop,restore:noop,translate:noop,rotate:noop},disk:(x,y,r,color)=>colors.push(color),line:noop,mint:'cyan',coral:'red'}
  const pilot=(x,mass)=>({x,y:1000,cells:[{mass}]})
  const me=pilot(1000,50)
  Object.assign(me,{aimX:1,aimY:0})
  me.cells.push({mass:100})
  radar(p,{me,order:[me,pilot(1220,60),pilot(1130,40),pilot(2800,500)]},80,80,50)
  assert.deepEqual(colors.slice(-3),['red','#b5adff','cyan'])
})
test('the radar viewport tracks zoom and stops at the arena wall',()=>{
  const noop=()=>{},frames=[]
  const ctx={save:noop,restore:noop,beginPath:noop,arc:noop,clip:noop,translate:noop,rotate:noop}
  const p={ctx,disk:noop,line:noop,box:(x,y,w,h)=>frames.push([x,y,w,h])}
  const me={x:1500,y:1500,aimX:1,aimY:0}
  const game={me,order:[me],size:3000}
  const camera={w:800,h:660,top:60,x:400,y:360,zoom:1}
  radar(p,game,100,100,59,camera)
  camera.zoom=.5
  radar(p,game,100,100,59,camera)
  me.x=200
  radar(p,game,100,100,59,camera)
  assert.deepEqual(frames,[[100,100,40,30],[100,100,80,60],[115,100,50,60]])
})
