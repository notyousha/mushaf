# Launch audit: how every part of the app is checked before release

A plan, written 23 December 2026. Not started: the owner starts it when the features are finished. No new features
are added while it runs. Every heavy step runs in GitHub Actions, never on the laptop.

## The rule

One table lists every screen and every control. A row is done only when it has a proof: a passing check, a picture or a
person who tried it. "Looked at the code" is not a proof. The release waits until no row is empty and no fault marked
"must fix" is open.

## Stage 1: the list

1. Take every address from `parse()` in `src/v2/Shell.tsx` (18 screens) and every button, link, switch and field a browser
   finds on each, in both themes. A script writes the table, so nothing is left out by memory.
2. Add what cannot be seen: downloads, playback in the background, the service worker, the audio Worker, saved data.

## Stage 2: machines try everything

| Check | How | Have it? |
|---|---|---|
| Types, unit tests, production build | `check.yml` | Yes |
| Every control pressed once on every screen; no crash, no dead button | New crawler over the Stage 1 table, Chromium and WebKit | No |
| Random use for a long time | gremlins.js on each screen; any error fails | No |
| Random order of real actions (play, seek, change reciter, go back, go offline) against a simple model | fast-check commands driving Playwright; it cuts a failure down to the shortest steps | No |
| Back button from every screen, including the live page | `smooth-check.mjs`, widened to all screens | Part |
| Sizes: small phone, large phone, tablet, computer; largest text; all five languages | `testers.yml`, `shots.yml`, widened | Part |
| Pictures compared with the last approved ones | `look.yml` pictures with a pixel comparison | No |
| Flashes and flicker | `flicker.yml`, and `safari-fade` for letters | Yes |
| Accessibility: labels, contrast, keyboard, target size | axe on every screen, then TalkBack and VoiceOver by hand | No |
| Speed | Lighthouse on the preview (target 80 or more for performance), long tasks from `smooth-check.mjs` | Part |

## Stage 3: things going wrong

- No network, slow network, network lost in the middle of a surah or a download, and the network returning.
- An audio host that is down, returns the wrong length or refuses ranges; the Haramain feed empty or malformed.
- Storage full; saved data damaged; private browsing.
- Microphone refused, taken by a call, or unplugged; a phone call and headphones removed during playback.
- Double taps on every button that starts something; the app closed and reopened in the middle of each task.
- Two hours of continuous playback with the screen off, watching memory.
- A backup made, the data cleared, the backup restored, and the two compared.

## Stage 4: the Quran itself

This matters more than any other stage, and no general audit tool knows to do it.

- The text compared byte for byte with the pinned sources; all 604 pages drawn and their words counted.
- Every catalogue recording opened: it answers, it seeks, its length is plausible, and it is the right surah and reciter
  (`heard.yml` listens). Every surah each reciter claims is present.
- Word following sampled for every timed reciter at the start, middle and end of long surahs.
- Recite and Hifz against real recordings with known mistakes: how many are caught, and how often a correct word is
  called wrong. A false alarm on a correct recitation is the worse fault.
- A person who knows the Quran well checks a sample of pages, tajweed colours and translations.

## Stage 5: safety, privacy and rights

- Secrets searched for in the files and the whole git history; dependencies checked for known holes; the content policy
  and the Worker's allowed origins and hosts reviewed.
- Every request the app makes recorded and compared with `privacy.html` and both stores' privacy forms.
- `LICENCES.md` read row by row. Open today: the right to use the photographs and biographies from Haramain Recordings,
  and written proof for streamed audio and video, which Apple can ask for under guideline 5.2.3.

## Stage 6: updating the people who already have the app

- The version now on Google Play installed, used (downloads, bookmarks, place), then updated over: nothing may be lost.
- Asset links, `start_url`, `scope`, manifest id and `privacy.html` unchanged and working.
- A way back rehearsed: how the old version is put back within minutes, and that it still reads the data.

## Stage 7: stores and real phones

- Play: upload to a closed test first and read the pre-launch report (crashes, performance, accessibility). Then a staged
  release, a small share first, watching the crash and freeze rates before widening.
- Apple: a plain website in a wrapper can be refused under guideline 4.2, so the app must show what is its own: offline
  use, background audio, lock-screen controls, following the voice. TestFlight before review.
- Ten or more people on their own phones for a week, old and new, Android and iPhone, with a short list of tasks and one
  place to report. At least one uses it in Arabic and one is an older person.

## Stage 8: the decision

Faults are sorted: must fix (crash, lost data, wrong Quran text or recitation, privacy, dead control), should fix, can
wait. Each fix gets a check that would have caught it, and all checks run again from the start on the final build. The
owner reads the table and says yes. Only then does `master` move.

## Tools considered

- The general "pre-launch-audit" skill text the owner found: its loop (list, test, fix, run again) is used above. Its
  accounts and database parts do not apply until there is sign-in, and its local builds must run in Actions here.
- `pr-review-toolkit` and `code-review` plugins: useful as a second reader of the code in Stage 5. They read code; they do
  not use the app, so they replace none of the stages.
