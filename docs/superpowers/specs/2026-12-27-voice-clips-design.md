# Mistake recordings, with permission

Owner's wish, 27 December 2026: keep recordings to train the mistake detection, as Tarteel does, but ask first.
Nothing here is live until every line under "Before it is switched on" is done.

## The owner's answers, 27 December

- Readers listen to their own recordings in the app: at once, by tapping the mistake, and later.
- The recordings may also train the model.
- Sign-in: Google on Android, Apple on iPhone.
- There is no lawyer.
- AI marks the clips; nobody is hired to. The reader's own answers check it: "Not a mistake" says the AI was wrong, and a
  word then read rightly says it was likely right. Each clip is sent with that answer. A small set checked by someone who
  knows tajweed is still needed, to tell whether a new model is better than the old one before it is released.
- Signing in comes with the recordings, so readers see and delete their own. The privacy page keeps the contact address it has.

So it is built in three parts, each useful without the next:

1. **On the phone (built, this branch).** Each mistake's sound is saved on the device, newest 100 words, and plays from the
   mistake's card, My mistakes and its history. A switch and a delete button are in Settings. No account, nothing sent.
2. **Training, with permission.** The rest of this page. It needs no account.
3. **Sign-in,** so that recordings and mistakes follow a reader to another phone. A design of its own: accounts, deleting an
   account inside the app (both stores ask for it), and new privacy answers.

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

1. Someone qualified in privacy law has read the card and the policy: Canada, the EU and UK, US children's law, religious
   belief. The owner has no lawyer; a free clinic or the privacy commissioner's advice for businesses may do.
2. The owner has named who checks the small test set.
3. In one release: `privacy.html`, the policy's list of hosts in `index.html`, Recite's download note,
   `PrivacyInfo.xcprivacy`, and the App Store and Google Play answers.
4. The Cloudflare bucket, its 12-month rule and the Worker are made in the owner's account.
5. The test set is ready: a few hundred clips checked by someone who knows tajweed.
