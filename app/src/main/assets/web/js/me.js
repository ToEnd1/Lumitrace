/* 我的：资料、数据管理、工具入口、个性化、设置 */
(function (w) {
  'use strict';

  var UI = w.UI, Store = w.Store, Calc = w.Calc, Native2 = w.Native2;
  var $ = UI.$, $$ = UI.$$, esc = UI.esc, icon = UI.icon;

  /* 版本文案：App 内读原生常量，网页版不显示假版本号 */
  function versionText() {
    var v = Native2.versionName ? Native2.versionName() : '';
    return v ? 'v' + v : '网页版';
  }

  function row(ico, label, value, id, extra) {
    return '<div class="setting-row" ' + (id ? 'id="' + id + '"' : '') + '>' +
      '<div class="ico">' + (/^</.test(ico) ? ico : icon(ico, 16)) + '</div>' +
      '<div class="label">' + esc(label) + '</div>' +
      (value ? '<div class="value">' + esc(value) + '</div>' : '') +
      (extra || '') +
      '<div class="chev">' + icon('right', 16) + '</div>' +
      '</div>';
  }

  function render() {
    var wrap = $('#meInner');
    if (!wrap) return;
    var st = Store.settings();
    var stats = Store.stats();
    var themeName = { light: '浅色', dark: '深色', auto: '自动' }[st.theme] || '浅色';
    var fontName = st.font === 'round' ? '圆体' : '系统';
    var sizeName = { sm: '小', md: '中', lg: '大' }[st.fontSize] || '中';
    var avatar = st.profile.avatar || '🐰';
    var avatarSrc = w.ImgDB && w.ImgDB.isKey(avatar)
      ? w.ImgDB.url(avatar)
      : (avatar.indexOf('data:image') === 0 ? avatar : '');
    var activeN = Store.events().filter(function (e) { return !e.archived && !Calc.info(e).isPast; }).length;
    var capsuleN = Store.capsules().length;
    var avatarHTML = avatarSrc
      ? '<img src="' + avatarSrc + '" decoding="async">'
      : esc(avatar);

    wrap.innerHTML =
      '<div class="page-head"><div><div class="hello">我的</div>' +
      '<div class="sub">把小日子都收好</div></div>' +
      '<div class="deco-emoji">🐰</div></div>' +

      '<div class="profile-card">' +
      '<div class="deco">' + icon('cloud', 92) + '</div>' +
      '<div class="profile-main">' +
      '<div class="avatar" id="meAvatar">' + avatarHTML + '</div>' +
      '<div class="grow">' +
      '<div class="profile-name" id="meName">' + esc(st.profile.name || '小可爱') + icon('edit', 13) + '</div>' +
      '<div class="profile-sign" id="meSign">' + esc(st.profile.sign || '记录每一个重要的日子') + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="profile-stats">' +
      '<div><div class="n">' + stats.total + '</div><div class="k">个日子</div></div>' +
      '<div><div class="n">' + activeN + '</div><div class="k">进行中</div></div>' +
      '<div><div class="n">' + capsuleN + '</div><div class="k">时间胶囊</div></div>' +
      '</div>' +
      '</div>' +

      '<div class="setting-group"><div class="group-cap">数据管理</div>' +
      row('download', '数据备份', '导出 JSON', 'mBackup') +
      row('upload', '数据恢复', '导入 JSON', 'mRestore') +
      row('refresh', '自动备份', '最近 3 份快照', 'mAutoBak') +
      row('archive', '已归档', stats.archived + ' 个', 'mArchive') +
      '</div>' +

      '<div class="setting-group"><div class="group-cap">工具</div>' +
      row('msg', '时间胶囊', '写给未来的信', 'mCapsule') +
      row('star', '节日与节气', '离线节日库', 'mFestival') +
      row('sparkle', '我的日子', '热力图 / 分布', 'mStats') +
      row('star', '年度回顾', '这一年 · 长图', 'mReview') +
      row('calc', '日期计算器', '两个日期间隔', 'mDateCalc') +
      row('moon', '农历公历转换', '1901-2049', 'mLunar') +
      '</div>' +

      '<div class="setting-group"><div class="group-cap">个性化</div>' +
      row('sun', '主题', themeName, 'mTheme') +
      row('font', '字体', fontName, 'mFont') +
      row('sparkle', '字号', sizeName, 'mSize') +
      row('sun', '首页皮肤', (w.Skin ? w.Skin.current().name : '跟随今天'), 'mSkin') +
      '<div class="setting-row" id="mAnim">' +
      '<div class="ico">' + icon('heart', 16) + '</div>' +
      '<div class="label">动画效果</div>' +
      '<div class="switch ' + (st.anim ? 'on' : '') + '" id="animSwitch"></div>' +
      '</div>' +
      '</div>' +

      '<div class="setting-group"><div class="group-cap">设置</div>' +
      row('bell', '通知提醒', st.notify.on ? '已开启' : '已关闭', 'mNotify') +
      row('cloud', '桌面小组件', ({ minimal: '极简', cute: '可爱', progress: '进度', journal: '手账', glass: '毛玻璃', liquid: '液态玻璃', liquid_dark: '暗夜玻璃', list: '列表' }[st.widget && st.widget.style] || '极简'), 'mWidget') +
      row('info', '权限与保活', '让提醒准时到达', 'mPerm') +
      row('lock', '隐私保护', st.lock.enabled ? '已开启密码锁' : '未开启', 'mPrivacy') +
      row('refresh', '检查更新', '当前 ' + versionText(), 'mUpdate') +
      row('info', '关于应用', versionText(), 'mAbout') +
      row('msg', '意见反馈', 'GitHub Issues', 'mFeedback') +
      '</div>' +
      '<div style="text-align:center;font-size:.68rem;color:var(--ink-3);padding:6px 0 18px">' +
      '数据只存在本机 · 仅在检查更新时联网' +
      '</div>';

    bind();
  }

  function bind() {
    $('#meAvatar').onclick = pickAvatar;
    $('#meName').onclick = function () {
      UI.inputBox({ title: '修改昵称', value: Store.settings().profile.name, maxlength: 12 }).then(function (v) {
        if (v === null) return;
        Store.setSetting('profile.name', v || '小可爱');
        render();
      });
    };
    $('#meSign').onclick = function () {
      UI.inputBox({ title: '修改签名', value: Store.settings().profile.sign, maxlength: 30 }).then(function (v) {
        if (v === null) return;
        Store.setSetting('profile.sign', v || '记录每一个重要的日子');
        render();
      });
    };

    $('#mBackup').onclick = doBackup;
    $('#mRestore').onclick = doRestore;
    $('#mArchive').onclick = openArchive;

    $('#mCapsule').onclick = function () { w.Capsule.openList(); };
    $('#mFestival').onclick = function () { w.Festival.open(); };
    $('#mStats').onclick = function () { w.Stats.open(); };
    $('#mReview').onclick = function () { if (w.Review) w.Review.open(); };
    $('#mWidget').onclick = openWidgetSheet;
    $('#mPerm').onclick = function () { w.Permissions.open(); };
    $('#mAutoBak').onclick = openAutoBackup;
    $('#mDateCalc').onclick = function () { Tools.dateCalc(); };
    $('#mLunar').onclick = function () { Tools.lunarConvert(); };

    $('#mTheme').onclick = pickTheme;
    $('#mFont').onclick = pickFont;
    $('#mSize').onclick = pickSize;
    $('#mSkin').onclick = function () { if (w.Skin) w.Skin.picker(); };
    $('#animSwitch').onclick = function () {
      var v = !Store.settings().anim;
      Store.setSetting('anim', v);
      App.applyPrefs();
      render();
      UI.toast(v ? '动画已开启' : '动画已关闭');
    };

    $('#mNotify').onclick = openNotify;
    $('#mPrivacy').onclick = openPrivacy;
    $('#mAbout').onclick = openAbout;
    $('#mUpdate').onclick = function () { if (w.__checkUpdate) w.__checkUpdate(); };
    $('#mFeedback').onclick = feedback;
  }

  /* ---------- 头像 ---------- */
  function pickAvatar() {
    var emojis = ['🐰', '🐱', '🐼', '🦊', '🐻', '🐨', '🌟', '🌸', '🎀', '🍰', '☁️', '♪'];
    UI.openSheet(
      '<div class="sheet-head"><span class="grabber"></span><span class="title">换个头像</span>' +
      '<button class="icon-btn plain" id="avClose">' + icon('close', 20) + '</button></div>' +
      '<div class="sheet-body">' +
      '<div class="emoji-quick" style="flex-wrap:wrap;overflow:visible" id="avList">' +
      emojis.map(function (e) {
        return '<button data-a="' + e + '" style="width:52px;height:52px;font-size:1.5rem">' + e + '</button>';
      }).join('') + '</div>' +
      '<button class="btn btn-soft btn-block" id="avPhoto" style="margin-top:16px">' +
      icon('camera', 17) + '从相册选择</button>' +
      '<div class="wheel-hint" style="text-align:center;margin-top:10px">照片会压缩后保存在本机</div>' +
      '</div>',
      function (sheet) {
        $('#avClose', sheet).onclick = UI.closeSheet;
        $$('#avList button', sheet).forEach(function (b) {
          b.onclick = function () {
            Store.setSetting('profile.avatar', b.getAttribute('data-a'));
            UI.closeSheet();
            render();
            UI.toast('头像已更新');
          };
        });
        $('#avPhoto', sheet).onclick = function () {
          UI.closeSheet();
          setTimeout(function () {
            Native2.pickImage(function (url) {
              // 照片进 IndexedDB，设置里只留 key，避免元信息越写越大
              var v = (w.ImgDB && w.ImgDB.isData(url)) ? w.ImgDB.put(w.ImgDB.newKey(), url) : url;
              Store.setSetting('profile.avatar', v);
              render();
              UI.toast('头像已更新');
            });
          }, 260);
        };
      }
    );
  }

  /* ---------- 备份 / 恢复 ---------- */
  function doBackup() {
    UI.confirm({
      title: '导出数据备份',
      text: '将导出全部日子、分类与设置为 JSON 文件，存放在「下载/CountDown」目录。',
      ok: '导出'
    }).then(function (ok) {
      if (!ok) return;
      var json = Store.exportJSON();
      var d = new Date();
      var name = '溯流光备份-' + d.getFullYear() + Calc.pad(d.getMonth() + 1) + Calc.pad(d.getDate()) +
        '-' + Calc.pad(d.getHours()) + Calc.pad(d.getMinutes()) + '.json';
      Native2.saveText(name, json);
      UI.toast('备份已导出');
    });
  }

  function doRestore() {
    Native2.pickJSON(function (text) {
      // 先预检：版本、字段、图片数量，确认没问题再让用户决定
      var pre = Store.precheck(text);
      if (!pre.ok) {
        UI.toast('导入失败：' + pre.error);
        return;
      }
      var info = '文件版本 v' + pre.version + '<br>' +
        pre.events + ' 个日子' +
        (pre.capsules ? ' · ' + pre.capsules + ' 个时间胶囊' : '') +
        (pre.images ? ' · ' + pre.images + ' 张封面图' : '');
      var warn = pre.warnings.length
        ? '<div style="margin-top:10px;font-size:.78rem;color:#C08A6A">' +
        pre.warnings.map(function (t) { return '· ' + esc(t); }).join('<br>') + '</div>'
        : '';
      UI.confirm({
        title: '确认导入这份备份？',
        html: '<div style="line-height:1.8">' + info + '</div>' + warn +
          '<div style="margin-top:12px;font-size:.8rem;color:var(--ink-3)">导入会覆盖当前所有日子，建议先导出一次。</div>',
        ok: '导入', danger: true
      }).then(function (ok) {
        if (!ok) return;
        try {
          var n = Store.importJSON(text);
          App.refreshAll();
          Native2.syncAll();
          render();
          UI.toast('恢复成功，共 ' + n + ' 个日子');
        } catch (e) {
          UI.toast('导入失败：' + (e.message || '文件格式不正确'));
        }
      });
    });
  }

  /* ---------- 已归档 ---------- */
  function openArchive() {
    var list = Store.events().filter(function (e) { return e.archived; });
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="arBack">' + icon('back', 20) + '</button>' +
      '<div class="title">已归档</div></div>' +
      '<div style="padding:0 16px calc(20px + var(--safe-b))">' +
      (list.length ? list.map(function (ev) {
        var cat = Store.catById(ev.cat);
        var inf = Calc.info(ev);
        return '<div class="card tight" style="margin-bottom:10px;display:flex;align-items:center;gap:12px">' +
          '<div class="avatar" style="width:44px;height:44px;flex:0 0 44px;border-radius:15px;font-size:1.2rem;box-shadow:none;background:' +
          esc(w.Home.tint(cat.color, 0.75)) + '">' + esc(ev.emoji) + '</div>' +
          '<div class="grow"><div style="font-weight:700;font-size:.92rem">' + esc(ev.title) + '</div>' +
          '<div class="tiny muted" style="margin-top:3px">' + Calc.fmtCN(inf.target) + ' · 已经 ' + inf.absDays + ' 天</div></div>' +
          '<button class="btn btn-sm btn-soft" data-restore="' + esc(ev.id) + '">恢复</button>' +
          '<button class="btn btn-sm btn-ghost" data-del="' + esc(ev.id) + '">删除</button>' +
          '</div>';
      }).join('') : '<div class="empty"><div class="emo">📦</div><div class="txt">还没有归档的日子<br>在详情页「更多」里可以归档</div></div>') +
      '</div>';

    var s = UI.openScreen(html, function (root) {
      $('#arBack', root).onclick = function () { UI.closeScreen(root); };
      $$('[data-restore]', root).forEach(function (b) {
        b.onclick = function () {
          var ev = Store.toggleArchive(b.getAttribute('data-restore'));
          var back = Store.get(b.getAttribute('data-restore'));
          if (back) Native2.syncEvent(back);
          App.refreshAll();
          UI.closeScreen(root);
          openArchive();
          render();
          UI.toast('已恢复到首页');
        };
      });
      $$('[data-del]', root).forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-del');
          UI.confirm({ title: '彻底删除？', text: '删除后无法恢复。', ok: '删除', danger: true }).then(function (ok) {
            if (!ok) return;
            var ev = Store.get(id);
            if (ev) Native2.clearEvent(ev);
            Store.remove(id);
            App.refreshAll();
            UI.closeScreen(root);
            openArchive();
            render();
          });
        };
      });
    });
  }

  /* ---------- 个性化 ---------- */
  function pickTheme() {
    var cur = Store.settings().theme;
    var opts = [['light', '浅色', '奶油白背景，明亮温暖'], ['dark', '深色', '夜间护眼'], ['auto', '自动', '跟随系统']];
    sheetPick('主题', opts, cur, function (v) {
      Store.setSetting('theme', v);
      App.applyPrefs();
      render();
    });
  }

  function pickFont() {
    var cur = Store.settings().font;
    var opts = [['round', '圆体（可爱）', '内置开源圆体，更二次元'], ['system', '系统字体', '清晰稳重，体积更小']];
    sheetPick('字体', opts, cur, function (v) {
      Store.setSetting('font', v);
      App.applyPrefs();
      render();
    });
  }

  function pickSize() {
    var cur = Store.settings().fontSize;
    var opts = [['sm', '小', '一屏显示更多'], ['md', '中', '默认'], ['lg', '大', '长辈友好']];
    sheetPick('字号', opts, cur, function (v) {
      Store.setSetting('fontSize', v);
      App.applyPrefs();
      render();
    });
  }

  function sheetPick(title, opts, cur, cb) {
    UI.openSheet(
      '<div class="sheet-head"><span class="grabber"></span><span class="title">' + esc(title) + '</span>' +
      '<button class="icon-btn plain" id="pkClose">' + icon('close', 20) + '</button></div>' +
      '<div class="sheet-body"><div class="setting-group">' +
      opts.map(function (o) {
        return '<div class="setting-row" data-v="' + o[0] + '">' +
          '<div class="grow"><div style="font-size:.94rem">' + esc(o[1]) + '</div>' +
          '<div class="tiny muted" style="margin-top:2px">' + esc(o[2]) + '</div></div>' +
          (cur === o[0] ? '<span style="color:#6FA9C0">' + icon('check', 20) + '</span>' : '') +
          '</div>';
      }).join('') + '</div></div>',
      function (sheet) {
        $('#pkClose', sheet).onclick = UI.closeSheet;
        $$('[data-v]', sheet).forEach(function (r) {
          r.onclick = function () {
            cb(r.getAttribute('data-v'));
            UI.closeSheet();
          };
        });
      }
    );
  }

  /* ---------- 通知设置 ---------- */
  function openNotify() {
    var st = Store.settings();
    var can = Native2.canNotify();
    var exact = Native2.canExactAlarm();
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="ntBack">' + icon('back', 20) + '</button>' +
      '<div class="title">通知提醒</div></div>' +
      '<div style="padding:0 16px calc(20px + var(--safe-b))">' +
      '<div class="setting-group" style="margin-top:4px">' +
      '<div class="setting-row">' +
      '<div class="ico">' + icon('bell', 16) + '</div>' +
      '<div class="grow"><div style="font-size:.92rem">通知权限</div>' +
      '<div class="tiny muted" style="margin-top:2px">' + (can ? '已允许' : '未允许，提醒不会显示') + '</div></div>' +
      '<button class="btn btn-sm ' + (can ? 'btn-ghost' : 'btn-primary') + '" id="ntPerm">' +
      (can ? '去系统设置' : '去开启') + '</button>' +
      '</div>' +
      '<div class="setting-row">' +
      '<div class="ico">' + icon('refresh', 16) + '</div>' +
      '<div class="grow"><div style="font-size:.92rem">精确闹钟</div>' +
      '<div class="tiny muted" style="margin-top:2px">' + (exact ? '已允许准点提醒' : '未允许，提醒可能延迟几分钟') + '</div></div>' +
      '<button class="btn btn-sm ' + (exact ? 'btn-ghost' : 'btn-primary') + '" id="ntExact">' +
      (exact ? '已开启' : '去开启') + '</button>' +
      '</div>' +
      '<div class="setting-row">' +
      '<div class="ico">' + icon('sparkle', 16) + '</div>' +
      '<div class="grow"><div style="font-size:.92rem">默认提醒时间</div>' +
      '<div class="tiny muted" style="margin-top:2px">新建日子时使用</div></div>' +
      '<input type="time" class="time-input" id="ntTime" value="' + esc(st.notify.time || '09:00') + '">' +
      '</div>' +
      '</div>' +
      '<div class="setting-group">' +
      '<div class="setting-row" id="ntTest"><div class="ico">' + icon('heart', 16) + '</div>' +
      '<div class="label">发一条测试通知</div><div class="chev">' + icon('right', 16) + '</div></div>' +
      '</div>' +
      '<div class="wheel-hint" style="padding:0 4px;line-height:1.8">' +
      '红米 / 小米手机还需在「设置-应用设置-溯流光」中打开「自启动」和「通知管理」，' +
      '否则清理后台后提醒会失效。' +
      '</div>' +
      '</div>';

    var s = UI.openScreen(html, function (root) {
      $('#ntBack', root).onclick = function () { UI.closeScreen(root); };
      $('#ntPerm', root).onclick = function () {
        if (Native2.isAndroid()) {
          if (!Native2.canNotify()) Native2.requestNotify();
          else Native2.openAppSettings();
        } else UI.toast('浏览器预览模式无需权限');
      };
      $('#ntExact', root).onclick = function () {
        if (!Native2.canExactAlarm()) Native2.openExactAlarmSettings();
        else UI.toast('精确闹钟已开启');
      };
      $('#ntTime', root).onchange = function (e) {
        Store.setSetting('notify.time', e.target.value || '09:00');
        UI.toast('默认时间已保存');
      };
      $('#ntTest', root).onclick = function () {
        if (!Native2.isAndroid()) { UI.toast('请在 App 内测试'); return; }
        if (!Native2.canNotify()) { Native2.requestNotify(); UI.toast('请先允许通知'); return; }
        try {
          w.Native.scheduleReminder('test_' + Date.now(), Date.now() + 5000,
            '溯流光 · 测试提醒', '通知工作正常 ♪', '');
          UI.toast('5 秒后收到测试通知');
        } catch (e) { UI.toast('发送失败'); }
      };
    });
  }

  /* ---------- 隐私锁 ---------- */
  function openPrivacy() {
    var st = Store.settings();
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="pvBack">' + icon('back', 20) + '</button>' +
      '<div class="title">隐私保护</div></div>' +
      '<div style="padding:0 16px calc(20px + var(--safe-b))">' +
      '<div class="setting-group" style="margin-top:4px">' +
      '<div class="setting-row">' +
      '<div class="ico">' + icon('lock', 16) + '</div>' +
      '<div class="grow"><div style="font-size:.92rem">启动密码锁</div>' +
      '<div class="tiny muted" style="margin-top:2px">每次进入 App 需要输入 4-6 位数字</div></div>' +
      '<div class="switch ' + (st.lock.enabled ? 'on' : '') + '" id="pvSwitch"></div>' +
      '</div>' +
      '<div class="setting-row ' + (st.lock.enabled ? '' : 'hidden') + '" id="pvChange">' +
      '<div class="ico">' + icon('edit', 16) + '</div>' +
      '<div class="label">修改密码</div><div class="chev">' + icon('right', 16) + '</div>' +
      '</div>' +
      '<div class="setting-row ' + (st.lock.enabled ? '' : 'hidden') + '" id="pvBio">' +
      '<div class="ico">' + icon('heart', 16) + '</div>' +
      '<div class="grow"><div style="font-size:.92rem">指纹 / 面容解锁</div>' +
      '<div class="tiny muted" style="margin-top:2px">用系统的指纹或锁屏密码快速进入</div></div>' +
      '<div class="switch ' + (st.lock.bio ? 'on' : '') + '" id="pvBioSwitch"></div>' +
      '</div>' +
      '</div>' +
      '<div class="detail-card" style="box-shadow:none;background:var(--bg-2)">' +
      '<div style="font-size:.84rem;line-height:1.9;color:var(--ink-2)">' +
      '· 单个日子也可以设置独立密码（编辑页底部）<br>' +
      '· 密码只保存在本机 localStorage，不上传任何服务器<br>' +
      '· 忘记密码只能通过清除 App 数据重置' +
      '</div></div>' +
      '</div>';

    var s = UI.openScreen(html, function (root) {
      $('#pvBack', root).onclick = function () { UI.closeScreen(root); };
      $('#pvSwitch', root).onclick = function () {
        var on = !Store.settings().lock.enabled;
        if (on) {
          UI.inputBox({ title: '设置 4-6 位数字密码', placeholder: '例如 0824', maxlength: 6 }).then(function (v) {
            if (v === null) return;
            if (!/^\d{4,6}$/.test(v)) { UI.toast('请输入 4-6 位数字'); return; }
            Store.setSetting('lock', { enabled: true, pwd: v, bio: !!Store.settings().lock.bio });
            UI.closeScreen(root);
            openPrivacy();
            render();
            UI.toast('密码锁已开启');
          });
        } else {
          Store.setSetting('lock', { enabled: false, pwd: '', bio: false });
          UI.closeScreen(root);
          openPrivacy();
          render();
          UI.toast('密码锁已关闭');
        }
      };
      $('#pvChange', root).onclick = function () {
        UI.inputBox({ title: '设置新密码', placeholder: '4-6 位数字', maxlength: 6 }).then(function (v) {
          if (v === null) return;
          if (!/^\d{4,6}$/.test(v)) { UI.toast('请输入 4-6 位数字'); return; }
          Store.setSetting('lock', { enabled: true, pwd: v, bio: !!Store.settings().lock.bio });
          UI.toast('密码已更新');
        });
      };
      var bioSwitch = $('#pvBioSwitch', root);
      if (bioSwitch) bioSwitch.onclick = function () {
        var cur = Store.settings().lock;
        var on = !cur.bio;
        if (on && !(Native2.canUnlock && Native2.canUnlock())) {
          UI.toast('先在系统设置里录入指纹或锁屏密码');
          return;
        }
        Store.setSetting('lock', { enabled: cur.enabled, pwd: cur.pwd, bio: on });
        bioSwitch.classList.toggle('on', on);
        UI.toast(on ? '可以用指纹解锁了' : '已关闭指纹解锁');
      };
    });
  }

  /* ---------- 关于 ---------- */
  function openAbout() {
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="abBack">' + icon('back', 20) + '</button>' +
      '<div class="title">关于应用</div></div>' +
      '<div class="about-hero">' +
      '<div class="logo">★</div>' +
      '<div class="name">溯流光</div>' +
      '<div class="ver">版本 ' + versionText() + ' · 二次元可爱风</div>' +
      '<div class="slogan">把每一个重要的日子<br>都温柔地记下来 ♪</div>' +
      '</div>' +
      '<div style="padding:0 16px calc(20px + var(--safe-b))">' +
      '<div class="setting-group">' +
      row('sparkle', '全部功能免费', '无广告 / 无会员', '') +
      row('lock', '完全离线', '数据只存在本机', '') +
      row('heart', '农历引擎', '1901-2049 校对', '') +
      row('star', '分享无水印', '8 套模板', '') +
      '</div>' +
      '<div class="setting-group">' +
      '<div class="setting-row"><div class="ico">' + icon('info', 16) + '</div>' +
      '<div class="label">版本号</div><div class="value">' +
      esc(versionText() + (Native2.buildCode && Native2.buildCode() ? ' (' + Native2.buildCode() + ')' : '')) +
      '</div></div>' +
      '<div class="setting-row"><div class="ico">' + icon('cloud', 16) + '</div>' +
      '<div class="label">技术栈</div><div class="value">H5 + Android WebView</div></div>' +
      '</div>' +
      '<div style="text-align:center;font-size:.7rem;color:var(--ink-3);line-height:2">' +
      '字体：站酷快乐体 / Baloo 2（SIL OFL 开源协议）<br>' +
      '愿你的每一天都值得期待 ☁️' +
      '</div></div>';

    var s = UI.openScreen(html, function (root) {
      $('#abBack', root).onclick = function () { UI.closeScreen(root); };
    });
  }

  function feedback() {
    var body = '## 反馈内容\n\n请描述遇到的问题或希望增加的功能。\n\n' +
      '## 设备与版本\n\n- App 版本：' + versionText() + '\n- 设备型号：\n- Android 版本：\n\n' +
      '## 复现步骤（如适用）\n\n1. \n2. \n3. \n';
    Native2.openUrl('https://github.com/ToEnd1/Lumitrace/issues/new?title=' +
      encodeURIComponent('[溯流光反馈] ') + '&body=' + encodeURIComponent(body));
  }

  /* ---------- 小组件设置 ---------- */
  function openWidgetSheet() {
    var cfg = Store.settings().widget || { style: 'minimal', breathe: 'light' };

    function previewHTML(style) {
      var events = Calc.sorted(Store.events().filter(function (e) { return !e.archived; })).slice(0, 4);
      if (!events.length) {
        return '<div class="wg-live wg-live-empty">还没有日子，先在首页添加一个吧</div>';
      }
      if (style === 'list') {
        var rows = events.map(function (ev) {
          var inf = Calc.info(ev);
          var label = inf.isToday ? '今天' : (inf.isPast ? '已经' : '还有');
          return '<div class="wg-live-row"><span>' + UI.esc(ev.emoji || '✨') + '</span>' +
            '<b>' + UI.esc(ev.title || '未命名') + '</b>' +
            '<em>' + label + ' ' + inf.absDays + '</em></div>';
        }).join('');
        return '<div class="wg-live wg-live-list"><div class="wg-live-cap">最近的几天</div>' + rows + '</div>';
      }
      var ev = events[0], inf = Calc.info(ev);
      var label = inf.isToday ? '今天' : (inf.isPast ? '已经' : '还有');
      var accentHex = ['', '#D98878', '#6FA7B8', '#7FA88F'][parseInt(cfg.accent, 10) || 0] || '';
      return '<div class="wg-live wg-live-' + UI.esc(style) + '">' +
        '<div class="wg-live-emoji">' + UI.esc(ev.emoji || '✨') + '</div>' +
        '<div class="wg-live-num"' + (accentHex ? ' style="color:' + accentHex + '"' : '') + '>' +
        inf.absDays + '<span>天</span></div>' +
        '<div class="wg-live-meta"><b>' + label + ' · ' + UI.esc(ev.title || '未命名') + '</b>' +
        (cfg.sub === false ? '' : '<small>' + UI.esc(Calc.fmtCN(inf.target) + ' ' + Calc.weekdayShort(inf.target)) + '</small>') +
        '</div></div>';
    }

    var styles = [
      ['minimal', '极简', 'linear-gradient(150deg,#FFFFFF,#EAF6FB)', '5'],
      ['cute', '可爱', 'linear-gradient(150deg,#FFEFE3,#FFDAC1)', '☁'],
      ['progress', '进度', 'linear-gradient(150deg,#FFFFFF,#DDEEF6)', '▰'],
      ['journal', '手账', 'linear-gradient(150deg,#FFF9EC,#EFE2CE)', '✎'],
      ['glass', '毛玻璃', 'linear-gradient(150deg,rgba(255,255,255,.95),rgba(168,216,234,.5))', '◍'],
      ['liquid', '液态玻璃', 'linear-gradient(150deg,rgba(255,255,255,.55),rgba(190,225,255,.22))', '💧'],
      ['liquid_dark', '暗夜玻璃', 'linear-gradient(150deg,#334258,#111828)', '◐'],
      ['list', '列表', 'linear-gradient(150deg,#FFFFFF,#F5F0FB)', '≡']
    ];
    // 只展示系统真正注册成功的样式，避免某些 ROM 丢掉 provider 后点了没反应
    var installed = Native2.installedStyles ? Native2.installedStyles() : [];
    var shown = (installed && installed.length)
      ? styles.filter(function (s, i) { return installed.indexOf(i) >= 0; })
      : styles;
    var grid = shown.map(function (s) {
      return '<button class="wg-item ' + (cfg.style === s[0] ? 'on' : '') + '" data-style="' + s[0] + '">' +
        '<div class="wg-thumb" style="background:' + s[2] + '">' + s[3] + '</div>' +
        '<div class="wg-name">' + s[1] + '</div></button>';
    }).join('');
    var canPin = Native2.canPinWidget ? Native2.canPinWidget() : false;
    var tip = Native2.launcherTip ? Native2.launcherTip() : { name: '当前桌面', path: '桌面长按空白处 → 小组件 → 找到「溯流光」' };
    var breaths = [['quiet', '静谧'], ['light', '轻微'], ['obvious', '明显']].map(function (b) {
      return '<button class="remind-day ' + (cfg.breathe === b[0] ? 'on' : '') + '" data-breathe="' + b[0] + '">' + b[1] + '</button>';
    }).join('');
    var defSub = cfg.sub !== false;
    var defChrono = cfg.chrono !== false;
    var defAccent = parseInt(cfg.accent, 10) || 0;
    var accentHTML = [[0, '自动', ''], [1, '', '#D98878'], [2, '', '#6FA7B8'], [3, '', '#7FA88F']].map(function (a) {
      return '<button class="accent-dot' + (defAccent === a[0] ? ' on' : '') + '" data-accent="' + a[0] + '"' +
        (a[2] ? ' style="background:' + a[2] + '"' : '') + ' aria-label="强调色 ' + (a[1] || a[0]) + '">' + a[1] + '</button>';
    }).join('');

    UI.openSheet(
      '<div class="sheet-head"><span class="grabber"></span><span class="title">桌面小组件</span>' +
      '<button class="icon-btn plain" id="wgClose">' + icon('close', 20) + '</button></div>' +
      '<div class="sheet-body">' +
      '<div class="cap">' + icon('sparkle', 14) + '真实数据预览</div>' +
      '<div id="wgLive">' + previewHTML(cfg.style) + '</div>' +
      '<div class="cap">' + icon('sparkle', 14) + '样式（2×2 和 4×2 都支持）</div>' +
      '<div class="wg-grid">' + grid + '</div>' +
      '<div class="cap" style="margin-top:16px">' + icon('heart', 14) + '呼吸感</div>' +
      '<div class="remind-days">' + breaths + '</div>' +
      '<div class="wheel-hint" id="wgHint"></div>' +
      '<div class="cap" style="margin-top:16px">' + icon('sliders', 14) + '显示内容</div>' +
      '<div class="setting-group" style="margin-top:8px">' +
      '<div class="setting-row"><div class="ico">' + icon('calendar', 16) + '</div>' +
      '<div class="label">日期与农历</div><div class="switch' + (defSub ? ' on' : '') + '" id="wgSub"></div></div>' +
      '<div class="setting-row"><div class="ico">' + icon('sort', 16) + '</div>' +
      '<div class="label">今天剩余时间</div><div class="switch' + (defChrono ? ' on' : '') + '" id="wgChrono"></div></div>' +
      '<div class="setting-row"><div class="label">强调色</div>' + accentHTML + '</div>' +
      '</div>' +
      '<div class="wheel-hint" style="margin-top:8px">作用于还没单独设置过的小组件；桌面上长按某个组件，还能给它单独设。</div>' +
      '</div>' +
      '<button class="btn btn-pri w100" id="wgPin" style="margin-top:16px">' + icon(canPin ? 'plus' : 'info', 16) +
      (canPin ? '添加所选样式到桌面' : '查看添加步骤') + '</button>' +
      '<div class="wheel-hint" style="margin-top:10px">' +
      (canPin
        ? '也可以在其他日子的详情页点「⋯」直接添加那一个日子。秒表由系统刷新，不额外耗电。'
        : '当前是' + UI.esc(tip.name) + '：' + UI.esc(tip.path) + '。秒表由系统刷新，不额外耗电。') +
      '</div>' +
      '</div>',
      function (sheet) {
        $('#wgClose', sheet).onclick = UI.closeSheet;
        function hint() {
          var c = Store.settings().widget || {};
          var txt = { quiet: '静谧：不显示秒表，最省电', light: '轻微：秒级跳动 + 每档渐变换色', obvious: '明显：再加明暗呼吸' }[c.breathe] || '';
          $('#wgHint', sheet).textContent = txt;
        }
        hint();
        // 显示内容：写进设置后随下一次推送生效，没单独设置过的小组件都会跟着变
        function paintPreview() {
          var live = $('#wgLive', sheet);
          if (live) live.innerHTML = previewHTML(Store.settings().widget.style);
        }
        function setDef(key, val) {
          Store.setSetting('widget.' + key, val);
          if (Native2.pushWidget) Native2.pushWidget();
          paintPreview();
        }
        $('#wgSub', sheet).onclick = function () {
          var v = Store.settings().widget.sub === false;
          setDef('sub', v);
          this.classList.toggle('on', v);
        };
        $('#wgChrono', sheet).onclick = function () {
          var v = Store.settings().widget.chrono === false;
          setDef('chrono', v);
          this.classList.toggle('on', v);
        };
        Array.prototype.forEach.call(sheet.querySelectorAll('[data-accent]'), function (b) {
          b.onclick = function () {
            var v = parseInt(b.getAttribute('data-accent'), 10) || 0;
            setDef('accent', v);
            Array.prototype.forEach.call(sheet.querySelectorAll('[data-accent]'), function (x) {
              x.classList.toggle('on', x === b);
            });
          };
        });
        $('#wgPin', sheet).onclick = function () {
          Native2.pinWidget(Store.settings().widget.style, '');
        };
        Array.prototype.forEach.call(sheet.querySelectorAll('[data-style]'), function (b) {
          b.onclick = function () {
            Store.setSetting('widget.style', b.getAttribute('data-style'));
            if (Native2.pushWidget) Native2.pushWidget();
            UI.toast('预览已更新，可在桌面添加对应小组件');
            openWidgetSheet();
          };
        });
        Array.prototype.forEach.call(sheet.querySelectorAll('[data-breathe]'), function (b) {
          b.onclick = function () {
            Store.setSetting('widget.breathe', b.getAttribute('data-breathe'));
            if (Native2.pushWidget) Native2.pushWidget();
            Array.prototype.forEach.call(sheet.querySelectorAll('[data-breathe]'), function (x) {
              x.classList.toggle('on', x === b);
            });
            hint();
          };
        });
      }
    );
  }

  /* ---------- 自动备份 ---------- */
  function openAutoBackup() {
    var list = Store.backups();
    var body = list.length ? list.map(function (b) {
      var d = new Date(b.at);
      var t = d.getFullYear() + '-' + Calc.pad(d.getMonth() + 1) + '-' + Calc.pad(d.getDate()) +
        ' ' + Calc.pad(d.getHours()) + ':' + Calc.pad(d.getMinutes());
      return '<div class="setting-row"><div class="ico">' + icon('archive', 16) + '</div>' +
        '<div class="grow"><div style="font-size:.86rem">' + t + '</div>' +
        '<div class="tiny muted">' + Math.round(b.size / 1024) + ' KB' + (b.events ? ' · ' + b.events + ' 个日子' : '') + '</div></div>' +
        '<button class="btn btn-sm btn-ghost" data-restore="' + b.idx + '">恢复</button></div>';
    }).join('') : '<div class="wheel-hint">还没有自动备份，明天打开 App 时会产生第一份</div>';

    UI.openSheet(
      '<div class="sheet-head"><span class="grabber"></span><span class="title">自动备份</span>' +
      '<button class="icon-btn plain" id="abClose">' + icon('close', 20) + '</button></div>' +
      '<div class="sheet-body">' +
      '<div class="wheel-hint" style="padding:0 2px 12px;line-height:1.8">每天第一次打开 App 会自动留一份快照，保留最近 3 份，只存在本机。' +
      '快照不含封面照片，需要连图备份请用上面的「数据备份」。</div>' +
      '<div class="setting-group" style="margin:0">' + body + '</div>' +
      '<button class="btn btn-blue btn-block" id="abNow" style="margin-top:14px">' + icon('refresh', 16) + ' 立即生成快照</button>' +
      '</div>',
      function (sheet) {
        $('#abClose', sheet).onclick = UI.closeSheet;
        $('#abNow', sheet).onclick = function () {
          Store.save();
          Store.autoBackup();
          UI.toast('快照已生成');
          openAutoBackup();
        };
        Array.prototype.forEach.call(sheet.querySelectorAll('[data-restore]'), function (b) {
          b.onclick = function () {
            var idx = parseInt(b.getAttribute('data-restore'), 10);
            UI.confirm({
              title: '恢复这份备份？',
              text: '当前的记录会被这份快照替换，建议先导出一份 JSON。',
              ok: '恢复'
            }).then(function (yes) {
              if (!yes) return;
              try {
                Store.restoreBackup(idx);
                UI.closeSheet();
                App.refreshAll();
                UI.toast('已恢复');
              } catch (e) {
                UI.toast(e.message || '恢复失败');
              }
            });
          };
        });
      }
    );
  }

  w.Me = { render: render };
})(window);
