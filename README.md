# 溯流光 / afterglow

溯流光——一个手写打包的 Android 倒数日 App：原生只是一个 WebView 壳，界面全部是纯前端（原生 JS + CSS，无框架、无构建步骤）。

名字取自苏轼《赤壁赋》「击空明兮溯流光」。

- 倒数 / 倒数累计两种模式，支持每年、每月、每周、每 N 天重复
- 农历转换、节日与节气库（离线）
- 桌面小组件 8 种样式（含液态玻璃，高光随时间流动）、每日 0 点自动刷新
- 本地通知提醒（可提前 N 天），时区变化后仍按当地时间触发
- 时间胶囊、年度回顾长图、日期计算器、搜索筛选与高亮
- 数据只存本机：分片存储 + 写入节流，封面图放 IndexedDB
- 检查更新 → App 内下载 APK → 直接唤起系统安装器

## 界面

<p align="center">
  <img src="docs/screens/home.jpg" width="24%" alt="首页：倒数卡片与流光">
  <img src="docs/screens/category.jpg" width="24%" alt="分类浏览">
  <img src="docs/screens/calendar.jpg" width="24%" alt="日历">
  <img src="docs/screens/me.jpg" width="24%" alt="设置与工具">
</p>

## 目录结构

```
app/src/main/
  AndroidManifest.xml
  java/com/moe/countdown/     原生部分（WebView 壳、通知、小组件、更新下载）
  assets/web/                 界面（index.html + js/ + css/），也是网页版的源文件
  res/                        图标与小组件资源
scripts/
  build_apk.sh                手工打包：aapt2 → javac → d8 → zipalign → apksigner
  test.sh                     回归测试（结构检查 + jsdom 界面/数据 + Java 日期计算）
  tests/                      测试用例
  make_icons.py               生成启动图标与通知图标
site-apk/                     下载页与 version.json（更新清单）
version.properties            版本号唯一来源
AGENTS.md                     交接说明：架构、约定、常见改动、已知坑
```

## 接手 / 交接

第一次接触这个仓库（人或 AI）请先看 [AGENTS.md](AGENTS.md)：里面有模块职责表、数据流、小组件链路、改动菜谱和已知坑。`README.md` 只讲功能，不讲代码。

## 打包

需要 Android SDK（build-tools 35.0.0、platforms android-35）与 JDK 17：

```bash
export JAVA_HOME=/path/to/jdk17
export KS_PASS=你的签名密码          # 或用 keystore/pass.txt（不入库）
bash scripts/build_apk.sh            # 产物：dist/afterglow-v<版本>.apk
```

版本号只改 `version.properties`，脚本会写进 AndroidManifest 与 `BuildInfo.java`。

## 测试

```bash
bash scripts/test.sh              # 全部用例
bash scripts/test.sh structure.js # 只跑结构检查
bash scripts/test.sh smoke.js     # 只跑某个用例
```

## 相关链接

- 仓库：https://github.com/ToEnd1/Lumitrace
- 下载页：https://37rnn4ljbto3gh8kkjv.traesite.cn
- 更新清单：https://37rnn4ljbto3gh8kkjv.traesite.cn/version.json

## 说明

数据全部保存在设备本地，仅在「检查更新」时联网。签名证书与密码不包含在本仓库中。
