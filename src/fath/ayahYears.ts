import { mosqueId, PLACES, yearRows, type Place } from '../catalog/mosques'

/** public/ayah-years/<surah>.json (scripts/build-ayah-years.mjs): hundredths of a second, negative where left out. */
export type AyahYears = Record<string, number[]>
export type Take = { id: string; place: Place; year: number; from: number; to: number }

/** One ayah in every Ramadan that has it, oldest first; Makkah before Madinah in the same year. */
export function takesOf(doc: AyahYears, ayah: number): Take[] {
  return PLACES.flatMap(({ place }) =>
    yearRows(place).flatMap(({ year }) => {
      const at = doc[mosqueId(place, year)]
      const from = at?.[ayah - 1]
      const next = at?.[ayah]
      if (from === undefined || from < 0 || next === undefined || next === -1) return []
      return [{ id: mosqueId(place, year), place, year, from: from / 100, to: (next < 0 ? -next - 2 : next) / 100 }]
    }),
  ).sort((x, y) => x.year - y.year || (x.place === 'makkah' ? -1 : 1))
}

export const loadAyahYears = async (surah: number): Promise<AyahYears> => {
  const r = await fetch(`${import.meta.env.BASE_URL}ayah-years/${surah}.json`)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
