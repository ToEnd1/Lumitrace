/* 小工具：日期计算器、农历公历转换 */
(function (w) {
  'use strict';

  var UI = w.UI, Calc = w.Calc, Lunar = w.Lunar;
  var $ = UI.$, $$ = UI.$$, esc = UI.esc, icon = UI.icon;

  function dateCalc() {
    var t = Calc.today();
    var a = Calc.toISO(t);
    var b = Calc.toISO(Calc.addDays(t, 100));
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="dcBack">' + icon('back', 20) + '</button>' +
      '<div class="title">日期计算器</div></div>' +
      '<div style="padding:0 16px calc(24px + var(--safe-b))">' +
      '<div class="tool-card">' +
      '<div class="field-label" style="margin-bottom:8px">开始日期</div>' +
      '<div class="date-select"><input type="date" id="dA" value="' + a + '"></div>' +
      '<div class="field-label" style="margin:14px 0 8px">结束日期</div>' +
      '<div class="date-select"><input type="date" id="dB" value="' + b + '"></div>' +
      '<div class="tool-result" id="dRes"></div>' +
      '</div>' +
      '<div class="tool-card">' +
      '<div class="field-label" style="margin-bottom:8px">从某天起推算</div>' +
      '<div class="date-select"><input type="date" id="dBase" value="' + a + '">' +
      '<input type="number" id="dNum" value="100" inputmode="numeric" style="max-width:92px"></div>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
      '<button class="btn btn-sm btn-blue grow" data-add="1">之后</button>' +
      '<button class="btn btn-sm btn-ghost grow" data-add="-1">之前</button>' +
      '</div>' +
      '<div class="tool-result" id="pRes"></div>' +
      '</div>' +
      '</div>';

    UI.openScreen(html, function (root) {
      $('#dcBack', root).onclick = function () { UI.closeScreen(root); };
      var dA = root.querySelector('#dA'), dB = root.querySelector('#dB');
      var dRes = root.querySelector('#dRes');
      var dBase = root.querySelector('#dBase'), dNum = root.querySelector('#dNum');
      var pRes = root.querySelector('#pRes');
      function calcDiff() {
        var x = Calc.parseISO(dA.value), y = Calc.parseISO(dB.value);
        var n = Calc.daysBetween(x, y);
        var abs = Math.abs(n);
        var weeks = Math.floor(abs / 7), rest = abs % 7;
        var out = '<div class="big">' + abs + ' 天</div>' +
          '<div class="desc">' + (n === 0 ? '两个日期是同一天' :
            (n > 0 ? '结束日期在开始日期之后' : '结束日期在开始日期之前')) + '</div>' +
          '<div class="desc">约 ' + weeks + ' 周' + (rest ? ' ' + rest + ' 天' : '') +
          ' · 含首尾 ' + (abs + 1) + ' 天</div>';
        dRes.innerHTML = out;
      }
      dA.onchange = calcDiff;
      dB.onchange = calcDiff;
      calcDiff();

      $$('[data-add]', root).forEach(function (b) {
        b.onclick = function () {
          var base = Calc.parseISO(dBase.value);
          var n = parseInt(dNum.value, 10) || 0;
          var dir = parseInt(b.getAttribute('data-add'), 10);
          var res = Calc.addDays(base, dir * n);
          var lunar = Calc.lunarOf(res);
          pRes.innerHTML = '<div class="big">' + Calc.fmtCN(res) + '</div>' +
            '<div class="desc">' + Calc.weekday(res) + ' · 农历 ' + esc(lunar.text) +
            (lunar.festival ? ' · ' + esc(lunar.festival) : '') + '</div>';
        };
      });
      $$('[data-add]', root)[0].click();
    });
  }

  function lunarConvert() {
    var t = Calc.today();
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="lcBack">' + icon('back', 20) + '</button>' +
      '<div class="title">农历公历转换</div></div>' +
      '<div style="padding:0 16px calc(24px + var(--safe-b))">' +
      '<div class="segmented" style="margin-bottom:14px" id="lcMode">' +
      '<button data-m="s2l" class="active">公历 → 农历</button>' +
      '<button data-m="l2s">农历 → 公历</button>' +
      '</div>' +
      '<div class="tool-card" id="lcPanel"></div>' +
      '</div>';

    UI.openScreen(html, function (root) {
      $('#lcBack', root).onclick = function () { UI.closeScreen(root); };

      function panelS2L() {
        $('#lcPanel', root).innerHTML =
          '<div class="field-label" style="margin-bottom:8px">选择公历日期</div>' +
          '<div class="date-select"><input type="date" id="lcDate" value="' + Calc.toISO(t) + '"></div>' +
          '<div class="tool-result" id="lcRes"></div>';
        function go() {
          var d = Calc.parseISO($('#lcDate', root).value);
          var y = d.getFullYear(), m = d.getMonth() + 1, dd = d.getDate();
          var l = Lunar.describe(y, m, dd);
          if (!l.lunar) { $('#lcRes', root).innerHTML = '<div class="desc">仅支持 1901-2049 年</div>'; return; }
          $('#lcRes', root).innerHTML =
            '<div class="big">' + esc(l.text) + '</div>' +
            '<div class="desc">' + esc(l.ganzhi) + ' · 属' + esc(l.zodiac) + '</div>' +
            (l.festival ? '<div class="desc" style="color:#C08D7E">' + esc(l.festival) + '</div>' : '') +
            '<div class="desc">公历 ' + Calc.fmtCN(d) + ' ' + Calc.weekday(d) + '</div>';
        }
        $('#lcDate', root).onchange = go;
        go();
      }

      function panelL2S() {
        var nowL = Lunar.solarToLunar(t.getFullYear(), t.getMonth() + 1, t.getDate()) || { y: t.getFullYear(), m: 1, d: 1 };
        var years = '';
        for (var y = 1901; y <= 2049; y++) {
          years += '<option value="' + y + '"' + (y === nowL.y ? ' selected' : '') + '>' + y + ' 年</option>';
        }
        var months = Lunar.monthsOfYear(nowL.y).map(function (mo, i) {
          return '<option value="' + mo.m + '-' + (mo.isLeap ? 1 : 0) + '"' +
            (mo.m === nowL.m && mo.isLeap === !!nowL.isLeap ? ' selected' : '') + '>' +
            Lunar.monthName(mo.m, mo.isLeap) + '</option>';
        }).join('');
        var days = '';
        var maxD = Lunar.monthDaysByLunar(nowL.y, nowL.m, nowL.isLeap);
        for (var d = 1; d <= maxD; d++) {
          days += '<option value="' + d + '"' + (d === nowL.d ? ' selected' : '') + '>' + Lunar.dayName(d) + '</option>';
        }

        $('#lcPanel', root).innerHTML =
          '<div class="field-label" style="margin-bottom:8px">选择农历日期</div>' +
          '<div class="date-select">' +
          '<select class="time-input" id="lcY" style="flex:1.2">' + years + '</select>' +
          '<select class="time-input" id="lcM" style="flex:1">' + months + '</select>' +
          '<select class="time-input" id="lcD" style="flex:.9">' + days + '</select>' +
          '</div>' +
          '<div class="tool-result" id="lcRes"></div>';

        function rebuildMonths() {
          var y = parseInt($('#lcY', root).value, 10);
          var ms = Lunar.monthsOfYear(y);
          $('#lcM', root).innerHTML = ms.map(function (mo) {
            return '<option value="' + mo.m + '-' + (mo.isLeap ? 1 : 0) + '">' +
              Lunar.monthName(mo.m, mo.isLeap) + '</option>';
          }).join('');
          rebuildDays();
        }
        function rebuildDays() {
          var y = parseInt($('#lcY', root).value, 10);
          var parts = $('#lcM', root).value.split('-');
          var m = parseInt(parts[0], 10), leap = parts[1] === '1';
          var max = Lunar.monthDaysByLunar(y, m, leap);
          var keep = parseInt($('#lcD', root).value, 10) || 1;
          var h = '';
          for (var d = 1; d <= max; d++) {
            h += '<option value="' + d + '"' + (d === Math.min(keep, max) ? ' selected' : '') + '>' + Lunar.dayName(d) + '</option>';
          }
          $('#lcD', root).innerHTML = h;
          go();
        }
        function go() {
          var y = parseInt($('#lcY', root).value, 10);
          var parts = $('#lcM', root).value.split('-');
          var m = parseInt(parts[0], 10), leap = parts[1] === '1';
          var d = parseInt($('#lcD', root).value, 10) || 1;
          var s = Lunar.lunarToSolar(y, m, d, leap);
          if (!s) { $('#lcRes', root).innerHTML = '<div class="desc">超出支持范围</div>'; return; }
          var date = new Date(s.y, s.m - 1, s.d);
          var fest = Lunar.festival({ y: y, m: m, d: d, isLeap: leap });
          $('#lcRes', root).innerHTML =
            '<div class="big">' + Calc.fmtCN(date) + '</div>' +
            '<div class="desc">' + Calc.weekday(date) + '</div>' +
            (fest ? '<div class="desc" style="color:#C08D7E">' + esc(fest) + '</div>' : '') +
            '<div class="desc">农历 ' + Lunar.monthName(m, leap) + Lunar.dayName(d) + '</div>';
        }
        $('#lcY', root).onchange = rebuildMonths;
        $('#lcM', root).onchange = rebuildDays;
        $('#lcD', root).onchange = go;
        go();
      }

      $$('#lcMode button', root).forEach(function (b) {
        b.onclick = function () {
          $$('#lcMode button', root).forEach(function (x) { x.classList.toggle('active', x === b); });
          if (b.getAttribute('data-m') === 's2l') panelS2L(); else panelL2S();
        };
      });
      panelS2L();
    });
  }

  w.Tools = { dateCalc: dateCalc, lunarConvert: lunarConvert };
})(window);
