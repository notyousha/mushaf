// node khutbah-feed/sender.test.mjs
import assert from 'node:assert/strict'
import feed from './src/index.mjs'
import { mayAdd } from './src/sender.mjs'

const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
const pair = () => crypto.subtle.generateKey(rsa, true, ['sign', 'verify'])
const [ours, other] = [await pair(), await pair()]
const keys = async () => [{ ...(await crypto.subtle.exportKey('jwk', ours.publicKey)), kid: 'a' }]
const b64 = (x) => Buffer.from(x).toString('base64url')
const now = 1000
const good = { iss: 'https://token.actions.githubusercontent.com', aud: 'mauiza-khutbah', exp: 1300, nbf: 990, repository_id: '7', ref: 'refs/heads/main' }
const token = async (claims = {}, key = ours.privateKey, head = {}) => {
  const t = `${b64(JSON.stringify({ alg: 'RS256', kid: 'a', ...head }))}.${b64(JSON.stringify({ ...good, ...claims }))}`
  return `Bearer ${t}.${b64(await crypto.subtle.sign(rsa, key, Buffer.from(t)))}`
}
const may = async (...a) => mayAdd(await token(...a), '7', keys, now)
assert.equal(await may(), true)
for (const wrong of [{ iss: 'x' }, { aud: 'x' }, { exp: 999 }, { nbf: 2000 }, { repository_id: '8' }, { ref: 'refs/heads/x' }]) assert.equal(await may(wrong), false, JSON.stringify(wrong))
assert.equal(await may({}, other.privateKey), false, 'signed by another')
assert.equal(await may({}, ours.privateKey, { alg: 'none' }), false)
assert.equal(await may({}, ours.privateKey, { kid: 'b' }), false)
assert.equal(await mayAdd(await token(), '', keys, now), false, 'no repo set')
for (const none of [null, '', 'Bearer x', 'Bearer a.b.c']) assert.equal(await mayAdd(none, '7', keys, now), false)

// The way in, with a stand-in store.
const store = new Map()
const SOUND = {
  head: async (k) => store.get(k) ?? null,
  get: async (k) => (store.has(k) ? { body: store.get(k), json: async () => JSON.parse(store.get(k)) } : null),
  put: async (k, v) => void store.set(k, typeof v === 'string' ? v : 'sound'),
}
const live = Date.now() / 1000
const real = globalThis.fetch
globalThis.fetch = async () => Response.json({ keys: await keys() })
const put = async (path, body, auth) => (await feed.fetch(new Request(`https://x${path}`, { method: 'PUT', body, headers: auth ? { Authorization: auth } : {} }), { SOUND, REPO: '7' }, {})).status
const auth = await token({ exp: live + 300, nbf: live - 5 })
const mp3 = new Uint8Array(200_000)
assert.equal(await put('/sound/5-ur.mp3?start=3', mp3), 403)
assert.equal(store.size, 0, 'nothing is written without the right token')
assert.equal(await put('/sound/5-ur.mp3?start=x', mp3, auth), 400)
assert.equal(await put('/sound/5-ur.mp3', mp3, auth), 400)
assert.equal(await put('/sound/5-ur.mp3?start=3', new Uint8Array(10), auth), 400)
assert.equal(await put('/sound/sounds.json?start=3', mp3, auth), 404)
assert.equal(await put('/khutbahs', mp3, auth), 404)
store.set('sounds.json', '{"4-ur":9}')
assert.equal(await put('/sound/5-ur.mp3?start=240.5', mp3, auth), 201)
assert.deepEqual(JSON.parse(store.get('sounds.json')), { '4-ur': 9, '5-ur': 240.5 })
assert.equal(await put('/sound/5-ur.mp3?start=1', mp3, auth), 409, 'one we hold is never replaced')
// Texts: the same key, a sound shape, and one taken away is no longer served.
const words = JSON.stringify({ en: 'A title', p: [{ w: [['a', 'b', 'c']], s: [[0, 'B', 'C']], t: [1.5] }] })
const read = async (path) => (await feed.fetch(new Request(`https://x${path}`), { SOUND, REPO: '7' }, {})).status
assert.equal(await put('/text/9.json', words), 403)
assert.equal(await put('/text/9.json', '{"en":"x","p":[]}', auth), 400)
assert.equal(await put('/text/9.json', words.replace('[1.5]', '[1.5,2]'), auth), 400, 'one time for each word')
assert.equal(await read('/text/9.json'), 404)
assert.equal(await put('/text/9.json', words, auth), 200)
assert.equal(await read('/text/9.json'), 200)
assert.deepEqual(JSON.parse(store.get('texts.json')), { 9: 'A title' })
assert.equal(await put('/text/9.json', '{}', auth), 200)
assert.equal(await read('/text/9.json'), 404, 'taken away')
globalThis.fetch = real
console.log('sender ok')
