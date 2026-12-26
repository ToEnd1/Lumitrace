/* 计算层：日期运算、下次发生、紧急度、精确倒计时、日历定位
   语义约定（写进文档，也写在设置页）：
   · 全部按「本地日历日」计算，跨时区只会改展示，不会算错一整天
   · 每月 N 日：当月没有 N 日时顺延到当月最后一天（2 月的 31 日 → 2/28 或 2/29）
   · 每年 2/29：平年落到 2/28
   · 农历闰月生日：当年有同名闰月就精确匹配闰月，没有就过同名平月的同一天
   · 每 N 天：锚点 + N×k，严格不漂移（不按上次触发日递推），跨年跨时区都一样
*/
(function (w) {
  'use strict';

  var DAY = 86400000;
  var WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  var WEEK_S = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function today() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }
  function midnight(d) {
    var x = new Date(d.getTime());
    x.setHours(0, 0, 0, 0);
    return x;
  }
  function toISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseISO(s) {
    var p = String(s || '').split('-');
    if (p.length < 3) return new Date();
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function addDays(d, n) {
    var x = new Date(d.getTime());
    x.setDate(x.getDate() + n);
    return x;
  }
  function addMonths(d, n) {
    var day = d.getDate();
    var nd = new Date(d.getFullYear(), d.getMonth() + n, 1, d.getHours(), d.getMinutes(), d.getSeconds(), 0);
    var dim = new Date(nd.getFullYear(), nd.getMonth() + 1, 0).getDate();
    nd.setDate(Math.min(day, dim));
    return nd;
  }
  function addYears(d, n) { return addMonths(d, n * 12); }

  function dimOf(y, m0) { return new Date(y, m0 + 1, 0).getDate(); }
  function clampDay(y, m0, day) { return Math.min(day, dimOf(y, m0)); }

  function daysBetween(a, b) { return Math.round((midnight(b) - midnight(a)) / DAY); }
  function weekday(d) { return WEEK[d.getDay()]; }
  function weekdayShort(d) { return WEEK_S[d.getDay()]; }
  function fmtCN(d) { return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日'; }
  function fmtCNShort(d) { return (d.getMonth() + 1) + '月' + d.getDate() + '日'; }
  function fmtISO(d) { return toISO(d); }

  /* 农历某年的一次生日/纪念日 */
  function lunarDateIn(ly, l) {
    var L = w.Lunar;
    if (!L || ly < 1900 || ly > 2099) return null;
    var hasLeap = L.leapMonth(ly) === l.m;
    var useLeap = !!l.leap && hasLeap;
    var s = L.lunarToSolar(ly, l.m, l.d, useLeap);
    if (!s) return null;
    return new Date(s.y, s.m - 1, s.d);
  }

  function everyN(ev) {
    var n = parseInt(ev.everyN, 10);
    return (n && n > 0) ? n : 1;
  }

  /* 事件的下一次发生日期（今天之后或今天） */
  function occurrence(ev, ref) {
    ref = midnight(ref || new Date());
    var base = midnight(parseISO(ev.date));
    var rep = ev.repeat || 'none';

    if (rep === 'every_n') {
      var n = everyN(ev);
      var diff = daysBetween(base, ref);
      if (diff <= 0) return base;
      return addDays(base, Math.ceil(diff / n) * n);
    }

    if (rep === 'year') {
      if (ev.cal === 'lunar' && ev.lunar) {
        var l = ev.lunar;
        var ll = w.Lunar.solarToLunar(ref.getFullYear(), ref.getMonth() + 1, ref.getDate());
        var anchor = (ll ? ll.y : ref.getFullYear()) - 1;
        for (var k = 0; k < 5; k++) {
          var cand = lunarDateIn(anchor + k, l);
          if (cand && cand >= ref) return cand;
        }
        return base;
      }
      var y = ref.getFullYear();
      var mo = base.getMonth();
      var d = new Date(y, mo, clampDay(y, mo, base.getDate()));
      if (d < ref) d = new Date(y + 1, mo, clampDay(y + 1, mo, base.getDate()));
      return d;
    }

    if (rep === 'month') {
      var day = base.getDate();
      var cur = new Date(ref.getFullYear(), ref.getMonth(), clampDay(ref.getFullYear(), ref.getMonth(), day));
      if (cur < ref) {
        var nm = ref.getMonth() + 1;
        cur = new Date(ref.getFullYear(), nm, clampDay(ref.getFullYear(), nm, day));
      }
      return cur;
    }

    if (rep === 'week') {
      var dw = (base.getDay() - ref.getDay() + 7) % 7;
      return addDays(ref, dw);
    }

    return base;
  }

  /* 判断事件是否发生在某一天（用于日历打点） */
  function occursOn(ev, date) {
    var d = midnight(date);
    var rep = ev.repeat || 'none';
    var base = midnight(parseISO(ev.date));

    if (rep === 'none') return daysBetween(base, d) === 0;

    if (rep === 'year') {
      if (ev.cal === 'lunar' && ev.lunar) {
        var l = w.Lunar.solarToLunar(d.getFullYear(), d.getMonth() + 1, d.getDate());
        if (!l) return false;
        var L = w.Lunar;
        var hasLeap = L.leapMonth(l.y) === ev.lunar.m;
        var wantLeap = !!ev.lunar.leap && hasLeap;
        if (!!l.isLeap !== wantLeap) return false;
        var wantDay = Math.min(ev.lunar.d, L.monthDaysByLunar(l.y, l.m, l.isLeap));
        return l.m === ev.lunar.m && l.d === wantDay;
      }
      var mo = base.getMonth();
      return d.getMonth() === mo && d.getDate() === clampDay(d.getFullYear(), mo, base.getDate());
    }

    if (rep === 'month') {
      return d.getDate() === clampDay(d.getFullYear(), d.getMonth(), base.getDate());
    }

    if (rep === 'week') return d.getDay() === base.getDay();

    if (rep === 'every_n') {
      var diff = daysBetween(base, d);
      return diff >= 0 && diff % everyN(ev) === 0;
    }
    return false;
  }

  /* 这是第几次（从起始日算起，含首次） */
  function ordinalOf(ev, target) {
    var base = midnight(parseISO(ev.date));
    var t = midnight(target);
    var rep = ev.repeat || 'none';
    if (rep === 'none') return 1;
    if (rep === 'year') {
      if (ev.cal === 'lunar' && ev.lunar) {
        var l = w.Lunar.solarToLunar(t.getFullYear(), t.getMonth() + 1, t.getDate());
        return l ? (l.y - ev.lunar.y + 1) : 1;
      }
      return t.getFullYear() - base.getFullYear() + 1;
    }
    if (rep === 'month') {
      return (t.getFullYear() - base.getFullYear()) * 12 + (t.getMonth() - base.getMonth()) + 1;
    }
    if (rep === 'week') return Math.floor(daysBetween(base, t) / 7) + 1;
    if (rep === 'every_n') return Math.floor(daysBetween(base, t) / everyN(ev)) + 1;
    return 1;
  }

  function repeatText(ev) {
    var rep = ev.repeat || 'none';
    if (rep === 'year') return ev.cal === 'lunar' ? '每年（农历）' : '每年';
    if (rep === 'month') return '每月';
    if (rep === 'week') return '每周';
    if (rep === 'every_n') return '每 ' + everyN(ev) + ' 天';
    return '不重复';
  }

  /* 紧急度：>7 蓝 / 3-7 杏橙 / <3 珊瑚粉 / 已过 灰 */
  function urgency(diff, isPast) {
    if (isPast) return { key: 'past', color: '#C4BDB8', cls: 'u-past', dcls: 'd-past' };
    if (diff <= 2) return { key: 'coral', color: '#FF9AA2', cls: 'u-coral', dcls: 'd-coral' };
    if (diff <= 7) return { key: 'apricot', color: '#FFDAC1', cls: 'u-apricot', dcls: 'd-apricot' };
    return { key: 'blue', color: '#A8D8EA', cls: 'u-blue', dcls: 'd-blue' };
  }

  function info(ev, ref) {
    var now = midnight(ref || new Date());
    var base = midnight(parseISO(ev.date));

    // 正向计数（在一起已经 N 天）：从起始日往今天数，不参与重复
    if (ev.mode === 'up') {
      var since = daysBetween(base, now);
      var upPast = since >= 0;
      return {
        target: base,
        diff: upPast ? -since : since,
        absDays: Math.abs(since),
        isPast: upPast,
        isToday: since === 0,
        up: true,
        urgency: { key: 'mint', color: '#B5EAD7', cls: 'u-mint', dcls: 'd-mint' },
        color: ev.color || '#B5EAD7',
        ordinal: upPast && ev.repeat && ev.repeat !== 'none' ? ordinalOf(ev, now) : 1,
        sinceDays: since,
        repeatText: repeatText(ev)
      };
    }

    var target = midnight(occurrence(ev, now));
    var diff = daysBetween(now, target);
    var isPast = diff < 0;
    var u = urgency(diff, isPast);
    return {
      target: target,
      diff: diff,
      absDays: Math.abs(diff),
      isPast: isPast,
      isToday: diff === 0,
      up: false,
      urgency: u,
      color: ev.color || u.color,
      ordinal: isPast ? 0 : ordinalOf(ev, target),
      sinceDays: daysBetween(base, now),
      repeatText: repeatText(ev)
    };
  }

  /* 精确差值：X 年 X 月 X 天 X 时 X 分 X 秒 */
  function precise(target, now) {
    now = now || new Date();
    var isPast = target < now;
    var from = isPast ? target : now;
    var to = isPast ? now : target;
    var y = 0, m = 0;
    var cur = new Date(from.getTime());
    var guard = 0;
    while (guard++ < 300) {
      var ny = addYears(cur, 1);
      if (ny <= to) { y++; cur = ny; } else break;
    }
    guard = 0;
    while (guard++ < 24) {
      var nm = addMonths(cur, 1);
      if (nm <= to) { m++; cur = nm; } else break;
    }
    var rest = to - cur;
    var d = Math.floor(rest / DAY); rest -= d * DAY;
    var h = Math.floor(rest / 3600000); rest -= h * 3600000;
    var mi = Math.floor(rest / 60000); rest -= mi * 60000;
    var s = Math.floor(rest / 1000);
    return { y: y, m: m, d: d, h: h, mi: mi, s: s, past: isPast };
  }

  function preciseText(p) {
    var out = '';
    if (p.y) out += p.y + '年';
    if (p.m) out += p.m + '月';
    if (p.d || (!p.y && !p.m)) out += p.d + '天';
    out += ' ' + pad(p.h) + ':' + pad(p.mi) + ':' + pad(p.s);
    return out;
  }

  /* 农历描述带缓存：日历界面一天会问上千次 */
  var lunarCache = {};
  function lunarOf(d) {
    var key = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
    if (lunarCache[key]) return lunarCache[key];
    var r = w.Lunar.describe(d.getFullYear(), d.getMonth() + 1, d.getDate());
    lunarCache[key] = r;
    return r;
  }

  var infoCache = {};
  function infoCached(ev, nowISO) {
    var key = ev.id + '|' + nowISO + '|' + ev.date + '|' + ev.repeat + '|' + (ev.everyN || 0) + '|' + (ev.cal || '') + '|' + (ev.mode || '');
    if (infoCache[key]) return infoCache[key];
    var r = info(ev, parseISO(nowISO));
    infoCache[key] = r;
    return r;
  }
  function clearCache() { infoCache = {}; lunarCache = {}; }

  /* 列表排序：置顶 > 未到期（由近到远） > 已过去（由近到远） */
  function sorted(list) {
    var nowISO = toISO(today());
    var rows = list.map(function (ev) {
      return { ev: ev, inf: infoCached(ev, nowISO) };
    });
    rows.sort(function (a, b) {
      if (!!a.ev.pinned !== !!b.ev.pinned) return a.ev.pinned ? -1 : 1;
      if (a.inf.isPast !== b.inf.isPast) return a.inf.isPast ? 1 : -1;
      return a.inf.absDays - b.inf.absDays;
    });
    return rows.map(function (r) { return r.ev; });
  }

  function monthCells(year, month0) {
    var first = new Date(year, month0, 1);
    var startIdx = first.getDay();
    var start = addDays(first, -startIdx);
    var cells = [];
    for (var i = 0; i < 42; i++) {
      var d = addDays(start, i);
      cells.push({
        date: d,
        day: d.getDate(),
        inMonth: d.getMonth() === month0,
        isToday: daysBetween(today(), d) === 0
      });
    }
    return cells;
  }

  w.Calc = {
    DAY: DAY,
    pad: pad,
    today: today,
    midnight: midnight,
    toISO: toISO,
    parseISO: parseISO,
    addDays: addDays,
    addMonths: addMonths,
    addYears: addYears,
    daysBetween: daysBetween,
    weekday: weekday,
    weekdayShort: weekdayShort,
    fmtCN: fmtCN,
    fmtCNShort: fmtCNShort,
    occurrence: occurrence,
    occursOn: occursOn,
    ordinalOf: ordinalOf,
    repeatText: repeatText,
    urgency: urgency,
    info: info,
    infoCached: infoCached,
    clearCache: clearCache,
    precise: precise,
    preciseText: preciseText,
    lunarOf: lunarOf,
    sorted: sorted,
    monthCells: monthCells
  };
})(window);
