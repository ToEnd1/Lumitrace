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
| 生成界面贴图 | `python3 scripts/make_textures.py` → `assets/web/img/{frost,glow-peach,glow-blue}.png` |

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

1. **别给每秒变化区域附近的元素加 `backdrop-filter`**。Android WebView 会因下方重绘而重新采样毛玻璃，表现为「一闪一闪」（v1.20 修的就是这个）。现在**全站已经没有任何 `backdrop-filter`**：底部 `.tabbar` 是实色 `--card` + 磨砂贴图 `img/frost.png`，二级页吸顶条 `.screen-head` 是实色，锁屏 / 抽屉 / 模态的遮罩是实色半透明，回不去也不许加回去。同理，大范围 `filter: blur()` 也很贵：首页两团柔光已改成本地预烘的 `img/glow-{peach,blue}.png`（`scripts/make_textures.py` 生成），只做 `transform` 动画，别改回 `radial-gradient + blur`。若确实需要模糊，先想想能不能烘一张贴图。
2. **不要写「每帧都跑」的循环**。秒表曾经用 `requestAnimationFrame` 逐帧改进度条，页面开着就一直占满主线程；现在进度条由 CSS 动画（`clkFill`）自己走，JS 只用对齐整秒的 `setTimeout` 改文本。加新动效时同理：优先 `transform` / `opacity`，**别动画 `box-shadow`、`background-position`、`filter`**，那些每帧都要重绘。
3. **常驻动画要能被暂停**：`html.is-scrolling`（滑动中）与 `html.app-hidden`（退到后台）两份白名单在 [animations.css](app/src/main/assets/web/css/animations.css)，新增无限动画记得加进去。
4. **`requestPinAppWidget` 返回 true 不代表真的添加成功**，必须回查组件数量；MIUI/HyperOS 等桌面可能完全忽略请求，只能给出手动路径。
5. **targetSdk 34 下可变 PendingIntent 必须显式包名**（`setPackage`），否则抛异常。
6. **jsdom 不解析 CSS 变量与 `var()`**，涉及配色/背景的断言要读 CSS 源文本（见 [smoke.js](scripts/tests/smoke.js) 里「列表行底色」用例）。
7. **不要把图片 base64 写进 localStorage**（5MB 上限）。封面/头像走 [imgdb.js](app/src/main/assets/web/js/imgdb.js)，事件里只存 `img_xxx` 这个 key。
8. **`WidgetDays` 必须有纯 Java 单测**：它被通知、组件、日历共用，改重复规则时先跑 `WidgetDaysTest`。
9. 打包环境可能被清空，`/opt/android-sdk` 不存在时先跑 `scripts/setup_sdk.sh`；`aapt2: No such file` 基本都是这个原因。
10. **WebView 渲染进程会被系统回收**（低内存机型常见）：`MainActivity.createWeb()` 负责建壳，`onRenderProcessGone` 里丢掉旧 WebView 再重建；`onPause/onResume` 会暂停/恢复 WebView，和页面里的 `app-hidden` 暂停配套。别把这两处删掉，否则又会出现「用着用着 App 直接退出」。另外两条配套兜底也别删：60 秒内连崩三次会停止自动重载、改走 `showRecovery()` 原生兜底页（只有一个「重新加载」按钮），避免陷入「崩→重载→再崩」的死循环；`onTrimMemory` / `onLowMemory` 会调 `window.__lowMem()` 释放图片缓存与飘落画布（数据在 IndexedDB，不会丢）。
11. **页面刷新按区域来，不要每次整块 `innerHTML`**：首页用 `data-sec` 分成 head / focus / today / cp / up / past，只有 HTML 变了的段才替换；事件委托挂在 `#homeInner` 上，避免重绘后监听丢失或重复。切 Tab 时先 `renderTab`（页面还藏着）再切 `.active`；入场动效只写在 `.page.enter.active` 下，由 `app.js` 首次绘制时加一次 `.enter`。详情页内容更新走 `render()` 的就地分支（不 `closeScreen + openScreen`），想静音某段 CSS 动画给它加 `style="animation:none"`。
12. **全屏页与半屏层必须分开管理**：`UI.openScreen(html, onMount, { pause, resume, close, dispose })` 管全屏页，完全覆盖后加 `.covered` 并暂停，返回前恢复；`close` 在滑出开始清状态，`dispose` 在滑出结束释放 Canvas / DOM。`openSheet` / `openModal` 是部分遮挡，只切换 `html.overlay-open`，底层可见秒表继续走，不能重绘或隐藏底层。系统返回统一走 `UI.closeScreen()`，不要再把清理只写在返回按钮里。
13. **高刷新率靠窗口显示模式申请**：`MainActivity.applyHighRefreshRate()` 会在当前分辨率下挑刷新率最高的 `Display.Mode`，写 `preferredDisplayModeId` + `preferredRefreshRate`；`onPause` 用 `releaseHighRefreshRate()` 交还系统。没有 `Window.setFrameRate` 这个 API，别照抄网上的写法。前端的飘落画布限到约 30fps，滚动时全部装饰停画，才能把 120Hz 的帧预算留给滚动和手势。
14. **锁屏必须挡住通知跳转**：`app.js` 的 `__openEvent` / `__shortcut` 都要经过 `afterLock()`，锁屏期间先挂在 `pendingDeep`，`unlockDone()` 后再执行；否则带 `eid` 的通知能在密码锁之上直接打开详情。

## 8. 常见改动菜谱

**加一个设置项**：`store.js` 的 `DEFAULT_SETTINGS` → `me.js` 的 `render()` 里加 `row(...)` → `bind()` 绑事件 → 需要原生就加桥方法。

**加一个页面**：新建 `js/xxx.js`（IIFE + `w.Xxx`）→ 在 `index.html` 里排在 `app.js` **之前** → 用 `UI.openScreen` 打开。

**加一个小部件样式**：`res/layout/` 布局 → `res/xml/widget_xxx.xml`（110dp、2 格、configure、label、previewLayout）→ 预览图 → `XxxWidget.java extends BaseWidgetProvider` → `AndroidManifest` 注册 receiver → `Widgets.cls()/layoutFor()` 加分支 → `strings.xml` 加 label → `me.js` 的 `styles` 数组 → 最后同步 [widgets.js](scripts/tests/widgets.js) 里「声明了 8 个小组件」这类计数断言。

**加一个原生能力**：`MainActivity.Bridge` 里加 `@JavascriptInterface public` 方法 → `native.js` 用 `call()` 包一层并导出 `Native2.xxx` → 无原生环境要有降级返回值 → 需要回调就用 `window.__xxx` 约定。

**发版**：**先征得用户同意**——改完代码只跑测试、在本地验证，把改动说明白；版本号定多少、要不要上线、什么时候上线都由用户拍板，**未同意前不要打包、不要部署站点、不要推 GitHub**，也不要每改一点就涨一次版本号。同意后再：改 `version.properties` → `bash scripts/test.sh` → `bash scripts/build_apk.sh` → 复制 APK 到 `site-apk/` → 更新 `site-apk/index.html`（版本、大小、更新说明）与 `site-apk/version.json` → 重新部署两个站点（下载站 `37rnn4ljbto3gh8kkjv`、网页版 `37s317w7lbufpbm6prg`）→ 提交推送 → GitHub Release 附 APK。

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

- 线上最新：v1.23（下载站 / 网页版 / GitHub Release 三处同步）。这一版是「减法 + 贴图化」：四页一起精简（首页行、分类页、日历、我的）、设置页把界面模式/主题/字号/动画合并成「外观」抽屉、页面底色与柔光/磨砂改成 `img/*.png` 并清掉全站 `backdrop-filter`、原生页面底色跟随主题、渲染进程连崩保护与低内存释放。上一版（v1.22）：去掉整批入场动画（只前 8 项动）、锁屏/抽屉/模态的整屏毛玻璃换成实色底、封面图只把用得到的读进内存并在换图/删日子时清掉旧图、页面挂载与启动失败都有兜底、年进度面板关掉后不再每秒刷新。
- 待发布（已改完、测试全绿、**等用户点头再定版本号**）：界面做减法 —— 首页标题改成日期（去掉问候语与昵称）、删掉「左滑」提示与胶囊营销句、首页不再放年进度条（入口移到「我的 · 工具与关于」里的「今年进度」，`Home.openYear()`）、「今天该做什么」取消卡片外框并入主卡片下方、分组标题不再可折叠、四个 Tab 的副标题全部去掉、空状态文案改成「暂无」；「我的」收成「记录 / 偏好 / 工具与关于」三组，工具、显示、系统类入口全部进 `openMore()` 二级页；关于页去掉 slogan；所有 toast 去掉「♪」。另新增**简洁模式**：设置项 `settings.ui`（`story | simple`）→ `applyPrefs` 写 `html[data-ui]`，样式全部挂在 `html[data-ui="simple"]` 前缀下（[pages.css](app/src/main/assets/web/css/pages.css) 末尾与 [animations.css](app/src/main/assets/web/css/animations.css) 末尾），切模式要调 `App.applyPrefs() + App.refreshAll()`。
- 紧接着又做了一轮「去杂乱」（同样**未发布**）：首页顶栏去掉皮肤小标签（`Skin.chipHTML()` 已删，入口只留在「工具与关于」），胶囊入口收成图标按钮（`#homeCapsule` 保留 id 与角标）；焦点卡去掉分类/精确时间文字按钮与装饰层，只留图标按钮；首页的胶囊条 `.cp-entry` 整块删除（`SEC` 从六个区降到五个）；分类页去掉与分类 chips 重复的计数行、排序/视图改为纯文字；日历页把「日历」标题与「年/月」两行合并成一行（干支降为副标题）；「我的」资料卡去掉云朵装饰块与底部说明；背景装饰从 3 云 4 星减到 2 云 2 星（`.bg-deco` 透明度 0.48）；分组标题与计数 pill 改成无底色的弱化样式。简洁模式进一步收紧：顶部对齐卡片边距、隐藏寄语、天数字号 4.6rem、列表气泡去彩色、空状态去表情。同时还收掉了三层常驻光效：`.aura` 只留两团柔光（去掉 `.a3`）、循环光带只保留启动时的一次扫光（`beamOnce`）、主卡片定期掠过的高光（`cardSheen`）与 `.focus-deco` 装饰层一起删除；首页没有日子时的空卡片改成居中加号。
- 又一轮「去实时滤镜 / 贴图化」（仍未发布）：全站 `backdrop-filter` 清零 —— 底部导航与二级页吸顶条改实色（导航叠 96px 磨砂贴图 `img/frost.png`）；首页两团柔光从 `radial-gradient + filter: blur(42px)` 换成预烘好的 `img/glow-{peach,blue}.png`，动画只剩 `transform`；两处不再需要的滚动关模糊覆盖规则一起删掉。**页面底色也改成了贴图**：`body` 与全屏页 `.screen` 不再现算径向渐变，改用 `img/bg-light.png` / `bg-dark.png`（720×1560，`background-size: cover`，深色走 `html[data-theme="dark"]` 覆盖）；`.bg-deco`（2 云 + 2 星 + 椭圆环）整块删除，椭圆环已经烘进底图，`cloudFloat` / `twinkle` 两个无限动画随之移除，`index.html` 里也不再需要这块 SVG。素材由 `scripts/make_textures.py`（Pillow）统一生成，改配色就改脚本重跑，不要手改 PNG。原生侧（[MainActivity.java](app/src/main/java/com/moe/countdown/MainActivity.java)）新增 `pageBg()` / `paintPageBg()`：`setBars` 时把主题底色写进 `ui` 偏好并同时刷 root / frame / WebView 背景，深色模式冷启动、WebView 被回收重建、滚到边缘都不会再闪一下米白。
- 又一轮「减法」（仍未发布）：首页列表行只留「日期 · 节日」（去掉星期、农历正文与「还有/已经」标签，过去与未来靠分组区分），焦点卡 meta 同样只在有节日时补一句，去掉「第 N 次」；分组空状态去掉云朵表情。分类页把「排序 / 视图」从独占一行改成页头两个图标按钮（`icon('sort')` / `icon('grid'|'list')`），删掉 `.cat-meta`、`.cm-btn` 与新增的 `list` 图标；日历页去掉标题下的干支副标题；「我的」资料卡的三个数字列收成一行 `.profile-line`，`.profile-stats` 样式一并删除。
- 排版细节一轮（仍未发布）：大数字统一 `font-variant-numeric: tabular-nums`（焦点卡天数、列表天数；秒表本来就有），数字变化时不再左右抖；焦点卡数字与「天」间距 6→8px，标题补 `line-height: 1.35` 与 `word-break` 防长标题挤压，meta 下移 7px 拉开层次；`--ink-3` 浅色 `#ADB6B8 → #A1ABAE`、深色 `#7E8589 → #8E9599`，让 0.56–0.7rem 的弱文本在两种主题下都读得清；空状态纵向留白 46→34px。
- 设置页再收一层（仍未发布）：「我的 · 偏好」从 8 行收到 4 行 —— 界面模式 / 主题 / 字号 / 动画合并成一个「外观」抽屉（`#mUi` 这一行 + `openAppearance()`，内含四组 `.ap-seg` 分段按钮，字体也搬进这里），改完只就地更新 `#mUi` 的摘要文本，不整页重绘。`pickUi / pickTheme / pickFont / pickSize / sheetPick` 与 `#animSwitch` 一并删除，`openMore()` 里的「字体」行同步移除（它原来绑着 `pickFont`，删函数时必须一起删，否则 mount 会抛 ReferenceError，导致后面的按钮全部绑不上——这个坑踩过一次，见 smoke 的「外观收进一个抽屉」）。
- 稳定性补强（仍未发布）：`UI.openScreen` 增加判重 —— 同一份 HTML 在 600ms 内重复调用只保留一层，连点入口不会再叠出两个页面、两个秒表；[imgdb.js](app/src/main/assets/web/js/imgdb.js) 导出 `clearCache()`，[skin.js](app/src/main/assets/web/js/skin.js) 导出 `release()`，`app.js` 用 `window.__lowMem()` 串起来给原生的内存回调调用；[MainActivity.java](app/src/main/java/com/moe/countdown/MainActivity.java) 增加渲染进程连崩保护（60 秒内 3 次即停自动重载，显示 `showRecovery()` 原生兜底页）与 `onTrimMemory` / `onLowMemory` 释放。
- 同一批还重做了渲染调度（解决「整页刷新 / 呼出页面又重画」）：首页 [home.js](app/src/main/assets/web/js/home.js) 不再整块 `innerHTML`，改成 `data-sec` 五个区域（head / focus / today / up / past）逐个比对 HTML，只换变了的区域，事件全部委托在 `#homeInner`；Tab 首次绘制才加 `.enter`（入场动效只在 `.page.enter.active` 下生效，播完摘掉）；`switchTab` 先渲染再激活，二级页关闭前 `App.renderIfDirty()` 把底层改动画好；详情页 [detail.js](app/src/main/assets/web/js/detail.js) 已打开时就地换内容（不重播滑入、不动滚动位置，数字动画用 `style="animation:none"` 静音）；分类搜索只换 `#catGrid` 并处理输入法 `composition`，日历点日期只换 `.sel` 与 `.day-events`；秒表详情页去掉打字机；切 Tab 不再重扫光带、不再底部重置滚动；皮肤画布在滑动/简洁模式下停画，粒子 20→14、dpr 上限 1.5。
- 渲染生命周期也已收口：全屏页由 `UI.openScreen` 的 `pause/resume/close/dispose` 管理，覆盖后停秒表与动画、返回前恢复，系统返回同样清理；半屏抽屉只挂 `overlay-open`，不停可见计时。详情、搜索、胶囊、权限、分享、年度回顾都已迁移；搜索进详情后保留关键词，归档/隐私/一生进度不再关闭重开。分享主图先画、8 张缩略图分帧，关闭后 Canvas 缩到 1×1；小组件原生同步按 220ms 合并；抽屉挂载有序号防竞态。对应运行时回归在 [smoke.js](scripts/tests/smoke.js) 的「页面栈 / 覆盖生命周期」等分组。
- 已知未做：没有真机自动化测试，小组件在不同厂商桌面的表现只能靠「能力探测 + 手动兜底」；`BRIDGE` 与页面模块都没有类型约束，改字段时记得同步 `store.js` 的 `normalize()`。
- 已知限制：重复日子的提醒只在 App 启动 / 改设置时按最近一次发生重排，Java 侧没有保存重复规则，所以「每年」的提醒触发后要等下次打开 App 才会排下一年；`ShareProvider` 只读 `cache/share` 下最近 8 张分享图，更早的会被清理。
