#!/bin/bash
# The iPhone app and its widget for the store, unsigned but for the rights they ask for, which signing reads from here. $1: the build's number.
set -eo pipefail
cd "$(dirname "$0")/../../ios"
[ -f Web/index.html ] || { echo "the app's own screens are missing (scripts/inapp.mjs)"; exit 1; }
sudo xcode-select -s /Applications/Xcode_27.2.app 2>/dev/null || sudo xcode-select -s /Applications/Xcode_26.6.app
xcodebuild -version
brew install xcodegen >/dev/null
xcodegen generate
xcodebuild archive -project AlMauiza.xcodeproj -scheme AlMauiza -configuration Release -destination 'generic/platform=iOS' -archivePath build/AlMauiza.xcarchive \
  CURRENT_PROJECT_VERSION="$1" CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" | grep -E "error|warning: .*(Widget|Intent)|ARCHIVE"
A=build/AlMauiza.xcarchive/Products/Applications/AlMauiza.app
# An archive made unsigned has lost what it asks for (the Keychain entry the app and the widget share). The widget first: it is inside the app.
codesign -f -s - --entitlements Widget/Widget.entitlements "$A/PlugIns/AlMauizaWidget.appex"
codesign -f -s - --entitlements Sources/AlMauiza/AlMauiza.entitlements "$A"
for p in "$A" "$A/PlugIns/AlMauizaWidget.appex"; do /usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" -c "Print :CFBundleVersion" "$p/Info.plist"; done
