// Rebuild the small local PCM effects with node tools/sounds.js.
const fs=require('node:fs')
const path=require('node:path')
const rate=22050
const clips={
  ready:[.62,523,659,784], tap:[.115,520], token:[.1,860,1140],
  eject:[.13,430,260], burst:[.31,390,640,980], spike:[.45,330,210,140,99]
}
for (const [name,[length,...notes]] of Object.entries(clips)) {
  const frames=Math.round(rate*length)
  const wav=Buffer.alloc(44+2*frames)
  wav.write('RIFF')
  wav.writeUInt32LE(wav.length-8,4)
  wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16)
  wav.writeUInt16LE(1,20)
  wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(rate,24)
  wav.writeUInt32LE(rate*2,28)
  wav.writeUInt16LE(2,32)
  wav.writeUInt16LE(16,34)
  wav.write('data',36)
  wav.writeUInt32LE(2*frames,40)
  for(let i=0;i<frames;i++) {
    const t=i/rate
    let sum=0
    notes.forEach((note,j)=>{
      const seconds=t-j*length*.71/notes.length
      if(seconds<=0) return
      const phase=seconds*note*Math.PI*2
      const envelope=Math.min(1,seconds*300,(length-t)*120)*Math.exp(-5*seconds/length)
      sum+=(Math.sin(phase)+.22*Math.sin(2*phase))*envelope
    })
    wav.writeInt16LE(Math.round(Math.tanh(sum)*23600),44+2*i)
  }
  fs.writeFileSync(path.join(__dirname,'../mini/assets/'+name+'.wav'),wav)
}
