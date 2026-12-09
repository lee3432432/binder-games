#!/bin/bash
# 개발자 ID 서명 + 애플 공증 + 스테이플 (깃허브 비밀 설정 MAC_SIGN_P12, ASC_KEY 필요)
set -e
cd "$(dirname "$0")"
OUT=../signal-widget/mac
APP=build/SignalWidget.app
[ -d "$APP" ] || { echo "== 앱 없음, 서명 건너뜀"; exit 1; }
echo "== sign $(date -u)"
KC=build/sign.keychain-db; KCPASS=$(uuidgen)
echo "$MAC_SIGN_P12" | base64 -d > build/cert.p12
security create-keychain -p "$KCPASS" "$KC"
security set-keychain-settings -lut 3600 "$KC"
security unlock-keychain -p "$KCPASS" "$KC"
security import build/cert.p12 -k "$KC" -P signalwidget -T /usr/bin/codesign
security set-key-partition-list -S apple-tool:,apple: -s -k "$KCPASS" "$KC" >/dev/null
security list-keychains -d user -s "$KC" $(security list-keychains -d user | tr -d '"')
ID="Developer ID Application: SIGNALLAB (3CKZLDRFBU)"
codesign --force --deep --options runtime --timestamp --keychain "$KC" -s "$ID" "$APP"
codesign --verify --strict --verbose=2 "$APP"
echo "$ASC_KEY" | base64 -d > build/AuthKey.p8
ditto -c -k --keepParent "$APP" build/notarize.zip
cp build/notarize.zip "$OUT/SignalWidget-mac.zip"   # 공증 전이라도 서명된 버전을 먼저 올림
(cd .. && git add signal-widget/mac && git -c user.name=lee3432432 -c user.email=lee3432432@users.noreply.github.com commit -qm "맥 위젯 서명 빌드(공증 대기)" && git pull -q --rebase origin main && git push -q origin main) || true
xcrun notarytool submit build/notarize.zip --key build/AuthKey.p8 --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER" --wait --timeout 3h | tee build/notary.txt
grep -q "status: Accepted" build/notary.txt || { ID2=$(grep -m1 '  id:' build/notary.txt | awk '{print $2}'); xcrun notarytool log "$ID2" --key build/AuthKey.p8 --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER" || true; exit 1; }
xcrun stapler staple "$APP"
spctl -a -vvv -t exec "$APP" || true
(cd build && rm -f SignalWidget-mac.zip && ditto -c -k --keepParent SignalWidget.app SignalWidget-mac.zip)
cp build/SignalWidget-mac.zip "$OUT/SignalWidget-mac.zip"
echo "== SIGNED+NOTARIZED OK"
rm -f build/cert.p12 build/AuthKey.p8
security delete-keychain "$KC" || true
