# Where this work stands (25-26 Dec 2026, night). The owner is asleep: ask nothing, check everything, nothing gets posted.
Deliver to ~/Downloads/Al-Mauiza Instagram. 14 posts + glass logo reel already there and final.
1. Swipe slides: covers 10, 00, 21, 20 stay as they are; each gets 4 new connected slides (set C in ig.py). All different features. Last slide has www.almauiza.app in a Liquid Glass pill. b4 (last burgundy slide) and the ends of both reels get it too; every caption ends with it.
   Domain bought 26 Dec 2026, was still a parking page with no HTTPS: tell the owner to open the site before posting.
   Caption 6 said "Your voice stays on your phone": wrong for the iPhone welcome (Apple's speech service, one try). Reword.
2. Radio reel (radio/): film.py draws 0-34.3 s, then the glass logo film and an end card. Voices proven by voice match: Jaber 1408, Ayyub 1410, Sudais 1414, Shuraim 1416; Ar-Rahman 1-9 whole. Final 1440x2560.
   To do: drafts until right, sound.py, finals, join, check, READ ME, memory.
Night log: rough preview of the radio reel sent and liked (26 Dec, "laggy" = draft was 5 fps). Slides at full size: run 51899238883 (getig.sh). Radio full-size test: run 51899238822 (radio/get.sh). Next: copy s/ig/*/X.png to final/X/X.png, url.png cropped to radio/a/url.png, python package.py, ending.py for the logo reel, radio finals ("14 1 1 SPP" in radio/size.txt), python radio/sound.py, radio/join.py, checks, reviewer, memory. Delete the ROUGH PREVIEW from Downloads once the final is there.
26 Dec 00:20: full-size radio test was excellent. radio/size.txt = "PARTS STEP SCALE SPP RANGE". Testing clearer $0 glass (range 950-1029), then finals: "28 1 1 40 0-1028" (about 3-5 h).
FINAL FRAMES RUN: 51903645847 (started 00:34, about 4-5 h). NEVER push radio/film.py or radio/size.txt before it is done.
51903985270 Instagram posts queued
51903645847 The radio reel queued
00:55: 13 slides final in final/. Redraw of d3 m3 h1 h3 url = run 51903985270 -> final/, then url crop, package.py, ending.py.
01:35: glass logo reel with address DELIVERED (5.8 s, both sizes). radio/a/url.png in place. d3 final. Left: m3 h1 h3 (run 51903985270) -> view, final/, package.py; radio finals run 51903645847.
h3 star redraw run: 51911072636
02:25: m3 final. h3 star: run 51911072636 -> s/fin/h3b, view, final/h3, package.py. Reel parts: bash radio/fetch.sh (repeat), then check, sound.py, join.py.
02:35: all slides delivered (package.py). Only the radio reel is left.
05:25: 774 frames in (bash radio/fetch.sh for the rest), radio/check.py = frame check, flags at 233 and 841-843 are planned moves. mix.wav rebuilt. Next: all 1029 -> contact sheets -> join.py 1440 in ranges -> mux -> reviewer agent -> deliver.
06:10: 993 frames in, only part 23 (every 28th frame from 23) missing. Joining at 1440 in ranges into radio/s/j/ (e = 35-41.2 done).
06:15: ALL 1029 frames in. Joining ranges a 0-10, b 10-20, c 20-28, d 28-35, e done -> s/j/.
06:45: c d e good. Redoing a1 0-5, a2 5-10, b1 10-15, b2 15-20 (longer pieces hit the time limit). Count frames of each piece.
07:20: radio/s/reel.mp4 = full film with sound, measured (1236 frames, -14 LUFS, smooth). Now: reviewer agent, then deliver to Downloads/Al-Mauiza Instagram/4 - Vintage radio reel, delete ROUGH PREVIEW, captions, memory, report, delete cron 3e773545.
07:35 REVIEW of reel.mp4: MUST FIX 1) 20.1-21.2 s speaker bars cover the Kaaba art + ayah; 2) 24.57 s slider passes "1416, no recording found yet"; 3) 9.5-10.6 s 1408 digits over printed words/off the card. SHOULD: bars vanish one frame 18.87-19.27; Sudais print cuts through Ayyub's 15.7; counter mirrored digits 16-17; 5.9 s white patches on tape. Fix film.py, redraw only those frames via RANGE (final run is over, pushing film.py is fine now), rejoin those 5 s pieces.
radio FIX test frames run (film.py fixed 07:50, old copy radio/s/film-before-review.py): 51946881864
Test frames: gh run download <run> -n radio-<part>; look at all 18. If good: size.txt "20 1 1 40 177-245,270-317,450-509,550-646,<year frames>" and push = the redraw; put the new pngs over radio/s/f, delete s/small.npz, check.py, rejoin a2 b1 b2 c (5-10,10-15,15-20,20-28) + a1 if touched, concat (s/j/list.txt), mux s/mix.wav, reviewer looks at the changed parts again, deliver.
08:05 radio REDRAW run (287 frames, 20 parts; look first at 505-509 = counter glass, must read 1414 the right way up): 51947497987
08:20: redraw looked at (5 of 20 parts): counter, desk, tape, morph all GOOD. bash radio/fetch2.sh for the rest -> s/f2 (287 frames), then copy over s/f, rm s/small.npz entries, rejoin 5 s pieces a2 b1 b2 c1(20-24) c2(24-28).
09:20: all 287 redrawn frames in s/f. Join again: a2 5-7.5.. etc pieces in s/j2/, seconds 5-28 (a1, d, e in s/j are still good).
09:35: check clean. Joining s/j2/p1..p9 (2.5 s pieces 5..28), then list: j/a1, j2/p1-9, j/d, j/e. ok.txt lists finished ones.
09:55: s/reel2.mp4 assembled+measured -> second review of changed parts, then deliver
10:00: reviewer looking at reel2.mp4; s/phone.mp4 = small copy to send. If passed: deliver.
10:10 REVIEW PASSED. Last touch: frame 760 redraw, run 51964008439 -> s/f, remake piece 750-795 into s/j2/750.mp4, concat s/j2/list.txt, small copy s/phone.mp4, DELIVER (folder 4), delete ROUGH PREVIEW, report, delete cron 3e773545.
10:25 ALL DELIVERED. Left: send files, report, delete cron 3e773545.
