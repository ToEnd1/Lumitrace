#!/usr/bin/env bash
# 下载并安装 Android SDK 命令行工具、platform-tools、android-35、build-tools 35
set -e
export JAVA_HOME=$(ls -d /root/.local/share/mise/installs/java/17* 2>/dev/null | head -1)
SDK=/opt/android-sdk
TOOLS_ZIP=/tmp/cmdline-tools.zip

if [ ! -x "$SDK/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo "[1/3] 下载 cmdline-tools"
  curl -sSL -o "$TOOLS_ZIP" https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip
  rm -rf "$SDK/cmdline-tools/latest" /tmp/cmdline-tools
  unzip -q -o "$TOOLS_ZIP" -d /tmp/cmdline-tools
  mkdir -p "$SDK/cmdline-tools"
  mv /tmp/cmdline-tools/cmdline-tools "$SDK/cmdline-tools/latest"
fi

echo "[2/3] 接受许可并安装组件"
yes | "$SDK/cmdline-tools/latest/bin/sdkmanager" --sdk_root="$SDK" --licenses >/dev/null 2>&1 || true
yes | "$SDK/cmdline-tools/latest/bin/sdkmanager" --sdk_root="$SDK" \
  "platform-tools" "platforms;android-35" "build-tools;35.0.0" 2>&1 | tail -5

echo "[3/3] 校验"
"$SDK/build-tools/35.0.0/aapt2" version
ls "$SDK/platforms"
echo "SDK_READY"
