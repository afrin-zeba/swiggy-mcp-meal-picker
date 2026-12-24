import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root=path.dirname(new URL(import.meta.url).pathname);
http.createServer(async(q,s)=>{const u=new URL(q.url,"http://x");
if(q.method==="POST"&&/^\/save\/[\w-]+\.(webp|png)$/.test(u.pathname)){const b=[];for await(const c of q)b.push(c);fs.writeFileSync(path.join(root,"out",path.basename(u.pathname)),Buffer.concat(b));return s.end("ok")}
const f=path.join(root,u.pathname);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}
s.writeHead(200,{"content-type":{".html":"text/html",".js":"text/javascript",".webp":"image/webp",".png":"image/png"}[path.extname(f)]||"text/plain","cache-control":"no-store"});s.end(fs.readFileSync(f))}).listen(8897,"127.0.0.1");
