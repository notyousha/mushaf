import bios from '../../data/bios.json'
import { IMAMS, profileOfReciter } from './haramain'

export type About = {
  title: string
  nameAr: string
  /** One or two sentences: all a phone shows until the reader asks for more. */
  lead: string
  rest: string[]
  facts: string[][]
  profile: string | null
  source: { name: string; url: string } | null
}
type Bio = { also: string[]; bio: string[]; facts: string[][]; source: { name: string; url: string } | null }
const OWN = bios as unknown as Record<string, Bio>

/** The first sentence, and the second when the two stay short. */
export function leadOf(text: string): [string, string] {
  const s = text.split(/(?<=[.!?][”"]?)\s+(?=[A-Z“])/)
  const n = s.length > 1 && s[0].length + s[1].length <= 230 ? 2 : 1
  return [s.slice(0, n).join(' '), s.slice(n).join(' ')]
}

/** Who a studio reciter is: the Haramain profile when he leads there, else the short sourced one in data/bios.json. */
export function aboutOf(id: string, nameAr: string): About | null {
  const profile = profileOfReciter(id)
  const imam = profile ? IMAMS[profile] : null
  if (imam?.bio[0]) {
    const [lead, more] = leadOf(imam.bio[0])
    return { title: imam.title, nameAr: imam.nameAr, lead, rest: more ? [more] : [], facts: imam.facts.slice(0, 4), profile, source: null }
  }
  const own = OWN[id] ?? Object.values(OWN).find((b) => b.also.includes(id))
  if (!own) return null
  const [lead, more] = leadOf(own.bio[0])
  return { title: '', nameAr, lead, rest: [...(more ? [more] : []), ...own.bio.slice(1)], facts: own.facts, profile: null, source: own.source }
}
