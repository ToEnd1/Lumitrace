/* 数据可视化：年度热力图、标签分布饼图、一生进度条 */
(function (w) {
  'use strict';

  var UI = w.UI, Calc = w.Calc, Store = w.Store;
  var $ = UI.$, esc = UI.esc, icon = UI.icon;

  var YEAR = new Date().getFullYear();

  /* ---------- 热力图 ---------- */
  function dayCounts(year) {
    var map = {};
    Store.events().forEach(function (ev) {
      if (ev.archived) return;
      var d = Calc.parseISO(ev.date);
      if (d.getFullYear() !== year) return;
      var k = Calc.toISO(d);
      map[k] = (map[k] || 0) + 1;
    });
    return map;
  }

  function heatmapHTML(year) {
    var counts = dayCounts(year);
    var first = new Date(year, 0, 1);
    var start = Calc.addDays(first, -first.getDay());
    var max = 1;
    for (var k in counts) if (counts[k] > max) max = counts[k];
    var cells = '';
    for (var i = 0; i < 371; i++) {
      var d = Calc.addDays(start, i);
      var inYear = d.getFullYear() === year;
      var c = counts[Calc.toISO(d)] || 0;
      var lv = c === 0 ? 0 : Math.min(4, Math.ceil(c / max * 4));
      cells += '<i class="hm-cell lv' + lv + (inYear ? '' : ' out') + '" title="' + Calc.fmtCN(d) + ' ' + c + ' 个"></i>';
    }
    var total = 0;
    for (var kk in counts) total += counts[kk];
    return '<div class="hm-wrap">' +
      '<div class="hm-months"><span>1月</span><span>4月</span><span>7月</span><span>10月</span></div>' +
      '<div class="hm-grid">' + cells + '</div>' +
      '<div class="hm-legend"><span>少</span><i class="hm-cell lv0"></i><i class="hm-cell lv1"></i>' +
      '<i class="hm-cell lv2"></i><i class="hm-cell lv3"></i><i class="hm-cell lv4"></i><span>多</span>' +
      '<b>' + total + ' 个日子</b></div>' +
      '</div>';
  }

  /* ---------- 饼图（conic-gradient 甜甜圈） ---------- */
  function pieHTML() {
    var list = Store.events().filter(function (e) { return !e.archived; });
    if (!list.length) return '<div class="empty"><div class="emo">🍩</div><div class="txt">还没有日子可以统计</div></div>';
    var byCat = {};
    list.forEach(function (e) { byCat[e.cat] = (byCat[e.cat] || 0) + 1; });
    var rows = Object.keys(byCat).map(function (id) {
      var c = Store.catById(id);
      return { id: id, name: c.name, emoji: c.emoji, color: c.color, n: byCat[id] };
    }).sort(function (a, b) { return b.n - a.n; });

    var total = list.length;
    var acc = 0, stops = [];
    rows.forEach(function (r) {
      var from = acc / total * 360;
      acc += r.n;
      var to = acc / total * 360;
      stops.push(r.color + ' ' + from.toFixed(2) + 'deg ' + to.toFixed(2) + 'deg');
    });
    var legend = rows.map(function (r) {
      return '<div class="pie-li"><i style="background:' + r.color + '"></i>' +
        '<span class="n">' + esc(r.emoji) + ' ' + esc(r.name) + '</span>' +
        '<span class="v">' + r.n + ' · ' + Math.round(r.n / total * 100) + '%</span></div>';
    }).join('');

    return '<div class="pie-wrap">' +
      '<div class="pie" style="background:conic-gradient(' + stops.join(',') + ')">' +
      '<div class="pie-hole"><b>' + total + '</b><span>个日子</span></div>' +
      '</div>' +
      '<div class="pie-legend">' + legend + '</div>' +
      '</div>';
  }

  /* ---------- 一生进度 ---------- */
  function lifeHTML() {
    var st = Store.settings();
    var birth = st.life && st.life.birth;
    var age = (st.life && st.life.age) || 80;
    if (!birth) {
      return '<div class="life-card empty">' +
        '<div class="life-t">一生进度</div>' +
        '<div class="life-d">填上出生日期，看看人生走到了哪一格</div>' +
        '<button class="btn btn-sm btn-blue" id="lifeSet" style="margin-top:10px">设置出生日期</button>' +
        '</div>';
    }
    var b = Calc.parseISO(birth);
    var today = Calc.today();
    var totalDays = Math.round(Calc.daysBetween(b, Calc.addYears(b, age)));
    var passed = Math.max(0, Calc.daysBetween(b, today));
    var pct = Math.min(100, Math.max(0, passed / totalDays * 100));
    var left = Math.max(0, totalDays - passed);
    return '<div class="life-card">' +
      '<div class="life-head"><div class="life-t">一生进度</div>' +
      '<button class="icon-btn plain" id="lifeSet">' + icon('edit', 16) + '</button></div>' +
      '<div class="life-num"><b>' + passed.toLocaleString() + '</b> / ' + totalDays.toLocaleString() + ' 天</div>' +
      '<div class="life-bar"><i style="width:' + pct.toFixed(2) + '%"></i></div>' +
      '<div class="life-foot"><span>已走过 ' + pct.toFixed(1) + '%</span><span>还剩 ' + left.toLocaleString() + ' 天</span></div>' +
      '<div class="life-grid">' +
      Array.prototype.map.call(new Array(60), function (_, i) {
        var p = (i + 1) / 60 * 100;
        return '<i class="' + (p <= pct ? 'on' : '') + '"></i>';
      }).join('') +
      '</div>' +
      '<div class="life-d">按 ' + age + ' 岁估算 · 每格约 ' + (age * 12 / 60).toFixed(0) + ' 个月</div>' +
      '</div>';
  }

  function open() {
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="stBack">' + icon('back', 20) + '</button>' +
      '<div class="title">我的日子</div></div>' +
      '<div style="padding:0 16px calc(24px + var(--safe-b))">' +
      '<div class="st-card"><div class="st-cap">' + YEAR + ' 年标记</div>' + heatmapHTML(YEAR) + '</div>' +
      '<div class="st-card"><div class="st-cap">标签分布</div>' + pieHTML() + '</div>' +
      '<div id="lifeBox">' + lifeHTML() + '</div>' +
      '</div>';

    UI.openScreen(html, function (root) {
      $('#stBack', root).onclick = function () { UI.closeScreen(root); };
      bindLife(root);
    });
  }

  function bindLife(root) {
    var btn = root.querySelector('#lifeSet');
    if (!btn) return;
    btn.onclick = function () {
      var st = Store.settings();
      var birth = (st.life && st.life.birth) || '';
      UI.openModal(
        '<div class="m-title">一生进度</div>' +
        '<div class="m-body"><div class="field-label">出生日期</div>' +
        '<div class="date-select"><input type="date" id="lifeBirth" value="' + esc(birth) + '"></div>' +
        '<div class="field-label" style="margin-top:12px">期望寿命</div>' +
        '<div class="date-select"><input type="number" id="lifeAge" min="1" max="150" value="' + ((st.life && st.life.age) || 80) + '"></div></div>' +
        '<div class="m-actions"><button class="btn btn-ghost" id="lifeCancel">取消</button>' +
        '<button class="btn btn-primary" id="lifeSave">保存</button></div>');
      $('#lifeCancel').onclick = function () { UI.closeModal(); };
      $('#lifeSave').onclick = function () {
        var b = $('#lifeBirth').value;
        var a = parseInt($('#lifeAge').value, 10) || 80;
        if (!b) { UI.toast('先选一个出生日期'); return; }
        Store.setSetting('life', { birth: b, age: Math.max(1, Math.min(150, a)) });
        UI.closeModal();
        if (root.__closed) return;
        root.querySelector('#lifeBox').innerHTML = lifeHTML();
        bindLife(root);
      };
    };
  }

  w.Stats = { open: open, heatmapHTML: heatmapHTML, pieHTML: pieHTML, lifeHTML: lifeHTML };
})(window);
