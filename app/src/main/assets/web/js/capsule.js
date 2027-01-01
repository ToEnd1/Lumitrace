/* 时间胶囊：写给未来的信，封存到期才能开启 */
(function (w) {
  'use strict';

  var UI = w.UI, Store = w.Store, Calc = w.Calc, Native2 = w.Native2;
  var $ = UI.$, esc = UI.esc, icon = UI.icon;

  var listScreen = null;

  var EMOJIS = ['💌', '🌱', '🌙', '⭐️', '🎓', '💗', '🍀', '🎈', '📮', '🕰️', '🌊', '☁️'];

  function gradOf(id) {
    var list = w.GRADS || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].css;
    return 'linear-gradient(150deg,#DCEFF7,#A8D8EA)';
  }

  function openTime(cp) {
    var d = Calc.parseISO(cp.openAt);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function daysLeft(cp) {
    return Calc.daysBetween(Calc.today(), openTime(cp));
  }

  function isOpened(cp) { return !!cp.openedAt; }
  function isDue(cp) { return !cp.openedAt && openTime(cp).getTime() <= Date.now(); }
  function stateOf(cp) { return isOpened(cp) ? 'opened' : (isDue(cp) ? 'due' : 'sealed'); }

  function fmtOpened(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + Calc.pad(d.getMonth() + 1) + '-' + Calc.pad(d.getDate());
  }

  /* ---------- 列表 ---------- */
  function cardHTML(cp) {
    var st = stateOf(cp);
    var badge = st === 'opened' ? '已开启' : (st === 'due' ? '可以开启了' : '还有 ' + daysLeft(cp) + ' 天');
    var meta = st === 'opened'
      ? '开启于 ' + fmtOpened(cp.openedAt)
      : Calc.fmtCNShort(openTime(cp)) + ' 解封';
    return '<button class="cp-card ' + st + '" data-id="' + esc(cp.id) + '">' +
      '<span class="cp-card-bg" style="background:' + gradOf(cp.grad) + '"></span>' +
      '<span class="cp-seal">' + esc(cp.emoji) + '</span>' +
      '<span class="cp-card-title">' + esc(cp.title) + '</span>' +
      '<span class="cp-card-meta">' + esc(meta) + '</span>' +
      '<span class="cp-badge">' + esc(badge) + '</span>' +
      (st === 'sealed' ? '<span class="cp-lines"></span>' : '') +
      '</button>';
  }

  function listBodyHTML() {
    var list = Store.capsules();
    if (!list.length) {
      return '<div class="cp-empty">' +
        '<div class="emo">📮</div>' +
        '<div class="t1">还没有胶囊</div>' +
        '<div class="t2">写一封信给一年后的自己，<br>到期那天才会解锁</div>' +
        '</div>';
    }
    return '<div class="cp-grid">' + list.map(cardHTML).join('') + '</div>';
  }

  function paintList(screen) {
    var box = screen.querySelector('#cpListBody');
    if (!box) return;
    box.innerHTML = listBodyHTML();
    var due = Store.capsules().filter(isDue).length;
    var hint = screen.querySelector('#cpHint');
    if (hint) {
      hint.textContent = due
        ? '有 ' + due + ' 封胶囊可以开启了'
        : '封存之后，只有到期那天才能打开';
    }
    Array.prototype.forEach.call(box.querySelectorAll('.cp-card'), function (b) {
      b.onclick = function () { openView(b.getAttribute('data-id')); };
    });
  }

  function openList() {
    var html =
      '<div class="screen-head">' +
      '<button class="icon-btn plain" id="cpBack">' + icon('back', 20) + '</button>' +
      '<div class="title">时间胶囊</div>' +
      '</div>' +
      '<div class="cp-hero">' +
      '<div class="cp-hero-emoji heartbeat">💌</div>' +
      '<div class="cp-hero-t">写给未来的信</div>' +
      '<div class="cp-hero-d" id="cpHint">封存之后，只有到期那天才能打开</div>' +
      '</div>' +
      '<div id="cpListBody"></div>' +
      '<div class="cp-bar"><button class="btn btn-primary" id="cpNew">' + icon('plus', 18) + ' 写一封</button></div>';

    var root = UI.openScreen(html, function (s) {
      $('#cpBack', s).onclick = function () { UI.closeScreen(s); };
      $('#cpNew', s).onclick = function () { openEditor(null); };
      paintList(s);
    }, {
      resume: function (s) { if (listScreen === s) paintList(s); },
      close: function (s) { if (listScreen === s) listScreen = null; }
    });
    listScreen = root;
  }

  /* ---------- 查看 / 开启 ---------- */
  function sealedHTML(cp) {
    return '<div class="cp-stage sealed">' +
      '<div class="cp-env-wrap">' +
      '<div class="cp-env" style="background:' + gradOf(cp.grad) + '">' +
      '<span class="cp-env-flap"></span>' +
      '<span class="cp-env-seal">' + esc(cp.emoji) + '</span>' +
      '</div>' +
      '<div class="cp-env-shadow"></div>' +
      '</div>' +
      '<div class="cp-to">致 ' + esc(cp.to) + '</div>' +
      '<div class="cp-cd-label">距离解封还有</div>' +
      '<div class="cp-cd" id="cpClock"></div>' +
      '<div class="cp-note">' + Calc.fmtCN(openTime(cp)) + ' ' + Calc.weekday(openTime(cp)) + ' 自动解锁 · 内容已封存</div>' +
      '<div class="cp-blur">这封信的内容会在解封那天出现，现在先好好期待一下吧……</div>' +
      '</div>';
  }

  function dueHTML(cp) {
    return '<div class="cp-stage due">' +
      '<div class="cp-env-wrap">' +
      '<div class="cp-env" style="background:' + gradOf(cp.grad) + '">' +
      '<span class="cp-env-flap"></span>' +
      '<span class="cp-env-seal">' + esc(cp.emoji) + '</span>' +
      '</div>' +
      '<div class="cp-env-glow"></div>' +
      '</div>' +
      '<div class="cp-to">致 ' + esc(cp.to) + '</div>' +
      '<div class="cp-cd-label">已经到期</div>' +
      '<div class="cp-cd-due">可以开启啦</div>' +
      '<button class="btn btn-primary cp-open" id="cpOpen">' + icon('sparkle', 18) + ' 开启胶囊</button>' +
      '<div class="cp-note">' + Calc.fmtCN(openTime(cp)) + ' · 等待了 ' + Math.max(0, daysLeft(cp) * -1) + ' 天</div>' +
      '</div>';
  }

  function openedHTML(cp) {
    var lines = esc(cp.content).replace(/\n/g, '<br>');
    return '<div class="cp-stage opened">' +
      '<div class="cp-letter">' +
      '<div class="cp-letter-head">' +
      '<span class="cp-letter-emoji">' + esc(cp.emoji) + '</span>' +
      '<span class="cp-letter-title">' + esc(cp.title) + '</span>' +
      '</div>' +
      '<div class="cp-letter-to">致 ' + esc(cp.to) + '</div>' +
      '<div class="cp-letter-body">' + (lines || '（这封信没有写内容）') + '</div>' +
      '<div class="cp-letter-sign">' +
      '<span>写于 ' + fmtOpened(cp.createdAt) + '</span>' +
      '<span>开启于 ' + fmtOpened(cp.openedAt) + '</span>' +
      '</div>' +
      '</div>' +
      '<div class="cp-actions">' +
      '<button class="btn btn-ghost" id="cpShareText">' + icon('share', 18) + ' 分享文字</button>' +
      '<button class="btn btn-ghost" id="cpDel">' + icon('trash', 18) + ' 删除</button>' +
      '</div>' +
      '</div>';
  }

  function stopViewClock(root) {
    if (root && root.__cpClock) { root.__cpClock.stop(); root.__cpClock = null; }
  }

  function startViewClock(root, cp) {
    stopViewClock(root);
    var holder = root.querySelector('#cpClock');
    if (!holder || root.__closed) return;
    if (!holder.firstChild) holder.innerHTML = w.Clock.markup();
    root.__cpClock = w.Clock.run(holder, openTime(cp), function () {
      if (!root.__closed) paintView(root, cp, false);
    });
  }

  function paintView(root, cp, justOpened) {
    stopViewClock(root);
    root.__cpData = cp;
    var box = root.querySelector('#cpBody');
    var st = stateOf(cp);
    box.className = 'cp-body ' + st;
    box.innerHTML = st === 'opened' ? openedHTML(cp) : (st === 'due' ? dueHTML(cp) : sealedHTML(cp));

    if (st === 'sealed' && !root.classList.contains('covered')) startViewClock(root, cp);

    var openBtn = root.querySelector('#cpOpen');
    if (openBtn) {
      openBtn.onclick = function () {
        UI.haptic(24);
        var stage = root.querySelector('.cp-stage');
        if (stage) stage.classList.add('opening');
        UI.starBurst(w.innerWidth / 2, w.innerHeight * 0.32);
        root.__cpOpenTimer = setTimeout(function () {
          root.__cpOpenTimer = 0;
          if (root.__closed) return;
          var now = Store.openCapsule(cp.id);
          Native2.clearCapsule(now);
          paintView(root, now, true);
        }, 760);
      };
    }

    var delBtn = root.querySelector('#cpDel');
    if (delBtn) {
      delBtn.onclick = function () {
        UI.confirm({
          title: '删除这封信？',
          text: '删除之后无法恢复，确认要丢掉它吗？',
          ok: '删除', danger: true
        }).then(function (yes) {
          if (!yes) return;
          Store.removeCapsule(cp.id);
          Native2.clearCapsule(cp);
          if (listScreen) paintList(listScreen);
          UI.closeScreen(root);
          UI.toast('已删除');
        });
      };
    }

    var shareBtn = root.querySelector('#cpShareText');
    if (shareBtn) {
      shareBtn.onclick = function () {
        Native2.shareText('【时间胶囊】' + cp.title + '\n致 ' + cp.to + '\n\n' + cp.content +
          '\n\n写于 ' + fmtOpened(cp.createdAt) + '，开启于 ' + fmtOpened(cp.openedAt));
      };
    }

    if (justOpened) {
      root.__cpLetterTimer = setTimeout(function () {
        root.__cpLetterTimer = 0;
        var letter = root.querySelector('.cp-letter');
        if (letter) letter.classList.add('show');
      }, 40);
    }
  }

  function openView(id) {
    var cp = Store.capsule(id);
    if (!cp) { UI.toast('这封信不见了'); return; }
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="cvBack">' + icon('back', 20) + '</button>' +
      '<div class="title">' + esc(cp.title) + '</div>' +
      '</div>' +
      '<div class="cp-body-wrap" id="cpBody"></div>';

    UI.openScreen(html, function (root) {
      $('#cvBack', root).onclick = function () { UI.closeScreen(root); };
      paintView(root, cp, false);
    }, {
      pause: function (root) { stopViewClock(root); },
      resume: function (root) {
        if (!root.__cpData) return;
        var current = Store.capsule(root.__cpData.id) || root.__cpData;
        // 覆盖期间可能刚好到解封时间：先按当前状态重画，不能重启一个已经到点的旧秒表
        if (root.querySelector('#cpClock') && stateOf(current) !== 'sealed') paintView(root, current, false);
        else if (root.querySelector('#cpClock')) startViewClock(root, current);
      },
      close: function (root) {
        stopViewClock(root);
        if (root.__cpOpenTimer) { clearTimeout(root.__cpOpenTimer); root.__cpOpenTimer = 0; }
        if (root.__cpLetterTimer) { clearTimeout(root.__cpLetterTimer); root.__cpLetterTimer = 0; }
        root.__cpData = null;
      }
    });
  }

  /* ---------- 创建 / 编辑 ---------- */
  function laterISO(days) {
    return Calc.toISO(Calc.addDays(Calc.today(), days));
  }

  function openEditor(id) {
    var cp = id ? Store.capsule(id) : null;
    var draft = cp ? {
      title: cp.title, to: cp.to, content: cp.content, emoji: cp.emoji,
      grad: cp.grad, openAt: cp.openAt, remind: cp.remind
    } : {
      title: '', to: '未来的我', content: '', emoji: '💌',
      grad: 'g1', openAt: laterISO(365), remind: true
    };

    var quick = [['100 天', 100], ['半年', 182], ['一年', 365], ['两年', 730]].map(function (q) {
      var iso = laterISO(q[1]);
      return '<button class="remind-day ' + (draft.openAt === iso ? 'on' : '') + '" data-quick="' + q[1] + '">' + q[0] + '</button>';
    }).join('');

    var emojiHTML = EMOJIS.map(function (e) {
      return '<button class="' + (draft.emoji === e ? 'on' : '') + '" data-emoji="' + e + '">' + e + '</button>';
    }).join('');

    var gradHTML = (w.GRADS || []).slice(1).map(function (g) {
      return '<button class="grad-item ' + (draft.grad === g.id ? 'on' : '') + '" data-grad="' + g.id +
        '" style="background:' + g.css + '" title="' + esc(g.name) + '"></button>';
    }).join('');

    UI.openSheet(
      '<div class="sheet-head"><span class="grabber"></span><span class="title">' +
      (cp ? '编辑胶囊' : '写一封给未来') + '</span>' +
      '<button class="icon-btn plain" id="cpClose">' + icon('close', 20) + '</button></div>' +
      '<div class="sheet-body">' +
      '<div class="edit-section">' +
      '<div class="title-input-row"><input class="input" id="cpTitle" maxlength="18" placeholder="这封信的名字" value="' + esc(draft.title) + '"></div>' +
      '<div class="row" style="margin-top:10px"><span class="tiny muted" style="flex:0 0 52px">致</span>' +
      '<input class="input grow" id="cpTo" maxlength="12" placeholder="未来的我" value="' + esc(draft.to) + '"></div>' +
      '<div class="emoji-quick" id="cpEmoji" style="margin-top:10px">' + emojiHTML + '</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('calendar', 14) + '解封日期</div>' +
      '<div class="row" style="gap:8px;margin-bottom:10px"><input type="date" class="time-input grow" id="cpDate" value="' + esc(draft.openAt) + '"></div>' +
      '<div class="remind-days" id="cpQuick">' + quick + '</div>' +
      '<div class="wheel-hint" id="cpDateHint"></div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('palette', 14) + '信封颜色</div>' +
      '<div class="grad-row" id="cpGrad">' + gradHTML + '</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="cap">' + icon('msg', 14) + '信的内容</div>' +
      '<textarea class="textarea" id="cpContent" maxlength="1200" style="min-height:150px" ' +
      'placeholder="写下此刻的心情、想对未来的自己说的话…">' + esc(draft.content) + '</textarea>' +
      '<div class="wheel-hint">封存期间内容会被遮住，到期后才能看到</div>' +
      '</div>' +

      '<div class="edit-section">' +
      '<div class="setting-group" style="margin:0"><div class="setting-row">' +
      '<div class="ico">' + icon('bell', 16) + '</div>' +
      '<div class="grow"><div style="font-size:.9rem">解封当天提醒我</div>' +
      '<div class="tiny muted" style="margin-top:2px">当天 09:00 发一条通知</div></div>' +
      '<div class="switch ' + (draft.remind ? 'on' : '') + '" id="cpRemind"></div>' +
      '</div></div>' +
      '</div>' +

      '<button class="btn btn-primary btn-block" id="cpSave" style="margin-top:6px">' +
      (cp ? '保存' : '封存这封信') + '</button>' +
      '</div>',
      function (root) {
        var titleIn = root.querySelector('#cpTitle');
        var toIn = root.querySelector('#cpTo');
        var dateIn = root.querySelector('#cpDate');
        var contentIn = root.querySelector('#cpContent');
        var hint = root.querySelector('#cpDateHint');

        function syncHint() {
          var d = Calc.parseISO(dateIn.value);
          var n = Calc.daysBetween(Calc.today(), d);
          hint.textContent = n > 0
            ? Calc.fmtCN(d) + ' ' + Calc.weekday(d) + ' · 还有 ' + n + ' 天'
            : '请选择今天之后的日期';
          hint.className = 'wheel-hint' + (n > 0 ? '' : ' warn');
        }
        syncHint();
        dateIn.onchange = function () {
          draft.openAt = dateIn.value;
          Array.prototype.forEach.call(root.querySelectorAll('[data-quick]'), function (b) {
            b.classList.toggle('on', laterISO(parseInt(b.getAttribute('data-quick'), 10)) === dateIn.value);
          });
          syncHint();
        };

        root.querySelector('#cpClose').onclick = function () { UI.closeSheet(); };

        root.querySelector('#cpEmoji').addEventListener('click', function (e) {
          var b = e.target.closest('button[data-emoji]');
          if (!b) return;
          draft.emoji = b.getAttribute('data-emoji');
          Array.prototype.forEach.call(root.querySelectorAll('#cpEmoji button'), function (x) {
            x.classList.toggle('on', x === b);
          });
        });

        root.querySelector('#cpQuick').addEventListener('click', function (e) {
          var b = e.target.closest('button[data-quick]');
          if (!b) return;
          var iso = laterISO(parseInt(b.getAttribute('data-quick'), 10));
          dateIn.value = iso;
          draft.openAt = iso;
          Array.prototype.forEach.call(root.querySelectorAll('#cpQuick button'), function (x) {
            x.classList.toggle('on', x === b);
          });
          syncHint();
        });

        root.querySelector('#cpGrad').addEventListener('click', function (e) {
          var b = e.target.closest('button[data-grad]');
          if (!b) return;
          draft.grad = b.getAttribute('data-grad');
          Array.prototype.forEach.call(root.querySelectorAll('#cpGrad button'), function (x) {
            x.classList.toggle('on', x === b);
          });
        });

        root.querySelector('#cpRemind').onclick = function () {
          draft.remind = !draft.remind;
          this.classList.toggle('on', draft.remind);
        };

        root.querySelector('#cpSave').onclick = function () {
          var title = titleIn.value.trim();
          if (!title) { UI.toast('给这封信起个名字吧'); titleIn.focus(); return; }
          var at = dateIn.value;
          if (Calc.daysBetween(Calc.today(), Calc.parseISO(at)) <= 0) {
            UI.toast('解封日期要选今天之后');
            return;
          }
          var data = {
            title: title,
            to: toIn.value.trim() || '未来的我',
            content: contentIn.value,
            emoji: draft.emoji,
            grad: draft.grad,
            openAt: at,
            remind: draft.remind
          };
          var saved;
          if (cp) saved = Store.updateCapsule(cp.id, data);
          else saved = Store.addCapsule(data);
          Native2.syncCapsule(saved);
          UI.closeSheet();
          UI.toast(cp ? '已保存' : '已封存');
          UI.haptic(16);
          if (listScreen) paintList(listScreen);
        };
      }
    );
  }

  /* ---------- 首页入口 ---------- */
  function nearest() {
    var list = Store.capsules().filter(function (c) { return !c.openedAt; });
    if (!list.length) return null;
    list.sort(function (a, b) { return String(a.openAt) < String(b.openAt) ? -1 : 1; });
    return list[0];
  }

  function dueCount() { return Store.capsules().filter(isDue).length; }

  w.Capsule = {
    openList: openList,
    openView: openView,
    openEditor: openEditor,
    nearest: nearest,
    dueCount: dueCount,
    daysLeft: daysLeft,
    stateOf: stateOf
  };
})(window);
