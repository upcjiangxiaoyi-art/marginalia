// 连接预设：存、切、改、删。跑法：node t-api.js
var m = require('./index.js');
var fails = 0;
function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b)) { fails++; console.log('✗', msg, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); }
  else console.log('✓', msg);
}
function ok(v, msg) { eq(!!v, true, msg); }

var s = m.defaultSettings();
eq([s.api_presets, s.api_preset], [[], ''], '一开始没有预设');
ok(!m.presetDirty(s), '没用预设就谈不上改过没存');

s.api.url = 'https://a.example.com/v1'; s.api.key = 'key-a'; s.api.model = 'model-a';
eq(m.presetNameGuess(s), 'model-a', '起名：先拿模型名');
s.api.model = '';
eq(m.presetNameGuess(s), 'a.example.com', '起名：没填模型就拿地址里的主机名');
s.api.model = 'model-a';

var a = m.presetSave(s, ' 甲线 ');
eq([a.name, a.url, a.key, a.model, s.api_preset === a.id, s.api_presets.length], ['甲线', 'https://a.example.com/v1', 'key-a', 'model-a', true, 1], '存成预设：三格都存下，名字去掉首尾空格，并且当场用上');
ok(!m.presetDirty(s), '刚存完不算改过');

s.api.url = 'https://b.example.com/v1'; s.api.key = 'key-b'; s.api.model = 'model-b';
ok(m.presetDirty(s), '用着甲线时改了三格：算改过没存');
var b = m.presetSave(s, '乙线');
eq([s.api_presets.length, s.api_preset === b.id, a.url], [2, true, 'https://a.example.com/v1'], '另存成新的一套：甲线原样不动');

ok(m.presetApply(s, a.id), '切到甲线');
eq([s.api.url, s.api.key, s.api.model, s.api_preset === a.id], ['https://a.example.com/v1', 'key-a', 'model-a', true], '切过去：三格换成甲线的');
s.api.use_tavern = true;
m.presetApply(s, b.id);
eq([s.api.use_tavern, s.api.model], [false, 'model-b'], '切预设的时候顺手改回用自己的连接');
s.api.max_tokens = 2345;
m.presetApply(s, a.id);
eq(s.api.max_tokens, 2345, '最长回复、温度不跟着预设换');

s.api.model = 'model-a2';
var again = m.presetSave(s, '甲线');
eq([again === a, a.model, s.api_presets.length], [true, 'model-a2', 2], '存成同名的：盖掉那一套，不多出一套');

ok(!m.presetApply(s, 'p-nobody'), '切到不存在的一套：不动');
eq(s.api.model, 'model-a2', '……三格还是原来的');
ok(m.presetApply(s, ''), '切回「不用预设」');
eq([s.api_preset, s.api.model], ['', 'model-a2'], '……三格留着不清空');

m.presetApply(s, b.id);
ok(m.presetDelete(s, b.id), '删掉用着的那一套');
eq([s.api_presets.length, s.api_preset, s.api.model], [1, '', 'model-b'], '……用着的标记清掉，三格里的字还留着');
ok(!m.presetDelete(s, b.id), '再删一次：没有这一套了');
eq(m.presetSave(s, '一个特别特别特别特别特别特别特别特别长的名字啊啊啊').name.length <= 24, true, '名字太长就截短');

// ---- 模型单子里按字筛 ----
var ids = ['claude-opus-4', 'claude-sonnet-4-thinking', 'gpt-4o', 'GPT-4o-mini', 'gemini-2.5-pro'];
eq(m.filterModels(ids, ''), ids, '筛模型：什么都没打，全列出来');
eq(m.filterModels(ids, 'gpt'), ['gpt-4o', 'GPT-4o-mini'], '筛模型：不分大小写');
eq(m.filterModels(ids, 'claude think'), ['claude-sonnet-4-thinking'], '筛模型：空格隔开的几截都得有');
eq(m.filterModels(ids, 'gpt-4o'), ids, '筛模型：格子里是刚选好的完整名字，点开还是看到全部');
eq(m.filterModels(ids, '没有的'), [], '筛模型：没有符合的');
eq(m.filterModels(null, 'x'), [], '筛模型：单子还没拉到');

console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过');
process.exit(fails ? 1 : 0);
