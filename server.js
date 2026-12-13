'use strict'

const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const {pipeline} = require('node:stream')
const port = Number(process.env.PORT || 4179)
const host = process.argv[2] || '127.0.0.1'
const types = {'.html':'text/html', '.js':'text/javascript', '.png':'image/png', '.mp3':'audio/mpeg', '.webmanifest':'application/manifest+json'}
const allowed = /^\/(index\.html|app\.webmanifest|web\.js|sound\.js|clips\.js|mini\/[\w-]+\.js|mini\/assets\/music\.mp3|mini\/assets\/(icons\/)?[\w-]+\.png)$/

function rangeFor(value,size) {
  if (!value) return null
  const match=/^bytes=(\d*)-(\d*)$/.exec(value)
  if (!match || (!match[1] && !match[2])) return false
  let first,last
  if (!match[1]) {
    const suffix=Number(match[2])
    if (!suffix || !size) return false
    first=Math.max(0,size-suffix)
    last=size-1
  } else {
    first=Number(match[1])
    last=match[2]?Number(match[2]):size-1
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first>=size || first>last) return false
    last=Math.min(last,size-1)
  }
  return {first,last}
}

function createServer() {
  return http.createServer((req,res)=>{
    let file=req.url.split('?')[0]
    if (file==='/') file='/index.html'
    if (!allowed.test(file)) {
      res.writeHead(404).end()
      return
    }
    const fullPath=path.join(__dirname,file)
    fs.stat(fullPath,(error,stat)=>{
      if (res.destroyed) return
      if (error || !stat.isFile()) {
        res.writeHead(404).end()
        return
      }
      const headers={'Content-Type':types[path.extname(file)],'Cache-Control':'no-cache','Content-Length':stat.size}
      let status=200
      let byteRange=null
      if (file.endsWith('.mp3')) {
        headers['Accept-Ranges']='bytes'
        byteRange=rangeFor(req.headers.range,stat.size)
        if (byteRange===false) {
          res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end()
          return
        }
        if (byteRange) {
          status=206
          headers['Content-Range']='bytes '+byteRange.first+'-'+byteRange.last+'/'+stat.size
          headers['Content-Length']=byteRange.last-byteRange.first+1
        }
      }
      res.writeHead(status,headers)
      if (req.method==='HEAD') {
        res.end()
        return
      }
      const options=byteRange?{start:byteRange.first,end:byteRange.last}:undefined
      // Headers have been sent. On error or disconnect, pipeline closes both streams.
      pipeline(fs.createReadStream(fullPath,options),res,()=>{})
    })
  })
}

if (require.main===module) {
  createServer().listen(port,host,()=>console.log('ORBIT AI  http://'+host+':'+port))
}

module.exports=createServer
