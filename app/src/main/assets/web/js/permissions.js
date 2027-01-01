/* 权限与后台保活引导：通知、精确闹钟、电池优化、自启动 */
(function (w) {
  'use strict';

  var UI = w.UI, Native2 = w.Native2, Store = w.Store;
  var $ = UI.$, esc = UI.esc, icon = UI.icon;

  function rowsHTML() {
    var notify = Native2.canNotify();
    var exact = Native2.canExactAlarm();
    var battery = Native2.isBatteryOptIgnored ? !!Native2.isBatteryOptIgnored() : true;
    var list = [
      {
        key: 'notify', icon: 'bell', title: '通知权限',
        desc: '没有它，提醒到点也不会弹出来',
        ok: notify, action: '去开启', cls: 'btn-blue'
      },
      {
        key: 'exact', icon: 'bell', title: '精确闹钟',
        desc: 'Android 12+ 需要单独授权，否则提醒可能晚几分钟',
        ok: exact, action: '去授权', cls: 'btn-blue'
      },
      {
        key: 'battery', icon: 'cloud', title: '电池优化白名单',
        desc: '加入白名单后，息屏和夜里也不会漏提醒',
        ok: battery, action: '去设置', cls: 'btn-blue'
      },
      {
        key: 'auto', icon: 'refresh', title: '允许自启动',
        desc: '小米 / 华为 / OPPO 等机型建议手动允许，重启后提醒才自动恢复',
        ok: null, action: '去设置', cls: 'btn-ghost'
      }
    ];
    return list.map(function (r) {
      var state = r.ok === true ? '已开启' : (r.ok === false ? '未开启' : '建议检查');
      var dot = r.ok === true ? 'ok' : (r.ok === false ? 'warn' : 'tip');
      return '<div class="perm-row" data-key="' + r.key + '">' +
        '<div class="perm-ico">' + icon(r.icon, 18) + '</div>' +
        '<div class="grow"><div class="perm-t">' + esc(r.title) +
        '<span class="perm-dot ' + dot + '">' + state + '</span></div>' +
        '<div class="perm-d">' + esc(r.desc) + '</div></div>' +
        '<button class="btn btn-sm ' + r.cls + '" data-act="' + r.key + '">' + r.action + '</button>' +
        '</div>';
    }).join('');
  }

  function onAction(key) {
    if (key === 'notify') {
      if (Native2.canNotify()) { Native2.openNotifySettings(); return; }
      var requested = Native2.requestNotify();
      if (!requested) Native2.openNotifySettings();
      setTimeout(refreshAll, 800);
    } else if (key === 'exact') {
      Native2.openExactAlarmSettings();
    } else if (key === 'battery') {
      if (Native2.requestIgnoreBattery) Native2.requestIgnoreBattery();
      else Native2.openAppSettings();
    } else if (key === 'auto') {
      if (Native2.openAutoStart) Native2.openAutoStart();
      else Native2.openAppSettings();
    }
  }

  var screenEl = null;
  function refreshAll() {
    if (!screenEl || screenEl.__closed || !screenEl.parentNode) return;
    var box = screenEl.querySelector('#permRows');
    if (box) box.innerHTML = rowsHTML();
    bind(screenEl);
  }

  function bind(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-act]'), function (b) {
      b.onclick = function () { onAction(b.getAttribute('data-act')); };
    });
  }

  function open() {
    var st = Store.settings();
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="permBack">' + icon('back', 20) + '</button>' +
      '<div class="title">权限与保活</div></div>' +
      '<div style="padding:0 16px calc(24px + var(--safe-b))">' +
      '<div class="perm-hero">' +
      '<div class="perm-hero-emoji heartbeat">🔔</div>' +
      '<div class="perm-hero-t">让提醒准时到达</div>' +
      '<div class="perm-hero-d">安卓为了省电会限制后台，开好下面几项就不会漏</div>' +
      '</div>' +
      '<div class="setting-group" id="permRows">' + rowsHTML() + '</div>' +
      '<div class="perm-tip">' +
      '<div class="t">为什么还是会晚一点？</div>' +
      '<div class="d">系统在息屏深睡（Doze）时会把闹钟合并延后。App 已经做了三重兜底：精确闹钟唤醒、每 15 分钟校验一次、每次打开 App 补发漏掉的提醒。开启上面的权限后基本不会漏。</div>' +
      '</div>' +
      '<div class="perm-tip">' +
      '<div class="t">通知被折叠了？</div>' +
      '<div class="d">在系统设置里把「溯流光」的通知设为「重要 / 允许打扰」，并把通知样式改成「横幅」，提醒会直接弹出来。</div>' +
      '</div>' +
      '</div>';

    var root = UI.openScreen(html, function (s) {
      $('#permBack', s).onclick = function () { UI.closeScreen(s); };
      bind(s);
    }, {
      close: function (s) { if (screenEl === s) screenEl = null; }
    });
    screenEl = root;
  }

  w.Permissions = { open: open, refresh: refreshAll };
})(window);
