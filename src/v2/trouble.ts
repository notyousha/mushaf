/** What went wrong with a recording, and what to do about it: the player's and the downloads' own reasons are for us, not the reader. */
export function trouble(reason: string): string {
  if (!reason) return ''
  if (/tap play again/.test(reason)) return 'Tap play once more to begin.'
  if (/not been recorded/.test(reason)) return 'This reciter has not recorded this surah.'
  if (/waiting for the network/.test(reason)) return 'Waiting for the connection. The recitation goes on by itself when it is back.'
  if ((typeof navigator !== 'undefined' && navigator.onLine === false) || /offline/i.test(reason)) return 'You are offline, and this surah is not saved on this device. Connect, then tap play.'
  if (/decoded|error for this file|HTTP \d/i.test(reason)) return 'This recording could not be opened. Try again, or choose another one.'
  return 'The connection was lost. Check it, then tap play to go on from here.'
}
/** The same for saving a surah. */
export const saveTrouble = () =>
  typeof navigator !== 'undefined' && navigator.onLine === false ? 'You are offline. Connect to save this surah.' : 'It could not be saved. Check the connection and try again.'
