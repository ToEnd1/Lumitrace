/* 封面图存储：IndexedDB（不受 localStorage 5MB 限制），内存缓存用于同步渲染
   · 事件里的 cover.value 只存 key（img_xxx），图片本体放在 IndexedDB
   · 老数据里的 base64 会在 Store 启动时自动迁到 IndexedDB
   · 浏览器不支持 IndexedDB 时退化为内存缓存，功能不报错，只是重启后丢图 */
(function (w) {
  'use strict';

  var DB_NAME = 'moe_img';
  var STORE = 'img';
  var DB_VERSION = 1;
  var db = null;
  var broken = false;
  var cache = {};
  var pending = [];
  var opening = null;

  function newKey() {
    return 'img_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function isKey(v) {
    return typeof v === 'string' && /^img_[a-z0-9]+$/i.test(v);
  }

  function isData(v) {
    return typeof v === 'string' && v.indexOf('data:image') === 0;
  }

  function run(op) {
    if (!db) {
      if (!broken) pending.push(op);
      return;
    }
    try {
      var tx = db.transaction(STORE, 'readwrite');
      var st = tx.objectStore(STORE);
      if (op.type === 'put') st.put(op.value, op.key);
      else st.delete(op.key);
    } catch (e) { }
  }

  function open(cb) {
    if (db || broken) { if (cb) cb(db); return; }
    if (opening) { if (cb) opening.push(cb); return; }
    opening = cb ? [cb] : [];
    var req;
    try { req = w.indexedDB && w.indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { req = null; }
    if (!req) { broken = true; finishOpen(); return; }
    req.onupgradeneeded = function () {
      var d = req.result;
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
    };
    req.onsuccess = function () { db = req.result; finishOpen(); };
    req.onerror = function () { broken = true; finishOpen(); };
    req.onblocked = function () { broken = true; finishOpen(); };
  }

  function finishOpen() {
    var cbs = opening || [];
    opening = null;
    var ops = pending;
    pending = [];
    cbs.forEach(function (fn) { try { fn(db); } catch (e) { } });
    ops.forEach(run);
  }

  function put(key, dataUrl) {
    if (!key || !dataUrl) return key;
    cache[key] = dataUrl;
    if (db) run({ type: 'put', key: key, value: dataUrl });
    else { pending.push({ type: 'put', key: key, value: dataUrl }); open(); }
    return key;
  }

  function del(key) {
    if (!key) return;
    delete cache[key];
    if (db) run({ type: 'delete', key: key });
    else pending.push({ type: 'delete', key: key });
  }

  /* 同步读取：渲染时用，没加载到就返回空串 */
  function get(key) {
    return cache[key] || '';
  }

  function url(value) {
    if (!value) return '';
    if (isData(value)) return value;
    return cache[value] || '';
  }

  /* 备份用：把内存里的图片全部导出 */
  function dump() {
    var out = {};
    for (var k in cache) if (Object.prototype.hasOwnProperty.call(cache, k)) out[k] = cache[k];
    return out;
  }

  /* 恢复备份：把 images 写回 IndexedDB */
  function load(map) {
    if (!map || typeof map !== 'object') return 0;
    var n = 0;
    for (var k in map) {
      if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
      if (!isKey(k) || !isData(map[k])) continue;
      put(k, map[k]);
      n++;
    }
    return n;
  }

  /* 启动时把所有图片读进内存，保证重启后封面正常显示 */
  function preload(cb) {
    open(function (d) {
      if (!d) { if (cb) cb(0); return; }
      try {
        var tx = d.transaction(STORE, 'readonly');
        var st = tx.objectStore(STORE);
        var rk = st.getAllKeys();
        var rv = st.getAll();
        tx.oncomplete = function () {
          var ks = rk.result || [];
          var vs = rv.result || [];
          for (var i = 0; i < ks.length; i++) {
            if (vs[i]) cache[ks[i]] = vs[i];
          }
          if (cb) cb(ks.length);
        };
        tx.onerror = function () { if (cb) cb(0); };
      } catch (e) { if (cb) cb(0); }
    });
  }

  w.ImgDB = {
    newKey: newKey,
    isKey: isKey,
    isData: isData,
    put: put,
    del: del,
    get: get,
    url: url,
    dump: dump,
    load: load,
    preload: preload
  };
})(window);
