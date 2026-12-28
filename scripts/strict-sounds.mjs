/*
 * How data/strict-sounds.json was made (28 Dec 2026): the sounds each ayah should be read with, word by word, for Strict mode.
 * Not part of the build. The sounds are worked out by quran-transcript 0.12.0 (MIT) from its own Tanzil Uthmani text, for Hafs
 * with 4 counts; nothing is written by hand or by a model. Needs, in the folder it is run from: `npm i pyodide`, the
 * quran-transcript wheel and its plain Python dependencies in w/, and counts.json (ayahs in each surah). Run as four parts at
 * once, `node strict-sounds.mjs 0 4` to `3 4`, about 8 minutes. Then the parts are joined, and in the four ayahs where Tanzil
 * writes as two words what our pages write as one (2:181, 8:6, 13:37 and 37:130) those two are joined.
 * tests/strict.test.ts checks the result against our pages, word for word.
 */
import fs from 'node:fs';import {loadPyodide} from 'pyodide'
const py=await loadPyodide({packageCacheDir:'./cache'});await py.loadPackage(['numpy','pydantic','micropip'])
for(const f of fs.readdirSync('w'))py.FS.writeFile('/tmp/'+f,fs.readFileSync('w/'+f))
await py.runPythonAsync(`
import micropip,glob,sys,shutil
for f in glob.glob('/tmp/*.whl'): await micropip.install('emfs:'+f, deps=False)
sys.path.insert(0,'/tmp')
from quran_transcript import Aya, MoshafAttributes, quran_phonetizer
import json,time
M=MoshafAttributes(rewaya="hafs",madd_monfasel_len=4,madd_mottasel_len=4,madd_mottasel_waqf=4,madd_aared_len=4,tasheel_or_madd="madd")
def ref(s,a):
    w=Aya(s,a).get().uthmani_words; t=' '.join(w); o=quran_phonetizer(t,M,remove_spaces=True)
    return [w,o.phonemes,[None if m is None else [list(m.pos),bool(getattr(m,'deleted',False))] for m in o.mappings]]
`)
const run=(s,a)=>JSON.parse(py.runPython(`json.dumps(ref(${s},${a}),ensure_ascii=False)`))
const [I,N]=process.argv.slice(2).map(Number);const AY=JSON.parse(fs.readFileSync('counts.json'));const all=[];AY.forEach((n,i)=>{for(let a=1;a<=n;a++)all.push([i+1,a])})
const out={};for(const [k,[s,a]] of all.entries()){if(k%N!==I)continue;const [w,ph,map]=run(s,a);const W=[];let c=0;w.forEach((x,i)=>{for(const _ of x)W[c++]=i;W[c++]=-1});const own=Array(ph.length).fill(-1);const chars=[...w.join(' ')];if(chars.length!==map.length)throw new Error('len '+s+':'+a);map.forEach((m,i)=>{if(m)for(let p=m[0][0];p<m[0][1];p++)if(own[p]<0)own[p]=W[i]});let last=0;const parts=w.map(()=>'');[...ph].forEach((x,p)=>{let o=own[p];if(o<0)o=last;last=o;parts[o]+=x});if(parts.join('')!==ph)console.log('order',s,a);out[`${s}:${a}`]=parts.join(' ')}
fs.writeFileSync(`ref-${I}.json`,JSON.stringify(out));console.log(I,Object.keys(out).length)
