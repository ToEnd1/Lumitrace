/* 小组件声明自检：配置页、尺寸、元数据、Java 类与固定到桌面链路。
   这些是“桌面列表里找不到 / 点了没反应”最容易出问题的地方。 */
const fs = require('fs');
const path = require('path');

let ROOT = process.cwd();
while (ROOT !== path.dirname(ROOT) && !exists(path.join(ROOT, 'app/src/main/AndroidManifest.xml'))) {
  ROOT = path.dirname(ROOT);
}
const APP = path.join(ROOT, 'app/src/main');
const RES = path.join(APP, 'res');

let pass = 0, fail = 0;
const errs = [];

function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok  ' + name); }
  else { fail++; errs.push(name); console.log('  FAIL ' + name + (info ? ' -> ' + info : '')); }
}

function read(p) { return fs.readFileSync(p, 'utf8'); }
function exists(p) { return fs.existsSync(p); }

const manifest = read(path.join(APP, 'AndroidManifest.xml'));
const strings = read(path.join(RES, 'values/strings.xml'));

/* ---------- 1. 配置 Activity ---------- */
console.log('== 配置页声明 ==');
const cfgAct = (manifest.match(/<activity[^>]*\.WidgetConfigure[\s\S]{0,500}?<\/activity>/) || [''])[0];
check('配置页声明了 APPWIDGET_CONFIGURE', /android\.appwidget\.action\.APPWIDGET_CONFIGURE/.test(cfgAct));
check('配置页对外可启动', /android:exported="true"/.test(cfgAct));
check('配置页有独立名称', /android:label="@string\/[a-z_]+"/.test(cfgAct));

/* ---------- 2. 每个小组件的 provider ---------- */
console.log('== 小组件 provider ==');
const re = /<receiver[^>]*android:name="\.([A-Za-z0-9]+Widget)"[\s\S]{0,300}?android:resource="@xml\/(widget_[a-z_0-9]+)"/g;
const providers = [];
let m;
while ((m = re.exec(manifest)) !== null) providers.push({ cls: m[1], xml: m[2] });

check('声明了 8 个小组件', providers.length === 8, providers.length + ' 个');

const layouts = fs.readdirSync(path.join(RES, 'layout'));
const drawables = fs.readdirSync(RES).filter((d) => d.startsWith('drawable'));
const previewImg = drawables.some((d) => fs.readdirSync(path.join(RES, d)).some((f) => f.startsWith('widget_preview')));

providers.forEach((p) => {
  const xmlPath = path.join(RES, 'xml', p.xml + '.xml');
  if (!exists(xmlPath)) { check(p.cls + ' 的 provider xml 存在', false, p.xml); return; }
  const x = read(xmlPath);
  const label = (x.match(/android:label="@string\/([a-z_0-9]+)"/) || [])[1];
  check(p.cls + ' 有独立名称', !!label && new RegExp('name="' + label + '"').test(strings), label || '缺失');

  const configure = (x.match(/android:configure="([^"]+)"/) || [])[1] || '';
  check(p.cls + ' 的 configure 指向存在的类',
    configure === 'com.moe.countdown.WidgetConfigure' && /android:name="\.WidgetConfigure"/.test(manifest), configure);

  const cells = parseInt((x.match(/android:targetCellWidth="(\d+)"/) || [])[1], 10) || 0;
  const rows = parseInt((x.match(/android:targetCellHeight="(\d+)"/) || [])[1], 10) || 0;
  const w = parseInt((x.match(/android:minWidth="(\d+)dp"/) || [])[1], 10) || 0;
  const h = parseInt((x.match(/android:minHeight="(\d+)dp"/) || [])[1], 10) || 0;
  const expectW = cells * 70 - 30;
  const expectH = rows * 70 - 30;
  check(p.cls + ' 的最小尺寸符合桌面格子公式',
    cells > 0 && rows > 0 && w === expectW && h === expectH, w + 'x' + h + ' vs ' + expectW + 'x' + expectH);

  const init = (x.match(/android:initialLayout="@layout\/([a-z_0-9]+)"/) || [])[1];
  check(p.cls + ' 的初始布局存在', !!init && layouts.indexOf(init + '.xml') >= 0, init);
  const prev = (x.match(/android:previewLayout="@layout\/([a-z_0-9]+)"/) || [])[1];
  check(p.cls + ' 的预览布局存在', !!prev && layouts.indexOf(prev + '.xml') >= 0, prev || '缺失');

  const feat = (x.match(/android:widgetFeatures="([^"]+)"/) || [])[1] || '';
  check(p.cls + ' 支持添加时不强制配置页', /configuration_optional/.test(feat), feat || '缺失');
  check(p.cls + ' 支持长按重新配置', /reconfigurable/.test(feat), feat || '缺失');

  const desc = (x.match(/android:description="@string\/([a-z_0-9]+)"/) || [])[1];
  check(p.cls + ' 有描述文案', !!desc && new RegExp('name="' + desc + '"').test(strings), desc || '缺失');

  const javaPath = path.join(APP, 'java/com/moe/countdown', p.cls + '.java');
  check(p.cls + ' 的 Java 类继承组件基类',
    exists(javaPath) && /extends\s+(AppWidgetProvider|BaseWidgetProvider)/.test(read(javaPath)), p.cls + '.java');
});

check('基类继承 AppWidgetProvider',
  /class\s+BaseWidgetProvider\s+extends\s+AppWidgetProvider/.test(
    read(path.join(APP, 'java/com/moe/countdown/BaseWidgetProvider.java'))));

check('预览图放在 drawable 里', previewImg);

/* ---------- 3. 固定到桌面的链路 ---------- */
console.log('== 固定到桌面 ==');
const main = read(path.join(APP, 'java/com/moe/countdown/MainActivity.java'));
check('在主线程发起请求', /runOnUiThread[\s\S]{0,260}pinWidgetOnUi/.test(main));
check('Android 14 可变 PendingIntent 适配', /SDK_INT >= 31[\s\S]{0,80}FLAG_MUTABLE/.test(main));
check('回调 Intent 显式指定包名', /Intent done = new Intent[\s\S]{0,120}setPackage\(getPackageName\(\)\)/.test(main));
check('请求后回查是否真的添加', /getAppWidgetIds\(provider\)\.length/.test(main));
check('结果回传前端', /__onPinResult/.test(main));
check('系统不支持时如实返回', /isRequestPinAppWidgetSupported/.test(main));

const nativeJs = read(path.join(APP, 'assets/web/js/native.js'));
check('前端区分「已添加」与「没检测到」', /没有检测到新组件/.test(nativeJs));
check('前端有超时兜底，不会一直转', /setTimeout\(function \(\) \{ settle\(3\); \}/.test(nativeJs));
check('前端成功时才提示已放到桌面', /已经放到桌面了/.test(nativeJs));

/* ---------- 4. 跨设备适配 ---------- */
console.log('== 跨设备适配 ==');
check('原生侧提供桌面是否支持固定的查询', /public boolean canPinWidget\(\)/.test(main));
check('原生侧提供已注册样式查询', /public String installedWidgetStyles\(\)[\s\S]{0,400}getInstalledProviders/.test(main));
check('原生侧提供桌面包名查询', /public String launcherPackage\(\)/.test(main));
check('前端按桌面给对应路径', /xiaomi[\s\S]{0,400}huawei[\s\S]{0,400}oppo[\s\S]{0,400}vivo[\s\S]{0,400}samsung/i.test(nativeJs));
check('不支持时直接给手动步骤', /showPinResult\(typeof N\.sdkInt === 'function' && N\.sdkInt\(\) < 26 \? 4 : 1/.test(nativeJs));
check('组件设置按系统已注册样式过滤', /installedStyles\(\)/.test(read(path.join(APP, 'assets/web/js/me.js'))));
check('组件设置按钮随能力切换文案', /查看添加步骤/.test(read(path.join(APP, 'assets/web/js/me.js'))));

/* ---------- 5. 小组件显示项 ---------- */
console.log('== 小组件显示项 ==');
const widgetsJava = read(path.join(APP, 'java/com/moe/countdown/Widgets.java'));
const cfgJava = read(path.join(APP, 'java/com/moe/countdown/WidgetConfigure.java'));
const storeJs = read(path.join(APP, 'assets/web/js/store.js'));
const meJs = read(path.join(APP, 'assets/web/js/me.js'));
check('App 设置里有默认显示项', /sub: true, chrono: true, accent: 0/.test(storeJs));
check('推送组件数据时带上显示项',
  /sub: cfg\.sub !== false[\s\S]{0,160}chrono: cfg\.chrono !== false[\s\S]{0,160}accent/.test(nativeJs));
check('单个组件没设置时回落到默认值',
  /wcfg_[\s\S]{0,400}optBoolean\("sub", true\)[\s\S]{0,160}optBoolean\("chrono", true\)/.test(widgetsJava));
check('配置页开关与桌面实际显示一致', /readCfg[\s\S]{0,700}Widgets\.KEY/.test(cfgJava));
check('强调色能看出当前选中', /setStroke/.test(cfgJava));
check('设置页有显示内容开关', /wgSub[\s\S]{0,260}wgChrono/.test(meJs));
check('强调色四个可选', /data-accent/.test(meJs) && /#D98878[\s\S]{0,80}#6FA7B8[\s\S]{0,80}#7FA88F/.test(meJs));

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
if (errs.length) console.log('失败项：' + errs.join(' | '));
process.exit(fail ? 1 : 0);
