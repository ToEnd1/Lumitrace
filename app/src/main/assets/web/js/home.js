/* 首页：焦点卡 + 即将到来 / 已经过去 + 左滑操作 */
(function (w) {
  'use strict';

  var UI = w.UI, Calc = w.Calc, Store = w.Store, Native2 = w.Native2;
  var $ = UI.$, $$ = UI.$$, esc = UI.esc, icon = UI.icon;

  var collapsed = { upcoming: false, past: false };
  var openRow = null;
  var tickTimer = null;

  function greeting() {
    var h = new Date().getHours();
    if (h < 6) return '夜深了';
    if (h < 11) return '早上好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    return '晚上好';
  }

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
      return '<div class="focus-card" id="focusCard">' +
        '<div class="focus-top"><span class="tag">还没有日子</span></div>' +
        '<div class="focus-days"><span class="focus-num" style="font-size:52px">+</span></div>' +
        '<div class="focus-title">记录第一个重要日子吧</div>' +
        '<div class="focus-meta">点右下角的按钮开始 ♪</div>' +
        '<div class="focus-deco"><span class="fc-star">' + icon('star', 40) + '</span></div>' +
        '</div>';
    }
    var inf = Calc.info(ev);
    var cat = Store.catById(ev.cat);
    var lunar = Calc.lunarOf(inf.target);
    var bgStyle = '';
    if (ev.color) {
      bgStyle = ' style="background:linear-gradient(150deg,' + tint(ev.color, 0.78) + ',' + tint(ev.color, 0.28) + ')"';
    }
    var cls = 'focus-card ' + (ev.color ? '' : inf.urgency.cls);
    var dayLabel = inf.isToday ? '今天' : (inf.isPast ? '已经' : '还有');
    var sub = inf.isToday ? '就是今天 · ' + Calc.weekday(inf.target)
      : (inf.isPast ? Calc.weekday(inf.target) : Calc.weekday(inf.target));
    var precise = Store.settings().preciseHome;
    var lunarText = lunar.festival ? (lunar.festival + ' · ' + lunar.text) : lunar.text;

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
      '<span class="tag">' + esc(cat.emoji) + ' ' + esc(cat.name) + '</span>' +
      '<span class="spacer"></span>' +
      '<button class="mode-btn" id="focusMode">' + icon(precise ? 'sort' : 'sparkle', 12) +
      (precise ? ' 仅天数' : ' 精确时间') + '</button>' +
      '</div>' +
      main +
      '<div class="focus-title"><span class="emo">' + esc(ev.emoji || '✨') + '</span>' +
      esc(ev.title) + (ev.locked ? ' ' + icon('lock', 14) : '') + '</div>' +
      '<div class="focus-meta">' + Calc.fmtCN(inf.target) + ' · ' + sub + ' · 农历' + esc(lunarText) +
      (inf.ordinal > 1 ? ' · 第 ' + inf.ordinal + ' 次' : '') + '</div>' +
      (ev.blessing ? '<div class="focus-blessing">“' + esc(ev.blessing) + '”</div>' : '') +
      '<div class="focus-deco">' +
      '<span class="fc-cloud"><svg width="118" height="58" viewBox="0 0 120 60" fill="rgba(255,255,255,.55)"><path d="M28 46c-9 0-16-6-16-14S19 18 28 18c3-8 10-13 18-13 10 0 18 7 20 17 8 0 14 5 14 12s-6 12-14 12H28z"/></svg></span>' +
      '<span class="fc-star">' + icon('star', 30) + '</span>' +
      '<span class="fc-heart">' + icon('music', 22) + '</span>' +
      '</div>' +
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
    return out.slice(0, 3);
  }

  function todayCard() {
    var list = todayTasks();
    if (!list.length) return '';
    var rows = list.map(function (x) {
      var tag = x.n === 9999 ? '' : (x.n < 0 ? '逾期 ' + (-x.n) + ' 天' : (x.n === 0 ? '今天' : '还有 ' + x.n + ' 天'));
      return '<div class="tc-row" data-ev="' + esc(x.ev.id) + '" data-sub="' + esc(x.t.id) + '">' +
        '<button class="tc-check"></button>' +
        '<div class="grow"><div class="tc-t">' + esc(x.t.title) + '</div>' +
        '<div class="tc-d">' + esc(x.ev.emoji || '✨') + ' ' + esc(x.ev.title) +
        (tag ? ' · ' + tag : '') + '</div></div>' +
        '</div>';
    }).join('');
    return '<div class="today-card" id="todayTasks">' +
      '<div class="tc-head">' + icon('check', 15) + ' 今天该做什么</div>' + rows + '</div>';
  }

  function capsuleStrip() {
    var Box = w.Capsule;
    if (!Box) return '';
    var due = Box.dueCount();
    var cp = Box.nearest();
    if (due) {
      return '<div class="cp-entry due" id="cpEntry">' +
        '<span class="ce-ico heartbeat">💌</span>' +
        '<div class="grow"><div class="ce-t">有 ' + due + ' 封胶囊可以开启了</div>' +
        '<div class="ce-d">点开看看过去的你写了什么</div></div>' +
        '<span class="ce-arrow">' + icon('right', 16) + '</span></div>';
    }
    if (!cp) {
      return '<div class="cp-entry" id="cpEntry">' +
        '<span class="ce-ico">💌</span>' +
        '<div class="grow"><div class="ce-t">时间胶囊</div>' +
        '<div class="ce-d">写一封信给未来的自己，到期才解锁</div></div>' +
        '<span class="ce-arrow">' + icon('right', 16) + '</span></div>';
    }
    return '<div class="cp-entry" id="cpEntry">' +
      '<span class="ce-ico">' + esc(cp.emoji) + '</span>' +
      '<div class="grow"><div class="ce-t">时间胶囊 · ' + esc(cp.title) + '</div>' +
      '<div class="ce-d">还有 ' + Box.daysLeft(cp) + ' 天解封 · 致 ' + esc(cp.to) + '</div></div>' +
      '<span class="ce-arrow">' + icon('right', 16) + '</span></div>';
  }

  function rowHTML(ev) {
    var inf = Calc.info(ev);
    var cat = Store.catById(ev.cat);
    var dcls = ev.color ? '' : inf.urgency.dcls;
    var colorStyle = ev.color ? ' style="color:' + esc(ev.color) + '"' : '';
    var lunar = Calc.lunarOf(inf.target);
    var meta = Calc.fmtCNShort(inf.target) + ' ' + Calc.weekdayShort(inf.target) +
      ' · ' + (lunar.festival || lunar.text);
    var label = inf.isToday ? '' : (inf.isPast ? '已经' : '还有');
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
      (label ? '<span class="lbl">' + label + '</span>' : '') + numHTML +
      '</div>' +
      '</div>' +
      '</div>';
  }

  function groupHTML(title, list, key, emptyText) {
    var isCollapsed = collapsed[key];
    var body = list.length
      ? '<div class="group-body ' + (isCollapsed ? 'hidden' : '') + '">' + list.map(rowHTML).join('') + '</div>'
      : '<div class="group-body ' + (isCollapsed ? 'hidden' : '') + '"><div class="empty"><div class="emo">☁️</div><div class="txt">' + emptyText + '</div></div></div>';
    return '<div class="group" data-group="' + key + '">' +
      '<div class="group-title ' + (isCollapsed ? 'collapsed' : '') + '" data-toggle="' + key + '">' +
      '<span class="arrow">' + icon('down', 16) + '</span>' +
      '<span>' + title + '</span>' +
      '<span class="pill">' + list.length + '</span>' +
      (key === 'past' ? '<span class="more">滑动可编辑</span>' : '<span class="more">左滑操作</span>') +
      '</div>' + body + '</div>';
  }

  /* 一年的进度条 */
  function yearBar() {
    var now = new Date();
    var start = new Date(now.getFullYear(), 0, 1);
    var end = new Date(now.getFullYear() + 1, 0, 1);
    var total = Math.round((end - start) / 86400000);
    var passed = Math.floor((now - start) / 86400000) + 1;
    var left = total - passed;
    var pct = Math.min(100, passed / total * 100);
    return '<div class="year-bar">' +
      '<div class="yb-head"><span class="yb-year">' + now.getFullYear() + ' 这一年</span>' +
      '<span class="yb-pct">已走过 ' + pct.toFixed(0) + '%</span></div>' +
      '<div class="yb-track"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
      '<div class="yb-foot">第 ' + passed + ' / ' + total + ' 天 · 还剩 ' + left + ' 天</div>' +
      '</div>';
  }

  function render() {
    var wrap = $('#homeInner');
    if (!wrap) return;
    var list = Store.events().filter(function (e) { return !e.archived; });
    var sorted = Calc.sorted(list);
    var upcoming = sorted.filter(function (e) { return !Calc.info(e).isPast; });
    var past = sorted.filter(function (e) { return Calc.info(e).isPast; });
    var focus = focusEvent();
    var t = new Date();
    var lunar = Calc.lunarOf(t);
    var name = Store.settings().profile.name || '小可爱';
    var capsuleDue = w.Capsule ? w.Capsule.dueCount() : 0;

    wrap.innerHTML =
      '<div class="page-head">' +
      '<div>' +
      '<div class="hello">' + greeting() + '，' + esc(name) + '</div>' +
      '<div class="sub-line"><span class="sub">' + Calc.fmtCN(t) + ' ' + Calc.weekday(t) + ' · 农历' + esc(lunar.text) + '</span>' +
      (w.Skin ? w.Skin.chipHTML() : '') + '</div>' +
      '</div>' +
      '<div class="head-actions">' +
      '<button class="capsule-nav" id="homeCapsule" aria-label="打开时间胶囊">' + icon('mail', 16) + '<span>胶囊</span>' +
      (capsuleDue ? '<b>' + capsuleDue + '</b>' : '') + '</button>' +
      '<button class="icon-btn plain" id="homeSearch" aria-label="搜索">' + icon('search', 20) + '</button>' +
      '</div>' +
      '</div>' +
      yearBar() +
      focusHTML(focus) +
      todayCard() +
      capsuleStrip() +
      groupHTML('即将到来', upcoming.slice(0, shownUp), 'upcoming', '还没有安排，点右下角添加一个吧') +
      (upcoming.length > shownUp ? moreHTML('up', upcoming.length - shownUp) : '') +
      groupHTML('已经过去', past.slice(0, shownPast), 'past', '这里会记录已经走过的日子') +
      (past.length > shownPast ? moreHTML('past', past.length - shownPast) : '');

    bind();
    if (w.Skin) w.Skin.applyHome();
    startTick();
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
      row.style.transform = wrapEl.classList.contains('open') ? 'translateX(' + (-MAX) + 'px)' : 'translateX(0)';
    });
  }

  var shownUp = 40;
  var shownPast = 40;

  function moreHTML(key, left) {
    return '<button class="load-more" data-more="' + key + '">再加载 ' + Math.min(40, left) +
      ' 个（还有 ' + left + ' 个）</button>';
  }

  function bind() {
    var list = Store.events().filter(function (e) { return !e.archived; });
    Array.prototype.forEach.call($$('#homeInner [data-more]'), function (b) {
      b.onclick = function () {
        if (b.getAttribute('data-more') === 'up') shownUp += 40;
        else shownPast += 40;
        render();
      };
    });
    var cpEntry = $('#cpEntry');
    if (cpEntry) cpEntry.onclick = function () { w.Capsule.openList(); };
    var cpNav = $('#homeCapsule');
    if (cpNav) cpNav.onclick = function () { w.Capsule.openList(); };
    var sb = $('#homeSearch');
    if (sb) sb.onclick = function () { if (w.Search) w.Search.open(); };
    var chip = $('#skinChip');
    if (chip) chip.onclick = function () { if (w.Skin) w.Skin.picker(); };
    var tc = $('#todayTasks');
    if (tc) {
      Array.prototype.forEach.call(tc.querySelectorAll('.tc-row'), function (row) {
        row.querySelector('.tc-check').onclick = function (e) {
          e.stopPropagation();
          var evId = row.getAttribute('data-ev');
          var subId = row.getAttribute('data-sub');
          var ev = Store.get(evId);
          if (!ev) return;
          var list = (ev.subtasks || []).map(function (t) {
            return t.id === subId ? { id: t.id, title: t.title, done: true, due: t.due || '', parent: t.parent || '' } : t;
          });
          Store.update(evId, { subtasks: list });
          UI.haptic(10);
          UI.toast('完成一件 ♪');
          render();
        };
        row.onclick = function () {
          w.Detail.open(row.getAttribute('data-ev'));
        };
      });
    }
    $$('#homeInner .swipe-wrap').forEach(bindSwipe);

    $$('#homeInner .group-title').forEach(function (t) {
      t.onclick = function () {
        var key = t.getAttribute('data-toggle');
        collapsed[key] = !collapsed[key];
        t.classList.toggle('collapsed', collapsed[key]);
        var body = t.parentNode.querySelector('.group-body');
        if (body) body.classList.toggle('hidden', collapsed[key]);
      };
    });

    $$('#homeInner .event-row').forEach(function (row) {
      row.addEventListener('click', function (e) {
        var wrapEl = row.parentNode;
        if (wrapEl.classList.contains('open')) {
          closeOpenRow();
          return;
        }
        var id = wrapEl.getAttribute('data-id');
        if (id) Detail.open(id);
      });
    });

    $$('#homeInner .swipe-actions button').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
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
          UI.toast(pinned ? '已置顶 ♪' : '已取消置顶');
          if (pinned) {
            var r = btn.closest('.swipe-wrap').getBoundingClientRect();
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
      });
    });

    var card = $('#focusCard');
    if (card) {
      card.addEventListener('click', function (e) {
        if (e.target.closest('#focusMode')) return;
        var id = card.getAttribute('data-id');
        if (id) Detail.open(id);
        else Editor.open(null);
      });
    }
    var modeBtn = $('#focusMode');
    if (modeBtn) {
      modeBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var v = !Store.settings().preciseHome;
        Store.setSetting('preciseHome', v);
        UI.toast(v ? '已切换为精确时间' : '已切换为仅天数');
        render();
      });
    }

    bindPullSearch();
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

  w.Home = { render: render, focusEvent: focusEvent, tint: tint, setVisible: setVisible };
})(window);
