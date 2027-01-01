/* 应用入口：主题、Tab 切换、返回栈、启动锁屏、通知跳转 */
(function (w) {
  'use strict';

  var UI = w.UI, Store = w.Store, Native2 = w.Native2;
  var $ = UI.$, $$ = UI.$$, icon = UI.icon;

  var App = { tab: 'home' };
  w.App = App;

  var dirty = { home: true, category: true, calendar: true, me: true };
  var widgetPushTimer = 0;
  var lockEl = null;
  var lockInput = '';
  var lockPwd = '';

  function applyPrefs() {
    var st = Store.settings();
    var html = document.documentElement;
    var theme = st.theme || 'light';
    if (theme === 'auto') {
      theme = (w.matchMedia && w.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    html.setAttribute('data-theme', theme);
    html.setAttribute('data-font', st.font || 'round');
    html.setAttribute('data-size', st.fontSize || 'md');
    html.setAttribute('data-ui', st.ui === 'simple' ? 'simple' : 'story');
    html.classList.toggle('anim-off', !st.anim);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#181A1E' : '#FAF7F2');
    Native2.applyBars();
    var homeInner = $('#homeInner');
    if (w.Skin && homeInner && homeInner.childNodes.length) w.Skin.applyHome();
  }

  /* 每个 Tab 只在第一次画出来时播一次入场动效，播完就摘掉 .enter：
     之后局部刷新、切回来都不会重播，页面不会「重新刷新」一下。 */
  var entered = { home: false, category: false, calendar: false, me: false };

  function renderTab(name) {
    // 单个页面画挂了不该拖垮整个应用：把异常留住、给个提示，下次切回来重试
    try {
      if (name === 'home') w.Home.render();
      else if (name === 'category') w.Category.render();
      else if (name === 'calendar') w.CalendarView.render();
      else if (name === 'me') w.Me.render();
      dirty[name] = false;
      var page = $('#page-' + name);
      if (page && !entered[name]) {
        entered[name] = true;
        page.classList.add('enter');
        setTimeout(function () { page.classList.remove('enter'); }, 780);
      }
    } catch (e) {
      dirty[name] = true;
      reportCrash('render:' + name + ' ' + (e && e.message ? e.message : e));
      UI.toast('这个页面没画完整，切回来会再试一次');
    }
  }

  function switchTab(name) {
    if (!name) return;
    // 先把要显示的内容画好（这时页面还藏着），再换 active：
    // 避免「先露出旧内容、下一帧才补上新内容」的那一下闪
    if (dirty[name]) renderTab(name);
    App.tab = name;
    $$('.page').forEach(function (p) {
      p.classList.toggle('active', p.id === 'page-' + name);
    });
    $$('.tab').forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.classList.toggle('active', on);
      // 读屏时能听出当前在第几个页面
      if (on) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });
    if (w.Home && w.Home.setVisible) w.Home.setVisible(name === 'home' && UI.screenCount() === 0);
    var fab = $('#fab');
    if (fab) fab.classList.toggle('hide', name !== 'home' || UI.screenCount() > 0);
    // 每个 Tab 记住自己滚到哪儿：切回来还是原来的位置，不会像重新打开一样跳回顶部
  }

  function refreshAll() {
    dirty.home = true; dirty.category = true; dirty.calendar = true; dirty.me = true;
    renderTab(App.tab);
    var fab = $('#fab');
    if (fab) fab.classList.toggle('hide', App.tab !== 'home' || UI.screenCount() > 0);
  }

  /* 二级页关掉时，底下那一页可能有改动还没画：趁它还被二级页盖着先补上，
     滑开的时候看到的就是新内容，不会「露出来才刷新」 */
  function renderIfDirty() {
    if (dirty[App.tab]) renderTab(App.tab);
  }

  function onBack() {
    if (lockEl) return; // 锁屏时不退出
    // 模态（z-index 80）盖在抽屉（60）之上，返回要先关最上面那层
    var modal = $('#modalMask');
    if (modal && modal.classList.contains('show')) { UI.closeModal(); return; }
    if (UI.isSheetOpen()) { UI.closeSheet(); return; }
    if (UI.screenCount() > 0) { UI.closeScreen(); return; }
    if (App.tab !== 'home') { switchTab('home'); return; }
    Native2.finish();
  }

  /* ---------- 启动锁屏 ---------- */
  function unlockDone() {
    if (!lockEl) return;
    var el = lockEl;
    lockEl = null;
    UI.closeScreen(el);
    UI.toast('已解锁');
    // 锁屏期间收到的通知跳转，解锁后再补上
    var next = pendingDeep;
    pendingDeep = null;
    if (next) setTimeout(next, 320);
  }

  function showLock() {
    var st = Store.settings();
    if (!st.lock || !st.lock.enabled || !st.lock.pwd) return;
    lockPwd = st.lock.pwd;
    lockInput = '';
    lockEl = UI.openScreen(
      '<div class="lock-overlay" style="position:fixed">' +
      '<div class="lock-emo">🔐</div>' +
      '<div class="lock-tip">输入密码进入溯流光</div>' +
      '<div class="dots" id="appDots"></div>' +
      '<div class="pinpad" id="appPad" style="margin-top:8px"></div>' +
      '<button class="lock-bio" id="appBio">用指纹 / 锁屏密码解锁</button>' +
      '</div>', function (root) {
        var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
        var pad = $('#appPad', root);
        pad.innerHTML = keys.map(function (k) {
          if (k === '') return '<button class="ghost" disabled></button>';
          if (k === 'del') return '<button class="ghost" data-k="del">删除</button>';
          return '<button data-k="' + k + '">' + k + '</button>';
        }).join('');
        function paint() {
          var n = Math.max(lockPwd.length, lockInput.length);
          var h = '';
          for (var i = 0; i < n; i++) h += '<i class="' + (i < lockInput.length ? 'on' : '') + '"></i>';
          $('#appDots', root).innerHTML = h;
        }
        paint();
        var bio = $('#appBio', root);
        if (bio) {
          if (Native2.canUnlock && Native2.canUnlock()) {
            bio.onclick = function () { Native2.unlock(); };
          } else {
            bio.style.display = 'none';
          }
        }
        pad.addEventListener('click', function (e) {
          var b = e.target.closest('button[data-k]');
          if (!b) return;
          var k = b.getAttribute('data-k');
          UI.haptic(10);
          if (k === 'del') { lockInput = lockInput.slice(0, -1); paint(); return; }
          if (lockInput.length >= 6) return;
          lockInput += k;
          paint();
          if (lockInput.length === lockPwd.length) {
            setTimeout(function () {
              if (lockInput === lockPwd) {
                unlockDone();
              } else {
                var dots = $('#appDots', root);
                if (dots) dots.classList.add('shake');
                UI.haptic(30);
                setTimeout(function () {
                  if (dots) dots.classList.remove('shake');
                  lockInput = '';
                  paint();
                }, 420);
              }
            }, 90);
          }
        });
      }
    );
  }

  /* ---------- 通知点击跳转 ---------- */
  var pendingDeep = null;

  /* 锁屏期间收到的通知 / 快捷方式跳转先存着，解锁后再执行，不能绕过密码直接进详情 */
  function afterLock(fn) {
    if (lockEl) { pendingDeep = fn; return; }
    fn();
  }

  w.__openEvent = function (id) {
    if (!id) return;
    afterLock(function () {
      var ev = Store.get(id);
      if (ev) {
        setTimeout(function () { w.Detail.open(id); }, 240);
        return;
      }
      if (w.Capsule && Store.capsule(id)) {
        setTimeout(function () { w.Capsule.openView(id); }, 240);
      }
    });
  };

  w.__onBack = onBack;

  /* 系统指纹 / 面容验证结果回调 */
  w.__onUnlock = function (ok) {
    if (ok) unlockDone();
    else UI.toast('没有验证通过，可以用密码进入');
  };

  /* ---------- 检查更新 ---------- */
  var manualCheck = false, autoRetry = 0;

  function fmtSize(n) {
    n = Number(n) || 0;
    if (n <= 0) return '';
    return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB';
  }

  /* ---------- 应用内下载更新包 ---------- */
  var dlTimer = null, retryApk = null;

  function stopPoll() {
    if (dlTimer) { clearInterval(dlTimer); dlTimer = null; }
  }

  function setProg(sheet, pct, text) {
    var box = sheet.querySelector('#upProg');
    var bar = sheet.querySelector('#upProgBar');
    var txt = sheet.querySelector('#upProgTxt');
    if (box) box.hidden = false;
    if (bar) bar.style.width = Math.max(3, Math.min(100, pct || 0)) + '%';
    if (txt) txt.textContent = text || '';
  }

  function goDownload(info, sheet, btn, fromResume) {
    var url = info.url || 'https://37rnn4ljbto3gh8kkjv.traesite.cn/';
    if (fromResume && Native2.canInstallApk && !Native2.canInstallApk()) {
      setProg(sheet, 0, '还未允许「安装未知应用」，准备好后点下方按钮重试');
      return;
    }
    var r = Native2.downloadApk ? Native2.downloadApk(url) : -1;
    if (r === 1) {
      retryApk = function (resume) { goDownload(info, sheet, btn, resume); };
      setProg(sheet, 0, '在接下来的设置里允许「安装未知应用」，返回后会自动继续');
      return;
    }
    if (r !== 0) {
      // 网页版或系统不支持时，回退到浏览器下载
      Native2.openUrl(url);
      return;
    }
    retryApk = null;
    if (btn) { btn.disabled = true; btn.textContent = '正在下载…'; }
    setProg(sheet, 0, '正在准备下载…');
    stopPoll();
    dlTimer = setInterval(function () {
      var st = Native2.apkStatus();
      if (!st) return;
      if (st.state === 0) {
        stopPoll();
        if (btn) { btn.disabled = false; btn.textContent = '重新下载'; }
        setProg(sheet, 0, '下载任务已失效，请点「重新下载」重试');
      } else if (st.state === 1) {
        setProg(sheet, st.percent || 0, '正在下载 ' + (st.percent || 0) + '%');
      } else if (st.state === 2) {
        stopPoll();
        setProg(sheet, 100, '下载完成，正在打开安装…');
        setTimeout(function () {
          if (!Native2.installApk()) UI.toast('到通知栏点一下「溯流光 新版本」也能安装');
        }, 320);
      } else if (st.state === 3) {
        stopPoll();
        setProg(sheet, 0, '下载失败，已改用浏览器下载');
        Native2.openUrl(url);
      }
    }, 700);
  }

  /* 从系统设置页回来时，继续刚才被打断的下载 */
  w.__onResume = function () {
    if (w.Permissions) w.Permissions.refresh();
    var fn = retryApk;
    retryApk = null;
    if (fn) fn(true);
  };

  function showUpdate(info, force) {
    var ver = String(info.versionName || info.versionCode);
    var notes = info.notes ? '<div class="up-notes">' + UI.esc(info.notes) + '</div>' : '';
    var size = fmtSize(info.size);
    var sub = force
      ? '这个版本包含必须更新的内容，更新后继续使用。'
      : '新版本已经准备好了，更新后就能用上最新的界面和修复。';
    UI.openSheet(
      '<div class="sheet-head"><span class="grabber"></span><span class="title">' +
      (force ? '需要更新' : '发现新版本') + '</span>' +
      '<button class="icon-btn plain" id="upClose"' + (force ? ' style="visibility:hidden"' : '') + '>' +
      UI.icon('close', 20) + '</button></div>' +
      '<div class="sheet-body">' +
      '<div class="up-card"><span class="up-emo">✨</span>' +
      '<div class="up-txt"><div class="up-ver">v' + UI.esc(ver) + '</div>' +
      '<div class="up-sub">' + sub + '</div>' +
      (size ? '<div class="up-size">安装包 ' + size + '</div>' : '') + '</div></div>' +
      notes +
      '<div class="up-prog" id="upProg" hidden><i id="upProgBar"></i></div>' +
      '<div class="up-prog-txt" id="upProgTxt"></div>' +
      (force ? '' : '<div class="up-tip">之后可以在「我的 → 检查更新」里手动查看。</div>') +
      '</div>' +
      '<div class="sheet-foot">' +
      (force ? '' : '<button class="btn btn-ghost" id="upLater">稍后再说</button>') +
      '<button class="btn btn-primary" id="upGo">' + UI.icon('download', 18) + '去下载</button>' +
      '</div>',
      function (sheet) {
        function close() { stopPoll(); retryApk = null; UI.closeSheet(); }
        var c = sheet.querySelector('#upClose'); if (c) c.onclick = close;
        var l = sheet.querySelector('#upLater'); if (l) l.onclick = close;
        var g = sheet.querySelector('#upGo');
        if (g) g.onclick = function () { goDownload(info, sheet, g); };
      },
      // 抽屉被遮罩点掉时也要停掉下载轮询，别对着已经移除的节点一直写
      function () { stopPoll(); retryApk = null; }
    );
  }

  w.__onUpdate = function (raw, err) {
    var info = null;
    try { info = raw ? JSON.parse(raw) : null; } catch (e) { info = null; }
    var local = Native2.buildCode ? Native2.buildCode() : 0;
    if (!info || !info.versionCode) {
      if (manualCheck) UI.toast(err ? '检查更新失败，请检查网络后重试' : '已经是最新版本');
      else if (err && autoRetry < 1) {
        // 后台自动检查失败时静默重试一次，不打扰用户
        autoRetry++;
        setTimeout(function () { try { Native2.checkUpdate(); } catch (e) { } }, 4000);
      }
      manualCheck = false;
      return;
    }
    var remote = Number(info.versionCode) || 0;
    var force = Number(info.minCode) > local;
    var prompted = Number(Store.settings().lastPrompt) || 0;

    if (remote > local) {
      if (force) {
        // 强制更新不看「是否提醒过」，每次打开都提示
        showUpdate(info, true);
      } else if (manualCheck) {
        showUpdate(info, false);
      } else if (prompted !== remote) {
        // 同一版本自动提醒一次就够，避免每次启动都弹
        Store.setSetting('lastPrompt', remote);
        showUpdate(info, false);
      }
    } else if (manualCheck) {
      UI.toast('已经是最新版本 v' + String(info.versionName || local));
    }
    manualCheck = false;
  };

  w.__checkUpdate = function () {
    manualCheck = true;
    if (!Native2.checkUpdate()) {
      manualCheck = false;
      UI.toast('网页版会自动保持最新');
    }
  };

  /* 桌面图标长按快捷方式 */
  w.__shortcut = function (name) {
    afterLock(function () {
      setTimeout(function () {
        if (name === 'new') {
          if (w.Editor) w.Editor.open(null);
        } else if (name === 'search') {
          if (w.Search) w.Search.open();
        } else if (name === 'capsule') {
          if (w.Capsule) w.Capsule.openList();
        }
      }, 240);
    });
  };

  w.__onNotifyPermission = function (ok) {
    if (w.Permissions) w.Permissions.refresh();
    UI.toast(ok ? '通知权限已开启' : '未开启通知权限');
  };

  /* ---------- 首次运行提示 ---------- */
  function firstRunTips() {
    var st = Store.settings();
    if (!st.firstRun) return;
    Store.setSetting('firstRun', false);
    setTimeout(function () {
      UI.confirm({
        title: '欢迎使用溯流光',
        html: '已经放了几个示例日子，可以随意修改或删除。<br><br>所有数据只存在这台手机里。',
        ok: '开始使用', cancel: '知道了'
      });
    }, 700);
  }

  /* ---------- 启动 ---------- */
  function init() {
    applyPrefs();
    // 只渲染首屏，其余 Tab 切过去时再画（dirty 初始为 true）
    renderTab('home');
    switchTab('home');

    // 每次打开检查更新
    setTimeout(function () {
      try { Native2.checkUpdate(); } catch (e) { }
    }, 1200);

    // 封面图存在 IndexedDB 里，异步读完后补一次渲染
    if (w.ImgDB) {
      // 只读「现在还用着」的封面：换过图 / 删过日子的旧图不再进内存
      var wanted = [];
      Store.events().forEach(function (e) {
        if (e.cover && e.cover.value) wanted.push(e.cover.value);
      });
      var avatar = Store.settings().profile.avatar;
      if (avatar) wanted.push(avatar);
      w.ImgDB.preload(wanted, function (n) {
        // 一张都没读到就别再重绘一次：启动时多余的整页刷新看起来就是「闪一下」
        if (!n) return;
        dirty.home = true; dirty.category = true; dirty.calendar = true; dirty.me = true;
        renderTab(App.tab);
      });
    }

    $$('.tab').forEach(function (t) {
      t.addEventListener('click', function () {
        var name = t.getAttribute('data-tab');
        if (name === App.tab) {
          var page = $('#page-' + name);
          if (page) page.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        UI.haptic(6);
        switchTab(name);
      });
    });

    var fab = $('#fab');
    if (fab) fab.addEventListener('click', function () { Editor.open(null); });

    $('#sheetMask').addEventListener('click', function (e) {
      if (e.target.id === 'sheetMask') UI.closeSheet();
    });
    $('#modalMask').addEventListener('click', function (e) {
      if (e.target.id === 'modalMask') UI.closeModal();
    });

    w.addEventListener('store:change', function () {
      dirty.home = true; dirty.category = true; dirty.calendar = true; dirty.me = true;
      // 本地存储已经合并写入，小组件也合并：批量添加节日只跨一次原生桥
      if (widgetPushTimer) clearTimeout(widgetPushTimer);
      widgetPushTimer = setTimeout(function () {
        widgetPushTimer = 0;
        if (Native2.pushWidget) Native2.pushWidget();
      }, 220);
    });

    if (w.matchMedia) {
      var mq = w.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () {
        if (Store.settings().theme === 'auto') applyPrefs();
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }

    // 启动时重排提醒（覆盖重装/重启场景）
    setTimeout(function () {
      Native2.syncAll();
      if (Native2.syncAllCapsules) Native2.syncAllCapsules();
      if (Native2.pushWidget) Native2.pushWidget();
    }, 900);

    // 溯流光：手指按下的地方散开一圈光
    var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var animOn = Store.settings().anim !== false;
    if (!reduce && animOn) {
      var lastTap = 0;
      document.addEventListener('pointerdown', function (e) {
        var now = Date.now();
        if (now - lastTap < 80) return;
        lastTap = now;
        var g = document.createElement('span');
        g.className = 'tap-glow';
        g.style.left = e.clientX + 'px';
        g.style.top = e.clientY + 'px';
        document.body.appendChild(g);
        setTimeout(function () {
          if (g.parentNode) g.parentNode.removeChild(g);
        }, 680);
      }, { passive: true });
    }

    // 滚动：光层轻微反向位移；同时暂停装饰动画、关掉毛玻璃，松手 260ms 后恢复。
    // is-scrolling 与「动画效果」开关无关：就算关掉动效，滚动时也不该继续做毛玻璃采样。
    var auraEl = document.getElementById('aura');
    var scrollY = 0, pending = false, idleTimer = 0;
    document.addEventListener('scroll', function (e) {
      var t = e.target;
      if (!t || !t.classList || !t.classList.contains('page') && !t.classList.contains('screen')) return;
      document.documentElement.classList.add('is-scrolling');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(function () {
        document.documentElement.classList.remove('is-scrolling');
      }, 260);
      if (!auraEl || reduce || !animOn || !t.classList.contains('page')) return;
      scrollY = t.scrollTop;
      if (pending) return;
      pending = true;
      w.requestAnimationFrame(function () {
        auraEl.style.transform = 'translate3d(0,' + (-scrollY * 0.05) + 'px,0)';
        pending = false;
      });
    }, true);

    // 退到后台（切走 / 锁屏）时暂停常驻动画，回来自然接上：省电，也不让后台空转抢帧
    document.addEventListener('visibilitychange', function () {
      var hidden = !!document.hidden;
      document.documentElement.classList.toggle('app-hidden', hidden);
      if (hidden) document.documentElement.classList.remove('is-scrolling');
    });

    if (Store.settings().lock.enabled) showLock();
    else firstRunTips();
  }

  /* ---------- 运行时兜底：出错不白屏，留一条线索在本地 ---------- */
  var crashNotified = false;
  function reportCrash(msg) {
    try {
      localStorage.setItem('moe_last_error', JSON.stringify({
        at: Date.now(),
        msg: String(msg || '').slice(0, 300),
        ua: navigator.userAgent
      }));
    } catch (e) { }
    if (crashNotified) return;
    crashNotified = true;
    UI.toast('这里出了点小状况，已经记下来了');
  }
  w.addEventListener('error', function (e) {
    if (e && e.message) reportCrash(e.message);
  });
  w.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    reportCrash(r && (r.message || r));
  });

  /* 原生在内存吃紧时（onTrimMemory / onLowMemory）会调这个：
     把内存里的图片 base64 和飘落画布放掉，数据本体还在 IndexedDB，下次用到再读回来 */
  w.__lowMem = function () {
    try { if (w.ImgDB && w.ImgDB.clearCache) w.ImgDB.clearCache(); } catch (e) { }
    try { if (w.Skin && w.Skin.release) w.Skin.release(); } catch (e) { }
  };

  App.switchTab = switchTab;
  App.refreshAll = refreshAll;
  App.renderIfDirty = renderIfDirty;
  App.applyPrefs = applyPrefs;
  App.onBack = onBack;

  /* 启动失败（数据损坏、某个模块没加载上）时不要停在白屏，给一个重新加载的出口 */
  function bootFailed(e) {
    try { reportCrash('init:' + (e && e.message ? e.message : e)); } catch (e2) { }
    if (document.querySelector('.boot-fail')) return;
    var box = document.createElement('div');
    box.className = 'boot-fail';
    box.innerHTML = '<div class="bf-emo">☁️</div>' +
      '<div class="bf-tip">启动时出了点小状况</div>' +
      '<button class="btn btn-primary" id="bfRetry">重新加载</button>';
    document.body.appendChild(box);
    var btn = document.getElementById('bfRetry');
    if (btn) btn.onclick = function () { location.reload(); };
  }

  function boot() {
    try { init(); } catch (e) { bootFailed(e); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
