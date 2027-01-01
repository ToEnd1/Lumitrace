/* 基础工具：DOM、图标、提示、弹层、粒子 */
(function (w) {
  'use strict';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function el(html) {
    var d = document.createElement('div');
    d.innerHTML = String(html).trim();
    return d.firstChild;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- 图标（统一 24 线框风格） ---------- */
  var P = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M14.5 5 8 12l6.5 7"/>',
    right: '<path d="M9.5 5 16 12l-6.5 7"/>',
    down: '<path d="M5 9.5 12 16l7-6.5"/>',
    up: '<path d="M5 14.5 12 8l7 6.5"/>',
    search: '<circle cx="11" cy="11" r="6.6"/><path d="M16 16l4 4"/>',
    edit: '<path d="M4 20h4l10.5-10.5a2.4 2.4 0 0 0 0-3.4l-.6-.6a2.4 2.4 0 0 0-3.4 0L4 16v4z"/><path d="M13.6 6.4 17.6 10.4"/>',
    pin: '<path d="M9 3.6h6l-1.2 6.2 3.2 3.1H7l3.2-3.1z"/><path d="M12 13v7"/>',
    trash: '<path d="M4.6 6.6h14.8M9.4 6.6V4.4h5.2v2.2M6.6 6.6l.9 12.2a1.6 1.6 0 0 0 1.6 1.5h5.8a1.6 1.6 0 0 0 1.6-1.5l.9-12.2"/>',
    share: '<circle cx="17.6" cy="5.4" r="2.4"/><circle cx="6.4" cy="12" r="2.4"/><circle cx="17.6" cy="18.6" r="2.4"/><path d="M8.6 10.8 15.4 6.6M8.6 13.2l6.8 4.2"/>',
    lock: '<rect x="4.8" y="10.2" width="14.4" height="9.6" rx="2.8"/><path d="M8.2 10.2V7.6a3.8 3.8 0 0 1 7.6 0v2.6"/><circle cx="12" cy="15" r="1.2" fill="currentColor" stroke="none"/>',
    bell: '<path d="M6.4 10a5.6 5.6 0 0 1 11.2 0c0 4 1.6 5.4 1.6 5.4H4.8s1.6-1.4 1.6-5.4z"/><path d="M10 18.6a2.1 2.1 0 0 0 4 0"/>',
    archive: '<rect x="3.6" y="4.6" width="16.8" height="4.4" rx="1.8"/><path d="M5.4 9v9a1.6 1.6 0 0 0 1.6 1.6h10a1.6 1.6 0 0 0 1.6-1.6V9"/><path d="M9.8 13.2h4.4"/>',
    download: '<path d="M12 4.4v10.4"/><path d="M7.8 10.8 12 15l4.2-4.2"/><path d="M5 19.4h14"/>',
    upload: '<path d="M12 15.6V5.2"/><path d="M7.8 9.4 12 5.2l4.2 4.2"/><path d="M5 19.4h14"/>',
    calc: '<rect x="5" y="3.4" width="14" height="17.2" rx="3"/><path d="M8.4 7.6h7.2"/><path d="M8.8 12h.1M12 12h.1M15.2 12h.1M8.8 15.8h.1M12 15.8h.1M15.2 15.8h.1"/>',
    moon: '<path d="M20 14.4A8.4 8.4 0 0 1 9.6 4 8.6 8.6 0 1 0 20 14.4z"/>',
    font: '<path d="M5.4 19 11 5.6 16.6 19"/><path d="M7.6 14.6h6.8"/>',
    palette: '<path d="M12 3.6a8.4 8.4 0 1 0 0 16.8c1.4 0 2-1 1.4-2-.7-1.2.1-2.4 1.5-2.4h1.5a3.6 3.6 0 0 0 3.6-3.6c0-4.9-4-8.8-8-8.8z"/><circle cx="8.4" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="11.4" cy="7.4" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="8.8" r="1" fill="currentColor" stroke="none"/>',
    info: '<circle cx="12" cy="12" r="8.4"/><path d="M12 11v5.4"/><circle cx="12" cy="8" r=".9" fill="currentColor" stroke="none"/>',
    msg: '<path d="M20.4 12c0 4-3.8 7.2-8.4 7.2-1 0-2-.2-2.9-.5L4.4 20l1.2-3.6A6.9 6.9 0 0 1 3.6 12c0-4 3.8-7.2 8.4-7.2s8.4 3.2 8.4 7.2z"/>',
    check: '<path d="M5 12.6 9.6 17 19 7.4"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    camera: '<path d="M4.4 8.6h3.2l1.4-2.2h6l1.4 2.2h3.2a1.4 1.4 0 0 1 1.4 1.4v8a1.4 1.4 0 0 1-1.4 1.4H4.4A1.4 1.4 0 0 1 3 18V10a1.4 1.4 0 0 1 1.4-1.4z"/><circle cx="12" cy="13.8" r="3.1"/>',
    star: '<path d="M12 3.4l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.9l6.1-.9z"/>',
    heart: '<path d="M12 20s-7.6-4.6-7.6-9.4A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 7.6 3.2C19.6 15.4 12 20 12 20z"/>',
    cloud: '<path d="M7.6 18.4a4.4 4.4 0 0 1-.6-8.7 5.4 5.4 0 0 1 10.3-1.1 4 4 0 0 1 .7 7.9"/>',
    music: '<circle cx="7.4" cy="17.4" r="2.6"/><circle cx="17.4" cy="15.4" r="2.6"/><path d="M10 17.4V6.6l10-2v10.8"/>',
    more: '<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    refresh: '<path d="M20 11.4A8.2 8.2 0 0 0 6.2 6.6L4 8.8"/><path d="M4 4.6v4.2h4.2"/><path d="M4 12.6a8.2 8.2 0 0 0 13.8 4.8l2.2-2.2"/><path d="M20 19.4v-4.2h-4.2"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/>',
    sparkle: '<path d="M12 4l1.8 4.6L18.4 10l-4.6 1.4L12 16l-1.8-4.6L5.6 10l4.6-1.4z"/><path d="M17.6 15.4l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    tag: '<path d="M4.6 11.4V5.6a1 1 0 0 1 1-1h5.8L20 13.2a1.4 1.4 0 0 1 0 2l-4.8 4.8a1.4 1.4 0 0 1-2 0z"/><circle cx="8.6" cy="8.6" r="1.2" fill="currentColor" stroke="none"/>',
    sort: '<path d="M7 4.6v14.8M4 16.4l3 3 3-3"/><path d="M14 6h6M14 10.6h6M14 15.2h4"/>',
    calendar: '<rect x="4" y="5.6" width="16" height="14.4" rx="3"/><path d="M4 9.6h16M8.6 3.8v3.2M15.4 3.8v3.2"/>',
    mail: '<rect x="3.4" y="6.2" width="17.2" height="11.6" rx="2.8"/><path d="M4.4 7.6 12 13.2l7.6-5.6"/>',
    grid: '<rect x="4" y="4" width="6.6" height="6.6" rx="2"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="2"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="2"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="2"/>',
    list: '<path d="M4 6.6h16M4 12h16M4 17.4h10"/>',
    sliders: '<path d="M5 7.6h14M5 16.4h14"/><circle cx="9.4" cy="7.6" r="2.2" fill="var(--card)"/><circle cx="15" cy="16.4" r="2.2" fill="var(--card)"/>'
  };

  function icon(name, size, cls) {
    var p = P[name];
    if (!p) {
      // 名字写错时不要再渲染空 SVG（那会让按钮只剩文字、布局塌掉）
      try { console.warn('[icon] 未定义图标：' + name); } catch (e) { }
      p = '<circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/>';
    }
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) +
      '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true" focusable="false">' + p + '</svg>';
  }

  /* ---------- 提示 ---------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1900);
  }

  function haptic(ms) {
    try {
      if (w.Native && Native.vibrate) Native.vibrate(ms || 12);
      else if (navigator.vibrate) navigator.vibrate(ms || 12);
    } catch (e) { }
  }

  /* 半屏抽屉 / 弹窗只遮挡一部分：底层继续显示和计时，只暂停重装饰。
     这个类和全屏页的 covered 分开，不能看到弹层就把整页停掉。 */
  function syncPartialOverlay() {
    var modal = $('#modalMask');
    var on = isSheetOpen() || !!(modal && modal.classList.contains('show'));
    document.documentElement.classList.toggle('overlay-open', on);
  }

  /* ---------- 模态 ---------- */
  var modalCloser = null;
  function closeModal() {
    var m = $('#modalMask');
    m.classList.remove('show');
    // 淡出期间仍按半屏层处理，结束后再恢复底层重装饰
    setTimeout(syncPartialOverlay, 220);
    if (modalCloser) { var f = modalCloser; modalCloser = null; setTimeout(f, 220); }
  }
  function openModal(html, onClose) {
    var m = $('#modalMask');
    $('#modal').innerHTML = html;
    m.classList.add('show');
    syncPartialOverlay();
    if (modalCloser) modalCloser();
    modalCloser = onClose || null;
  }
  function confirmBox(opts) {
    return new Promise(function (resolve) {
      openModal(
        '<div class="m-title">' + esc(opts.title || '提示') + '</div>' +
        '<div class="m-text">' + (opts.html || esc(opts.text || '')) + '</div>' +
        '<div class="m-actions">' +
        '<button class="btn btn-ghost" id="mCancel">' + esc(opts.cancel || '取消') + '</button>' +
        '<button class="btn ' + (opts.danger ? 'btn-primary' : 'btn-blue') + '" id="mOk">' + esc(opts.ok || '确定') + '</button>' +
        '</div>',
        function () { resolve(false); }
      );
      $('#mCancel').onclick = function () { closeModal(); resolve(false); };
      $('#mOk').onclick = function () { closeModal(); resolve(true); };
    });
  }
  function inputBox(opts) {
    return new Promise(function (resolve) {
      openModal(
        '<div class="m-title">' + esc(opts.title || '') + '</div>' +
        '<div class="m-body"><input class="input" id="mInput" placeholder="' + esc(opts.placeholder || '') +
        '" value="' + esc(opts.value || '') + '" maxlength="' + (opts.maxlength || 30) + '"></div>' +
        '<div class="m-actions">' +
        '<button class="btn btn-ghost" id="mCancel">取消</button>' +
        '<button class="btn btn-primary" id="mOk">确定</button>' +
        '</div>',
        function () { resolve(null); }
      );
      var input = $('#mInput');
      setTimeout(function () { try { input.focus(); } catch (e) { } }, 120);
      $('#mCancel').onclick = function () { closeModal(); resolve(null); };
      $('#mOk').onclick = function () { var v = input.value.trim(); closeModal(); resolve(v); };
    });
  }

  /* ---------- 底部抽屉（部分遮挡） ---------- */
  var sheetActive = false;
  var sheetSeq = 0;
  var sheetMountTimer = 0;
  var sheetClearTimer = 0;
  var sheetOnClose = null;

  /* 让本次挂载 / 关闭回调失效。换抽屉时不闪旧内容，也不会让旧定时器挂到新抽屉上。 */
  function cleanupSheet() {
    sheetActive = false;
    sheetSeq++;
    if (sheetMountTimer) { clearTimeout(sheetMountTimer); sheetMountTimer = 0; }
    var fn = sheetOnClose;
    sheetOnClose = null;
    if (fn) { try { fn($('#sheet')); } catch (e) { } }
  }

  function openSheet(html, onMount, onClose) {
    var mask = $('#sheetMask');
    if (sheetActive || sheetMountTimer) cleanupSheet();
    if (sheetClearTimer) { clearTimeout(sheetClearTimer); sheetClearTimer = 0; }
    sheetActive = true;
    var id = sheetSeq;
    sheetOnClose = onClose || null;
    $('#sheet').innerHTML = html;
    // 先让浏览器算一遍「收起」状态，遮罩才会从底部滑上来；否则同一帧加 show 会直接闪出来
    void mask.offsetHeight;
    mask.classList.add('show');
    syncPartialOverlay();
    if (onMount) {
      sheetMountTimer = setTimeout(function () {
        sheetMountTimer = 0;
        if (!sheetActive || id !== sheetSeq) return;
        try { onMount($('#sheet')); } catch (e) {
          try {
            localStorage.setItem('moe_last_error', JSON.stringify({
              at: Date.now(), msg: 'sheet:' + (e && e.message ? e.message : e)
            }));
          } catch (e2) { }
          toast('这个面板没加载完整，关掉重试一次');
        }
      }, 60);
    }
  }

  function closeSheet() {
    var mask = $('#sheetMask');
    if (!sheetActive && !mask.classList.contains('show')) return;
    cleanupSheet();
    var id = sheetSeq;
    mask.classList.remove('show');
    // 滑出期间仍保持 overlay-open，避免底层重装饰抢着恢复造成掉帧
    sheetClearTimer = setTimeout(function () {
      sheetClearTimer = 0;
      syncPartialOverlay();
      // 若这期间开了新抽屉，不动新内容
      if (!sheetActive && id === sheetSeq) $('#sheet').innerHTML = '';
    }, 340);
  }
  function isSheetOpen() { return sheetActive; }

  /* ---------- 二级页面（全屏遮挡） ----------
     每个页面可以注册 pause / resume / close / dispose：
     · pause、resume：被另一张全屏页盖住或重新露出；
     · close：开始返回时停计时、清状态，画面仍保留用于滑出；
     · dispose：滑出结束后释放 Canvas、图片和 DOM。 */
  var stack = [];
  // CSS 滑入是 300ms，多留 20ms 等最后一帧合成完再隐藏底层
  var SCREEN_TRANSITION = 320;
  var SCREEN_DISPOSE = 340;

  function lifeCall(s, key) {
    var life = s && s.__life;
    if (!life || typeof life[key] !== 'function') return;
    try { life[key](s); } catch (e) {
      try {
        localStorage.setItem('moe_last_error', JSON.stringify({
          at: Date.now(), msg: 'lifecycle:' + key + ':' + (e && e.message ? e.message : e)
        }));
      } catch (e2) { }
    }
  }

  function pauseScreen(s) {
    if (!s || s.__closed || s.__paused || topScreen() === s) return;
    s.__pauseTimer = 0;
    s.__paused = true;
    s.classList.add('covered');
    lifeCall(s, 'pause');
  }

  function schedulePause(s) {
    if (!s || s.__closed || s.__paused || s.__pauseTimer) return;
    s.__pauseTimer = setTimeout(function () { pauseScreen(s); }, SCREEN_TRANSITION);
  }

  function resumeScreen(s) {
    if (!s || s.__closed) return;
    if (s.__pauseTimer) { clearTimeout(s.__pauseTimer); s.__pauseTimer = 0; }
    s.style.pointerEvents = '';
    if (!s.__paused) return;
    s.__paused = false;
    s.classList.remove('covered');
    lifeCall(s, 'resume');
  }

  function openScreen(html, onMount, lifecycle) {
    // 连点两下同一个入口会叠出两层一模一样的页面（两个秒表、两份监听），
    // 这里按「同一份 HTML + 刚打开不到 600ms」判重，直接复用已有那层
    var current = topScreen();
    if (current && current.__src === html && Date.now() - (current.__openedAt || 0) < 600) {
      return current;
    }
    var previous = topScreen();
    var s = el('<div class="screen">' + html + '</div>');
    s.__src = html;
    s.__openedAt = Date.now();
    s.__life = lifecycle || {};
    s.__closed = false;
    s.__paused = false;
    s.__pauseTimer = 0;
    $('#screens').appendChild(s);
    stack.push(s);
    syncTabbar();
    // 滑入期间底页仍可见但不可点；完全盖住后再暂停，避免半路背景突然消失
    if (previous) {
      previous.style.pointerEvents = 'none';
      schedulePause(previous);
    }
    // 挂载逻辑出错时不要把用户困在一个半死的页面里：提示一下，页面仍可返回
    if (onMount) {
      try { onMount(s); } catch (e) {
        try {
          localStorage.setItem('moe_last_error', JSON.stringify({
            at: Date.now(), msg: 'mount:' + (e && e.message ? e.message : e)
          }));
        } catch (e2) { }
        toast('这个页面打开得不完整，返回再试一次');
      }
    }
    // 强制算一次「还在屏幕外」的位置，再滑进来：不用等两帧，点下去就有反应
    void s.offsetWidth;
    s.classList.add('show');
    return s;
  }

  function closeScreen(s) {
    var target = s || topScreen();
    if (!target || target.__closed) return false;
    var wasTop = topScreen() === target;
    target.__closed = true;
    var idx = stack.indexOf(target);
    if (idx >= 0) stack.splice(idx, 1);
    if (target.__pauseTimer) { clearTimeout(target.__pauseTimer); target.__pauseTimer = 0; }
    // 返回前先恢复下一层，滑出过程中露出来的就是活的页面
    if (wasTop) resumeScreen(topScreen());
    syncTabbar();
    // 还有全屏页盖着时先不动主 Tab；最后一层关闭前再补画，避免多层返回重复渲染
    if (stack.length === 0 && w.App && w.App.renderIfDirty) {
      try { w.App.renderIfDirty(); } catch (e) { }
    }
    lifeCall(target, 'close');
    target.classList.remove('show');
    target.style.pointerEvents = 'none';
    setTimeout(function () {
      if (target.parentNode) target.parentNode.removeChild(target);
      lifeCall(target, 'dispose');
      target.innerHTML = '';
      target.__life = null;
      syncTabbar();
    }, SCREEN_DISPOSE);
    return true;
  }

  function closeAllScreens() {
    stack.slice().reverse().forEach(function (s) { closeScreen(s); });
  }
  function screenCount() { return stack.length; }
  function topScreen() { return stack[stack.length - 1] || null; }

  function syncTabbar() {
    var hide = stack.length > 0;
    document.documentElement.classList.toggle('has-screen', hide);
    var bar = $('#tabbar');
    var fab = $('#fab');
    if (bar) bar.classList.toggle('hide', hide);
    if (fab) fab.classList.toggle('hide', hide || !w.App || w.App.tab !== 'home');
    if (w.Home && w.Home.setVisible) {
      w.Home.setVisible(!hide && !!w.App && w.App.tab === 'home');
    }
  }

  /* ---------- 撒星粒子 ---------- */
  function starBurst(x, y) {
    if (document.documentElement.classList.contains('anim-off')) return;
    var chars = ['✦', '✧', '★', '♪', '♡', '☁', '✿'];
    for (var i = 0; i < 12; i++) {
      (function (i) {
        var s = document.createElement('span');
        s.className = 'star-burst';
        s.textContent = chars[Math.floor(Math.random() * chars.length)];
        var ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.6;
        var dist = 46 + Math.random() * 66;
        s.style.left = x + 'px';
        s.style.top = y + 'px';
        s.style.color = ['#FFB5A7', '#F9E79F', '#A8D8EA', '#B5EAD7', '#FF9AA2'][i % 5];
        s.style.setProperty('--tx', Math.cos(ang) * dist + 'px');
        s.style.setProperty('--ty', (Math.sin(ang) * dist - 34) + 'px');
        s.style.setProperty('--rot', (Math.random() * 540 - 270) + 'deg');
        document.body.appendChild(s);
        setTimeout(function () { s.remove(); }, 1000);
      })(i);
    }
  }

  /* ---------- 其它 ---------- */
  function animateNumber(node, to, dur) {
    if (!node) return;
    var from = parseInt(node.getAttribute('data-val') || '0', 10) || 0;
    node.setAttribute('data-val', to);
    if (from === to || document.documentElement.classList.contains('anim-off')) {
      node.textContent = to;
      return;
    }
    var start = Date.now();
    var d = dur || 620;
    function step() {
      var p = Math.min(1, (Date.now() - start) / d);
      var e = 1 - Math.pow(1 - p, 3);
      node.textContent = Math.round(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
      else { node.textContent = to; node.classList.add('num-bounce'); setTimeout(function () { node.classList.remove('num-bounce'); }, 460); }
    }
    requestAnimationFrame(step);
  }

  /* ---------- 平滑秒表（60fps 驱动，只在秒变化时改文本） ---------- */
  var CLOCK_UNITS = [
    { k: 'y', unit: '年' }, { k: 'm', unit: '月' }, { k: 'd', unit: '天' },
    { k: 'h', unit: '时', pad: true }, { k: 'mi', unit: '分', pad: true }, { k: 's', unit: '秒', pad: true }
  ];

  function clockMarkup() {
    var h = '<span class="clk">';
    for (var i = 0; i < CLOCK_UNITS.length; i++) {
      var u = CLOCK_UNITS[i];
      if (u.k === 's') {
        h += '<span class="clk-u clk-sec" data-u="s"><span class="clk-stack">' +
          '<b class="clk-prev"></b><b class="clk-cur">00</b></span><em>秒</em></span>';
      } else {
        h += '<span class="clk-u" data-u="' + u.k + '"><b>' + (u.pad ? '00' : '0') + '</b><em>' + u.unit + '</em></span>';
      }
    }
    return h + '<i class="clk-bar"><i class="clk-fill"></i></i></span>';
  }

  /* 整秒对齐驱动：进度条交给 CSS 动画匀速扫过，JS 每秒只改一次文本。
     以前这里用 requestAnimationFrame 逐帧写进度条，页面开着就一直占满主线程，
     现在没有任何「每帧都跑」的循环，滚动的帧率就稳了。 */
  function clockRun(el, target, onPast) {
    var t = target instanceof Date ? target.getTime() : new Date(target).getTime();
    var C = w.Calc;
    var anim = !document.documentElement.classList.contains('anim-off');
    var nodes = {}, texts = {};
    Array.prototype.forEach.call(el.querySelectorAll('[data-u]'), function (n) {
      nodes[n.getAttribute('data-u')] = n;
    });
    var prevB = el.querySelector('.clk-prev');
    var curB = el.querySelector('.clk-cur');
    var fill = el.querySelector('.clk-fill');
    var lastSText = null, timer = 0, stopped = false;
    var hiddenUnit = {};
    var pastNotified = t < Date.now();

    function rollSec(text) {
      if (lastSText === text || !curB) return;
      var prevText = lastSText;
      lastSText = text;
      curB.textContent = text;
      if (prevText === null || !anim || !prevB || !prevB.animate) return;
      prevB.textContent = prevText;
      try {
        prevB.animate([
          { opacity: 1, transform: 'translateY(0)' },
          { opacity: 0, transform: 'translateY(-0.46em)' }
        ], { duration: 240, easing: 'cubic-bezier(0.3, 0.85, 0.35, 1)' });
        curB.animate([
          { opacity: 0, transform: 'translateY(0.46em)' },
          { opacity: 1, transform: 'translateY(0)' }
        ], { duration: 240, easing: 'cubic-bezier(0.3, 0.85, 0.35, 1)' });
      } catch (e) { }
    }

    function paint(now) {
      var p = C.precise(new Date(t), now);
      for (var i = 0; i < CLOCK_UNITS.length; i++) {
        var u = CLOCK_UNITS[i], node = nodes[u.k];
        if (!node) continue;
        var v = p[u.k] || 0;
        // 只在状态真的变了才写 style，否则每秒都会触发一次整页样式重算
        var hide = (u.k === 'y' || u.k === 'm') && v === 0;
        if (hiddenUnit[u.k] !== hide) {
          hiddenUnit[u.k] = hide;
          node.style.display = hide ? 'none' : '';
        }
        if (hide) continue;
        var s = u.pad ? C.pad(v) : String(v);
        if (u.k === 's') { rollSec(s); continue; }
        if (texts[u.k] !== s) { node.querySelector('b').textContent = s; texts[u.k] = s; }
      }
      if (p.past && !pastNotified) {
        pastNotified = true;
        if (typeof onPast === 'function') onPast();
      }
    }

    /* 对齐到下一个整秒再刷新：既不累积漂移，也不会一秒里画好几次 */
    function nextDelay() { return 1000 - (Date.now() % 1000) + 8; }

    function tick() {
      if (stopped) return;
      if (!document.body.contains(el)) { stopped = true; return; }
      var scr = el.closest ? el.closest('.screen') : null;
      var page = el.closest ? el.closest('.page') : null;
      // 半屏抽屉不在这里：底层仍可见，秒表要继续。只有后台、非活动 Tab、
      // 被全屏页 covered / 正在关闭时才跳过绘制；计时器仍对齐，恢复后自然接上。
      var visible = !document.hidden &&
        !(scr && (scr.__closed || scr.classList.contains('covered'))) &&
        !(page && (!page.classList.contains('active') || (w.UI && w.UI.screenCount() > 0)));
      if (visible) paint(new Date());
      timer = setTimeout(tick, nextDelay());
    }

    paint(new Date());
    // 关掉动效时进度条不跑动画，直接给满格
    if (!anim && fill) fill.style.transform = 'scaleX(1)';
    timer = setTimeout(tick, nextDelay());

    return {
      stop: function () {
        stopped = true;
        if (timer) clearTimeout(timer);
        timer = 0;
      }
    };
  }

  w.Clock = { markup: clockMarkup, run: clockRun };

  w.UI = {
    $: $, $$: $$, el: el, esc: esc, icon: icon,
    toast: toast, haptic: haptic,
    openModal: openModal, closeModal: closeModal, confirm: confirmBox, inputBox: inputBox,
    openSheet: openSheet, closeSheet: closeSheet, isSheetOpen: isSheetOpen,
    openScreen: openScreen, closeScreen: closeScreen, closeAllScreens: closeAllScreens,
    screenCount: screenCount, topScreen: topScreen, syncTabbar: syncTabbar,
    starBurst: starBurst, animateNumber: animateNumber
  };
})(window);
