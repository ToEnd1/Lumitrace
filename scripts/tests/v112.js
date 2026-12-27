const { JSDOM, VirtualConsole } = require('jsdom');

const URL = 'http://127.0.0.1:8830/index.html';
let pass = 0, fail = 0;
const check = (n, c, e) => { if (c) { pass++; console.log('  ok  ' + n); } else { fail++; console.log('  FAIL ' + n + (e !== undefined ? ' -> ' + e : '')); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function stub(window, code) {
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} }));
  window.Native = {
    toast: () => {}, vibrate: () => {}, setBars: () => {},
    buildCode: () => code || 13, version: () => '1.12',
    checkUpdate: () => { window.__checked = (window.__checked || 0) + 1; },
    canUnlock: () => true, widgetBindings: () => '{}',
    setWidgetData: () => {}, scheduleReminder: () => {}, cancelReminder: () => {}
  };
}

async function boot(opts) {
  opts = opts || {};
  const vc = new VirtualConsole();
  const errs = [];
  vc.on('jsdomError', (e) => { if (!/getContext/.test(String(e.message))) errs.push(e.message); });
  const dom = await JSDOM.fromURL(URL, {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(window) {
      stub(window, opts.code);
      if (opts.legacy) window.localStorage.setItem('moe_countdown_v1', JSON.stringify(opts.legacy));
    }
  });
  const w = dom.window;
  for (let i = 0; i < 90 && !(w.Store && w.App); i++) await sleep(100);
  await sleep(400);
  return { dom, w, errs };
}

async function main() {
  console.log('== 1 首次启动 + 分片存储 ==');
  const a = await boot();
  const w = a.w;
  check('注入 6 个示例日子', w.Store.events().length === 6, w.Store.events().length);
  const meta = JSON.parse(w.localStorage.getItem('moe_meta') || '{}');
  check('meta 记录 6 个 id', (meta.order || []).length === 6, JSON.stringify(meta.order));
  const shards = Object.keys(w.localStorage).filter((k) => k.indexOf('moe_ev_') === 0);
  check('每个日子一条分片', shards.length === 6, shards.length);
  check('旧整包 key 已不存在', w.localStorage.getItem('moe_countdown_v1') === null);

  console.log('== 1.1 小组件跨天数据 ==');
  let widgetData = null;
  w.Native.setWidgetData = (raw) => { widgetData = JSON.parse(raw); };
  w.Native2.pushWidget();
  check('推送原始日期与目标日期', widgetData.list.every((e) => e.base && e.target && e.repeat));
  const lunarWidget = widgetData.list.find((e) => e.repeat === 'lunar_year');
  check('农历日子带离线目标序列', !!lunarWidget && lunarWidget.lunarTargets.length === 8);

  console.log('== 2 写节流 ==');
  const ev = w.Store.add({ title: '性能测试', date: '2026-06-01', cat: 'cat_other' });
  check('新增后立刻不落盘（节流）', w.localStorage.getItem('moe_ev_' + ev.id) === null);
  await sleep(320);
  check('节流窗口后落盘', !!w.localStorage.getItem('moe_ev_' + ev.id));
  check('meta 里包含新 id', (JSON.parse(w.localStorage.getItem('moe_meta')).order || []).indexOf(ev.id) >= 0);

  w.Store.update(ev.id, { title: '性能测试改名' });
  w.Store.save();
  check('save() 立即写入', JSON.parse(w.localStorage.getItem('moe_ev_' + ev.id)).title === '性能测试改名');

  w.Store.remove(ev.id);
  w.Store.save();
  check('删除后分片被清掉', w.localStorage.getItem('moe_ev_' + ev.id) === null);
  check('删除后 meta 同步', (JSON.parse(w.localStorage.getItem('moe_meta')).order || []).indexOf(ev.id) < 0);

  console.log('== 3 检查更新：同版本只提醒一次 ==');
  w.__onUpdate(JSON.stringify({ versionCode: 99, versionName: '9.9', notes: '修好了几个问题', size: 800000 }), '');
  await sleep(300);
  check('弹出新版面板', !!w.document.querySelector('.up-card'));
  check('显示安装包大小', /KB|MB/.test((w.document.querySelector('.up-size') || {}).textContent || ''));
  check('有稍后按钮', !!w.document.querySelector('#upLater'));
  w.UI.closeSheet();
  await sleep(200);
  check('已记住提示过的版本', Number(w.Store.settings().lastPrompt) === 99, w.Store.settings().lastPrompt);
  w.__onUpdate(JSON.stringify({ versionCode: 99, versionName: '9.9' }), '');
  await sleep(300);
  check('同版本不再自动弹', !w.document.querySelector('#sheetMask').classList.contains('show'));

  w.__onUpdate(JSON.stringify({ versionCode: 100, versionName: '10.0', minCode: 999 }), '');
  await sleep(300);
  const head = (w.document.querySelector('.sheet .title') || {}).textContent || '';
  check('强制更新标题', /需要更新/.test(head), head);
  check('强制更新没有稍后按钮', !w.document.querySelector('#upLater'));
  w.UI.closeSheet();
  await sleep(200);

  console.log('== 3.1 安装授权与下载恢复 ==');
  let downloadCalls = 0;
  w.Native.downloadApk = () => { downloadCalls++; return 1; };
  w.Native.canInstallApk = () => false;
  w.__onUpdate(JSON.stringify({ versionCode: 101, versionName: '10.1' }), '');
  await sleep(300);
  w.document.querySelector('#upGo').click();
  w.__onResume();
  check('拒绝安装授权不会循环跳设置', downloadCalls === 1, downloadCalls);
  check('拒绝授权后保留重试提示', /还未允许/.test((w.document.querySelector('#upProgTxt') || {}).textContent || ''));
  w.UI.closeSheet();
  await sleep(200);

  w.Native.downloadApk = () => 0;
  w.Native.apkStatus = () => JSON.stringify({ state: 0, percent: 0 });
  w.__onUpdate(JSON.stringify({ versionCode: 102, versionName: '10.2' }), '');
  await sleep(300);
  w.document.querySelector('#upGo').click();
  await sleep(900);
  check('失效状态给出重试提示', /重新下载/.test((w.document.querySelector('#upProgTxt') || {}).textContent || ''));
  check('重试按钮恢复可点击', !w.document.querySelector('#upGo').disabled);
  w.UI.closeSheet();
  await sleep(200);

  let notifySettings = 0;
  w.Native.canNotify = () => false;
  w.Native.requestNotify = () => false;
  w.Native.openNotifySettings = () => { notifySettings++; };
  w.Permissions.open();
  await sleep(250);
  w.document.querySelector('[data-act="notify"]').click();
  check('系统通知禁用时可打开设置', notifySettings === 1, notifySettings);
  w.document.querySelector('#permBack').click();
  await sleep(200);

  let permRefreshed = 0;
  w.Permissions.refresh = () => { permRefreshed++; };
  w.__onResume();
  w.__onNotifyPermission(true);
  check('系统设置返回后刷新权限状态', permRefreshed === 2, permRefreshed);

  console.log('== 4 搜索：筛选 / 高亮 / 最近 ==');
  w.Search.open();
  await sleep(300);
  const input = w.document.querySelector('#seInput');
  check('搜索页有筛选条', !!w.document.querySelector('.se-filters'));
  input.value = '洛天依';
  input.dispatchEvent(new w.Event('input'));
  await sleep(320);
  check('命中洛天依', w.document.querySelectorAll('[data-ev]').length >= 1);
  check('关键词高亮', !!w.document.querySelector('.se-hit'));

  w.document.querySelector('[data-f="sub"]').click();
  await sleep(200);
  check('子任务筛选下没有结果', w.document.querySelectorAll('[data-ev]').length === 0);
  check('给出回到全部的入口', !!w.document.querySelector('#seAll'));
  w.document.querySelector('#seAll').click();
  await sleep(200);
  check('切回全部后恢复结果', w.document.querySelectorAll('[data-ev]').length >= 1);

  input.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter' }));
  await sleep(200);
  const rec = JSON.parse(w.localStorage.getItem('moe_recent_search') || '[]');
  check('记录最近搜索', rec[0] === '洛天依', JSON.stringify(rec));

  console.log('== 5 首页年度进度条 + 运行时兜底 ==');
  check('首页有年进度条', !!w.document.querySelector('.year-bar'));
  check('进度条文案', /这一年/.test((w.document.querySelector('.yb-year') || {}).textContent || ''));
  w.dispatchEvent(new w.ErrorEvent('error', { message: 'boom-test' }));
  await sleep(120);
  check('错误被记录', /boom-test/.test(w.localStorage.getItem('moe_last_error') || ''));
  a.dom.window.close();

  console.log('== 6 从 v3 整包迁移 ==');
  const b = await boot({
    legacy: {
      version: 3,
      events: [
        { id: 'ev_old1', title: '旧日子', date: '2026-05-01', cat: 'cat_other', repeat: 'none',
          cover: { kind: 'photo', value: 'data:image/png;base64,iVBORw0KGgo=' } },
        { id: 'ev_old2', title: '旧纪念日', date: '2025-01-01', cat: 'cat_anniversary' }
      ],
      categories: null,
      settings: { theme: 'dark', profile: { name: '老用户' } },
      capsules: []
    }
  });
  const bw = b.w;
  check('迁移后 2 条日子', bw.Store.events().length === 2, bw.Store.events().length);
  check('保留标题', bw.Store.events().some((e) => e.title === '旧日子'));
  check('拆成 2 条分片', !!bw.localStorage.getItem('moe_ev_ev_old1') && !!bw.localStorage.getItem('moe_ev_ev_old2'));
  check('旧整包已清理', bw.localStorage.getItem('moe_countdown_v1') === null);
  check('旧快照留底', !!bw.localStorage.getItem('moe_countdown_v1_bak_v3'));
  check('内联封面已转存为 key', /^img_/.test(bw.Store.get('ev_old1').cover.value), bw.Store.get('ev_old1').cover.value.slice(0, 12));
  check('设置迁移过来', bw.Store.settings().theme === 'dark' && bw.Store.settings().profile.name === '老用户');

  console.log('== 7 备份 / 导入往返 ==');
  const json = bw.Store.exportJSON();
  const pre = bw.Store.precheck(json);
  check('导出能被预检', pre.ok && pre.events === 2, JSON.stringify(pre));
  bw.Store.add({ title: '临时', date: '2026-08-08' });
  bw.Store.save();
  check('导入前 3 条', bw.Store.events().length === 3);
  bw.Store.importJSON(json);
  check('导入后回到 2 条', bw.Store.events().length === 2, bw.Store.events().length);
  check('导入后分片数量一致', Object.keys(bw.localStorage).filter((k) => k.indexOf('moe_ev_') === 0 && k.indexOf('_bak') < 0).length === 2);

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  const bad = a.errs.concat(b.errs);
  if (bad.length) console.log('运行时错误：' + bad.slice(0, 3).join(' | '));
  b.dom.window.close();
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error('测试异常', e); process.exit(2); });
