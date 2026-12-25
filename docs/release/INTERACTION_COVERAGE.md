# What was pressed

`scripts/press.mjs` on `e55f98c`: every control on 24 addresses, on six sizes (small and large iPhone, Safari's engine, tablet, fold, computer).

- 1,727 presses in the last round (run 51768117106). One was too slow to press, "Back 10 seconds" on the smallest iPhone; once the Linux build of Safari's engine ended, in the player.
- "Does nothing": a choice already chosen (All, To correct), and "Hold to see the page", which wants holding.
- "Covered" or "cannot be reached": the control stood under the bottom bar, or the row was still moving, when the script pressed. A finger
  scrolls first.

By script besides: gestures of the player (pull down, order of what plays next), forty tab changes in four seconds, play and pause 21 times,
broken addresses (`scripts/breakit.mjs`), and the errands in USER_TESTING_REPORT.md.

Two fingers on the page (nearer, further, held) are measured frame by frame in `scripts/look.mjs`, `pinch`.

**Not covered:** pinching by a real hand, swiping back from the edge on an iPhone, long presses by a real finger, the lock screen, headphone buttons.
