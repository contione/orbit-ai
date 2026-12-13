// Keep the same media element across effects: iOS grants playback per element.
function createGameSound(notify) {
  const clips=['ready','tap','token','burst','spike','eject']
  const files=Object.fromEntries(clips.map(key=>[key,'mini/assets/'+key+'.wav']))
  const player=new Audio(files.ready)
  player.preload='auto'
  player.setAttribute('playsinline','')
  let status='pending',serial=0,until=0,timer,current='ready'
  function stop() {
    serial++
    clearTimeout(timer)
    player.pause()
    status='pending'
    until=0
  }
  function play(id,preview=false) {
    if (document.hidden || (!preview && id!=='ready' &&
      (status==='blocked'|| (id!=='spike' && performance.now()<until)))) return
    const ticket=++serial
    clearTimeout(timer)
    const failed=()=>{
      if(ticket!==serial) return
      clearTimeout(timer)
      status='blocked'
      until=0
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
        player.src=files[id]
        current=id
      } else if (player.readyState) player.currentTime=0
      player.muted=false
      until=performance.now()+(id==='ready'?620:id==='spike'?370:80)
      timer=setTimeout(failed,2500)
      const promise=player.play()
      if (promise) promise.then(started,failed)
      else {player.onplaying=started;player.onerror=failed}
    } catch {failed()}
  }
  return {play,stop,status:()=>status}
}
