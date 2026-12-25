# One part of the long iPhone run (.github/workflows/iphone-session.yml): session.sh <part>. Results land in sim/.
# Every part starts from the newest code; what has not changed since the part before is not built again.
set -uo pipefail
P=$1
ID=com.almauiza.quran
rm -rf sim site Products; mkdir -p sim site; touch sim/log.txt
echo "SAID part $P on $(git log -1 --format='%h %s')"

if ! git diff --quiet "$(cat .built-app 2>/dev/null || echo none)" HEAD -- ios 2>/dev/null; then
  (cd ios && xcodegen generate >/dev/null
    # Only this copy may read from the machine it runs on.
    plutil -insert NSAppTransportSecurity -json '{"NSAllowsLocalNetworking":true}' Generated/Info.plist
    xcodebuild build-for-testing -project AlMauiza.xcodeproj -scheme AlMauiza -configuration Debug -destination 'generic/platform=iOS Simulator' -derivedDataPath build CODE_SIGN_IDENTITY=- | grep -E "error|BUILD|FAILED") || exit 1
  git rev-parse HEAD > .built-app
fi
cp -R ios/build/Build/Products Products
APP="$PWD/Products/Debug-iphonesimulator/AlMauiza.app"

U=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; a=[x for k,v in d.items() if 'iOS-26' in k for x in v if x['name'].startswith('iPhone 17')]; print(a[0]['udid'])")
bash scripts/iphone/boot.sh "$U" || exit 1
xcrun simctl terminate "$U" $ID 2>/dev/null
xcrun simctl uninstall "$U" $ID 2>/dev/null
xcrun simctl install "$U" "$APP" || exit 1
xcrun simctl privacy "$U" grant microphone $ID

# js file, what it is to do, seconds at most, seconds between pictures
run() {
  xcrun simctl terminate "$U" $ID 2>/dev/null
  SIMCTL_CHILD_START_JS="{const what='$2';$(cat "scripts/iphone/$1.js")}" xcrun simctl launch --stdout="$PWD/sim/$2.txt" --stderr="$PWD/sim/$2.err" "$U" $ID
  for i in $(seq 1 "$3"); do
    grep -qE "^SAY .*END" "sim/$2.txt" 2>/dev/null && break
    [ $((i % $4)) = 0 ] && xcrun simctl io "$U" screenshot --type=jpeg "sim/$2-$(printf %03d "$i").jpg" >/dev/null 2>&1
    sleep 1
  done
  xcrun simctl io "$U" screenshot --type=jpeg "sim/$2-end.jpg" >/dev/null 2>&1
  grep SAY "sim/$2.txt" || echo "SAY $2 nothing at all" | tee -a "sim/$2.txt"
}

taps() { # light or dark, welcome 1 or 0, screens, away
  if ! git diff --quiet "$(cat .built-web 2>/dev/null || echo none)" HEAD -- src public index.html vite.config.ts package-lock.json 2>/dev/null; then
    npm ci --silent && BASE_PATH=/mushaf-preview/ VITE_STORAGE_NS=mushaf-preview npx vite build --logLevel error || return 1
    git rev-parse HEAD > .built-web
  fi
  cp -R dist site/mushaf-preview
  python3 scripts/iphone/serve.py & local S=$!
  xcrun simctl ui "$U" appearance "$1"
  xcrun simctl status_bar "$U" override --time 9:41
  export TEST_RUNNER_WELCOME=$2 TEST_RUNNER_SCREENS=$3 TEST_RUNNER_AWAY=${4:-} TEST_RUNNER_SECONDS=2100 TEST_RUNNER_OUT="$PWD/sim"
  export TEST_RUNNER_PAST="for (const k of ['v2-welcome','v2-hifz-beta-seen']) localStorage.setItem('mushaf-preview:'+k,'1')"
  xcodebuild test-without-building -xctestrun Products/*.xctestrun -destination "id=$U" -only-testing:Taps/Taps/$([ -n "${4:-}" ] && echo testAway || echo testEveryButton) 2>&1 | tee sim/xcode.txt | grep -E "^TAP|error:|Executed|FAILED"
  ls -t ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i "webcontent\|AlMauiza" | sed 's/^/CRASHLOG /' | tee sim/crashes.txt
  kill $S
  xcrun simctl ui "$U" appearance light
  grep -qE "^TAP (screen|ALIVE|FROZEN)" sim/xcode.txt
}

case $P in
  look)
    xcrun simctl launch "$U" $ID; sleep 45
    run heights first 60 3; sleep 10
    for l in en ar; do
      xcrun simctl io "$U" recordVideo --codec=h264 --force sim/$l.mp4 >/dev/null 2>&1 & R=$!
      run heights $l 150 3
      kill -INT $R; wait $R
    done ;;
  offline)
    # A fresh simulator takes its time over the first opening.
    xcrun simctl launch "$U" $ID; sleep 60
    run offline first 120 20; sleep 30
    run offline online 900 20
    N=$(route -n get default | awk '/interface/{print $2}')
    # Whatever happens, the machine gets its connection back.
    (sleep 960; sudo pfctl -d; sudo ifconfig "$N" up) >/dev/null 2>&1 & W=$!
    echo "block drop quick on $N all" | sudo pfctl -ef - 2>/dev/null
    curl -sm 5 https://example.com >/dev/null && echo "SAY the cut did not work" | tee -a sim/dead.txt
    run offline dead 420 20
    sudo pfctl -d 2>/dev/null; sudo ifconfig "$N" down; sleep 4
    run offline plane 420 20
    kill $W; sudo ifconfig "$N" up; sleep 20 ;;
  first) taps light 1 '/ /me /settings' ;;
  away) taps light 0 '' '/ /live/makkah /library/studio /salah' ;;
  reader) taps light 0 '/mushaf/50 /recite/50 /hifz/50 /mushaf/604' ;;
  listen) taps dark 0 '/library/studio /library/makkah /player /surah/67 /person/sudais /search' ;;
  rest) taps dark 1 '/ /mushaf/2 /salah /live/makkah /mistakes /challenge' ;;
esac
T=$?
grep -h "FAIL\|nothing at all" sim/*.txt && exit 1
exit $T
