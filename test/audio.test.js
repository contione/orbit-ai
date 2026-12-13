const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const clips=JSON.parse(fs.readFileSync(__dirname+'/../clips.js','utf8').split('const gameClips=')[1])
for(const name of ['ready','tap','token','gold','eject','split','merge','eat','burst','spike','win','over']) {
  test(name+' is audible PCM with valid sample count and no clipping',()=>{
    const wav=Buffer.from(clips[name].split(',')[1],'base64')
    assert.equal(wav.toString('ascii',0,4),'RIFF')
    assert.equal(wav.toString('ascii',8,12),'WAVE')
    assert.equal(wav.readUInt32LE(24),22050)
    assert.equal(wav.readUInt32LE(40),wav.length-44)
    let peak=0,energy=0
    for(let i=44;i<wav.length;i+=2) {
      const a=wav.readInt16LE(i)/32768
      peak=Math.max(peak,Math.abs(a))
      energy+=a*a
    }
    assert.ok(peak<.99 && Math.sqrt(energy/((wav.length-44)/2))>.08)
  })
}
