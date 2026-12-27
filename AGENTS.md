# AGENTS.md · 溯流光交接说明

> 给接手这个仓库的人或 AI：先读这一份，再动手。目标是在不看源码的情况下也能知道「东西在哪、改哪里、别踩什么」。
> 面向用户的功能介绍在 [README.md](README.md)，这里只讲代码。

## 1. 这是什么

「溯流光」是一个 Android 倒数日 App。**原生层只是一个 WebView 壳**（约 22 个 Java 文件），界面 100% 是纯前端：原生 JS + CSS，无框架、无构建步骤、无 npm 依赖。`app/src/main/assets/web/` 既是 App 的界面，也是线上网页版的源文件。

三条硬约束，改动前必须知道：

1. **不引入构建步骤**。不要加 webpack/vite/TS/ES Module，`index.html` 直接 `<script src>` 顺序加载。加了就破坏 APK 打包与 jsdom 测试。
2. **不引入网络依赖**。App 完全离线，只在「检查更新」时请求 `version.json`。
3. **数据只在本机**。localStorage（分片）+ IndexedDB（封面图），没有账号、没有后端。

## 2. 30 秒上手

| 目的 | 命令 |
| --- | --- |
| 跑全部回归 | `bash scripts/test.sh` |
| 只跑某个用例 | `bash scripts/test.sh smoke.js` |
| 打包 APK | `KS_PASS=<签名密码> bash scripts/build_apk.sh` → `dist/afterglow-v<版本>.apk` |
| 只编译校验 | `bash scripts/build_apk.sh build-check` → `dist/build-check.apk`（验完删掉） |
| 生成图标 | `python3 scripts/make_icons.py` |

依赖：Node（测试）、python3（本地静态服务）、JDK 17、Android SDK（`/opt/android-sdk`，build-tools 35.0.0 + platforms/android-35，可用 `scripts/setup_sdk.sh` 安装）。签名密码优先读环境变量 `KS_PASS`，其次读 `keystore/pass.txt`（两者都不入库）。

## 3. 架构

```
┌─ MainActivity（WebView 壳）
│    · 加载 file:///android_asset/web/index.html
│    · 通过 addJavascriptInterface 暴露 window.Native（37 个方法）
│    · 通知点击 / 快捷方式 → evaluateJavascript 回传 window.__openEvent 等
│
├─ assets/web/index.html
│    · 4 个 Tab 容器 + #screens 二级页栈 + #sheet 抽屉 + #modal + #toast
│    · 按顺序加载 24 个 IIFE 脚本，每个挂一个全局单例
│
├─ JS 分层
│    core.js      DOM/图标/toast/弹层/Clock（秒表）
│    store.js     数据层：分片读写、CRUD、设置、示例数据
│    calc.js      纯计算：日期、重复规则、精确倒计时、农历定位
│    lunar*.js    农历引擎 + 数据表
│    native.js    原生桥封装（浏览器里自动降级）
│    home/category/calendar/me  四个 Tab 页
│    editor/detail/search/share/capsule/festival/review/stats/tools/permissions/skin  二级页与功能
│    app.js       启动、Tab 切换、主题、返回栈、锁屏
│
└─ Java 层
     MainActivity       WebView 壳 + 桥
     Widgets            RemoteViews 构建与刷新（唯一入口）
     WidgetDays         小组件日期计算（纯 Java，有单测）
     *_Widget           8 个 provider，只继承 BaseWidgetProvider
     WidgetConfigure    桌面长按的配置页（选日子 / 显示项）
     Reminders/ReminderReceiver/BootReceiver/ClockReceiver  通知与跨时区重排
     CheckJobService    检查更新（JobScheduler）
     ApkInstaller/ShareProvider  安装与分享
```

### 一次交互的数据流

```
用户操作 → 页面模块 render()（拼 HTML 字符串）
        → Store.update/setSetting（只标脏，140ms 内合并 flush）
        → localStorage：moe_meta（分类/设置/胶囊/排序）+ moe_ev_<id>（单条日子）
        → Native2.syncEvent()/pushWidget() → Java 侧写 SharedPreferences → 刷新桌面组件
```

### 关键数据结构

日子（`Store.events()` 里的一条）：`id / title / emoji / date(YYYY-MM-DD) / cal(solar|lunar) / lunar{y,m,d,leap} / repeat(none|year|month|week|every) / everyN / mode(down|up) / subtasks[] / cat / note / blessing / color / cover{kind,value} / card{tag,lunar,blessing,meta,radius,opacity} / locked / pwd / pinned / archived / reminders{on,days,time}`。

设置（`Store.settings()`）默认值集中在 [store.js](app/src/main/assets/web/js/store.js) 的 `DEFAULT_SETTINGS`，读取时会与默认值做深度合并，**新增设置项只改那里**。

存储键：`moe_meta`、`moe_ev_<id>`、`moe_countdown_v1`（旧版整包，仅迁移用）、`moe_countdown_v1_auto_<n>`（自动快照）。小组件用独立 SharedPreferences 文件 `widget`：`widget.data`（推送的 JSON）、`bind_<widgetId>`（单个组件绑定的日子 id）、`wcfg_<widgetId>`（单个组件的显示项）、`pending_pin_eid/at`（应用内添加时的意图）。

## 4. 原生桥

`window.Native.*` 是 Java 暴露的方法，**全部在 [MainActivity.java](app/src/main/java/com/moe/countdown/MainActivity.java) 的 `Bridge` 内部类里**，需要 `@JavascriptInterface`。前端统一通过 [native.js](app/src/main/assets/web/js/native.js) 的 `call()` 访问，并导出成 `Native2.*`：

- 没有原生环境（浏览器/jsdom）时 `isAndroid()` 为 false，所有调用走降级分支，**新加桥方法必须让它在这种情况下安全返回**。
- 需要回调的原生功能用「Java 侧 `evaluateJavascript('window.__xxx&&window.__xxx(...)')` + 前端挂 `window.__xxx`」这套约定（参考 `__onPinResult`、`__onUnlock`、`__openEvent`）。

## 5. 小组件链路（最容易改坏的地方）

```
8 个 provider（MinimalWidget…ListWidget，索引 0..7，见 Widgets.cls）
  → BaseWidgetProvider.onUpdate → Widgets.refresh(style) → Widgets.build()
  → 数据优先级：bind_<id> 指定的日子 > widget.data 里 list[0]
  → 显示项：wcfg_<widgetId> > widget.data 里的 sub/chrono/accent（App 内默认值）
  → 点击组件 → PendingIntent(FLAG_IMMUTABLE) → MainActivity + eid
应用内添加：Bridge.pinWidget → 主线程 requestPinAppWidget
  → 可变 PendingIntent（API≥31 加 FLAG_MUTABLE、必须 setPackage）
  → 1.8s 后回查 getAppWidgetIds(provider).length，回传 0/1/2/3
```

桌面格子公式：`minWidth = 70 × 格数 − 30`，2 格 = 110dp。`android:widgetFeatures="reconfigurable|configuration_optional"` 决定桌面能否直接拖放、长按重配。

## 6. 约定

- **每个 JS 文件是一个 IIFE，末尾导出一个 `w.Xxx = {...}`**，没有 import/export，不做 tree-shaking。
- **拼 HTML 字符串必须 `esc()`**（用户输入：标题、备注、寄语、昵称、胶囊正文）。图标统一 `icon(name, size)`，`name` 必须在 [core.js](app/src/main/assets/web/js/core.js) 的 `P` 表里。
- **样式只走 CSS 变量**（[base.css](app/src/main/assets/web/css/base.css) 的 `:root` 与 `html[data-theme="dark"]`）；不要写死浅色背景，否则深色模式会出现白块。
- 动画开关：`html.anim-off`（设置页「动画效果」）+ `prefers-reduced-motion` 已在 [animations.css](app/src/main/assets/web/css/animations.css) 处理。
- 修改二级页统一用 `UI.openScreen(html, onMount)` / `UI.closeScreen(root)`；抽屉用 `UI.openSheet(html, onMount)` / `UI.closeSheet()`。
- Java 侧不要手改 `VERSION_NAME/CODE`，只有 `version.properties` 是版本来源，打包脚本会生成 `BuildInfo.java`。

## 7. 已知坑

1. **别给每秒变化区域附近的元素加 `backdrop-filter`**。Android WebView 会因下方重绘而重新采样毛玻璃，表现为「一闪一闪」（v1.20 修的就是这个）。同理，全屏大范围 blur 很贵：底部 `.tabbar` 只保留 `blur(12px)`、吸顶 `.screen-head` 只保留 `blur(6px)`，且滚动时（`html.is-scrolling`）整段关掉；锁屏、抽屉与模态的遮罩已改成实色半透明，不要再加回去。
2. **不要写「每帧都跑」的循环**。秒表曾经用 `requestAnimationFrame` 逐帧改进度条，页面开着就一直占满主线程；现在进度条由 CSS 动画（`clkFill`）自己走，JS 只用对齐整秒的 `setTimeout` 改文本。加新动效时同理：优先 `transform` / `opacity`，**别动画 `box-shadow`、`background-position`、`filter`**，那些每帧都要重绘。
3. **常驻动画要能被暂停**：`html.is-scrolling`（滑动中）与 `html.app-hidden`（退到后台）两份白名单在 [animations.css](app/src/main/assets/web/css/animations.css)，新增无限动画记得加进去。
4. **`requestPinAppWidget` 返回 true 不代表真的添加成功**，必须回查组件数量；MIUI/HyperOS 等桌面可能完全忽略请求，只能给出手动路径。
5. **targetSdk 34 下可变 PendingIntent 必须显式包名**（`setPackage`），否则抛异常。
6. **jsdom 不解析 CSS 变量与 `var()`**，涉及配色/背景的断言要读 CSS 源文本（见 [smoke.js](scripts/tests/smoke.js) 里「列表行底色」用例）。
7. **不要把图片 base64 写进 localStorage**（5MB 上限）。封面/头像走 [imgdb.js](app/src/main/assets/web/js/imgdb.js)，事件里只存 `img_xxx` 这个 key。
8. **`WidgetDays` 必须有纯 Java 单测**：它被通知、组件、日历共用，改重复规则时先跑 `WidgetDaysTest`。
9. 打包环境可能被清空，`/opt/android-sdk` 不存在时先跑 `scripts/setup_sdk.sh`；`aapt2: No such file` 基本都是这个原因。
10. **WebView 渲染进程会被系统回收**（低内存机型常见）：`MainActivity.createWeb()` 负责建壳，`onRenderProcessGone` 里丢掉旧 WebView 再重建；`onPause/onResume` 会暂停/恢复 WebView，和页面里的 `app-hidden` 暂停配套。别把这两处删掉，否则又会出现「用着用着 App 直接退出」。

## 8. 常见改动菜谱

**加一个设置项**：`store.js` 的 `DEFAULT_SETTINGS` → `me.js` 的 `render()` 里加 `row(...)` → `bind()` 绑事件 → 需要原生就加桥方法。

**加一个页面**：新建 `js/xxx.js`（IIFE + `w.Xxx`）→ 在 `index.html` 里排在 `app.js` **之前** → 用 `UI.openScreen` 打开。

**加一个小部件样式**：`res/layout/` 布局 → `res/xml/widget_xxx.xml`（110dp、2 格、configure、label、previewLayout）→ 预览图 → `XxxWidget.java extends BaseWidgetProvider` → `AndroidManifest` 注册 receiver → `Widgets.cls()/layoutFor()` 加分支 → `strings.xml` 加 label → `me.js` 的 `styles` 数组 → 最后同步 [widgets.js](scripts/tests/widgets.js) 里「声明了 8 个小组件」这类计数断言。

**加一个原生能力**：`MainActivity.Bridge` 里加 `@JavascriptInterface public` 方法 → `native.js` 用 `call()` 包一层并导出 `Native2.xxx` → 无原生环境要有降级返回值 → 需要回调就用 `window.__xxx` 约定。

**发版**：改 `version.properties` → `bash scripts/test.sh` → `bash scripts/build_apk.sh` → 复制 APK 到 `site-apk/` → 更新 `site-apk/index.html`（版本、大小、更新说明）与 `site-apk/version.json` → 重新部署两个站点（下载站 `37rnn4ljbto3gh8kkjv`、网页版 `37s317w7lbufpbm6prg`）→ 提交推送 → GitHub Release 附 APK。

## 9. 测试地图

| 文件 | 管什么 |
| --- | --- |
| [v112.js](scripts/tests/v112.js) | 基础功能：四个 Tab、日历、农历、编辑保存、分类、胶囊、导入导出 |
| [smoke.js](scripts/tests/smoke.js) | 交互与视觉契约：深色模式、滑动层、年度详情、卡片自定义、秒表、小组件设置、闪烁回归 |
| [widgets.js](scripts/tests/widgets.js) | 小组件静态检查：manifest/provider/尺寸/预览图/固定链路/跨设备适配/显示项 |
| [WidgetDaysTest.java](scripts/tests/WidgetDaysTest.java) | 纯 Java 日期计算：跨天、闰年、2/29、每月 clamp、农历、每 N 天 |

`scripts/test.sh` 会复制用例到 `/tmp/moe-test`（自动装 jsdom）、起 `http://127.0.0.1:8841` 静态服务、cwd 设为 `assets/web`。用例里可以直接 `w.Store` 造数据，但**不要依赖真实时间**，用固定日期。

另有一个 [structure.js](scripts/tests/structure.js) 结构检查：脚本顺序、IIFE 约定、图标名是否都有定义、是否残留 `console.log`、是否误写 ES Module 语法。

## 10. 当前状态

- 线上最新：v1.22（下载站 / 网页版 / GitHub Release 三处同步）。这一版继续做稳定性与帧率：去掉整批入场动画（只前 8 项动）、锁屏/抽屉/模态的整屏毛玻璃换成实色底、封面图只把用得到的读进内存并在换图/删日子时清掉旧图、页面挂载与启动失败都有兜底、年进度面板关掉后不再每秒刷新。
- 已知未做：没有真机自动化测试，小组件在不同厂商桌面的表现只能靠「能力探测 + 手动兜底」；`BRIDGE` 与页面模块都没有类型约束，改字段时记得同步 `store.js` 的 `normalize()`。
