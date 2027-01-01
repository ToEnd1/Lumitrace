/* 首页皮肤：跟随节气 / 节日 / 季节换背景与飘落装饰 */
(function (w) {
  'use strict';

  var UI = w.UI, Store = w.Store, Lunar = w.Lunar, Festival = w.Festival;
  var $ = UI.$, esc = UI.esc;

  function S(emoji, a, b, accent, deco, name) {
    return { emoji: emoji, a: a, b: b, accent: accent, deco: deco || emoji, name: name || '' };
  }

  var SEASON = {
    spring: S('🌸', '#FFF2F4', '#F9E5E9', '#E79AA8', '🌸', '春天'),
    summer: S('🌿', '#EFFAF5', '#E1F3EB', '#7FBE9E', '🌿', '夏天'),
    autumn: S('🍂', '#FDF5E9', '#F8E8D3', '#C99E68', '🍂', '秋天'),
    winter: S('❄️', '#F1F6FA', '#E5EEF6', '#96AFC6', '❄️', '冬天')
  };

  var TERM = {
    '立春': S('🌱', '#F4FAF0', '#E8F5DF', '#87B874', '🌱'),
    '雨水': S('🌧️', '#F0F6FB', '#E3EEF7', '#8FB8D0', '💧'),
    '惊蛰': S('🐛', '#F3FAF0', '#E6F5DF', '#8CBF7A', '🌱'),
    '春分': S('🌸', '#FFF2F4', '#F9E5E9', '#E79AA8', '🌸'),
    '清明': S('🌿', '#F1F8F4', '#E5F2EA', '#8FBFA3', '🌿'),
    '谷雨': S('🌾', '#F6F9EF', '#EBF3DD', '#A2BF7A', '🌾'),
    '立夏': S('🍀', '#EFF8F6', '#E2F2EF', '#8FBDB6', '🍀'),
    '小满': S('🌾', '#FBF7EC', '#F5EEDA', '#C9AE6B', '🌾'),
    '芒种': S('🌊', '#EDF6FB', '#DFEEF8', '#7FB2D0', '🐚'),
    '夏至': S('☀️', '#FFF7E8', '#FCEED2', '#E7B55B', '☀️'),
    '小暑': S('🌤️', '#FFF3EC', '#FCE7DB', '#E79A82', '🌤️'),
    '大暑': S('🔥', '#FFF0F4', '#FCE2EC', '#E58BA8', '🔥'),
    '立秋': S('🍃', '#FBF8EC', '#F3EFD9', '#BCB26C', '🍃'),
    '处暑': S('🌬️', '#F7F8F1', '#EDEFE0', '#A9B077', '🌬️'),
    '白露': S('💧', '#F3F9F7', '#E7F2EF', '#8FBFB4', '💧'),
    '秋分': S('🍂', '#FDF4E7', '#F8E8D2', '#C9A06B', '🍂'),
    '寒露': S('🍁', '#FCEFE9', '#F7DED3', '#CB8162', '🍁'),
    '霜降': S('🌫️', '#F7F6F2', '#EDEBE2', '#A8A390', '🌫️'),
    '立冬': S('🧣', '#F2F5F9', '#E6EDF4', '#93A7BD', '☁️'),
    '小雪': S('🌨️', '#F4F8FB', '#E9F1F7', '#9DB6CB', '❄️'),
    '大雪': S('❄️', '#F3F7FB', '#E7F0F7', '#96AFC7', '❄️'),
    '冬至': S('🥟', '#F6F8FA', '#ECF1F5', '#A0AEBD', '❄️'),
    '小寒': S('🧊', '#EEF4F9', '#E3EDF6', '#8FAEC8', '❄️'),
    '大寒': S('🧊', '#F0F4F9', '#E5EDF6', '#93ADC6', '❄️')
  };

  var FEST = {
    '春节': S('🧨', '#FFF3EE', '#FBE2DB', '#E2705C', '🧨'),
    '除夕': S('🎆', '#FFF3EE', '#FBE2DB', '#E2705C', '🎆'),
    '元宵节': S('🏮', '#FFF6E9', '#FBEBD3', '#DFA458', '🏮'),
    '龙抬头': S('🐉', '#F4F8F1', '#E7F1E1', '#84AE72', '🐉'),
    '端午节': S('🥟', '#F0F8F1', '#E1F0E5', '#6FA985', '🐲'),
    '七夕节': S('💫', '#F5F1FB', '#E9E1F6', '#8E7BBF', '💫'),
    '中元节': S('🕯️', '#F2F4F8', '#E6EAF1', '#8194AC', '🕯️'),
    '中秋节': S('🌕', '#FFF8EA', '#F9EDD4', '#D9A85C', '🌕'),
    '重阳节': S('🍁', '#FDF2E9', '#F7E2D2', '#C98765', '🍁'),
    '腊八节': S('🥣', '#FBF3E8', '#F4E7D4', '#B99069', '🥣'),
    '小年': S('🏮', '#FFF4EC', '#FAE4D6', '#DE8F65', '🏮'),
    '元旦': S('🎊', '#FFF1F4', '#FBE0E7', '#DD7E97', '🎊'),
    '情人节': S('💗', '#FFF0F4', '#FBDDE6', '#E57594', '💗'),
    '妇女节': S('🌷', '#FFF2F5', '#FBE3EA', '#E1839C', '🌷'),
    '植树节': S('🌱', '#F2FAF1', '#E3F4DF', '#7FB86B', '🌱'),
    '愚人节': S('🃏', '#F6F2FB', '#EAE2F6', '#9B86C4', '🃏'),
    '劳动节': S('🛠️', '#FFF6EC', '#FAEAD5', '#D99A5F', '🛠️'),
    '青年节': S('🌟', '#FFF8E9', '#FAF0D2', '#D8B45C', '🌟'),
    '儿童节': S('🎈', '#EFF8FF', '#DFF0FC', '#6FA9D6', '🎈'),
    '建党节': S('🚩', '#FFF1EE', '#FADFD8', '#D4695A', '🚩'),
    '建军节': S('🎖️', '#F3F7EF', '#E5EFDD', '#7FA468', '🎖️'),
    '教师节': S('📖', '#F6F3EC', '#ECE5D8', '#A9906A', '📖'),
    '国庆节': S('🇨🇳', '#FFF0EE', '#FADCD6', '#D4614F', '🇨🇳'),
    '光棍节': S('🛍️', '#F1F5FB', '#E3ECF7', '#7C9DC4', '🛍️'),
    '平安夜': S('🍎', '#F2F8F2', '#E2F1E4', '#679E76', '🍎'),
    '圣诞节': S('🎄', '#F0F8F2', '#DFF0E4', '#5F9C79', '🎄')
  };

  var ALL = {};
  (function () {
    for (var k in SEASON) if (SEASON.hasOwnProperty(k)) ALL['season:' + k] = SEASON[k];
    for (var t in TERM) if (TERM.hasOwnProperty(t)) ALL['term:' + t] = TERM[t];
    for (var f in FEST) if (FEST.hasOwnProperty(f)) ALL['fest:' + f] = FEST[f];
  })();

  /* ---------- 今天匹配哪个主题 ---------- */
  function festToday() {
    var t = new Date(), m = t.getMonth() + 1, d = t.getDate(), y = t.getFullYear();
    var lists = [];
    try {
      lists = lists.concat(Festival.lunarFestsOf(y), Festival.solarFestsOf(y),
        Festival.lunarFestsOf(y - 1), Festival.solarFestsOf(y - 1));
    } catch (e) { return ''; }
    for (var i = 0; i < lists.length; i++) {
      var s = lists[i].solar;
      if (s && s.m === m && s.d === d && FEST[lists[i].name]) return lists[i].name;
    }
    return '';
  }

  function termToday() {
    var t = new Date();
    try {
      var n = Lunar.solarTermOn(t.getFullYear(), t.getMonth() + 1, t.getDate());
      return n && TERM[n] ? n : '';
    } catch (e) { return ''; }
  }

  function seasonKey() {
    var m = new Date().getMonth() + 1;
    if (m >= 3 && m <= 5) return 'spring';
    if (m >= 6 && m <= 8) return 'summer';
    if (m >= 9 && m <= 11) return 'autumn';
    return 'winter';
  }

  function auto() {
    var f = festToday();
    if (f) return { key: 'fest:' + f, name: f, kind: '节日', skin: FEST[f] };
    var tm = termToday();
    if (tm) return { key: 'term:' + tm, name: tm, kind: '节气', skin: TERM[tm] };
    var sk = seasonKey();
    return { key: 'season:' + sk, name: SEASON[sk].name, kind: '季节', skin: SEASON[sk] };
  }

  function current() {
    var set = (Store && Store.settings()) || {};
    var pick = set.skin || 'auto';
    if (pick !== 'auto' && ALL[pick]) {
      var name = pick.split(':')[1];
      var kind = pick.indexOf('season:') === 0 ? '季节' : (pick.indexOf('term:') === 0 ? '节气' : '节日');
      return { key: pick, name: name, kind: kind, skin: ALL[pick], manual: true };
    }
    return auto();
  }

  /* ---------- 首页顶部小标签 ---------- */
  /* ---------- 飘落装饰 ---------- */
  var cv = null, ctx = null, parts = [], raf = 0, last = 0, lastPaint = 0, seededFor = '', decoGlyph = '';

  function seed() {
    parts = [];
    // 14 个就够了：每个都要 fillText 一次，数量翻倍最容易让低端机掉帧
    for (var i = 0; i < 14; i++) {
      parts.push({
        x: Math.random(), y: Math.random(),
        size: 12 + Math.random() * 12,
        vy: 10 + Math.random() * 18,
        ph: Math.random() * 6.28,
        sway: 8 + Math.random() * 16,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 0.9,
        alpha: 0.4 + Math.random() * 0.45
      });
    }
  }

  function startDeco(page, s) {
    var anim = (!Store || Store.settings().anim !== false);
    if (!anim || !s.deco) return;
    // 简洁模式不要这层飘落装饰，也别建画布、别起渲染循环
    if (document.documentElement.getAttribute('data-ui') === 'simple') return;
    if (!cv) {
      cv = document.createElement('canvas');
      cv.id = 'skinSky';
      cv.setAttribute('aria-hidden', 'true');
    }
    if (cv.parentNode !== page) page.insertBefore(cv, page.firstChild);

    var band = Math.min(440, Math.round((w.innerHeight || 640) * 0.62));
    var dpr = Math.min(1.5, w.devicePixelRatio || 1);
    var width = page.clientWidth || (w.innerWidth || 360);
    if (cv.width !== Math.round(width * dpr) || cv.height !== Math.round(band * dpr)) {
      cv.width = Math.round(width * dpr);
      cv.height = Math.round(band * dpr);
      cv.style.width = '100%';
      cv.style.height = band + 'px';
    }
    ctx = cv.getContext ? cv.getContext('2d') : null;
    if (!ctx) return;

    if (seededFor !== s.key) { seededFor = s.key; seed(); }
    decoGlyph = s.deco;
    if (!raf) {
      last = 0;
      lastPaint = 0;
      raf = w.requestAnimationFrame(loop);
    }
  }

  function loop(ts) {
    raf = 0;
    var page = document.querySelector('#page-home');
    if (!page || !ctx || !cv || !cv.parentNode) return;
    var visible = page.classList.contains('active') && !document.hidden &&
      document.documentElement.getAttribute('data-ui') !== 'simple' &&
      !document.documentElement.classList.contains('is-scrolling') &&
      !document.documentElement.classList.contains('has-screen') &&
      !document.documentElement.classList.contains('overlay-open') &&
      page.scrollTop < (cv.height || 0);
    // 不在首页 / 被页面盖住 / 抽屉打开 / 在滑动 / 已经滚过画布：先不画
    if (!visible) {
      w.setTimeout(function () {
        if (!raf && cv && cv.parentNode) raf = w.requestAnimationFrame(loop);
      }, 400);
      return;
    }
    // 飘落装饰本身很慢，不需要跟着 120Hz 重画；限到 ~30fps，把帧预算留给滚动和交互
    if (lastPaint && ts - lastPaint < 33) {
      raf = w.requestAnimationFrame(loop);
      return;
    }
    lastPaint = ts;
    if (!last) last = ts;
    var dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;

    var dpr = Math.min(1.5, w.devicePixelRatio || 1);
    var W = cv.width / dpr;
    var H = cv.height / dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.y += (p.vy * dt) / H;
      p.ph += dt * 1.4;
      p.rot += p.vr * dt;
      if (p.y > 1.08) { p.y = -0.08; p.x = Math.random(); }
      var x = p.x * W + Math.sin(p.ph) * p.sway;
      var y = p.y * H;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.font = p.size + 'px serif';
      ctx.fillText(decoGlyph, 0, 0);
      ctx.restore();
    }
    raf = w.requestAnimationFrame(loop);
  }

  function applyHome() {
    var page = document.querySelector('#page-home');
    if (!page) return;
    // 简洁模式：把画布和渲染循环一起收掉，不占合成也不占 CPU
    if (document.documentElement.getAttribute('data-ui') === 'simple') {
      if (raf) { w.cancelAnimationFrame(raf); raf = 0; }
      if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
      return;
    }
    var s = current();
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    page.style.background = dark ? '' : 'linear-gradient(180deg, ' + s.skin.a + ' 0%, ' + s.skin.b + ' 40%, #FAF7F2 82%)';
    // 关掉动效时保留渐变底色，但把飘落画布收掉，别让它在后台继续画
    if (Store.settings().anim === false) {
      if (raf) { w.cancelAnimationFrame(raf); raf = 0; }
      if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
      return;
    }
    startDeco(page, { key: s.key, deco: s.skin.deco });
  }

  /* 释放画布与循环：低内存或切到简洁模式时调用，下次 applyHome 会重新建 */
  function release() {
    if (raf) { w.cancelAnimationFrame(raf); raf = 0; }
    if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
  }

  /* ---------- 皮肤选择 ---------- */
  function itemHTML(key, name, s, active) {
    return '<button class="sk-item' + (active ? ' on' : '') + '" data-skin="' + esc(key) + '">' +
      '<span class="sk-sw" style="background:linear-gradient(135deg,' + s.a + ',' + s.b + ')">' + s.emoji + '</span>' +
      '<span class="sk-name">' + esc(name) + '</span>' +
      '</button>';
  }

  function picker() {
    var c = current();
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="skBack">' + UI.icon('back', 20) + '</button>' +
      '<div class="title">首页皮肤</div></div>' +
      '<div class="sk-body">' +
      '<button class="sk-auto' + (c.manual ? '' : ' on') + '" id="skAuto">' +
      '跟随今天 <span>节日优先，其次节气，最后按季节</span></button>' +
      '<div class="sk-sec">季节</div><div class="sk-grid">' + itemHTML('season:spring', '春天', SEASON.spring, c.key === 'season:spring') +
      itemHTML('season:summer', '夏天', SEASON.summer, c.key === 'season:summer') +
      itemHTML('season:autumn', '秋天', SEASON.autumn, c.key === 'season:autumn') +
      itemHTML('season:winter', '冬天', SEASON.winter, c.key === 'season:winter') + '</div>' +
      '<div class="sk-sec">二十四节气</div><div class="sk-grid">' + Object.keys(TERM).map(function (n) {
        return itemHTML('term:' + n, n, TERM[n], c.key === 'term:' + n);
      }).join('') + '</div>' +
      '<div class="sk-sec">节日</div><div class="sk-grid">' + Object.keys(FEST).map(function (n) {
        return itemHTML('fest:' + n, n, FEST[n], c.key === 'fest:' + n);
      }).join('') + '</div>' +
      '<div class="sk-tip">皮肤只影响首页背景和飘落装饰，不改变文字与功能；关闭「动画」后不会飘落。</div>' +
      '</div>';

    UI.openScreen(html, function (root) {
      var back = $('#skBack', root);
      if (back) back.onclick = function () { UI.closeScreen(root); };
      var au = $('#skAuto', root);
      if (au) {
        au.onclick = function () {
          Store.setSetting('skin', 'auto');
          refresh();
          UI.closeScreen(root);
          UI.toast('已跟随今天');
        };
      }
      var items = root.querySelectorAll('[data-skin]');
      Array.prototype.forEach.call(items, function (b) {
        b.onclick = function () {
          Store.setSetting('skin', b.getAttribute('data-skin'));
          refresh();
          UI.closeScreen(root);
          UI.toast('皮肤已切换');
        };
      });
    });
  }

  function refresh() {
    if (w.Home) w.Home.render();
    else applyHome();
  }

  w.Skin = {
    current: current,
    applyHome: applyHome,
    release: release,
    picker: picker,
    refresh: refresh,
    ALL: ALL
  };
})(window);
