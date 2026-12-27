// node cine/build.mjs : bundles the scene for the film page
import { createRequire } from 'module'; import fs from 'fs'
const { build } = createRequire('C:/Users/yoush/mushaf/package.json')('esbuild'), dir = 'C:/Users/yoush/mauiza-ig/cine/'
await build({ entryPoints: [dir + 'app/film.js'], bundle: true, format: 'esm', target: 'es2022', outfile: dir + 'scene.js', logOverride: { 'empty-import-meta': 'silent' }, plugins: [{ name: 'here', setup(b) {
  b.onResolve({ filter: /[\\/]mark$/ }, (a) => ({ path: a.path, namespace: 'none' })); b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'export const MID=2.02,SIZE=2.5,wound=()=>1,markBody=()=>[],buildMark=()=>({})' }))
  b.onLoad({ filter: /[\\/]scene\.ts$/ }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8') + '\nexport { VS, FS, MV, MF, LOOK, FILL }', loader: 'ts' }))
} }] })
console.log(fs.statSync(dir + 'scene.js').size)
