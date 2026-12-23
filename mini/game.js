const createRuntime = require('./runtime')
const catalog = require('./catalog')
const canvas = wx.createCanvas()
const storageKey = 'orbitAI.v1'
let music
function soundtrack(playing,restart) {
  if(!playing) {music?.pause();return}
  if(!wx.createInnerAudioContext) return
  if(!music) {
    music=wx.createInnerAudioContext()
    music.src='assets/music.mp3'
    music.loop=true
  } else if(restart) music.stop()
  music.play()
}
const app = createRuntime({
  soundtrack,
  canvas, base:'', touch:true, font:'sans-serif',
  surface:()=>wx.createCanvas(), idle:true,
  load:()=>wx.getStorageSync(storageKey),
  save:data=>wx.setStorageSync(storageKey,data),
  haptic:kind=>wx.vibrateShort?.({type:kind==='medium'?'medium':'light'}),
  audio:()=>wx.createWebAudioContext(),
  image:()=>wx.createImage(),
  edit:(value,maxLength)=>wx.showKeyboard({defaultValue:value,maxLength,multiple:false,confirmType:'done'}),
  finishEdit:()=>wx.hideKeyboard()
},catalog,require('./arena'),require('./paint'),require('./lobby'),require('./field'),require('./panels'))

function resize() {
  const info=wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  let top=info.statusBarHeight||0
  if (wx.getMenuButtonBoundingClientRect) {
    const rect=wx.getMenuButtonBoundingClientRect()
    if (rect && rect.bottom) top=Math.max(top,rect.bottom)
  }
  app.resize(info.windowWidth,info.windowHeight,info.pixelRatio,top)
}
function handle(type) {
  return event=>{
    for (const point of event.changedTouches) {
      app.pointer(type,point.identifier,point.clientX,point.clientY)
    }
  }
}
let last=Date.now()
wx.onTouchStart(handle('down'))
wx.onTouchMove(handle('move'))
wx.onTouchEnd(handle('up'))
wx.onTouchCancel(handle('up'))
wx.onKeyboardInput(e=>app.rename(e.value))
wx.onKeyboardConfirm(e=>{app.rename(e.value);wx.hideKeyboard()})
wx.onHide(app.hide)
wx.onShow(()=>{last=Date.now();resize()})
wx.onWindowResize(resize)
resize()
function loop() {
  const now=Date.now()
  app.tick((now-last)/1000)
  last=now
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
