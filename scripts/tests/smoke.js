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
        pinWidget: (style, eid) => { w.__lastPin = { style, eid }; return 0; },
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
  w.document.querySelector('#wgPin').click();
  await sleep(320);
  check('设置页调用系统固定所选样式', !!w.__lastPin && w.__lastPin.style === 5 && w.__lastPin.eid === '');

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

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  if (errs.length) console.log('运行时错误：' + errs.slice(0, 3).join(' | '));
  dom.window.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('测试异常', e); process.exit(2); });
