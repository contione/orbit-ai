'use strict'
const canvas=document.querySelector('canvas')
const input=document.querySelector('input')
const search=document.querySelector('#search')
const nav=document.querySelector('nav')
const storageKey='orbitAI.v1'
let structure=''
const root=document.documentElement
const notice=document.querySelector('#notice')
const installed=matchMedia('(display-mode: standalone), (display-mode: fullscreen)')
const inFull=()=>Boolean(document.fullscreenElement || document.webkitFullscreenElement)
const standalone=()=>navigator.standalone || installed.matches
const canFull=()=>Boolean((root.requestFullscreen && document.fullscreenEnabled!==false) ||
  (root.webkitRequestFullscreen && document.webkitFullscreenEnabled!==false))
let triedAuto=false,noticeTimer
function toast(message) {
  notice.textContent=message
  notice.hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>{notice.hidden=true},2100)
}
const effects=createGameSound(toast)
function explainFullscreen() {
  const apple=/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1)
  notice.textContent=apple?'用 Safari 打开，点「分享」→「添加到主屏幕」，再从桌面图标启动。':'当前浏览器未开启全屏。请在系统浏览器中打开，或从浏览器菜单添加到主屏幕。'
  notice.hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>{notice.hidden=true},5500)
}
async function fullscreen(auto) {
  notice.hidden=true
  if (auto && (triedAuto || inFull() || standalone())) return
  triedAuto=true
  try {
    if (inFull()) {
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    } else if (canFull()) {
      if (root.requestFullscreen) await root.requestFullscreen({navigationUI:'hide'})
      else await root.webkitRequestFullscreen()
    } else if (!auto) explainFullscreen()
  } catch {
    if (!auto) explainFullscreen()
  }
}
const host={
  surface:()=>document.createElement('canvas'), idle:true,
  fullscreen, effects, toast,
  fullLabel:()=>inFull()?'退出全屏':standalone()?null:canFull()?'进入全屏':'全屏说明',
  canvas, base:'mini/', font:'"Segoe UI", "Microsoft YaHei", sans-serif', nativeInput:true, reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  touch:matchMedia('(pointer: coarse)').matches,
  load:()=>localStorage.getItem(storageKey),
  save:data=>localStorage.setItem(storageKey,data),
  haptic:kind=>{
    if (host.touch && !host.reduced && navigator.vibrate) {
      try {navigator.vibrate(kind==='medium'?18:8)} catch {}
    }
  },
  image:()=>new Image(), audio:()=>new (window.AudioContext||window.webkitAudioContext)(),
  edit:(value,maxLength)=>{
    const field=maxLength===10?input:search
    field.value=value
    field.focus()
  },
  controls(buttons,s) {
    if(s.screen==='play' && playing && s.w===playing.w && s.h===playing.h) {
      if(playing.sound && playing.label!==s.soundLabel) {
        playing.sound.setAttribute('aria-label',s.soundLabel)
        playing.label=s.soundLabel
      }
      return
    }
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
          const skill=b.id==='split'||b.id==='eject'
          if (skill) el.onpointerdown=pressGame
          // Assistive technology and keyboard clicks have no physical down event.
          el.onclick=e=>{
            if(b.id==='start') notice.hidden=true
            if(!skill || e.detail===0) game.act(b.id)
          }
          nav.append(el)
        }
        Object.assign(el.style,{left:b.x+'px',top:b.y+'px',width:b.w+'px',height:b.h+'px'})
      }
    }
    playing=s.screen==='play'?{w:s.w,h:s.h,sound:nav.querySelector('[data-id="sound"]'),label:s.soundLabel}:null
    let index=0
    for(const b of buttons) {
      if (b.id==='nickname'||b.id==='search') continue
      const btn=nav.children[index++]
      if(btn.ariaLabel!==b.label) btn.setAttribute('aria-label',b.label)
      if (b.id==='catalog'||b.id.startsWith('select:')) {
        const left=Math.round(b.x)+'px',top=Math.round(b.y)+'px'
        if(btn.style.left!==left) btn.style.left=left
        if(btn.style.top!==top) btn.style.top=top
      }
    }
  }
}
let playing=null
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
let left=0,topOffset=0,previous=performance.now(),lastWheel=0
function resize() {
  const rect=canvas.getBoundingClientRect()
  left=rect.left
  topOffset=rect.top
  if(rect.width && rect.height) game.resize(rect.width,rect.height,devicePixelRatio)
}
if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas)
for(const name of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(name,resize)
window.onresize=resize
window.onblur=game.hide
document.onvisibilitychange=()=>{
  if(document.hidden) {game.hide();effects.stop()}
  else previous=performance.now()
}
window.onkeydown=e=>{
  if(e.target.tagName==='INPUT' || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
  if(e.target.tagName==='BUTTON' && (e.code==='Enter'||e.code==='Space') && game.state.screen!=='play') return
  if(e.code==='Space' || e.code.startsWith('Arrow')) e.preventDefault()
  if(!e.repeat) game.key(e.code,true)
}
window.onkeyup=e=>game.key(e.code,false)
window.addEventListener('wheel',e=>{
  if (e.target.tagName==='INPUT' || (game.state.screen!=='gallery' && game.state.screen!=='lobby')) return
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
  if (Math.abs(delta)<10) return
  const now=performance.now()
  if (now-lastWheel<160) return
  lastWheel=now
  game.wheel(delta)
},{passive:true})
function pressGame(e) {
  if (e.button!==0) return
  if (host.touch && canFull()) fullscreen(true)
  e.preventDefault()
  e.currentTarget.setPointerCapture(e.pointerId)
  game.pointer('down',e.pointerType==='mouse'?'mouse':e.pointerId,e.clientX-left,e.clientY-topOffset)
}
canvas.onpointerdown=pressGame
for(const event of ['contextmenu','selectstart','dragstart']) {
  document.addEventListener(event,e=>{
    if (e.target.tagName!=='INPUT') e.preventDefault()
  })
}
window.addEventListener('pointermove',e=>game.pointer('move',e.pointerType==='mouse'?'mouse':e.pointerId,e.clientX-left,e.clientY-topOffset),{passive:true})
function releaseGame(e) {
  game.pointer('up',e.pointerType==='mouse'?'mouse':e.pointerId)
}
window.onpointerup=window.onpointercancel=releaseGame
document.addEventListener('lostpointercapture',releaseGame)
resize()
function loop(now) {
  const interval=game.state.screen==='play'?0:game.state.screen==='lobby'&&!host.reduced?30:80
  if(now-previous>=interval) {
    game.tick((now-previous)/1000)
    previous=now
  }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
