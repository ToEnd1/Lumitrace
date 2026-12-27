/* 结构检查：不测业务，只守住「文件组织约定」，避免接手的人（或 AI）把结构改乱。
   · 每个 js 是一个 IIFE，末尾挂一个全局单例
   · index.html 的脚本顺序满足依赖（core → 数据层 → 页面 → app）
   · CSS 顺序固定：字体 → 基础 → 组件 → 页面 → 动效
   · icon() 用到的名字必须在 core.js 的图标表里
   · 不留 console.log / debugger，不引入 ES Module 语法
   cwd 由 scripts/test.sh 设为 app/src/main/assets/web */
const fs = require('fs');
const path = require('path');

let pass = 0, fail = 0;
const errs = [];
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ok  ' + name); }
  else { fail++; errs.push(name); console.log('  FAIL ' + name + (info ? ' -> ' + info : '')); }
}

const jsDir = 'js';
const jsFiles = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort();
const read = (p) => fs.readFileSync(p, 'utf8');

/* ---------- 1. 每个 js 的形态 ---------- */
console.log('== 模块形态 ==');
const noHeader = jsFiles.filter((f) => !/^\s*\/\*/.test(read(path.join(jsDir, f))));
check('每个 js 顶部都有职责注释', noHeader.length === 0, noHeader.join(', '));

const notIife = jsFiles.filter((f) => !/\(function\s*\(/.test(read(path.join(jsDir, f))));
check('每个 js 都是 IIFE', notIife.length === 0, notIife.join(', '));

// lunar-table.js 只是数据表，不导出；
const noExport = jsFiles
  .filter((f) => f !== 'lunar-table.js')
  .filter((f) => !/\bw\.[A-Za-z0-9_]+\s*=/.test(read(path.join(jsDir, f))));
check('每个 js 都导出一个 w.Xxx 单例', noExport.length === 0, noExport.join(', '));

const esModule = jsFiles.filter((f) => /^\s*(import|export)\s/m.test(read(path.join(jsDir, f))));
check('没有 ES Module 语法（项目无构建步骤）', esModule.length === 0, esModule.join(', '));

const dirty = jsFiles.filter((f) => /console\.(log|debug)\(|debugger/.test(read(path.join(jsDir, f))));
check('没有残留的调试输出', dirty.length === 0, dirty.join(', '));

/* ---------- 2. 加载顺序 ---------- */
console.log('== 加载顺序 ==');
const html = read('index.html');
const scripts = [...html.matchAll(/src="js\/([a-z0-9_-]+\.js)"/g)].map((m) => m[1]);
check('index.html 引入了全部脚本', jsFiles.every((f) => scripts.includes(f)),
  jsFiles.filter((f) => !scripts.includes(f)).join(', '));
check('app.js 最后加载', scripts[scripts.length - 1] === 'app.js', scripts[scripts.length - 1]);
check('core.js 先于所有页面模块', scripts.indexOf('core.js') < scripts.indexOf('home.js'));
check('store.js 先于 calc.js 与页面模块',
  scripts.indexOf('store.js') < scripts.indexOf('calc.js') &&
  scripts.indexOf('store.js') < scripts.indexOf('home.js'));
check('lunar-table 先于 lunar 引擎', scripts.indexOf('lunar-table.js') < scripts.indexOf('lunar.js'));

const links = [...html.matchAll(/href="css\/([a-z0-9_-]+\.css)"/g)].map((m) => m[1]);
check('CSS 顺序为 字体 → 基础 → 组件 → 页面 → 动效',
  links.join(',') === 'fonts.css,base.css,components.css,pages.css,animations.css', links.join(','));

const cssFiles = fs.readdirSync('css').filter((f) => f.endsWith('.css'));
const cssNoHeader = cssFiles.filter((f) => !/^\s*\/\*/.test(read(path.join('css', f))));
check('每个 css 也有分层注释', cssNoHeader.length === 0, cssNoHeader.join(', '));

/* ---------- 3. 图标表完整性 ---------- */
console.log('== 图标表 ==');
const core = read(path.join(jsDir, 'core.js'));
const table = (core.match(/var P = \{([\s\S]*?)\n  \};/) || ['', ''])[1];
const defined = new Set([...table.matchAll(/^\s{4}([a-z0-9_]+):/gm)].map((m) => m[1]));
check('能解析出图标表', defined.size > 20, defined.size + ' 个');

const used = new Set();
jsFiles.forEach((f) => {
  const t = read(path.join(jsDir, f));
  for (const m of t.matchAll(/icon\('([a-z0-9_]+)'/g)) used.add(m[1]);
});
const missing = [...used].filter((k) => !defined.has(k));
check('icon() 用到的名字都有定义', missing.length === 0, missing.join(', '));

/* ---------- 4. 全局单例不重名 ---------- */
console.log('== 全局挂载 ==');
const owners = {};
const dup = [];
jsFiles.forEach((f) => {
  const t = read(path.join(jsDir, f));
  for (const m of t.matchAll(/\bw\.([A-Za-z0-9_]+)\s*=\s*\{/g)) {
    const name = m[1];
    if (owners[name] && owners[name] !== f) dup.push(name + '(' + owners[name] + '/' + f + ')');
    owners[name] = f;
  }
});
check('没有重复导出的全局名', dup.length === 0, dup.join(', '));
check('页面模块都挂在 w.* 上（home/category/calendar/me）',
  ['Home', 'Category', 'CalendarView', 'Me'].every((k) => !!owners[k]));

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
if (errs.length) console.log('失败项：' + errs.join(' | '));
process.exit(fail ? 1 : 0);
