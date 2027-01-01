#!/bin/bash
# The Android app's own parts, on a running emulator (.github/workflows/android.yml).
set -u
P=com.almauiza.quran
mkdir -p phone
bad=0
ok() { if eval "$2"; then echo "PHONE ok   $1"; else echo "PHONE FAIL $1"; bad=1; fi; }
shot() { adb exec-out screencap -p > "phone/$1.png"; }
adb root; sleep 3; adb wait-for-device
# A phone that has only just started takes no app ("Broken pipe"): asked again until it does.
for i in $(seq 12); do
  adb install -r "$(find out -name '*debug*.apk' | head -1)" && break
  [ $i = 12 ] && { echo 'PHONE FAIL the app could not be put on the phone'; exit 1; }
  sleep 10
done
adb shell pm grant $P android.permission.POST_NOTIFICATIONS 2>/dev/null

adb shell am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "'almauiza://remind?at=750'" $P
sleep 2; shot set
ok 'a reminder is set' "adb shell dumpsys alarm | grep -A3 $P | grep -q 'RTC_WAKEUP\|remind'"
adb shell am broadcast -n $P/.Reminder -a remind
# A phone that has only just started is slow to show it. Counted, not grep -q: that closes the pipe on adb.
for i in $(seq 15); do sleep 2; n=$(adb shell dumpsys notification --noredact | grep -c "pkg=$P"); [ "$n" -gt 0 ] && break; done
echo "PHONE the notification was there after $((i * 2)) s"
ok 'it shows' "[ $n -gt 0 ]"
adb shell cmd statusbar expand-notifications; sleep 2; shot notification; adb shell cmd statusbar collapse
adb shell am start -a android.intent.action.VIEW -d "'almauiza://remind?at=99999'" $P; sleep 1
ok 'a wrong time changes nothing' "adb shell cat /data/data/$P/shared_prefs/reminder.xml | grep -q 'value=\"750\"'"
adb shell am start -a android.intent.action.VIEW -d "'almauiza://remind?at=-1'" $P; sleep 1
ok 'it is turned off' "! adb shell dumpsys alarm | grep -q '$P/.Reminder'"
ok 'the widget is offered' "adb shell dumpsys appwidget | grep -q '$P.*QuranWidget'"
ok 'four shortcuts' "[ \$(adb shell dumpsys shortcut | grep -c 'id=shortcut[0-3]') -ge 4 ]"
# Chrome's own welcome would stand in front of the app.
adb shell "echo 'chrome --disable-fre --no-first-run --no-default-browser-check' > /data/local/tmp/chrome-command-line"
adb shell am set-debug-app --persistent com.android.chrome
adb shell am force-stop com.android.chrome
adb logcat -c
adb shell am start -n $P/.LauncherActivity; sleep 20; shot open; adb shell input swipe 500 1600 500 600 300; sleep 3; shot scrolled
ok 'it opens without a crash' "! adb logcat -d | grep -A2 'FATAL EXCEPTION' | grep -q $P"
adb logcat -d | grep -A12 'FATAL EXCEPTION' | head -40
exit $bad
