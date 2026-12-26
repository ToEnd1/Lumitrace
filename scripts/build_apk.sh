#!/usr/bin/env bash
# 手工打包：aapt2 -> javac -> d8 -> zipalign -> apksigner
# 版本号统一来自 /workspace/version.properties
set -e
export JAVA_HOME=${JAVA_HOME:-$(ls -d /root/.local/share/mise/installs/java/17* 2>/dev/null | head -1)}
SDK=/opt/android-sdk
BT=$SDK/build-tools/35.0.0
PLATFORM=$SDK/platforms/android-35/android.jar
APP=/workspace/app/src/main
OUT=/workspace/build
DIST=/workspace/dist
KS=/workspace/keystore/moe.keystore
# 签名密码不放仓库：优先读环境变量 KS_PASS，其次读本地文件 keystore/pass.txt
KS_PASS_FILE=/workspace/keystore/pass.txt
if [ -z "${KS_PASS:-}" ] && [ -f "$KS_PASS_FILE" ]; then
  KS_PASS=$(tr -d '[:space:]' < "$KS_PASS_FILE")
fi
if [ -z "${KS_PASS:-}" ]; then
  echo "缺少签名密码：请设置环境变量 KS_PASS，或在 $KS_PASS_FILE 里写入密码" >&2
  exit 1
fi
PROP=/workspace/version.properties

VERSION_NAME=$(grep -E '^VERSION_NAME=' "$PROP" | cut -d= -f2 | tr -d '[:space:]')
VERSION_CODE=$(grep -E '^VERSION_CODE=' "$PROP" | cut -d= -f2 | tr -d '[:space:]')
NAME=${1:-countdown-v$VERSION_NAME}
echo "版本：$VERSION_NAME ($VERSION_CODE) → dist/$NAME.apk"

rm -rf "$OUT"
mkdir -p "$OUT/res" "$OUT/gen/com/moe/countdown" "$OUT/classes"

# 生成版本常量，Java 侧只读这里
cat > "$OUT/gen/com/moe/countdown/BuildInfo.java" <<EOF
package com.moe.countdown;

/** 由 build_apk.sh 根据 version.properties 生成，请勿手改 */
final class BuildInfo {
    static final String VERSION_NAME = "$VERSION_NAME";
    static final int VERSION_CODE = $VERSION_CODE;
}
EOF

echo "[1/6] aapt2 compile"
"$BT/aapt2" compile --dir "$APP/res" -o "$OUT/res/res.zip"

echo "[2/6] aapt2 link"
"$BT/aapt2" link -o "$OUT/base.apk" \
  -I "$PLATFORM" \
  --manifest "$APP/AndroidManifest.xml" \
  -A "$APP/assets" \
  --java "$OUT/gen" \
  --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  "$OUT/res/res.zip"

echo "[3/6] javac"
find "$APP/java" "$OUT/gen" -name "*.java" > "$OUT/sources.txt"
"$JAVA_HOME/bin/javac" -nowarn -source 8 -target 8 -bootclasspath "$PLATFORM" \
  -encoding UTF-8 -d "$OUT/classes" @"$OUT/sources.txt"

echo "[4/6] d8"
"$BT/d8" --lib "$PLATFORM" --min-api 24 --release \
  --output "$OUT" $(find "$OUT/classes" -name "*.class")

echo "[5/6] package + align"
mkdir -p "$DIST"
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT" && zip -q -u unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

echo "[6/6] apksigner"
"$BT/apksigner" sign --ks "$KS" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --v1-signing-enabled true --v2-signing-enabled true \
  --out "$DIST/$NAME.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify --print-certs "$DIST/$NAME.apk" | head -5
ls -lh "$DIST/$NAME.apk"
