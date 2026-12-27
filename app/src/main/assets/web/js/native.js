/* 原生桥 & 媒体工具（无原生环境时自动降级，方便浏览器调试） */
(function (w) {
  'use strict';

  var N = w.Native || null;

  function call(name, args) {
    if (!N || typeof N[name] !== 'function') return null;
    try { return N[name].apply(N, args || []); } catch (e) { return null; }
  }

  function isAndroid() { return !!N; }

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
    if (!isAndroid()) return;
    call('cancelReminder', [ev.id + '_']);
    if (!ev || ev.archived || !ev.reminders || !ev.reminders.on) return;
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

  /* 请求系统固定小组件；是否支持由当前桌面决定 */
  function pinWidget(style, eid) {
    if (!isAndroid() || typeof N.pinWidget !== 'function') {
      w.UI.toast('请在 Android App 中使用系统添加小组件功能');
      return false;
    }
    var styles = { minimal: 0, cute: 1, progress: 2, journal: 3, glass: 4, list: 5, liquid: 6, liquid_dark: 7 };
    var idx = Object.prototype.hasOwnProperty.call(styles, style) ? styles[style] : 5;
    pushWidget();
    var result;
    try { result = N.pinWidget(idx, eid || ''); }
    catch (e) { result = 2; }
    if (result === 0) {
      w.UI.toast('请在系统弹窗中确认添加，之后可回桌面长按移动位置');
      return true;
    }
    if (result === 1) {
      w.UI.toast('当前系统桌面不支持应用内添加，请从桌面小组件列表添加');
    } else {
      w.UI.toast('系统未能打开添加窗口，请检查桌面权限后重试');
    }
    return false;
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
        updatedAt: Date.now(),
        list: pick.slice(0, 40).map(packEvent)
      })]);
    } catch (e) { }
  }

  w.Native2 = {
    isAndroid: isAndroid,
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
