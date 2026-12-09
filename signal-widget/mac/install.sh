#!/bin/bash
# 시그널 실검 위젯 (맥) 설치
# 사용법: 터미널에서  curl -fsSL https://binder-games.vercel.app/signal-widget/mac/install.sh | bash
set -e
APPDIR="$HOME/Applications"
APP="$APPDIR/SignalWidget.app"
ZIP="$(mktemp -d)/SignalWidget-mac.zip"
echo "시그널 실검 위젯 설치 중..."
pkill -x SignalWidget 2>/dev/null || true
mkdir -p "$APPDIR"
curl -fsSL "https://binder-games.vercel.app/signal-widget/mac/SignalWidget-mac.zip?t=$(date +%s)" -o "$ZIP"
rm -rf "$APP"
ditto -xk "$ZIP" "$APPDIR"
xattr -dr com.apple.quarantine "$APP" 2>/dev/null || true
rm -f "$ZIP"
open "$APP"
echo "설치 완료! 바탕화면 오른쪽 아래와 메뉴바에서 시그널 실검을 확인하세요."
