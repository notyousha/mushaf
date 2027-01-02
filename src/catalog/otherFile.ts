/**
 * Files that hold another surah than their number says: the number of the file that has it, or 0 where none does.
 * Heard by the word aligner (scripts/align/README.md), and their lengths agree: in Makkah 1434 file 49 is as long as
 * surah 48, and file 54 as long as 53 and 54 together. Times are kept by surah, so those of a changed file must be new.
 */
const OTHER_FILE: Record<string, Record<number, number>> = {
  'haram-1434': { 48: 49, 49: 50, 50: 51, 51: 52, 52: 53, 53: 0 },
  'haram-1421': { 70: 0, 78: 0 },
  'haram-1422': { 88: 0 },
}

/** The file of a surah in a year's recording; 0 when there is none. */
export const fileOf = (reciterId: string, surah: number) => OTHER_FILE[reciterId]?.[surah] ?? surah

/** Whether a copy saved from this address is the surah it was saved as: older builds saved the file of the same number. */
export const rightFile = (m: { reciterId: string; surah: number; url: string }) => {
  const n = OTHER_FILE[m.reciterId]?.[m.surah]
  return n === undefined || (n > 0 && m.url.endsWith(`/${String(n).padStart(3, '0')}.mp3`))
}
