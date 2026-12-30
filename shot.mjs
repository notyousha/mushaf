import { chromium, webkit } from 'playwright'; import { createServer } from 'http'; import { readFileSync, mkdirSync } from 'fs'
const T={html:'text/html',webp:'image/webp',woff2:'font/woff2'}
createServer((q,r)=>{ const f=q.url.split('?')[0].slice(1)||'index.html'; try{ const b=readFileSync('site/'+f); r.setHeader('content-type',T[f.split('.').pop()]); r.end(b) }catch{ r.statusCode=404; r.end() } }).listen(8080)
mkdirSync('out',{recursive:true})
for (const [n,w,h] of [['phone',402,780],['desk',1200,940]]) { const b=await webkit.launch(), p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:n==='phone'?2:1}); p.on('pageerror',e=>console.log('ERROR',e.message)); p.on('response',r=>r.status()>399&&console.log(r.status(),r.url()))
  for (const l of ['full','card']) for (const m of ['makkah','madinah']) { await p.goto('about:blank'); await p.goto(`http://localhost:8080/#l=${l}&p=${m}`); await p.waitForTimeout(2500); await p.screenshot({path:`out/${n}-${l}-${m}.png`})
    if(n==='phone'){ if(m==='makkah'){ await p.click('.play'); await p.waitForTimeout(500); console.log(l,'playing',await p.$eval('.phone',e=>e.className)); await p.click('[data-k="0"]'); console.log(await p.textContent('.hero h1')); await p.click('[data-p=madinah]'); console.log(await p.textContent('.hero p')) }
      await p.$eval('.scroll',e=>e.scrollTop=9999); await p.waitForTimeout(400); await p.screenshot({path:`out/${n}-${l}-${m}-end.png`}); console.log(l,m,'sideways',await p.$eval('.scroll',e=>e.scrollWidth-e.clientWidth)) } }
  await b.close() }
process.exit()
