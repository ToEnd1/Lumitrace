/* 全局搜索：日子（标题/备注/寄语/子任务/分类）+ 时间胶囊 + 筛选 + 高亮 + 最近搜索 */
(function (w) {
  'use strict';

  var UI = w.UI, Store = w.Store, Calc = w.Calc;
  var $ = UI.$, esc = UI.esc, icon = UI.icon;

  var RECENT = 'moe_recent_search';
  var screen = null;
  var filter = 'all';
  var query = '';
  var inputTimer = 0;
  var focusTimer = 0;

  var FILTERS = [
    ['all', '全部'],
    ['birthday', '生日'],
    ['exam', '考试'],
    ['remind', '带提醒'],
    ['sub', '有子任务']
  ];

  function norm(s) { return String(s || '').toLowerCase(); }

  function eventHay(ev) {
    var cat = Store.catById(ev.cat);
    var hay = [ev.title, ev.note, ev.blessing, ev.emoji, cat ? cat.name : ''];
    (ev.subtasks || []).forEach(function (t) { if (t && t.title) hay.push(t.title); });
    return norm(hay.join(' '));
  }

  function capsuleHay(cp) {
    return norm([cp.title, cp.to, cp.content].join(' '));
  }

  function passFilter(ev) {
    if (filter === 'birthday') return ev.cat === 'cat_birthday';
    if (filter === 'exam') return ev.cat === 'cat_exam';
    if (filter === 'remind') return !!(ev.reminders && ev.reminders.on);
    if (filter === 'sub') return (ev.subtasks || []).length > 0;
    return true;
  }

  /* 关键词高亮：先按原文切段，再逐段转义，避免把标签也转义掉 */
  function mark(text, key) {
    var s = String(text || '');
    if (!key) return esc(s);
    var lower = s.toLowerCase(), k = key.toLowerCase();
    if (!k) return esc(s);
    var out = '', i = 0;
    while (true) {
      var p = lower.indexOf(k, i);
      if (p < 0) { out += esc(s.slice(i)); break; }
      out += esc(s.slice(i, p)) + '<mark class="se-hit">' + esc(s.slice(p, p + k.length)) + '</mark>';
      i = p + k.length;
    }
    return out;
  }

  function evRow(ev, key) {
    var inf = Calc.info(ev);
    var cat = Store.catById(ev.cat);
    var bg = (w.Home && w.Home.tint) ? w.Home.tint(cat.color, 0.72) : cat.color;
    var meta = Calc.fmtCN(inf.target) + ' · ' +
      (inf.isToday ? '就是今天' : (inf.isPast ? '已经 ' + inf.absDays + ' 天' : '还有 ' + inf.absDays + ' 天'));
    return '<button class="se-row" data-ev="' + esc(ev.id) + '">' +
      '<span class="se-emo" style="background:' + esc(bg) + '">' +
      esc(ev.emoji || '✨') + '</span>' +
      '<span class="grow"><span class="se-t">' + mark(ev.title, key) + '</span>' +
      '<span class="se-d">' + esc(meta) + '</span></span>' +
      '<span class="se-chev">' + icon('right', 16) + '</span>' +
      '</button>';
  }

  function cpRow(cp, key) {
    var due = !cp.openedAt && Calc.parseISO(cp.openAt).getTime() <= Date.now();
    var meta = cp.openedAt ? '已开启 · ' + esc(cp.openAt) : (due ? '可以开启了 · ' + esc(cp.openAt) : '将在 ' + esc(cp.openAt) + ' 开启');
    return '<button class="se-row" data-cp="' + esc(cp.id) + '">' +
      '<span class="se-emo" style="background:#EFE7F7">' + esc(cp.emoji || '💌') + '</span>' +
      '<span class="grow"><span class="se-t">' + mark(cp.title, key) + '</span>' +
      '<span class="se-d">' + meta + '</span></span>' +
      '<span class="se-chev">' + icon('right', 16) + '</span>' +
      '</button>';
  }

  /* ---------- 最近搜索 ---------- */
  function recents() {
    try {
      var a = JSON.parse(localStorage.getItem(RECENT) || '[]');
      return Array.isArray(a) ? a.slice(0, 6) : [];
    } catch (e) { return []; }
  }

  function pushRecent(q) {
    q = String(q || '').trim();
    if (q.length < 1) return;
    var a = recents().filter(function (x) { return x !== q; });
    a.unshift(q);
    try { localStorage.setItem(RECENT, JSON.stringify(a.slice(0, 6))); } catch (e) { }
  }

  function clearRecents() {
    try { localStorage.removeItem(RECENT); } catch (e) { }
  }

  function filterChips() {
    return '<div class="se-filters">' + FILTERS.map(function (f) {
      return '<button class="se-chip' + (filter === f[0] ? ' on' : '') + '" data-f="' + f[0] + '">' + f[1] + '</button>';
    }).join('') + '</div>';
  }

  function paint(q) {
    var body = screen && !screen.__closed ? screen.querySelector('#seBody') : null;
    if (!body) return;
    query = q;
    var key = norm(q).trim();

    var html = filterChips();

    if (!key) {
      var rec = recents();
      if (rec.length) {
        html += '<div class="se-cap">最近搜索<button class="se-clear" id="seClearRec">清空</button></div>' +
          '<div class="se-recent">' + rec.map(function (t) {
            return '<button class="se-chip" data-r="' + esc(t) + '">' + esc(t) + '</button>';
          }).join('') + '</div>';
      }
      var near = Calc.sorted(Store.events().filter(function (e) { return !e.archived; })).slice(0, 6);
      html += near.length
        ? '<div class="se-cap">最近的 ' + near.length + ' 个日子</div>' + near.map(function (e) { return evRow(e, ''); }).join('')
        : '<div class="empty"><div class="emo">🔍</div><div class="txt">还没有日子<br>添加一个再来搜索吧</div></div>';
      body.innerHTML = html;
      bindRows(body);
      return;
    }

    var evs = Store.events().filter(function (e) {
      return eventHay(e).indexOf(key) >= 0 && passFilter(e);
    });
    evs = Calc.sorted(evs);
    var cps = Store.capsules().filter(function (c) {
      return capsuleHay(c).indexOf(key) >= 0 && (filter === 'all' || filter === 'remind');
    });

    if (evs.length) {
      html += '<div class="se-cap">日子 · ' + evs.length + '</div>' +
        evs.map(function (e) { return evRow(e, q.trim()); }).join('');
    }
    if (cps.length) {
      html += '<div class="se-cap">时间胶囊 · ' + cps.length + '</div>' +
        cps.map(function (c) { return cpRow(c, q.trim()); }).join('');
    }
    if (!evs.length && !cps.length) {
      var tip = filter !== 'all'
        ? '<div class="empty"><div class="emo">🫧</div><div class="txt">当前筛选下没有「' + esc(q) + '」<br>' +
          '<button class="btn btn-sm btn-soft" id="seAll" style="margin-top:12px">在全部里再找找</button></div></div>'
        : '<div class="empty"><div class="emo">🫧</div><div class="txt">没有找到「' + esc(q) + '」<br>换个关键词试试</div></div>';
      html += tip;
    }
    body.innerHTML = html;
    bindRows(body);
  }

  function bindRows(body) {
    Array.prototype.forEach.call(body.querySelectorAll('[data-ev]'), function (b) {
      b.onclick = function () {
        pushRecent(query);
        var id = b.getAttribute('data-ev');
        // 搜索页留在栈里：从详情返回时关键词、筛选和滚动位置都还在
        w.Detail.open(id);
      };
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-cp]'), function (b) {
      b.onclick = function () {
        pushRecent(query);
        var id = b.getAttribute('data-cp');
        w.Capsule.openView(id);
      };
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-f]'), function (b) {
      b.onclick = function () {
        filter = b.getAttribute('data-f');
        paint(query);
      };
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-r]'), function (b) {
      b.onclick = function () {
        var t = b.getAttribute('data-r');
        var input = screen ? screen.querySelector('#seInput') : null;
        if (input) input.value = t;
        paint(t);
      };
    });
    var cr = $('#seClearRec', body);
    if (cr) cr.onclick = function () { clearRecents(); paint(query); };
    var all = $('#seAll', body);
    if (all) all.onclick = function () { filter = 'all'; paint(query); };
  }

  function close() {
    if (screen) UI.closeScreen(screen);
  }

  function open() {
    close();
    var html = '<div class="screen-head se-head">' +
      '<button class="icon-btn plain" id="seBack" aria-label="返回">' + icon('back', 20) + '</button>' +
      '<div class="se-box">' + icon('search', 16) +
      '<input id="seInput" class="se-input" type="search" placeholder="搜索日子、备注、子任务…" autocomplete="off">' +
      '</div>' +
      '</div>' +
      '<div id="seBody" style="padding:0 16px calc(24px + var(--safe-b))"></div>';

    var root = UI.openScreen(html, function (s) {
      screen = s;
      var input = $('#seInput', s);
      var back = $('#seBack', s);
      if (back) back.onclick = close;
      if (!input) return;
      input.oninput = function () {
        if (inputTimer) clearTimeout(inputTimer);
        var v = input.value;
        inputTimer = setTimeout(function () { inputTimer = 0; paint(v); }, 110);
      };
      input.onkeydown = function (e) {
        if (e.key === 'Enter') { pushRecent(input.value); paint(input.value); }
      };
      filter = 'all';
      paint('');
      focusTimer = setTimeout(function () {
        focusTimer = 0;
        if (screen === s && !s.__closed) {
          try { input.focus(); } catch (e) { }
        }
      }, 260);
    }, {
      resume: function (s) {
        // 结果区按最新数据补一遍；输入框、关键词和页面滚动位置不动
        if (screen === s) paint(query);
      },
      close: function (s) {
        if (inputTimer) { clearTimeout(inputTimer); inputTimer = 0; }
        if (focusTimer) { clearTimeout(focusTimer); focusTimer = 0; }
        if (screen === s) screen = null;
      }
    });
    screen = root;
  }

  w.Search = { open: open };
})(window);
