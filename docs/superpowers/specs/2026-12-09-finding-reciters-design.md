# Finding reciters and recordings (Al Mauiza 2.0)

Date: 9 December 2026. Owner's choices in brainstorming: photos everywhere with a setting to turn them off; structure C (mosque tabs plus smart search).

## Goal

Anyone can reach any recording in a few taps or one search: a Haramain imam, a studio reciter, a particular Ramadan (for example 2019 = 1440), and a surah within it.

## Structure

- **Library** (dock tab): segmented tabs **Makkah | Madinah | Studio**, route `#/2/library/<makkah|madinah|studio>`.
  - Mosque tab: a strip of the imams who led there (round photos, most Ramadans first), then a grid of every Ramadan on record, each card "2019" large with "1440" and the imam count beneath. Tap opens that Ramadan.
  - Studio tab: a grid of studio reciters, photo tiles, A to Z.
- **Ramadan page** `#/2/ramadan/<place>/<year>`: header (mosque, "Ramadan 1440", "2019 · 7 imams"), the year's imams as tappable chips that filter the list to that imam's surahs, then every released surah with its imam and length. Tap plays. `?s=67` scrolls to and marks a surah; `?imam=sudais` starts filtered.
- **Person page** `#/2/person/<id>`: one page per human. Photo, Arabic and English names, studio recordings (each mushaf they recorded), and the Ramadans they led, grouped by mosque, as year chips that open the Ramadan page filtered to them.
- **Time machine** (one surah across every Ramadan) moves to `#/2/timemachine/<surah>/<place>`, reached from a surah page and the player's "Other years".
- **Search** `#/2/search`: one field that reads people's words: names in English or Arabic, Hijri or Gregorian years, mosque names, surah names or numbers, in any order ("sudais 2019", "mulk makkah", "1440 madinah", "السديس"). Results in groups: Reciters, Ramadans, Surahs. A surah plus a mosque without a year offers that surah's time machine.

## People

A person is an imam from `data/imams.json` or a studio reciter from the catalogue; a studio recording belongs to an imam when the English names match exactly (Badr Al-Turki and Abdulaziz Al-Turki stay separate). Studio-only people with several recordings (Husary, Abdul Basit) are grouped by name.

## Photos

Bundled portraits only, with their saved crops (`frames.card`). No photo: the Arabic name on a tinted tile, as on the approved Home. Settings has "Reciter photos" on or off (stored per device); off shows the Arabic tile everywhere.

## Honest limits

Years whose per-surah voices are not recorded show the year's imams on the header and no name on the rows. Ramadans missing from the archive are simply absent; nothing is invented.

## Testing

Unit tests for the search parser and the people builder (year mapping both ways, mosque words, Arabic names, same-surname separation). CI screenshots for Library tabs, a Ramadan page, a person page and search results on WebKit and Chromium.
