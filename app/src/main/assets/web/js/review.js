/* 年度回顾：把这一年的日子画成一张长图，可保存 / 分享 */
(function (w) {
  'use strict';

  var UI = w.UI, Store = w.Store, Calc = w.Calc;
  var $ = UI.$, esc = UI.esc, icon = UI.icon;

  var W = 750;
  var PAD = 24;
  var canvas = null;
  var screen = null;
  var H = 0;

  function rr(ctx, x, y, ww, hh, r) {
    r = Math.min(r, ww / 2, hh / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + ww, y, x + ww, y + hh, r);
    ctx.arcTo(x + ww, y + hh, x, y + hh, r);
    ctx.arcTo(x, y + hh, x, y, r);
    ctx.arcTo(x, y, x + ww, y, r);
    ctx.closePath();
  }

  function fillRR(ctx, x, y, ww, hh, r, color) {
    ctx.fillStyle = color;
    rr(ctx, x, y, ww, hh, r);
    ctx.fill();
  }

  function text(ctx, t, x, y, font, color, align) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.fillText(t, x, y);
  }

  function clampText(t, n) {
    t = String(t || '');
    return t.length > n ? t.slice(0, n) + '…' : t;
  }

  /* ---------- 数据 ---------- */
  function model() {
    var year = new Date().getFullYear();
    var today = Calc.today();
    var all = Store.events().filter(function (e) { return !e.archived; });
    var inYear = all.filter(function (ev) {
      return Calc.parseISO(ev.date).getFullYear() === year;
    });
    var start = new Date(year, 0, 1);
    var end = new Date(year + 1, 0, 1);
    var passed = Calc.daysBetween(start, today) + 1;
    var totalDays = Calc.daysBetween(start, end);
    if (passed < 0) passed = 0;
    if (passed > totalDays) passed = totalDays;

    var sorted = Calc.sorted(all);
    var expect = null;
    for (var i = 0; i < sorted.length; i++) {
      if (!Calc.info(sorted[i]).isPast) { expect = sorted[i]; break; }
    }

    var byCat = {};
    all.forEach(function (e) { byCat[e.cat] = (byCat[e.cat] || 0) + 1; });
    var tags = Object.keys(byCat).map(function (id) {
      var c = Store.catById(id) || { name: '其他', emoji: '✨', color: '#FFDAC1' };
      return { name: c.name, emoji: c.emoji, color: c.color, n: byCat[id] };
    }).sort(function (a, b) { return b.n - a.n; }).slice(0, 5);

    var marks = inYear.map(function (ev) {
      return { d: Calc.parseISO(ev.date), ev: ev };
    }).sort(function (a, b) { return a.d - b.d; }).slice(0, 5);

    return {
      year: year,
      marked: inYear.length,
      totalAll: all.length,
      passed: passed,
      totalDays: totalDays,
      tags: tags,
      expect: expect,
      marks: marks
    };
  }

  function heightOf(m) {
    var tagsH = m.tags.length ? m.tags.length * 54 + 86 : 110;
    var marksH = m.marks.length ? m.marks.length * 64 + 90 : 20;
    return 306 + 198 + tagsH + 228 + marksH + 110;
  }

  /* ---------- 绘制 ---------- */
  function draw(ctx, m) {
    H = heightOf(m);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FDF6F0';
    ctx.fillRect(0, 0, W, H);

    /* 头部 */
    var g = ctx.createLinearGradient(0, 0, W, 270);
    g.addColorStop(0, '#FFE2D8');
    g.addColorStop(0.55, '#FCEBDF');
    g.addColorStop(1, '#D8EEF7');
    fillRR(ctx, PAD, PAD, W - PAD * 2, 246, 38, g);

    text(ctx, '这一年', PAD + 44, PAD + 76, '500 28px RoundCN, sans-serif', '#8C8079');
    text(ctx, String(m.year), PAD + 40, PAD + 178, '700 104px RoundNum, sans-serif', '#5D5D5D');
    text(ctx, '记下 ' + m.totalAll + ' 个日子，走过 ' + m.passed + ' 天',
      PAD + 44, PAD + 216, '500 24px RoundCN, sans-serif', '#9B8C84');

    // 右上角装饰
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath();
    ctx.arc(W - PAD - 96, PAD + 88, 46, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '♪', W - PAD - 96, PAD + 106, '600 42px sans-serif', '#C9B7AE', 'center');
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath();
    ctx.arc(W - PAD - 168, PAD + 168, 22, 0, Math.PI * 2);
    ctx.fill();

    var y = PAD + 246 + 26;

    /* 统计卡 */
    fillRR(ctx, PAD, y, W - PAD * 2, 172, 32, '#FFFFFF');
    text(ctx, '今年标记了', PAD + 44, y + 54, '500 24px RoundCN, sans-serif', '#9B9B9B');
    var num = String(m.marked);
    text(ctx, num, PAD + 42, y + 128, '700 64px RoundNum, sans-serif', '#5D5D5D');
    text(ctx, '个日子', PAD + 48 + num.length * 38, y + 126, '500 24px RoundCN, sans-serif', '#5D5D5D');

    text(ctx, '今年已过 ' + m.passed + ' / ' + m.totalDays + ' 天',
      W - PAD - 44, y + 54, '500 22px RoundCN, sans-serif', '#7E9AA6', 'right');
    var barW = 250;
    var barX = W - PAD - 44 - barW;
    fillRR(ctx, barX, y + 92, barW, 12, 6, '#F2EBE5');
    fillRR(ctx, barX, y + 92, Math.max(12, barW * m.passed / m.totalDays), 12, 6, '#A8D8EA');
    text(ctx, Math.round(m.passed / m.totalDays * 100) + '%', W - PAD - 44, y + 140,
      '600 22px RoundNum, sans-serif', '#9B9B9B', 'right');
    y += 172 + 26;

    /* 标签分布 */
    var tagsH = m.tags.length ? m.tags.length * 54 + 86 : 110;
    fillRR(ctx, PAD, y, W - PAD * 2, tagsH, 32, '#FFFFFF');
    text(ctx, '标签分布', PAD + 44, y + 54, '700 26px RoundCN, sans-serif', '#5D5D5D');
    if (!m.tags.length) {
      text(ctx, '还没有日子可以统计', PAD + 44, y + 94, '500 22px RoundCN, sans-serif', '#9B9B9B');
    } else {
      var ty = y + 92;
      m.tags.forEach(function (t) {
        text(ctx, t.emoji + ' ' + t.name, PAD + 44, ty + 8, '500 22px RoundCN, sans-serif', '#5D5D5D');
        var bx = PAD + 250;
        var bw = W - PAD - 44 - bx - 64;
        var pct = m.totalAll ? t.n / m.totalAll : 0;
        fillRR(ctx, bx, ty - 6, bw, 16, 8, '#F4EEE8');
        fillRR(ctx, bx, ty - 6, Math.max(16, bw * pct), 16, 8, t.color);
        text(ctx, t.n + ' · ' + Math.round(pct * 100) + '%', W - PAD - 44, ty + 8,
          '500 20px RoundNum, sans-serif', '#9B9B9B', 'right');
        ty += 54;
      });
    }
    y += tagsH + 26;

    /* 最期待的日子 */
    fillRR(ctx, PAD, y, W - PAD * 2, 202, 32, '#FFF7F1');
    text(ctx, '最期待的日子', PAD + 44, y + 54, '700 26px RoundCN, sans-serif', '#5D5D5D');
    if (m.expect) {
      var inf = Calc.info(m.expect);
      text(ctx, m.expect.emoji || '✨', PAD + 44, y + 142, '400 54px sans-serif', '#5D5D5D');
      text(ctx, clampText(m.expect.title, 10), PAD + 124, y + 124,
        '700 34px RoundCN, sans-serif', '#5D5D5D');
      text(ctx, Calc.fmtCN(inf.target) + ' · ' + Calc.weekday(inf.target),
        PAD + 124, y + 162, '500 22px RoundCN, sans-serif', '#9B9B9B');
      var days = String(inf.absDays);
      text(ctx, days, W - PAD - 44, y + 132, '700 64px RoundNum, sans-serif', '#FF9AA2', 'right');
      text(ctx, '天后', W - PAD - 44, y + 170, '500 22px RoundCN, sans-serif', '#B9A9A2', 'right');
    } else {
      text(ctx, '暂时没有未来的日子', PAD + 44, y + 130, '500 24px RoundCN, sans-serif', '#9B9B9B');
    }
    y += 202 + 26;

    /* 今年值得记住 */
    if (m.marks.length) {
      var marksH = m.marks.length * 64 + 90;
      fillRR(ctx, PAD, y, W - PAD * 2, marksH, 32, '#FFFFFF');
      text(ctx, '今年值得记住', PAD + 44, y + 54, '700 26px RoundCN, sans-serif', '#5D5D5D');
      var my = y + 92;
      m.marks.forEach(function (mk) {
        var d = mk.d;
        text(ctx, (d.getMonth() + 1) + '/' + d.getDate(), PAD + 44, my + 30,
          '600 24px RoundNum, sans-serif', '#A8D8EA');
        text(ctx, mk.ev.emoji || '✨', PAD + 124, my + 32, '400 26px sans-serif', '#5D5D5D');
        text(ctx, clampText(mk.ev.title, 12), PAD + 166, my + 32,
          '500 24px RoundCN, sans-serif', '#5D5D5D');
        var dl = Calc.daysBetween(mk.d, Calc.today());
        text(ctx, dl > 0 ? '还有 ' + dl + ' 天' : (dl === 0 ? '就是今天' : '已过 ' + (-dl) + ' 天'),
          W - PAD - 44, my + 30, '500 20px RoundCN, sans-serif', '#B5ADA7', 'right');
        my += 64;
      });
      y += marksH;
    }

    /* 页脚 */
    text(ctx, '溯流光 · 记录每一个重要的日子', W / 2, H - 52,
      '500 22px RoundCN, sans-serif', '#B5ADA7', 'center');
    text(ctx, '生成于 ' + Calc.fmtCN(Calc.today()), W / 2, H - 26,
      '500 18px RoundCN, sans-serif', '#C9C1BB', 'center');
  }

  /* ---------- 页面 ---------- */
  function open() {
    if (screen) UI.closeScreen(screen);

    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="rvBack">' + icon('back', 20) + '</button>' +
      '<div class="title">年度回顾</div>' +
      '</div>' +
      '<div class="rv-wrap"><canvas id="rvCanvas"></canvas></div>' +
      '<div class="share-actions rv-actions">' +
      '<button class="btn btn-blue" id="rvSave">' + icon('download', 18) + '保存长图</button>' +
      '<button class="btn btn-primary" id="rvShare">' + icon('share', 18) + '分享</button>' +
      '</div>';

    var root = UI.openScreen(html, function (s) {
      screen = s;
      s.__alive = true;
      canvas = $('#rvCanvas', s);
      s.__mainCanvas = canvas;
      $('#rvBack', s).onclick = function () { UI.closeScreen(s); };

      function paint() {
        if (s.__closed || !s.__alive) return;
        var m = model();
        canvas.width = W;
        canvas.height = heightOf(m);
        var ctx = null;
        try { ctx = canvas.getContext ? canvas.getContext('2d') : null; } catch (e) { ctx = null; }
        if (!ctx) return;
        draw(ctx, m);
      }

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(paint);
      } else {
        paint();
      }

      function url() {
        try { return canvas.toDataURL('image/png'); } catch (e) { return ''; }
      }

      $('#rvSave', s).onclick = function () {
        var d = url();
        if (!d) { UI.toast('长图还没准备好'); return; }
        w.Native2.saveImage(d, '年度回顾-' + new Date().getFullYear());
      };
      $('#rvShare', s).onclick = function () {
        var d = url();
        if (!d) { UI.toast('长图还没准备好'); return; }
        w.Native2.shareImage(d, '年度回顾-' + new Date().getFullYear());
      };
    }, {
      close: function (s) {
        s.__alive = false;
        if (screen === s) { screen = null; canvas = null; }
      },
      dispose: function (s) {
        if (s.__mainCanvas) {
          s.__mainCanvas.width = 1;
          s.__mainCanvas.height = 1;
        }
        s.__mainCanvas = null;
      }
    });
    screen = root;
  }

  w.Review = { open: open };
})(window);
