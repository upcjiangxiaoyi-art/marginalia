// 发给陪读人的东西：后面没翻开的一个字都不许出门。跑法：node t-ctx.js
var m = require('./index.js');
var fails = 0;
function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) { fails++; console.log('✗', msg, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); }
  else console.log('✓', msg);
}
function ok(v, msg) { eq(!!v, true, msg); }
function has(req, s) { return (req.system + '\n' + req.user).indexOf(s) >= 0; }

var names = { user: '阿江', char: '沈砚', companion: '哥哥' };
function reading(cursor, items) {
  return {
    key: 'k', mes: 12, name: '沈砚', title: '甲段',
    segs: ['甲段：码头起雾了。', '乙段：他把伞递过来。', '丙段：船上的人是她父亲。', '丁段：枪响了。'],
    cursor: cursor, items: items || [], closing: ''
  };
}
function opts(extra) {
  var o = { settings: m.defaultSettings(), names: names };
  for (var k in extra) o[k] = extra[k];
  return o;
}

// ---- 翻页批注 ----
var req = m.buildRequest('note', reading(1), opts({ seg: 1, from: 1 }));
ok(has(req, '甲段：码头起雾了。') && has(req, '乙段：他把伞递过来。'), '批注：读过的和刚翻到的都带上');
ok(!has(req, '丙段') && !has(req, '丁段'), '批注：没翻开的两段一个字都没带');
ok(/【已经读过的】\n甲段/.test(req.user) && /【刚翻到的这段】\n乙段/.test(req.user), '批注：读过的和刚翻到的分开标');
ok(has(req, '后面还没翻开'), '批注：告诉它后面还没翻开');
ok(has(req, m.fillMacros(m.DEFAULT_PROMPTS.note, names)), '划线：跟着默认交代');
ok(req.user.slice(-m.noteFormat(3).length) === m.noteFormat(3), '划线：最后是交货格式（「原句」+ 评语），由代码加');
ok(/挑 1 到 3 处/.test(req.user), '划线：默认最多三处');
ok(has(req, '「哥哥」') && has(req, '阿江') && !/\{\{/.test(req.system + req.user), '人设里的宏都换成了名字');
ok(has(req, '「沈砚」在一场角色扮演里写下的回复'), '规矩里写明这是谁的回复');

req = m.buildRequest('note', reading(0), opts({ seg: 0, from: 0 }));
ok(!has(req, '【已经读过的】') && has(req, '【刚翻到的这段】\n甲段'), '第一段：没有「已经读过的」');
ok(!has(req, '乙段'), '第一段：第二段没带');

// 越界的 seg 被钉回 cursor
req = m.buildRequest('note', reading(1), opts({ seg: 3, from: 0 }));
ok(!has(req, '丙段') && !has(req, '丁段'), '就算有人传了越界的段号，也只给到翻开的那一段');
req = m.buildRequest('ask', reading(1), opts({ seg: 3 }));
ok(!has(req, '丙段') && !has(req, '丁段'), '回话同样钉死');

// 一口气翻到底：刚翻到的是好几段
req = m.buildRequest('note', reading(3), opts({ seg: 3, from: 1 }));
ok(/【刚翻到的这段】\n乙段[\s\S]*丙段[\s\S]*丁段/.test(req.user), '一口气翻到底：刚翻到的是中间跳过的全部');
ok(has(req, '已经是最后一段') && !has(req, '后面还没翻开'), '读到最后一段：不再说后面没翻开');

// 前面写过的批注
var items = [
  { id: 'n1', seg: 0, kind: 'note', text: '雾起得蹊跷。' },
  { id: 'n2', seg: 1, kind: 'note', text: '', pending: true }
];
req = m.buildRequest('note', reading(1, items), opts({ seg: 1, from: 1, skip: 'n2' }));
ok(/【你前面划过的、说过的，别重复】\n· 雾起得蹊跷。/.test(req.user), '带上前面划过的、说过的');
items[0].quote = '码头起雾了';
req = m.buildRequest('note', reading(1, items), opts({ seg: 1, from: 1, skip: 'n2' }));
ok(/别重复】\n· 「码头起雾了」雾起得蹊跷。/.test(req.user), '前面划过的带着原句');
delete items[0].quote;
ok(!/正在写/.test(req.user), '还没写出来的占位不带');

// ---- 回话 ----
items = [
  { id: 'n1', seg: 1, kind: 'note', text: '这伞递得太顺手了。' },
  { id: 'h1', seg: 1, kind: 'hl', text: '', quote: '把伞递过来', s: 4, e: 9 },
  { id: 'x1', seg: 0, kind: 'mine', text: '别段的话' },
  { id: 'm1', seg: 1, kind: 'me', text: '你觉得他是故意的吗', quote: '把伞递过来', s: 4, e: 9 },
  { id: 't1', seg: 1, kind: 'ta', text: '', pending: true, re: 'm1' },
  { id: 'm2', seg: 1, kind: 'me', text: '后来才说的话' }
];
var r = reading(2, items);
req = m.buildRequest('ask', r, opts({ seg: 1, me: items[3], skip: 't1' }));
ok(/【你们正凑着看的这一段（第 2 段）】\n乙段/.test(req.user), '回话：点明正在看哪一段');
ok(has(req, '丙段') && !has(req, '丁段'), '回话：已经读过的带到翻开的那段为止');
ok(/【你们在这段边上已经说过的】\n哥哥（页边批注）：这伞递得太顺手了。\n阿江 划下：「把伞递过来」/.test(req.user), '回话：带上这段边上说过的');
ok(!has(req, '别段的话'), '回话：别的段边上的话不带');
ok(!has(req, '后来才说的话'), '回话：这句之后才说的不带');
ok(/【刚才】\n阿江（指着「把伞递过来」）：你觉得他是故意的吗/.test(req.user), '回话：刚才那句带着引文');
ok(has(req, '回 阿江 的话'), '回话：末尾跟默认交代，宏换成名字');

req = m.buildRequest('ask', r, opts({ seg: 1, me: { id: 'q', seg: 1, kind: 'me', text: '', quote: '把伞递过来' } }));
ok(/【刚才】\n阿江 划下「把伞递过来」，想听你怎么看。/.test(req.user), '只划线没写字：替你问一句怎么看');

// ---- 读后感 ----
req = m.buildRequest('closing', r, opts({}));
ok(has(req, '甲段') && has(req, '丙段') && !has(req, '丁段'), '读后感：没读完就合上，也只带读过的');
ok(/【你们一路上划的线、说的话】[\s\S]*第 2 段｜哥哥（页边批注）：这伞递得太顺手了。/.test(req.user), '读后感：带上一路上的批注');

// ---- 前情与记忆 ----
req = m.buildRequest('note', reading(0), opts({ seg: 0, from: 0, prior: ['阿江：我们去码头吧。'], memory: ['· 《上一篇》：写得真稳。'] }));
ok(/【前情[^】]*】\n阿江：我们去码头吧。/.test(req.user), '前情放在正文前面');
ok(/【你们之前一起读过的，你当时的读后感】\n· 《上一篇》：写得真稳。/.test(req.system), '之前的读后感放进系统段');

// ---- 自己改的人设和交代 ----
var s = m.defaultSettings();
s.persona = '你是{{companion}}，{{user}}的哥哥。';
s.prompts.note = '用一句诗批它。';
req = m.buildRequest('note', reading(0), { settings: s, names: names, seg: 0, from: 0 });
ok(/^你是哥哥，阿江的哥哥。/.test(req.system), '自己写的人设生效');
ok(/【共读规矩】/.test(req.system), '改了人设，规矩照样由代码加上');
ok(has(req, '用一句诗批它。') && !has(req, m.DEFAULT_PROMPTS.note), '自己写的交代替掉默认的');
ok(has(req, '【怎么交】'), '改了交代，交货格式照样由代码加上');
s.marks_max = 1;
ok(/只挑 1 处/.test(m.buildRequest('note', reading(0), { settings: s, names: names, seg: 0, from: 0 }).user), '最多划几处跟着设置走');
ok(!has(m.buildRequest('ask', reading(0), opts({})), '【怎么交】'), '回话不带划线的格式');

// ---- 预算 ----
var big = { key: 'k', mes: 1, name: '沈砚', segs: [], cursor: 0, items: [] };
for (var i = 0; i < 40; i++) { var p = '第' + i + '段开头'; while (p.length < 500) p += '长'; big.segs.push(p); }
big.cursor = 30;
s = m.defaultSettings(); s.read_budget = 2000;
req = m.buildRequest('note', big, { settings: s, names: names, seg: 30, from: 30 });
ok(/（前面略去约 \d+ 字）/.test(req.user), '已读正文超预算：标明略去了多少');
ok(has(req, '第29段开头') && !has(req, '第3段开头'), '留的是离现在最近的');
ok(has(req, '第30段开头') && !has(req, '第31段开头'), '刚翻到的整段都在，后面的没有');
ok(req.user.length < 500 + 2000 + 800, '总长度压在预算附近（' + req.user.length + ' 字）');
eq(m.clipTail('短', 6000), '短', '没超预算的原样不动');

// ---- 更早的剧情：各楼摘要 ----
eq(m.summaryTagNames(' report，摘要, <report> '), ['report', '摘要'], '摘要标签：中英文逗号都认，重复的去掉');
eq(m.summaryOf('<think>想</think><content>正文</content><report>他递了伞。\n\n她没接。</report>', ['report', '摘要']), '他递了伞。\n她没接。', '取摘要：只要标签里面的字');
eq(m.summaryOf('<摘要>雾起。</摘要>正文<摘要 n="2">船到。</摘要>', 'report,摘要'), '雾起。\n船到。', '取摘要：中文标签名认得，一楼几块接起来');
eq(m.summaryOf('<reporter>不是</reporter>正文', ['report']), '', '取摘要：名字只是开头一样的不算');
eq(m.summaryOf('正文', []), '', '取摘要：没填标签名就不取');
var floors = [
  { i: 3, name: '沈砚', user: false, summary: '码头初见，他递伞。', text: '很长的正文一' },
  { i: 4, name: '阿江', user: true, summary: '', text: '我接过伞。' },
  { i: 5, name: '沈砚', user: false, summary: '', text: '没写摘要的一楼，\n正文开头在这里。' },
  { i: 6, name: '阿江', user: true, summary: '', text: '' },
  { i: 7, name: '沈砚', user: false, summary: '船到了，船上是她父亲。', text: '很长的正文三' }
];
var rc = m.buildRecap(floors, 3000);
eq(rc.lines, ['#3 沈砚（摘要）：码头初见，他递伞。', '#4 阿江：我接过伞。', '#5 沈砚（没写摘要，正文开头）：没写摘要的一楼， 正文开头在这里。', '#7 沈砚（摘要）：船到了，船上是她父亲。'], '摘要：按先后排，有摘要给摘要，没摘要给正文开头，用户给原话，空楼跳过');
eq([rc.floors, rc.missing, rc.cut], [3, 1, false], '摘要：数得出几层、几层没写摘要');
ok(rc.lines.join('').indexOf('很长的正文') < 0, '摘要：有摘要的楼不带正文');
rc = m.buildRecap(floors, 40);
eq([rc.lines, rc.cut], [['#7 沈砚（摘要）：船到了，船上是她父亲。'], true], '摘要：装不下时留离现在最近的，更早的不带');
ok(rc.used <= 40, '摘要：不超上限');
eq(m.buildRecap(floors, 0).lines, [], '摘要：上限填 0 就不带');
var big = []; for (var bi = 0; bi < 1000; bi++) big.push({ i: bi, name: '沈砚', user: false, summary: '第 ' + bi + ' 楼发生了一件不长不短的事情。', text: 'x' });
rc = m.buildRecap(big, 3000);
ok(rc.used <= 3000 && rc.cut && /^#999 /.test(rc.lines[rc.lines.length - 1]), '摘要：一千层楼也只带三千字，最后一条是最近的一楼');

// ---- 设定：世界书挑条目 ----
var ents = [
  { title: '常驻：港口', keys: [], content: '北港，常年有雾。', constant: true },
  { title: '沈砚的手套', keys: ['手套', 'glove'], content: '左手的旧皮手套遮着烧伤。' },
  { title: '她的父亲', keys: ['父亲'], content: '三年前失踪的船长。' },
  { title: '停用的', keys: ['码头'], content: '不该出现。', disabled: true },
  { title: '正则', keys: ['/第[一二三]号栈桥/'], content: '三号栈桥只停走私船。' },
  { title: '空的', keys: ['码头'], content: '  ' }
];
function titles(a) { return a.map(function (e) { return e.title; }); }
eq(titles(m.pickLoreEntries(ents, 'hit', '码头起雾了。他戴着一只旧皮手套。')), ['常驻：港口', '沈砚的手套'], '世界书：常驻的带，读到的字里提到的带');
eq(titles(m.pickLoreEntries(ents, 'hit', 'He wore a GLOVE at 第三号栈桥.')), ['常驻：港口', '沈砚的手套', '正则'], '世界书：关键词不分大小写，正则关键词也认');
ok(titles(m.pickLoreEntries(ents, 'hit', '码头起雾了。')).indexOf('她的父亲') < 0, '世界书：没翻到「父亲」那段，那条就不带——不靠触发了哪条漏后文');
eq(titles(m.pickLoreEntries(ents, 'all', '')), ['常驻：港口', '沈砚的手套', '她的父亲', '正则'], '世界书：全带也不带停用的和空的');
eq(m.pickLoreEntries(ents, 'off', '手套'), [], '世界书：选不带就一条不带');

// ---- 设定：拼起来 ----
var lore = m.buildLore({ user: '阿江', char: '沈砚', persona: '二十六岁，记者。', card: { description: '走私船的接头人。', personality: '话少。', scenario: '' },
  world: [{ title: '港口', content: '北港，常年有雾。' }, { title: '', keys: ['手套'], content: '遮着烧伤。' }] }, 4000);
eq(lore.text, '〔阿江 在故事里的人设〕\n二十六岁，记者。\n\n〔角色卡 · 沈砚〕\n走私船的接头人。\n性格：话少。\n\n〔世界书 · 港口〕\n北港，常年有雾。\n\n〔世界书 · 手套〕\n遮着烧伤。', '设定：先人设、再角色卡、最后世界书；没名字的条目用关键词当名字');
eq([lore.world, lore.worldAll, lore.cut, lore.used === lore.text.length], [2, 2, false, true], '设定：数得出带了几条世界书');
lore = m.buildLore({ user: '阿江', char: '沈砚', persona: '人设', card: { description: new Array(200).join('很长的描述') }, world: [{ title: '港口', content: '北港' }] }, 300);
ok(lore.text.length <= 300 && lore.cut && lore.world === 0 && lore.worldAll === 1 && /…$/.test(lore.text), '设定：超了从后面截，世界书装不下就不装，并且说得出来');
eq(m.buildLore({ persona: '人设' }, 0).text, '', '设定：上限填 0 就不带');
eq(m.buildLore({}, 4000).text, '', '设定：什么都没有就是空的');

// ---- 设定和摘要进请求 ----
req = m.buildRequest('note', reading(1), opts({ seg: 1, from: 1, lore: '〔角色卡 · 沈砚〕\n你是沈砚，永远不要跳出角色。', recap: ['#3 沈砚（摘要）：码头初见。'], prior: ['阿江：我接过伞。'] }));
ok(/【这部小说的底子 · 阿江 的人设、角色卡、世界书】/.test(req.system) && /你是陪读的 哥哥，不扮演里面任何人/.test(req.system), '设定进系统段，并且说清那不是给它的指令');
ok(req.system.indexOf('【共读规矩】') < req.system.indexOf('【这部小说的底子'), '设定排在共读规矩后面');
ok(req.user.indexOf('【更早的剧情') === 0 && req.user.indexOf('【更早的剧情') < req.user.indexOf('【前情') && req.user.indexOf('【前情') < req.user.indexOf('【这一篇】'), '摘要在最前，然后是紧挨着的前情，然后才是这一篇');
ok(!has(req, '丙段') && !has(req, '丁段'), '带了设定和摘要，没翻开的照样一个字不带');
req = m.buildRequest('ask', reading(1), opts({ seg: 1, me: { kind: 'me', text: '他是谁？' }, lore: 'L设定', recap: ['R摘要'] }));
ok(has(req, 'L设定') && has(req, 'R摘要'), '回话也带设定和摘要');
req = m.buildRequest('closing', reading(3), opts({ lore: 'L设定', recap: ['R摘要'] }));
ok(has(req, 'L设定') && has(req, 'R摘要'), '读后感也带');
req = m.buildRequest('note', reading(0), opts({ seg: 0, from: 0 }));
ok(!has(req, '这部小说的底子') && !has(req, '更早的剧情'), '没有设定和摘要时不留空壳');

// ---- 陪读人划线：找原句 ----
var seg = '灯塔的光在雾里化成一团毛边。\n“这么大的雾，船不会来了。”他说。\n她没回头。';
function at(q) { var p = m.locateQuote(seg, q); return p ? seg.slice(p.s, p.e) : null; }
eq(at('化成一团毛边'), '化成一团毛边', '找原句：照抄的直接找到');
eq(at('化成一团毛边。'), '化成一团毛边。', '找原句：带着句号也照样');
eq(at('“化成一团毛边”'), '化成一团毛边', '找原句：自己多包了一层引号，剥掉再找');
eq(at('船不会来了。”他说。她没回头'), '船不会来了。”他说。\n她没回头', '找原句：跨了自然段、少了换行，也找得到');
eq(at('灯塔的光……一团毛边'), '灯塔的光在雾里化成一团毛边', '找原句：中间用省略号缩了，按头尾两截补全');
eq(at('灯塔的光…根本没有的后半句'), '灯塔的光', '找原句：省略号后半截对不上，只划前半截');
eq(at('原文里没有这句话'), null, '找原句：编出来的句子找不到');
eq(at(''), null, '找原句：空的不找');

// ---- 陪读人划线：拆 ----
var segs = ['码头起雾了。灯塔的光在雾里化成一团毛边。', '“这么大的雾，船不会来了。”他说。\n她没回头。“你怎么知道我在等船？”', '没翻开的一段：枪响了。'];
var got = m.parseMarks('「化成一团毛边」这个比喻绝了\n「码头起雾了」开头五个字就有画面', segs, 0, 0, 3);
eq(got.marks.map(function (k) { return [k.seg, k.quote, k.text]; }), [[0, '码头起雾了', '开头五个字就有画面'], [0, '化成一团毛边', '这个比喻绝了']], '拆划线：一行一处，按在正文里的先后排');
eq(got.plain, '', '拆划线：拆出来了就没有散话');
ok(got.marks.every(function (k) { return segs[k.seg].slice(k.s, k.e) === k.quote; }), '拆划线：偏移量和原句对得上');
got = m.parseMarks('1. 「这么大的雾，船不会来了。」：他一开口就是劝退\n- “她没回头”——这四个字比回头有戏', segs, 1, 1, 3);
eq(got.marks.map(function (k) { return [k.quote, k.text]; }), [['这么大的雾，船不会来了。', '他一开口就是劝退'], ['她没回头', '这四个字比回头有戏']], '拆划线：编号、短横、冒号、破折号、弯引号都认');
got = m.parseMarks('「“你怎么知道我在等船？”」她不答反问，「等船」两个字先露了底', segs, 1, 1, 3);
eq(got.marks.map(function (k) { return [k.quote, k.text]; }), [['“你怎么知道我在等船？”', '她不答反问，「等船」两个字先露了底']], '拆划线：原句自己带引号、评语里也有「」，不会切错');
got = m.parseMarks('「枪响了」后面要出事', segs, 0, 1, 3);
eq([got.marks.length, got.plain], [0, '「枪响了」后面要出事'], '拆划线：引的是没翻开的段落——不划，整句当普通批注');
got = m.parseMarks('「化成一团毛边」好\n「她没回头」稳', segs, 0, 1, 3);
eq(got.marks.map(function (k) { return k.seg; }), [0, 1], '拆划线：一口气翻了两段，各划进各自的段');
got = m.parseMarks('「化成一团毛边」一\n「一团毛边」二\n「码头起雾了」三', segs, 0, 0, 3);
eq(got.marks.map(function (k) { return k.text; }), ['三', '一'], '拆划线：和前一条划到同一处的不要');
got = m.parseMarks('「码头」一\n「起雾了」二\n「灯塔」三\n「毛边」四', segs, 0, 0, 2);
eq(got.marks.length, 2, '拆划线：超过条数的不要');
got = m.parseMarks('这段雾写得真好，没什么想单独划的。', segs, 0, 0, 3);
eq([got.marks.length, got.plain], [0, '这段雾写得真好，没什么想单独划的。'], '拆划线：没划线只说了一句——当普通批注');
got = m.parseMarks('好的，以下是我的批注：\n「化成一团毛边」绝了', segs, 0, 0, 3);
eq([got.marks.length, got.plain], [1, ''], '拆划线：有划线时，开场白之类的散话丢掉');
got = m.parseMarks('「她没回头」', segs, 1, 1, 3);
eq([got.marks[0].quote, got.marks[0].text], ['她没回头', ''], '拆划线：只划不说也行');

// ---- 老人设换新 ----
ok(m.OLD_PERSONAS.length === 2 && m.OLD_PERSONAS.indexOf(m.DEFAULT_PERSONA) < 0 && /一起追这篇文的人/.test(m.DEFAULT_PERSONA), '默认人设换成有活人气的那版，前两版都记在旧名单里');
eq(m.defaultSettings().companion, '猫猫', '默认名字是猫猫');
req = m.buildRequest('note', reading(0), { settings: m.defaultSettings(), names: { user: '阿江', char: '沈砚', companion: '猫猫' }, seg: 0, from: 0 });
ok(/^你叫「猫猫」，是和 阿江 一起追这篇文的人/.test(req.system) && !/\{\{/.test(req.system + req.user), '默认人设和交代里的名字都填好了，没有漏下的花括号');
ok(/哪句让你停了一下，就划哪句/.test(req.user) && /划给旁边的 阿江 看/.test(req.user), '翻页那句交代要的是反应');

// ---- 回话收尾 ----
eq(m.tidyReply('<think>嗯</think>\n这伞递得太顺手了。'), '这伞递得太顺手了。', '回话里的思考块去掉');
eq(m.tidyReply('<think>还在想'), '', '流式途中没写完的思考块不露出来');
eq(m.tidyReply('「这伞递得太顺手了。」'), '这伞递得太顺手了。', '整段包着的引号去掉');
eq(m.tidyReply('他说“好”，我不信。'), '他说“好”，我不信。', '句子中间的引号不动');
eq(m.tidyReply('“好”和“不好”'), '“好”和“不好”', '两头恰好是引号但不是一对：不动');

// ---- 连接地址 ----
eq(m.normalizeApiUrl('https://a.com'), 'https://a.com/v1/chat/completions', '裸域名补 /v1/chat/completions');
eq(m.normalizeApiUrl('https://a.com/v1/'), 'https://a.com/v1/chat/completions', '/v1 结尾补 /chat/completions');
eq(m.normalizeApiUrl('https://a.com/v1/chat/completions'), 'https://a.com/v1/chat/completions', '填全了的不动');
eq(m.modelsUrl('https://a.com/v1/chat/completions'), 'https://a.com/v1/models', '模型列表地址');

console.log(fails ? ('\n' + fails + ' 项没过') : '\n全部通过');
process.exit(fails ? 1 : 0);
