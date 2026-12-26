/* 分类页：搜索 + 分类标签 + 双列网格 + 长按编辑 */
(function (w) {
  'use strict';

  var UI = w.UI, Calc = w.Calc, Store = w.Store;
  var $ = UI.$, $$ = UI.$$, esc = UI.esc, icon = UI.icon;

  var activeCat = 'all';
  var keyword = '';
  var longTimer = null;
  var shownCount = 60;
  var lastFilter = '';
  var sortBy = 'time';   // time | name
  var viewMode = 'grid'; // grid | list

  function tint(hex, amt) {
    var c = String(hex || '#FFDAC1').replace('#', '');
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    var r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
    function mix(v) { return Math.round(v + (255 - v) * amt); }
    return 'rgb(' + mix(r) + ',' + mix(g) + ',' + mix(b) + ')';
  }

  function filtered() {
    var list = Store.events().filter(function (e) { return !e.archived; });
    if (activeCat !== 'all') list = list.filter(function (e) { return e.cat === activeCat; });
    if (keyword) {
      var k = keyword.toLowerCase();
      list = list.filter(function (e) {
        return (e.title || '').toLowerCase().indexOf(k) >= 0 ||
          (e.note || '').toLowerCase().indexOf(k) >= 0;
      });
    }
    var out = Calc.sorted(list);
    if (sortBy === 'name') {
      out.sort(function (a, b) { return String(a.title).localeCompare(String(b.title), 'zh'); });
    }
    return out;
  }

  function cardHTML(ev) {
    var inf = Calc.info(ev);
    var cat = Store.catById(ev.cat);
    var color = ev.color || cat.color;
    var dcls = ev.color ? '' : inf.urgency.dcls;
    var num = inf.isToday ? '今天' : inf.absDays;
    return '<div class="cat-card" data-id="' + esc(ev.id) + '">' +
      '<div class="stripe" style="background:' + esc(color) + '"></div>' +
      (ev.pinned ? '<span class="pin">' + icon('pin', 13) + '</span>' : '') +
      '<div class="emo">' + esc(ev.emoji || cat.emoji) + '</div>' +
      '<div class="name">' + esc(ev.title) +
      (ev.locked ? ' ' + icon('lock', 12) : '') + '</div>' +
      '<div class="date">' + Calc.fmtCNShort(inf.target) + ' · ' + esc(cat.name) + '</div>' +
      '<div class="foot"><span class="n ' + dcls + '" style="' + (ev.color ? 'color:' + esc(ev.color) : '') + '">' +
      num + '</span><span class="u">' + (inf.isToday ? '' : (inf.isPast ? '天前' : '天后')) + '</span></div>' +
      '</div>';
  }

  /* 列表模式：一行一个，信息更紧凑 */
  function rowHTML(ev) {
    var inf = Calc.info(ev);
    var cat = Store.catById(ev.cat);
    var color = ev.color || cat.color;
    var dcls = ev.color ? '' : inf.urgency.dcls;
    return '<div class="event-row" data-open="' + esc(ev.id) + '">' +
      '<div class="bubble" style="background:' + tint(color, 0.72) + '">' + esc(ev.emoji || cat.emoji) + '</div>' +
      '<div class="info"><div class="name"><span class="t">' + esc(ev.title) + '</span>' +
      (ev.pinned ? '<span class="pin-ico">' + icon('pin', 12) + '</span>' : '') + '</div>' +
      '<div class="meta">' + Calc.fmtCNShort(inf.target) + ' · ' + esc(cat.name) + '</div></div>' +
      '<div class="days ' + dcls + '"' + (ev.color ? ' style="color:' + esc(ev.color) + '"' : '') + '>' +
      (inf.isToday ? '<span class="n" style="font-size:1rem">今天</span>'
        : '<span class="n">' + inf.absDays + '</span><span class="u">天</span>') +
      '</div></div>';
  }

  function render() {
    var wrap = $('#catInner');
    if (!wrap) return;
    var cats = Store.categories();
    var pool = Store.events().filter(function (e) { return !e.archived; });
    var counts = {};
    pool.forEach(function (e) { counts[e.cat] = (counts[e.cat] || 0) + 1; });
    var chips = '<button class="chip ' + (activeCat === 'all' ? 'active' : '') + '" data-cat="all">全部<em>' + pool.length + '</em></button>' +
      cats.map(function (c) {
        return '<button class="chip ' + (activeCat === c.id ? 'active' : '') + '" data-cat="' + esc(c.id) + '">' +
          esc(c.emoji) + ' ' + esc(c.name) + '<em>' + (counts[c.id] || 0) + '</em></button>';
      }).join('');

    var list = filtered();
    var key = activeCat + '|' + keyword;
    if (key !== lastFilter) { lastFilter = key; shownCount = 60; }
    var isGrid = viewMode === 'grid';
    var catName = activeCat === 'all' ? '全部' : ((Store.catById(activeCat) || {}).name || '全部');
    var body = list.slice(0, shownCount).map(isGrid ? cardHTML : rowHTML).join('');
    if (!list.length) {
      body = '<div class="empty"' + (isGrid ? ' style="grid-column:1/3"' : '') + '><div class="emo">🌸</div>' +
        '<div class="txt">' + (keyword ? '没有找到匹配的日子' : '这个分类还是空的') + '</div></div>';
    }
    var more = list.length > shownCount
      ? '<button class="load-more" id="catMore">显示更多（还有 ' + (list.length - shownCount) + ' 个）</button>' : '';
    var newBtn = isGrid
      ? '<div class="cat-card new" id="newCat"><span class="plus">＋</span><span class="t">新建分类</span></div>'
      : '<button class="cat-new-row" id="newCat">＋ 新建分类</button>';

    wrap.innerHTML =
      '<div class="page-head"><div><div class="hello">分类浏览</div>' +
      '<div class="sub">按类型收好每一个小日子</div></div>' +
      '<div class="deco-emoji">🌸</div></div>' +
      '<div class="search-bar">' + icon('search', 18) +
      '<input id="catSearch" placeholder="搜索日子名称或备注" value="' + esc(keyword) + '">' +
      (keyword ? '<button class="clear" id="clearSearch">' + icon('close', 16) + '</button>' : '') +
      '</div>' +
      '<div class="chips" id="catChips">' + chips + '</div>' +
      '<div class="cat-meta">' +
      '<span class="cm-count">' + esc(catName) + ' · ' + list.length + ' 个</span>' +
      '<span class="cm-acts">' +
      '<button class="cm-btn' + (sortBy === 'name' ? ' on' : '') + '" id="catSort">' + (sortBy === 'name' ? '按名称' : '按时间') + '</button>' +
      '<button class="cm-btn' + (isGrid ? '' : ' on') + '" id="catView">' + (isGrid ? '网格' : '列表') + '</button>' +
      '</span></div>' +
      '<div class="' + (isGrid ? 'cat-grid' : 'cat-list') + '" id="catGrid">' + body + more + newBtn + '</div>';

    bind();
  }

  function bind() {
    var search = $('#catSearch');
    if (search) {
      search.addEventListener('input', function () {
        keyword = search.value.trim();
        var pos = search.selectionStart;
        render();
        var s2 = $('#catSearch');
        if (s2) { s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (e) { } }
      });
    }
    var clear = $('#clearSearch');
    if (clear) clear.onclick = function () { keyword = ''; render(); };

    var more = $('#catMore');
    if (more) more.onclick = function () { shownCount += 60; render(); };

    var sortBtn = $('#catSort');
    if (sortBtn) sortBtn.onclick = function () { sortBy = sortBy === 'time' ? 'name' : 'time'; render(); };
    var viewBtn = $('#catView');
    if (viewBtn) viewBtn.onclick = function () { viewMode = viewMode === 'grid' ? 'list' : 'grid'; render(); };

    $$('#catGrid .event-row[data-open]').forEach(function (r) {
      r.onclick = function () { Detail.open(r.getAttribute('data-open')); };
      var t = null;
      r.addEventListener('touchstart', function () {
        clearTimeout(t);
        t = setTimeout(function () { Editor.open(r.getAttribute('data-open')); }, 520);
      }, { passive: true });
      r.addEventListener('touchend', function () { clearTimeout(t); }, { passive: true });
      r.addEventListener('touchmove', function () { clearTimeout(t); }, { passive: true });
    });

    $$('#catChips .chip').forEach(function (b) {
      var cid = b.getAttribute('data-cat');
      b.onclick = function () {
        activeCat = cid;
        render();
        UI.haptic(6);
      };
      // 长按删除自定义分类
      var timer = null;
      b.addEventListener('touchstart', function () {
        timer = setTimeout(function () {
          if (cid === 'all') return;
          var preset = Store.PRESET_CATS.some(function (c) { return c.id === cid; });
          if (preset) return;
          var cat = Store.catById(cid);
          UI.confirm({ title: '删除分类「' + cat.name + '」？', text: '该分类下的日子会移到「其他」。', ok: '删除', danger: true })
            .then(function (ok) {
              if (!ok) return;
              Store.removeCategory(cid);
              if (activeCat === cid) activeCat = 'all';
              render();
              UI.toast('分类已删除');
            });
        }, 600);
      }, { passive: true });
      b.addEventListener('touchend', function () { clearTimeout(timer); }, { passive: true });
      b.addEventListener('touchmove', function () { clearTimeout(timer); }, { passive: true });
    });

    $$('#catGrid .cat-card[data-id]').forEach(function (card) {
      var id = card.getAttribute('data-id');
      var suppress = false;
      var timer = null;
      card.addEventListener('click', function () {
        if (suppress) { suppress = false; return; }
        Detail.open(id);
      });
      card.addEventListener('touchstart', function () {
        clearTimeout(timer);
        suppress = false;
        timer = setTimeout(function () {
          suppress = true;
          UI.haptic(20);
          Editor.open(id);
        }, 520);
      }, { passive: true });
      card.addEventListener('touchend', function () { clearTimeout(timer); }, { passive: true });
      card.addEventListener('touchmove', function () { clearTimeout(timer); suppress = false; }, { passive: true });
    });

    var newCat = $('#newCat');
    if (newCat) newCat.onclick = createCategory;
  }

  function createCategory() {
    var emojis = ['🏷️', '🎂', '📚', '💗', '🎉', '✈️', '💼', '✨', '🎤', '🌸', '🐰', '☕️'];
    var picked = '🏷️';
    UI.openSheet(
      '<div class="sheet-head"><span class="grabber"></span><span class="title">新建分类</span>' +
      '<button class="icon-btn plain" id="ncClose">' + icon('close', 20) + '</button></div>' +
      '<div class="sheet-body">' +
      '<div class="field" style="margin-bottom:14px">' +
      '<div class="field-label">分类名称</div>' +
      '<input class="input" id="ncName" maxlength="10" placeholder="如：亲友生日 / 演唱会">' +
      '</div>' +
      '<div class="field">' +
      '<div class="field-label">选个图标</div>' +
      '<div class="emoji-quick" id="ncEmoji">' + emojis.map(function (e, i) {
        return '<button class="' + (i === 0 ? 'on' : '') + '" data-e="' + e + '">' + e + '</button>';
      }).join('') + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="sheet-foot"><button class="btn btn-ghost" id="ncCancel">取消</button>' +
      '<button class="btn btn-primary" id="ncSave">' + icon('check', 18) + '创建</button></div>',
      function (sheet) {
        $('#ncClose', sheet).onclick = UI.closeSheet;
        $('#ncCancel', sheet).onclick = UI.closeSheet;
        $$('#ncEmoji button', sheet).forEach(function (b) {
          b.onclick = function () {
            picked = b.getAttribute('data-e');
            $$('#ncEmoji button', sheet).forEach(function (x) { x.classList.toggle('on', x === b); });
          };
        });
        $('#ncSave', sheet).onclick = function () {
          var name = $('#ncName', sheet).value.trim();
          if (!name) { UI.toast('给分类起个名字吧'); return; }
          var c = Store.addCategory(name, picked);
          UI.closeSheet();
          activeCat = c.id;
          render();
          UI.toast('分类「' + name + '」已创建 ♪');
        };
      }
    );
  }

  w.Category = {
    render: render,
    reset: function () { activeCat = 'all'; keyword = ''; }
  };
})(window);
