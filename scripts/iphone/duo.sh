# Pictures of the app on simulator $1, into sim/. A Duo closed, and open held each way; any other iPhone as it stands.
# foldctl is the only way to open or turn a Duo from a script (simctl and XCTest have none).
U=$1; DUO=$2; A=com.almauiza.quran
P="for (const k of ['v2-welcome','v2-hifz-beta-seen']) localStorage.setItem('mushaf-preview:'+k,'1');(()=>{const d=document.body.appendChild(document.createElement('i'));d.style.cssText='position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';let o='';setInterval(()=>{const t=innerWidth+'x'+innerHeight+' insets '+getComputedStyle(d).padding+' segments '+matchMedia('(horizontal-viewport-segments: 2)').matches+' spread '+!!document.querySelector('.pg-spread')+' '+location.hash;if(t!==o)fetch('/log',{method:'POST',body:'SAID '+(o=t)})},500)})()"
screens=$(xcrun simctl io "$U" enumerate | awk '/UUID:/{u=$2} /Display class: 0/{print u}')
echo "SAID displays: $screens"
for route in $SCREENS; do
  xcrun simctl terminate "$U" $A 2>/dev/null
  r=$route; [ "$r" = / ] && r=
  SIMCTL_CHILD_START_URL="http://localhost:4173/mushaf-preview/#/2$r" SIMCTL_CHILD_START_JS="$P" xcrun simctl launch "$U" $A
  sleep 24
  for pose in ${DUO:+closed open-side open-up half-side closed-again} ${DUO:-asis}; do
    case $pose in
      closed*) $FOLD "$U" --hinge closed --orientation portrait ;;
      open-side) $FOLD "$U" --hinge open --orientation landscape-left ;;
      open-up) $FOLD "$U" --hinge open --orientation portrait ;;
      half-side) $FOLD "$U" --hinge half --orientation landscape-left ;;
      asis|1) [ "$pose" = 1 ] && continue ;;
    esac
    sleep 5
    echo "POSE $pose $route" | tee -a sim/log.txt
    n=0
    for d in $screens; do
      n=$((n+1)); xcrun simctl io "$U" screenshot --type=jpeg --display="$d" "sim/$pose$(echo "$route" | tr / _)-$n.jpg" 2>&1 | grep -iE "error|invalid" || true
    done
    xcrun simctl io "$U" screenshot --type=jpeg "sim/$pose$(echo "$route" | tr / _)-main.jpg" >/dev/null 2>&1 || true
  done
done
