/**
 * Who may add a sound: only the timer's own workflow (private repo mauiza-khutbah-timer, branch main).
 * GitHub signs each run's identity, so no password is kept on either side.
 */
const ISSUER = 'https://token.actions.githubusercontent.com'
export const AUDIENCE = 'mauiza-khutbah'

const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const json = (s) => JSON.parse(new TextDecoder().decode(bytes(s)))

export const githubKeys = async () => (await (await fetch(`${ISSUER}/.well-known/jwks`, { signal: AbortSignal.timeout(1e4) })).json()).keys

/** True only for a token GitHub signed, for us, now, from that repo's main branch. */
export async function mayAdd(authorization, repo, keysOf = githubKeys, now = Date.now() / 1000) {
  try {
    const [head, body, sign] = /^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(authorization).slice(1)
    const { alg, kid } = json(head)
    const c = json(body)
    if (alg !== 'RS256' || c.iss !== ISSUER || c.aud !== AUDIENCE || !(c.exp > now) || !(c.nbf <= now + 60)) return false
    if (!repo || c.repository_id !== repo || c.ref !== 'refs/heads/main') return false
    const jwk = (await keysOf()).find((k) => k.kid === kid)
    const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
    const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e }, rsa, false, ['verify'])
    return await crypto.subtle.verify(rsa, key, bytes(sign), new TextEncoder().encode(`${head}.${body}`))
  } catch {
    return false
  }
}
