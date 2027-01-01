# store.sh <simulator> <en|ar> <name> : the store's bare screens of the app on that simulator, into pics/<lang>/<name>-*.png.
# A Duo (FOLD set) is taken closed, open and upright, and open on its side.
U=$1; L=$2; N=$3; A=com.almauiza.quran; out=pics/$L; mkdir -p "$out"
LIGHT=" translation page "
begin() { # what
  xcrun simctl terminate "$U" $A 2>/dev/null
  case "$LIGHT" in *" $1 "*) T=light ;; *) T=dark ;; esac
  xcrun simctl ui "$U" appearance $T
  : > sim/log.txt
  # As the keys are read when the app starts, they are set one start before.
  SIMCTL_CHILD_START_URL="http://localhost:5177/mushaf-preview/#/2/settings" SIMCTL_CHILD_START_JS="{const WHAT='$1',LANG='$L';$(cat scripts/iphone/store.js)}" xcrun simctl launch "$U" $A >/dev/null
  for i in $(seq 1 "${2:-150}"); do grep -qE "DONE|MISS" sim/log.txt && break; sleep 1; done
  echo "$T $(tail -1 sim/log.txt) after $i s"
}
snap() { # file
  if [ -z "$FOLD" ]; then xcrun simctl io "$U" screenshot --type=png "$out/$N-$1.png" >/dev/null 2>&1; return; fi
  n=0; for d in $screens; do n=$((n+1)); xcrun simctl io "$U" screenshot --type=png --display="$d" "$out/$N-$1-$2-$n.png" >/dev/null 2>&1 || true; done
}
[ -n "$FOLD" ] && screens=$(xcrun simctl io "$U" enumerate | awk '/UUID:/{u=$2} /Display class: 0/{print u}') && echo "displays: $screens"
xcrun simctl privacy "$U" grant microphone $A 2>/dev/null
[ -z "$FOLD" ] && xcrun simctl status_bar "$U" override --time 9:41 --dataNetwork wifi --wifiBars 3 --cellularBars 4 --batteryState discharging --batteryLevel 100
[ -n "$FOLD" ] && { xcrun simctl status_bar "$U" override --time 9:41 --wifiBars 3 --cellularBars 4 --batteryState discharging --batteryLevel 100 || true; "$FOLD" "$U" --hinge closed --orientation portrait; }
begin set; begin set
for s in $SCREENS; do
  # The reader's view is read as the app starts: for these, set first.
  case $s in translation|words|page*) begin "$s" ;; esac
  begin "$s"; grep -q MISS sim/log.txt && begin "$s"
  if [ -z "$FOLD" ]; then snap "$s"; continue; fi
  for pose in "closed closed portrait" "up open portrait" "side open landscape-left"; do
    set -- $pose; "$FOLD" "$U" --hinge "$2" --orientation "$3"; sleep 6; snap "$s" "$1"
  done
  "$FOLD" "$U" --hinge closed --orientation portrait
done
ls -la "$out"
