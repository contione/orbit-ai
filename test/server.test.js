const {test}=require('node:test')
const assert=require('node:assert/strict')
const http=require('node:http')
const createServer=require('../server')

function request(port,path,method='GET',headers={}) {
  return new Promise((resolve,reject)=>{
    const req=http.request({host:'127.0.0.1',port,path,method,headers},res=>{
      const chunks=[]
      res.on('data',chunk=>chunks.push(chunk))
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}))
    })
    req.on('error',reject)
    req.end()
  })
}

test('static server handles HEAD, byte ranges, invalid ranges and missing paths',async t=>{
  const server=createServer()
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>new Promise(resolve=>server.close(resolve)))
  const port=server.address().port

  const head=await request(port,'/index.html','HEAD')
  assert.equal(head.status,200)
  assert.ok(Number(head.headers['content-length'])>0)
  assert.equal(head.body.length,0)

  const full=await request(port,'/mini/assets/music.mp3')
  assert.equal(full.status,200)
  assert.equal(full.headers['accept-ranges'],'bytes')
  assert.equal(Number(full.headers['content-length']),full.body.length)

  const partial=await request(port,'/mini/assets/music.mp3','GET',{Range:'bytes=0-31'})
  assert.equal(partial.status,206)
  assert.equal(partial.headers['content-range'],`bytes 0-31/${full.body.length}`)
  assert.deepEqual(partial.body,full.body.subarray(0,32))

  const suffix=await request(port,'/mini/assets/music.mp3','GET',{Range:'bytes=-16'})
  assert.equal(suffix.status,206)
  assert.deepEqual(suffix.body,full.body.subarray(-16))

  const invalid=await request(port,'/mini/assets/music.mp3','GET',{Range:`bytes=${full.body.length}-`})
  assert.equal(invalid.status,416)
  assert.equal(invalid.headers['content-range'],`bytes */${full.body.length}`)

  const malformed=await request(port,'/mini/assets/music.mp3','GET',{Range:'bytes=0-1,4-5'})
  assert.equal(malformed.status,416)

  const missing=await request(port,'/missing.js')
  assert.equal(missing.status,404)
})
