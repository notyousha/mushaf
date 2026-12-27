# Privacy review

Checked against the code on 24 December 2026. The wording of the public page is the owner's to approve, and a lawyer's if wanted.

| Question | Answer | Where it comes from |
| --- | --- | --- |
| Voice in the iPhone welcome | one try at Al-Ikhlas goes to Apple's speech service, asked for by the owner on 24 December; said on the screen, in Apple's own question and on the public page. The App Store privacy answers must say it | `ios/Sources/AlMauiza/Ear.swift`, `src/v2/onlineEar.ts` |
| Voice | listened to on the phone by a model kept there; not sent. The last 30 s are in memory; up to 9 s round a slip is saved on the device for the newest 100 words, until deleted in Settings (`myVoice.ts`) | `src/recite/`, `voice.ts`: the sound goes from the microphone to a worker in the page; no request carries it, and the policy would block one |
| What reveals religious practice | pages read, days, mistakes with their dates, exam scores, bookmarks | kept on the phone only |
| Who learns the reader's address on the internet | whoever serves the recording, page or tafsir asked for; YouTube only on the live and video screens | public page, "Where the audio comes from" |
| Account, adverts, analytics, crash reports | none | no such package; policy |
| Children | nothing is collected from anyone; the store answer is 13 and over, not a children's app | `store/LISTING.md` |
| Deleting | remove a download in the app; clear the app's data for the rest | public page |

## Changed tonight

- The public page now says that mistakes are kept with the words and when they were put right.

## Store forms

- **Apple:** Data Not Collected. True while there are no accounts.
- **Google, Data safety:** no data collected or shared. Audio is processed on the phone only, which Google does not count as collecting.
- The day sign-in is added both answers change to: email address, user id, and app activity (religious practice, so sensitive),
  linked to the person, for the app's working only, deletable. The public page changes in the same commit.

## For the owner

1. Approve the public page's wording.
2. Say whether the record of the lock screen's play and pause commands is still wanted. It never leaves the phone, but it is one more
   thing to explain.
3. Terms of use: there are none. Neither store demands them for a free app with no accounts.
