/* 数据层：分片持久化（元信息 + 每个日子单独一条）、事件 CRUD、分类、设置、示例数据
 *
 * 为什么分片：以前每次改一个子任务都要 JSON.stringify 整个 state 再写回，
 * 日子多了（几百上千条）勾一下就会卡。现在只写被改到的那一条，元信息单独一份。
 */
(function (w) {
  'use strict';

  var LEGACY = 'moe_countdown_v1';          // v3 及以前：整包存在一个 key 里
  var META = 'moe_meta';                    // v4：分类 / 设置 / 胶囊 / 排序
  var EV = 'moe_ev_';                       // v4：moe_ev_<id>
  var AUTO = LEGACY + '_auto_';             // 自动快照沿用旧前缀，老快照还能恢复
  var VERSION = 4;

  var PRESET_CATS = [
    { id: 'cat_birthday', name: '生日', emoji: '🎂', color: '#FFB5A7' },
    { id: 'cat_exam', name: '考试', emoji: '📚', color: '#A8D8EA' },
    { id: 'cat_anniversary', name: '纪念日', emoji: '💗', color: '#FF9AA2' },
    { id: 'cat_festival', name: '节日', emoji: '🎉', color: '#F9E79F' },
    { id: 'cat_travel', name: '旅行', emoji: '✈️', color: '#B5EAD7' },
    { id: 'cat_work', name: '工作', emoji: '💼', color: '#D8CFEA' },
    { id: 'cat_other', name: '其他', emoji: '✨', color: '#FFDAC1' }
  ];

  var DEFAULT_SETTINGS = {
    theme: 'light',        // light | dark | auto
    font: 'round',         // round | system
    fontSize: 'md',        // sm | md | lg
    anim: true,
    ui: 'story',           // story | simple：默认带流光，简洁模式只留数字
    preciseHome: false,    // 首页焦点卡显示精确时间
    profile: { name: '小可爱', sign: '记录每一个重要的日子', avatar: '🐰' },
    lock: { enabled: false, pwd: '' },
    notify: { on: true, time: '09:00' },
    shareSig: '',
    firstRun: true,
    // sub/chrono/accent：新加的小组件默认显示哪些内容，单个组件在桌面配置页还能各自覆盖
    widget: { style: 'minimal', breathe: 'light', count: 1, sub: true, chrono: true, accent: 0 },
    life: { birth: '', age: 80 },
    capsuleHint: true,
    lastPrompt: 0          // 上次主动提示过的版本号，避免每次打开都弹
  };

  var state = { version: VERSION, events: [], categories: [], settings: {}, capsules: [] };

  function uid() {
    return 'ev_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fromISO(s) {
    var p = String(s || '').split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function addDays(d, n) {
    var x = new Date(d.getTime());
    x.setDate(x.getDate() + n);
    return x;
  }

  /* ---------- localStorage 安全读写 ---------- */
  function readJSON(key) {
    var raw = null;
    try { raw = localStorage.getItem(key); } catch (e) { return null; }
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  var quotaWarned = false;
  function write(key, text) {
    try {
      localStorage.setItem(key, text);
      return true;
    } catch (e) {
      if (!quotaWarned) {
        quotaWarned = true;
        if (w.UI) w.UI.toast('存储空间不足，请清理部分照片背景');
      }
      return false;
    }
  }
  function drop(key) {
    try { localStorage.removeItem(key); } catch (e) { }
  }

  function seed() {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var evs = [];

    function base(o) {
      var e = {
        id: uid(), title: '', emoji: '✨', date: iso(today), cal: 'solar',
        lunar: null, repeat: 'none', cat: 'cat_other', note: '', blessing: '',
        color: '', pinned: false, archived: false,
        cover: { kind: 'auto', value: '' }, blur: 0, dim: 0,
        reminders: { on: false, days: [3, 1, 0], time: '09:00' },
        locked: false, pwd: '', style: 'cute', createdAt: Date.now()
      };
      for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) e[k] = o[k];
      return e;
    }

    // 洛天依生日：每年 7/12
    var lty = today.getFullYear();
    var ltyDate = new Date(lty, 6, 12);
    if (ltyDate < today) ltyDate = new Date(lty + 1, 6, 12);
    evs.push(base({
      title: '洛天依生日', emoji: '🎤', date: iso(ltyDate), repeat: 'year',
      cat: 'cat_birthday', blessing: '永远十六岁！', pinned: true,
      note: '记得看生日会直播 ♪', reminders: { on: true, days: [7, 1, 0], time: '09:00' }
    }));

    // 春节（农历正月初一）
    var l = w.Lunar.solarToLunar(today.getFullYear(), today.getMonth() + 1, today.getDate());
    var cy = l ? l.y : today.getFullYear();
    var cny = w.Lunar.lunarToSolar(cy, 1, 1, false);
    var cnyDate = new Date(cny.y, cny.m - 1, cny.d);
    if (cnyDate < today) {
      var n2 = w.Lunar.lunarToSolar(cy + 1, 1, 1, false);
      cnyDate = new Date(n2.y, n2.m - 1, n2.d);
    }
    evs.push(base({
      title: '春节', emoji: '🧨', date: iso(cnyDate), cal: 'lunar',
      lunar: { y: cy, m: 1, d: 1, leap: false }, repeat: 'year',
      cat: 'cat_festival', blessing: '新年快乐，红包拿来～'
    }));

    // 元旦
    var ny = new Date(today.getFullYear(), 0, 1);
    if (ny < today) ny = new Date(today.getFullYear() + 1, 0, 1);
    evs.push(base({
      title: '元旦', emoji: '🎊', date: iso(ny), repeat: 'year', cat: 'cat_festival'
    }));

    // 期末考试
    evs.push(base({
      title: '期末考试', emoji: '📚', date: iso(addDays(today, 18)), cat: 'cat_exam',
      note: '复习计划：数学 3 章、英语单词 List 8',
      reminders: { on: true, days: [7, 3, 1, 0], time: '09:00' }
    }));

    // 樱花旅行
    evs.push(base({
      title: '樱花旅行', emoji: '🌸', date: iso(addDays(today, 46)), cat: 'cat_travel',
      note: '记得订酒店和车票', cover: { kind: 'gradient', value: 'g5' }
    }));

    // 过去的日子
    evs.push(base({
      title: '开学第一天', emoji: '🎒', date: iso(addDays(today, -32)), cat: 'cat_other',
      blessing: '这学期也要加油鸭！'
    }));

    return evs;
  }

  /* ---------- 加载 ---------- */
  function loadFromShards(meta) {
    state.categories = Array.isArray(meta.categories) && meta.categories.length ? meta.categories : PRESET_CATS.slice();
    state.settings = mergeSettings(DEFAULT_SETTINGS, meta.settings || {});
    state.capsules = Array.isArray(meta.capsules) ? meta.capsules.map(normalizeCapsule) : [];
    state.events = [];
    (meta.order || []).forEach(function (id) {
      var e = readJSON(EV + id);
      if (e) state.events.push(normalize(e));
    });
  }

  /* 老版本整包 → 分片，成功后腾出旧 key 的空间，但先留一份快照 */
  function migrate(raw) {
    var data = null;
    try { data = JSON.parse(raw); } catch (e) { data = null; }
    var v = (data && data.version) || 1;
    if (v < VERSION) {
      var bakKey = LEGACY + '_bak_v' + v;
      try { if (!localStorage.getItem(bakKey)) localStorage.setItem(bakKey, raw); } catch (e) { }
    }
    if (!data) {
      state.categories = PRESET_CATS.slice();
      state.settings = mergeSettings(DEFAULT_SETTINGS, {});
      state.events = [];
      state.capsules = [];
      return;
    }
    state.events = Array.isArray(data.events) ? data.events.map(normalize) : [];
    state.categories = Array.isArray(data.categories) && data.categories.length ? data.categories : PRESET_CATS.slice();
    state.settings = mergeSettings(DEFAULT_SETTINGS, data.settings || {});
    state.capsules = Array.isArray(data.capsules) ? data.capsules.map(normalizeCapsule) : [];
    // 只有新格式确实写成功了，才丢弃旧整包；否则下次启动还能再迁一次
    if (writeAll()) drop(LEGACY);
  }

  /* 把老数据里以 base64 内联的封面 / 头像挪进 IndexedDB，localStorage 只留 key。
     老版本没有做过这一步，图片会一直占着 5MB 配额。 */
  function migrateImages() {
    if (!w.ImgDB) return false;
    var changed = false;
    state.events.forEach(function (e) {
      if (e.cover && w.ImgDB.isData(e.cover.value)) {
        e.cover.value = w.ImgDB.put(w.ImgDB.newKey(), e.cover.value);
        markEv(e.id);
        changed = true;
      }
    });
    var av = state.settings.profile && state.settings.profile.avatar;
    if (w.ImgDB.isData(av)) {
      state.settings.profile.avatar = w.ImgDB.put(w.ImgDB.newKey(), av);
      markMeta();
      changed = true;
    }
    if (changed) flush();
    return changed;
  }

  function init() {
    var meta = readJSON(META);
    if (meta && Array.isArray(meta.order)) {
      loadFromShards(meta);
      // 分片被系统清掉时补一次写入，避免「有目录没内容」
      if (!state.events.length && meta.order.length) writeAll();
    } else {
      var raw = null;
      try { raw = localStorage.getItem(LEGACY); } catch (e) { }
      if (raw) {
        migrate(raw);
      } else {
        state.categories = PRESET_CATS.slice();
        state.settings = mergeSettings(DEFAULT_SETTINGS, {});
        state.events = seed();
        state.capsules = [];
        writeAll();
      }
    }
    ensureCats();
    migrateImages();
    autoBackup();
  }

  /* ---------- 写入：脏标记 + 节流 ---------- */
  var dirtyEv = {};
  var dirtyMeta = false;
  var flushTimer = null;

  function markEv(id) { if (id) dirtyEv[id] = true; }
  function markMeta() { dirtyMeta = true; }

  function schedule() {
    if (flushTimer) return;
    flushTimer = setTimeout(function () {
      flushTimer = null;
      flush();
    }, 140);
  }

  function metaPayload() {
    return JSON.stringify({
      version: VERSION,
      categories: state.categories,
      settings: state.settings,
      capsules: state.capsules,
      order: state.events.map(function (e) { return e.id; })
    });
  }

  function flush() {
    if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
    var ok = true;
    if (dirtyMeta) {
      if (write(META, metaPayload())) dirtyMeta = false;
      else ok = false;
    }
    for (var id in dirtyEv) {
      if (!Object.prototype.hasOwnProperty.call(dirtyEv, id)) continue;
      var ev = get(id);
      if (!ev) { drop(EV + id); delete dirtyEv[id]; continue; }
      // 写失败（比如存储快满）就先留着脏标记，下次变更或 flushNow 还会再试，别悄悄丢数据
      if (write(EV + id, JSON.stringify(ev))) delete dirtyEv[id];
      else ok = false;
    }
    return ok;
  }

  /* 全量重写：初始化、迁移、导入时用 */
  function writeAll() {
    dirtyMeta = true;
    state.events.forEach(function (e) { dirtyEv[e.id] = true; });
    return flush();
  }

  function emit() {
    schedule();
    try {
      w.dispatchEvent(new CustomEvent('store:change'));
    } catch (e) { }
  }

  /* ---------- 每日自动备份：本地滚动保留 3 份 ---------- */
  function snapshot() {
    return JSON.stringify({
      app: 'moe-countdown', version: VERSION, at: Date.now(),
      events: state.events, categories: state.categories,
      settings: state.settings, capsules: state.capsules
    });
  }

  function autoBackup() {
    var day = iso(new Date());
    try {
      if (localStorage.getItem(AUTO + 'date') === day) return;
      var data = snapshot();
      if (data.length > 1200000) return;
      for (var i = 2; i > 0; i--) {
        var prev = localStorage.getItem(AUTO + (i - 1));
        if (prev) localStorage.setItem(AUTO + i, prev);
        else localStorage.removeItem(AUTO + i);
      }
      localStorage.setItem(AUTO + 0, data);
      localStorage.setItem(AUTO + 'date', day);
    } catch (e) { }
  }

  function backups() {
    var out = [];
    for (var i = 0; i < 3; i++) {
      var raw = null;
      try { raw = localStorage.getItem(AUTO + i); } catch (e) { }
      if (!raw) continue;
      var o = null;
      try { o = JSON.parse(raw); } catch (e) { continue; }
      out.push({ idx: i, at: o.at || 0, size: raw.length, events: (o.events || []).length });
    }
    return out;
  }

  function restoreBackup(idx) {
    var raw = null;
    try { raw = localStorage.getItem(AUTO + idx); } catch (e) { }
    if (!raw) throw new Error('这份自动备份已不存在');
    var o = null;
    try { o = JSON.parse(raw); } catch (e) { throw new Error('这份自动备份已损坏'); }
    // 老快照是 {at, data:<整包字符串>}，新快照直接就是备份体
    if (o && typeof o.data === 'string') return importJSON(o.data);
    return importJSON(raw);
  }

  function mergeSettings(def, cur) {
    var out = {};
    for (var k in def) {
      if (!Object.prototype.hasOwnProperty.call(def, k)) continue;
      var dv = def[k];
      var cv = cur[k];
      if (dv && typeof dv === 'object' && !Array.isArray(dv)) {
        out[k] = mergeSettings(dv, cv && typeof cv === 'object' ? cv : {});
      } else {
        out[k] = (cv === undefined || cv === null) ? dv : cv;
      }
    }
    return out;
  }

  function ensureCats() {
    var ids = {};
    state.categories.forEach(function (c) { ids[c.id] = true; });
    PRESET_CATS.forEach(function (c) {
      if (!ids[c.id]) state.categories.push(c);
    });
  }

  function events() { return state.events; }
  function categories() { return state.categories; }
  function settings() { return state.settings; }
  function get(id) {
    for (var i = 0; i < state.events.length; i++) if (state.events[i].id === id) return state.events[i];
    return null;
  }

  /* 导入 / 老数据里可能出现 2026-02-31、空字符串这类坏日期。
     以前会一路传到 Calc，最后首页显示 "NaN 天"，这里统一兜成今天。 */
  function isDateStr(v) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(v == null ? '' : v).trim());
    if (!m) return '';
    var y = +m[1], mo = +m[2], d = +m[3];
    var dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return '';
    return y + '-' + (mo < 10 ? '0' + mo : mo) + '-' + (d < 10 ? '0' + d : d);
  }

  function fixDate(v) { return isDateStr(v) || iso(new Date()); }

  function validLunar(l) {
    return !!l && typeof l === 'object' &&
      l.y >= 1900 && l.y <= 2099 && l.m >= 1 && l.m <= 12 && l.d >= 1 && l.d <= 30;
  }

  function normalize(e) {
    var o = {
      id: e.id || uid(),
      title: String(e.title || '').trim() || '未命名日子',
      emoji: e.emoji || '✨',
      date: fixDate(e.date),
      cal: e.cal === 'lunar' ? 'lunar' : 'solar',
      lunar: e.lunar || null,
      repeat: e.repeat || 'none',
      everyN: Math.max(1, parseInt(e.everyN, 10) || 30),
      mode: e.mode === 'up' ? 'up' : 'down',
      subtasks: Array.isArray(e.subtasks) ? e.subtasks : [],
      cat: e.cat || 'cat_other',
      note: e.note || '',
      blessing: e.blessing || '',
      color: e.color || '',
      pinned: !!e.pinned,
      archived: !!e.archived,
      cover: e.cover || { kind: 'auto', value: '' },
      blur: e.blur || 0,
      dim: e.dim || 0,
      reminders: e.reminders || { on: false, days: [3, 1, 0], time: '09:00' },
      locked: !!e.locked,
      pwd: e.pwd || '',
      style: e.style || 'cute',
      card: e.card || { tag: true, lunar: true, blessing: true, meta: true, radius: 26, opacity: 1 },
      createdAt: e.createdAt || Date.now()
    };
    if (o.cal === 'lunar' && !validLunar(o.lunar)) {
      var p = o.date.split('-');
      o.lunar = w.Lunar.solarToLunar(+p[0], +p[1], +p[2]);
      if (!validLunar(o.lunar)) { o.cal = 'solar'; o.lunar = null; }
    }
    return o;
  }

  function add(e) {
    var ev = normalize(e);
    state.events.unshift(ev);
    markEv(ev.id);
    markMeta();
    emit();
    return ev;
  }

  /* 封面图换掉 / 日子删掉后，把没人用的图片从 IndexedDB 里清掉，
     否则它们会在每次启动时被读进内存，越攒越多 */
  function dropCover(key) {
    if (!key || !w.ImgDB || !w.ImgDB.isKey(key)) return;
    var stillUsed = state.events.some(function (e) { return e.cover && e.cover.value === key; });
    var av = state.settings && state.settings.profile && state.settings.profile.avatar;
    if (stillUsed || av === key) return;
    w.ImgDB.del(key);
  }

  function update(id, patch) {
    var ev = get(id);
    if (!ev) return null;
    var beforeCover = ev.cover && ev.cover.value;
    for (var k in patch) {
      if (Object.prototype.hasOwnProperty.call(patch, k)) ev[k] = patch[k];
    }
    var fixed = normalize(ev);
    for (var j in fixed) if (Object.prototype.hasOwnProperty.call(fixed, j)) ev[j] = fixed[j];
    var afterCover = ev.cover && ev.cover.value;
    if (beforeCover !== afterCover) dropCover(beforeCover);
    markEv(id);
    emit();
    return ev;
  }

  function remove(id) {
    var gone = get(id);
    state.events = state.events.filter(function (e) { return e.id !== id; });
    markEv(id);       // 已不存在 → flush 时删除对应的 key
    if (gone) dropCover(gone.cover && gone.cover.value);
    markMeta();
    emit();
  }

  function togglePin(id) {
    var ev = get(id);
    if (!ev) return false;
    ev.pinned = !ev.pinned;
    markEv(id);
    emit();
    return ev.pinned;
  }

  function toggleArchive(id) {
    var ev = get(id);
    if (!ev) return false;
    ev.archived = !ev.archived;
    if (ev.archived) ev.pinned = false;
    markEv(id);
    emit();
    return ev.archived;
  }

  /* ---------- 时间胶囊 ---------- */
  function normalizeCapsule(c) {
    return {
      id: c.id || ('cp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      title: String(c.title || '').trim() || '给未来的信',
      to: String(c.to || '').trim() || '未来的我',
      content: String(c.content || ''),
      emoji: c.emoji || '💌',
      grad: c.grad || 'g1',
      openAt: isDateStr(c.openAt) || iso(addDays(new Date(), 365)),
      createdAt: c.createdAt || Date.now(),
      openedAt: c.openedAt || 0,
      eventId: c.eventId || '',
      remind: c.remind !== false
    };
  }

  function capsules() {
    return state.capsules.slice().sort(function (a, b) {
      var da = a.openedAt ? 1 : 0, db = b.openedAt ? 1 : 0;
      if (da !== db) return da - db;
      return String(a.openAt) < String(b.openAt) ? -1 : 1;
    });
  }

  function capsule(id) {
    for (var i = 0; i < state.capsules.length; i++) if (state.capsules[i].id === id) return state.capsules[i];
    return null;
  }

  function addCapsule(c) {
    var cp = normalizeCapsule(c);
    state.capsules.unshift(cp);
    markMeta();
    emit();
    return cp;
  }

  function updateCapsule(id, patch) {
    var cp = capsule(id);
    if (!cp) return null;
    for (var k in patch) {
      if (Object.prototype.hasOwnProperty.call(patch, k)) cp[k] = patch[k];
    }
    var fixed = normalizeCapsule(cp);
    for (var j in fixed) if (Object.prototype.hasOwnProperty.call(fixed, j)) cp[j] = fixed[j];
    markMeta();
    emit();
    return cp;
  }

  function removeCapsule(id) {
    state.capsules = state.capsules.filter(function (c) { return c.id !== id; });
    markMeta();
    emit();
  }

  function openCapsule(id) {
    var cp = capsule(id);
    if (!cp || cp.openedAt) return cp;
    cp.openedAt = Date.now();
    markMeta();
    emit();
    return cp;
  }

  function catById(id) {
    for (var i = 0; i < state.categories.length; i++) if (state.categories[i].id === id) return state.categories[i];
    return PRESET_CATS[PRESET_CATS.length - 1];
  }

  function addCategory(name, emoji, color) {
    var c = {
      id: 'cat_' + Date.now().toString(36),
      name: name,
      emoji: emoji || '🏷️',
      color: color || '#FFDAC1'
    };
    state.categories.push(c);
    markMeta();
    emit();
    return c;
  }

  function removeCategory(id) {
    var preset = PRESET_CATS.some(function (c) { return c.id === id; });
    if (preset) return false;
    state.categories = state.categories.filter(function (c) { return c.id !== id; });
    state.events.forEach(function (e) {
      if (e.cat === id) { e.cat = 'cat_other'; markEv(e.id); }
    });
    markMeta();
    emit();
    return true;
  }

  function setSetting(path, value) {
    var parts = String(path).split('.');
    var obj = state.settings;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!obj[parts[i]]) obj[parts[i]] = {};
      obj = obj[parts[i]];
    }
    obj[parts[parts.length - 1]] = value;
    markMeta();
    schedule();
    return state.settings;
  }

  function imageMap() {
    try { return w.ImgDB ? w.ImgDB.dump() : {}; } catch (e) { return {}; }
  }

  function exportJSON() {
    return JSON.stringify({
      app: 'moe-countdown',
      version: VERSION,
      exportedAt: new Date().toISOString(),
      events: state.events,
      categories: state.categories,
      settings: state.settings,
      capsules: state.capsules,
      images: imageMap()
    }, null, 2);
  }

  /* 导入前预检：不动任何数据，只告诉用户这份文件能不能用、有什么问题 */
  function precheck(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) {
      return { ok: false, error: '这不是有效的 JSON 文件' };
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, error: '文件内容为空或格式不正确' };
    }
    if (!Array.isArray(data.events)) {
      return { ok: false, error: '文件里没有日子数据（缺少 events 字段）' };
    }
    var v = parseInt(data.version, 10) || 1;
    var warn = [];
    if (v > VERSION) warn.push('备份来自更新的版本（v' + v + '），可能有字段读不出来');
    if (data.app && data.app !== 'moe-countdown') warn.push('这个文件不是本应用导出的，请确认来源');
    var bad = 0;
    data.events.forEach(function (e) {
      if (!e || typeof e !== 'object' || !e.title || !e.date) bad++;
    });
    if (bad) warn.push(bad + ' 个日子缺少标题或日期，导入后会按默认值补齐');
    var imgs = 0;
    if (data.images && typeof data.images === 'object') imgs = Object.keys(data.images).length;
    return {
      ok: true,
      version: v,
      events: data.events.length,
      categories: Array.isArray(data.categories) ? data.categories.length : 0,
      capsules: Array.isArray(data.capsules) ? data.capsules.length : 0,
      images: imgs,
      warnings: warn
    };
  }

  function importJSON(text) {
    var pre = precheck(text);
    if (!pre.ok) throw new Error(pre.error);
    var data = JSON.parse(text);

    // 先清掉旧分片，避免残留孤儿 key
    state.events.forEach(function (e) { drop(EV + e.id); });
    dirtyEv = {};

    state.events = data.events.map(normalize);
    if (Array.isArray(data.categories) && data.categories.length) {
      state.categories = data.categories;
      ensureCats();
    }
    if (Array.isArray(data.capsules)) state.capsules = data.capsules.map(normalizeCapsule);
    if (data.settings) state.settings = mergeSettings(DEFAULT_SETTINGS, data.settings);
    if (data.images && w.ImgDB) w.ImgDB.load(data.images);
    writeAll();
    emit();
    return state.events.length;
  }

  function stats() {
    var live = state.events.filter(function (e) { return !e.archived; });
    return {
      total: live.length,
      archived: state.events.filter(function (e) { return e.archived; }).length,
      pinned: live.filter(function (e) { return e.pinned; }).length
    };
  }

  init();

  // 退出/切后台时把没落盘的内容立刻写完，避免节流窗口内丢数据
  w.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) flush();
  });

  w.Store = {
    PRESET_CATS: PRESET_CATS,
    VERSION: VERSION,
    events: events,
    categories: categories,
    settings: settings,
    get: get,
    add: add,
    update: update,
    remove: remove,
    togglePin: togglePin,
    toggleArchive: toggleArchive,
    catById: catById,
    addCategory: addCategory,
    removeCategory: removeCategory,
    setSetting: setSetting,
    capsules: capsules,
    capsule: capsule,
    addCapsule: addCapsule,
    updateCapsule: updateCapsule,
    removeCapsule: removeCapsule,
    openCapsule: openCapsule,
    exportJSON: exportJSON,
    importJSON: importJSON,
    precheck: precheck,
    backups: backups,
    restoreBackup: restoreBackup,
    autoBackup: autoBackup,
    stats: stats,
    save: flush,
    flush: flush,
    uid: uid,
    iso: iso,
    fromISO: fromISO,
    addDays: addDays
  };
})(window);
