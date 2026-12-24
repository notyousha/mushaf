// A reader past the first launch: neither the welcome nor the first-time note on Hifz stands over what is being looked at.
const seen = ['v2-welcome', 'v2-hifz-beta-seen'].map((k) => ({ name: `mushaf-preview:${k}`, value: '1' }))
export const settled = { cookies: [], origins: [4173, 4174, 4175].map((p) => ({ origin: `http://localhost:${p}`, localStorage: seen })) }
