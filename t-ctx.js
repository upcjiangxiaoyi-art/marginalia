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
ok(has(req, m.DEFAULT_PROMPTS.note), '划线：跟着默认交代');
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
ok(m.OLD_PERSONAS.indexOf(m.DEFAULT_PERSONA) < 0 && /爱看这一篇/.test(m.DEFAULT_PERSONA), '新的默认人设是真爱看这篇的那个');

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
