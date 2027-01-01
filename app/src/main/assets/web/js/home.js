/* 首页：焦点卡 + 即将到来 / 已经过去 + 左滑操作 */
(function (w) {
  'use strict';

  var UI = w.UI, Calc = w.Calc, Store = w.Store, Native2 = w.Native2;
  var $ = UI.$, $$ = UI.$$, esc = UI.esc, icon = UI.icon;

  var openRow = null;
  var tickTimer = null;

  function tint(hex, amt) {
    var c = String(hex || '#A8D8EA').replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    var r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
    function mix(v) { return Math.round(v + (255 - v) * amt); }
    return 'rgb(' + mix(r) + ',' + mix(g) + ',' + mix(b) + ')';
  }

  function focusEvent() {
    var list = Store.events().filter(function (e) { return !e.archived; });
    if (!list.length) return null;
    var pinned = list.filter(function (e) { return e.pinned; });
    if (pinned.length) return Calc.sorted(pinned)[0];
    var sorted = Calc.sorted(list);
    var future = sorted.filter(function (e) { return !Calc.info(e).isPast; });
    return future.length ? future[0] : sorted[0];
  }

  function focusHTML(ev) {
    if (!ev) {
      return '<div class="focus-card no-ev" id="focusCard">' +
        '<div class="focus-plus">+</div>' +
        '<div class="focus-title">点右下角添加</div>' +
        '</div>';
    }
    var inf = Calc.info(ev);
    var cat = Store.catById(ev.cat);
    var lunar = Calc.lunarOf(inf.target);
    var card = ev.card || {};
    var styles = [];
    if (ev.color) {
      styles.push('background:linear-gradient(150deg,' + tint(ev.color, 0.78) + ',' + tint(ev.color, 0.28) + ')');
    }
    if (card.radius) styles.push('border-radius:' + card.radius + 'px');
    if (card.opacity && card.opacity < 1) styles.push('opacity:' + card.opacity);
    var bgStyle = styles.length ? ' style="' + styles.join(';') + '"' : '';
    var cls = 'focus-card ' + (ev.color ? '' : inf.urgency.cls);
    var dayLabel = inf.isToday ? '今天' : (inf.isPast ? '已经' : '还有');
    var sub = inf.isToday ? '就是今天 · ' + Calc.weekday(inf.target) : Calc.weekday(inf.target);
    var precise = Store.settings().preciseHome &&
      document.documentElement.getAttribute('data-ui') !== 'simple';

    var metaParts = [];
    if (card.meta !== false) metaParts.push(Calc.fmtCN(inf.target), sub);
    // 农历只在节日/节气时点一下，平时不占位
    if (card.lunar !== false && lunar.festival) metaParts.push(lunar.festival);
    var metaHTML = metaParts.length
      ? '<div class="focus-meta">' + esc(metaParts.join(' · ')) + '</div>' : '';
    var tagHTML = card.tag !== false
      ? '<span class="tag">' + esc(cat.emoji) + ' ' + esc(cat.name) + '</span>'
      : '<span class="tag ghost">' + esc(cat.emoji) + '</span>';

    var main = precise && !inf.isPast && !inf.isToday
      ? '<div class="focus-precise" id="focusPrecise">' + preciseMarkup(inf.target) + '</div>'
      : (inf.isToday
        ? '<div class="focus-days"><span class="focus-today">今天</span></div>'
        : '<div class="focus-days">' +
        '<span class="focus-lbl">' + dayLabel + '</span>' +
        '<span class="focus-num" id="focusNum" data-val="' + inf.absDays + '">' + inf.absDays + '</span>' +
        '<span class="focus-unit">天</span>' +
        '</div>');

    return '<div class="' + cls + '" id="focusCard" data-id="' + esc(ev.id) + '"' + bgStyle + '>' +
      '<div class="focus-top">' +
      tagHTML +
      '<span class="spacer"></span>' +
      '<button class="mode-btn" id="focusMode" title="' + (precise ? '只看天数' : '显示精确时间') + '" ' +
      'aria-label="' + (precise ? '只看天数' : '显示精确时间') + '">' +
      icon(precise ? 'sort' : 'sparkle', 14) + '</button>' +
      '</div>' +
      main +
      '<div class="focus-title"><span class="emo">' + esc(ev.emoji || '✨') + '</span>' +
      esc(ev.title) + (ev.locked ? ' ' + icon('lock', 14) : '') + '</div>' +
      metaHTML +
      (card.blessing !== false && ev.blessing ? '<div class="focus-blessing">“' + esc(ev.blessing) + '”</div>' : '') +
      '</div>';
  }

  function preciseMarkup() {
    return w.Clock.markup();
  }

  function todayTasks() {
    var out = [];
    Store.events().forEach(function (ev) {
      if (ev.archived) return;
      (ev.subtasks || []).forEach(function (t) {
        if (t.done) return;
        var n = t.due ? Calc.daysBetween(Calc.today(), Calc.parseISO(t.due)) : 9999;
        out.push({ ev: ev, t: t, n: n });
      });
    });
    out.sort(function (a, b) { return a.n - b.n; });
    return out;
  }

  function todayCard() {
    var all = todayTasks();
    if (!all.length) return '';
    var list = all.slice(0, 3);
    var rows = list.map(function (x) {
      var tag = x.n === 9999 ? '' : (x.n < 0 ? '逾期 ' + (-x.n) + ' 天' : (x.n === 0 ? '今天' : '还有 ' + x.n + ' 天'));
      return '<div class="tc-row" data-ev="' + esc(x.ev.id) + '" data-sub="' + esc(x.t.id) + '">' +
        '<button class="tc-check" aria-label="完成"></button>' +
        '<div class="grow"><div class="tc-t">' + esc(x.t.title) + '</div>' +
        '<div class="tc-d">' + esc(x.ev.emoji || '✨') + ' ' + esc(x.ev.title) +
        (tag ? ' · ' + tag : '') + '</div></div>' +
        '</div>';
    }).join('');
    return '<div class="today-card" id="todayTasks">' +
      '<div class="tc-head"><span>待办</span><span class="tc-n">' + all.length + '</span></div>' + rows + '</div>';
  }

  function rowHTML(ev) {
    var inf = Calc.info(ev);
    var cat = Store.catById(ev.cat);
    var dcls = ev.color ? '' : inf.urgency.dcls;
    var colorStyle = ev.color ? ' style="color:' + esc(ev.color) + '"' : '';
    var lunar = Calc.lunarOf(inf.target);
    var meta = Calc.fmtCNShort(inf.target) +
      (lunar.festival ? ' · ' + lunar.festival : '');
    var numHTML = inf.isToday
      ? '<span class="n" style="font-size:1.02rem">今天</span>'
      : '<span class="n">' + inf.absDays + '</span><span class="u">天</span>';

    return '<div class="swipe-wrap" data-id="' + esc(ev.id) + '">' +
      '<div class="swipe-actions">' +
      '<button class="act-edit" data-act="edit">' + icon('edit', 18) + '<span>编辑</span></button>' +
      '<button class="act-pin" data-act="pin">' + icon('pin', 18) + '<span>' + (ev.pinned ? '取消置顶' : '置顶') + '</span></button>' +
      '<button class="act-del" data-act="del">' + icon('trash', 18) + '<span>删除</span></button>' +
      '</div>' +
      '<div class="event-row">' +
      '<div class="bubble" style="background:' + tint(cat.color, 0.72) + '">' + esc(ev.emoji || cat.emoji) + '</div>' +
      '<div class="info">' +
      '<div class="name"><span class="t">' + esc(ev.title) + '</span>' +
      (ev.pinned ? '<span class="pin-ico">' + icon('pin', 13) + '</span>' : '') +
      (ev.locked ? '<span class="pin-ico" style="color:var(--ink-3)">' + icon('lock', 13) + '</span>' : '') +
      '</div>' +
      '<div class="meta">' + meta + '</div>' +
      '</div>' +
      '<div class="days ' + dcls + '"' + colorStyle + '>' +
      numHTML +
      '</div>' +
      '</div>' +
      '</div>';
  }

  function groupHTML(title, list, key, emptyText) {
    var body = list.length
      ? '<div class="group-body">' + list.map(rowHTML).join('') + '</div>'
      : '<div class="group-body"><div class="empty"><div class="txt">' + emptyText + '</div></div></div>';
    return '<div class="group" data-group="' + key + '">' +
      '<div class="group-title">' +
      '<span>' + title + '</span>' +
      '<span class="pill">' + list.length + '</span>' +
      '</div>' + body + '</div>';
  }

  /* 一年的进度条 */
  function yearStats() {
    var now = new Date();
    var start = new Date(now.getFullYear(), 0, 1);
    var end = new Date(now.getFullYear() + 1, 0, 1);
    var total = Math.round((end - start) / 86400000);
    var passed = Math.floor((now - start) / 86400000) + 1;
    var ratio = (now - start) / (end - start);
    return {
      year: now.getFullYear(), total: total, passed: passed,
      left: total - passed,
      pct: Math.min(100, Math.max(0, ratio * 100)),
      restPct: Math.min(100, Math.max(0, 100 - ratio * 100)),
      elapsedMs: now - start
    };
  }

  var yearTimer = null;

  function stopYearTimer() {
    if (yearTimer) { clearInterval(yearTimer); yearTimer = null; }
  }

  function openYear() {
    UI.openSheet(
      '<div class="sheet-head"><span class="grabber"></span><span class="title">' + yearStats().year + ' 年进度</span>' +
      '<button class="icon-btn plain" id="ydClose">' + icon('close', 20) + '</button></div>' +
      '<div class="sheet-body">' +
      '<div class="yd-main">' +
      '<div class="yd-num" id="ydPct">–</div>' +
      '<div class="yd-unit">% 已经走过</div>' +
      '</div>' +
      '<div class="yd-grid">' +
      '<div class="yd-cell"><div class="yd-k">第几天</div><div class="yd-v" id="ydDay">–</div></div>' +
      '<div class="yd-cell"><div class="yd-k">剩余天数</div><div class="yd-v" id="ydLeft">–</div></div>' +
      '<div class="yd-cell"><div class="yd-k">已过时间</div><div class="yd-v" id="ydElapsed">–</div></div>' +
      '<div class="yd-cell"><div class="yd-k">还剩</div><div class="yd-v" id="ydRest">–</div></div>' +
      '</div>' +
      '<div class="yd-track"><i id="ydFill"></i></div>' +
      '<div class="yd-note" id="ydNote"></div>' +
      '</div>',
      function (sheet) {
        $('#ydClose', sheet).onclick = function () { stopYearTimer(); UI.closeSheet(); };
        var paint = function () {
          // 点遮罩关掉抽屉时不会走关闭按钮，这里兜一下，别让每秒刷新一直跑
          if (!UI.isSheetOpen()) { stopYearTimer(); return; }
          var node = document.getElementById('ydPct');
          if (!node) { stopYearTimer(); return; }
          var s = yearStats();
          node.textContent = s.pct.toFixed(8);
          var d = document.getElementById('ydDay');
          var l = document.getElementById('ydLeft');
          var e = document.getElementById('ydElapsed');
          var r = document.getElementById('ydRest');
          var f = document.getElementById('ydFill');
          var n = document.getElementById('ydNote');
          if (d) d.textContent = s.passed + ' 天';
          if (l) l.textContent = s.left + ' 天';
          if (e) e.textContent = Math.floor(s.elapsedMs / 3600000) + ' 小时';
          if (r) r.textContent = s.restPct.toFixed(2) + '%';
          if (f) f.style.width = s.pct.toFixed(3) + '%';
          if (n) n.textContent = s.total + ' 天的 ' + s.year + ' 年 · 百分比精确到小数点后 8 位，每秒刷新';
        };
        paint();
        stopYearTimer();
        yearTimer = setInterval(paint, 1000);
      },
      stopYearTimer
    );
  }

  /* ---------- 渲染 ----------
     以前每次数据变化都重建 #homeInner 的整棵 DOM：几百个节点一起换掉，
     入场动画、卡片数字动画全部重播，看起来就是「整页闪一下」。
     现在按区域比对 HTML，只替换真正变了的那一块，其余节点原地不动。 */
  var SEC = ['head', 'focus', 'today', 'up', 'past'];
  var secHTML = { head: '', focus: '', today: '', up: '', past: '' };
  var secBuilt = false;

  function ensureSections(wrap) {
    if (secBuilt) return;
    secBuilt = true;
    SEC.forEach(function (k) {
      var node = document.createElement('div');
      node.className = 'h-sec';
      node.setAttribute('data-sec', k);
      wrap.appendChild(node);
    });
  }

  function render() {
    var wrap = $('#homeInner');
    if (!wrap) return;
    ensureSections(wrap);
    var list = Store.events().filter(function (e) { return !e.archived; });
    var sorted = Calc.sorted(list);
    var upcoming = sorted.filter(function (e) { return !Calc.info(e).isPast; });
    var past = sorted.filter(function (e) { return Calc.info(e).isPast; });
    var focus = focusEvent();
    var t = new Date();
    var lunar = Calc.lunarOf(t);
    var capsuleDue = w.Capsule ? w.Capsule.dueCount() : 0;

    var html = {
      head: '<div class="page-head">' +
        '<div>' +
        '<div class="hello">' + Calc.fmtCN(t) + '</div>' +
        '<div class="sub-line"><span class="sub">' + Calc.weekday(t) + ' · 农历' + esc(lunar.text) + '</span></div>' +
        '</div>' +
        '<div class="head-actions">' +
        '<button class="capsule-nav" id="homeCapsule" aria-label="时间胶囊">' + icon('mail', 19) +
        (capsuleDue ? '<b>' + capsuleDue + '</b>' : '') + '</button>' +
        '<button class="icon-btn plain" id="homeSearch" aria-label="搜索">' + icon('search', 20) + '</button>' +
        '</div>' +
        '</div>',
      focus: focusHTML(focus),
      today: todayCard(),
      up: groupHTML('即将到来', upcoming.slice(0, shownUp), 'upcoming', '暂无') +
        (upcoming.length > shownUp ? moreHTML('up', upcoming.length - shownUp) : ''),
      past: groupHTML('已经过去', past.slice(0, shownPast), 'past', '暂无') +
        (past.length > shownPast ? moreHTML('past', past.length - shownPast) : '')
    };

    var changed = false;
    for (var i = 0; i < SEC.length; i++) {
      var k = SEC[i];
      if (secHTML[k] === html[k]) continue;
      var node = wrap.querySelector('[data-sec="' + k + '"]');
      if (!node) continue;
      node.innerHTML = html[k];
      secHTML[k] = html[k];
      changed = true;
    }

    // 被换掉的那一行如果正滑开着，句柄要放掉，别指向已经从文档里移除的节点
    if (openRow && !document.body.contains(openRow)) openRow = null;
    bindRows();
    if (changed && w.Skin) w.Skin.applyHome();
    // 主卡片没变时就别重启秒表：否则每次局部刷新都会把计时重置一下
    if (changed || !tickTimer) startTick();
  }

  function startTick() {
    if (tickTimer) { tickTimer.stop(); tickTimer = null; }
    var page = document.querySelector('#page-home');
    if (page && !page.classList.contains('active')) return;
    var box = $('#focusPrecise');
    var card = $('#focusCard');
    if (!box || !card) return;
    var ev = Store.get(card.getAttribute('data-id'));
    if (!ev) return;
    var inf = Calc.info(ev);
    if (inf.isPast || inf.isToday) return;
    tickTimer = w.Clock.run(box, inf.target, function () { render(); });
  }

  function setVisible(v) {
    if (!v) {
      if (tickTimer) { tickTimer.stop(); tickTimer = null; }
      stopYearTimer();
    } else if (!tickTimer) {
      startTick();
    }
  }

  /* ---------- 交互 ---------- */
  function closeOpenRow() {
    if (openRow) {
      openRow.classList.remove('open');
      var r = openRow.querySelector('.event-row');
      if (r) { r.style.transform = 'translateX(0)'; }
      openRow = null;
    }
  }

  function bindSwipe(wrapEl) {
    var row = wrapEl.querySelector('.event-row');
    if (!row) return;
    var MAX = 198;
    var startX = 0, startY = 0, baseX = 0, curX = 0, active = false, locked = null, moved = false;

    row.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      baseX = wrapEl.classList.contains('open') ? -MAX : 0;
      curX = baseX;
      active = true; locked = null; moved = false;
      row.classList.add('dragging');
      wrapEl.classList.add('dragging');
    }, { passive: true });

    row.addEventListener('touchmove', function (e) {
      if (!active) return;
      var dx = e.touches[0].clientX - startX;
      var dy = e.touches[0].clientY - startY;
      if (locked === null) {
        if (Math.abs(dx) > 7 || Math.abs(dy) > 7) locked = Math.abs(dx) > Math.abs(dy);
        else return;
      }
      if (!locked) return;
      if (Math.abs(dx) > 4) {
        moved = true;
        if (e.cancelable) e.preventDefault();
      }
      curX = Math.max(-MAX, Math.min(0, baseX + dx));
      row.style.transform = 'translateX(' + curX + 'px)';
    }, { passive: false });

    row.addEventListener('touchend', function () {
      if (!active) return;
      active = false;
      row.classList.remove('dragging');
      wrapEl.classList.remove('dragging');
      if (!moved) return;
      if (curX < -MAX / 2.4) {
        closeOpenRow();
        wrapEl.classList.add('open');
        row.style.transform = 'translateX(' + (-MAX) + 'px)';
        openRow = wrapEl;
        UI.haptic(8);
      } else {
        wrapEl.classList.remove('open');
        row.style.transform = 'translateX(0)';
      }
    });

    row.addEventListener('touchcancel', function () {
      active = false;
      row.classList.remove('dragging');
      wrapEl.classList.remove('dragging');
      row.style.transform = wrapEl.classList.contains('open') ? 'translateX(' + (-MAX) + 'px)' : 'translateX(0)';
    });
  }

  var shownUp = 40;
  var shownPast = 40;

  function moreHTML(key, left) {
    return '<button class="load-more" data-more="' + key + '">再加载 ' + Math.min(40, left) +
      ' 个（还有 ' + left + ' 个）</button>';
  }

  /* ---------- 交互 ----------
     事件统一委托在 #homeInner 上：局部刷新换掉的只是子节点，监听不会丢，
     也不会因为每次重绘都 addEventListener 而叠出好几份。 */
  var delegated = false;

  function bindRows() {
    if (!delegated) {
      var wrap = $('#homeInner');
      if (!wrap) return;
      delegated = true;
      wrap.addEventListener('click', onHomeClick);
      bindPullSearch();
    }
    $$('#homeInner .swipe-wrap').forEach(function (el) {
      if (el.__swipe) return;
      el.__swipe = true;
      bindSwipe(el);
    });
  }

  function completeTask(row) {
    if (!row) return;
    var evId = row.getAttribute('data-ev');
    var subId = row.getAttribute('data-sub');
    var ev = Store.get(evId);
    if (!ev) return;
    var list = (ev.subtasks || []).map(function (t) {
      return t.id === subId ? { id: t.id, title: t.title, done: true, due: t.due || '', parent: t.parent || '' } : t;
    });
    Store.update(evId, { subtasks: list });
    UI.haptic(10);
    UI.toast('已完成');
    render();
  }

  function togglePrecise() {
    var v = !Store.settings().preciseHome;
    Store.setSetting('preciseHome', v);
    UI.toast(v ? '已切换为精确时间' : '已切换为仅天数');
    render();
  }

  function doAction(btn) {
    var wrapEl = btn.closest('.swipe-wrap');
    var id = wrapEl.getAttribute('data-id');
    var ev = Store.get(id);
    if (!ev) return;
    var act = btn.getAttribute('data-act');
    if (act === 'edit') {
      closeOpenRow();
      Editor.open(id);
    } else if (act === 'pin') {
      var pinned = Store.togglePin(id);
      UI.toast(pinned ? '已置顶' : '已取消置顶');
      if (pinned) {
        var r = wrapEl.getBoundingClientRect();
        UI.starBurst(r.left + r.width / 2, r.top + 20);
      }
      closeOpenRow();
      render();
    } else if (act === 'del') {
      UI.confirm({
        title: '删除这个日子？',
        text: '「' + ev.title + '」删除后无法恢复，可以去“我的-数据备份”先备份。',
        ok: '删除', danger: true
      }).then(function (ok) {
        if (!ok) return;
        Native2.clearEvent(ev);
        Store.remove(id);
        closeOpenRow();
        render();
        UI.toast('已删除');
      });
    }
  }

  function onHomeClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var act = t.closest('.swipe-actions button[data-act]');
    if (act) { doAction(act); return; }

    var check = t.closest('.tc-check');
    if (check) { completeTask(check.closest('.tc-row')); return; }

    var tcRow = t.closest('.tc-row');
    if (tcRow) { Detail.open(tcRow.getAttribute('data-ev')); return; }

    var more = t.closest('[data-more]');
    if (more) {
      if (more.getAttribute('data-more') === 'up') shownUp += 40;
      else shownPast += 40;
      render();
      return;
    }

    if (t.closest('#focusMode')) { togglePrecise(); return; }

    if (t.closest('#homeCapsule')) {
      if (w.Capsule) w.Capsule.openList();
      return;
    }
    if (t.closest('#homeSearch')) { if (w.Search) w.Search.open(); return; }

    var rowEl = t.closest('.event-row');
    if (rowEl) {
      var wrapEl = rowEl.parentNode;
      if (wrapEl.classList.contains('open')) { closeOpenRow(); return; }
      var id = wrapEl.getAttribute('data-id');
      if (id) Detail.open(id);
      return;
    }

    var card = t.closest('#focusCard');
    if (card) {
      var cid = card.getAttribute('data-id');
      if (cid) Detail.open(cid);
      else Editor.open(null);
    }
  }

  /* 首页顶部下拉 -> 打开搜索 */
  var pullStartY = 0, pulling = false, pullBound = false;
  function bindPullSearch() {
    if (pullBound) return;
    var page = $('#page-home');
    if (!page) return;
    pullBound = true;
    page.addEventListener('touchstart', function (e) {
      if (page.scrollTop <= 0 && e.touches.length === 1) {
        pullStartY = e.touches[0].clientY;
        pulling = true;
      } else {
        pulling = false;
      }
    }, { passive: true });
    page.addEventListener('touchmove', function (e) {
      if (!pulling) return;
      var dy = e.touches[0].clientY - pullStartY;
      if (dy > 70) {
        pulling = false;
        App.switchTab('category');
        setTimeout(function () {
          var inp = $('#catSearch');
          if (inp) inp.focus();
        }, 320);
      }
    }, { passive: true });
    page.addEventListener('touchend', function () { pulling = false; });
  }

  w.Home = { render: render, focusEvent: focusEvent, tint: tint, setVisible: setVisible, openYear: openYear };
})(window);
