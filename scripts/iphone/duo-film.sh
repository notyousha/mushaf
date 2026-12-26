# Films the app on the iPhone Duo simulator $1, into sim/. $2: `open` or `closed`, the ways in and out of the reader
# (moves.js) on that screen; `fold`, a page of the Mushaf while the phone is opened, turned and closed.
U=$1; PART=$2; A=com.almauiza.quran
S=http://localhost:4173/mushaf-preview/
P="for (const k of ['v2-welcome','v2-hifz-beta-seen']) localStorage.setItem('mushaf-preview:'+k,'1')"
# The inner display is 2007 wide, the outer 1398.
display() { xcrun simctl io "$U" enumerate | awk -v w="$1" '/UUID:/{u=$2} /Default width:/{if ($3 == w) print u}' | head -1; }
IN=$(display 2007); OUT=$(display 1398)
echo "SAID inner $IN outer $OUT"
film() { xcrun simctl io "$U" recordVideo --codec=h264 --display="$1" --force "sim/$2.mp4" > "sim/$2.txt" 2>&1 & }
stop() { pkill -INT -f "simctl io .* recordVideo" || true; sleep 8; }
pose() { $FOLD "$U" --hinge "$1" --orientation "$2"; echo "POSE $1 $2 $(date +%s)" | tee -a sim/log.txt; }
if [ "$PART" = fold ]; then
  pose closed portrait
  SIMCTL_CHILD_START_URL="$S#/2/mushaf/50" SIMCTL_CHILD_START_JS="$P" xcrun simctl launch "$U" $A; sleep 30
  film "$IN" fold-inner; film "$OUT" fold-outer; sleep 3
  pose open portrait; sleep 5
  pose open landscape-left; sleep 5
  pose open portrait; sleep 5
  pose closed portrait; sleep 5
  stop
else
  if [ "$PART" = open ]; then pose open portrait; D=$IN; else pose closed portrait; D=$OUT; fi
  export SIMCTL_CHILD_START_URL="$S?s=1#/2" SIMCTL_CHILD_START_JS="{$(cat scripts/iphone/moves.js)}"
  # The first opening only puts the welcome behind it.
  xcrun simctl launch "$U" $A; sleep 40; xcrun simctl terminate "$U" $A
  film "$D" "moves-$PART"
  xcrun simctl launch --stdout="$PWD/sim/moves.txt" "$U" $A
  for i in $(seq 1 180); do grep -q END sim/moves.txt 2>/dev/null && break; sleep 1; done
  stop
  grep SAY sim/moves.txt; grep -q END sim/moves.txt
fi
ls -l sim
test -s "sim/$(ls sim | grep mp4 | head -1)"
