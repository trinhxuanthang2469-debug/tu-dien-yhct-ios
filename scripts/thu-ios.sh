#!/usr/bin/env bash
set -euo pipefail
mkdir -p shots
U=$(xcrun simctl list devices available -j | python3 -c "import json,sys;d=json.load(sys.stdin)['devices'];print([x['udid'] for k in sorted(d,reverse=True) if 'iOS' in k for x in d[k] if x['name'].startswith('iPhone')][0])")
xcrun simctl boot "$U" || true; xcrun simctl bootstatus "$U" -b
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination "id=$U" \
  -derivedDataPath "$RUNNER_TEMP/dd" CODE_SIGNING_ALLOWED=NO build | xcbeautify
APP="$RUNNER_TEMP/dd/Build/Products/Debug-iphonesimulator/App.app"
xcrun simctl install "$U" "$APP"
xcrun simctl launch --stdout="$PWD/shots/out.txt" --stderr="$PWD/shots/err.txt" "$U" vn.tudienyhct.app
for i in $(seq 1 20); do sleep 7; xcrun simctl io "$U" screenshot "shots/$(printf %02d $i).png"; done
grep -iE "banner|admob|fatal|error" shots/err.txt | head -30 || true
