// Prints the `ayahs` lists that src/mushaf/data.ts QDC carries: surahs left out of `ok` (check-qdc-timings.py) because
// some word has no time, whose ayah starts can still be followed. For each: the API names the very file we play, its
// length is within 1.5 s of the file's own (ffprobe), every ayah is there in order, starts rise, no ayah is empty, and
// the last one ends inside the file and within 15 s of its end. Usage: node scripts/check-qdc-ayahs.mjs (needs ffprobe)
import fs from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const x=promisify(execFile)
const src=fs.readFileSync('src/mushaf/data.ts','utf8')
const Q=[...src.matchAll(/'(qdc-[\w]+)': \{ qdc: (\d+), path: '([^']+)', ok: '([\d,]+)'/g)].map(m=>({id:m[1],n:+m[2],path:m[3],ok:new Set(m[4].split(',').map(Number))}))
const surahs=JSON.parse(fs.readFileSync('data/surahs.json'))
const count=n=>surahs.find(s=>s.surah===n).ayahs
const jobs=Q.flatMap(q=>Array.from({length:114},(_,i)=>i+1).filter(s=>!q.ok.has(s)).map(s=>({q,s})))
const out=[]
async function one({q,s}){
 const url=`https://download.quranicaudio.com/qdc/${q.path}/${s}.mp3`
 try{const r=await fetch(`https://api.qurancdn.com/api/qdc/audio/reciters/${q.n}/audio_files?chapter=${s}&segments=true`);if(!r.ok)return out.push([q.id,s,'http '+r.status])
 const f=(await r.json()).audio_files?.[0];if(!f)return out.push([q.id,s,'none'])
 const v=f.verse_timings;const {stdout}=await x('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',url],{timeout:40000});const d=+stdout*1000
 const why=[];if(f.audio_url!==url)why.push('url');if(v.length!==count(s))why.push(`ayahs ${v.length}/${count(s)}`)
 if(v.some((y,i)=>+y.verse_key.split(':')[1]!==i+1))why.push('order')
 if(v.some((y,i)=>i&&y.timestamp_from<=v[i-1].timestamp_from))why.push('not rising')
 if(v.some(y=>y.timestamp_to<=y.timestamp_from))why.push('empty ayah')
 if(Math.abs(d-f.duration)>1500)why.push(`length ${Math.round(d)} vs ${f.duration}`)
 const e=v.at(-1).timestamp_to;if(e>d+500)why.push('past end');if(d-e>15000)why.push(`ends ${Math.round((d-e)/1000)}s early`)
 out.push([q.id,s,why.join('; ')||'OK'])}catch(e){out.push([q.id,s,'ERR '+String(e.message).slice(0,80)])}}
const it=jobs[Symbol.iterator]();await Promise.all(Array.from({length:6},async()=>{for(const j of it)await one(j)}))
for(const q of Q){const o=out.filter(x=>x[0]===q.id);console.log(q.id,'missing',o.length,'ayah-ok',o.filter(x=>x[2]==='OK').map(x=>x[1]).sort((a,b)=>a-b).join());console.log('  bad',o.filter(x=>x[2]!=='OK').map(x=>x[1]+': '+x[2]).join(' | '))}
