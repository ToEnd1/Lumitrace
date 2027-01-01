/* 分享卡片：4 套模板 canvas 绘制、保存相册、系统分享 */
(function (w) {
  'use strict';

  var UI = w.UI, Calc = w.Calc, Store = w.Store, Native2 = w.Native2;
  var $ = UI.$, $$ = UI.$$, esc = UI.esc, icon = UI.icon;

  var W = 1080, H = 1440;
  var TP = [
    { id: 'simple', name: '简约' },
    { id: 'cute', name: '可爱' },
    { id: 'journal', name: '手账' },
    { id: 'gradient', name: '渐变' },
    { id: 'poster', name: '海报' },
    { id: 'film', name: '胶片' },
    { id: 'stamp', name: '邮票' },
    { id: 'sticker', name: '贴纸' }
  ];

  var screen = null;
  var evId = null;
  var tpl = 'cute';
  var canvas = null;

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function fillRR(ctx, x, y, w, h, r, color) {
    ctx.fillStyle = color;
    rr(ctx, x, y, w, h, r);
    ctx.fill();
  }

  function starPath(ctx, cx, cy, r, fill) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var ang = -Math.PI / 2 + (Math.PI / 5) * i;
      var rad = i % 2 === 0 ? r : r * 0.46;
      var px = cx + Math.cos(ang) * rad;
      var py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function cloudPath(ctx, cx, cy, w, color) {
    ctx.fillStyle = color;
    var h = w * 0.52;
    rr(ctx, cx - w / 2, cy - h * 0.1, w, h * 0.66, h * 0.3);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx - w * 0.22, cy - h * 0.16, h * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + w * 0.08, cy - h * 0.3, h * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  function heartPath(ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx - r * 0.5, cy - r * 0.2, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + r * 0.5, cy - r * 0.2, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r * 1.25);
    ctx.closePath();
    ctx.fill();
  }

  function label(ctx, text, x, y, font, color, align) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, x, y);
  }

  function dataOf(ev) {
    var inf = Calc.info(ev);
    var l = Calc.lunarOf(inf.target);
    var cat = Store.catById(ev.cat);
    return {
      num: inf.isToday ? 0 : inf.absDays,
      isToday: inf.isToday,
      isPast: inf.isPast,
      title: ev.title,
      emoji: ev.emoji || '✨',
      date: Calc.fmtCN(inf.target),
      week: Calc.weekday(inf.target),
      lunar: '农历' + l.text + (l.festival ? ' · ' + l.festival : ''),
      blessing: ev.blessing || '',
      cat: cat.emoji + ' ' + cat.name,
      sig: Store.settings().shareSig || '',
      daysText: inf.isToday ? '今天' : (inf.isPast ? '已经' : '还有'),
      text: inf.isToday
        ? '今天就是「' + ev.title + '」'
        : (inf.isPast ? '「' + ev.title + '」已经过去 ' + inf.absDays + ' 天' : '距离「' + ev.title + '」还有 ' + inf.absDays + ' 天')
    };
  }

  /* ---------------- 模板绘制（1080x1440 坐标系） ---------------- */
  function drawSimple(ctx, d) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    // 细边框
    ctx.strokeStyle = 'rgba(93,93,93,.12)';
    ctx.lineWidth = 3;
    rr(ctx, 44, 44, W - 88, H - 88, 40);
    ctx.stroke();

    label(ctx, d.cat, W / 2, 210, '500 34px RoundCN, sans-serif', '#B7B0AC');
    label(ctx, d.daysText, W / 2, 400, '400 40px RoundCN, sans-serif', '#9B9B9B');
    label(ctx, String(d.num), W / 2, 760, '800 400px RoundNum, "Baloo 2", sans-serif', '#5D5D5D');
    label(ctx, '天', W / 2 + ctx.measureText(String(d.num)).width / 2 + 60, 760, '700 56px RoundCN, sans-serif', '#9B9B9B');

    label(ctx, d.emoji + ' ' + d.title, W / 2, 900, '700 72px RoundCN, sans-serif', '#5D5D5D');
    // 分隔小圆点
    ctx.fillStyle = '#F9E79F';
    ctx.beginPath();
    ctx.arc(W / 2 - 190, 962, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#A8D8EA';
    ctx.beginPath();
    ctx.arc(W / 2, 962, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFB5A7';
    ctx.beginPath();
    ctx.arc(W / 2 + 190, 962, 6, 0, Math.PI * 2);
    ctx.fill();

    label(ctx, d.date + ' ' + d.week, W / 2, 1040, '400 38px RoundCN, sans-serif', '#9B9B9B');
    label(ctx, d.lunar, W / 2, 1100, '400 32px RoundCN, sans-serif', '#C0B9B5');
    if (d.sig) label(ctx, d.sig, W / 2, 1300, '400 32px RoundCN, sans-serif', '#C0B9B5');
    // 底部小星
    starPath(ctx, W / 2, 1230, 18, '#F9E79F');
  }

  function drawCute(ctx, d) {
    // 奶油背景
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#FFF9F0');
    g.addColorStop(1, '#FFE7DE');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 装饰：云、星、爱心
    cloudPath(ctx, 190, 210, 210, 'rgba(255,255,255,.85)');
    cloudPath(ctx, 900, 300, 170, 'rgba(255,255,255,.6)');
    cloudPath(ctx, 880, 1260, 240, 'rgba(255,255,255,.55)');
    starPath(ctx, 870, 170, 30, '#F9E79F');
    starPath(ctx, 240, 1280, 24, '#F9E79F');
    starPath(ctx, 760, 1080, 16, '#FFDAC1');
    heartPath(ctx, 150, 640, 26, 'rgba(255,181,167,.75)');
    heartPath(ctx, 950, 780, 20, 'rgba(168,216,234,.8)');

    // 白色卡片
    ctx.save();
    ctx.shadowColor = 'rgba(180,150,140,.22)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 16;
    fillRR(ctx, 96, 150, W - 192, H - 300, 56, '#FFFFFF');
    ctx.restore();

    // 顶部 emoji 圆
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, 320, 84, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF3EC';
    ctx.fill();
    ctx.restore();
    ctx.font = '400 92px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.emoji, W / 2, 354);

    label(ctx, d.cat, W / 2, 470, '500 32px RoundCN, sans-serif', '#B7B0AC');
    label(ctx, d.daysText, W / 2, 600, '400 40px RoundCN, sans-serif', '#A99F9A');
    label(ctx, String(d.num), W / 2, 900, '800 380px RoundNum, "Baloo 2", sans-serif', '#5D5D5D');
    label(ctx, '天', W / 2 + ctx.measureText(String(d.num)).width / 2 + 56, 900, '700 54px RoundCN, sans-serif', '#A99F9A');

    label(ctx, d.title, W / 2, 1010, '700 68px RoundCN, sans-serif', '#5D5D5D');
    label(ctx, d.date + ' ' + d.week, W / 2, 1082, '400 36px RoundCN, sans-serif', '#9B9B9B');

    if (d.blessing) {
      ctx.save();
      ctx.font = '400 34px RoundCN, sans-serif';
      var tw = ctx.measureText('“' + d.blessing + '”').width + 70;
      fillRR(ctx, W / 2 - tw / 2, 1128, tw, 74, 37, '#FFF2EC');
      ctx.restore();
      label(ctx, '“' + d.blessing + '”', W / 2, 1178, '400 34px RoundCN, sans-serif', '#C08D7E');
    }

    if (d.sig) label(ctx, d.sig, W / 2, 1290, '400 30px RoundCN, sans-serif', '#C0B9B5');
    else label(ctx, '—— 溯流光 ——', W / 2, 1290, '400 28px RoundCN, sans-serif', '#D2CBC7');
  }

  function drawJournal(ctx, d) {
    ctx.fillStyle = '#FFFBF2';
    ctx.fillRect(0, 0, W, H);
    // 横线
    ctx.strokeStyle = 'rgba(168,216,234,.35)';
    ctx.lineWidth = 2;
    for (var y = 190; y < H; y += 62) {
      ctx.beginPath();
      ctx.moveTo(90, y);
      ctx.lineTo(W - 90, y);
      ctx.stroke();
    }
    // 左侧竖线
    ctx.strokeStyle = 'rgba(255,154,162,.35)';
    ctx.beginPath();
    ctx.moveTo(150, 120);
    ctx.lineTo(150, H - 120);
    ctx.stroke();

    // 胶带
    ctx.save();
    ctx.translate(190, 120);
    ctx.rotate(-0.12);
    fillRR(ctx, -110, -30, 220, 60, 8, 'rgba(249,231,159,.72)');
    ctx.restore();
    ctx.save();
    ctx.translate(W - 190, H - 140);
    ctx.rotate(0.1);
    fillRR(ctx, -110, -30, 220, 60, 8, 'rgba(181,234,215,.72)');
    ctx.restore();

    label(ctx, '溯流光手账', 190, 260, '500 34px RoundCN, sans-serif', '#B0A79F', 'left');
    label(ctx, d.cat, W - 150, 260, '500 30px RoundCN, sans-serif', '#B0A79F', 'right');

    label(ctx, d.daysText, 200, 470, '400 44px RoundCN, sans-serif', '#9B9B9B', 'left');

    // 手绘圈
    ctx.save();
    ctx.strokeStyle = 'rgba(255,154,162,.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(540, 700, 300, 190, -0.05, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    label(ctx, String(d.num), W / 2, 780, '800 300px RoundNum, "Baloo 2", sans-serif', '#5D5D5D');
    label(ctx, '天', W / 2 + ctx.measureText(String(d.num)).width / 2 + 46, 780, '700 48px RoundCN, sans-serif', '#9B9B9B');

    label(ctx, d.emoji + ' ' + d.title, 200, 960, '700 66px RoundCN, sans-serif', '#5D5D5D', 'left');
    label(ctx, d.date + ' ' + d.week, 200, 1030, '400 34px RoundCN, sans-serif', '#A99F9A', 'left');
    label(ctx, d.lunar, 200, 1090, '400 32px RoundCN, sans-serif', '#BFB6B0', 'left');

    if (d.blessing) {
      label(ctx, '“' + d.blessing + '”', 200, 1180, '400 36px RoundCN, sans-serif', '#C08D7E', 'left');
    }
    if (d.sig) label(ctx, d.sig, W - 150, 1290, '400 30px RoundCN, sans-serif', '#B7AFA9', 'right');

    // 小贴纸
    starPath(ctx, W - 240, 600, 34, '#F9E79F');
    heartPath(ctx, W - 180, 960, 24, 'rgba(255,181,167,.8)');
  }

  function drawGradient(ctx, d) {
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#A8D8EA');
    g.addColorStop(0.55, '#C9D9EA');
    g.addColorStop(1, '#FFB5A7');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 柔光圆
    var rg = ctx.createRadialGradient(840, 260, 30, 840, 260, 420);
    rg.addColorStop(0, 'rgba(255,255,255,.55)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    // 毛玻璃卡片
    fillRR(ctx, 84, 180, W - 168, H - 360, 60, 'rgba(255,255,255,.26)');
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.lineWidth = 3;
    rr(ctx, 84, 180, W - 168, H - 360, 60);
    ctx.stroke();

    label(ctx, d.cat, W / 2, 320, '500 32px RoundCN, sans-serif', 'rgba(255,255,255,.9)');
    label(ctx, d.daysText, W / 2, 480, '400 42px RoundCN, sans-serif', 'rgba(255,255,255,.92)');
    label(ctx, String(d.num), W / 2, 830, '800 400px RoundNum, "Baloo 2", sans-serif', '#FFFFFF');
    label(ctx, '天', W / 2 + ctx.measureText(String(d.num)).width / 2 + 58, 830, '700 56px RoundCN, sans-serif', 'rgba(255,255,255,.92)');

    label(ctx, d.title, W / 2, 960, '700 72px RoundCN, sans-serif', '#FFFFFF');
    label(ctx, d.date + ' ' + d.week, W / 2, 1040, '400 36px RoundCN, sans-serif', 'rgba(255,255,255,.88)');
    label(ctx, d.lunar, W / 2, 1100, '400 32px RoundCN, sans-serif', 'rgba(255,255,255,.72)');

    if (d.blessing) label(ctx, '“' + d.blessing + '”', W / 2, 1180, '400 34px RoundCN, sans-serif', 'rgba(255,255,255,.92)');
    if (d.sig) label(ctx, d.sig, W / 2, 1290, '400 30px RoundCN, sans-serif', 'rgba(255,255,255,.85)');
    else label(ctx, '—— 溯流光 ——', W / 2, 1290, '400 28px RoundCN, sans-serif', 'rgba(255,255,255,.7)');
  }

  /* ---------------- 新增 4 套模板 ---------------- */
  function drawPoster(ctx, d) {
    ctx.fillStyle = '#FDF6F0';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#5D5D5D';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, 640);
    ctx.lineTo(0, 780);
    ctx.closePath();
    ctx.fill();

    label(ctx, d.cat, 96, 130, '500 34px RoundCN, sans-serif', 'rgba(255,255,255,.8)', 'left');
    label(ctx, d.daysText, 96, 210, '500 40px RoundCN, sans-serif', 'rgba(255,255,255,.7)', 'left');
    label(ctx, String(d.num), W / 2, 640, '800 430px RoundNum, "Baloo 2", sans-serif', '#FFF7F0');
    label(ctx, '天', W / 2 + ctx.measureText(String(d.num)).width / 2 + 62, 640, '700 58px RoundCN, sans-serif', 'rgba(255,247,240,.9)');

    label(ctx, d.title, 96, 930, '800 86px RoundCN, sans-serif', '#5D5D5D', 'left');
    label(ctx, d.date + ' ' + d.week, 96, 1010, '400 38px RoundCN, sans-serif', '#9B9B9B', 'left');
    label(ctx, d.lunar, 96, 1070, '400 32px RoundCN, sans-serif', '#BFB6B0', 'left');

    fillRR(ctx, 96, 1130, W - 192, 3, 2, 'rgba(93,93,93,.14)');
    if (d.blessing) label(ctx, '“' + d.blessing + '”', 96, 1200, '400 38px RoundCN, sans-serif', '#C08D7E', 'left');
    label(ctx, d.sig || '—— 溯流光 ——', 96, 1300, '400 30px RoundCN, sans-serif', '#C0B9B5', 'left');

    starPath(ctx, W - 170, 980, 40, '#F9E79F');
    heartPath(ctx, W - 250, 1080, 22, 'rgba(255,181,167,.75)');
  }

  function drawFilm(ctx, d) {
    ctx.fillStyle = '#262322';
    ctx.fillRect(0, 0, W, H);
    // 上下齿孔
    for (var x = 46; x < W - 40; x += 92) {
      fillRR(ctx, x, 40, 58, 30, 8, '#FDF6F0');
      fillRR(ctx, x, H - 70, 58, 30, 8, '#FDF6F0');
    }
    fillRR(ctx, 74, 110, W - 148, H - 220, 26, '#FFFDF8');

    label(ctx, 'FILM · ' + (d.cat || ''), W / 2, 200, '500 30px RoundCN, sans-serif', '#B7B0AC');
    label(ctx, d.daysText, W / 2, 340, '400 42px RoundCN, sans-serif', '#A99F9A');
    label(ctx, String(d.num), W / 2, 700, '800 340px RoundNum, "Baloo 2", sans-serif', '#5D5D5D');
    label(ctx, '天', W / 2 + ctx.measureText(String(d.num)).width / 2 + 50, 700, '700 50px RoundCN, sans-serif', '#A99F9A');
    label(ctx, d.title, W / 2, 830, '700 68px RoundCN, sans-serif', '#5D5D5D');
    label(ctx, d.date + ' ' + d.week, W / 2, 900, '400 34px RoundCN, sans-serif', '#9B9B9B');
    label(ctx, d.lunar, W / 2, 955, '400 30px RoundCN, sans-serif', '#BFB6B0');
    if (d.blessing) label(ctx, '“' + d.blessing + '”', W / 2, 1040, '400 34px RoundCN, sans-serif', '#C08D7E');
    label(ctx, d.sig || '—— 溯流光 ——', W / 2, 1180, '400 28px RoundCN, sans-serif', '#C0B9B5');

    // 日期角标
    label(ctx, d.date, 130, H - 130, '500 26px RoundCN, sans-serif', 'rgba(255,255,255,.55)', 'left');
  }

  function drawStamp(ctx, d) {
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = '#DCCDBD';
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 12]);
    rr(ctx, 64, 64, W - 128, H - 128, 34);
    ctx.stroke();
    ctx.restore();

    // 邮戳
    ctx.save();
    ctx.strokeStyle = 'rgba(196,112,122,.42)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(W - 240, 300, 132, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W - 240, 300, 104, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    label(ctx, 'POST', W - 240, 286, '700 30px RoundCN, sans-serif', 'rgba(196,112,122,.6)');
    label(ctx, d.date.replace(/年|月/g, '.').replace('日', ''), W - 240, 330, '500 23px RoundCN, sans-serif', 'rgba(196,112,122,.55)');

    label(ctx, d.emoji, 190, 330, '400 96px sans-serif', '#5D5D5D', 'left');
    label(ctx, d.daysText, 200, 470, '400 40px RoundCN, sans-serif', '#9B9B9B', 'left');
    label(ctx, String(d.num), 200, 800, '800 320px RoundNum, "Baloo 2", sans-serif', '#5D5D5D', 'left');
    label(ctx, '天', 200 + ctx.measureText(String(d.num)).width + 40, 800, '700 48px RoundCN, sans-serif', '#9B9B9B', 'left');

    label(ctx, d.title, 200, 940, '700 66px RoundCN, sans-serif', '#5D5D5D', 'left');
    label(ctx, d.date + ' ' + d.week, 200, 1010, '400 34px RoundCN, sans-serif', '#A99F9A', 'left');
    label(ctx, d.lunar, 200, 1066, '400 30px RoundCN, sans-serif', '#BFB6B0', 'left');
    if (d.blessing) label(ctx, '“' + d.blessing + '”', 200, 1150, '400 34px RoundCN, sans-serif', '#C08D7E', 'left');
    label(ctx, d.sig || '—— 溯流光 ——', W / 2, H - 150, '400 28px RoundCN, sans-serif', '#C0B9B5');
  }

  function drawSticker(ctx, d) {
    ctx.fillStyle = '#FFF8EE';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.shadowColor = 'rgba(180,150,140,.2)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 14;
    fillRR(ctx, 110, 210, W - 220, H - 420, 64, '#FFFFFF');
    ctx.restore();

    cloudPath(ctx, 240, 300, 180, 'rgba(168,216,234,.55)');
    cloudPath(ctx, W - 220, 1180, 150, 'rgba(255,181,167,.45)');
    starPath(ctx, W - 240, 330, 44, '#F9E79F');
    heartPath(ctx, 210, 1130, 30, 'rgba(255,154,162,.6)');
    starPath(ctx, 300, 470, 20, 'rgba(181,234,215,.9)');

    ctx.font = '400 92px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(d.emoji, W / 2, 420);

    label(ctx, d.daysText, W / 2, 540, '400 40px RoundCN, sans-serif', '#A99F9A');
    label(ctx, String(d.num), W / 2, 880, '800 360px RoundNum, "Baloo 2", sans-serif', '#5D5D5D');
    label(ctx, '天', W / 2 + ctx.measureText(String(d.num)).width / 2 + 54, 880, '700 52px RoundCN, sans-serif', '#A99F9A');

    label(ctx, d.title, W / 2, 990, '700 70px RoundCN, sans-serif', '#5D5D5D');
    label(ctx, d.date + ' ' + d.week, W / 2, 1060, '400 34px RoundCN, sans-serif', '#9B9B9B');
    if (d.blessing) label(ctx, '“' + d.blessing + '”', W / 2, 1140, '400 34px RoundCN, sans-serif', '#C08D7E');
    label(ctx, d.sig || '—— 溯流光 ——', W / 2, 1260, '400 28px RoundCN, sans-serif', '#C0B9B5');
  }

  /* 所有模板共用的一层「流光」：斜向光带 + 右上柔光，让整张图不是平的 */
  function overlaySheen(ctx) {
    ctx.save();
    var band = ctx.createLinearGradient(0, H, W * 0.95, 0);
    band.addColorStop(0, 'rgba(255,255,255,0)');
    band.addColorStop(0.40, 'rgba(255,255,255,0)');
    band.addColorStop(0.50, 'rgba(255,255,255,0.14)');
    band.addColorStop(0.60, 'rgba(255,255,255,0)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, W, H);

    var glow = ctx.createRadialGradient(W * 0.84, H * 0.10, 8, W * 0.84, H * 0.10, W * 0.62);
    glow.addColorStop(0, 'rgba(255,255,255,0.16)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    var shade = ctx.createLinearGradient(0, H * 0.62, 0, H);
    shade.addColorStop(0, 'rgba(120,96,86,0)');
    shade.addColorStop(1, 'rgba(120,96,86,0.05)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function draw(ctx, w0, h0, d, id) {
    if (!ctx) return;
    var s = w0 / W;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (id === 'simple') drawSimple(ctx, d);
    else if (id === 'journal') drawJournal(ctx, d);
    else if (id === 'gradient') drawGradient(ctx, d);
    else if (id === 'poster') drawPoster(ctx, d);
    else if (id === 'film') drawFilm(ctx, d);
    else if (id === 'stamp') drawStamp(ctx, d);
    else if (id === 'sticker') drawSticker(ctx, d);
    else drawCute(ctx, d);
    overlaySheen(ctx);
  }

  /* 关闭后主动缩小画布 backing store；不能只靠全局变量置空来等大 GC */
  function releaseCanvases(root) {
    if (!root) return;
    var list = root.querySelectorAll('canvas');
    Array.prototype.forEach.call(list, function (cv) {
      cv.width = 1;
      cv.height = 1;
    });
  }

  /* ---------------- 页面 ---------------- */
  function open(id) {
    var ev = Store.get(id);
    if (!ev) { UI.toast('这个日子已不存在'); return; }
    if (screen) UI.closeScreen(screen);
    evId = id;
    tpl = 'cute';
    TP.forEach(function (t) { if (t.id === ev.style) tpl = t.id; });

    var html =
      '<div class="screen-head">' +
      '<button class="icon-btn plain" id="sBack">' + icon('back', 20) + '</button>' +
      '<div class="title">分享卡片</div>' +
      '</div>' +
      '<div class="share-wrap">' +
      '<div class="share-preview" id="previewBox"><canvas id="shareCanvas"></canvas></div>' +
      '<div class="tpl-row" id="tplRow">' + TP.map(function (t) {
        return '<div class="tpl-item ' + (t.id === tpl ? 'active' : '') + '" data-tpl="' + t.id + '">' +
          '<canvas width="152" height="202" data-thumb="' + t.id + '"></canvas>' +
          '<div style="margin-top:5px">' + t.name + '</div></div>';
      }).join('') + '</div>' +
      '<div class="field" style="margin-bottom:14px">' +
      '<div class="field-label">个人签名（可选，显示在卡片底部）</div>' +
      '<input class="input" id="sigInput" maxlength="20" placeholder="可留空" value="' + esc(Store.settings().shareSig || '') + '">' +
      '</div>' +
      '<div class="share-actions">' +
      '<button class="btn btn-blue" id="btnSaveImg">' + icon('download', 18) + '保存到相册</button>' +
      '<button class="btn btn-primary" id="btnShareImg">' + icon('share', 18) + '分享</button>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block" id="btnShareText" style="margin-top:10px">' + icon('msg', 18) + '只分享文字</button>' +
      '<div class="wheel-hint" style="text-align:center;margin-top:12px">左右滑动预览可切换模板 · 无任何水印</div>' +
      '</div>';

    var root = UI.openScreen(html, function (s) {
      screen = s;
      s.__alive = true;
      canvas = $('#shareCanvas', s);
      s.__mainCanvas = canvas;
      var d = dataOf(Store.get(evId));
      canvas.width = W;
      canvas.height = H;

      function redraw() {
        if (s.__closed || !s.__alive) return;
        var current = Store.get(evId);
        if (!current) return;
        var dd = dataOf(current);
        draw(canvas.getContext('2d'), W, H, dd, tpl);
        $$('.tpl-item', s).forEach(function (el) {
          el.classList.toggle('active', el.getAttribute('data-tpl') === tpl);
        });
      }

      /* 主图先显示，缩略图每帧一张，避免打开时 9 张卡片一起堵住主线程 */
      function drawThumbs() {
        var list = $$('canvas[data-thumb]', s);
        var i = 0;
        s.__thumbsPending = false;
        function next() {
          s.__thumbFrame = 0;
          if (s.__closed || !s.__alive) return;
          if (s.classList.contains('covered')) { s.__thumbsPending = true; return; }
          if (i >= list.length) return;
          var cv = list[i++];
          draw(cv.getContext('2d'), 152, 202, d, cv.getAttribute('data-thumb'));
          s.__thumbFrame = w.requestAnimationFrame(next);
        }
        s.__thumbFrame = w.requestAnimationFrame(next);
      }
      s.__drawThumbs = drawThumbs;

      $('#sBack', s).onclick = function () { UI.closeScreen(s); };

      $$('.tpl-item', s).forEach(function (el) {
        el.onclick = function () {
          tpl = el.getAttribute('data-tpl');
          redraw();
          UI.haptic(8);
        };
      });

      var sig = $('#sigInput', s);
      sig.addEventListener('change', function () {
        Store.setSetting('shareSig', sig.value.trim());
        redraw();
      });

      $('#btnSaveImg', s).onclick = function () {
        var url = canvas.toDataURL('image/png');
        Native2.saveImage(url, 'countdown-' + evId);
      };
      $('#btnShareImg', s).onclick = function () {
        var url = canvas.toDataURL('image/png');
        Native2.shareImage(url, 'countdown-' + evId);
      };
      $('#btnShareText', s).onclick = function () {
        var dd = dataOf(Store.get(evId));
        Native2.shareText(dd.text + '\n' + dd.date + ' ' + dd.week + '\n' + dd.lunar +
          (dd.sig ? '\n—— ' + dd.sig : ''));
      };

      // 左右滑动切换模板
      var startX = 0, startY = 0, tracking = false;
      var box = $('#previewBox', s);
      box.addEventListener('touchstart', function (e) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        tracking = true;
      }, { passive: true });
      box.addEventListener('touchend', function (e) {
        if (!tracking) return;
        tracking = false;
        var t = e.changedTouches[0];
        var dx = t.clientX - startX, dy = t.clientY - startY;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
          var i = 0;
          TP.forEach(function (x, k) { if (x.id === tpl) i = k; });
          i = (i + (dx < 0 ? 1 : TP.length - 1)) % TP.length;
          tpl = TP[i].id;
          redraw();
          UI.haptic(8);
        }
      }, { passive: true });

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () {
          if (!s.__closed && s.__alive) { redraw(); drawThumbs(); }
        });
      } else {
        redraw();
        drawThumbs();
      }
    }, {
      resume: function (s) {
        if (s.__thumbsPending && s.__drawThumbs) s.__drawThumbs();
      },
      close: function (s) {
        s.__alive = false;
        if (s.__thumbFrame) { w.cancelAnimationFrame(s.__thumbFrame); s.__thumbFrame = 0; }
        s.__drawThumbs = null;
        if (screen === s) { screen = null; canvas = null; }
      },
      dispose: function (s) {
        releaseCanvases(s);
        s.__mainCanvas = null;
      }
    });
    screen = root;
  }

  w.Share = { open: open };
})(window);
