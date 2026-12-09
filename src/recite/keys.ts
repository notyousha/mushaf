/**
 * The recognition engine counts words in its own Tanzil-based reference; our
 * keys are the printed layout's. They agree everywhere except four ayahs where
 * the engine splits one printed word in two (بَعْدَ مَا three times, إِلْ يَاسِينَ once).
 * There, engine words n and n+1 are our word n and every later word is one less.
 * Checked over all 6,236 ayahs (docs/rebuild/RECOGNITION_SPIKE.md 1.6); tests/recite-keys.test.ts reruns it.
 */
export const SPLITS: Record<string, number> = { '2:181': 3, '8:6': 4, '13:37': 8, '37:130': 3 }

export type WordRef = { surah: number; ayah: number; word: number }

export function toKey(w: WordRef | null | undefined): string | null {
  if (!w) return null
  const n = SPLITS[`${w.surah}:${w.ayah}`]
  const word = n !== undefined && w.word > n ? w.word - 1 : w.word
  return `${w.surah}:${w.ayah}:${word}`
}
