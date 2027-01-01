/* 添加 / 编辑日子：底部抽屉 + 滚轮日期 + 全部字段 */
(function (w) {
  'use strict';

  var UI = w.UI, Calc = w.Calc, Store = w.Store, Native2 = w.Native2, Lunar = w.Lunar;
  var $ = UI.$, $$ = UI.$$, esc = UI.esc, icon = UI.icon;

  var GRADS = [
    { id: 'auto', name: '自动', css: 'linear-gradient(150deg,#EAF7FC,#CBE7F3)' },
    { id: 'g1', name: '雾霾蓝', css: 'linear-gradient(150deg,#DCEFF7,#A8D8EA)' },
    { id: 'g2', name: '蜜桃粉', css: 'linear-gradient(150deg,#FFE5DE,#FFB5A7)' },
    { id: 'g3', name: '奶油黄', css: 'linear-gradient(150deg,#FDF3CE,#F9E79F)' },
    { id: 'g4', name: '薄荷绿', css: 'linear-gradient(150deg,#DCF5EC,#B5EAD7)' },
    { id: 'g5', name: '樱花粉', css: 'linear-gradient(150deg,#FFE7EC,#FFC2CE)' },
    { id: 'g6', name: '雾紫', css: 'linear-gradient(150deg,#EDE7F6,#CFC3E8)' },
    { id: 'g7', name: '杏子橙', css: 'linear-gradient(150deg,#FFEEDD,#FFD3AE)' },
    { id: 'g8', name: '雨后青', css: 'linear-gradient(150deg,#E2F2F1,#B7DEDB)' }
  ];
  w.GRADS = GRADS;

  var COLORS = ['#A8D8EA', '#FFB5A7', '#F9E79F', '#B5EAD7', '#FFDAC1', '#FF9AA2', '#CFC3E8', '#B7DEDB'];
  var EMOJIS = ['🎂', '📚', '💗', '🎉', '✈️', '💼', '✨', '🌸', '🎤', '🧨', '🎊', '🎓', '💐', '🎮', '☕️', '🏖️', '🐰', '🍰', '🌈', '♪'];
  var REMIND_PRESET = [30, 14, 7, 3, 1, 0];

  var draft = null;
  var editingId = null;
  var nlpText = '';

  /* 自然语言解析结果套用到草稿 */
  function applyNLP(r) {
    var d = Calc.parseISO(r.date);
    draft.solar = { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
    if (r.lunar) {
      draft.cal = 'lunar';
      draft.lunar = { y: r.lunar.y, m: r.lunar.m, d: r.lunar.d, leap: !!r.lunar.leap };
    } else {
      draft.cal = 'solar';
      var l = Lunar.solarToLunar(draft.solar.y, draft.solar.m, draft.solar.d);
      if (l) draft.lunar = { y: l.y, m: l.m, d: l.d, leap: !!l.isLeap };
    }
    if (r.repeat && r.repeat !== 'none') draft.repeat = r.repeat;
    if (r.repeat === 'every_n' && r.everyN) draft.everyN = r.everyN;
    renderSheet();
  }

  function todaySolar() {
    var t = new Date();
    return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() };
  }

  function freshDraft() {
    var t = todaySolar();
    var l = Lunar.solarToLunar(t.y, t.m, t.d);
    return {
      title: '', emoji: '✨', cal: 'solar',
      solar: t,
      lunar: l ? { y: l.y, m: l.m, d: l.d, leap: !!l.isLeap } : { y: t.y, m: 1, d: 1, leap: false },
      cat: 'cat_other', repeat: 'none', everyN: 30, mode: 'down',
      note: '', blessing: '', color: '',
      cover: { kind: 'auto', value: '' },
      style: 'cute',
      reminders: { on: false, days: [3, 1, 0], time: (Store.settings().notify && Store.settings().notify.time) || '09:00' },
      locked: false, pwd: '',
      card: { tag: true, lunar: true, blessing: true, meta: true, radius: 26, opacity: 1 },
      capsule: { on: false, at: isoAfterDays(365), to: '', text: '' }
    };
  }

  function isoAfterDays(n) {
    var d = new Date();
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function repeatHintText() {
    if (draft.repeat === 'year') return '生日 / 节日会自动计算下一次出现的日期';
    if (draft.repeat === 'every_n') return '从起始日算起每 N 天一次，不会因为上次晚了而漂移';
    if (draft.repeat === 'month') return '每月同一天，小月自动顺延到月末';
    if (draft.repeat === 'week') return '每周同一天';
    return '到这天就停止，不会自动顺延';
  }

  function open(id, prefillDate) {
    editingId = id || null;
    var ev = id ? Store.get(id) : null;
    if (ev) {
      var l = ev.lunar;
      if (!l) {
        var t = Calc.parseISO(ev.date);
        var ll = Lunar.solarToLunar(t.getFullYear(), t.getMonth() + 1, t.getDate());
        l = ll ? { y: ll.y, m: ll.m, d: ll.d, leap: !!ll.isLeap } : { y: t.getFullYear(), m: 1, d: 1, leap: false };
      }
      draft = {
        title: ev.title, emoji: ev.emoji, cal: ev.cal,
        solar: (function () { var d = Calc.parseISO(ev.date); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }; })(),
        lunar: { y: l.y, m: l.m, d: l.d, leap: !!l.leap },
        cat: ev.cat, repeat: ev.repeat, everyN: ev.everyN || 30, mode: ev.mode || 'down', note: ev.note, blessing: ev.blessing || '',
        color: ev.color || '',
        cover: ev.cover && ev.cover.kind !== 'auto' ? { kind: ev.cover.kind, value: ev.cover.value } : { kind: 'auto', value: '' },
        style: ev.style || 'cute',
        reminders: {
          on: !!ev.reminders.on,
          days: (ev.reminders.days || [3, 1, 0]).slice(),
          time: ev.reminders.time || '09:00'
        },
        locked: !!ev.locked, pwd: ev.pwd || '',
        card: ev.card || { tag: true, lunar: true, blessing: true, meta: true, radius: 26, opacity: 1 },
        capsule: (function () {
          var cp = Store.capsules().filter(function (c) { return c.eventId === ev.id; })[0];
          return cp
            ? { on: true, at: cp.openAt, to: cp.to || '', text: cp.content || '' }
            : { on: false, at: isoAfterDays(365), to: '', text: '' };
        })()
      };
    } else {
      draft = freshDraft();
      if (prefillDate) {
        var p = prefillDate instanceof Date ? prefillDate : Calc.parseISO(prefillDate);
        draft.solar = { y: p.getFullYear(), m: p.getMonth() + 1, d: p.getDate() };
        var l2 = Lunar.solarToLunar(draft.solar.y, draft.solar.m, draft.solar.d);
        if (l2) draft.lunar = { y: l2.y, m: l2.m, d: l2.d, leap: !!l2.isLeap };
      }
    }
    renderSheet();
  }

  /* ---------- 视图 ---------- */
  function wheelItems() {
    var out = {};
    if (draft.cal === 'solar') {
      var years = [], months = [], days = [];
      for (var y = 1901; y <= 2099; y++) years.push(y + '年');
      for (var m = 1; m <= 12; m++) months.push(m + '月');
      var dim = new Date(draft.solar.y, draft.solar.m, 0).getDate();
      if (draft.solar.d > dim) draft.solar.d = dim;
      for (var d = 1; d <= dim; d++) days.push(d + '日');
      out = {
        years: years, months: months, days: days,
        yi: draft.solar.y - 1901, mi: draft.solar.m - 1, di: draft.solar.d - 1
      };
    } else {
      var lyears = [], lmonths = [], ldays = [];
      for (var ly = 1901; ly <= 2049; ly++) lyears.push(ly + '年');
      var ms = Lunar.monthsOfYear(draft.lunar.y);
      var mi = 0, curIdx = 0;
      ms.forEach(function (mo, i) {
        lmonths.push(Lunar.monthName(mo.m, mo.isLeap));
        if (mo.m === draft.lunar.m && mo.isLeap === !!draft.lunar.leap) { mi = i; curIdx = i; }
      });
      var maxDay = ms[curIdx] ? ms[curIdx].days : 30;
      if (draft.lunar.d > maxDay) draft.lunar.d = maxDay;
      for (var ld = 1; ld <= maxDay; ld++) ldays.push(Lunar.dayName(ld));
      out = {
        years: lyears, months: lmonths, days: ldays,
        yi: draft.lunar.y - 1901, mi: mi, di: draft.lunar.d - 1
      };
    }
    return out;
  }

  function colHTML(name, items, sel) {
    var h = '<div class="wheel-col" data-col="' + name + '">';
    for (var i = 0; i < items.length; i++) {
      h += '<div class="wheel-item' + (i === sel ? ' on' : '') + '" data-i="' + i + '">' + esc(items[i]) + '</div>';
    }
    return h + '</div>';
  }

  function hintText() {
    var s;
    if (draft.cal === 'lunar') {
      var sol = Lunar.lunarToSolar(draft.lunar.y, draft.lunar.m, draft.lunar.d, draft.lunar.leap);
      if (!sol) return '日期超出范围';
      var fest = Lunar.festival({ y: draft.lunar.y, m: draft.lunar.m, d: draft.lunar.d, isLeap: draft.lunar.leap });
      s = '公历 ' + sol.y + ' 年 ' + sol.m + ' 月 ' + sol.d + ' 日';
      if (fest) s += ' · ' + fest;
    } else {
      var l = Lunar.describe(draft.solar.y, draft.solar.m, draft.solar.d);
      s = '农历 ' + l.text;
      if (l.festival) s += ' · ' + l.festival;
    }
    return s;
  }

  function cardToggle(id, label, on) {
    return '<div class="setting-row">' +
      '<div class="grow"><div style="font-size:.9rem">' + label + '</div></div>' +
      '<div class="switch ' + (on ? 'on' : '') + '" data-card-toggle="' + id + '"></div>' +
      '</div>';
  }

  function sheetHTML() {
    var wi = wheelItems();
    var cats = Store.categories().map(function (c) {
      return '<button class="chip pick ' + (draft.cat === c.id ? 'active' : '') + '" data-cat="' + esc(c.id) + '">' +
        esc(c.emoji) + ' ' + esc(c.name) + '</button>';
    }).join('');

    var repeatOpts = [['none', '不重复'], ['year', '每年'], ['month', '每月'], ['week', '每周'], ['every_n', '每 N 天']];
    var repeatHTML = repeatOpts.map(function (o) {
      return '<button data-repeat="' + o[0] + '" class="' + (draft.repeat === o[0] ? 'active' : '') + '">' + o[1] + '</button>';
    }).join('');

    var colorsHTML = '<button class="swatch auto ' + (!draft.color ? 'on' : '') + '" data-color="">自动</button>' +
      COLORS.map(function (c) {
        return '<button class="swatch ' + (draft.color === c ? 'on' : '') + '" data-color="' + c + '" style="background:' + c + '"></button>';
      }).join('');

    var gradsHTML = GRADS.map(function (g) {
      var on = (!draft.cover.value && g.id === 'auto') || (draft.cover.kind === 'gradient' && draft.cover.value === g.id);
      var bg = g.id === 'auto' ? 'linear-gradient(150deg,#EAF7FC,#CBE7F3)' : g.css;
      return '<button class="grad-item ' + (on ? 'on' : '') + '" data-grad="' + g.id + '" style="background:' + bg + '" title="' + esc(g.name) + '"></button>';
    }).join('');
    var photoOn = draft.cover.kind === 'photo' && draft.cover.value;
    var photoUrl = photoOn ? (w.ImgDB ? w.ImgDB.url(draft.cover.value) : draft.cover.value) : '';
    gradsHTML += '<button class="grad-item photo-add ' + (photoOn ? 'on' : '') + '" id="pickPhoto" ' +
      (photoUrl ? 'style="background-image:url(' + photoUrl + ');background-size:cover;background-position:center;color:#fff"' : '') +
      '>' + (photoOn ? '换图' : '相册') + '</button>';

    var styleHTML = [['simple', '简约', 'linear-gradient(150deg,#FFFFFF,#F6F3F1)'],
      ['cute', '可爱', 'linear-gradient(150deg,#FFF6E6,#FFD9CE)'],
      ['journal', '手账', 'linear-gradient(150deg,#FFF8EC,#EFE2CE)'],
      ['gradient', '渐变', 'linear-gradient(150deg,#DCEFF7,#FFB5A7)']].map(function (s) {
      return '<button class="style-item ' + (draft.style === s[0] ? 'on' : '') + '" data-style="' + s[0] + '">' +
        '<div class="thumb" style="background:' + s[2] + '">天</div>' + s[1] + '</button>';
    }).join('');

    var daysChips = REMIND_PRESET.concat(draft.reminders.days.filter(function (d) {
      return REMIND_PRESET.indexOf(d) < 0;
    })).sort(function (a, b) { return b - a; }).map(function (d) {
      var on = draft.reminders.days.indexOf(d) >= 0;
      return '<button class="remind-day ' + (on ? 'on' : '') + '" data-day="' + d + '">' +
        (d === 0 ? '当天' : '提前 ' + d + ' 天') + '</button>';
    }).join('') + '<button class="remind-day" id="addCustomDay">＋ 自定义</button>';

    return '<div class="sheet-head">' +
      '<span class="grabber"></span>' +
      '<span class="title">' + (editingId ? '编辑日子' : '添加日子') + '</span>' +
      '<button class="icon-btn plain" id="sheetClose">' + icon('close', 20) + '</button>' +
      '</div>' +
      '<div class="sheet-body">' +

      '<div class="ed-group">这个日子</div>' +
      '<div class="edit-section">' +
      '<div class="cap">' + icon('sparkle', 14) + '一句话添加</div>' +
      '<div class="row" style="gap:8px">' +
      '<input class="input grow" id="nlpInput" maxlength="30" placeholder="下周三 / 三天后 / 农历八月十五">' +
      '<button class="btn btn-sm btn-blue" id="nlpApply">套用</button>' +
      '</div>' +
      '<div class="wheel-hint" id="nlpHint">支持「下周三」「每 30 天」「5月1日」「明年」这些说法</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="title-input-row">' +
      '<input class="input" id="edTitle" maxlength="24" placeholder="输入日子名称" value="' + esc(draft.title) + '">' +
      '</div>' +
      '<div class="emoji-quick" id="emojiRow">' + EMOJIS.map(function (e) {
        return '<button class="' + (draft.emoji === e ? 'on' : '') + '" data-emoji="' + e + '">' + e + '</button>';
      }).join('') + '</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('calendar', 14) + '日期</div>' +
      '<div class="segmented" id="calSeg" style="margin-bottom:10px">' +
      '<button data-cal="solar" class="' + (draft.cal === 'solar' ? 'active' : '') + '">公历</button>' +
      '<button data-cal="lunar" class="' + (draft.cal === 'lunar' ? 'active' : '') + '">农历</button>' +
      '</div>' +
      '<div class="wheel-wrap">' +
      '<div class="wheel-highlight"></div>' +
      '<div class="wheel-fade top"></div><div class="wheel-fade bottom"></div>' +
      '<div class="wheel-cols" id="wheelCols">' +
      colHTML('y', wi.years, wi.yi) + colHTML('m', wi.months, wi.mi) + colHTML('d', wi.days, wi.di) +
      '</div>' +
      '</div>' +
      '<div class="wheel-hint" id="wheelHint">' + esc(hintText()) + '</div>' +
      '</div>' +

      '<div class="ed-group">什么时候</div>' +
      '<div class="edit-section">' +
      '<div class="cap">' + icon('tag', 14) + '类型</div>' +
      '<div class="chips" style="flex-wrap:wrap;overflow:visible" id="edCatChips">' + cats + '</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('refresh', 14) + '重复</div>' +
      '<div class="segmented" id="repeatSeg">' + repeatHTML + '</div>' +
      '<div class="row ' + (draft.repeat === 'every_n' ? '' : 'hidden') + '" id="everyNRow" style="margin-top:10px">' +
      '<span class="tiny muted grow">每隔</span>' +
      '<input type="number" class="time-input" id="everyNInput" min="1" max="365" value="' + (draft.everyN || 30) + '" style="max-width:86px">' +
      '<span class="tiny muted">天一次</span></div>' +
      '<div class="wheel-hint" id="repeatHint">' + repeatHintText() + '</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('heart', 14) + '计数方式</div>' +
      '<div class="segmented" id="modeSeg">' +
      '<button data-mode="down" class="' + (draft.mode !== 'up' ? 'active' : '') + '">倒计时</button>' +
      '<button data-mode="up" class="' + (draft.mode === 'up' ? 'active' : '') + '">正向（已经多少天）</button>' +
      '</div>' +
      '<div class="wheel-hint">正向适合纪念日：和你在一起已经 1024 天</div>' +
      '</div>' +

      '<div class="ed-group">提醒与外观</div>' +
      '<div class="edit-section">' +
      '<div class="cap">' + icon('bell', 14) + '提醒</div>' +
      '<div class="setting-group" style="margin-bottom:10px">' +
      '<div class="setting-row">' +
      '<div class="grow"><div style="font-size:.9rem">开启提醒</div>' +
      '<div class="tiny muted" style="margin-top:2px">调用系统通知，可多选提醒时间点</div></div>' +
      '<div class="switch ' + (draft.reminders.on ? 'on' : '') + '" id="remindSwitch"></div>' +
      '</div></div>' +
      '<div id="remindBox" class="' + (draft.reminders.on ? '' : 'hidden') + '">' +
      '<div class="remind-days" id="remindDays">' + daysChips + '</div>' +
      '<div class="row" style="margin-top:10px">' +
      '<span class="tiny muted grow">提醒时间</span>' +
      '<input type="time" class="time-input" id="remindTime" value="' + esc(draft.reminders.time) + '">' +
      '</div>' +
      '<div class="wheel-hint">首次使用请在系统设置里允许通知，否则提醒不会显示</div>' +
      '</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('palette', 14) + '颜色标记</div>' +
      '<div class="swatches" id="colorRow">' + colorsHTML + '</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('camera', 14) + '封面背景</div>' +
      '<div class="grad-row" id="gradRow">' + gradsHTML + '</div>' +
      '<div class="wheel-hint">可选纯色渐变，或从相册选一张图做封面</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('sparkle', 14) + '卡片样式</div>' +
      '<div class="style-row" id="styleRow">' + styleHTML + '</div>' +
      '</div>' +

      '<div class="ed-group">补充信息</div>' +
      '<div class="edit-section">' +
      '<div class="cap">' + icon('msg', 14) + '备注</div>' +
      '<textarea class="textarea" id="edNote" placeholder="记得买礼物 / 提前订餐厅…" maxlength="300">' + esc(draft.note) + '</textarea>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('heart', 14) + '寄语（显示在卡片上）</div>' +
      '<input class="input" id="edBless" maxlength="24" placeholder="如：加油鸭！" value="' + esc(draft.blessing) + '">' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="setting-group" style="margin:0">' +
      '<div class="setting-row">' +
      '<div class="ico">' + icon('lock', 16) + '</div>' +
      '<div class="grow"><div style="font-size:.9rem">单独密码锁</div>' +
      '<div class="tiny muted" style="margin-top:2px">打开详情前需要输入 4-6 位数字</div></div>' +
      '<div class="switch ' + (draft.locked ? 'on' : '') + '" id="lockSwitch"></div>' +
      '</div>' +
      '<div class="setting-row ' + (draft.locked ? '' : 'hidden') + '" id="pwdRow">' +
      '<div class="ico">' + icon('check', 16) + '</div>' +
      '<input class="input-inline" id="edPwd" type="number" inputmode="numeric" maxlength="6" placeholder="设置 4-6 位数字密码" value="' + esc(draft.pwd) + '">' +
      '</div>' +
      '</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('sliders', 14) + '卡片显示内容</div>' +
      '<div class="setting-group" style="margin:0">' +
      cardToggle('swTag', '分类标签', draft.card.tag) +
      cardToggle('swLunar', '农历日期', draft.card.lunar) +
      cardToggle('swBless', '寄语', draft.card.blessing) +
      cardToggle('swMeta', '日期与星期', draft.card.meta) +
      '<div class="setting-row">' +
      '<div class="grow"><div style="font-size:.9rem">圆角</div></div>' +
      '<input type="range" min="8" max="34" step="2" id="cardRadius" value="' + (draft.card.radius || 26) + '" class="range-input">' +
      '</div>' +
      '<div class="setting-row">' +
      '<div class="grow"><div style="font-size:.9rem">不透明度</div></div>' +
      '<input type="range" min="60" max="100" step="5" id="cardOpacity" value="' + Math.round((draft.card.opacity || 1) * 100) + '" class="range-input">' +
      '</div>' +
      '</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('mail', 14) + '时间胶囊</div>' +
      '<div class="setting-group" style="margin:0">' +
      '<div class="setting-row">' +
      '<div class="grow"><div style="font-size:.9rem">同时存一封给未来的信</div>' +
      '<div class="tiny muted" style="margin-top:2px">到期那天才能在「胶囊」里打开</div></div>' +
      '<div class="switch ' + (draft.capsule.on ? 'on' : '') + '" id="cpSwitch"></div>' +
      '</div>' +
      '<div id="cpBox" class="' + (draft.capsule.on ? '' : 'hidden') + '">' +
      '<div class="row" style="margin-top:10px">' +
      '<span class="tiny muted grow">解封日期</span>' +
      '<input type="date" class="time-input" id="cpDate" value="' + esc(draft.capsule.at) + '">' +
      '</div>' +
      '<div class="row" style="margin-top:8px">' +
      '<span class="tiny muted grow">致</span>' +
      '<input class="input grow" id="cpTo" maxlength="12" placeholder="未来的我" value="' + esc(draft.capsule.to) + '">' +
      '</div>' +
      '<textarea class="textarea" id="cpText" style="margin-top:8px" maxlength="500" placeholder="想对那时的自己说些什么…">' + esc(draft.capsule.text) + '</textarea>' +
      '</div>' +
      '</div>' +
      '</div>' +

      '</div>' +
      '<div class="sheet-foot">' +
      '<button class="btn btn-ghost" id="btnCancel">取消</button>' +
      '<button class="btn btn-primary" id="btnSave">' + icon('check', 18) + '保存</button>' +
      '</div>';
  }

  var scrollTimers = { y: null, m: null, d: null };

  function mountWheel(root) {
    var cols = $$('.wheel-col', root);
    var wi = wheelItems();
    var sel = { y: wi.yi, m: wi.mi, d: wi.di };
    cols.forEach(function (col) {
      var key = col.getAttribute('data-col');
      var idx = sel[key] || 0;
      col.scrollTop = idx * 40;
      col.addEventListener('scroll', function () {
        var i = Math.round(col.scrollTop / 40);
        var items = $$('.wheel-item', col);
        items.forEach(function (it, k) { it.classList.toggle('on', k === i); });
        clearTimeout(scrollTimers[key]);
        scrollTimers[key] = setTimeout(function () { onWheelChange(key, i, root); }, 160);
      }, { passive: true });
      col.addEventListener('touchend', function () {
        clearTimeout(scrollTimers[key]);
        var i = Math.round(col.scrollTop / 40);
        setTimeout(function () { onWheelChange(key, i, root); }, 60);
      }, { passive: true });
    });
  }

  function onWheelChange(key, idx, root) {
    if (!UI.isSheetOpen()) return;
    var changed = false;
    if (draft.cal === 'solar') {
      if (key === 'y') { var ny = 1901 + idx; if (ny !== draft.solar.y) { draft.solar.y = ny; changed = true; } }
      if (key === 'm') { var nm = idx + 1; if (nm !== draft.solar.m) { draft.solar.m = nm; changed = true; } }
      if (key === 'd') { var nd = idx + 1; if (nd !== draft.solar.d) { draft.solar.d = nd; } }
      var dim = new Date(draft.solar.y, draft.solar.m, 0).getDate();
      if (draft.solar.d > dim) { draft.solar.d = dim; changed = true; }
    } else {
      if (key === 'y') { var ly = 1901 + idx; if (ly !== draft.lunar.y) { draft.lunar.y = ly; changed = true; } }
      if (key === 'm') {
        var ms = Lunar.monthsOfYear(draft.lunar.y);
        var mo = ms[idx];
        if (mo && (mo.m !== draft.lunar.m || mo.isLeap !== !!draft.lunar.leap)) {
          draft.lunar.m = mo.m;
          draft.lunar.leap = mo.isLeap;
          changed = true;
        }
      }
      if (key === 'd') { var ld = idx + 1; if (ld !== draft.lunar.d) draft.lunar.d = ld; }
      var ms2 = Lunar.monthsOfYear(draft.lunar.y);
      var cur = null;
      ms2.forEach(function (m2) { if (m2.m === draft.lunar.m && m2.isLeap === !!draft.lunar.leap) cur = m2; });
      if (cur && draft.lunar.d > cur.days) { draft.lunar.d = cur.days; changed = true; }
    }
    var hint = $('#wheelHint');
    if (hint) hint.textContent = hintText();
    if (changed) rebuildWheel(root);
  }

  function rebuildWheel(root) {
    var wi = wheelItems();
    var colBox = $('#wheelCols', root || document);
    if (!colBox) return;
    colBox.innerHTML = colHTML('y', wi.years, wi.yi) + colHTML('m', wi.months, wi.mi) + colHTML('d', wi.days, wi.di);
    mountWheel(root || document);
  }

  function renderSheet() {
    UI.openSheet(sheetHTML(), function (sheet) {
      // 滚轮
      mountWheel(sheet);

      // 名称
      var title = $('#edTitle', sheet);
      title.addEventListener('input', function () { draft.title = title.value; });

      // 一句话添加
      var nlpIn = $('#nlpInput', sheet);
      if (nlpIn && w.NLP) {
        nlpIn.value = nlpText;
        var nlpTimer = null;
        var nlpHint = $('#nlpHint', sheet);
        function nlpPreview() {
          if (!nlpHint) return;
          if (!nlpIn.value.trim()) {
            nlpHint.textContent = '支持「下周三」「每 30 天」「5月1日」「明年」这些说法';
            nlpHint.classList.remove('warn');
            return;
          }
          var r = w.NLP.parse(nlpIn.value);
          if (r.ok) {
            nlpHint.textContent = '识别为：' + r.text;
            nlpHint.classList.remove('warn');
          } else {
            nlpHint.textContent = r.tip || '没听懂这个说法';
            nlpHint.classList.add('warn');
          }
        }
        function nlpApply() {
          nlpText = nlpIn.value.trim();
          var r = w.NLP.parse(nlpText);
          if (!r.ok) { UI.toast(r.tip || '没听懂这个说法'); return; }
          applyNLP(r);
          UI.toast('已套用：' + r.text);
        }
        nlpIn.addEventListener('input', function () {
          clearTimeout(nlpTimer);
          nlpTimer = setTimeout(nlpPreview, 200);
        });
        nlpIn.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); nlpApply(); }
        });
        $('#nlpApply', sheet).onclick = nlpApply;
        nlpPreview();
      }

      // emoji
      $$('#emojiRow button', sheet).forEach(function (b) {
        b.onclick = function () {
          draft.emoji = b.getAttribute('data-emoji');
          $$('#emojiRow button', sheet).forEach(function (x) { x.classList.toggle('on', x === b); });
          UI.haptic(8);
        };
      });

      // 公历 / 农历
      $$('#calSeg button', sheet).forEach(function (b) {
        b.onclick = function () {
          var cal = b.getAttribute('data-cal');
          if (cal === draft.cal) return;
          if (cal === 'lunar') {
            var l = Lunar.solarToLunar(draft.solar.y, draft.solar.m, draft.solar.d);
            if (l) draft.lunar = { y: l.y, m: l.m, d: l.d, leap: !!l.isLeap };
          } else {
            var s = Lunar.lunarToSolar(draft.lunar.y, draft.lunar.m, draft.lunar.d, draft.lunar.leap);
            if (s) draft.solar = { y: s.y, m: s.m, d: s.d };
          }
          draft.cal = cal;
          $$('#calSeg button', sheet).forEach(function (x) { x.classList.toggle('active', x === b); });
          rebuildWheel(sheet);
          var hint = $('#wheelHint', sheet);
          if (hint) hint.textContent = hintText();
        };
      });

      // 类型
      $$('#edCatChips .chip', sheet).forEach(function (b) {
        b.onclick = function () {
          draft.cat = b.getAttribute('data-cat');
          $$('#edCatChips .chip', sheet).forEach(function (x) { x.classList.toggle('active', x === b); });
        };
      });

      // 重复
      $$('#repeatSeg button', sheet).forEach(function (b) {
        b.onclick = function () {
          draft.repeat = b.getAttribute('data-repeat');
          $$('#repeatSeg button', sheet).forEach(function (x) { x.classList.toggle('active', x === b); });
          var h = $('#repeatHint', sheet);
          if (h) h.textContent = repeatHintText();
          var row = $('#everyNRow', sheet);
          if (row) row.classList.toggle('hidden', draft.repeat !== 'every_n');
        };
      });
      var everyN = $('#everyNInput', sheet);
      if (everyN) everyN.addEventListener('input', function () {
        draft.everyN = Math.max(1, parseInt(everyN.value, 10) || 1);
      });

      // 计数方式
      $$('#modeSeg button', sheet).forEach(function (b) {
        b.onclick = function () {
          draft.mode = b.getAttribute('data-mode');
          $$('#modeSeg button', sheet).forEach(function (x) { x.classList.toggle('active', x === b); });
        };
      });

      // 提醒
      var sw = $('#remindSwitch', sheet);
      sw.onclick = function () {
        draft.reminders.on = !draft.reminders.on;
        sw.classList.toggle('on', draft.reminders.on);
        $('#remindBox', sheet).classList.toggle('hidden', !draft.reminders.on);
        if (draft.reminders.on && !Native2.canNotify()) Native2.requestNotify();
      };
      $$('#remindDays .remind-day', sheet).forEach(function (b) {
        if (!b.getAttribute('data-day')) return;
        b.onclick = function () {
          var d = parseInt(b.getAttribute('data-day'), 10);
          var i = draft.reminders.days.indexOf(d);
          if (i >= 0) draft.reminders.days.splice(i, 1);
          else draft.reminders.days.push(d);
          b.classList.toggle('on', i < 0);
        };
      });
      var addDay = $('#addCustomDay', sheet);
      if (addDay) addDay.onclick = function () {
        UI.inputBox({ title: '自定义提前天数', placeholder: '输入天数，如 60', maxlength: 4 }).then(function (v) {
          var n = parseInt(v, 10);
          if (!n || n < 0 || n > 3650) { if (v) UI.toast('请输入 0-3650 之间的天数'); return; }
          if (draft.reminders.days.indexOf(n) < 0) draft.reminders.days.push(n);
          renderSheet();
        });
      };
      var timeInput = $('#remindTime', sheet);
      timeInput.onchange = function () { draft.reminders.time = timeInput.value || '09:00'; };

      // 颜色
      $$('#colorRow .swatch', sheet).forEach(function (b) {
        b.onclick = function () {
          draft.color = b.getAttribute('data-color');
          $$('#colorRow .swatch', sheet).forEach(function (x) { x.classList.toggle('on', x === b); });
        };
      });

      // 封面
      $$('#gradRow .grad-item[data-grad]', sheet).forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-grad');
          draft.cover = id === 'auto' ? { kind: 'auto', value: '' } : { kind: 'gradient', value: id };
          $$('#gradRow .grad-item', sheet).forEach(function (x) { x.classList.toggle('on', x === b); });
          var p = $('#pickPhoto', sheet);
          if (p) { p.classList.remove('on'); p.textContent = '相册'; p.style.backgroundImage = ''; }
        };
      });
      var pick = $('#pickPhoto', sheet);
      if (pick) pick.onclick = function () {
        Native2.pickImage(function (dataUrl) {
          // 图片本体进 IndexedDB，日子数据里只留 key
          var key = dataUrl;
          if (w.ImgDB) key = w.ImgDB.put(w.ImgDB.newKey(), dataUrl);
          draft.cover = { kind: 'photo', value: key };
          pick.style.backgroundImage = 'url(' + dataUrl + ')';
          pick.style.backgroundSize = 'cover';
          pick.style.backgroundPosition = 'center';
          pick.style.color = '#fff';
          pick.textContent = '换图';
          pick.classList.add('on');
          $$('#gradRow .grad-item', sheet).forEach(function (x) { x.classList.remove('on'); });
          UI.toast('封面已选择');
        });
      };

      // 样式
      $$('#styleRow .style-item', sheet).forEach(function (b) {
        b.onclick = function () {
          draft.style = b.getAttribute('data-style');
          $$('#styleRow .style-item', sheet).forEach(function (x) { x.classList.toggle('on', x === b); });
        };
      });

      // 备注 / 寄语
      $('#edNote', sheet).addEventListener('input', function (e) { draft.note = e.target.value; });
      $('#edBless', sheet).addEventListener('input', function (e) { draft.blessing = e.target.value; });

      // 密码锁
      var lockSw = $('#lockSwitch', sheet);
      lockSw.onclick = function () {
        draft.locked = !draft.locked;
        lockSw.classList.toggle('on', draft.locked);
        $('#pwdRow', sheet).classList.toggle('hidden', !draft.locked);
        if (draft.locked) { try { $('#edPwd', sheet).focus(); } catch (e) { } }
      };
      $('#edPwd', sheet).addEventListener('input', function (e) {
        e.target.value = String(e.target.value).replace(/[^\d]/g, '').slice(0, 6);
        draft.pwd = e.target.value;
      });

      // 卡片显示内容与外观
      var cardMap = { swTag: 'tag', swLunar: 'lunar', swBless: 'blessing', swMeta: 'meta' };
      Array.prototype.forEach.call(sheet.querySelectorAll('[data-card-toggle]'), function (sw) {
        sw.onclick = function () {
          var key = cardMap[sw.getAttribute('data-card-toggle')];
          draft.card[key] = !draft.card[key];
          sw.classList.toggle('on', draft.card[key]);
        };
      });
      $('#cardRadius', sheet).addEventListener('input', function (e) {
        draft.card.radius = parseInt(e.target.value, 10) || 26;
      });
      $('#cardOpacity', sheet).addEventListener('input', function (e) {
        draft.card.opacity = (parseInt(e.target.value, 10) || 100) / 100;
      });

      // 时间胶囊
      var cpSw = $('#cpSwitch', sheet);
      cpSw.onclick = function () {
        draft.capsule.on = !draft.capsule.on;
        cpSw.classList.toggle('on', draft.capsule.on);
        $('#cpBox', sheet).classList.toggle('hidden', !draft.capsule.on);
      };
      $('#cpDate', sheet).addEventListener('change', function (e) { draft.capsule.at = e.target.value; });
      $('#cpTo', sheet).addEventListener('input', function (e) { draft.capsule.to = e.target.value; });
      $('#cpText', sheet).addEventListener('input', function (e) { draft.capsule.text = e.target.value; });

      // 关闭 / 保存
      $('#sheetClose', sheet).onclick = UI.closeSheet;
      $('#btnCancel', sheet).onclick = UI.closeSheet;
      $('#btnSave', sheet).onclick = save;
    });
  }

  function save() {
    if (!draft.title.trim()) {
      UI.toast('给这个日子起个名字吧');
      var t = $('#edTitle');
      if (t) t.focus();
      return;
    }
    if (draft.locked && !/^\d{4,6}$/.test(draft.pwd)) {
      UI.toast('请设置 4-6 位数字密码');
      return;
    }
    if (draft.capsule.on && Calc.daysBetween(Calc.today(), Calc.parseISO(draft.capsule.at)) <= 0) {
      UI.toast('胶囊解封日期要选今天之后');
      return;
    }
    var solarDate, lunarVal;
    if (draft.cal === 'lunar') {
      var s = Lunar.lunarToSolar(draft.lunar.y, draft.lunar.m, draft.lunar.d, draft.lunar.leap);
      if (!s) { UI.toast('农历日期超出支持范围'); return; }
      solarDate = new Date(s.y, s.m - 1, s.d);
      lunarVal = { y: draft.lunar.y, m: draft.lunar.m, d: draft.lunar.d, leap: !!draft.lunar.leap };
    } else {
      solarDate = new Date(draft.solar.y, draft.solar.m - 1, draft.solar.d);
      var l = Lunar.solarToLunar(draft.solar.y, draft.solar.m, draft.solar.d);
      lunarVal = l ? { y: l.y, m: l.m, d: l.d, leap: !!l.isLeap } : null;
    }

    var payload = {
      title: draft.title.trim(),
      emoji: draft.emoji || '✨',
      date: Calc.toISO(solarDate),
      cal: draft.cal,
      lunar: lunarVal,
      repeat: draft.repeat,
      everyN: draft.everyN || 30,
      mode: draft.mode || 'down',
      cat: draft.cat,
      note: draft.note,
      blessing: draft.blessing,
      color: draft.color,
      cover: draft.cover,
      style: draft.style,
      reminders: {
        on: draft.reminders.on,
        days: draft.reminders.days.slice().sort(function (a, b) { return a - b; }),
        time: draft.reminders.time
      },
      locked: draft.locked,
      pwd: draft.locked ? draft.pwd : '',
      card: {
        tag: !!draft.card.tag, lunar: !!draft.card.lunar, blessing: !!draft.card.blessing,
        meta: !!draft.card.meta, radius: draft.card.radius || 26, opacity: draft.card.opacity || 1
      }
    };

    var ev;
    if (editingId) {
      ev = Store.update(editingId, payload);
    } else {
      ev = Store.add(payload);
    }
    Native2.syncEvent(ev);
    if (draft.capsule.on) {
      var linked = Store.capsules().filter(function (c) { return c.eventId === ev.id; })[0];
      var cpData = {
        title: payload.title,
        to: draft.capsule.to,
        content: draft.capsule.text,
        emoji: payload.emoji,
        grad: 'g1',
        openAt: draft.capsule.at,
        remind: true,
        eventId: ev.id
      };
      var saved = linked ? Store.updateCapsule(linked.id, cpData) : Store.addCapsule(cpData);
      if (saved) Native2.syncCapsule(saved);
    }
    UI.closeSheet();
    UI.haptic(18);

    var fab = $('#fab');
    if (fab) {
      var r = fab.getBoundingClientRect();
      UI.starBurst(r.left + r.width / 2, r.top + 6);
    }
    UI.toast(editingId ? '已保存' : '已添加');
    App.refreshAll();
    if (editingId && Detail.currentId === editingId) Detail.refresh();
  }

  w.Editor = { open: open };
})(window);
