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
      '<div class="page-head"><div><div class="hello">我的</div></div></div>' +

      '<div class="profile-card">' +
      '<div class="profile-main">' +
      '<div class="avatar" id="meAvatar">' + avatarHTML + '</div>' +
      '<div class="grow">' +
      '<div class="profile-name" id="meName">' + esc(st.profile.name || '小可爱') + icon('edit', 13) + '</div>' +
      '<div class="profile-sign" id="meSign">' + esc(st.profile.sign || '记录每一个重要的日子') + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="profile-line">' + stats.total + ' 个日子 · ' + activeN + ' 进行中 · ' + capsuleN + ' 个胶囊</div>' +
      '</div>' +

      '<div class="setting-group"><div class="group-cap">记录</div>' +
      row('download', '数据备份', '', 'mBackup') +
      row('upload', '数据恢复', '', 'mRestore') +
      row('refresh', '自动备份', '', 'mAutoBak') +
      row('archive', '已归档', stats.archived + ' 个', 'mArchive') +
      '</div>' +

      '<div class="setting-group"><div class="group-cap">偏好</div>' +
      row('grid', '外观', appearanceSummary(), 'mUi') +
      row('bell', '通知提醒', st.notify.on ? '已开启' : '已关闭', 'mNotify') +
      row('cloud', '桌面小组件', ({ minimal: '极简', cute: '可爱', progress: '进度', journal: '手账', glass: '毛玻璃', liquid: '液态玻璃', liquid_dark: '暗夜玻璃', list: '列表' }[st.widget && st.widget.style] || '极简'), 'mWidget') +
      row('lock', '隐私保护', st.lock.enabled ? '已开启密码锁' : '未开启', 'mPrivacy') +
      '</div>' +

      '<div class="setting-group">' +
      row('grid', '工具与关于', '', 'mMore') +
      '</div>';

    bind();
  }

  function bind() {
    // 有些入口已经收进「工具与关于」二级页，这里的 id 取不到时给个哑元素，别抛错
    var blank = {
      onclick: null, style: {}, textContent: '',
      classList: { add: function () { }, remove: function () { }, toggle: function () { } },
      setAttribute: function () { }
    };
    var $q = function (sel) { return $(sel) || blank; };
    $q('#meAvatar').onclick = pickAvatar;
    $q('#meName').onclick = function () {
      UI.inputBox({ title: '修改昵称', value: Store.settings().profile.name, maxlength: 12 }).then(function (v) {
        if (v === null) return;
        Store.setSetting('profile.name', v || '小可爱');
        render();
      });
    };
    $q('#meSign').onclick = function () {
      UI.inputBox({ title: '修改签名', value: Store.settings().profile.sign, maxlength: 30 }).then(function (v) {
        if (v === null) return;
        Store.setSetting('profile.sign', v || '记录每一个重要的日子');
        render();
      });
    };

    $q('#mBackup').onclick = doBackup;
    $q('#mRestore').onclick = doRestore;
    $q('#mArchive').onclick = openArchive;

    $q('#mCapsule').onclick = function () { w.Capsule.openList(); };
    $q('#mFestival').onclick = function () { w.Festival.open(); };
    $q('#mStats').onclick = function () { w.Stats.open(); };
    $q('#mReview').onclick = function () { if (w.Review) w.Review.open(); };
    $q('#mWidget').onclick = openWidgetSheet;
    $q('#mPerm').onclick = function () { w.Permissions.open(); };
    $q('#mAutoBak').onclick = openAutoBackup;
    $q('#mMore').onclick = openMore;
    $q('#mDateCalc').onclick = function () { Tools.dateCalc(); };
    $q('#mLunar').onclick = function () { Tools.lunarConvert(); };

    $q('#mUi').onclick = openAppearance;
    $q('#mSkin').onclick = function () { if (w.Skin) w.Skin.picker(); };

    $q('#mNotify').onclick = openNotify;
    $q('#mPrivacy').onclick = openPrivacy;
    $q('#mAbout').onclick = openAbout;
    $q('#mUpdate').onclick = function () { if (w.__checkUpdate) w.__checkUpdate(); };
    $q('#mFeedback').onclick = feedback;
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
    function listHTML() {
      var list = Store.events().filter(function (e) { return e.archived; });
      return list.length ? list.map(function (ev) {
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
      }).join('') : '<div class="empty"><div class="emo">📦</div><div class="txt">还没有归档的日子<br>在详情页「更多」里可以归档</div></div>';
    }

    function paint(root) {
      root.querySelector('#arBody').innerHTML = listHTML();
      $('#arBack', root).onclick = function () { UI.closeScreen(root); };
      $$('[data-restore]', root).forEach(function (b) {
        b.onclick = function () {
          Store.toggleArchive(b.getAttribute('data-restore'));
          var back = Store.get(b.getAttribute('data-restore'));
          if (back) Native2.syncEvent(back);
          App.refreshAll();
          paint(root);
          UI.toast('已恢复到首页');
        };
      });
      $$('[data-del]', root).forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-del');
          UI.confirm({ title: '彻底删除？', text: '删除后无法恢复。', ok: '删除', danger: true }).then(function (ok) {
            if (!ok || root.__closed) return;
            var ev = Store.get(id);
            if (ev) Native2.clearEvent(ev);
            Store.remove(id);
            App.refreshAll();
            paint(root);
          });
        };
      });
    }

    UI.openScreen(
      '<div class="screen-head">' +
      '<button class="icon-btn plain" id="arBack">' + icon('back', 20) + '</button>' +
      '<div class="title">已归档</div></div>' +
      '<div id="arBody" style="padding:0 16px calc(20px + var(--safe-b))"></div>',
      paint
    );
  }

  /* ---------- 个性化 ---------- */
  /* 外观：界面模式 / 主题 / 字号 / 动画，收进一个抽屉，设置页只留一行 */
  function appearanceSummary() {
    var st = Store.settings();
    var ui = st.ui === 'simple' ? '简洁' : '默认';
    var theme = { light: '浅色', dark: '深色', auto: '自动' }[st.theme] || '浅色';
    var size = { sm: '小', md: '中', lg: '大' }[st.fontSize] || '中';
    return ui + ' · ' + theme + ' · ' + size;
  }

  function syncAppearanceValue() {
    var node = $('#mUi .value');
    if (node) node.textContent = appearanceSummary();
  }

  function openAppearance() {
    var st = Store.settings();
    var seg = function (key, opts, cur) {
      return '<div class="ap-seg" data-k="' + key + '">' + opts.map(function (o) {
        return '<button class="ap-btn' + (cur === o[0] ? ' on' : '') + '" data-v="' + o[0] + '">' +
          esc(o[1]) + '</button>';
      }).join('') + '</div>';
    };
    UI.openSheet(
      '<div class="sheet-head"><span class="grabber"></span><span class="title">外观</span>' +
      '<button class="icon-btn plain" id="apClose">' + icon('close', 20) + '</button></div>' +
      '<div class="sheet-body">' +
      '<div class="ap-row"><span class="ap-k">界面模式</span>' +
      seg('ui', [['story', '默认'], ['simple', '简洁']], st.ui === 'simple' ? 'simple' : 'story') + '</div>' +
      '<div class="ap-row"><span class="ap-k">主题</span>' +
      seg('theme', [['light', '浅色'], ['dark', '深色'], ['auto', '自动']], st.theme) + '</div>' +
      '<div class="ap-row"><span class="ap-k">字号</span>' +
      seg('size', [['sm', '小'], ['md', '中'], ['lg', '大']], st.fontSize) + '</div>' +
      '<div class="ap-row"><span class="ap-k">字体</span>' +
      seg('font', [['round', '圆体'], ['system', '系统']], st.font) + '</div>' +
      '<div class="ap-row"><span class="ap-k">动画效果</span>' +
      '<div class="switch ' + (st.anim ? 'on' : '') + '" id="apAnim"></div></div>' +
      '</div>',
      function (sheet) {
        $('#apClose', sheet).onclick = UI.closeSheet;
        $$('.ap-seg', sheet).forEach(function (box) {
          var key = box.getAttribute('data-k');
          $$('.ap-btn', box).forEach(function (b) {
            b.onclick = function () {
              var v = b.getAttribute('data-v');
              $$('.ap-btn', box).forEach(function (x) { x.classList.remove('on'); });
              b.classList.add('on');
              if (key === 'ui') {
                Store.setSetting('ui', v);
                App.applyPrefs();
                App.refreshAll();
                UI.toast(v === 'simple' ? '已切到简洁模式' : '已切回默认模式');
              } else if (key === 'theme') {
                Store.setSetting('theme', v);
                App.applyPrefs();
              } else if (key === 'font') {
                Store.setSetting('font', v);
                App.applyPrefs();
              } else {
                Store.setSetting('fontSize', v);
                App.applyPrefs();
              }
              syncAppearanceValue();
            };
          });
        });
        $('#apAnim', sheet).onclick = function () {
          var v = !Store.settings().anim;
          Store.setSetting('anim', v);
          App.applyPrefs();
          $('#apAnim', sheet).classList.toggle('on', v);
        };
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
            '溯流光 · 测试提醒', '通知工作正常', '');
          UI.toast('5 秒后收到测试通知');
        } catch (e) { UI.toast('发送失败'); }
      };
    });
  }

  /* ---------- 隐私锁 ---------- */
  function openPrivacy() {
    function bodyHTML() {
      var st = Store.settings();
      return '<div class="setting-group" style="margin-top:4px">' +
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
        '</div></div>';
    }

    function paint(root) {
      root.querySelector('#pvBody').innerHTML = bodyHTML();
      $('#pvBack', root).onclick = function () { UI.closeScreen(root); };
      $('#pvSwitch', root).onclick = function () {
        var on = !Store.settings().lock.enabled;
        if (on) {
          UI.inputBox({ title: '设置 4-6 位数字密码', placeholder: '例如 0824', maxlength: 6 }).then(function (v) {
            if (v === null || root.__closed) return;
            if (!/^\d{4,6}$/.test(v)) { UI.toast('请输入 4-6 位数字'); return; }
            Store.setSetting('lock', { enabled: true, pwd: v, bio: !!Store.settings().lock.bio });
            paint(root);
            render();
            UI.toast('密码锁已开启');
          });
        } else {
          Store.setSetting('lock', { enabled: false, pwd: '', bio: false });
          paint(root);
          render();
          UI.toast('密码锁已关闭');
        }
      };
      $('#pvChange', root).onclick = function () {
        UI.inputBox({ title: '设置新密码', placeholder: '4-6 位数字', maxlength: 6 }).then(function (v) {
          if (v === null || root.__closed) return;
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
    }

    UI.openScreen(
      '<div class="screen-head">' +
      '<button class="icon-btn plain" id="pvBack">' + icon('back', 20) + '</button>' +
      '<div class="title">隐私保护</div></div>' +
      '<div id="pvBody" style="padding:0 16px calc(20px + var(--safe-b))"></div>',
      paint
    );
  }

  /* ---------- 工具与关于（原来的「工具 / 个性化 / 设置」三组合并到这里） ---------- */
  function openMore() {
    var st = Store.settings();
    var html = '<div class="screen-head">' +
      '<button class="icon-btn plain" id="mrBack">' + icon('back', 20) + '</button>' +
      '<div class="title">工具与关于</div></div>' +
      '<div style="padding:0 16px calc(20px + var(--safe-b))">' +
      '<div class="setting-group"><div class="group-cap">工具</div>' +
      row('msg', '时间胶囊', '', 'mrCapsule') +
      row('star', '节日与节气', '', 'mrFestival') +
      row('sparkle', '我的日子', '', 'mrStats') +
      row('star', '年度回顾', '', 'mrReview') +
      row('star', '今年进度', '', 'mrYear') +
      row('calc', '日期计算器', '', 'mrDateCalc') +
      row('moon', '农历公历转换', '', 'mrLunar') +
      '</div>' +
      '<div class="setting-group"><div class="group-cap">显示与系统</div>' +
      row('sun', '首页皮肤', (w.Skin ? w.Skin.current().name : '跟随今天'), 'mrSkin') +
      row('info', '权限与保活', '', 'mrPerm') +
      row('refresh', '检查更新', versionText(), 'mrUpdate') +
      row('info', '关于应用', '', 'mrAbout') +
      row('msg', '意见反馈', '', 'mrFeedback') +
      '</div></div>';

    UI.openScreen(html, function (root) {
      var on = function (id, fn) {
        var el = root.querySelector('#' + id);
        if (el) el.onclick = fn;
      };
      on('mrBack', function () { UI.closeScreen(root); });
      on('mrCapsule', function () { w.Capsule.openList(); });
      on('mrFestival', function () { w.Festival.open(); });
      on('mrStats', function () { w.Stats.open(); });
      on('mrReview', function () { if (w.Review) w.Review.open(); });
      on('mrYear', function () { if (w.Home) w.Home.openYear(); });
      on('mrDateCalc', function () { Tools.dateCalc(); });
      on('mrLunar', function () { Tools.lunarConvert(); });
      on('mrSkin', function () { if (w.Skin) w.Skin.picker(); });
      on('mrPerm', function () { w.Permissions.open(); });
      on('mrUpdate', function () { if (w.__checkUpdate) w.__checkUpdate(); });
      on('mrAbout', openAbout);
      on('mrFeedback', feedback);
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
      '<div class="ver">版本 ' + versionText() + '</div>' +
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
      '字体：站酷快乐体 / Baloo 2（SIL OFL 开源协议）' +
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
