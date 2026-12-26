/* 节日与节气：离线数据（1901-2100），可一键添加成日子 */
(function (w) {
  'use strict';

  var UI = w.UI, Calc = w.Calc, Store = w.Store, Lunar = w.Lunar;
  var $ = UI.$, esc = UI.esc, icon = UI.icon;

  var LUNAR_FESTS = [
    { m: 1, d: 1, name: '春节', emoji: '🧨' },
    { m: 1, d: 15, name: '元宵节', emoji: '🏮' },
    { m: 2, d: 2, name: '龙抬头', emoji: '🐉' },
    { m: 5, d: 5, name: '端午节', emoji: '🥟' },
    { m: 7, d: 7, name: '七夕节', emoji: '💫' },
    { m: 7, d: 15, name: '中元节', emoji: '🕯️' },
    { m: 8, d: 15, name: '中秋节', emoji: '🌕' },
    { m: 9, d: 9, name: '重阳节', emoji: '🍁' },
    { m: 12, d: 8, name: '腊八节', emoji: '🥣' },
    { m: 12, d: 23, name: '小年', emoji: '🏮' }
  ];

  var SOLAR_FESTS = [
    { m: 1, d: 1, name: '元旦', emoji: '🎊' },
    { m: 2, d: 14, name: '情人节', emoji: '💗' },
    { m: 3, d: 8, name: '妇女节', emoji: '🌷' },
    { m: 3, d: 12, name: '植树节', emoji: '🌱' },
    { m: 4, d: 1, name: '愚人节', emoji: '🃏' },
    { m: 5, d: 1, name: '劳动节', emoji: '🛠️' },
    { m: 5, d: 4, name: '青年节', emoji: '🌟' },
    { m: 6, d: 1, name: '儿童节', emoji: '🎈' },
    { m: 7, d: 1, name: '建党节', emoji: '🚩' },
    { m: 8, d: 1, name: '建军节', emoji: '🎖️' },
    { m: 9, d: 10, name: '教师节', emoji: '📖' },
    { m: 10, d: 1, name: '国庆节', emoji: '🇨🇳' },
    { m: 11, d: 11, name: '光棍节', emoji: '🛍️' },
    { m: 12, d: 24, name: '平安夜', emoji: '🍎' },
    { m: 12, d: 25, name: '圣诞节', emoji: '🎄' }
  ];

  var TERM_EMOJI = {
    '立春': '🌱', '雨水': '🌧️', '惊蛰': '🐛', '春分': '🌸', '清明': '🌿', '谷雨': '🌾',
    '立夏': '🍀', '小满': '🌾', '芒种': '🌾', '夏至': '☀️', '小暑': '🌤️', '大暑': '🔥',
    '立秋': '🍃', '处暑': '🌬️', '白露': '💧', '秋分': '🍂', '寒露': '🍁', '霜降': '🌫️',
    '立冬': '🧣', '小雪': '🌨️', '大雪': '❄️', '冬至': '🥟', '小寒': '🧊', '大寒': '🧊'
  };

  var year = new Date().getFullYear();
  var screenEl = null;

  function lunarFestsOf(y) {
    var out = [];
    LUNAR_FESTS.forEach(function (f) {
      var s = Lunar.lunarToSolar(y, f.m, f.d, false);
      if (!s) return;
      out.push({ name: f.name, emoji: f.emoji, lunar: { y: y, m: f.m, d: f.d, leap: false }, solar: s, lunarText: Lunar.monthName(f.m, false) + Lunar.dayName(f.d) });
    });
    // 除夕：腊月最后一天
    var lastDay = Lunar.monthDays(y, 12);
    var s2 = Lunar.lunarToSolar(y, 12, lastDay, false);
    if (s2) {
      out.push({
        name: '除夕', emoji: '🎆',
        lunar: { y: y, m: 12, d: lastDay, leap: false }, solar: s2,
        lunarText: '腊月' + Lunar.dayName(lastDay)
      });
    }
    out.sort(function (a, b) { return (a.solar.m - b.solar.m) || (a.solar.d - b.solar.d); });
    return out;
  }

  function solarFestsOf(y) {
    return SOLAR_FESTS.map(function (f) {
      return { name: f.name, emoji: f.emoji, solar: { y: y, m: f.m, d: f.d }, repeat: 'year' };
    });
  }

  function termsOf(y) {
    return Lunar.termsOfYear(y).map(function (t) {
      return { name: t.name, emoji: TERM_EMOJI[t.name] || '🌤️', solar: { y: t.y, m: t.m, d: t.d } };
    });
  }

  function isoOf(s) { return s.y + '-' + Calc.pad(s.m) + '-' + Calc.pad(s.d); }

  function existing(name, iso) {
    return Store.events().some(function (e) { return e.title === name && e.date === iso; });
  }

  function rowHTML(item, kind) {
    var iso = isoOf(item.solar);
    var d = Calc.parseISO(iso);
    var n = Calc.daysBetween(Calc.today(), d);
    var sub = Calc.fmtCNShort(d) + ' ' + Calc.weekdayShort(d) +
      (item.lunarText ? ' · 农历' + item.lunarText : '');
    var added = existing(item.name, iso);
    var dist = n === 0 ? '就是今天' : (n > 0 ? '还有 ' + n + ' 天' : '已过 ' + (-n) + ' 天');
    return '<div class="ft-row' + (n === 0 ? ' today' : '') + '">' +
      '<span class="ft-emoji">' + item.emoji + '</span>' +
      '<div class="grow"><div class="ft-name">' + esc(item.name) + '</div>' +
      '<div class="ft-sub">' + esc(sub) + '</div></div>' +
      '<div class="ft-right"><span class="ft-dist">' + dist + '</span>' +
      '<button class="ft-add' + (added ? ' on' : '') + '" data-add="' + esc(kind) + '" data-iso="' + iso +
      '" data-name="' + esc(item.name) + '" data-emoji="' + esc(item.emoji) + '"' +
      (item.lunar ? ' data-lunar="' + item.lunar.m + ',' + item.lunar.d + '"' : '') +
      '>' + (added ? '已添加' : '添加') + '</button></div>' +
      '</div>';
  }

  function group(title, items, kind) {
    if (!items.length) return '';
    return '<div class="ft-group"><div class="ft-cap">' + title + '</div>' +
      items.map(function (i) { return rowHTML(i, kind); }).join('') + '</div>';
  }

  function bodyHTML() {
    var lunarList = lunarFestsOf(year);
    var solarList = solarFestsOf(year);
    var termList = termsOf(year);
    return '<div class="ft-year">' +
      '<button class="icon-btn plain" id="ftPrev">' + icon('back', 18) + '</button>' +
      '<span>' + year + ' 年</span>' +
      '<button class="icon-btn plain flip" id="ftNext">' + icon('right', 18) + '</button>' +
      '</div>' +
      group('传统节日（农历）', lunarList, 'lunar') +
      group('公历节日', solarList, 'solar') +
      group('二十四节气', termList, 'term');
  }

  function addItem(kind, iso, name, emoji, lunarRaw) {
    if (existing(name, iso)) { UI.toast('已经添加过啦'); return; }
    var ev = {
      title: name, emoji: emoji, date: iso, cal: 'solar',
      repeat: 'year', cat: 'cat_festival', note: '来自内置节日库'
    };
    if (kind === 'lunar' && lunarRaw) {
      var p = lunarRaw.split(',');
      ev.cal = 'lunar';
      ev.lunar = { y: year, m: +p[0], d: +p[1], leap: false };
      ev.repeat = 'year';
    }
    if (kind === 'term') ev.repeat = 'none';
    Store.add(ev);
  }

  function bind(root) {
    $('#ftPrev', root).onclick = function () { year--; paint(root); };
    $('#ftNext', root).onclick = function () { year++; paint(root); };
    $('#ftBack', root).onclick = function () { UI.closeScreen(root); };
    $('#ftAll', root).onclick = function () {
      UI.confirm({
        title: '添加 ' + year + ' 年全部节日？',
        text: '会把传统节日、公历节日和节气都加进日子，之后可以单独编辑或删除。',
        ok: '全部添加'
      }).then(function (yes) {
        if (!yes) return;
        var n = 0;
        lunarFestsOf(year).forEach(function (f) {
          if (!existing(f.name, isoOf(f.solar))) { addItem('lunar', isoOf(f.solar), f.name, f.emoji, f.lunar.m + ',' + f.lunar.d); n++; }
        });
        solarFestsOf(year).forEach(function (f) {
          if (!existing(f.name, isoOf(f.solar))) { addItem('solar', isoOf(f.solar), f.name, f.emoji); n++; }
        });
        termsOf(year).forEach(function (f) {
          if (!existing(f.name, isoOf(f.solar))) { addItem('term', isoOf(f.solar), f.name, f.emoji); n++; }
        });
        UI.toast(n ? '已添加 ' + n + ' 个日子 ♪' : '这些节日都已经添加过了');
        paint(root);
      });
    };
  }

  function paint(root) {
    root.querySelector('#ftBody').innerHTML = bodyHTML();
    bind(root);
    var adders = root.querySelectorAll('[data-add]');
    Array.prototype.forEach.call(adders, function (b) {
      b.onclick = function () {
        if (b.classList.contains('on')) return;
        addItem(b.getAttribute('data-add'), b.getAttribute('data-iso'), b.getAttribute('data-name'),
          b.getAttribute('data-emoji'), b.getAttribute('data-lunar'));
        b.classList.add('on');
        b.textContent = '已添加';
        UI.haptic(10);
        UI.toast('已添加「' + b.getAttribute('data-name') + '」');
      };
    });
  }

  function open() {
    year = new Date().getFullYear();
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="ftBack">' + icon('back', 20) + '</button>' +
      '<div class="title">节日与节气</div></div>' +
      '<div id="ftBody"></div>' +
      '<div class="cp-bar"><button class="btn btn-primary" id="ftAll">' + icon('plus', 18) + ' 添加 ' + year + ' 年全部</button></div>';

    screenEl = UI.openScreen(html, function (root) {
      paint(root);
    });
  }

  w.Festival = { open: open, lunarFestsOf: lunarFestsOf, solarFestsOf: solarFestsOf, termsOf: termsOf };
})(window);
