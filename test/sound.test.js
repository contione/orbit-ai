const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')

function createHarness() {
  const players=[],notices=[]
  class FakeAudio {
    constructor(src) {
      this.src=src
      this.readyState=0
      this.error=null
      this.pauses=0
      this.requests=[]
      players.push(this)
    }
    setAttribute() {}
    pause() {this.pauses++}
    play() {
      let resolve,reject
      const promise=new Promise((yes,no)=>{resolve=yes;reject=no})
      this.requests.push({resolve,reject})
      return promise
    }
  }
  const source=fs.readFileSync(__dirname+'/../sound.js','utf8')+'\ncreateGameSound'
  const createGameSound=new vm.Script(source).runInNewContext({
    Audio:FakeAudio,window:{},document:{hidden:false},
    gameClips:{ready:'ready',tap:'tap',gold:'gold'},
    performance:{now:()=>100},setTimeout,clearTimeout,
  })
  return {effects:createGameSound(message=>notices.push(message)),players,notices}
}

test('stopping invalidates a pending preview success',async()=>{
  const {effects,players,notices}=createHarness()
  effects.play('ready',true)
  const request=players[1].requests[0]
  effects.stop()
  request.resolve()
  await Promise.resolve()
  assert.equal(effects.status(),'pending')
  assert.deepEqual(notices,[])
  assert.ok(players[1].pauses>0)
})

test('an older rejected effect cannot block a newer playback request',async()=>{
  const {effects,players,notices}=createHarness()
  effects.play('tap')
  effects.play('gold')
  players[1].requests[0].reject(new Error('superseded'))
  await Promise.resolve()
  assert.equal(effects.status(),'pending')
  assert.deepEqual(notices,[])
  players[1].requests[1].resolve()
  await Promise.resolve()
  assert.equal(effects.status(),'ready')
})

test('stopping music ignores a pending play rejection',async()=>{
  const {effects,players,notices}=createHarness()
  effects.soundtrack(true)
  const request=players[0].requests[0]
  effects.stop()
  request.reject(new Error('interrupted'))
  await Promise.resolve()
  assert.deepEqual(notices,[])
  assert.ok(players[0].pauses>0)
})
