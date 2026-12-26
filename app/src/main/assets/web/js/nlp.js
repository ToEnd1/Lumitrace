/* 自然语言日期解析（纯规则引擎，离线可用）
   支持：明天 / 三天后 / 下周三 / 5月1日 / 2027-05-01 / 农历八月十五 /
        每 30 天 / 每周三 / 每月 15 日 / 明年 / 三个月后 */
(function (w) {
  'use strict';

  var Calc = w.Calc, Lunar = w.Lunar;

  var CN = { '零': 0, '〇': 0, '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
  var WEEK_MAP = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 0, '天': 0 };

  function cnNum(s) {
    if (!s) return NaN;
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (c === '十') {
        n = n === 0 ? 10 : n * 10;
      } else if (c === '廿') {
        n = 20;
      } else if (c === '卅') {
        n = 30;
      } else if (CN[c] !== undefined) {
        if (CN[c] < 10 && (n === 10 || n === 20)) n += CN[c];
        else n = n * 10 + CN[c];
      } else return NaN;
    }
    return n;
  }

  function norm(src) {
    return String(src || '')
      .replace(/[\s\u3000]/g, '')
      .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 65248); })
      .replace(/号/g, '日')
      .replace(/星期|礼拜/g, '周')
      .replace(/农历|阴历|旧历/g, '农历');
  }

  function lunarDayNum(s) {
    if (!s) return NaN;
    s = s.replace(/初/, '').replace(/廿/, '二十').replace(/卅/, '三十');
    if (s === '十') return 10;
    var t = s.split('十');
    if (t.length === 2) return (t[0] ? cnNum(t[0]) : 1) * 10 + (t[1] ? cnNum(t[1]) : 0);
    return cnNum(s);
  }

  var LUNAR_MONTH = { '正': 1, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10, '冬': 11, '十一': 11, '腊': 12, '十二': 12 };

  function result(date, repeat, everyN, text, lunar) {
    return { ok: true, date: Calc.toISO(date), repeat: repeat || 'none', everyN: everyN || 30, text: text, lunar: lunar || null };
  }

  function parse(raw, base) {
    var s = norm(raw);
    if (!s) return { ok: false };
    var ref = Calc.today();
    if (base) ref = Calc.midnight(base);
    var m;

    /* 每 N 天 / 每两周 */
    var cnOrNum = '(\\d+|[零一二两三四五六七八九十]+)';
    m = s.match(new RegExp('每' + cnOrNum + '天'));
    if (m) {
      var n = cnNum(m[1]);
      if (n > 0) return { ok: true, date: Calc.toISO(Calc.addDays(ref, n)), repeat: 'every_n', everyN: n, text: '从今天起每 ' + n + ' 天一次' };
    }
    m = s.match(new RegExp('每' + cnOrNum + '周'));
    if (m && !/每(周[一二三四五六日天])/.test(s)) {
      var wk = cnNum(m[1]);
      if (wk > 0) return { ok: true, date: Calc.toISO(Calc.addDays(ref, wk * 7)), repeat: 'every_n', everyN: wk * 7, text: '从今天起每 ' + (wk * 7) + ' 天（' + wk + ' 周）一次' };
    }
    m = s.match(/每周([一二三四五六日天])/);
    if (m) {
      var dw = WEEK_MAP[m[1]];
      var diff = (dw - ref.getDay() + 7) % 7;
      return result(Calc.addDays(ref, diff), 'week', 30, '每周' + m[1] + '，最近一次是 ' + Calc.fmtCN(Calc.addDays(ref, diff)));
    }
    if (/每年/.test(s)) {
      m = s.match(/(\d{1,2})月(\d{1,2})日/);
      if (m) {
        var y0 = ref.getFullYear();
        var d0 = new Date(y0, +m[1] - 1, +m[2]);
        if (d0 < ref) d0 = new Date(y0 + 1, +m[1] - 1, +m[2]);
        return { ok: true, date: Calc.toISO(d0), repeat: 'year', everyN: 30, text: '每年 ' + m[1] + ' 月 ' + m[2] + ' 日' };
      }
      return { ok: false, tip: '每年要带上具体日期，比如「每年5月1日」' };
    }
    if (/每月/.test(s)) {
      m = s.match(/每月(\d{1,2})日/);
      if (m) {
        var y1 = ref.getFullYear(), mo1 = ref.getMonth();
        var d1 = new Date(y1, mo1, Math.min(+m[1], new Date(y1, mo1 + 1, 0).getDate()));
        if (d1 < ref) {
          mo1++;
          d1 = new Date(y1, mo1, Math.min(+m[1], new Date(y1, mo1 + 1, 0).getDate()));
        }
        return { ok: true, date: Calc.toISO(d1), repeat: 'month', everyN: 30, text: '每月 ' + m[1] + ' 日' };
      }
      return { ok: false, tip: '每月要带上具体日期，比如「每月15日」' };
    }

    /* 农历 */
    m = s.match(/农历(十[一二]?|[正一二三四五六七八九冬腊]|\d{1,2})月(初[一二三四五六七八九十]|[二三四]?十[一二三四五六七八九]?|[一二三四五六七八九十]{1,3}|\d{1,2})/);
    if (m) {
      var lm = LUNAR_MONTH[m[1]] || cnNum(m[1]);
      var ld = lunarDayNum(m[2]);
      if (lm >= 1 && lm <= 12 && ld >= 1 && ld <= 30) {
        var y2 = ref.getFullYear();
        for (var k = 0; k < 3; k++) {
          var so = Lunar.lunarToSolar(y2 + k, lm, ld, false);
          if (!so) continue;
          var dt = new Date(so.y, so.m - 1, so.d);
          if (dt >= ref) {
            return {
              ok: true, date: Calc.toISO(dt), repeat: 'year', everyN: 30,
              lunar: { y: so.y, m: lm, d: ld, leap: false },
              text: '农历' + Lunar.monthName(lm, false) + Lunar.dayName(ld) + '，即 ' + Calc.fmtCN(dt)
            };
          }
        }
      }
    }

    /* 完整公历日期 */
    m = s.match(/(\d{4})[年\-/.](\d{1,2})[月\-/.](\d{1,2})/);
    if (m) {
      var dt3 = new Date(+m[1], +m[2] - 1, +m[3]);
      if (!isNaN(dt3.getTime())) return result(dt3, 'none', 30, Calc.fmtCN(dt3) + ' ' + Calc.weekday(dt3));
    }

    /* 月日 */
    m = s.match(/(\d{1,2})月(\d{1,2})日/);
    if (m) {
      var y3 = ref.getFullYear();
      var mmA = +m[1] - 1;
      var dayA = Math.min(+m[2], new Date(y3, mmA + 1, 0).getDate());
      var dt4 = new Date(y3, mmA, dayA);
      if (dt4 < ref) {
        y3++;
        dayA = Math.min(+m[2], new Date(y3, mmA + 1, 0).getDate());
        dt4 = new Date(y3, mmA, dayA);
      }
      return result(dt4, 'none', 30, Calc.fmtCN(dt4) + ' ' + Calc.weekday(dt4));
    }

    /* 相对日 */
    var rel = { '今天': 0, '今日': 0, '明天': 1, '明日': 1, '后天': 2, '大后天': 3, '昨天': -1, '昨日': -1, '前天': -2, '大前天': -3 };
    for (var key in rel) {
      if (s.indexOf(key) === 0) {
        var dt5 = Calc.addDays(ref, rel[key]);
        return result(dt5, 'none', 30, Calc.fmtCN(dt5) + ' ' + Calc.weekday(dt5));
      }
    }
    m = s.match(new RegExp(cnOrNum + '天[之以]?后'));
    if (m) {
      var n2 = cnNum(m[1]);
      if (n2 > 0) {
        var dt6 = Calc.addDays(ref, n2);
        return result(dt6, 'none', 30, n2 + ' 天后 · ' + Calc.fmtCN(dt6));
      }
    }
    m = s.match(new RegExp(cnOrNum + '个?月[之以]?后'));
    if (m) {
      var n3 = cnNum(m[1]);
      if (n3 > 0) {
        var dt7 = Calc.addMonths(ref, n3);
        return result(dt7, 'none', 30, n3 + ' 个月后 · ' + Calc.fmtCN(dt7));
      }
    }
    m = s.match(new RegExp(cnOrNum + '年[之以]?后'));
    if (m) {
      var n4 = cnNum(m[1]);
      if (n4 > 0) {
        var dt8 = Calc.addYears(ref, n4);
        return result(dt8, 'none', 30, n4 + ' 年后 · ' + Calc.fmtCN(dt8));
      }
    }
    if (/明年/.test(s)) {
      var dt9 = Calc.addYears(ref, 1);
      return result(dt9, 'none', 30, '明年今天 · ' + Calc.fmtCN(dt9));
    }
    if (/后年/.test(s)) {
      var dt10 = Calc.addYears(ref, 2);
      return result(dt10, 'none', 30, '后年今天 · ' + Calc.fmtCN(dt10));
    }

    /* 周几 */
    m = s.match(/(下|本|这|这个|下个)?周([一二三四五六日天])/);
    if (m) {
      var target = WEEK_MAP[m[2]];
      var which = m[1] || '';
      var cur = ref.getDay();
      if (which === '下' || which === '下个') {
        var toMon = (8 - cur) % 7;
        if (toMon === 0) toMon = 7;
        var monday = Calc.addDays(ref, toMon);
        var d11 = Calc.addDays(monday, target === 0 ? 6 : target - 1);
        return result(d11, 'none', 30, '下周' + m[2] + ' · ' + Calc.fmtCN(d11));
      }
      var add = (target - cur + 7) % 7;
      var d12 = Calc.addDays(ref, add);
      return result(d12, 'none', 30, (which ? '这' : '') + '周' + m[2] + ' · ' + Calc.fmtCN(d12));
    }

    /* 只有日：本月/下月 */
    m = s.match(/^(\d{1,2})日?$/);
    if (m) {
      var day = +m[1];
      var yy = ref.getFullYear(), mm = ref.getMonth();
      var cand = new Date(yy, mm, Math.min(day, new Date(yy, mm + 1, 0).getDate()));
      if (cand < ref) cand = new Date(yy, mm + 1, Math.min(day, new Date(yy, mm + 2, 0).getDate()));
      if (day >= 1 && day <= 31) return result(cand, 'none', 30, Calc.fmtCN(cand) + ' ' + Calc.weekday(cand));
    }

    return { ok: false, tip: '没听懂，试试「下周三」「三天后」「农历八月十五」' };
  }

  w.NLP = { parse: parse };
})(window);
