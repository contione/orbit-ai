const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const port = Number(process.env.PORT || 4179)
const host = process.argv[2] || '127.0.0.1'
const types = {'.html':'text/html', '.js':'text/javascript', '.png':'image/png', '.webmanifest':'application/manifest+json'}
const server = http.createServer((req,res)=>{
  let file=req.url.split('?')[0]
  if (file==='/') file='/index.html'
  if (!/^\/(index\.html|app\.webmanifest|web\.js|sound\.js|clips\.js|mini\/[\w-]+\.js|mini\/assets\/(icons\/)?[\w-]+\.png)$/.test(file)) {
    res.writeHead(404).end()
    return
  }
  fs.readFile(path.join(__dirname,file),(error,data)=>{
    if (error) return res.writeHead(404).end()
    const headers={'Content-Type':types[path.extname(file)],'Cache-Control':'no-cache'}
    headers['Content-Length']=data.length
    res.writeHead(200,headers)
    res.end(data)
  })
})
server.listen(port,host,()=>console.log('ORBIT AI  http://'+host+':'+port))
