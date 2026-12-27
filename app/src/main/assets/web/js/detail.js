/* 日子详情：大封面、超大天数、精确倒计时、密码锁、操作区 */
(function (w) {
  'use strict';

  var UI = w.UI, Calc = w.Calc, Store = w.Store, Native2 = w.Native2;
  var $ = UI.$, $$ = UI.$$, esc = UI.esc, icon = UI.icon;

  var unlocked = {};
  var screen = null;
  var currentId = null;
  var tickTimer = null;
  var typingTimer = null;

  function coverStyle(ev) {
    var inf = Calc.info(ev);
    if (ev.cover && ev.cover.kind === 'photo' && ev.cover.value) {
      var src = w.ImgDB ? w.ImgDB.url(ev.cover.value) : ev.cover.value;
      if (src) {
        return { html: '<img class="cover-img" src="' + src + '" decoding="async"><div class="cover-mask"></div>', cls: '' };
      }
    }
    if (ev.cover && ev.cover.kind === 'gradient' && ev.cover.value) {
      var g = (w.GRADS || []).filter(function (x) { return x.id === ev.cover.value; })[0];
      if (g) return { html: '', cls: '', style: ' style="background:' + g.css + '"' };
    }
    if (ev.color) {
      var tint = w.Home ? w.Home.tint : function (c) { return c; };
      return { html: '', cls: '', style: ' style="background:linear-gradient(150deg,' + tint(ev.color, 0.8) + ',' + tint(ev.color, 0.3) + ')"' };
    }
    return { html: '', cls: inf.urgency.cls, style: '' };
  }

  function infoHTML(ev, inf) {
    var cat = Store.catById(ev.cat);
    var rep = Calc.repeatText(ev) + (inf.ordinal > 1 ? ' · 第 ' + inf.ordinal + ' 次' : '');
    var lunar = Calc.lunarOf(inf.target);
    var lunarLine = '农历' + lunar.text + (lunar.festival ? ' · ' + lunar.festival : '') + ' · ' + lunar.ganzhi;

    var rows = '';
    rows += '<div class="info-row"><span class="k">日期</span><span class="v">' + Calc.fmtCN(inf.target) + ' ' + Calc.weekday(inf.target) + '</span></div>';
    rows += '<div class="info-row"><span class="k">农历</span><span class="v">' + esc(lunarLine) + '</span></div>';
    rows += '<div class="info-row"><span class="k">分类</span><span class="v">' + esc(cat.emoji) + ' ' + esc(cat.name) + '</span></div>';
    rows += '<div class="info-row"><span class="k">重复</span><span class="v">' + esc(rep) + '</span></div>';
    return rows;
  }

  /* 信息卡片的统一小标题 */
  function secHead(text, extra) {
    return '<div class="d-sec-head"><i class="d-dot"></i><span>' + text + '</span>' + (extra || '') + '</div>';
  }

  /* 顶部小标签：分类 / 重复 / 状态 */
  function heroPillsHTML(ev) {
    var cat = Store.catById(ev.cat);
    var out = '<span class="hp" style="--hp:' + esc(cat.color) + '">' + esc(cat.emoji) + ' ' + esc(cat.name) + '</span>';
    out += '<span class="hp">' + esc(Calc.repeatText(ev)) + '</span>';
    if (ev.pinned) out += '<span class="hp hp-soft">已置顶</span>';
    if (ev.archived) out += '<span class="hp hp-soft">已归档</span>';
    return '<div class="hero-pills">' + out + '</div>';
  }

  /* 提醒卡 */
  function reminderCardHTML(ev) {
    var on = !!(ev.reminders && ev.reminders.on);
    var detail = on
      ? (ev.reminders.days || []).map(function (d) { return d === 0 ? '当天' : '提前 ' + d + ' 天'; }).join(' · ') + ' · ' + ev.reminders.time
      : '还没有开启提醒，编辑时可以设置';
    return '<div class="detail-card d-sec">' +
      secHead('提醒', '<span class="d-badge ' + (on ? 'on' : '') + '">' + (on ? '已开启' : '未开启') + '</span>') +
      '<div class="rem-line ' + (on ? '' : 'off') + '">' + esc(detail) + '</div>' +
      '</div>';
  }

  /* 备注卡 */
  function noteCardHTML(note) {
    return '<div class="detail-card d-sec">' + secHead('备注') +
      '<div class="note-text">' + esc(note) + '</div></div>';
  }

  /* 寄语卡 */
  function quoteCardHTML(text) {
    return '<div class="detail-card d-quote">“' + esc(text) + '”</div>';
  }

  function preciseHTML() {
    return w.Clock.markup();
  }

  /* ---------- 子任务树 ---------- */
  function subTasks(ev) { return Array.isArray(ev.subtasks) ? ev.subtasks : []; }

  function subPct(list) {
    if (!list.length) return { done: 0, total: 0, pct: 0 };
    var done = list.filter(function (t) { return t.done; }).length;
    return { done: done, total: list.length, pct: Math.round(done / list.length * 100) };
  }

  function childrenOf(list, pid) {
    return list.filter(function (t) { return (t.parent || '') === (pid || ''); });
  }

  function subRowHTML(t, depth, list) {
    var meta = '';
    if (t.due) {
      var d = Calc.parseISO(t.due);
      var n = Calc.daysBetween(Calc.today(), d);
      meta = Calc.fmtCNShort(d) + ' · ' + (n === 0 ? '就是今天' : (n > 0 ? '还有 ' + n + ' 天' : '已过 ' + (-n) + ' 天'));
    }
    var kids = childrenOf(list, t.id);
    return '<div class="sub-row' + (t.done ? ' done' : '') + '" style="padding-left:' + (depth * 16) + 'px" data-sub="' + esc(t.id) + '" data-parent="' + esc(t.parent || '') + '">' +
      '<button class="sub-check' + (t.done ? ' on' : '') + '" data-check="' + esc(t.id) + '">' + (t.done ? '✓' : '') + '</button>' +
      '<div class="grow"><div class="sub-t">' + esc(t.title) + '</div>' +
      (meta ? '<div class="sub-d">' + meta + '</div>' : '') + '</div>' +
      (depth === 0 ? '<button class="sub-add" data-parent="' + esc(t.id) + '">＋</button>' : '') +
      '</div>' +
      kids.map(function (k) { return subRowHTML(k, depth + 1, list); }).join('');
  }

  function subtaskCardHTML(ev) {
    var list = subTasks(ev);
    var p = subPct(list);
    var body = list.length
      ? '<div class="sub-list">' + childrenOf(list, '').map(function (t) { return subRowHTML(t, 0, list); }).join('') + '</div>'
      : '<div class="sub-empty">把大目标拆成小步骤，每天只做今天该做的</div>';
    return '<div class="detail-card sub-card">' +
      '<div class="sub-head"><span>' + icon('check', 15) + ' 子任务</span>' +
      (list.length ? '<span class="sub-pct">' + p.done + '/' + p.total + ' · ' + p.pct + '%</span>' : '') +
      '</div>' +
      (list.length ? '<div class="sub-bar"><i style="width:' + p.pct + '%"></i></div>' : '') +
      body +
      (list.length > 1 ? '<div class="sub-tip">长按子任务可以拖动排序</div>' : '') +
      '<button class="sub-new" id="subNew">' + icon('plus', 14) + ' 添加子任务</button>' +
      '</div>';
  }

  function bindSubtasks(root, ev) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-check]'), function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-check');
        var list = subTasks(ev).map(function (t) {
          return t.id === id ? { id: t.id, title: t.title, done: !t.done, due: t.due || '', parent: t.parent || '' } : t;
        });
        Store.update(ev.id, { subtasks: list });
        UI.haptic(8);
        refresh();
      };
    });
    Array.prototype.forEach.call(root.querySelectorAll('.sub-add'), function (b) {
      b.onclick = function () {
        var pid = b.getAttribute('data-parent');
        UI.inputBox({ title: '添加子任务', placeholder: '这一小步做什么？', maxlength: 20 }).then(function (v) {
          if (!v) return;
          var list = subTasks(ev).slice();
          list.push({ id: Store.uid(), title: v, done: false, due: '', parent: pid });
          Store.update(ev.id, { subtasks: list });
          refresh();
        });
      };
    });
    var addBtn = root.querySelector('#subNew');
    if (addBtn) addBtn.onclick = function () {
      UI.inputBox({ title: '添加子任务', placeholder: '比如：一轮复习', maxlength: 20 }).then(function (v) {
        if (!v) return;
        var list = subTasks(ev).slice();
        list.push({ id: Store.uid(), title: v, done: false, due: '', parent: '' });
        Store.update(ev.id, { subtasks: list });
        refresh();
      });
    };
    bindSubDrag(root, ev);
  }

  /* 长按 380ms 后上下拖动排序（只在同一层级内调整） */
  function bindSubDrag(root, ev) {
    var wrap = root.querySelector('.sub-list');
    if (!wrap) return;
    var timer = null;
    var row = null;
    var target = null;
    var startX = 0, startY = 0, curY = 0;
    var moved = false;
    var dragging = false;

    function clearMarks() {
      Array.prototype.forEach.call(wrap.querySelectorAll('.sub-row'), function (r) {
        r.classList.remove('dragging', 'drop-target');
        r.style.transform = '';
      });
    }

    function begin(r) {
      dragging = true;
      row = r;
      row.classList.add('dragging');
      UI.haptic(18);
    }

    function onDown(e) {
      if (e.touches.length !== 1) return;
      var t = e.target;
      if (!t || !t.closest || t.closest('button')) return;
      var r = t.closest('.sub-row');
      if (!r) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      curY = startY;
      moved = false;
      row = r;
      timer = setTimeout(function () { timer = null; begin(r); }, 380);
    }

    function onMove(e) {
      if (e.touches.length !== 1) return;
      var x = e.touches[0].clientX;
      var y = e.touches[0].clientY;
      if (!dragging) {
        if (Math.abs(y - startY) > 8 || Math.abs(x - startX) > 8) {
          if (timer) { clearTimeout(timer); timer = null; }
          row = null;
        }
        return;
      }
      e.preventDefault();
      curY = y;
      moved = true;
      row.style.transform = 'translateY(' + (curY - startY) + 'px)';
      var el = document.elementFromPoint(x, y);
      var r = el && el.closest ? el.closest('.sub-row') : null;
      if (r && r !== row && (r.getAttribute('data-parent') || '') === (row.getAttribute('data-parent') || '')) {
        if (target && target !== r) target.classList.remove('drop-target');
        target = r;
        target.classList.add('drop-target');
      }
    }

    function onUp() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (!dragging) { row = null; return; }
      var dragged = row;
      var tgt = target;
      var parent = dragged.getAttribute('data-parent') || '';
      dragging = false;
      clearMarks();
      row = null;
      target = null;
      if (!moved || !tgt) return;

      var list = subTasks(ev).slice();
      var sib = list.filter(function (t) { return (t.parent || '') === parent; });
      var fromIdx = -1, toIdx = -1, draggedItem = null;
      sib.forEach(function (t, i) {
        if (t.id === dragged.getAttribute('data-sub')) { fromIdx = i; draggedItem = t; }
        if (t.id === tgt.getAttribute('data-sub')) toIdx = i;
      });
      if (fromIdx < 0 || toIdx < 0 || !draggedItem || fromIdx === toIdx) return;

      var rect = tgt.getBoundingClientRect();
      var after = curY > rect.top + rect.height / 2;
      sib.splice(fromIdx, 1);
      if (fromIdx < toIdx) toIdx--;
      sib.splice(after ? toIdx + 1 : toIdx, 0, draggedItem);

      // 把重排后的同级项按原来的位置塞回扁平列表，父子关系不变
      var si = 0;
      var out = list.map(function (t) {
        if ((t.parent || '') === parent) return sib[si++];
        return t;
      });
      Store.update(ev.id, { subtasks: out });
      UI.haptic(12);
      refresh();
    }

    wrap.addEventListener('touchstart', onDown, { passive: true });
    wrap.addEventListener('touchmove', onMove, { passive: false });
    wrap.addEventListener('touchend', onUp);
    wrap.addEventListener('touchcancel', onUp);
  }

  function open(id) {
    var ev = Store.get(id);
    if (!ev) { UI.toast('这个日子已不存在'); return; }
    currentId = id;
    render(ev);
    if (!unlocked[id] && ev.locked) {
      showLock(ev);
    } else {
      startTicking(ev);
    }
  }

  function render(ev) {
    var inf = Calc.info(ev);
    var cov = coverStyle(ev);
    var card = ev.card || {};
    var dayLabel = inf.isToday ? '就是今天' : (inf.isPast ? '已经过去' : '还有');
    var num = inf.isToday ? 0 : inf.absDays;
    var heroStyle = cov.style || '';
    var extra = '';
    if (card.radius) extra += 'border-radius:' + card.radius + 'px;';
    if (card.opacity && card.opacity < 1) extra += 'opacity:' + card.opacity + ';';
    if (extra) {
      heroStyle = heroStyle
        ? heroStyle.replace(/^\s*style="/, 'style="' + extra)
        : ' style="' + extra + '"';
    }
    var subParts = [];
    if (card.meta !== false) subParts.push(Calc.fmtCN(inf.target), Calc.weekday(inf.target));
    if (card.lunar !== false) subParts.push('农历' + Calc.lunarOf(inf.target).text);

    var html =
      '<div class="detail-hero ' + cov.cls + '"' + heroStyle + '>' +
      cov.html +
      '<button class="detail-back" id="dBack">' + icon('back', 20) + '</button>' +
      '<button class="detail-more" id="dMore">' + icon('more', 20) + '</button>' +
      '<div class="detail-label">' + dayLabel + '</div>' +
      '<div class="detail-num-row">' +
      '<span class="detail-num" id="detailNum" data-val="' + num + '">' + num + '</span>' +
      '<span class="detail-unit">天</span>' +
      '</div>' +
      '<div class="detail-title"><span>' + esc(ev.emoji || '✨') + '</span>' + esc(ev.title) + '</div>' +
      (subParts.length ? '<div class="detail-sub">' + esc(subParts.join(' · ')) + '</div>' : '') +
      heroPillsHTML(ev) +
      '</div>' +
      '<div class="detail-body">' +
      '<div class="precise-box">' +
      '<div class="precise-title">' + (inf.target.getTime() <= Date.now() ? '已经过去' : '距离这一天还有') + '</div>' +
      '<div class="precise-line" id="preciseLine"><span class="caret"></span></div>' +
      '</div>' +
      '<div class="detail-card d-sec">' + secHead('日子信息') + infoHTML(ev, inf) + '</div>' +
      reminderCardHTML(ev) +
      (ev.note ? noteCardHTML(ev.note) : '') +
      (card.blessing !== false && ev.blessing ? quoteCardHTML(ev.blessing) : '') +
      subtaskCardHTML(ev) +
      '</div>' +
      '<div class="detail-foot">' +
      '<button class="btn btn-ghost detail-edit" id="dEdit">' + icon('edit', 18) + '编辑</button>' +
      '<button class="btn btn-primary detail-share" id="dShare">' + icon('share', 18) + '分享卡片</button>' +
      '</div>';

    if (screen) { UI.closeScreen(screen); screen = null; }
    screen = UI.openScreen(html, function (root) {
      var bBack = root.querySelector('.detail-back');
      var bMore = root.querySelector('.detail-more');
      var bEdit = root.querySelector('.detail-edit');
      var bShare = root.querySelector('.detail-share');
      if (bBack) bBack.onclick = function () { close(); };
      if (bMore) bMore.onclick = function () { moreMenu(ev); };
      if (bEdit) bEdit.onclick = function () { Editor.open(ev.id); };
      if (bShare) bShare.onclick = function () { Share.open(ev.id); };
      bindSubtasks(root, ev);
    });
  }

  function close() {
    stopTicking();
    if (screen) { UI.closeScreen(screen); screen = null; }
    currentId = null;
  }

  function startTicking(ev) {
    stopTicking();
    var line = $('#preciseLine');
    if (!line) return;
    var inf = Calc.info(ev);
    var target = inf.target;
    var anim = !document.documentElement.classList.contains('anim-off');

    function mount() {
      line.innerHTML = preciseHTML();
      tickTimer = w.Clock.run(line, target, function () {
        var title = document.querySelector('.precise-title');
        if (title) title.textContent = '已经过去';
      });
    }

    if (!anim) { mount(); return; }

    // 打字机入场：只有一个文本节点在变，结束后无缝换成平滑秒表
    var full = Calc.preciseText(Calc.precise(target));
    line.innerHTML = '<span id="typeText"></span><span class="caret"></span>';
    var span = $('#typeText', line);
    var i = 0;
    typingTimer = setInterval(function () {
      if (!span || !document.body.contains(span)) { stopTicking(); return; }
      i++;
      span.textContent = full.slice(0, i);
      if (i >= full.length) {
        clearInterval(typingTimer);
        typingTimer = null;
        mount();
      }
    }, 30);
  }

  function stopTicking() {
    if (tickTimer) { tickTimer.stop(); tickTimer = null; }
    if (typingTimer) { clearInterval(typingTimer); typingTimer = null; }
  }

  /* ---------- 更多菜单 ---------- */
  function moreMenu(ev) {
    var isPinned = ev.pinned, isArch = ev.archived;
    UI.openSheet(
      '<div class="sheet-head"><span class="grabber"></span><span class="title">更多操作</span>' +
      '<button class="icon-btn plain" id="mmClose">' + icon('close', 20) + '</button></div>' +
      '<div class="sheet-body" style="padding-bottom:24px">' +
      '<div class="setting-group" style="margin-bottom:10px">' +
      row('pin', isPinned ? '取消置顶' : '置顶到首页', 'mPin') +
      row('archive', isArch ? '取消归档' : '归档这个日子', 'mArch') +
      row('lock', ev.locked ? '关闭密码锁' : '设置密码锁', 'mLock') +
      row('grid', (Native2.canPinWidget && Native2.canPinWidget()) ? '添加小组件到桌面' : '如何添加小组件', 'mAddWidget') +
      row('share', '生成分享卡片', 'mShare') +
      '</div>' +
      '<div class="setting-group">' +
      row('trash', '删除这个日子', 'mDel') +
      '</div>' +
      '</div>',
      function (sheet) {
        $('#mmClose', sheet).onclick = UI.closeSheet;
        $('#mPin', sheet).onclick = function () {
          var v = Store.togglePin(ev.id);
          UI.closeSheet(); render(Store.get(ev.id)); startTicking(Store.get(ev.id));
          UI.toast(v ? '已置顶 ♪' : '已取消置顶');
          App.refreshAll();
        };
        $('#mArch', sheet).onclick = function () {
          var v = Store.toggleArchive(ev.id);
          Native2.syncEvent(Store.get(ev.id));
          UI.closeSheet();
          UI.toast(v ? '已归档，可在「我的-已归档」查看' : '已取消归档');
          App.refreshAll();
          if (v) close(); else render(Store.get(ev.id));
        };
        $('#mLock', sheet).onclick = function () {
          if (ev.locked) {
            Store.update(ev.id, { locked: false, pwd: '' });
            UI.closeSheet(); render(Store.get(ev.id));
            UI.toast('已关闭密码锁');
          } else {
            UI.closeSheet();
            UI.inputBox({ title: '设置 4-6 位数字密码', placeholder: '例如 0824', maxlength: 6 }).then(function (v) {
              if (!v) return;
              if (!/^\d{4,6}$/.test(v)) { UI.toast('请输入 4-6 位数字'); return; }
              Store.update(ev.id, { locked: true, pwd: v });
              unlocked[ev.id] = true;
              render(Store.get(ev.id));
              UI.toast('密码锁已开启');
            });
          }
        };
        $('#mAddWidget', sheet).onclick = function () {
          UI.closeSheet();
          Native2.pinWidget(Store.settings().widget.style, ev.id);
        };
        $('#mShare', sheet).onclick = function () { UI.closeSheet(); Share.open(ev.id); };
        $('#mDel', sheet).onclick = function () {
          UI.closeSheet();
          UI.confirm({
            title: '删除这个日子？', text: '删除后无法恢复。', ok: '删除', danger: true
          }).then(function (ok) {
            if (!ok) return;
            Native2.clearEvent(ev);
            Store.remove(ev.id);
            close();
            App.refreshAll();
            UI.toast('已删除');
          });
        };
      }
    );
  }

  function row(ico, label, id) {
    return '<div class="setting-row" id="' + id + '">' +
      '<div class="ico">' + icon(ico, 16) + '</div>' +
      '<div class="label">' + esc(label) + '</div>' +
      '<div class="chev">' + icon('right', 16) + '</div>' +
      '</div>';
  }

  /* ---------- 密码锁 ---------- */
  function showLock(ev) {
    if (!screen) return;
    if ($('#detailLock')) return;
    var input = '';
    var maxLen = ev.pwd.length || 4;
    var box = document.createElement('div');
    box.className = 'lock-overlay';
    box.id = 'detailLock';
    box.innerHTML =
      '<div class="lock-emo">🔒</div>' +
      '<div class="lock-tip">这个日子被锁起来啦<br>输入 ' + maxLen + ' 位数字密码解锁</div>' +
      '<div class="dots" id="lockDots"></div>' +
      '<div class="pinpad" id="pinpad"></div>';
    screen.appendChild(box);
    screen.style.overflow = 'hidden';

    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
    var pad = box.querySelector('#pinpad');
    pad.innerHTML = keys.map(function (k) {
      if (k === '') return '<button class="ghost" disabled></button>';
      if (k === 'del') return '<button class="ghost" data-k="del">删除</button>';
      return '<button data-k="' + k + '">' + k + '</button>';
    }).join('');

    function paint() {
      var dots = box.querySelector('#lockDots');
      var n = Math.max(maxLen, input.length);
      var h = '';
      for (var i = 0; i < n; i++) h += '<i class="' + (i < input.length ? 'on' : '') + '"></i>';
      dots.innerHTML = h;
    }
    paint();

    pad.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-k]');
      if (!btn) return;
      var k = btn.getAttribute('data-k');
      UI.haptic(10);
      if (k === 'del') {
        input = input.slice(0, -1);
        paint();
        return;
      }
      if (input.length >= 6) return;
      input += k;
      paint();
      if (input.length === ev.pwd.length) {
        setTimeout(function () {
          if (input === ev.pwd) {
            unlocked[ev.id] = true;
            box.remove();
            screen.style.overflow = '';
            UI.toast('解锁成功 ♪');
            startTicking(Store.get(ev.id));
          } else {
            box.querySelector('#lockDots').classList.add('shake');
            UI.haptic(30);
            setTimeout(function () {
              box.querySelector('#lockDots').classList.remove('shake');
              input = '';
              paint();
            }, 420);
          }
        }, 90);
      }
    });

    // 允许点击遮罩外的返回按钮
    var back = screen.querySelector('.detail-back');
    if (back) back.onclick = function () { close(); };
  }

  function refresh() {
    if (!currentId) return;
    var ev = Store.get(currentId);
    if (!ev) { close(); return; }
    var keepLock = !unlocked[ev.id] && ev.locked;
    render(ev);
    if (keepLock) showLock(ev); else startTicking(ev);
  }

  w.Detail = {
    open: open,
    refresh: refresh,
    get currentId() { return currentId; }
  };
})(window);
