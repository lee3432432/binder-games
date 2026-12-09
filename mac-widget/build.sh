#!/bin/bash
# 맥용 시그널 실검 위젯 빌드 (깃허브 맥 빌드 서버에서 실행)
set -o pipefail
cd "$(dirname "$0")"
OUT=../signal-widget/mac
mkdir -p "$OUT" build
VER=$(cat version.txt)
{
  echo "== build $(date -u) ver=$VER"
  sed "s/^let VERSION = .*/let VERSION = $VER/" main.swift > build/main.swift &&
  swiftc -O -target arm64-apple-macos12 build/main.swift -o build/sw-arm64 -framework AppKit -framework ServiceManagement &&
  swiftc -O -target x86_64-apple-macos12 build/main.swift -o build/sw-x86 -framework AppKit -framework ServiceManagement &&
  lipo -create build/sw-arm64 build/sw-x86 -output build/SignalWidget &&
  APP=build/SignalWidget.app && rm -rf $APP && mkdir -p $APP/Contents/MacOS $APP/Contents/Resources &&
  cp build/SignalWidget $APP/Contents/MacOS/SignalWidget && cp logo.png $APP/Contents/Resources/logo.png &&
  mkdir -p build/icon.iconset &&
  for s in 16 32 128 256 512; do sips -z $s $s logo.png --out build/icon.iconset/icon_${s}x${s}.png >/dev/null; d=$((s*2)); sips -z $d $d logo.png --out build/icon.iconset/icon_${s}x${s}@2x.png >/dev/null; done &&
  iconutil -c icns build/icon.iconset -o $APP/Contents/Resources/AppIcon.icns &&
  sed "s/__VER__/$VER/g" Info.plist > $APP/Contents/Info.plist &&
  codesign --force --deep -s - $APP &&
  (cd build && rm -f SignalWidget-mac.zip && ditto -c -k --keepParent SignalWidget.app SignalWidget-mac.zip) &&
  cp build/SignalWidget-mac.zip "$OUT/SignalWidget-mac.zip" && echo "$VER" > "$OUT/version.txt" && echo "== OK"
} 2>&1 | tee "$OUT/build.log"
