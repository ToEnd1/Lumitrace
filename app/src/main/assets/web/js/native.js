/* 原生桥 & 媒体工具（无原生环境时自动降级，方便浏览器调试） */
(function (w) {
  'use strict';

  var N = w.Native || null;

  function call(name, args) {
    if (!N || typeof N[name] !== 'function') return null;
    try { return N[name].apply(N, args || []); } catch (e) { return null; }
  }

  function isAndroid() { return !!N; }

  /* 应用内添加小组件是否可用：旧系统或桌面未实现固定接口时为 false */
  function canPinWidget() {
    if (!N || typeof N.canPinWidget !== 'function') return false;
    try { return !!N.canPinWidget(); } catch (e) { return false; }
  }

  /* 系统实际注册成功的样式序号；拿不到时返回空数组，表示按全部样式处理 */
  function installedStyles() {
    if (!N || typeof N.installedWidgetStyles !== 'function') return [];
    try {
      return String(N.installedWidgetStyles() || '').split(',')
        .filter(function (x) { return x !== ''; })
        .map(function (x) { return parseInt(x, 10); });
    } catch (e) { return []; }
  }

  /* 按桌面给出对应的添加入口说法，避免所有厂商都用小米的路径 */
  function launcherTip() {
    var pkg = '';
    try { pkg = N && N.launcherPackage ? String(N.launcherPackage()) : ''; } catch (e) { }
    if (/miui|xiaomi|hyperos|redmi|poco/i.test(pkg)) {
      return { name: '小米桌面', path: '桌面长按空白处 → 添加工具 → 小组件 → 溯流光' };
    }
    if (/huawei|honor|hihonor/i.test(pkg)) {
      return { name: '华为 / 荣耀桌面', path: '桌面长按空白处 → 窗口小工具 → 溯流光' };
    }
    if (/oppo|coloros|realme|oneplus|oplus/i.test(pkg)) {
      return { name: 'OPPO 桌面', path: '桌面长按空白处 → 插件 → 溯流光' };
    }
    if (/vivo|iqoo|bbk/i.test(pkg)) {
      return { name: 'vivo 桌面', path: '桌面长按空白处 → 原子组件 → 溯流光' };
    }
    if (/samsung|sec\.android/i.test(pkg)) {
      return { name: '三星桌面', path: '桌面长按空白处 → 小组件 → 溯流光' };
    }
    if (/pixel|google|launcher3|aosp|trebuchet|nova/i.test(pkg)) {
      return { name: '原生桌面', path: '桌面长按空白处 → 小组件 → 溯流光' };
    }
    return { name: '当前桌面', path: '桌面长按空白处 → 小组件 → 找到「溯流光」' };
  }

  function toast(msg) {
    if (!call('toast', [msg])) w.UI.toast(msg);
  }

  /* 状态栏与导航栏跟随主题 */
  function applyBars() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var bg = dark ? '#181A1E' : '#FAF7F2';
    call('setBars', [bg, !dark]);
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  /* 提醒时间用「日期 + 时刻」而不是绝对时间戳：出国/改时区后仍然是当地 09:00 */
  function wall(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  /* 提醒同步：先清理该事件的旧闹钟，再按提前天数逐个挂上 */
  function syncEvent(ev) {
    if (!isAndroid() || !ev) return;
    call('cancelReminder', [ev.id + '_']);
    if (ev.archived || !ev.reminders || !ev.reminders.on) return;
    var inf = w.Calc.info(ev);
    if (inf.isPast) return;
    var days = ev.reminders.days || [];
    var time = (ev.reminders.time || '09:00').split(':');
    var hh = parseInt(time[0], 10) || 9;
    var mm = parseInt(time[1], 10) || 0;
    var target = inf.target;
    days.forEach(function (d) {
      var when = new Date(target.getTime());
      when.setDate(when.getDate() - d);
      when.setHours(hh, mm, 0, 0);
      if (when.getTime() <= Date.now() + 30000) return;
      var body = d === 0
        ? '就是今天啦！'
        : '还有 ' + d + ' 天';
      call('scheduleReminder', [
        ev.id + '_' + d, wall(when),
        '溯流光 · ' + ev.title, body, ev.id
      ]);
    });
  }

  function syncAll() {
    if (!isAndroid()) return;
    var list = w.Store.events();
    list.forEach(function (ev) { syncEvent(ev); });
  }

  function clearEvent(ev) {
    if (!isAndroid()) return;
    call('cancelReminder', [ev.id + '_']);
  }

  /* 时间胶囊：解封当天 09:00 提醒一次 */
  function syncCapsule(cp) {
    if (!isAndroid() || !cp) return;
    call('cancelReminder', ['cap:' + cp.id]);
    if (cp.openedAt) return;
    var d = w.Calc.parseISO(cp.openAt);
    if (isNaN(d.getTime())) return;
    d.setHours(9, 0, 0, 0);
    if (d.getTime() <= Date.now() + 30000) return;
    call('scheduleReminder', [
      'cap:' + cp.id, wall(d),
      '时间胶囊 · ' + cp.title, '这封信可以开启啦', cp.id
    ]);
  }

  function clearCapsule(cp) {
    if (!isAndroid() || !cp) return;
    call('cancelReminder', ['cap:' + cp.id]);
  }

  function syncAllCapsules() {
    if (!isAndroid()) return;
    w.Store.capsules().forEach(syncCapsule);
  }

  function saveImage(dataUrl, name) {
    if (isAndroid()) { call('saveImage', [dataUrl, name || 'countdown']); return; }
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = (name || 'countdown') + '.png';
    a.click();
    w.UI.toast('已生成图片（浏览器预览模式）');
  }

  function shareImage(dataUrl, name) {
    if (isAndroid()) { call('shareImage', [dataUrl, name || 'countdown']); return; }
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = (name || 'countdown') + '.png';
    a.click();
    w.UI.toast('已生成图片（浏览器预览模式）');
  }

  function shareText(text) {
    if (isAndroid()) { call('shareText', [text]); return; }
    if (navigator.share) { navigator.share({ text: text }); return; }
    w.UI.toast('当前环境不支持分享');
  }

  function canNotify() {
    var r = call('canNotify');
    return r === null ? true : !!r;
  }
  function requestNotify() {
    var r = call('requestNotify');
    return r === true || r === 'true';
  }
  function canExactAlarm() {
    var r = call('canExactAlarm');
    return r === null ? true : !!r;
  }
  function openExactAlarmSettings() { call('openExactAlarmSettings'); }
  function openAppSettings() { call('openAppSettings'); }
  function openNotifySettings() { call('openNotifySettings'); }
  function isBatteryOptIgnored() {
    var r = call('isBatteryOptIgnored');
    return r === null ? true : !!r;
  }
  function requestIgnoreBattery() { call('requestIgnoreBattery'); }
  function openAutoStart() { call('openAutoStart'); }
  function finish() { call('finish'); }

  /* 版本与更新 */
  function versionName() {
    var s = call('version');
    return s ? String(s) : '';
  }

  function buildCode() {
    var n = call('buildCode');
    return n === null ? 0 : (parseInt(n, 10) || 0);
  }
  function checkUpdate() {
    if (!N || typeof N.checkUpdate !== 'function') return false;
    try { N.checkUpdate(); return true; } catch (e) { return false; }
  }
  function openUrl(url) {
    if (N && typeof N.openUrl === 'function') { call('openUrl', [url]); return; }
    try { w.open(url, '_blank'); } catch (e) { }
  }

  /* 应用内下载安装包：-1 不支持 / 0 已开始 / 1 需要「安装未知应用」授权 / 2 失败 */
  function downloadApk(url) {
    if (!N || typeof N.downloadApk !== 'function') return -1;
    try {
      var r = N.downloadApk(String(url || ''));
      return typeof r === 'number' ? r : (parseInt(r, 10) || 0);
    } catch (e) { return -1; }
  }
  function apkStatus() {
    if (!N || typeof N.apkStatus !== 'function') return null;
    try { return JSON.parse(String(N.apkStatus() || '')) || null; } catch (e) { return null; }
  }
  function installApk() {
    if (!N || typeof N.installApk !== 'function') return false;
    try { return !!N.installApk(); } catch (e) { return false; }
  }
  function canInstallApk() {
    if (!N || typeof N.canInstallApk !== 'function') return true;
    try { return !!N.canInstallApk(); } catch (e) { return false; }
  }

  /* 系统级指纹 / 面容 / 锁屏密码验证（KeyguardManager，不引 AndroidX） */
  function canUnlock() {
    var r = call('canUnlock');
    return r === null ? false : !!r;
  }
  function unlock() {
    var r = call('unlock');
    return r === null ? false : !!r;
  }

  /* 图片选择 + 压缩 */
  function pickImage(cb) {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0';
    document.body.appendChild(inp);
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) { inp.remove(); return; }
      var reader = new FileReader();
      reader.onload = function () {
        compress(reader.result, 1280, 0.82, function (url) {
          inp.remove();
          cb(url);
        });
      };
      reader.onerror = function () { inp.remove(); w.UI.toast('读取图片失败'); };
      reader.readAsDataURL(f);
    };
    inp.click();
    setTimeout(function () { if (inp.parentNode) inp.remove(); }, 120000);
  }

  function compress(dataUrl, maxSide, quality, cb) {
    var img = new Image();
    img.onload = function () {
      var ww = img.width, hh = img.height;
      var scale = Math.min(1, maxSide / Math.max(ww, hh));
      var cw = Math.round(ww * scale), ch = Math.round(hh * scale);
      var cv = document.createElement('canvas');
      cv.width = cw;
      cv.height = ch;
      cv.getContext('2d').drawImage(img, 0, 0, cw, ch);
      cb(cv.toDataURL('image/jpeg', quality || 0.82));
    };
    img.onerror = function () { cb(dataUrl); };
    img.src = dataUrl;
  }

  function pickJSON(cb) {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json,text/plain';
    inp.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0';
    document.body.appendChild(inp);
    inp.onchange = function () {
      var f = inp.files && inp.files[0];
      if (!f) { inp.remove(); return; }
      var reader = new FileReader();
      reader.onload = function () { inp.remove(); cb(String(reader.result || '')); };
      reader.onerror = function () { inp.remove(); w.UI.toast('读取文件失败'); };
      reader.readAsText(f);
    };
    inp.click();
    setTimeout(function () { if (inp.parentNode) inp.remove(); }, 120000);
  }

  /* 保存文本文件（备份 JSON）：优先原生下载目录 */
  function saveText(name, text) {
    if (isAndroid() && typeof N.saveTextFile === 'function') {
      call('saveTextFile', [name, 'application/json', text]);
      return;
    }
    var blob = new Blob([text], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    w.UI.toast('备份文件已导出');
  }

  /* 进度痕迹：下一个该做的子任务 */
  function nextSubtask(ev) {
    var list = (ev.subtasks || []).filter(function (t) { return t && !t.done && t.title; });
    if (!list.length) return '';
    var C = w.Calc;
    var today = C.today();
    var due = list.filter(function (t) { return t.due; });
    due.sort(function (a, b) { return a.due < b.due ? -1 : (a.due > b.due ? 1 : 0); });
    var pick = null;
    for (var i = 0; i < due.length; i++) {
      if (due[i].due >= C.toISO(today)) { pick = due[i]; break; }
    }
    if (!pick) pick = due.length ? due[due.length - 1] : list[0];
    var suffix = '';
    if (pick.due) {
      var n = C.daysBetween(today, C.parseISO(pick.due));
      suffix = n === 0 ? ' · 今天' : (n > 0 ? ' · 还有 ' + n + ' 天' : ' · 已过期');
    }
    return pick.title + suffix;
  }

  /* 这个日子在今年落在哪一天（重复日子取今年的发生日，纪念日取今年的周年） */
  function yearDate(ev) {
    var C = w.Calc;
    var y = new Date().getFullYear();
    var base = C.parseISO(ev.date);
    if (ev.repeat === 'year') return C.occurrence(ev, new Date(y, 0, 1));
    if (ev.mode === 'up') return C.addYears(base, y - base.getFullYear());
    if (ev.repeat === 'month' || ev.repeat === 'week' || ev.repeat === 'every_n') {
      return C.occurrence(ev, C.today());
    }
    return base;
  }

  function packEvent(ev) {
    var C = w.Calc;
    var inf = C.info(ev);
    var subs = ev.subtasks || [];
    var done = subs.filter(function (t) { return t && t.done; }).length;
    var lunarYear = ev.cal === 'lunar' && (ev.repeat || 'none') === 'year';
    var lunarTargets = [];
    if (lunarYear) {
      var cursor = C.today();
      for (var i = 0; i < 8; i++) {
        var occurrence = C.occurrence(ev, cursor);
        lunarTargets.push(C.toISO(occurrence));
        cursor = C.addDays(occurrence, 1);
      }
    }
    return {
      id: ev.id,
      title: ev.title,
      emoji: ev.emoji || '✨',
      label: inf.isToday ? '今天' : (inf.isPast ? '已经' : '还有'),
      days: inf.absDays,
      sub: C.fmtCN(inf.target) + ' ' + C.weekdayShort(inf.target),
      progress: Math.max(0, Math.min(100, Math.round(100 - inf.absDays / 365 * 100))),
      next: nextSubtask(ev),
      subDone: done,
      subTotal: subs.length,
      date: C.toISO(yearDate(ev)),
      base: ev.date,
      target: C.toISO(inf.target),
      repeat: lunarYear ? 'lunar_year' : (ev.repeat || 'none'),
      everyN: parseInt(ev.everyN, 10) || 1,
      lunarTargets: lunarTargets,
      type: ev.mode === 'up' ? 'up' : 'down'
    };
  }

  /* 请求系统固定小组件。系统接口返回 true 不代表真的放上桌面，
     主线程发起后回查组件数量，再由 __onPinResult 回传真实结果：
     0 已添加 / 1 桌面不支持 / 2 请求失败 / 3 没检测到 */
  var pinTimer = null;

  function pinWidget(style, eid) {
    if (!isAndroid() || typeof N.pinWidget !== 'function') {
      w.UI.toast('请在 Android App 中使用系统添加小组件功能');
      return false;
    }
    if (!canPinWidget()) {
      // 旧系统或桌面未实现固定接口：直接给手动路径，不发起无效请求
      showPinResult(typeof N.sdkInt === 'function' && N.sdkInt() < 26 ? 4 : 1, style, eid);
      return false;
    }
    var styles = { minimal: 0, cute: 1, progress: 2, journal: 3, glass: 4, list: 5, liquid: 6, liquid_dark: 7 };
    var idx = Object.prototype.hasOwnProperty.call(styles, style) ? styles[style] : 5;
    pushWidget();

    var settled = false;
    function settle(code) {
      if (settled) return;
      settled = true;
      if (pinTimer) { clearTimeout(pinTimer); pinTimer = null; }
      w.__onPinResult = null;
      showPinResult(code, style, eid);
    }

    w.__onPinResult = function (code) { settle(code); };
    w.UI.toast('正在请求系统添加…');
    try { N.pinWidget(idx, eid || ''); }
    catch (e) { settle(2); return false; }

    // 桌面无响应时也要给结论，不能一直转
    if (pinTimer) clearTimeout(pinTimer);
    pinTimer = setTimeout(function () { settle(3); }, 3200);
    return true;
  }

  function showPinResult(code, style, eid) {
    w.UI.openSheet(pinFallbackHTML(code), function (sheet) {
      var c1 = sheet.querySelector('#pinClose');
      if (c1) c1.onclick = w.UI.closeSheet;
      var c2 = sheet.querySelector('#pinClose2');
      if (c2) c2.onclick = w.UI.closeSheet;
      var again = sheet.querySelector('#pinRetry');
      if (again) again.onclick = function () {
        w.UI.closeSheet();
        setTimeout(function () { pinWidget(style, eid); }, 220);
      };
    });
  }

  function pinFallbackHTML(result) {
    var tip = launcherTip();
    var head, lead;
    if (result === 0) {
      head = '已经放到桌面了';
      lead = '如果桌面上没看到，可能在别的分页或需要左右滑动桌面；长按组件可以换日子或调整大小。';
    } else if (result === 4) {
      head = '系统版本较低，需要手动添加';
      lead = 'Android 8.0 以下没有「应用内固定组件」接口，按下面步骤从桌面添加即可。';
    } else if (result === 1) {
      head = tip.name + '不支持应用内添加';
      lead = '这个桌面没有实现系统的「固定组件」接口，按下面步骤从桌面添加即可。';
    } else if (result === 2) {
      head = '系统没能打开添加窗口';
      lead = '请求被系统拒绝了，通常是桌面实现不完整，按下面步骤手动添加。';
    } else {
      head = '没有检测到新组件';
      lead = '请求发出去了，但桌面没有响应，也没有新增组件。按下面步骤手动添加即可。';
    }
    var steps = result === 0
      ? '<div class="pin-steps">' +
        '<div class="pin-step"><i>1</i><span>回到桌面，看看是否已出现组件</span></div>' +
        '<div class="pin-step"><i>2</i><span>长按组件可换日子、改样式、调大小</span></div>' +
        '</div>'
      : '<div class="pin-steps">' +
        '<div class="pin-step"><i>1</i><span>当前桌面：' + w.UI.esc(tip.name) + '</span></div>' +
        '<div class="pin-step"><i>2</i><span>' + w.UI.esc(tip.path) + '</span></div>' +
        '<div class="pin-step"><i>3</i><span>拖到桌面后，长按组件可以选日子</span></div>' +
        '</div>';
    return '<div class="sheet-head"><span class="grabber"></span>' +
      '<span class="title">添加小组件</span>' +
      '<button class="icon-btn plain" id="pinClose">' + w.UI.icon('close', 20) + '</button></div>' +
      '<div class="sheet-body">' +
      '<div class="pin-lead' + (result === 0 ? ' ok' : '') + '"><b>' + head + '</b><p>' + lead + '</p></div>' +
      steps +
      '<div class="row" style="gap:10px;margin-top:16px">' +
      '<button class="btn btn-ghost grow" id="pinClose2">' + (result === 0 ? '好了' : '知道了') + '</button>' +
      (result === 0 ? '' : '<button class="btn btn-primary grow" id="pinRetry">再试一次</button>') +
      '</div>' +
      '</div>';
  }

  /* 把首页数据推给桌面小组件（含每个组件单独绑定的日子） */
  function pushWidget() {
    if (!isAndroid()) return;
    try {
      var S = w.Store, C = w.Calc;
      var active = C.sorted(S.events().filter(function (e) { return !e.archived; }));
      var pick = active.slice(0, 24);

      var bound = {};
      var raw = call('widgetBindings');
      if (raw) {
        try { bound = JSON.parse(String(raw)) || {}; } catch (e) { bound = {}; }
      }
      var seen = {};
      pick.forEach(function (e) { seen[e.id] = true; });
      Object.keys(bound).forEach(function (wid) {
        var eid = bound[wid];
        if (!eid || seen[eid]) return;
        var ev = S.get(eid);
        if (ev && !ev.archived) { pick.push(ev); seen[eid] = true; }
      });

      var cfg = S.settings().widget || {};
      call('setWidgetData', [JSON.stringify({
        style: cfg.style || 'minimal',
        breathe: cfg.breathe || 'light',
        // 新组件的默认显示项：没有被单独设置过的组件就用这三个值
        sub: cfg.sub !== false,
        chrono: cfg.chrono !== false,
        accent: parseInt(cfg.accent, 10) || 0,
        updatedAt: Date.now(),
        list: pick.slice(0, 40).map(packEvent)
      })]);
    } catch (e) { }
  }

  w.Native2 = {
    isAndroid: isAndroid,
    canPinWidget: canPinWidget,
    installedStyles: installedStyles,
    launcherTip: launcherTip,
    toast: toast,
    applyBars: applyBars,
    syncEvent: syncEvent,
    syncAll: syncAll,
    clearEvent: clearEvent,
    syncCapsule: syncCapsule,
    clearCapsule: clearCapsule,
    syncAllCapsules: syncAllCapsules,
    pushWidget: pushWidget,
    pinWidget: pinWidget,
    saveImage: saveImage,
    shareImage: shareImage,
    shareText: shareText,
    canNotify: canNotify,
    requestNotify: requestNotify,
    canExactAlarm: canExactAlarm,
    openExactAlarmSettings: openExactAlarmSettings,
    openAppSettings: openAppSettings,
    openNotifySettings: openNotifySettings,
    isBatteryOptIgnored: isBatteryOptIgnored,
    requestIgnoreBattery: requestIgnoreBattery,
    openAutoStart: openAutoStart,
    finish: finish,
    buildCode: buildCode,
    versionName: versionName,
    checkUpdate: checkUpdate,
    openUrl: openUrl,
    downloadApk: downloadApk,
    apkStatus: apkStatus,
    installApk: installApk,
    canInstallApk: canInstallApk,
    canUnlock: canUnlock,
    unlock: unlock,
    pickImage: pickImage,
    pickJSON: pickJSON,
    saveText: saveText,
    compress: compress
  };
})(window);
