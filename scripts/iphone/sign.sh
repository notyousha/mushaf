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
xcodebuild -exportArchive -archivePath build/AlMauiza.xcarchive -exportPath build/out -exportOptionsPlist build/export.plist \
  -allowProvisioningUpdates -authenticationKeyPath "$RUNNER_TEMP/key.p8" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$ISSUER"
