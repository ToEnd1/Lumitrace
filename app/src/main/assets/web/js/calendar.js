/* 日历页：月视图 / 年视图、事件打点、点击查看、长按添加 */
(function (w) {
  'use strict';

  var UI = w.UI, Calc = w.Calc, Store = w.Store, Lunar = w.Lunar;
  var $ = UI.$, $$ = UI.$$, esc = UI.esc, icon = UI.icon;

  var cur = new Date();
  var selected = Calc.today();
  var mode = 'month';
  var longTimer = null;

  function eventsOf(date) {
    return Store.events().filter(function (e) {
      return !e.archived && Calc.occursOn(e, date);
    });
  }

  function dotColors(date) {
    var list = eventsOf(date);
    var out = [];
    list.forEach(function (e) {
      var c = e.color || Store.catById(e.cat).color;
      if (out.indexOf(c) < 0 && out.length < 4) out.push(c);
    });
    return out;
  }

  function lunarLabel(d) {
    var l = Lunar.describe(d.getFullYear(), d.getMonth() + 1, d.getDate());
    if (l.festival) return l.festival.length > 3 ? l.festival.slice(0, 3) : l.festival;
    if (!l.lunar) return '';
    if (l.lunar.d === 1) return Lunar.monthName(l.lunar.m, l.lunar.isLeap);
    return Lunar.dayName(l.lunar.d);
  }

  function monthHTML() {
    var y = cur.getFullYear(), m = cur.getMonth();
    var cells = Calc.monthCells(y, m);
    var todayISO = Calc.toISO(Calc.today());
    var selISO = Calc.toISO(selected);

    var head = '<div class="cal-week">' +
      ['日', '一', '二', '三', '四', '五', '六'].map(function (d, i) {
        return '<span class="' + (i === 0 || i === 6 ? 'we' : '') + '">' + d + '</span>';
      }).join('') + '</div>';

    var grid = cells.map(function (c) {
      var iso = Calc.toISO(c.date);
      var dots = dotColors(c.date);
      var cls = 'cal-cell';
      if (!c.inMonth) cls += ' other';
      if (iso === todayISO) cls += ' today';
      if (iso === selISO) cls += ' sel';
      return '<div class="' + cls + '" data-date="' + iso + '">' +
        '<span class="d">' + c.day + '</span>' +
        '<span class="l">' + esc(lunarLabel(c.date)) + '</span>' +
        '<span class="cal-dots">' + dots.map(function (col) {
          return '<i style="background:' + esc(col) + '"></i>';
        }).join('') + '</span>' +
        '</div>';
    }).join('');

    return head + '<div class="cal-grid" id="calGrid">' + grid + '</div>';
  }

  function yearHTML() {
    var y = cur.getFullYear();
    var html = '<div class="cal-year-grid">';
    for (var m = 0; m < 12; m++) {
      var cells = Calc.monthCells(y, m).filter(function (c) { return c.inMonth; });
      var anyEvent = false, marked = 0, selMonth = selected.getFullYear() === y && selected.getMonth() === m;
      var mini = cells.map(function (c) {
        var has = eventsOf(c.date).length > 0;
        if (has) { anyEvent = true; marked++; }
        var isToday = Calc.daysBetween(Calc.today(), c.date) === 0;
        var cls = 'mini-cell' + (has ? ' has' : '') + (isToday ? ' act' : '');
        return '<i class="' + cls + '" style="' +
          (has ? '' : '') + '"></i>';
      }).join('');
      // 前面的空位
      var pad = '';
      var first = new Date(y, m, 1).getDay();
      for (var p = 0; p < first; p++) pad += '<i style="background:transparent"></i>';
      html += '<div class="cal-year-cell ' + (anyEvent ? '' : 'empty-month') + ' ' + (selMonth ? 'sel-month' : '') +
        '" data-month="' + m + '">' +
        '<div class="ym">' + (m + 1) + '月' + (marked ? '<em>' + marked + '</em>' : '') + '</div>' +
        '<div class="mini">' + pad + mini + '</div>' +
        '</div>';
    }
    return html + '</div>';
  }

  function dayListHTML() {
    var list = eventsOf(selected);
    list = Calc.sorted(list);
    var head = '<div class="day-head">' +
      '<span class="dd">' + (selected.getMonth() + 1) + '月' + selected.getDate() + '日</span>' +
      '<span class="dw">' + Calc.weekday(selected) + '</span>' +
      '<span class="cnt">' + list.length + ' 个</span>' +
      '<button class="day-add" id="calAdd">' + icon('plus', 14) + ' 添加</button>' +
      '</div>';

    if (!list.length) {
      return head + '<div class="day-empty">' +
        '<div class="emo">☁️</div>' +
        '<div class="txt">这天还没有安排</div>' +
        '<button class="btn-add" id="calAddEmpty">在这天加一个日子</button>' +
        '</div>';
    }
    var rows = list.map(function (ev) {
      var inf = Calc.info(ev);
      var cat = Store.catById(ev.cat);
      var dcls = ev.color ? '' : inf.urgency.dcls;
      var num = inf.isToday ? '今天' : inf.absDays;
      return '<div class="swipe-wrap" data-id="' + esc(ev.id) + '">' +
        '<div class="event-row" data-open="' + esc(ev.id) + '">' +
        '<div class="bubble" style="background:' + esc(w.Home.tint(cat.color, 0.72)) + '">' + esc(ev.emoji || cat.emoji) + '</div>' +
        '<div class="info"><div class="name">' + esc(ev.title) + '</div>' +
        '<div class="meta">' + esc(cat.name) + ' · ' + (ev.repeat === 'year' ? '每年' : ev.repeat === 'month' ? '每月' : ev.repeat === 'week' ? '每周' : '单次') + '</div></div>' +
        '<div class="days ' + dcls + '"' + (ev.color ? ' style="color:' + esc(ev.color) + '"' : '') + '>' +
        (inf.isToday ? '<span class="n" style="font-size:1rem">今天</span>' : '<span class="n">' + num + '</span><span class="u">天</span>') +
        '</div></div></div>';
    }).join('');
    return head + rows;
  }

  function render() {
    var wrap = $('#calInner');
    if (!wrap) return;
    var y = cur.getFullYear();
    var lunarYear = Lunar.solarToLunar(y, cur.getMonth() + 1, 15);
    var ganzhi = lunarYear ? Lunar.ganzhi(lunarYear.y) + '年 ' + Lunar.zodiac(lunarYear.y) : '';

    wrap.innerHTML =
      '<div class="page-head"><div><div class="hello">日历</div>' +
      '<div class="sub">一眼看全所有重要日子</div></div>' +
      '<div class="deco-emoji">📅</div></div>' +
      '<div class="cal-head">' +
      '<div class="cal-title">' +
      '<div class="cal-month">' + y + '年' + (cur.getMonth() + 1) + '月</div>' +
      '<div class="cal-ganzhi">' + ganzhi + '</div>' +
      '</div>' +
      '<div class="cal-tools">' +
      '<button class="cal-nav" id="calPrev">' + icon('back', 18) + '</button>' +
      '<button class="cal-today-btn" id="calToday">今天</button>' +
      '<button class="cal-nav" id="calNext">' + icon('right', 18) + '</button>' +
      '</div>' +
      '</div>' +
      '<div class="cal-bar">' +
      '<div class="segmented" id="calMode">' +
      '<button data-mode="month" class="' + (mode === 'month' ? 'active' : '') + '">月视图</button>' +
      '<button data-mode="year" class="' + (mode === 'year' ? 'active' : '') + '">年视图</button>' +
      '</div>' +
      '<button class="cal-fest" id="calFest">' + icon('star', 15) + '<span>节日节气</span></button>' +
      '</div>' +
      (mode === 'month'
        ? '<div class="cal-panel">' + monthHTML() + '</div><div class="day-events">' + dayListHTML() + '</div>'
        : '<div class="cal-year-grid-wrap">' + yearHTML() + '</div>');

    bind();
  }

  function bind() {
    var fest = $('#calFest');
    if (fest) fest.onclick = function () {
      if (w.Festival) w.Festival.open();
    };
    var add = $('#calAdd');
    if (add) add.onclick = function () { Editor.open(null, selected); };
    var addEmpty = $('#calAddEmpty');
    if (addEmpty) addEmpty.onclick = function () { Editor.open(null, selected); };
    var prev = $('#calPrev'), next = $('#calNext');
    if (prev) prev.onclick = function () {
      if (mode === 'year') cur = new Date(cur.getFullYear() - 1, cur.getMonth(), 1);
      else cur = new Date(cur.getFullYear(), cur.getMonth() - 1, 1);
      UI.haptic(6);
      render();
    };
    if (next) next.onclick = function () {
      if (mode === 'year') cur = new Date(cur.getFullYear() + 1, cur.getMonth(), 1);
      else cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      UI.haptic(6);
      render();
    };
    var t = $('#calToday');
    if (t) t.onclick = function () {
      var n = new Date();
      cur = new Date(n.getFullYear(), n.getMonth(), 1);
      selected = Calc.today();
      mode = 'month';
      render();
      UI.toast('已回到今天');
    };
    $$('#calMode button').forEach(function (b) {
      b.onclick = function () {
        mode = b.getAttribute('data-mode');
        render();
      };
    });

    $$('#calGrid .cal-cell').forEach(function (cell) {
      var iso = cell.getAttribute('data-date');
      cell.addEventListener('click', function () {
        selected = Calc.parseISO(iso);
        if (selected.getMonth() !== cur.getMonth() || selected.getFullYear() !== cur.getFullYear()) {
          cur = new Date(selected.getFullYear(), selected.getMonth(), 1);
        }
        UI.haptic(5);
        render();
      });
      cell.addEventListener('touchstart', function () {
        clearTimeout(longTimer);
        longTimer = setTimeout(function () {
          longTimer = null;
          UI.haptic(22);
          Editor.open(null, Calc.parseISO(iso));
        }, 560);
      }, { passive: true });
      cell.addEventListener('touchend', function () { clearTimeout(longTimer); }, { passive: true });
      cell.addEventListener('touchmove', function () { clearTimeout(longTimer); }, { passive: true });
      cell.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        Editor.open(null, Calc.parseISO(iso));
      });
    });

    $$('.cal-year-cell').forEach(function (c) {
      c.onclick = function () {
        var m = parseInt(c.getAttribute('data-month'), 10);
        cur = new Date(cur.getFullYear(), m, 1);
        mode = 'month';
        render();
      };
    });

    $$('[data-open]').forEach(function (row) {
      row.onclick = function () { Detail.open(row.getAttribute('data-open')); };
    });
  }

  w.CalendarView = {
    render: render,
    goToday: function () {
      var n = new Date();
      cur = new Date(n.getFullYear(), n.getMonth(), 1);
      selected = Calc.today();
    }
  };
})(window);
