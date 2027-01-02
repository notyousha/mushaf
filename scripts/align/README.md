# Forced alignment — what it costs, and how to run it

`build.py` aligns a recitation to the Uthmani text and writes
`data/timings-<reciter>.json`, the same shape the Quranic Universal Audio
export uses. That file is what gives the app word-by-word highlighting, Talqeen
and the Fork Drill.

## The cost is the whole story

Alignment runs at roughly **real time on a CPU**, and this is a CPU-only
toolchain — `torch` here is a `+cpu` build with no CUDA, on two threads.
Measured on this machine: **50.6 seconds of compute per megabyte of audio.**

That turns into:

| job | audio | compute |
|---|---|---|
| one short surah (al-Fatihah) | 0.7 MB | ~1 minute |
| Al-Mursalat, 50 ayahs | 7 MB | ~6.5 minutes |
| Al-Dosari, the 76 surahs still missing | 2.14 GB | **~32 hours** |
| every reciter in the catalog | 35.2 GB | **~22 days** |
| one Taraweeh year, one mosque | ~1.5 GB | ~21 hours |

So "align everything" is not a command anyone runs; it is a fortnight of a
machine's life. What makes it tractable is that the job is **resumable** and
publishes **partial coverage**, and that coverage is useful the moment it
exists — `timingGranularity` answers per surah, so a reciter timed for juz 30
follows the words there and simply says nothing elsewhere.

## On GitHub Actions

`.github/workflows/align.yml` runs the same script on standard runners (4
vCPU, 16 GB), where it is about ten times faster than the laptop: measured on
juz 30 of Makkah 1447, Al-Husary and Fares Abbad, **5.4-7.1 s of compute per
MB** (0.09-0.17x real time). It plans shards (longest surah to the lightest
shard, shortest-first inside each), runs up to 8 at once, reviews each shard
with `review.py`, reassembles with this script's `--merge` and commits the
file to `rebuild`. Surahs already in the committed file are skipped.

```
gh workflow run align.yml --ref rebuild -f reciter=haram-1446 -f surahs=all
gh workflow run align.yml --ref rebuild -f reciter=fares -f surahs=78-114 -f commit=false
```

`commit=false` leaves the result as the run's `timings` artifact, which is how
a run is scored against published timings without landing.

**Long surahs take a checkpointed Viterbi.** torchaudio's `forced_align`
segfaults once its trellis, T frames x (2L+1) states, passes 2^31 cells
(measured: 2.03e9 aligned, 2.65e9 crashed): surahs 2-12 and 16-18 for most
recitations. Above that limit `ctc.py` runs its own `viterbi()` over the same
emissions instead, which keeps the score row only every sqrt(T) frames and
recomputes each stretch on the way back: about 250 MB for a two-hour
Al-Baqarah rather than 18 GB. It returns the same path as `forced_align`
(`test_viterbi.py`, run by the `viterbi` job in `align.yml`). Set
`ALIGN_TRELLIS_CELLS=0` to force it on any surah.

## Running it

```
npm run align -- <reciter> <route> [surah ...]
```

The reciter id and route are the ones in `scripts/refresh-catalog.mjs`.

```
npm run align -- dosari d 78 79 80     # three surahs
npm run align -- dosari d              # everything the catalog has
npm run align -- ghilan gh             # a different reciter
```

Each surah is cached under `.cache/timings/<reciter>/` as it finishes and the
JSON is reassembled from whatever is present, so the job can be stopped with
Ctrl-C and restarted without losing work.

**Order matters more than it looks.** Passing the surahs shortest-first means
coverage grows fastest per hour spent, which matters when the job will be
interrupted long before it finishes:

```
node -e "const c=require('./data/catalog.json'),t=require('./data/timings-dosari.json');
const done=new Set(Object.keys(t.surahs).map(Number));
console.log(c.reciters.find(r=>r.id==='dosari').surahs
  .filter(s=>!done.has(s.surah)).sort((a,b)=>a.bytes-b.bytes)
  .map(s=>s.surah).join(' '))"
```

## Taraweeh years

A mosque-year is a route of two segments, and it aligns like any other:

```
npm run align -- haram-1447 haram/1447
npm run align -- nabawi-1446 nabawi/1446
```

Both `haram/{year}` and `nabawi/{year}` resolve for 1446 and 1447.

Two things to know before shipping one. `tests/granularity.test.ts` refuses
timings for any Taraweeh compilation that came from outside — the rule is that
the only permitted route is our own alignment, **with its provenance written
down**, so a new entry needs the test updated and the `source` field filled in
honestly. And Taraweeh is a rotating imam: the timings belong to that year's
recording and to nothing else, exactly as they belong to one reciter's
recording elsewhere.

## After an alignment

1. `accept.py parts <id> <folder>`; `whole.py` (is every surah timed to its file's end?); commit.
2. `opening.py <id>` (`opening.yml`), then `opening.py accept`: the letters that open 29 surahs, by their names.
3. `times.yml`, then `accept.py ear <folder>`: takes in the moved starts and lists in `byAyah` what did not fit.
4. `clips.yml` (jobs in `clips.txt`), then `clips.py accept <folder>`: a second listener clears those of `byAyah` whose words are where they should be.
5. What is still in `byAyah`: the second aligner, below.
6. Name the id in `HEARD` (`src/mushaf/data.ts`).

## The second aligner (2 January 2027)

278 surahs, nearly all of Taraweeh, had word times that the second listener refused. Mostly the times were at
fault, not the recordings: in the echo of a hall the first aligner puts many words one place off. `second.py` times them with another
model, uabbas79/quran-phoneme-w2v-bert (MIT; CI only), which knows the sounds of each word, where they change at a
breath, and lets the imam say a few words again.

1. `closer.yml` runs the lines of `closer.txt`: `second.py emit 0/8 byAyah` and so on keep what the model heard (half of
   real time on a runner). Everything after that is tried without hearing the recording again.
2. `judge.yml` takes the run named in `judge.txt`, times it (`second.py times`), and hears it with `clips.py`, unchanged.
3. `second.py take <times> <clips>` puts into `data/` the times of the surahs that passed, and nothing else.

**What it was measured on.** Ten surahs of Al-Burhaji and Fares Abbad with published word times: the middle word
0.02 s from them, 93 to 100% of words within 0.3 s (its own bias of under 0.05 s taken off). The judge, on 14 known
surahs timed this way: 14 pass; half a second late or early, none. Of the 270 timed and heard at
first, 195 passed; in the end 205 of the 278 are followed by the word and 73 are not.

**What was tried and did not help.** Moving all its times by -0.15, -0.1, -0.05 or 0.05 s: each was worse than none.
Hearing very short surahs (under four clips) a second time, cut elsewhere, by the usual mark: 4 of 48 passed half a
second late, so such a surah has to be right in every clip (29 of 48 known ones are, and none late);
neither of the two in question was.

**The better of two.** Where the new times were wrong in a clip and the old ones right, `second.py mix` takes the old.
As that is put together by what the judge said, it has to pass twice: by the usual cut and by another (`other`). The
control, two wrong sets half a second early and late put together the same way, passes neither on any of 14. Nine more
surahs came in by it.

Al-Budair's 14 had only published ayah starts, 2.4 s behind this recording; it has words now. His 21 missed by one run of
four clips; its published starts are about 26 s off from ayah 103 on, and are still what the app follows.

**What cannot be followed by the word, whatever the aligner.** Some files of Taraweeh are not the surah they are named
for, or stop early; `byAyah` holds those still offered, and the files need replacing:

- Another surah: Makkah 1434, files 48 to 53 (each is the surah before it: 48 is 47, and so on); Makkah 1421, 70 (is 72)
  and 78 (is 77); Makkah 1422, 88 (is 87). The app knows them (`src/catalog/otherFile.ts`), and so do these scripts
  (`file_of` in `words.py`): 48 to 52 of 1434 play from files 49 to 53, each heard whole there, and were timed from those;
  all five passed the judge. File 54 holds the whole of 53 (4.4 to 352 s), then 54 from 357 s, and is followed
  there; 53 is not offered.
- Cut short, by the share of the text that is there: Makkah 1419, 28 (almost none), 40 (35%), 13 (43%), 41 (35%), 51
  (70%); Makkah 1422, 45 (56%); Makkah 1423, 37 (66%) and 38 (80%); Makkah 1424, 83 (19%).

The rest are muffled (Makkah 1414 above all), too short to judge, or have words said again that no single time fits.
Husary's Warsh 73 and Al-Maasrawi's Al-Bazzi 1 were not tried: the model's table of sounds is Hafs.
