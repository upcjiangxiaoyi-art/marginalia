// 取正文、切段。跑法：node t-body.js
var m = require('./index.js');
var fails = 0;
function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) { fails++; console.log('✗', msg, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); }
  else console.log('✓', msg);
}
function ok(v, msg) { eq(!!v, true, msg); }

// ---- 洗正文 ----
eq(m.cleanBody('<think>先想想怎么写</think>\n她推开门。\n\n雨还在下。'), '她推开门。\n\n雨还在下。', '思考块连内容一起剔掉');
eq(m.cleanBody('先想想怎么写……\n</think>\n她推开门。'), '她推开门。', '只有结尾标签的思考块：结尾之前都不要');
eq(m.cleanBody('她推开门。\n<details><summary>状态栏</summary>好感 +3</details>'), '她推开门。', '折叠的状态栏剔掉');
eq(m.cleanBody('她推开门。\n```\n时间：深夜\n地点：码头\n```\n雨还在下。'), '她推开门。\n\n雨还在下。', '代码块默认剔掉');
eq(m.cleanBody('她说：\n```\nprint(1)\n```', { drop_code: false }), '她说：\n```\nprint(1)\n```', '关掉之后代码块留着');
eq(m.cleanBody('*她低下头。*“**不行**。”'), '她低下头。“不行。”', '星号强调去掉，字留下');
eq(m.cleanBody('## 第三幕\n\n> 引一句\n\n---\n\n正文'), '第三幕\n\n引一句\n\n正文', '标题号、引用号、分隔线去掉');
eq(m.cleanBody('<p>第一段</p><p>第二段</p>a<br>b'), '第一段\n第二段\na\nb', 'HTML 段落和换行变成换行');
eq(m.cleanBody('<font color="red">红字</font> &amp; 3 &lt; 5'), '红字 & 3 < 5', '其余标签剥壳留字，实体还原');
eq(m.cleanBody('3 < 5 而且 7 > 2'), '3 < 5 而且 7 > 2', '正文里的大于小于号不当成标签');
eq(m.cleanBody('<!-- 注释 -->正文'), '正文', 'HTML 注释剔掉');
eq(m.cleanBody('前言\n<content>\n正文一\n</content>\n状态\n<content>正文二</content>', { body_tag: 'content' }), '正文一\n\n正文二', '填了正文标签：只取标签里的，多段拼起来');
eq(m.cleanBody('前言<content>写到一半', { body_tag: '<content>' }), '写到一半', '正文标签没闭合（被截断）：取开头之后的全部');
eq(m.cleanBody('没有这个标签的回复', { body_tag: 'content' }), '没有这个标签的回复', '正文标签没出现：退回整条回复');
eq(m.cleanBody('正文<StatusBlock>体力 3</StatusBlock>', { drop_tags: 'think, StatusBlock' }), '正文', '自己加的剔除标签生效');
eq(m.cleanBody('a\r\n\r\n\r\n\r\nb  \n  c'), 'a\n\nb\nc', '空行压成一个，行首行尾空白去掉');
eq(m.cleanBody(null), '', '空消息不炸');

// ---- 认标签 ----
var msg = '<thinking>先想想\n怎么写</thinking>\n<content>\n<p>她推开门。</p>\n雨还在<b>下</b>。\n</content>\n<摘要>两人在码头相遇</摘要>\n<StatusBlock time="深夜">好感 +2</StatusBlock>\n<br>\n<断了的标签>没有结尾';
eq(m.detectTags(msg).map(function (t) { return t.name; }), ['thinking', 'content', '摘要', 'StatusBlock'], '认出成对的内容标签：英文、中文、带属性的都算；排版标签和没闭合的不算');
eq(m.detectTags(msg)[1].chars, '<p>她推开门。</p>\n雨还在<b>下</b>。'.length, '报出标签里有多少字');
eq(m.detectTags('<Content>a</Content><content>b</content>').length, 1, '大小写不同的同名标签只列一次');
eq(m.detectTags('没有标签，3 < 5 > 2'), [], '没有标签的回复列不出东西');
eq(m.cleanBody(msg, { body_tag: 'content' }), '她推开门。\n\n雨还在下。', '选了正文标签：思维链、摘要、状态栏全都不进来');
eq(m.cleanBody(msg, { drop_tags: 'thinking,摘要,StatusBlock' }), '她推开门。\n\n雨还在下。\n\n没有结尾', '不选正文标签、只剔别的：中文标签名也剔得掉');
eq(m.cleanBody('<思考>想</思考><正文 id="a">她推开门。</正文><摘要>略</摘要>', { body_tag: '正文' }), '她推开门。', '正文标签是中文、还带属性：照样取得出来');
eq(m.cleanBody('<thinker>不是思考块</thinker>正文', { drop_tags: 'think' }), '不是思考块正文', '剔 think 不会误伤名字更长的 thinker');
eq(m.tagList(' think， <details> ,摘要  x '), ['think', 'details', '摘要', 'x'], '剔除名单：中英文逗号、空格、尖括号都认');

// ---- 切段 ----
function para(n, ch) { var s = ''; while (s.length < n - 1) s += (ch || '字'); return s + '。'; }
var text = [para(150), para(150), para(150), para(150), para(150)].join('\n');
var segs = m.splitSegments([para(150), para(150), para(150), para(150), para(150)].join('\n\n'), 400);
eq(segs.length, 3, '五个 150 字的自然段，每段约 400 字 → 三段');
eq(segs.join('\n'), text, '切完再拼回去，一个字不少；段内自然段之间是一个换行');
ok(segs.every(function (s) { return s.length <= 400; }), '每段都不超过上限');

var long = '';
for (var i = 0; i < 30; i++) long += para(50, String.fromCharCode(0x4e00 + i));
segs = m.splitSegments(long, 300);
ok(segs.length >= 4, '一个 1500 字的大自然段按句子拆开（' + segs.length + ' 段）');
eq(segs.join('').replace(/\n/g, ''), long, '拆大自然段不丢字');
ok(segs.every(function (s) { return /。$/.test(s); }), '每段都断在句号上');

var noPunct = ''; while (noPunct.length < 1000) noPunct += '啊';
segs = m.splitSegments(noPunct, 200);
eq(segs.join('').replace(/\n/g, ''), noPunct, '一千字没有标点：硬切，不丢字');
ok(segs.length >= 4, '没有标点也切得开（' + segs.length + ' 段）');

segs = m.splitSegments(para(390) + '\n\n' + '尾巴。', 400);
eq(segs, [para(390) + '\n尾巴。'], '尾巴太短：并进上一段');
segs = m.splitSegments(para(350, '甲') + para(300, '乙') + para(100, '丙') + '\n' + para(100, '丁'), 400);
eq(segs.join('|'), para(350, '甲') + '|' + para(300, '乙') + para(100, '丙') + '|' + para(100, '丁'), '大自然段按句子拆开后各归各段，后面的自然段照常另起');
eq(m.splitSegments('只有一句。', 400), ['只有一句。'], '很短的回复就是一段');
eq(m.splitSegments('', 400), [], '空正文切出零段');
eq(m.splitSegments('“走吗？”他问。“走。”', 400), ['“走吗？”他问。“走。”'], '短对白不拆');

// ---- 指纹 ----
eq(m.textKey('同一篇'), m.textKey('同一篇'), '同一篇正文指纹相同');
ok(m.textKey('同一篇') !== m.textKey('同一篇。'), '改一个字指纹就变');
eq(m.titleOf('这是第一行，很长很长很长很长很长很长很长很长很长很长\n第二行'), '这是第一行，很长很长很长很长很长很长很长很长…', '标题取第一行，过长截断');

// ---- 洗正文：怪东西不许把页面卡住 ----
function timed(fn) { var t0 = Date.now(); fn(); return Date.now() - t0; }
function rpt(s, n) { return new Array(n + 1).join(s); }
ok(timed(function () { m.cleanBody(rpt('**x ', 25000)); }) < 1500, '十万字的半边加粗记号：洗得动');
ok(timed(function () { m.cleanBody(rpt('<details>', 11000)); }) < 1500, '一万多个没有结尾的 <details>：洗得动');
ok(timed(function () { m.cleanBody(rpt('<details>x', 9000) + '</details>' + rpt('<details>', 9000)); }) < 1500, '只有一个结尾、前后各几千个开头：洗得动');
ok(timed(function () { m.cleanBody(rpt('<!-- ', 20000)); }) < 1500, '两万个没有结尾的注释开头：洗得动');
ok(timed(function () { m.cleanBody(rpt('<content>', 11000), { body_tag: 'content' }); }) < 1500, '一万多个没有结尾的正文标签：洗得动');
ok(timed(function () { m.cleanBody(rpt('她推开门。**雨**还在下。\n\n', 8000)); }) < 1500, '十万字的正常正文：洗得动');
eq(m.cleanBody('<details>甲</details>乙<details>丙'), '乙丙', '成对的照剔；后面没有结尾的那个开头，标签拿掉、字留着（和以前一样）');
eq(m.cleanBody('甲<!-- 注释 -->乙<!-- 没写完'), '甲乙<!-- 没写完', '成对的注释照剔，没写完的原样留着（和以前一样）');
eq(m.cleanBody('<DETAILS open>甲</Details >乙'), '乙', '大小写、带属性、结尾里有空格的也认');
eq(m.cleanBody('<content>一</content>中间<content>二</content>尾巴<content>三', { body_tag: 'content' }), '一\n\n二', '正文标签：成对的都取，最后那个没结尾的不算（和以前一样）');
eq(m.cleanBody('前面<content>只有开头', { body_tag: 'content' }), '只有开头', '正文标签只有开头（回复被截断）：取开头之后的（和以前一样）');
eq(m.cleanBody('**' + rpt('长', 700) + '**'), '**' + rpt('长', 700) + '**', '一口气加粗七百字的不拆记号（数字数时记号本来就不算）');
eq(m.cleanBody('**' + rpt('短', 500) + '** 后面'), rpt('短', 500) + ' 后面', '五百字以内的加粗照常去掉记号');

// ---- 正文字数 ----
eq(m.countText('她推开门。'), 5, '汉字和标点一个算一个');
eq(m.countText('她推开门。\n\n　　雨还在下。 '), 10, '空格、全角空格、换行不算');
eq(m.countText('Seraphina 说：OK。'), 5, '连着的英文算一个词');
eq(m.countText("Don't look back, well-known 3.5 times."), 8, '撇号、连字符、小数点连着的还是一个词；词后面的标点另算');
eq(m.countText('2026 年 12 月'), 4, '一串数字算一个');
eq(m.countText('*她* 笑了 `x` ~~'), 4, '漏网的 Markdown 记号不算');
eq(m.countText('好😀𠮷'), 3, '表情和生僻字各算一个，不算两个');
eq(m.countText(''), 0, '空的是 0');
eq(m.countText(null), 0, '没有也是 0');
eq(m.countText('café déjà'), 2, '带音标的字母也算词');
eq(m.countText(m.cleanBody('<think>想了一千字</think><content>**她**推开门。<br>雨还在下。</content>\n<details>状态栏</details>', { body_tag: 'content' })), 10, '只数洗出来的正文：思考块、状态栏、标签、加粗记号都不算');
eq(m.totalChars(['她推开门。', '雨 还在下。', 'OK'], 0, 1), 10, '几段加起来');
eq(m.totalChars(['她推开门。', '雨 还在下。', 'OK'], 1, 9), 6, '从第几段数到底，越界不出错');
eq(m.totalChars(m.splitSegments('第一段，有十个字的。\n\n第二段 with words。', 400), 0, 9), m.countText('第一段，有十个字的。\n\n第二段 with words。'), '切段以后再数，和整篇数出来一样');

console.log(fails ? ('\n' + fails + ' 项没过') : '\n全部通过');
process.exit(fails ? 1 : 0);
