// Keep the start/preview on a single media element to unlock mobile playback.
// Use decoded buffers for frequent in-match effects, with the same element as
// fallback for browsers where the audio context is unavailable or suspended.
function createGameSound(notify) {
  const music=new Audio('mini/assets/music.mp3')
  music.loop=true
  music.preload='auto'
  music.setAttribute('playsinline','')
  let musicRequest=0
  function soundtrack(playing,restart=false) {
    const id=++musicRequest
    if(!playing) {music.pause();return}
    if(restart && music.readyState) music.currentTime=0
    const failed=()=>{
      if(id===musicRequest) notify('背景音未能播放，可在暂停页重新开启')
    }
    try {music.play()?.catch(failed)} catch {failed()}
  }
  const player=new Audio(gameClips.ready)
  player.preload='auto'
  player.setAttribute('playsinline','')
  const buffers=new Map(), voices=new Set()
  const aliases={loss:'over',packet:'gold',bolt:'burst'}
  let status='pending',serial=0,timer,current='ready',context
  let lastToken=-Infinity,chain=0,priorityUntil=0
  function unlock() {
    try {
      if (!context) {
        const AudioEngine=window.AudioContext || window.webkitAudioContext
        if (!AudioEngine) return
        context=new AudioEngine({latencyHint:'interactive'})
        for(const [name,uri] of Object.entries(gameClips)) {
          const bytes=Uint8Array.from(atob(uri.split(',')[1]),x=>x.charCodeAt(0))
          const pending=context.decodeAudioData(bytes.buffer,b=>buffers.set(name,b),()=>{})
          pending?.catch(()=>{})
        }
      }
      if (context.state!=='running') context.resume()?.catch(()=>{})
    } catch { /* Media playback remains available on older devices. */ }
  }
  function stop() {
    soundtrack(false)
    serial++
    clearTimeout(timer)
    player.pause()
    for (const source of voices) source.stop()
    voices.clear()
    status='pending'
    priorityUntil=0
    lastToken=-Infinity
  }
  function playBuffer(id,rate) {
    if (context?.state!=='running' || !buffers.has(id)) return false
    if (voices.size>=6) {
      if(id==='token') return true
      const oldest=voices.values().next().value
      oldest.stop()
      voices.delete(oldest)
    }
    const source=context.createBufferSource()
    source.buffer=buffers.get(id)
    source.playbackRate.value=rate
    const gain=context.createGain()
    gain.gain.value=id==='token' ? .48 : .8
    source.connect(gain)
    gain.connect(context.destination)
    source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect()}
    source.start()
    voices.add(source)
    return true
  }
  function play(name,preview=false) {
    const id=aliases[name] || name
    const now=performance.now()
    if (document.hidden || !gameClips[id] || (status==='blocked' && id!=='ready')) return
    if(id==='ready' || status==='pending' || context?.state==='interrupted') unlock()
    let rate=1
    if (id==='token') {
      if (now<priorityUntil || now-lastToken<70) return
      chain=now-lastToken<410?Math.min(5,chain+1):0
      lastToken=now
      rate=2**(chain/12)
    } else priorityUntil=now+Math.min(470,id==='ready'?470:id==='tap'?65:145)
    if (id!=='ready' && status==='ready') {
      try {if(playBuffer(id,rate)) return} catch { /* Use the media fallback. */ }
    }
    const ticket=++serial
    clearTimeout(timer)
    const failed=()=>{
      if(ticket!==serial) return
      clearTimeout(timer)
      status='blocked'
      notify('播放受限，请点扬声器重试，并检查媒体音量')
    }
    const started=()=>{
      if(ticket!==serial) return
      clearTimeout(timer)
      status='ready'
      if(preview) notify('试听中 · 请确认媒体音量')
    }
    try {
      if (current!==id || player.error) {
        player.src=gameClips[id]
        current=id
      } else if (player.readyState) player.currentTime=0
      player.muted=false
      player.playbackRate=rate
      timer=setTimeout(failed,2500)
      const promise=player.play()
      if (promise) promise.then(started,failed)
      else {player.onplaying=started;player.onerror=failed}
    } catch {failed()}
  }
  return {play,stop,soundtrack,unlock,status:()=>status}
}
