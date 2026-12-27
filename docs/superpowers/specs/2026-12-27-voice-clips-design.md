# Mistake recordings, with permission

Owner's wish, 27 December 2026: keep recordings to train the mistake detection, as Tarteel does, but ask first.
Nothing here is live until every line under "Before it is switched on" is done.

## What the reader sees

- The first time Recite or Hifz is tapped, a card: "Help improve Al Mau'iza? May we keep short recordings of your
  mistakes to train our mistake detection? They are stored on servers in the US. You can turn this off or delete them
  at any time." Two buttons of equal weight: "Yes, I'm 18 or older" and "No thanks". Neither is chosen beforehand.
- The answer is kept on the phone and not asked again. Recite works the same either way.
- Settings has a switch, "Share recordings of my mistakes", and "Delete my recordings". Turning the switch on there
  asks for the same 18-or-older answer.

## What is sent

One request for each confirmed slip that has a clip: up to 9 s of 16 kHz sound, the word's key, the kind of slip,
the app version, and a random contributor id made on the phone when the reader says yes. No name, account, email or
whole session. Nothing recorded before the yes is sent. A request that fails is dropped: no queue on disk.

## Where it goes

A new Worker, `mauiza-clips`, apart from `mushaf-audio`, so that a fault here cannot stop a recitation.

- `POST /clips`: checks the size (300 KB at most), the key, the kind and the id, limits requests per id, and writes to a
  private R2 bucket under `clips/<id>/`. The address on the internet is not stored.
- `DELETE /clips/<id>`: deletes everything under that id. The id is 128 random bits known only to the phone, so it is
  also the proof of who is asking. It must never be logged or shown.
- A bucket rule deletes every clip after 12 months.
- No address lists or plays clips. The owner reads them through the Cloudflare account.

A reader who clears the app's data loses the id, and those clips can then only go by the 12-month rule. The privacy
page says so.

## In the code

- `src/v2/shareClips.ts`: the answer, the id, `send(slip)`, `forget()`.
- The card, and the two rows in Settings.
- `useRecitation.ts` hands each confirmed slip with a clip to `send`.
- A build flag, `VITE_CLIPS_URL`. Without it there is no card, no setting and no request.

## Tests

- No answer, "No thanks", or the switch off: no request is made.
- Yes: one request a slip, with only the fields above.
- Delete: the server is asked, and the id is forgotten only once it has answered.
- The Worker refuses a wrong size, key, kind or id, and deletes only what is under the id given.

## Before it is switched on

1. A privacy lawyer has read the card and the policy: Canada, the EU and UK, US children's law, religious belief.
2. The owner has named who may listen, and an address for privacy requests.
3. In one release: `privacy.html`, the policy's list of hosts in `index.html`, Recite's download note,
   `PrivacyInfo.xcprivacy`, and the App Store and Google Play answers.
4. The Cloudflare bucket, its 12-month rule and the Worker are made in the owner's account.
5. Someone who knows tajweed is ready to label clips. Unlabelled, they teach the model little.
