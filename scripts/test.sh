#!/usr/bin/env bash
# 一键回归：起一个静态服务，用 jsdom 跑界面与数据层用例
# 用法：bash scripts/test.sh            # 全部
#      bash scripts/test.sh smoke.js   # 只跑某个用例
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/.." && pwd)
WEB="$ROOT/app/src/main/assets/web"
WORK=/tmp/moe-test
PORT=8841

if [ ! -d "$WORK/node_modules/jsdom" ]; then
  echo "[准备] 安装 jsdom"
  mkdir -p "$WORK"
  (cd "$WORK" && npm install jsdom@24 --silent --no-audit --no-fund)
fi
cp "$HERE"/tests/*.js "$WORK"/ 2>/dev/null || true
# 用例里写死了端口，统一改成脚本用的端口
sed -i "s#127.0.0.1:88[0-9][0-9]#127.0.0.1:$PORT#g" "$WORK"/*.js

cd "$WEB"
python3 -m http.server "$PORT" >/tmp/moe-test-server.log 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null || true' EXIT
sleep 1.2

FAIL=0
if [ $# -gt 0 ]; then
  LIST=("$@")
else
  LIST=(structure.js v112.js smoke.js widgets.js)
fi
for f in "${LIST[@]}"; do
  echo "── $f"
  if ! node "$WORK/$f"; then FAIL=1; fi
done

if [ $FAIL -eq 0 ]; then
  echo "── WidgetDaysTest.java"
  export JAVA_HOME=${JAVA_HOME:-$(ls -d /root/.local/share/mise/installs/java/17* 2>/dev/null | head -1)}
  rm -rf "$WORK/java"
  mkdir -p "$WORK/java"
  "$JAVA_HOME/bin/javac" -encoding UTF-8 -d "$WORK/java" \
    "$ROOT/app/src/main/java/com/moe/countdown/WidgetDays.java" \
    "$ROOT/scripts/tests/WidgetDaysTest.java"
  "$JAVA_HOME/bin/java" -cp "$WORK/java" com.moe.countdown.WidgetDaysTest
fi

if [ $FAIL -eq 0 ]; then echo "全部通过 ✔"; else echo "有用例失败 ✘"; fi
exit $FAIL
