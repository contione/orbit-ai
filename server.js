const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const port = Number(process.env.PORT || 4179)
const host = process.argv[2] || '127.0.0.1'
const types = {'.html':'text/html', '.js':'text/javascript', '.png':'image/png', '.wav':'audio/wav', '.webmanifest':'application/manifest+json'}
const server = http.createServer((req,res)=>{
  let file=req.url.split('?')[0]
  if (file==='/') file='/index.html'
  if (!/^\/(index\.html|app\.webmanifest|web\.js|sound\.js|mini\/[\w-]+\.js|mini\/assets\/(icons\/)?[\w-]+\.(png|wav))$/.test(file)) {
    res.writeHead(404).end()
    return
  }
  fs.readFile(path.join(__dirname,file),(error,data)=>{
    if (error) return res.writeHead(404).end()
    const headers={'Content-Type':types[path.extname(file)],'Cache-Control':'no-cache'}
    if (file.endsWith('.wav')) {
      // iOS media requests can probe just the first two bytes before playing.
      headers['Accept-Ranges']='bytes'
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
      if (range) {
        const first=Number(range[1]),last=Math.min(data.length-1,range[2]?Number(range[2]):data.length-1)
        if(first>last) return res.writeHead(416,{'Content-Range':'bytes */'+data.length}).end()
        headers['Content-Range']='bytes '+first+'-'+last+'/'+data.length
        data=data.subarray(first,last+1)
        headers['Content-Length']=data.length
        return res.writeHead(206,headers).end(data)
      }
    }
    headers['Content-Length']=data.length
    res.writeHead(200,headers)
    res.end(data)
  })
})
server.listen(port,host,()=>console.log('ORBIT AI  http://'+host+':'+port))
