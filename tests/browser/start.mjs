import {chromium} from 'playwright-core';
import {createServer} from 'node:http';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
export const origin='http://127.0.0.1:8175';
export const server=createServer((req,res)=>{
 const url=new URL(req.url,origin);
 const p=url.pathname;
 if(p==='/echo'){
 let s='';req.on('data',c=>s+=c);req.on('end',()=>{res.setHeader('content-type','application/json');res.end(JSON.stringify({method:req.method,token:req.headers['x-check'],payload:s}))});return}
 if(p==='/slow')return setTimeout(()=>res.end('late'),2000);
 const file='../../dist'+p+(p.endsWith('/')?'index.html':'');
 if(!existsSync(file)||!path.resolve(file).startsWith(path.resolve('../../dist')+path.sep)){res.statusCode=404;return res.end(readFileSync('../../dist/404.html'))}
 res.setHeader('content-type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.xml':'application/xml','.txt':'text/plain'})[path.extname(file)]||'application/octet-stream');
 res.end(readFileSync(file));
}).listen(8175,'127.0.0.1');
export const launch=async()=>chromium.launch({executablePath:process.env.CHROME_PATH});
