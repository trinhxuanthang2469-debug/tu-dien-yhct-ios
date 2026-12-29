#!/usr/bin/env bash
# Chạy thử trên máy ảo: mở app, chụp quảng cáo mẫu, đóng quảng cáo, chụp trang.
set -uo pipefail
P=vn.tudienyhct.app; mkdir -p shots
adb shell settings put global hide_error_dialogs 1
echo 'chrome --disable-fre --no-default-browser-check --no-first-run' > /tmp/fl && adb push /tmp/fl /data/local/tmp/chrome-command-line >/dev/null
adb shell am set-debug-app --persistent com.android.chrome || true
adb install -r out/app-debug.apk
for k in 1 2; do
  adb logcat -c
  adb shell am start -W -n $P/.LauncherActivity
  for i in 1 2 3 4 5 6 7 8; do sleep 2; adb exec-out screencap -p > shots/lan$k-$i.png; done
  adb shell input keyevent 4; sleep 12; adb exec-out screencap -p > shots/lan$k-sau.png
  adb shell dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity|ResumedActivity" | head -3
  adb logcat -d | grep -E "YhctAds|AndroidRuntime|FATAL|TWALauncher" | head -40 | tee shots/log$k.txt
  adb shell am force-stop com.android.chrome; adb shell am force-stop $P; sleep 2
done
! grep -q "FATAL" shots/log*.txt
