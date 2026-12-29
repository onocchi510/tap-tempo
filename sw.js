// タップテンポ測定をオフラインで開けるようにする。index.htmlを直しても、このファイルの変更は不要
const PREFIX='taptempo-',CACHE=PREFIX+'v1',HOME=new URL('./',self.location).href;
const keep=async(key,res)=>{if(res.ok)await(await caches.open(CACHE)).put(key,res.clone());return res};
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const res=await fetch(HOME,{cache:'no-cache'});if(!res.ok)throw new Error('index.html');await keep(HOME,res);
  await Promise.allSettled(['manifest.json','icon.png'].map(async f=>{const u=new URL(f,HOME).href;await keep(u,await fetch(u,{cache:'no-cache'}))}));
  await self.skipWaiting();
})()));
// 同じgithub.ioにある別のツールの保存分には触らない
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message',e=>{if(e.data==='taptempo-check')e.waitUntil((async()=>{
  const hit=await(await caches.open(CACHE)).match(HOME);
  if(!hit)try{await keep(HOME,await fetch(HOME,{cache:'no-cache'}))}catch(x){}
  e.source.postMessage(await(await caches.open(CACHE)).match(HOME)?'taptempo-ready':'taptempo-fail');
})())});
// つながっていれば新しい版、3秒待っても来なければ保存した版
async function fresh(key,event){
  const net=fetch(key,{cache:'no-cache'}).then(r=>keep(key,r));event.waitUntil(net.catch(()=>{}));
  const old=await(await caches.open(CACHE)).match(key);if(!old)return net;
  return Promise.race([net.then(r=>r.ok?r:old,()=>old),new Promise(r=>setTimeout(r,3000,old))]);
}
async function font(req){return await(await caches.open(CACHE)).match(req)||keep(req,await fetch(req))}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;const u=new URL(e.request.url),p=u.origin+u.pathname;
  if(p===HOME||p===HOME+'index.html')e.respondWith(fresh(HOME,e));
  else if(p===HOME+'manifest.json'||p===HOME+'icon.png')e.respondWith(fresh(p,e));
  else if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))e.respondWith(font(e.request));
});
