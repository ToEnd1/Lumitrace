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
        setWidgetData: () => {}, scheduleReminder: () => {}, cancelReminder: () => {}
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
  w.UI.closeSheet();
  await sleep(220);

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
