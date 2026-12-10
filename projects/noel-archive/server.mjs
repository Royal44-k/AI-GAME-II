import http from 'node:http';
import {createReadStream} from 'node:fs';
import {access, stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {spawn} from 'node:child_process';

const root=fileURLToPath(new URL('.',import.meta.url));
const port=Number(process.env.PORT||4173);
const address=`http://127.0.0.1:${port}/`;
const scenes=new Set(['noel','frost','ribbon']);
const hours=new Set(['17:10','17:46','19:05','20:18','22:37','00:00']);

// The desktop helper accepts only an album theme and an optional story hour. Neither the URL
// nor the executable used to open it is supplied by the request.
async function openAlbum(url) {
  const programs=[
    [process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'],
    [process.env.ProgramFiles, 'Microsoft/Edge/Application/msedge.exe'],
    [process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'],
    [process.env['ProgramFiles(x86)'], 'Google/Chrome/Application/chrome.exe'],
    [process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe']
  ];
  for (const [directory, binary] of programs) {
    if (!directory) continue;
    const executable=path.join(directory,binary);
    try {
      await access(executable);
      await new Promise((resolve,reject)=>{
        const browser=spawn(executable,[url],{stdio:'ignore',detached:true,windowsHide:false});
        browser.once('error',reject);
        browser.once('spawn',()=>{browser.unref();resolve()});
      });
      return;
    } catch { /* Try the next installed browser. */ }
  }
  throw new Error('No supported desktop browser could be opened.');
}

let lastOpen=0;
async function openViewfinder(req,res,url) {
  res.setHeader('Cache-Control','no-store');
  if (req.method!=='POST') {res.writeHead(405,{Allow:'POST'}).end();return}
  const host=req.headers.host;
  if (![ `127.0.0.1:${port}`, `localhost:${port}` ].includes(host) || req.headers.origin!==`http://${host}` ||
      req.headers['x-noel-intent']!=='open-viewfinder' || !['same-origin',undefined].includes(req.headers['sec-fetch-site'])) {
    res.writeHead(403).end();return;
  }
  const scene=url.searchParams.get('scene');
  const hour=url.searchParams.get('hour');
  if (!scenes.has(scene) || (hour!==null && !hours.has(hour)) || url.searchParams.size!==(hour===null ? 1 : 2) || req.headers['transfer-encoding'] || Number(req.headers['content-length']||0)!==0) {
    res.writeHead(400).end();return;
  }
  if (process.platform!=='win32') {res.writeHead(501).end();return}
  if (Date.now()-lastOpen<1200) {res.writeHead(429).end();return}
  lastOpen=Date.now();
  try {
    const destination=new URL(`http://${host}/`);
    destination.searchParams.set('scene',scene);
    if(hour!==null) destination.searchParams.set('hour',hour);
    destination.searchParams.set('viewfinder','1');
    await openAlbum(destination.href);
    res.writeHead(204).end();
  } catch {res.writeHead(503).end()}
}

const types={'.mp3':'audio/mpeg','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.wasm':'application/wasm','.task':'application/octet-stream','.png':'image/png'};
const entries=new Set(['/index.html','/styles.css','/tree.js','/app.js','/gestures.js','/atmosphere.js','/noel.svg','/photos.js']);
const server=http.createServer(async(req,res)=>{
  try{
    const requestUrl=new URL(req.url,'http://localhost');
    if(requestUrl.pathname==='/api/open-viewfinder'){await openViewfinder(req,res,requestUrl);return}
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'}).end();return}
    const pathname=decodeURIComponent(requestUrl.pathname);
    const name=pathname==='/'?'/index.html':pathname;
    if(name.includes('\\')||name.split('/').some(x=>x==='..'||x.startsWith('.'))||!(entries.has(name)||name.startsWith('/vendor/handtracking/')||name.startsWith('/assets/'))){res.writeHead(404).end();return}
    const file=path.join(root,name.slice(1)),info=await stat(file);if(!info.isFile()){res.writeHead(404).end();return}
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':info.size,'X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD'){res.end();return}
    createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }catch{res.writeHead(404).end()}
});
const openOnStart=process.argv.includes('--open') && process.platform==='win32';
function openHome(){openAlbum(address).catch(()=>console.log('Open the album in a browser: '+address))}
server.on('error',async error=>{
  if(openOnStart && error.code==='EADDRINUSE'){
    try{
      const page=await fetch(address,{signal:AbortSignal.timeout(2000)});
      if((await page.text()).includes('id="camera-dialog"')){openHome();return}
    }catch{}
  }
  console.error(error.message);process.exitCode=1;
});
server.listen(port,'127.0.0.1',()=>{
  console.log('Noël Archive  '+address);
  if(openOnStart)openHome();
});
