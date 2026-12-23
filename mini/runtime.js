function createRuntime(platform,skins,arena,paint,lobby,field,panel) {
  const buttons=[]
  const ctx=platform.canvas.getContext('2d',{alpha:false})
  const p=paint(ctx,platform,buttons)
  let saved={}
  try {saved=JSON.parse(platform.load()||'{}') || {}} catch {}
  const s={
    skins,skin:skins.find(a=>a.id===saved.id)||skins[0],map:saved.map==='space'?'space':'grid',
    name:typeof saved.name==='string'?saved.name:'',sound:saved.sound!==false,music:saved.music!==false,
    scores:Array.isArray(saved.scores)?saved.scores.filter(r=>r && Number.isFinite(r.peak)).slice(0,5):[],
    query:'',changedAt:-1,nativeInput:platform.nativeInput,ejectPointer:null,
    holdingEject:false,splitFlash:0,newBest:false,
    screen:'lobby',page:0,group:0,t:0,tip:'',stick:null,game:null
  }
  let lag=0,tipEnd=0,audio,lastEvent,lastTotal=0,swipe=null
  let density=1,ceiling=1,uiCeiling=1,slowFrames=0,normalFrames=0,skipSamples=0
  let paintedVersion=-1,paintedHover='',paintedSound
  const keys=new Set()
  const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
  const idle={dx:0,dy:0}
  function syncMouse(a) {
    a.x=s.camera?.x??s.w/2
    a.y=s.camera?.y??(s.h+s.top)/2
    const vx=a.mx-a.x,vy=a.my-a.y,length=Math.hypot(vx,vy)
    if (length<=3) {a.dx=a.dy=0;return}
    const magnitude=Math.min(1,(length-3)/73)
    a.dx=vx/length*magnitude
    a.dy=vy/length*magnitude
  }
  function movement() {
    const dx=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')
    const dy=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp')
    if (dx||dy) return {dx,dy}
    if (s.stick?.id==='mouse') syncMouse(s.stick)
    return s.stick||idle
  }
  function ejectMode() {
    if (s.game.me.cells.length<2) return 'aim'
    const {dx,dy}=movement()
    const strength=Math.hypot(dx,dy)
    if (keys.has('KeyF') || !strength) return 'center'
    return strength<.65?'feed':'aim'
  }
  function save() {
    try {platform.save(JSON.stringify({id:s.skin.id,name:s.name,sound:s.sound,music:s.music,scores:s.scores,map:s.map}))} catch {}
  }
  function soundtrack(restart=false) {
    const playing=s.screen==='play' && s.sound && s.music
    const update=platform.effects?.soundtrack || platform.soundtrack
    update?.(playing,restart)
  }
  function haptic(kind) {
    if (!platform.reduced) platform.haptic?.(kind)
  }
  const tones={ready:760,token:680,eject:245,burst:870,spike:130,tap:440,split:410,
    eat:325,merge:550,loss:195,gold:980,bolt:890,packet:590,win:970,over:210}
  function chime(clip) {
    if (!s.sound) return
    if (platform.effects) return platform.effects.play(clip)
    const hz=tones[clip]||440
    try {
      if (!audio) audio=platform.audio()
      if (audio.state==='suspended') audio.resume()
      const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime
      osc.frequency.value=hz
      osc.frequency.exponentialRampToValueAtTime(hz*1.5,t+.095)
      gain.gain.value=.055
      gain.gain.exponentialRampToValueAtTime(.0001,t+.14)
      osc.connect(gain);gain.connect(audio.destination)
      osc.start();osc.stop(t+.15)
    } catch {} // Some host versions only support playback of recorded sound.
  }
  function setDensity(d) {
    density=d
    const width=Math.round(s.w*d),height=Math.round(s.h*d)
    if(platform.canvas.width!==width) platform.canvas.width=width
    if(platform.canvas.height!==height) platform.canvas.height=height
    ctx.setTransform(width/s.w,0,0,height/s.h,0,0)
    ctx.lineCap=ctx.lineJoin='round'
    ctx.imageSmoothingEnabled=true
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality='high'
    slowFrames=normalFrames=0
    skipSamples=30
  }
  function resize(w,h,dpr,top=0) {
    Object.assign(s,{w,h,top})
    uiCeiling=Math.min(dpr||1,2)
    ceiling=Math.min(uiCeiling,Math.max(1,Math.sqrt(8500000/(w*h))))
    const target=s.screen==='play'?(s.hasSize?Math.min(ceiling,density):ceiling):uiCeiling
    setDensity(target)
    s.hasSize=true
    render()
  }
  function tune(dt) {
    if(skipSamples>0) {skipSamples--;return}
    if(dt>.1 || !dt) return
    if(dt>.028) {
      normalFrames=0
      slowFrames++
    } else {
      slowFrames=Math.max(0,slowFrames-.6)
      normalFrames++
    }
    // Hysteresis keeps occasional stalls and refresh jitter from resizing the
    // backing store. Hit targets always stay in logical screen coordinates.
    if(slowFrames>=20 && density>1) setDensity(Math.max(1,density-.3))
    else if(normalFrames>120 && density<ceiling) setDensity(Math.min(ceiling,density+.25))
  }
  function render() {
    buttons.length=0
    const audioStatus=platform.effects?.status()
    s.audible=s.sound && (!platform.effects || audioStatus==='ready')
    s.soundLabel=s.audible?'关闭音效':audioStatus==='blocked'?'重试播放':'开启音效'
    s.soundIcon=s.audible?'sound':s.sound && audioStatus==='pending'?'listen':'muted'
    s.fullLabel=platform.fullLabel?.()
    if (s.game) {
      s.ejectMode=ejectMode()
      field(p,s,platform)
    }
    else lobby(p,s,platform)
    if (s.screen!=='play' && s.screen!=='lobby') panel(p,s,buttons)
    if (platform.controls) platform.controls(buttons,s)
    paintedVersion=p.version
    paintedHover=p.frame.hover
    paintedSound=audioStatus
  }
  function go(screen) {
    if (s.screen==='gallery' && platform.finishEdit) platform.finishEdit()
    s.screen=screen
    if (screen!=='play') {
      soundtrack()
      s.alpha=1
      s.dt=undefined
    }
    keys.clear()
    s.stick=null
    s.ejectPointer=null
    s.holdingEject=false
    s.splitFlash=0
    swipe=null
    s.tip=''
    p.frame.hover=''
    lag=0
    if(screen==='play') {
      if(density>ceiling) setDensity(ceiling)
    } else if(density!==uiCeiling) setDensity(uiCeiling)
  }
  function start() {
    // Start media in the gesture before the browser consumes it for fullscreen.
    go('play')
    chime('ready')
    soundtrack(true)
    if (platform.touch) platform.fullscreen?.(true)
    const rest=skins.filter(a=>a!==s.skin)
    for(let i=rest.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1))
      const a=rest[j];rest[j]=rest[i];rest[i]=a
    }
    s.game=arena([s.skin,...rest],s.name.trim())
    s.newBest=false
    s.alpha=1
    s.dt=0
    lastEvent=null
    lastTotal=0
    save()
  }
  function act(id) {
    const [cmd,arg]=id.split(':')
    if (cmd==='start') start()
    else if (cmd==='fullscreen') platform.fullscreen?.(false)
    else if (cmd==='left'||cmd==='right') {
      const i=skins.indexOf(s.skin)+(cmd==='left'?-1:1)
      s.skin=skins[(i+skins.length)%skins.length]
      s.changedAt=s.t
      save()
    } else if (cmd==='gallery'||cmd==='catalog') {
      s.page=Math.floor(skins.indexOf(s.skin)/16)
      s.group=0
      s.query=''
      go('gallery')
    } else if (cmd==='select') {
      s.skin=skins.find(a=>a.id===arg)
      s.changedAt=s.t
      save()
      go('lobby')
    } else if (cmd==='group') {s.group=Number(arg);s.page=0}
    else if (cmd==='next'||cmd==='previous') s.page=(s.page+s.pages+(cmd==='next'?1:-1))%s.pages
    else if (cmd==='map') {s.map=s.map==='grid'?'space':'grid';save()}
    else if (cmd==='music') {
      s.music=!(s.sound && s.music)
      if(s.music) s.sound=true
      save()
    }
    else if (cmd==='sound') {
      s.sound=!s.audible
      if (s.sound) {
        if(platform.effects) platform.effects.play('ready',true)
        else chime('ready')
      } else {
        platform.effects?.stop()
        platform.toast?.('音效已关闭')
      }
      soundtrack()
      save()
      render()
      return
    }
    else if (cmd==='home'||cmd==='back') {s.game=null;s.camera=null;go('lobby')}
    else if (cmd==='nickname') platform.edit(s.name,10)
    else if (cmd==='search') platform.edit(s.query,32)
    else if (cmd==='clear') {s.query='';s.page=0;platform.edit('',32)}
    else if (cmd==='reset') {s.query='';s.group=0;s.page=0}
    else if (cmd==='resume') {go('play');if (s.sound) platform.effects?.unlock?.();soundtrack()}
    else if (cmd==='split'||cmd==='eject') {
      if (s.screen!=='play') return
      // A turn and a skill can arrive between consecutive simulation steps.
      const {dx,dy}=movement()
      s.game.steer(dx,dy)
      if (cmd==='eject' && s.game.me.ejectWait) return
      if (!(cmd==='split'?s.game.split():s.game.eject(s.game.me,ejectMode()))) {
        s.tip=cmd==='eject'?ejectHint():s.game.me.cells.length>=s.game.maxCells?
          '分身已达上限':'单球需要 '+s.game.splitThreshold+' Token'
        tipEnd=s.t+1
        return
      }
      if (cmd==='split') {
        s.splitFlash=.14
        haptic('light')
      }
    } else if (['pause','help','scores'].includes(cmd)) go(cmd)
    if(cmd!=='start' && cmd!=='pause' && cmd!=='resume') chime(cmd==='eject'||cmd==='split'?cmd:'tap')
    // Skill inputs change physics immediately. Paint them on the next frame.
    if(s.screen!=='play'||cmd==='start'||cmd==='resume') render()
  }
  function ejectHint() {
    if (ejectMode()!=='aim') return '出球分身需要 32 Token'
    return s.game.me.cells.length>1?'后球需要 32 Token':'单球需要 32 Token'
  }
  function tick(dt) {
    dt=Math.min(.12,Math.max(0,dt))
    s.t+=dt
    if (s.t>tipEnd) s.tip=''
    if (s.screen==='play') {
      const g=s.game
      tune(dt)
      lag+=dt
      s.splitFlash=Math.max(0,s.splitFlash-dt)
      const input=movement()
      while (lag>=1/60) {
        g.step(1/60,input.dx,input.dy)
        if ((keys.has('KeyQ') || keys.has('KeyF') || s.ejectPointer!==null) && !g.end && !g.me.ejectWait) {
          if (g.eject(g.me,ejectMode())) chime('eject')
          else {
            s.tip=ejectHint()
            tipEnd=s.t+1
            keys.delete('KeyQ')
            keys.delete('KeyF')
            s.ejectPointer=null
          }
        }
        lag-=1/60
      }
      if (!g.end && (input.dx || input.dy)) g.steer(input.dx,input.dy)
      s.holdingEject=keys.has('KeyQ') || keys.has('KeyF') || s.ejectPointer!==null
      s.alpha=lag*60
      s.dt=dt
      const e=g.feedback[g.feedback.length-1]
      if (e && (lastEvent!==e || lastTotal!==e.total)) {
        lastEvent=e
        lastTotal=e.total
        if(e.kind!=='eject') chime(e.kind)
        if(e.kind==='eat'||e.kind==='spike'||e.kind==='loss') {
          haptic(e.kind==='eat'?'light':'medium')
        }
      }
      if (g.end) {
        const bestBefore=s.scores.length?s.scores[0].peak:0
        s.newBest=g.peak>bestBefore && g.peak>45
        s.scores.push({name:g.me.name,id:s.skin.id,rank:g.rank,peak:g.peak})
        s.scores.sort((a,b)=>b.peak-a.peak || a.rank-b.rank)
        s.scores=s.scores.slice(0,5)
        save()
        go('over')
        chime(g.rank===1?'win':'over')
        haptic('medium')
      }
    } else if (platform.idle && (s.screen!=='lobby' || platform.reduced) &&
      paintedVersion===p.version && paintedHover===p.frame.hover && paintedSound===platform.effects?.status() &&
      s.fullLabel===platform.fullLabel?.()) {
      return
    }
    render()
  }
  function key(code,down) {
    if (!down) {
      keys.delete(code)
      s.holdingEject=keys.has('KeyQ') || keys.has('KeyF') || s.ejectPointer!==null
      return
    }
    if (code==='Escape' || code==='KeyP') {
      if(s.screen==='play') act('pause')
      else if(s.screen==='pause') act('resume')
      else if(code==='Escape' && s.screen==='over') act('home')
      else if(code==='Escape' && !s.game) act('back')
    } else if (s.screen==='pause') {
      if (code==='Enter') act('resume')
    } else if (s.screen==='over') {
      if (code==='Enter') act('start')
    } else if (s.screen==='lobby') {
      if (code==='Enter') act('start')
      if (code==='ArrowLeft'||code==='KeyA') act('left')
      if (code==='ArrowRight'||code==='KeyD') act('right')
    } else if(s.screen==='gallery' && s.pages>1) {
      if (code==='ArrowLeft'||code==='ArrowUp') act('previous')
      else if (code==='ArrowRight'||code==='ArrowDown') act('next')
    } else if (s.screen==='play') {
      if (code==='KeyE') act('split')
      else if (code==='KeyQ' || code==='KeyF') {keys.add(code);s.holdingEject=true;act('eject')}
      else if (/^(Key[WASD]|Arrow)/.test(code)) {keys.add(code);s.stick=null}
    }
  }
  function wheel(delta) {
    if (!delta) return
    if (s.screen==='gallery' && s.pages>1) act(delta>0?'next':'previous')
    else if (s.screen==='lobby') act(delta>0?'right':'left')
  }
  function pointer(type,id,x,y) {
    if (type==='up'||type==='cancel') {
      if (s.ejectPointer===id) {
        s.ejectPointer=null
        s.holdingEject=keys.has('KeyQ') || keys.has('KeyF')
      }
      if (swipe?.id===id) swipe=null
      if (id!=='mouse') p.frame.hover=''
      if (s.stick && s.stick.id===id && id!=='mouse') s.stick=null
      return
    }
    const target=buttons.find(b=>Math.abs(x-b.x)<=b.w/2 && Math.abs(y-b.y)<=b.h/2)
    p.frame.hover=target?target.id:''
    if (type==='down' && target) {
      if (target.id==='eject') {s.ejectPointer=id;s.holdingEject=true}
      act(target.id)
      return
    }
    if (s.screen!=='play') {
      if (id!=='mouse' && (s.screen==='gallery' || s.screen==='lobby')) {
        if (type==='down') swipe={id,x,y}
        else if (swipe?.id===id) {
          const dx=x-swipe.x, dy=y-swipe.y
          if (Math.abs(dx)>46 && Math.abs(dx)>Math.abs(dy)*1.3) {
            swipe={id,x,y}
            if (s.screen==='gallery' && s.pages>1) act(dx<0?'next':'previous')
            else if (s.screen==='lobby') act(dx<0?'right':'left')
          }
        }
      }
      return
    }
    if (id==='mouse') {
      if (target) return
      s.stick={id,mx:x,my:y,x:0,y:0,dx:0,dy:0}
      syncMouse(s.stick)
      return
    }
    if (type==='down' && !s.stick) s.stick={id,x,y,dx:0,dy:0}
    const a=s.stick
    if (!a || a.id!==id) return
    const vx=x-a.x,vy=y-a.y
    const length=Math.hypot(vx,vy)
    const deadzone=6, radius=30
    if (length<=deadzone) {a.dx=a.dy=0;return}
    const magnitude=Math.min(1,(length-deadzone)/(radius-deadzone))
    a.dx=vx/length*magnitude
    a.dy=vy/length*magnitude
    // Let the touch origin follow long swipes so a short pullback can turn.
    if (length>radius) {
      a.x=x-a.dx*radius
      a.y=y-a.dy*radius
    }
  }
  function rename(value) {
    if (s.screen==='gallery') {
      s.query=value.slice(0,32)
      s.page=0
      render()
    } else if (s.screen==='lobby') {
      s.name=Array.from(value).slice(0,10).join('')
      save()
    }
  }
  function hide() {if(s.screen==='play') act('pause')}
  return {resize,tick,act,pointer,wheel,rename,key,hide,state:s,buttons}
}
if (typeof module !== 'undefined') module.exports = createRuntime
