# What the listener can and cannot hear

24 December 2026. Figures from `docs/rebuild/RECITE_JUDGE.md`: professional reciters, two sets of ordinary readers, and the same
recordings with words cut out, swapped, or a vowel changed by editing. Edited sound is not a real slip, so real use may differ.

| Feature | State | Measured |
| --- | --- | --- |
| Word tracking | Validated | 2,999 of 2,999 words of nine reciters |
| Finding the place, from any ayah | Validated | 419 of 419 |
| Missing words | Validated | 221 of 249 caught |
| Substituted words | Needs more validation | 88% of clearly different words, about 61% of ones that sound close |
| Additional words | Needs more validation | From the engine; no set of our own |
| Letter pronunciation | **Not usable** | A mispronounced letter was caught 1 time in 42 |
| Fathah, kasrah, dammah | Experimental | 50 of 106 changed vowels caught |
| Sukoon | Insufficient evidence | |
| Shaddah | Not implemented | A dropped shaddah is not marked, on purpose: it could not be told reliably |
| Tanween | Insufficient evidence | |
| Madd, ghunnah, ikhfa, idgham, iqlab, izhar, qalqalah, tafkheem, tarqeeq | **Not implemented** | |
| Similar ayahs | Validated | 14 passages, four reciters: no word missed after the first ayah |
| Self-correction | Implemented | The mark is taken back when the word is said again; no set of our own |
| Noise | See OFFLINE_ACCURACY_RESULTS.md | |

## Straight answers

1. **What can it detect?** Missed words, clearly wrong words, and about half of changed short vowels.
2. **What does it miss?** About four in ten wrong words that sound close, half of the vowels, nearly every mispronounced letter, and all
   of tajweed.
3. **Can it detect wrong tashkeel?** Sometimes. About half, on edited sound. It must stay marked beta.
4. **Can it hear tajweed?** No.
5. **Does it work with no internet?** Yes, after one download.
6. **How often does it blame a correct reader?** On correct clips of ordinary readers: 1 word in 1,325 for the word and 2 for a vowel;
   on a second set, 2 in 1,605 for the word. A slow, drawn-out reading does worse: six false vowel marks for Al-Husary in 14 passages.
7. **What was improved?** The place is found by listening, wrong words judged without waiting for the next one, vowels read from a lower
   layer of the model by a small network of ours, thresholds raised to stop false marks, mistakes kept until read correctly three times,
   and less than half the computing (RECITATION_ENGINE_AUDIT.md).
8. **What needs experts?** See REMAINING_TRAINING_REQUIREMENTS.md.
9. **What may be advertised?** OFFLINE_MARKETING_CLAIMS.md.
10. **Ready for the public?** As a beta that follows and helps, yes, once tried on real phones. As a judge of tashkeel or tajweed, no.
