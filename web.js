'use strict'
const canvas=document.querySelector('canvas')
const input=document.querySelector('input')
const search=document.querySelector('#search')
const nav=document.querySelector('nav')
const storageKey='orbitAI.v1'
let structure=''
const host={
  canvas, base:'mini/', font:'Arial, "Microsoft YaHei", sans-serif', nativeInput:true,
  touch:matchMedia('(pointer: coarse)').matches,
  load:()=>localStorage.getItem(storageKey),
  save:data=>localStorage.setItem(storageKey,data),
  image:()=>new Image(), audio:()=>new (window.AudioContext||window.webkitAudioContext)(),
  edit:(value,maxLength)=>{
    const field=maxLength===10?input:search
    field.value=value
    field.focus()
  },
  controls(buttons,s) {
    // Native focus and accessible names follow the current canvas hit targets.
    const layout=s.w+'-'+s.h+'-'+buttons.map(b=>b.id).join('|')
    if (search.value!==s.query) search.value=s.query
    if (layout!==structure) {
      structure=layout
      nav.replaceChildren()
      input.hidden=!buttons.some(b=>b.id==='nickname')
      search.hidden=!buttons.some(b=>b.id==='search')
      for (const b of buttons) {
        let el
        if (b.id==='search') {
          el=search
          Object.assign(search.style,{fontSize:Math.max(16,b.h*.44)+'px',paddingLeft:b.h*.4+'px'})
        } else if (b.id==='nickname') {
          el=input
          Object.assign(input.style,{fontSize:Math.max(16,b.h*.43)+'px',
            paddingLeft:b.h*1.24+'px',paddingRight:b.h*.3+'px'})
        } else {
          el=document.createElement('button')
          el.dataset.id=b.id
          el.onclick=()=>game.act(b.id)
          nav.append(el)
        }
        Object.assign(el.style,{left:b.x+'px',top:b.y+'px',width:b.w+'px',height:b.h+'px'})
      }
    }
    let index=0
    for(const b of buttons) {
      if (b.id==='nickname'||b.id==='search') continue
      const btn=nav.children[index++]
      if(btn.ariaLabel!==b.label) btn.setAttribute('aria-label',b.label)
      if (b.id==='catalog'||b.id.startsWith('select:')) {
        const left=b.x+'px',top=b.y+'px'
        if(btn.style.left!==left) btn.style.left=left
        if(btn.style.top!==top) btn.style.top=top
      }
    }
  }
}
const game=createRuntime(host,catalog,createArena,createPaint,drawLobby,drawField,drawPanel)
input.value=game.state.name
input.oninput=()=>game.rename(input.value)
search.oninput=()=>game.rename(search.value)
input.onkeydown=search.onkeydown=e=>{
  if(e.isComposing) return
  if (e.code==='Enter') {
    e.target.blur()
    if(e.target===input) game.act('start')
    else {
      const matches=game.buttons.filter(b=>b.id.startsWith('select:'))
      if (matches.length===1 && game.state.pages===1) game.act(matches[0].id)
    }
  } else if(e.code==='Escape') {
    e.target.blur()
    if (e.target===search) game.act('back')
  }
}
function resize() {
  game.resize(innerWidth,innerHeight,devicePixelRatio)
}
window.onresize=resize
window.onblur=game.hide
document.onvisibilitychange=()=>{if(document.hidden) game.hide()}
window.onkeydown=e=>{
  if(e.target.tagName==='INPUT' || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
  if(e.target.tagName==='BUTTON' && (e.code==='Enter'||e.code==='Space') && game.state.screen!=='play') return
  if(e.code==='Space' || e.code.startsWith('Arrow')) e.preventDefault()
  if(!e.repeat) game.key(e.code,true)
}
window.onkeyup=e=>game.key(e.code,false)
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  game.pointer('down',e.pointerType==='mouse'?'mouse':e.pointerId,e.clientX,e.clientY)
}
window.onpointermove=e=>game.pointer('move',e.pointerType==='mouse'?'mouse':e.pointerId,e.clientX,e.clientY)
window.onpointerup=window.onpointercancel=e=>game.pointer('up',e.pointerType==='mouse'?'mouse':e.pointerId)
resize()
let previous=performance.now()
function loop(now) {
  const interval=game.state.screen==='play'?0:game.state.screen==='lobby'?30:80
  if(now-previous>=interval) {
    game.tick((now-previous)/1000)
    previous=now
  }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
