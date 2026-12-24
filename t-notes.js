// 划线上色、导出、账本体检。跑法：node t-notes.js
var m = require('./index.js');
var fails = 0;
function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) { fails++; console.log('✗', msg, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); }
  else console.log('✓', msg);
}
function ok(v, msg) { eq(!!v, true, msg); }
function plain(html) {
  return html.replace(/<\/div><div[^>]*>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');
}

// ---- 划线上色 ----
var text = '他把伞递过来，\n说：“<别>淋着 & 走。”';
eq(m.markSegment(text, []), '<div class="mg-p" data-off="0">他把伞递过来，</div><div class="mg-p" data-off="8">说：“&lt;别&gt;淋着 &amp; 走。”</div>', '没有划线：一个自然段一个块，块上记着起始偏移');
var html = m.markSegment(text, [{ s: 1, e: 6, id: 'a' }]);
eq(html.indexOf('<mark class="mg-mark" data-id="a">把伞递过来</mark>') >= 0, true, '划线包住对应的字');
eq(plain(html), text, '上色后的纯文字和原文逐字相同（选区偏移靠这个）');
html = m.markSegment(text, [{ s: 9, e: 19, id: 'b' }, { s: 1, e: 6, id: 'a' }]);
ok(html.indexOf('data-id="a"') < html.indexOf('data-id="b"'), '乱序给的划线按位置排好');
eq(plain(html), text, '两条划线：纯文字不变');
html = m.markSegment(text, [{ s: 4, e: 10, id: 'x' }]);
eq(html, '<div class="mg-p" data-off="0">他把伞递<mark class="mg-mark" data-id="x">过来，</mark></div><div class="mg-p" data-off="8"><mark class="mg-mark" data-id="x">说：</mark>“&lt;别&gt;淋着 &amp; 走。”</div>', '跨自然段的划线：两边各画一截，同一个编号');
html = m.markSegment('一二三四五六七八', [{ s: 1, e: 5, id: 'a' }, { s: 3, e: 7, id: 'b' }]);
eq(html, '<div class="mg-p" data-off="0">一<mark class="mg-mark" data-id="a">二三四五</mark><mark class="mg-mark" data-id="b">六七</mark>八</div>', '交叠的划线：重叠部分归前一条，不重复出字');
html = m.markSegment('一二三四五六', [{ s: 0, e: 6, id: 'a' }, { s: 2, e: 4, id: 'b' }]);
eq(plain(html), '一二三四五六', '被整条包住的划线：不重复出字');
eq(plain(m.markSegment('短', [{ s: 0, e: 99, id: 'a' }])), '短', '越界的划线钉回文本长度');
eq(plain(m.markSegment('旧账本\n\n留着空行', [{ s: 0, e: 3, id: 'a' }])), '旧账本\n\n留着空行', '段里有空行也不乱偏移');

var r = {
  key: 'k', mes: 7, name: '沈砚', title: '码头起雾了', cursor: 1, created: '2026-12-24T10:00:00.000Z', updated: '2026-12-24T11:00:00.000Z',
  segs: ['码头起雾了。', '他把伞递过来。', '没翻开的一段。'],
  items: [
    { id: 'n1', seg: 0, kind: 'note', text: '雾起得蹊跷。' },
    { id: 'h1', seg: 1, kind: 'hl', text: '', quote: '把伞递过来', s: 1, e: 6 },
    { id: 'm1', seg: 1, kind: 'me', text: '故意的吗', quote: '伞', s: 2, e: 3 },
    { id: 't1', seg: 1, kind: 'ta', text: '我猜是。', re: 'm1' },
    { id: 'w1', seg: 1, kind: 'mine', text: '我也觉得。' },
    { id: 't2', seg: 1, kind: 'ta', text: '', pending: true }
  ],
  closing: '这一篇很稳。'
};
eq(m.rangesOf(r, 1), [{ s: 1, e: 6, id: 'h1' }, { s: 2, e: 3, id: 'm1' }], '带引文的问话也算一条划线');
eq(m.rangesOf(r, 0), [], '没划线的段没有范围');
eq(m.countKinds(r), { hl: 2, ta: 0, note: 2, talk: 2 }, '书架上的计数：你划 2、批注 2、对话 2，占位不算');
r.items.push({ id: 'n9', seg: 1, kind: 'note', text: '稳', quote: '递过来', s: 3, e: 6, batch: 'b1' });
eq(m.countKinds(r), { hl: 2, ta: 1, note: 2, talk: 2 }, '陪读人划的线单独数');
eq(m.rangesOf(r, 1)[2], { s: 3, e: 6, id: 'n9', cls: 'mg-mark-ta' }, '陪读人划的线带着自己的样式名');
eq(m.markSegment('他把伞递过来。', [{ s: 3, e: 6, id: 'n9', cls: 'mg-mark-ta' }]), '<div class="mg-p" data-off="0">他把伞<mark class="mg-mark mg-mark-ta" data-id="n9">递过来</mark>。</div>', '陪读人划的线画成朱笔那一种');
r.items.pop();

// ---- 导出 ----
var md = m.exportMarkdown([r], { user: '阿江', companion: '哥哥' });
ok(/^# 码头起雾了\n\n沈砚 · #7 · 读到 2\/3 段 · 2026-12-24/.test(md), '导出：标题和进度');
ok(/## 第 1 段\n\n- \*\*哥哥 批\*\*：雾起得蹊跷。/.test(md), '导出：陪读人的批注');
ok(/## 第 2 段\n\n> 把伞递过来\n> 伞\n- \*\*阿江\*\*：故意的吗\n- \*\*哥哥\*\*：我猜是。\n- \*\*阿江 批\*\*：我也觉得。/.test(md), '导出：划线、问答、自己的批注按顺序');
ok(md.indexOf('第 3 段') < 0, '导出：没有笔记的段不出标题');
ok(/## 哥哥 的读后感\n\n这一篇很稳。/.test(md), '导出：读后感在最后');
ok(md.indexOf('没翻开的一段') < 0, '导出的是笔记，不是正文');

// ---- 账本体检 ----
var book = m.sanitizeBook({
  v: 1, readings: [
    { key: 'a', segs: ['一', '二'], cursor: 9, items: [
      { id: '1', seg: 0, kind: 'note', text: '', pending: true },
      { id: '2', seg: 0, kind: 'ta', text: '写了半截', pending: true },
      { id: '3', seg: 5, kind: 'mine', text: '段号越界' },
      { id: '4', seg: 1, kind: 'note', text: '', error: '超时' },
      { id: '5', seg: 1, kind: 'note', text: '「划到一半的草', pending: true, batch: 'b' },
      { id: '6', seg: 1, kind: 'note', text: '稳', quote: '二', s: 0, e: 1, batch: 'b0' },
      null
    ], closing_pending: true },
    { key: 'b', segs: [] },
    'junk'
  ]
});
eq(book.readings.length, 1, '体检：没有正文的、不成形的篇目丢掉');
eq(book.readings[0].cursor, 1, '体检：越界的进度钉回最后一段');
eq(book.readings[0].items.map(function (it) { return it.id; }), ['2', '3', '6'], '体检：没写出字的占位、划到一半的草稿丢掉；回话写了半截的、已经划好的留下');
eq([book.readings[0].items[0].pending, book.readings[0].items[1].seg], [undefined, 1], '体检：半截的不再算「正在写」，越界的段号钉回');
eq([book.readings[0].closing, book.readings[0].closing_pending], ['', undefined], '体检：读后感的占位清掉');
eq(m.sanitizeBook(null), { v: 1, readings: [] }, '体检：没有账本就给一本空的');

// ---- 设置补缺 ----
var s = m.fillDefaults({ companion: '哥哥', api: { url: 'https://a' }, auto_note: false }, m.defaultSettings());
eq([s.companion, s.api.url, s.auto_note], ['哥哥', 'https://a', false], '补缺：已经填的不动（false 也不动）');
eq([s.api.max_tokens, s.seg_size, s.prompts.note], [1000, 400, ''], '补缺：没有的补上默认');

// ---- 批注钉在那句话下面 ----
var rb = { segs: ['第一句。\n第二句在这里。\n第三句。', '另一段。'], cursor: 1, items: [
  { id: 'a', seg: 0, kind: 'note', text: '好', quote: '第三句', s: 12, e: 15 },
  { id: 'b', seg: 0, kind: 'hl', quote: '第一句', s: 0, e: 3 },
  { id: 'c', seg: 0, kind: 'me', text: '这是谁？', quote: '第二句', s: 5, e: 8 },
  { id: 'd', seg: 0, kind: 'ta', text: '我猜是他。', re: 'c' },
  { id: 'e', seg: 0, kind: 'note', text: '没划线的一句感想' },
  { id: 'f', seg: 0, kind: 'ta', text: '回一句没带引文的', re: 'g' },
  { id: 'g', seg: 0, kind: 'me', text: '随口问的' },
  { id: 'h', seg: 0, kind: 'mine', text: '我自己批的', quote: '第二句在', s: 5, e: 9 },
  { id: 'i', seg: 1, kind: 'note', text: '另一段的', quote: '另一段', s: 0, e: 3 }
] };
function at(id) { return m.anchorOf(rb, rb.items.filter(function (x) { return x.id === id; })[0]); }
eq([at('a'), at('c'), at('h')], [15, 8, 9], '钉：带划线的批注、问话、自己的批注，钉在划线末尾');
eq(at('d'), 8, '钉：回话跟着它回的那句问话');
eq([at('b'), at('e'), at('f'), at('g')], [null, null, null, null], '钉：只划线没写字的、没划线的、回的是没划线的话——都不钉');
eq(m.bubblesOf(rb, 0).map(function (b) { return b.it.id; }), ['c', 'd', 'h', 'a'], '钉：按正文里的先后排，问话后面紧跟着回话');
eq(m.bubblesOf(rb, 1).map(function (b) { return b.it.id; }), ['i'], '钉：各段只管各段的');
rb.items[2].shut = true;
eq(m.bubblesOf(rb, 0).map(function (b) { return b.it.id; }), ['d', 'h', 'a'], '钉：叉掉的那条不画，别的照旧');
delete rb.items[2].shut;
var seen = [];
var htmlB = m.markSegment(rb.segs[0], [], function (off, end, last) { seen.push([off, end, last]); return '<i>' + off + '</i>'; });
eq(seen, [[0, 4, false], [5, 12, false], [13, 17, true]], '钉：每个自然段后面问一次要不要插东西，带着这一段的起止');
eq(htmlB, '<div class="mg-p" data-off="0">第一句。</div><i>0</i><div class="mg-p" data-off="5">第二句在这里。</div><i>5</i><div class="mg-p" data-off="13">第三句。</div><i>13</i>', '钉：插在那一段后面，段落自己的偏移不变');
eq(m.markSegment('甲\n乙', []), '<div class="mg-p" data-off="0">甲</div><div class="mg-p" data-off="2">乙</div>', '钉：不传就和原来一样');

/* ---- 原文共读：在酒馆画好的那一楼里找一句话 ---- */
eq(m.looseOf('*码头 起雾了。*\n\n“**沈砚**。”他说'), '码头起雾了。"沈砚。"他说', '原文：去空白、去 markdown 记号，弯引号当直引号');
eq(m.looseOf('> ~~删掉~~ `码` # 题'), '删掉码题', '原文：引用号、删除线、反引号、井号也不算字');
eq(m.looseOf(null), '', '原文：空的不炸');
var flatA = m.looseOf('码头起雾了。灯塔的光在雾里化成一团毛边。“沈砚。”他说，像是在回答。她没回头。后来她没回头。');
eq(m.findLoose(flatA, '灯塔的光在雾里*化成一团毛边*', 0), { at: 6, len: 13 }, '原文：引的句子带着星号，页面上没有，照样找得到');
eq(m.findLoose(flatA, '“**沈砚**。”他说', 0), { at: 20, len: 7 }, '原文：跨着粗体和引号的也找得到');
eq(m.findLoose(flatA, '页面上没有的一句', 0), null, '原文：找不到就说找不到');
eq(m.findLoose(flatA, '。', 0), null, '原文：太短的不找（一个标点到处都是）');
var first = flatA.indexOf('她没回头'), second = flatA.lastIndexOf('她没回头');
eq([m.findLoose(flatA, '她没回头', 0).at, m.findLoose(flatA, '她没回头', 1).at], [first, second], '原文：同一句出现两次，挑离它在全文里的位置近的那次');
eq(first !== second, true, '原文：（上一条确实是两处）');
/* 思考块里提过一遍、正文一遍、摘要里又一遍：靠前面紧挨着的字认出正文那一遍，位置估得再偏也不怕 */
var flatB = m.looseOf('<think>她没回头这句留到最后。</think>码头起雾了。“船不会来了。”他说。她没回头，只是拉了拉围巾。码头初见，她没回头。');
var body = flatB.indexOf('她没回头，只是');
eq([0, 0.5, 1].map(function (h) { return m.findLoose(flatB, '她没回头', h, '“船不会来了。”他说。').at; }), [body, body, body], '原文：同一句出现三次，靠前面的字认出正文那一次');
eq(m.findLoose(flatB, '她没回头', 0, '对不上的前文').at, flatB.indexOf('她没回头'), '原文：前面的字都对不上，就退回按位置挑');
var rbf = { segs: ['码头起雾了。\n\n“船不会来了。”他说。', '她没回头，只是拉了拉围巾。'], items: [] };
eq(m.beforeOf(rbf, { seg: 1, s: 0 }), '码头起雾了。"船不会来了。"他说。'.slice(-16), '原文：一段开头的句子，前文接着上一段的尾巴');
eq(m.beforeOf(rbf, { seg: 0, s: 3 }), '码头起', '原文：前文不够长就有多少算多少');
var rh = { segs: ['一二三四五。', '六七八九十。'], items: [] };
eq([m.hintOf(rh, { seg: 0, s: 0 }), m.hintOf(rh, { seg: 1, s: 0 }), m.hintOf(rh, { seg: 1, s: 3 })], [0, 0.5, 0.75], '原文：一句话在全文里大概的位置');
eq(m.hintOf({ segs: [], items: [] }, { seg: 0 }), 0, '原文：空篇不炸');

/* ---- 一口气读好几段：能划的处数跟着多，封顶 8 ---- */
eq([/只挑 1 处/.test(m.noteFormat(1)), /挑 1 到 3 处，宁少勿滥/.test(m.noteFormat(3))], [true, true], '处数：一段一段读的时候，说法和原来一样');
eq([/挑 2 到 4 处/.test(m.noteFormat(4)), /挑 4 到 6 处/.test(m.noteFormat(6)), /挑 10 到 15 处/.test(m.noteFormat(15)), /挑 21 到 30 处/.test(m.noteFormat(99))], [true, true, true, true], '处数：一口气读好几段时给个范围（下限约七成），封顶 30');
eq(/从头到尾都要划到，别都挤在开头/.test(m.noteFormat(15)) && !/从头到尾/.test(m.noteFormat(3)), true, '处数：处数多的时候才提醒前中后都要划到');
var S0 = m.defaultSettings();
eq(S0.marks_whole, 15, '处数：一口气读完，默认最多 15 处');
eq([m.marksFor(S0, 1), m.marksFor(S0, 2), m.marksFor(S0, 4), m.marksFor(S0, 5), m.marksFor(S0, 9)], [3, 6, 12, 15, 15], '处数：每段的份额 × 段数，短的少、长的封顶 15');
eq([m.marksFor({ marks_max: 1, marks_whole: 15 }, 6), m.marksFor({ marks_max: 6, marks_whole: 8 }, 6), m.marksFor({ marks_max: 3, marks_whole: 99 }, 20)], [6, 8, 30], '处数：跟着设置走，怎么填都不超过 30');
eq([m.marksFor({}, 0), m.marksFor(null, 3)], [3, 9], '处数：设置缺了、段数怪了也不炸');
eq([m.tokensFor(3), m.tokensFor(15), m.tokensFor(99)], [660, 2100, 3900], '处数：划得多，回复要留的长度跟着涨');
var tooMany = Array.from({ length: 40 }, function (_, i) { return '「第' + (i + 10) + '句话在这里」评' + i; }).join('\n');
var longSeg = Array.from({ length: 40 }, function (_, i) { return '第' + (i + 10) + '句话在这里。'; }).join('');
eq([m.parseMarks(tooMany, [longSeg], 0, 0, 15).marks.length, m.parseMarks(tooMany, [longSeg], 0, 0, 99).marks.length], [15, 30], '处数：交多了只收到上限为止');
var rq = { key: 'k', mes: 3, name: '她', title: 't', segs: ['第一段。', '第二段。', '第三段。'], cursor: 2, items: [] };
var reqAll = m.buildRequest('note', rq, { seg: 2, from: 0, max: 7, names: { user: '我', char: '她', companion: '猫猫' } });
var uAll = reqAll.user || (reqAll.messages && reqAll.messages[1] && reqAll.messages[1].content) || JSON.stringify(reqAll);
eq(/挑 4 到 7 处/.test(uAll), true, '处数：这一次要几处，由这一次说了算');
eq([reqAll.min_tokens, m.buildRequest('ask', rq, { seg: 2, names: { user: '我', char: '她', companion: '猫猫' } }).min_tokens], [300 + 7 * 120, undefined], '处数：划线的请求带着「回复至少留多长」，问话的不带');
eq(/第一段。[\s\S]*第二段。[\s\S]*第三段。/.test(uAll), true, '处数：整篇三段都在「刚翻到的这段」里');

/* ---- 原文上的气泡：先收着，点了才开 ---- */
eq(m.defaultSettings().inplace_fold, true, '收着：默认是先收着');
eq([m.inOpen({}, true), m.inOpen({ open: true }, true), m.inOpen({ open: true, shut: true }, true), m.inOpen(null, true)], [false, true, true, false], '收着：先收着的读法里，只看有没有点开过');
eq([m.inOpen({}, false), m.inOpen({ shut: true }, false), m.inOpen({ open: true, shut: true }, false)], [true, false, false], '收着：一划上就摊开的读法里，只看有没有叉掉');
eq([m.hasBubble({ kind: 'note', text: '有话' }), m.hasBubble({ kind: 'hl', text: '' , quote: 'x' }), m.hasBubble({ kind: 'note', text: '', pending: true }), m.hasBubble({ kind: 'note', text: '', error: '没成' }), m.hasBubble({ kind: 'ta', text: '', pending: true }), m.hasBubble({ kind: 'mine', text: '我批的' }), m.hasBubble(null)],
  [true, false, false, false, true, true, false], '收着：只划线没写字的、还在划的、没划成的，都没有气泡可开');

console.log(fails ? ('\n' + fails + ' 项没过') : '\n全部通过');
process.exit(fails ? 1 : 0);
