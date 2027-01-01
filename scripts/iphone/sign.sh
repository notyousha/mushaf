#!/bin/bash
# Signs the archive with the certificate Apple keeps. $1: "upload" sends it to TestFlight, "export" only leaves it in ios/build/out.
set -eo pipefail
cd "$(dirname "$0")/../../ios"
umask 077
printf '%s' "$KEY" > "$RUNNER_TEMP/key.p8"
trap 'rm -f "$RUNNER_TEMP/key.p8"' EXIT
cat > build/export.plist <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>$1</string>
  <key>signingStyle</key><string>automatic</string>
  <key>teamID</key><string>T84T9BHP73</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
P
# Apple's reason is only in a log of its own. Anyone may read ours, so no token goes in it.
why() { find "${TMPDIR:-/tmp}" -name "*.xcdistributionlogs" -type d 2>/dev/null | while read -r d; do
  cat "$d"/*.log | grep -iE "forbidden|unauthori|not authori|status(code)?[\" :=]+4|\"detail\"|\"title\"|permission|app ?group|limit" | sed -E 's/eyJ[A-Za-z0-9_.-]+/(token)/g' | cut -c1-300 | sort | uniq -c | sort -rn | head -30; done; }
xcodebuild -exportArchive -archivePath build/AlMauiza.xcarchive -exportPath build/out -exportOptionsPlist build/export.plist \
  -allowProvisioningUpdates -authenticationKeyPath "$RUNNER_TEMP/key.p8" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$ISSUER" || { why; exit 1; }
