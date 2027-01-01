const { JSDOM, VirtualConsole } = require('jsdom');
let pass = 0, fail = 0;
const check = (n, c, e) => { if (c) { pass++; console.log('  ok  ' + n); } else { fail++; console.log('  FAIL ' + n + (e !== undefined ? ' -> ' + e : '')); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const vc = new VirtualConsole();
  const errs = [];
  vc.on('jsdomError', (e) => { if (!/getContext/.test(String(e.message))) errs.push(e.message); });
  const dom = await JSDOM.fromURL('http://127.0.0.1:8831/index.html', {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} }));
      w.Native = {
        toast: () => {}, vibrate: () => {}, setBars: () => {}, buildCode: () => 13, version: () => '1.12',
        checkUpdate: () => {}, canUnlock: () => true, widgetBindings: () => '{}',
        setWidgetData: () => {}, scheduleReminder: () => {}, cancelReminder: () => {},
        sdkInt: () => 34,
        canPinWidget: () => true,
        installedWidgetStyles: () => '0,1,2,3,4,5,6,7',
        launcherPackage: () => 'com.miui.home',
        // 真实桥是异步的：先记录参数，再由 __onPinResult 回传「已添加」
        pinWidget: (style, eid) => {
          w.__lastPin = { style, eid };
          setTimeout(() => { if (w.__onPinResult) w.__onPinResult(0); }, 10);
          return true;
        },
        openUrl: (url) => { w.__openedUrl = url; }
      };
    }
  });
  const w = dom.window;
  for (let i = 0; i < 90 && !(w.Store && w.App); i++) await sleep(100);
  await sleep(600);

  console.log('== 四个主页 ==');
  const pages = ['home', 'category', 'calendar', 'me'];
  for (const p of pages) {
    w.App.switchTab(p);
    await sleep(180);
    const el = w.document.querySelector('#page-' + p + ' .page-head, #page-' + p + ' .hello');
    check(p + ' 页有内容', !!el);
  }
  check('首页事件行', w.document.querySelectorAll('.event-row').length > 0);
  check('分类卡片', w.document.querySelectorAll('.cat-card').length > 0);
  check('日历格子', w.document.querySelectorAll('.cal-cell').length > 0, w.document.querySelectorAll('.cal-cell').length);
  check('流光层位于内容后方', w.getComputedStyle(w.document.querySelector('.aura')).zIndex === '0');
  // 意见反馈入口收进了「我的 · 工具与关于」
  w.App.switchTab('me');
  await sleep(120);
  check('设置里有界面模式切换', !!w.document.querySelector('#mUi'));
  w.document.querySelector('#mUi').click();
  await sleep(240);
  check('外观收进一个抽屉', w.document.querySelectorAll('.sheet .ap-seg').length === 4,
    w.document.querySelectorAll('.sheet .ap-seg').length);
  w.UI.closeSheet();
  await sleep(240);
  w.Store.setSetting('ui', 'simple');
  w.App.applyPrefs();
  check('简洁模式写入 data-ui', w.document.documentElement.getAttribute('data-ui') === 'simple');
  w.Store.setSetting('ui', 'story');
  w.App.applyPrefs();
  check('默认模式恢复 data-ui', w.document.documentElement.getAttribute('data-ui') === 'story');
  w.document.querySelector('#mMore').click();
  await sleep(220);
  w.document.querySelector('#mrFeedback').click();
  await sleep(30);
  check('意见反馈直达 GitHub Issues', !!w.__openedUrl && w.__openedUrl.startsWith('https://github.com/ToEnd1/Lumitrace/issues/new?') && decodeURIComponent(w.__openedUrl).includes('App 版本'));
  w.UI.closeScreen(w.document.querySelector('.screen'));
  await sleep(120);
  w.Store.setSetting('theme', 'dark');
  w.App.applyPrefs();
  w.Home.render();
  check('深色首页不残留浅色皮肤', !w.document.querySelector('#page-home').style.background);
  check('深色聚焦卡使用暗色配色', w.getComputedStyle(w.document.querySelector('.focus-card')).color === 'rgb(242, 237, 231)');
  w.Store.setSetting('theme', 'light');
  w.App.applyPrefs();
  w.Home.render();
  w.App.switchTab('me');
  await sleep(180);

  console.log('== 小组件 2.0 ==');
  w.document.querySelector('#mWidget').click();
  await sleep(250);
  const previewTitle = w.Calc.sorted(w.Store.events().filter((e) => !e.archived))[0].title;
  check('预览使用真实日子', (w.document.querySelector('#wgLive') || {}).textContent.includes(previewTitle));
  check('提供暗夜液态玻璃', !!w.document.querySelector('[data-style="liquid_dark"]'));
  w.document.querySelector('[data-style="liquid_dark"]').click();
  await sleep(250);
  check('暗夜预览已切换', !!w.document.querySelector('.wg-live-liquid_dark'));
  w.document.querySelector('[data-style="list"]').click();
  await sleep(250);
  check('列表预览显示四个真实日子', w.document.querySelectorAll('.wg-live-row').length === 4);
  w.document.querySelector('[data-style="cute"]').click();
  await sleep(250);
  check('组件设置提供显示内容开关', !!w.document.querySelector('#wgSub') && !!w.document.querySelector('#wgChrono'));
  check('组件设置提供四个强调色', w.document.querySelectorAll('[data-accent]').length === 4);
  check('预览默认显示日期', !!w.document.querySelector('#wgLive small'));
  w.document.querySelector('#wgSub').click();
  await sleep(80);
  check('关掉日期后预览不再显示日期', w.Store.settings().widget.sub === false && !w.document.querySelector('#wgLive small'));
  w.document.querySelector('[data-accent="2"]').click();
  await sleep(80);
  const accentNum = w.document.querySelector('#wgLive .wg-live-num');
  check('选中的强调色写进设置并立即预览',
    w.Store.settings().widget.accent === 2 && !!w.document.querySelector('[data-accent="2"].on') &&
    !!accentNum && !!accentNum.style.color);
  w.document.querySelector('#wgSub').click();
  await sleep(80);
  check('重新打开日期后预览恢复', w.Store.settings().widget.sub === true && !!w.document.querySelector('#wgLive small'));
  w.document.querySelector('#wgPin').click();
  await sleep(320);
  check('设置页调用系统固定所选样式', !!w.__lastPin && w.__lastPin.style === 1 && w.__lastPin.eid === '');
  check('回查确认后给出成功结论', !!w.document.querySelector('.pin-lead.ok') && !!w.document.querySelector('#pinClose'));
  w.document.querySelector('#pinClose').click();
  await sleep(80);

  console.log('== 精确时间秒表 ==');
  w.Store.setSetting('preciseHome', true);
  w.App.switchTab('home');
  w.Home.render();
  await sleep(350);
  check('首页顶部有时间胶囊入口', !!w.document.querySelector('#homeCapsule'));
  check('胶囊入口是纯图标按钮', !w.document.querySelector('#homeCapsule span'));
  check('顶栏不再挂皮肤小标签', !w.document.querySelector('#skinChip'));
  w.document.querySelector('#homeCapsule').click();
  await sleep(100);
  check('顶部入口打开胶囊列表', !!w.document.querySelector('#cpListBody'));
  w.document.querySelector('#cpBack').click();
  await sleep(360);
  const prevSecond = w.document.querySelector('.clk-prev');
  const curSecond = w.document.querySelector('.clk-cur');
  check('上一秒残影默认隐藏', !!prevSecond && w.getComputedStyle(prevSecond).opacity === '0');
  check('当前秒数保持两位数字', !!curSecond && /^\d{2}$/.test(curSecond.textContent), curSecond && curSecond.textContent);
  const targetTime = new Date(2027, 0, 1, 0, 0, 0);
  const beforeTarget = w.Calc.precise(targetTime, new Date(2026, 11, 31, 23, 59, 59));
  const afterTarget = w.Calc.precise(targetTime, new Date(2027, 0, 1, 0, 0, 1));
  check('目标前一秒计算正确', !beforeTarget.past && beforeTarget.s === 1 && beforeTarget.d === 0);
  check('目标后一秒计算正确', afterTarget.past && afterTarget.s === 1 && afterTarget.d === 0);

  const clockHost = w.document.createElement('div');
  clockHost.innerHTML = w.Clock.markup();
  w.document.body.appendChild(clockHost);
  let crossings = 0;
  const clockRunner = w.Clock.run(clockHost, new Date(Date.now() + 400), () => { crossings++; });
  await sleep(1800);
  check('跨过目标时刻只回调一次', crossings === 1, crossings);
  await sleep(1100);
  check('持续计时不会重复回调', crossings === 1, crossings);
  clockRunner.stop();
  clockHost.remove();

  const todayEvent = w.Store.add({ title: '今天计时测试', date: w.Calc.toISO(new Date()), cat: 'cat_other', pinned: true });
  w.Home.render();
  await sleep(120);
  check('目标当天首页显示今天', !!w.document.querySelector('.focus-today') && !w.document.querySelector('#focusPrecise'));

  const testCapsule = w.Store.addCapsule({ title: '到点切换测试', to: '自己', content: '测试', openAt: w.Calc.toISO(w.Calc.addDays(w.Calc.today(), 1)) });
  const originalClockRun = w.Clock.run;
  let capsuleOnPast = null;
  w.Clock.run = function (el, target, onPast) { capsuleOnPast = onPast; return { stop() {} }; };
  w.Capsule.openView(testCapsule.id);
  await sleep(100);
  w.Store.updateCapsule(testCapsule.id, { openAt: w.Calc.toISO(new Date()) });
  if (capsuleOnPast) capsuleOnPast();
  await sleep(50);
  check('胶囊到点自动显示开启按钮', !!w.document.querySelector('#cpOpen'));
  w.Clock.run = originalClockRun;
  w.document.querySelector('#cvBack').click();
  await sleep(360);
  w.Store.removeCapsule(testCapsule.id);

  console.log('== 编辑器 / 详情 ==');
  w.Editor.open(null);
  await sleep(300);
  check('编辑器打开', !!w.document.querySelector('#edSave') || !!w.document.querySelector('.ed-group'));
  w.__onBack();
  await sleep(260);

  const id = w.Store.events()[0].id;
  w.Detail.open(id);
  await sleep(300);
  check('详情页打开', !!w.document.querySelector('.detail-hero'));
  check('详情分区', w.document.querySelectorAll('.group-cap, .detail-card').length >= 2);
  w.document.querySelector('#dMore').click();
  await sleep(80);
  check('详情菜单有添加小组件入口', !!w.document.querySelector('#mAddWidget'));
  w.document.querySelector('#mAddWidget').click();
  await sleep(320);
  check('详情入口传递当前日子', !!w.__lastPin && w.__lastPin.eid === id);
  w.document.querySelector('#pinClose').click();
  await sleep(80);
  w.__onBack();
  await sleep(260);
  w.Detail.open(todayEvent.id);
  await sleep(350);
  check('目标当天详情标题显示已经过去', (w.document.querySelector('.precise-title') || {}).textContent === '已经过去');
  w.__onBack();
  await sleep(260);
  w.Store.remove(todayEvent.id);
  w.Home.render();

  console.log('== 工具页 ==');
  try { w.Stats.open(); await sleep(250); check('我的日子打开', w.document.querySelectorAll('.screen').length > 0); } catch (e) { check('我的日子打开', false, e.message); }
  try { w.Festival.open(); await sleep(250); check('节日库打开', w.document.querySelectorAll('.screen').length > 0); } catch (e) { check('节日库打开', false, e.message); }
  try { w.Capsule.openList(); await sleep(250); check('时间胶囊打开', w.document.querySelectorAll('.screen').length > 0); } catch (e) { check('时间胶囊打开', false, e.message); }

  console.log('== 返回栈顺序 ==');
  w.UI.openSheet('<div class="sheet-body"><div class="empty"><div class="txt">抽屉内容</div></div></div>', function () { });
  await sleep(140);
  w.UI.confirm({ title: '确认删除', text: '抽屉之上弹出的模态' });
  await sleep(80);
  check('抽屉之上能开模态', w.UI.isSheetOpen() && !!w.document.querySelector('#modalMask.show'));
  w.__onBack();
  await sleep(140);
  check('返回先关最上面的模态', !w.document.querySelector('#modalMask.show') && w.UI.isSheetOpen());
  w.__onBack();
  await sleep(380);
  check('再返回才关抽屉', !w.UI.isSheetOpen());

  console.log('== 子任务 + 数据联动 ==');
  const ev = w.Store.events()[0];
  w.Store.update(ev.id, { subtasks: [{ id: 's1', title: '写第一章', done: false }] });
  await sleep(300);
  w.App.refreshAll();
  await sleep(200);
  check('首页可渲染子任务', w.Store.get(ev.id).subtasks.length === 1);
  check('改动已落盘', !!w.localStorage.getItem('moe_ev_' + ev.id));

  console.log('== 年度进度 + 卡片自定义 + 滑动层 ==');
  const ev0 = w.Store.events()[0];
  w.Home.render();
  await sleep(220);
  // 年进度条已从首页移到「我的 · 工具与关于」，入口还是同一个
  check('年度进度入口保留', typeof w.Home.openYear === 'function');
  w.Home.openYear();
  await sleep(160);
  const pctText = (w.document.querySelector('#ydPct') || {}).textContent || '';
  check('年度详情显示 8 位小数', /^\d+\.\d{8}$/.test(pctText), pctText);
  check('年度详情有剩余百分比', /%$/.test((w.document.querySelector('#ydRest') || {}).textContent || ''));
  w.UI.closeSheet();
  await sleep(80);

  const act = w.document.querySelector('.swipe-actions');
  check('滑动操作层默认不可见', !!act && w.getComputedStyle(act).visibility === 'hidden');
  const rowBg = w.getComputedStyle(w.document.querySelector('.event-row')).backgroundColor;
  const cssText = require('fs').readFileSync('css/pages.css', 'utf8');
  const rowBlock = (cssText.match(/\.event-row \{[\s\S]{0,400}?\}/) || [''])[0];
  check('列表行底色不透明（jsdom 不解析 var，故查样式源）',
    /background:\s*var\(--card\)/.test(rowBlock), rowBg);

  console.log('== 秒针闪烁 / 抽屉闪一下 ==');
  const cssPages = require('fs').readFileSync('css/pages.css', 'utf8');
  const coreJs = require('fs').readFileSync('js/core.js', 'utf8');
  const blockOf = (sel) => (cssPages.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{[\\s\\S]{0,420}?\\}')) || [''])[0];
  check('详情返回/更多按钮不再用毛玻璃',
    !/backdrop-filter/.test(blockOf('.detail-back')) && !/backdrop-filter/.test(blockOf('.detail-more')));
  check('详情标签与胶囊不再用毛玻璃', !/backdrop-filter/.test(blockOf('.hero-pills .hp')));
  check('秒表行独立成绘制区', /contain:\s*layout paint/.test(blockOf('.precise-line')));
  check('秒表只在显示状态变化时写 style', /hiddenUnit\[u\.k\] !== hide/.test(coreJs));
  check('抽屉打开前先强制一次布局', /void mask\.offsetHeight/.test(coreJs));

  console.log('== 稳定性 / 帧率 ==');
  const animCss = require('fs').readFileSync('css/animations.css', 'utf8');
  const compCss = require('fs').readFileSync('css/components.css', 'utf8');
  const appJs = require('fs').readFileSync('js/app.js', 'utf8');
  const activity = require('fs').readFileSync('../../java/com/moe/countdown/MainActivity.java', 'utf8');
  check('秒表不再用 rAF 逐帧驱动', !/requestAnimationFrame\(frame\)/.test(coreJs));
  check('秒表进度条改成 CSS 动画', /\.clk \.clk-fill \{ animation: clkFill/.test(animCss));
  check('主卡片底色不再逐帧重绘', !/cardFlow/.test(animCss));
  check('悬浮按钮光晕只走合成层',
    /\.fab::before/.test(animCss) && !/@keyframes fabGlow[\s\S]{0,160}box-shadow/.test(animCss));
  check('今天的格子光环只动透明度',
    /\.cal-cell\.today:not\(\.sel\)::after/.test(animCss) && /todayBreath[\s\S]{0,140}opacity/.test(animCss));
  check('底部导航不再用实时毛玻璃', !/\.tabbar \{[\s\S]{0,460}?backdrop-filter:/.test(compCss));
  check('底部导航改用磨砂贴图', /\.tabbar \{[\s\S]{0,460}?img\/frost\.png/.test(compCss));
  const pagesCss = require('fs').readFileSync('css/pages.css', 'utf8');
  check('简洁模式有独立样式',
    /html\[data-ui="simple"\] \.focus-num/.test(pagesCss) &&
    /html\[data-ui="simple"\] \.tabbar/.test(pagesCss) &&
    /html\[data-ui="simple"\] \.aura/.test(animCss));
  check('简洁模式隐藏寄语并收紧标题',
    /html\[data-ui="simple"\] \.focus-blessing \{ display: none; \}/.test(pagesCss) &&
    /html\[data-ui="simple"\] \.group-title \{/.test(pagesCss));
  check('退到后台暂停装饰动画', /visibilitychange/.test(appJs) && /html\.app-hidden/.test(animCss));
  check('单页渲染失败不拖垮整个应用', /function renderTab\(name\) \{[\s\S]{0,140}try \{/.test(appJs));
  check('渲染进程崩溃后可重建 WebView',
    /onRenderProcessGone/.test(activity) && /recreateWeb\(\)/.test(activity));
  check('退到后台暂停 WebView', /web\.onPause\(\)/.test(activity) && /web\.onResume\(\)/.test(activity));
  check('系统申请屏幕最高刷新率',
    /applyHighRefreshRate\(\)/.test(activity) &&
    /preferredDisplayModeId/.test(activity) &&
    /preferredRefreshRate/.test(activity));
  check('退到后台交还刷新率', /releaseHighRefreshRate\(\)/.test(activity) && /onPause[\s\S]{0,220}releaseHighRefreshRate/.test(activity));
  check('锁屏时通知跳转先挂起',
    /var pendingDeep/.test(appJs) && /function afterLock/.test(appJs) &&
    /__openEvent[\s\S]{0,180}afterLock/.test(appJs));
  const shareProvider = require('fs').readFileSync('../../java/com/moe/countdown/ShareProvider.java', 'utf8');
  check('分享文件路径不能穿越',
    /private File safeFile\(/.test(shareProvider) && /getCanonicalPath/.test(shareProvider));

  const baseCss = require('fs').readFileSync('css/base.css', 'utf8');
  const homeJs = require('fs').readFileSync('js/home.js', 'utf8');
  const block = (css, sel) => (css.match(new RegExp(sel + ' \\{[\\s\\S]{0,360}?\\}')) || [''])[0];
  check('吸顶标题条改成实色，不再实时模糊',
    /\.screen-head \{[\s\S]{0,460}?background: var\(--card\)/.test(baseCss) &&
    !/\.screen-head \{[\s\S]{0,460}?backdrop-filter:/.test(baseCss));
  check('柔光改成预模糊贴图',
    /glow-peach\.png/.test(animCss) && /glow-blue\.png/.test(animCss) && !/filter: blur\(42px\)/.test(animCss));
  check('页面底色改用烘好的贴图',
    /body \{[\s\S]{0,200}?img\/bg-light\.png/.test(baseCss) &&
    /html\[data-theme="dark"\] body \{[\s\S]{0,160}?img\/bg-dark\.png/.test(baseCss) &&
    /\.screen \{[\s\S]{0,260}?img\/bg-light\.png/.test(baseCss) &&
    !/radial-gradient\(90% 48%/.test(baseCss));
  check('背景云星不再实时绘制',
    !/bg-deco/.test(baseCss) && !/bg-deco/.test(require('fs').readFileSync('index.html', 'utf8')));
  check('低内存释放钩子已导出',
    /w\.__lowMem = function/.test(appJs) && /clearCache: function/.test(require('fs').readFileSync('js/imgdb.js', 'utf8')));
  check('原生页面底色跟随主题',
    /private int pageBg\(\)/.test(activity) && /paintPageBg\(color\)/.test(activity) &&
    /setBars[\s\S]{0,600}paintPageBg/.test(activity));
  check('遮罩与提示条不再做毛玻璃',
    !/backdrop-filter/.test(block(compCss, '\\.sheet-mask')) &&
    !/backdrop-filter/.test(block(compCss, '\\.modal-mask')) &&
    !/backdrop-filter/.test(block(compCss, '\\.toast')));
  check('锁屏不再整屏毛玻璃', !/backdrop-filter/.test(block(cssPages, '\\.lock-overlay')));
  check('长列表不再整批播入场动画',
    /nth-child\(n\+8\) \{ animation: none; \}/.test(animCss) &&
    /nth-child\(n\+9\) \{ animation: none; \}/.test(animCss));
  const detailJs = require('fs').readFileSync('js/detail.js', 'utf8');
  const catJs = require('fs').readFileSync('js/category.js', 'utf8');
  const calJs = require('fs').readFileSync('js/calendar.js', 'utf8');
  check('入场动画只在首次绘制时播',
    /\.page\.enter\.active \.group-body > \.swipe-wrap \{/.test(animCss) &&
    /page\.classList\.add\('enter'\)/.test(appJs));
  check('切页先画好再显示，不露旧内容',
    /if \(dirty\[name\]\) renderTab\(name\);[\s\S]{0,300}App\.tab = name/.test(appJs));
  check('首页按区域比对更新，不整块重建',
    /data-sec/.test(homeJs) && /secHTML\[k\] === html\[k\]/.test(homeJs));
  check('首页只剩五个刷新区域（胶囊条已移除）',
    /var SEC = \['head', 'focus', 'today', 'up', 'past'\]/.test(homeJs) && !/capsuleStrip/.test(homeJs));
  check('分类页不再重复显示计数', !/cm-count/.test(catJs) && !/cm-count/.test(pagesCss));
  check('日历页标题只占一行', !/cal-head/.test(calJs) && !/cal-head/.test(pagesCss));
  check('详情内容更新不重新滑入',
    /screenHTML\(ev, true\)/.test(detailJs) &&
    !/closeScreen\(screen\);\s*screen = null;\s*\}\s*screen = UI\.openScreen/.test(detailJs));
  check('搜索只刷新结果区', /function patchGrid\(\)/.test(catJs) && /compositionstart/.test(catJs));
  check('点日期只刷新当天列表', /function selectDay\(iso\)/.test(calJs));
  check('年进度面板关掉后停止刷新', /if \(!UI\.isSheetOpen\(\)\) \{ stopYearTimer\(\); return; \}/.test(homeJs));
  check('页面挂载出错不会留下死页',
    /try \{ onMount\(s\); \}/.test(coreJs) && /try \{ onMount\(\$\('#sheet'\)\); \}/.test(coreJs));
  const storeJs = require('fs').readFileSync('js/store.js', 'utf8');
  const imgdbJs = require('fs').readFileSync('js/imgdb.js', 'utf8');
  check('只把用得到的封面读进内存',
    /function preload\(wanted, cb\)/.test(imgdbJs) && /ImgDB\.preload\(wanted/.test(appJs));
  check('换图 / 删日子后清掉旧封面',
    /function dropCover\(key\)/.test(storeJs) && /dropCover\(beforeCover\)/.test(storeJs) &&
    /dropCover\(gone\.cover/.test(storeJs));
  check('启动失败不留白屏', /function bootFailed\(e\)/.test(appJs) && /try \{ init\(\); \}/.test(appJs) &&
    /\.boot-fail \{/.test(compCss));

  w.Store.update(ev0.id, { card: { tag: false, lunar: false, blessing: false, meta: false, radius: 12, opacity: 0.8 } });
  w.Home.render();
  await sleep(200);
  const fc = w.document.querySelector('#focusCard');
  check('关闭卡片标签后只剩表情', !!w.document.querySelector('.focus-top .tag.ghost'));
  check('关闭日期后不显示日期行', !w.document.querySelector('.focus-meta'));
  check('卡片圆角与不透明度生效', /border-radius:\s*12px/.test(fc.getAttribute('style') || ''), fc.getAttribute('style'));
  w.Store.update(ev0.id, { card: { tag: true, lunar: true, blessing: true, meta: true, radius: 26, opacity: 1 } });

  console.log('== 添加日子时附带胶囊 ==');
  const beforeCp = w.Store.capsules().length;
  w.Editor.open(null);
  await sleep(220);
  check('编辑页有胶囊开关', !!w.document.querySelector('#cpSwitch'));
  w.document.querySelector('#edTitle').value = '验收胶囊';
  w.document.querySelector('#edTitle').dispatchEvent(new w.Event('input'));
  w.document.querySelector('#cpSwitch').click();
  await sleep(60);
  const cpDate = w.document.querySelector('#cpDate');
  cpDate.value = '2027-06-01';
  cpDate.dispatchEvent(new w.Event('change'));
  const cpText = w.document.querySelector('#cpText');
  cpText.value = '写给明年';
  cpText.dispatchEvent(new w.Event('input'));
  w.document.querySelector('#btnSave').click();
  await sleep(320);
  const added = w.Store.capsules().filter((c) => c.title === '验收胶囊')[0];
  check('保存日子时同时封存胶囊', w.Store.capsules().length === beforeCp + 1 && !!added);
  check('胶囊与日子关联', !!added && added.eventId === w.Store.events().filter((e) => e.title === '验收胶囊')[0].id);
  if (added) w.Store.removeCapsule(added.id);
  const tmpEv = w.Store.events().filter((e) => e.title === '验收胶囊')[0];
  if (tmpEv) w.Store.remove(tmpEv.id);
  w.App.refreshAll();
  await sleep(200);

  console.log('== 局部刷新 ==');
  // 详情页勾选子任务应该是原地更新，而不是把整页关掉再滑进来
  const evd = w.Store.events().filter((e) => !e.archived)[0];
  w.Store.update(evd.id, { subtasks: [{ id: 's9', title: '勾选测试', done: false }] });
  w.Detail.open(evd.id);
  await sleep(120);
  const scr0 = w.document.querySelector('.screen');
  const screenN0 = w.document.querySelectorAll('.screen').length;
  const chk = w.document.querySelector('[data-check="s9"]');
  if (chk) { chk.click(); await sleep(120); }
  check('详情勾选不重开新页面',
    w.document.querySelector('.screen') === scr0 && w.document.querySelectorAll('.screen').length === screenN0);
  check('勾选状态已更新', !!w.document.querySelector('.sub-row.done'));
  w.__onBack();
  await sleep(380);
  w.Store.update(evd.id, { subtasks: [] });

  const fc0 = w.document.querySelector('#focusCard');
  const row0 = w.document.querySelector('#homeInner .swipe-wrap');
  w.Home.render();
  check('内容没变时复用原来的节点',
    w.document.querySelector('#focusCard') === fc0 &&
    w.document.querySelector('#homeInner .swipe-wrap') === row0);
  const focusId = (w.Home.focusEvent() || {}).id;
  const other = w.Store.events().filter((e) => !e.archived && e.id !== focusId)[0];
  check('有第二条日子可用来验局部更新', !!other);
  if (other) {
    const newTitle = other.title + '·改';
    w.Store.update(other.id, { title: newTitle });
    w.Home.render();
    check('改别的日子不重建主卡片', w.document.querySelector('#focusCard') === fc0);
    check('列表已显示新标题', w.document.querySelector('#homeInner').textContent.includes(newTitle));
  }

  console.log('== 页面栈 / 覆盖生命周期 ==');
  // 前面工具页测试特意连续开过三级页面，这里先清空，单独验证栈行为
  w.UI.closeAllScreens();
  await sleep(380);
  let aPause = 0, aResume = 0, aClose = 0, aDispose = 0;
  let bClose = 0, bDispose = 0;
  const layerA = w.UI.openScreen('<div class="screen-head">A</div><div id="layerClockA"></div>', null, {
    pause: () => { aPause++; }, resume: () => { aResume++; },
    close: () => { aClose++; }, dispose: () => { aDispose++; }
  });
  const clockA = layerA.querySelector('#layerClockA');
  clockA.innerHTML = w.Clock.markup();
  const clockCtlA = w.Clock.run(clockA, new Date(Date.now() + 8000));
  await sleep(40);
  const layerB = w.UI.openScreen('<div class="screen-head">B</div><div id="layerClockB"></div>', null, {
    close: () => { bClose++; }, dispose: () => { bDispose++; }
  });
  await sleep(360);
  check('全屏覆盖后暂停底层', layerA.classList.contains('covered') && aPause === 1);
  const coveredText = clockA.textContent;
  await sleep(1050);
  check('被全屏页盖住时秒表不写 DOM', clockA.textContent === coveredText);

  const clockB = layerB.querySelector('#layerClockB');
  clockB.innerHTML = w.Clock.markup();
  const clockCtlB = w.Clock.run(clockB, new Date(Date.now() + 8123));
  let sheetClosed = 0;
  w.UI.openSheet('<div class="sheet-body">半屏层</div>', null, () => { sheetClosed++; });
  await sleep(80);
  const partialText = clockB.textContent;
  check('半屏层不覆盖或暂停当前页',
    !layerB.classList.contains('covered') && w.document.documentElement.classList.contains('overlay-open'));
  let partialTicked = false;
  for (let i = 0; i < 25 && !partialTicked; i++) {
    await sleep(100);
    partialTicked = clockB.textContent !== partialText;
  }
  check('半屏层打开时可见秒表继续走', partialTicked, partialText + ' -> ' + clockB.textContent);
  w.UI.closeSheet();
  await sleep(380);
  check('半屏层关闭回调只执行一次', sheetClosed === 1);
  check('关闭半屏层不重建全屏页',
    w.UI.topScreen() === layerB && layerB.parentNode && !w.document.documentElement.classList.contains('overlay-open'));
  clockCtlB.stop();

  w.UI.closeScreen(layerB);
  check('返回开始先恢复下一层',
    !layerA.classList.contains('covered') && layerA.style.pointerEvents !== 'none' && aResume === 1 && bClose === 1);
  await sleep(380);
  check('关闭与销毁回调各执行一次', bClose === 1 && bDispose === 1 && !layerB.parentNode);
  clockCtlA.stop();
  w.UI.closeScreen(layerA);
  await sleep(380);
  check('系统统一关闭路径也清理底层页', aClose === 1 && aDispose === 1 && w.UI.screenCount() === 0,
    'close=' + aClose + ', dispose=' + aDispose + ', stack=' + w.UI.screenCount());

  console.log('== 覆盖期间状态变化 ==');
  const resumeEv = w.Store.add({ title: '覆盖跨天测试', date: w.Calc.toISO(w.Calc.addDays(w.Calc.today(), 1)) });
  w.Detail.open(resumeEv.id);
  await sleep(40);
  const resumeDetail = w.UI.topScreen();
  const detailCover = w.UI.openScreen('<div class="screen-head">覆盖</div>');
  await sleep(360);
  w.Store.update(resumeEv.id, { date: w.Calc.toISO(w.Calc.today()) });
  w.UI.closeScreen(detailCover);
  await sleep(60);
  check('覆盖期间跨天后详情按当前日期恢复',
    w.UI.topScreen() === resumeDetail && resumeDetail.querySelector('.detail-label').textContent === '就是今天');
  w.UI.closeScreen(resumeDetail);
  await sleep(380);
  w.Store.remove(resumeEv.id);

  const resumeCp = w.Store.addCapsule({
    title: '覆盖解封测试', to: '我', content: '测试', emoji: '💌', grad: 'g1',
    openAt: w.Calc.toISO(w.Calc.addDays(w.Calc.today(), 1)), remind: false
  });
  w.Capsule.openView(resumeCp.id);
  await sleep(40);
  const resumeCapsule = w.UI.topScreen();
  const capsuleCover = w.UI.openScreen('<div class="screen-head">覆盖</div>');
  await sleep(360);
  w.Store.updateCapsule(resumeCp.id, { openAt: w.Calc.toISO(w.Calc.today()) });
  w.UI.closeScreen(capsuleCover);
  await sleep(60);
  check('覆盖期间到点后恢复为可开启状态',
    w.UI.topScreen() === resumeCapsule && !!resumeCapsule.querySelector('#cpOpen') && !resumeCapsule.querySelector('#cpClock'));
  w.UI.closeScreen(resumeCapsule);
  await sleep(380);
  w.Store.removeCapsule(resumeCp.id);

  console.log('== 抽屉竞态 / 页面状态 ==');
  let oldMount = 0, newMount = 0;
  w.UI.openSheet('<div>旧抽屉</div>', () => { oldMount++; });
  w.UI.openSheet('<div>新抽屉</div>', () => { newMount++; });
  await sleep(100);
  check('快速换抽屉不会执行旧挂载回调', oldMount === 0 && newMount === 1);
  w.UI.closeSheet();
  await sleep(380);

  const stateEv = w.Store.events().filter((e) => !e.archived)[0];
  w.Detail.open(stateEv.id);
  await sleep(40);
  w.UI.closeScreen(w.UI.topScreen());
  check('系统返回会清掉详情页模块状态', w.Detail.currentId === null);
  await sleep(380);

  w.Search.open();
  await sleep(80);
  const searchScreen = w.UI.topScreen();
  const searchInput = searchScreen.querySelector('#seInput');
  searchInput.value = '洛天依';
  searchInput.dispatchEvent(new w.Event('input'));
  await sleep(150);
  const searchResult = searchScreen.querySelector('[data-ev]');
  if (searchResult) searchResult.click();
  await sleep(360);
  check('搜索结果进入详情后保留搜索页',
    w.UI.screenCount() === 2 && searchScreen.classList.contains('covered'),
    'result=' + !!searchResult + ', stack=' + w.UI.screenCount() + ', covered=' + searchScreen.classList.contains('covered'));
  w.UI.closeScreen(w.UI.topScreen());
  check('返回搜索保留关键词和页面节点',
    w.UI.topScreen() === searchScreen && searchInput.value === '洛天依' && !searchScreen.classList.contains('covered'));
  w.UI.closeScreen(searchScreen);
  await sleep(380);

  console.log('== 设置页原位更新 ==');
  w.App.switchTab('me');
  const archiveEv = w.Store.events().filter((e) => !e.archived)[0];
  w.Store.toggleArchive(archiveEv.id);
  w.App.refreshAll();
  w.document.querySelector('#mArchive').click();
  await sleep(60);
  const archiveScreen = w.UI.topScreen();
  const archiveRestore = archiveScreen.querySelector('[data-restore="' + archiveEv.id + '"]');
  if (archiveRestore) archiveRestore.click();
  await sleep(60);
  check('归档恢复不关闭重开页面',
    w.UI.topScreen() === archiveScreen && !archiveScreen.__closed && w.UI.screenCount() === 1 &&
    !archiveScreen.querySelector('[data-restore="' + archiveEv.id + '"]'));
  w.UI.closeScreen(archiveScreen);
  await sleep(380);

  const oldLock = JSON.parse(JSON.stringify(w.Store.settings().lock));
  w.Store.setSetting('lock', { enabled: false, pwd: '', bio: false });
  w.App.refreshAll();
  w.document.querySelector('#mPrivacy').click();
  await sleep(60);
  const privacyScreen = w.UI.topScreen();
  privacyScreen.querySelector('#pvSwitch').click();
  await sleep(30);
  w.document.querySelector('#mInput').value = '1234';
  w.document.querySelector('#mOk').click();
  await sleep(60);
  check('隐私密码保存后原页更新',
    w.UI.topScreen() === privacyScreen && w.Store.settings().lock.enabled &&
    privacyScreen.querySelector('#pvSwitch').classList.contains('on') && w.UI.screenCount() === 1);
  privacyScreen.querySelector('#pvSwitch').click();
  await sleep(30);
  check('隐私开关再次切换仍保留页面', w.UI.topScreen() === privacyScreen && !w.Store.settings().lock.enabled);
  w.UI.closeScreen(privacyScreen);
  await sleep(380);
  w.Store.setSetting('lock', oldLock);

  w.Stats.open();
  await sleep(60);
  const statsScreen = w.UI.topScreen();
  statsScreen.querySelector('#lifeSet').click();
  await sleep(30);
  w.document.querySelector('#lifeBirth').value = '2000-01-01';
  w.document.querySelector('#lifeAge').value = '80';
  w.document.querySelector('#lifeSave').click();
  await sleep(60);
  check('一生进度保存不关闭统计页',
    w.UI.topScreen() === statsScreen && w.UI.screenCount() === 1 &&
    statsScreen.querySelector('#lifeBox').textContent.includes('天'));
  w.UI.closeScreen(statsScreen);
  await sleep(380);
  w.App.switchTab('home');

  console.log('== 脏数据兜底 ==');
  const badEv = w.Store.add({ title: '坏日期测试', date: '2026-02-31' });
  check('非法日期被兜成合法日期', /^\d{4}-\d{2}-\d{2}$/.test(badEv.date) && badEv.date !== '2026-02-31',
    badEv.date);
  check('坏日期不会算出 NaN 天', isFinite(w.Calc.info(badEv).absDays));
  w.Store.update(badEv.id, { date: '' });
  check('空日期也有一份默认值', /^\d{4}-\d{2}-\d{2}$/.test(badEv.date), badEv.date);
  w.Store.remove(badEv.id);
  const badCp = w.Store.addCapsule({ title: '坏胶囊', openAt: '不是日期' });
  check('坏胶囊日期回落为一年后', /^\d{4}-\d{2}-\d{2}$/.test(badCp.openAt), badCp.openAt);
  w.Store.removeCapsule(badCp.id);
  let noImgLoad = -1;
  w.ImgDB.preload([], function (n) { noImgLoad = n; });
  await sleep(60);
  check('没有封面时不读取孤儿图', noImgLoad === 0, noImgLoad);

  console.log('== Canvas / 原生同步 ==');
  w.Review.open();
  await sleep(60);
  const reviewCanvas = w.document.querySelector('#rvCanvas');
  w.UI.closeScreen(w.UI.topScreen());
  await sleep(380);
  check('年度回顾关闭后释放画布', reviewCanvas.width === 1 && reviewCanvas.height === 1);

  w.Share.open(stateEv.id);
  await sleep(60);
  const shareCanvas = w.document.querySelector('#shareCanvas');
  w.UI.closeScreen(w.UI.topScreen());
  await sleep(380);
  check('分享页关闭后释放画布', shareCanvas.width === 1 && shareCanvas.height === 1);

  let widgetPushes = 0;
  const oldWidgetBridge = w.Native.setWidgetData;
  w.Native.setWidgetData = () => { widgetPushes++; };
  const batchEv = w.Store.add({ title: '批量同步测试', date: '2027-08-08' });
  w.Store.update(batchEv.id, { title: '批量同步测试 2' });
  w.Store.update(batchEv.id, { title: '批量同步测试 3' });
  await sleep(320);
  check('连续数据变更只同步一次小组件', widgetPushes === 1, widgetPushes);
  w.Store.remove(batchEv.id);
  w.Native.setWidgetData = oldWidgetBridge;

  console.log('== 稳定性兜底 ==');
  const beforeDup = w.UI.screenCount();
  w.UI.openScreen('<div class="dup">dup</div>');
  w.UI.openScreen('<div class="dup">dup</div>');
  check('连点同一入口不会叠出两层页面', w.UI.screenCount() === beforeDup + 1, w.UI.screenCount());
  w.UI.closeScreen();
  await sleep(400);

  w.ImgDB.put('img_lowmem', 'data:image/png;base64,iVBORw0KGgo=');
  const beforeLow = w.ImgDB.get('img_lowmem');
  w.__lowMem();
  check('低内存时图片缓存会被放掉', !!beforeLow && w.ImgDB.get('img_lowmem') === '', w.ImgDB.get('img_lowmem'));
  w.ImgDB.del('img_lowmem');

  check('原生低内存回调已接上', /onTrimMemory\(int level\)/.test(activity) &&
    /onLowMemory\(\)/.test(activity) && /window\.__lowMem&&window\.__lowMem/.test(activity));
  check('渲染进程连崩不再无限自动重载',
    /rendererCrashCount >= 3/.test(activity) && /private void showRecovery\(\)/.test(activity));

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  if (errs.length) console.log('运行时错误：' + errs.slice(0, 3).join(' | '));
  dom.window.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('测试异常', e); process.exit(2); });
