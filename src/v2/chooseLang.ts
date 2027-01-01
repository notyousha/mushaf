import { setReader } from './readerPrefs'
import { setLang, type Lang2 } from './words'

/** The language of the menus. The meaning of each word is there in Urdu too, and goes with it; it can still be changed by itself. */
export function chooseLang(l: Lang2) {
  const was = document.documentElement.dataset.v2Lang
  if (l !== was && (l === 'ur' || was === 'ur')) setReader({ glossLang: l === 'ur' ? 'ur' : 'en' })
  setLang(l)
}
