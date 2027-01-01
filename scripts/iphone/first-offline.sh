#!/bin/bash
# A phone that has never opened the app and has no internet: its own screens, then the live site with what was done in them.
A=com.almauiza.quran
H="notyousha.github.io api.qurancdn.com verses.quran.foundation mushaf-audio.mushaftarteel.workers.dev mauiza-khutbah.mushaftarteel.workers.dev haramain.prh.gov.sa archive.org download.quranicaudio.com cdn.mp3quran.net"
shot() { xcrun simctl io "$U" screenshot "sim/$1.png" >/dev/null 2>&1; }
run() { # name, script, seconds
  xcrun simctl terminate "$U" $A 2>/dev/null; sleep 1
  SIMCTL_CHILD_START_JS="$2" xcrun simctl launch --stdout="$PWD/sim/$1.txt" "$U" $A >/dev/null; sleep "$3"; shot "$1"; }
say="const s=(x)=>webkit.messageHandlers.mushaf.postMessage(JSON.stringify({kind:'say',payload:x}));"
state="setTimeout(()=>s(JSON.stringify({at:location.href,code:import.meta?'':'',src:document.querySelector('script[type=module]').src,name:localStorage.getItem('mushaf:v2-name'),native:document.documentElement.classList.contains('is-native'),css:getComputedStyle(document.body).backgroundColor,font:document.fonts.size,text:document.body.innerText.slice(0,160)})),6000);"
state="${state/code:import.meta?\'\':\'\',/}"
for h in $H; do echo "127.0.0.1 $h" | sudo tee -a /etc/hosts >/dev/null; done; sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder
xcrun simctl install "$U" "$APP"
state="{const q=indexedDB.open('mushaf');q.onsuccess=()=>{const g=q.result.transaction('prefs').objectStore('prefs').get('probe');g.onsuccess=()=>{window.held=g.result}}};${state/name:/held:window.held,name:}"
run 1-first "" 20
run 2-home "$say localStorage.setItem('mushaf:v2-welcome','1');localStorage.setItem('mushaf:v2-name','Offline');{const q=indexedDB.open('mushaf');q.onsuccess=()=>q.result.transaction('prefs','readwrite').objectStore('prefs').put(7,'probe')};location.hash='#/2';$state" 40
run 3-mushaf "$say location.hash='#/2/mushaf/305';$state" 35
run 4-a-home "$say location.hash='#/2';$state" 35
xcrun simctl ui "$U" appearance dark; run 4-b-home-dark "$say location.hash='#/2';$state" 30; xcrun simctl ui "$U" appearance light
run 4-listen "$say location.hash='#/2/library';$state" 30
sudo sed -i '' '/^127.0.0.1 .*\./d' /etc/hosts; sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder
run 5-online "$say location.hash='#/2/me';$state" 45
grep -h SAY sim/*.txt | tee sim/said.txt
bad=0
ok() { if grep -h SAY "sim/$1.txt" | grep -q "$2"; then echo "PASS $3"; else echo "FAIL $3"; bad=1; fi; }
ok 2-home 'Rajab\|Shaban\|Makkah' "without internet the app's own screens open"
ok 3-mushaf '"held":7,"name":"Offline"' "closed and opened without internet, it remembers"
ok 2-home 'https://notyousha.github.io/mushaf/' "under the live site's address"
ok 2-home '"native":true' "with the iPhone's own bars"
ok 5-online 'https://notyousha.github.io/mushaf/assets/' "with internet the live site opens"
ok 5-online '"name":"Offline"' "with what was chosen without internet"
# The database is put back by the site's own code (src/storage/ownCopy.ts), which the live site has from its next release on.
D=$(xcrun simctl get_app_container "$U" $A data)/Library/Application\ Support/own-copy.json
if grep -q '"held":7' sim/5-online.txt; then echo "PASS its practice is in the live site too"; [ -f "$D" ] && { echo "FAIL the app lets go of it then"; bad=1; } || echo "PASS the app lets go of it then"
elif grep -q '"probe",7' "$D"; then echo "WAITS the live site is from before this; the app still holds the reader's practice"
else echo "FAIL the reader's practice is lost"; bad=1; fi
if grep -h SAY sim/3-mushaf.txt sim/5-online.txt | grep -q "Welcome to"; then echo "FAIL the welcome, once skipped, does not come back"; bad=1; else echo "PASS the welcome, once skipped, does not come back"; fi
exit $bad
