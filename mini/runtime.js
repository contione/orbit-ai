function createRuntime(platform,skins,arena,paint,lobby,field,panel) {
  const buttons=[]
  const ctx=platform.canvas.getContext('2d')
  const p=paint(ctx,platform,buttons)
  let saved={}
  try {saved=JSON.parse(platform.load()||'{}') || {}} catch {}
  const s={
    skins,skin:skins.find(a=>a.id===saved.id)||skins[0],map:saved.map==='space'?'space':'grid',
    name:typeof saved.name==='string'?saved.name:'',sound:saved.sound!==false,
    scores:Array.isArray(saved.scores)?saved.scores.filter(r=>r && Number.isFinite(r.peak)).slice(0,5):[],
    query:'',changedAt:-1,nativeInput:platform.nativeInput,ejectPointer:null,
    screen:'lobby',page:0,group:0,t:0,tip:'',stick:null,game:null
  }
  let lag=0,tipEnd=0,audio,lastEvent
  const keys=new Set()
  function save() {
    try {platform.save(JSON.stringify({id:s.skin.id,name:s.name,sound:s.sound,scores:s.scores,map:s.map}))} catch {}
  }
  function chime(hz=540) {
    if (!s.sound) return
    if (platform.effects) {
      const clip=hz===760?'ready':hz===245?'eject':hz===680?'token':hz===130?'spike':hz>=870?'burst':'tap'
      platform.effects.play(clip)
      return
    }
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
  function resize(w,h,dpr,top=0) {
    Object.assign(s,{w,h,top})
    const d=Math.min(dpr||1,2)
    platform.canvas.width=Math.round(w*d)
    platform.canvas.height=Math.round(h*d)
    ctx.setTransform(d,0,0,d,0,0)
    ctx.lineCap=ctx.lineJoin='round'
    render()
  }
  function render() {
    buttons.length=0
    const audioStatus=platform.effects?.status()
    s.audible=s.sound && (!platform.effects || audioStatus==='ready')
    s.soundLabel=s.audible?'关闭音效':audioStatus==='blocked'?'重试播放':'开启音效'
    s.soundIcon=s.audible?'sound':s.sound && audioStatus==='pending'?'listen':'muted'
    s.fullLabel=platform.fullLabel?.()
    if (s.game) field(p,s,platform)
    else lobby(p,s,platform)
    if (s.screen!=='play' && s.screen!=='lobby') panel(p,s,buttons)
    if (platform.controls) platform.controls(buttons,s)
  }
  function go(screen) {
    if (s.screen==='gallery' && platform.finishEdit) platform.finishEdit()
    s.screen=screen
    keys.clear()
    s.stick=null
    s.ejectPointer=null
    s.tip=''
    p.frame.hover=''
    lag=0
  }
  function start() {
    // Start media in the gesture before the browser consumes it for fullscreen.
    chime(760)
    if (platform.touch) platform.fullscreen?.(true)
    const rest=skins.filter(a=>a!==s.skin)
    for(let i=rest.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1))
      const a=rest[j];rest[j]=rest[i];rest[i]=a
    }
    s.game=arena([s.skin,...rest],s.name.trim())
    go('play')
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
    else if (cmd==='sound') {
      s.sound=!s.audible
      if (s.sound) {
        if(platform.effects) platform.effects.play('ready',true)
        else chime(760)
      } else {
        platform.effects?.stop()
        platform.toast?.('音效已关闭')
      }
      save()
      render()
      return
    }
    else if (cmd==='home'||cmd==='back') {s.game=null;s.camera=null;go('lobby')}
    else if (cmd==='nickname') platform.edit(s.name,10)
    else if (cmd==='search') platform.edit(s.query,32)
    else if (cmd==='clear') {s.query='';s.page=0;platform.edit('',32)}
    else if (cmd==='reset') {s.query='';s.group=0;s.page=0}
    else if (cmd==='resume') go('play')
    else if (cmd==='dash'||cmd==='split'||cmd==='eject') {
      if (s.screen!=='play') return
      if (!s.game[cmd]()) {
        s.tip=cmd==='dash'?'加速冷却中':cmd==='eject'?(s.game.me.ejectWait?'吐出冷却中':'单球需要 32 Token'):s.game.me.merge?'等待合体':'需要 80 Token'
        tipEnd=s.t+1
        return
      }
    } else if (['pause','help','scores'].includes(cmd)) go(cmd)
    if(cmd!=='start') chime(cmd==='eject'?245:cmd==='dash'?870:440)
    render()
  }
  function tick(dt) {
    dt=Math.min(.12,Math.max(0,dt))
    s.t+=dt
    if (s.t>tipEnd) s.tip=''
    if (s.screen==='play') {
      const g=s.game
      lag+=dt
      const pressed=(a,b)=>Number(keys.has(a)||keys.has(b))
      const dx=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')
      const dy=pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp')
      const input=dx||dy?{dx,dy}:s.stick||{dx:0,dy:0}
      while (lag>=1/60) {
        g.step(1/60,input.dx,input.dy)
        if ((keys.has('KeyQ') || s.ejectPointer!==null) && !g.end && !g.me.ejectWait) {
          if (g.eject()) chime(245)
          else {
            s.tip='单球需要 32 Token'
            tipEnd=s.t+1
            keys.delete('KeyQ')
            s.ejectPointer=null
          }
        }
        lag-=1/60
      }
      const e=g.feedback[g.feedback.length-1]
      if (e && lastEvent!==e) {
        lastEvent=e
        if(e.kind!=='eject') chime(e.kind==='token'?680:e.kind==='spike'?130:940)
      }
      if (g.end) {
        s.scores.push({name:g.me.name,id:s.skin.id,rank:g.rank,peak:g.peak})
        s.scores.sort((a,b)=>b.peak-a.peak || a.rank-b.rank)
        s.scores=s.scores.slice(0,5)
        save()
        go('over')
        chime(g.rank===1?970:210)
      }
    }
    render()
  }
  function key(code,down) {
    if (!down) {keys.delete(code);return}
    if (code==='Escape' || code==='KeyP') {
      if(s.screen==='play') act('pause')
      else if(s.screen==='pause') act('resume')
      else if(!s.game) act('back')
    } else if (s.screen==='lobby') {
      if (code==='Enter') act('start')
      if (code==='ArrowLeft'||code==='KeyA') act('left')
      if (code==='ArrowRight'||code==='KeyD') act('right')
    } else if(s.screen==='gallery' && s.pages>1) {
      if (code==='ArrowLeft'||code==='ArrowRight') act(code==='ArrowLeft'?'previous':'next')
    } else if (s.screen==='play') {
      if (code==='Space') act('dash')
      else if (code==='KeyE') act('split')
      else if (code==='KeyQ') {keys.add(code);act('eject')}
      else if (/^(Key[WASD]|Arrow)/.test(code)) {keys.add(code);s.stick=null}
    }
  }
  function pointer(type,id,x,y) {
    if (type==='up'||type==='cancel') {
      if (s.ejectPointer===id) s.ejectPointer=null
      if (id!=='mouse') p.frame.hover=''
      if (s.stick && s.stick.id===id && id!=='mouse') s.stick=null
      return
    }
    const target=buttons.find(b=>Math.abs(x-b.x)<=b.w/2 && Math.abs(y-b.y)<=b.h/2)
    p.frame.hover=target?target.id:''
    if (type==='down' && target) {
      if (target.id==='eject') s.ejectPointer=id
      act(target.id)
      return
    }
    if (s.screen!=='play') return
    if (id==='mouse') {
      if (target) return
      s.stick={id,x:s.camera?.x??s.w/2,y:s.camera?.y??(s.h+s.top)/2}
    } else if (type==='down' && !s.stick) s.stick={id,x,y}
    const a=s.stick
    if (!a || a.id!==id) return
    const vx=x-a.x,vy=y-a.y
    const d=Math.max(id==='mouse'?100:34,Math.hypot(vx,vy))
    a.dx=vx/d;a.dy=vy/d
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
  return {resize,tick,act,pointer,rename,key,hide,state:s,buttons}
}
if (typeof module !== 'undefined') module.exports = createRuntime
