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
  w.document.querySelector('#mFeedback').click();
  await sleep(30);
  check('意见反馈直达 GitHub Issues', !!w.__openedUrl && w.__openedUrl.startsWith('https://github.com/ToEnd1/Lumitrace/issues/new?') && decodeURIComponent(w.__openedUrl).includes('App 版本'));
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
  const yb = w.document.querySelector('#yearBar');
  check('年度进度条可点击', !!yb);
  yb.click();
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
  check('底部毛玻璃降到轻量档', /backdrop-filter: blur\(12px\)/.test(compCss) && !/blur\(22px\)/.test(compCss));
  check('滚动时关掉底部毛玻璃', /html\.is-scrolling \.tabbar,[\s\S]{0,180}backdrop-filter: none/.test(animCss));
  check('退到后台暂停装饰动画', /visibilitychange/.test(appJs) && /html\.app-hidden/.test(animCss));
  check('单页渲染失败不拖垮整个应用', /function renderTab\(name\) \{[\s\S]{0,140}try \{/.test(appJs));
  check('渲染进程崩溃后可重建 WebView',
    /onRenderProcessGone/.test(activity) && /recreateWeb\(\)/.test(activity));
  check('退到后台暂停 WebView', /web\.onPause\(\)/.test(activity) && /web\.onResume\(\)/.test(activity));

  const baseCss = require('fs').readFileSync('css/base.css', 'utf8');
  const homeJs = require('fs').readFileSync('js/home.js', 'utf8');
  const block = (css, sel) => (css.match(new RegExp(sel + ' \\{[\\s\\S]{0,360}?\\}')) || [''])[0];
  check('吸顶标题条只用轻量模糊', /\.screen-head \{[\s\S]{0,360}blur\(6px\)/.test(baseCss));
  check('滚动时吸顶标题条也关掉毛玻璃', /html\.is-scrolling \.screen-head/.test(animCss));
  check('遮罩与提示条不再做毛玻璃',
    !/backdrop-filter/.test(block(compCss, '\\.sheet-mask')) &&
    !/backdrop-filter/.test(block(compCss, '\\.modal-mask')) &&
    !/backdrop-filter/.test(block(compCss, '\\.toast')));
  check('锁屏不再整屏毛玻璃', !/backdrop-filter/.test(block(cssPages, '\\.lock-overlay')));
  check('长列表不再整批播入场动画',
    /nth-child\(n\+8\) \{ animation: none; \}/.test(animCss) &&
    /nth-child\(n\+9\) \{ animation: none; \}/.test(animCss));
  check('年进度面板关掉后停止刷新', /if \(!UI\.isSheetOpen\(\)\) \{ stopYearTimer\(\); return; \}/.test(homeJs));
  check('页面挂载出错不会留下死页',
    /try \{ onMount\(s\); \}/.test(coreJs) && /try \{ sheetOpenCb\(\$\('#sheet'\)\); \}/.test(coreJs));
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

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  if (errs.length) console.log('运行时错误：' + errs.slice(0, 3).join(' | '));
  dom.window.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('测试异常', e); process.exit(2); });
