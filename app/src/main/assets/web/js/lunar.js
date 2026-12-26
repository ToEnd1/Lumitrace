/* 农历引擎：公历 <-> 农历、节日、干支、节气（1900-2099 查表） */
(function (w) {
  'use strict';

  var RAW = w.LUNAR_RAW;
  var BASE = Date.UTC(1900, 0, 31); // 1900-01-31 = 农历 1900 年正月初一
  var DAY = 86400000;

  function info(y) {
    if (y < 1900 || y > 2099) return 0;
    return RAW.info(y);
  }
  function leapMonth(y) { return info(y) & 0xf; }
  function leapDays(y) { return (leapMonth(y) && (info(y) & 0x10000)) ? 30 : 29; }
  function monthDays(y, m) { return (info(y) & (0x10000 >> m)) ? 30 : 29; }
  function yearDays(y) { return RAW.yearDays(y); }

  /* 一年的月份序列（含闰月），依次为 {m, isLeap, days} */
  function monthsOfYear(y) {
    var res = [], leap = leapMonth(y);
    for (var m = 1; m <= 12; m++) {
      res.push({ m: m, isLeap: false, days: monthDays(y, m) });
      if (leap > 0 && m === leap) {
        res.push({ m: m, isLeap: true, days: (info(y) & 0x10000) ? 30 : 29 });
      }
    }
    return res;
  }

  /* 各年正月初一的累计天数偏移，避免每次从 1900 年逐年累加 */
  var YEAR_OFFSET = null;
  function ensureOffsets() {
    if (YEAR_OFFSET) return;
    YEAR_OFFSET = [];
    var acc = 0;
    for (var i = 1900; i <= 2100; i++) {
      YEAR_OFFSET[i - 1900] = acc;
      acc += yearDays(i);
    }
  }

  function solarToLunar(y, m, d) {
    ensureOffsets();
    var offset = Math.floor((Date.UTC(y, m - 1, d) - BASE) / DAY);
    if (offset < 0) return null;
    var lo = 0, hi = 200, ly = 1900;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      var start = YEAR_OFFSET[mid];
      var end = mid < 200 ? YEAR_OFFSET[mid + 1] : start + yearDays(1900 + mid);
      if (offset < start) hi = mid - 1;
      else if (offset >= end) lo = mid + 1;
      else { ly = 1900 + mid; break; }
    }
    if (ly >= 2100) return null;
    offset -= YEAR_OFFSET[ly - 1900];
    var months = monthsOfYear(ly);
    for (var i = 0; i < months.length; i++) {
      if (offset < months[i].days) {
        return { y: ly, m: months[i].m, d: offset + 1, isLeap: months[i].isLeap };
      }
      offset -= months[i].days;
    }
    return null;
  }

  function lunarToSolar(ly, lm, ld, isLeap) {
    if (ly < 1900 || ly > 2099) return null;
    ensureOffsets();
    var offset = YEAR_OFFSET[ly - 1900];
    var months = monthsOfYear(ly);
    var hit = null;
    for (var i = 0; i < months.length; i++) {
      var mo = months[i];
      if (mo.m === lm && mo.isLeap === !!isLeap) { hit = mo; break; }
      offset += mo.days;
    }
    if (!hit) return null;
    var day = Math.min(ld, hit.days);
    offset += day - 1;
    var t = new Date(BASE + offset * DAY);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }

  var MONTH_CN = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
  var DAY_CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

  function monthName(m, isLeap) { return (isLeap ? '闰' : '') + MONTH_CN[m - 1] + '月'; }

  function dayName(d) {
    if (d === 10) return '初十';
    if (d === 20) return '二十';
    if (d === 30) return '三十';
    var tens = Math.floor(d / 10), ones = d % 10;
    if (tens === 0) return '初' + DAY_CN[ones - 1];
    if (tens === 1) return '十' + DAY_CN[ones - 1];
    if (tens === 2) return '廿' + DAY_CN[ones - 1];
    return '三' + DAY_CN[ones - 1];
  }

  function text(l) { return l ? monthName(l.m, l.isLeap) + dayName(l.d) : ''; }

  function monthDaysByLunar(y, m, isLeap) {
    return isLeap ? leapDays(y) : monthDays(y, m);
  }

  var FEST = {
    '1-1': '春节', '1-15': '元宵节', '2-2': '龙抬头',
    '5-5': '端午节', '7-7': '七夕节', '7-15': '中元节',
    '8-15': '中秋节', '9-9': '重阳节', '12-8': '腊八节', '12-23': '小年'
  };

  var SOLAR_FEST = {
    '1-1': '元旦', '2-14': '情人节', '3-8': '妇女节', '3-12': '植树节',
    '4-1': '愚人节', '5-1': '劳动节', '5-4': '青年节', '6-1': '儿童节',
    '7-1': '建党节', '8-1': '建军节', '9-10': '教师节', '10-1': '国庆节',
    '11-11': '光棍节', '12-24': '平安夜', '12-25': '圣诞节'
  };

  function lunarFestival(l) {
    if (!l || l.isLeap) return '';
    var key = l.m + '-' + l.d;
    if (FEST[key]) return FEST[key];
    if (l.m === 12 && l.d === monthDays(l.y, 12)) return '除夕';
    return '';
  }

  function solarFestival(m, d) { return SOLAR_FEST[m + '-' + d] || ''; }

  function qingmingDay(year) {
    var y = year % 100;
    var c = year >= 2000 ? 4.81 : 5.59;
    var day = Math.floor(y * 0.2422 + c) - Math.floor(y / 4);
    if (year === 2084) day += 1;
    return day;
  }

  /* 二十四节气：经典回归算法，1900-2100 误差 < 1 天（仅个别年份边界） */
  var TERM_INFO = [0, 21208, 42467, 63836, 85337, 107014, 128867, 150921, 173149, 195551,
    218072, 240693, 263343, 285989, 308563, 331033, 353350, 375494, 397447, 419210,
    440795, 462224, 483532, 504758];
  var TERM_NAMES = ['小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨',
    '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑',
    '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至'];

  function solarTerm(y, n) {
    if (y < 1900 || y > 2100 || n < 0 || n > 23) return null;
    var ms = 31556925974.7 * (y - 1900) + TERM_INFO[n] * 60000 + Date.UTC(1900, 0, 6, 2, 5);
    var d = new Date(ms);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), name: TERM_NAMES[n] };
  }

  function solarTermOn(y, m, d) {
    var a = (m - 1) * 2;
    for (var i = a; i <= a + 1; i++) {
      var t = solarTerm(y, i);
      if (t && t.m === m && t.d === d) return t.name;
    }
    return '';
  }

  function termsOfYear(y) {
    var out = [];
    for (var i = 0; i < 24; i++) {
      var t = solarTerm(y, i);
      if (t) out.push(t);
    }
    return out;
  }

  var GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

  function ganzhi(year) { return GAN[((year - 4) % 10 + 10) % 10] + ZHI[((year - 4) % 12 + 12) % 12]; }
  function zodiac(year) { return ZODIAC[((year - 4) % 12 + 12) % 12]; }

  function describe(y, m, d) {
    var l = solarToLunar(y, m, d);
    if (!l) return { lunar: null, text: '', festival: '', ganzhi: '', zodiac: '' };
    var f = lunarFestival(l) || solarFestival(m, d);
    if (!f) f = solarTermOn(y, m, d);
    return {
      lunar: l,
      text: text(l),
      festival: f,
      ganzhi: ganzhi(l.y) + '年',
      zodiac: zodiac(l.y)
    };
  }

  w.Lunar = {
    solarToLunar: solarToLunar,
    lunarToSolar: lunarToSolar,
    leapMonth: leapMonth,
    monthDays: monthDays,
    leapDays: leapDays,
    monthDaysByLunar: monthDaysByLunar,
    monthsOfYear: monthsOfYear,
    yearDays: yearDays,
    monthName: monthName,
    dayName: dayName,
    text: text,
    festival: lunarFestival,
    solarFestival: solarFestival,
    lunarFestival: lunarFestival,
    solarFestival: solarFestival,
    solarTerm: solarTerm,
    solarTermOn: solarTermOn,
    termsOfYear: termsOfYear,
    qingmingDay: qingmingDay,
    ganzhi: ganzhi,
    zodiac: zodiac,
    describe: describe
  };
})(window);
