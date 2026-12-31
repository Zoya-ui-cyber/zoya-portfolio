/* 谁是卧底：大部分人拿到同一个词，卧底拿到相近的另一个词（可选一个白板没有词）。
   轮流用一句话描述自己的词，然后投票，票最多的出局。卧底全部出局平民赢；卧底方人数追平平民，或只剩 3 人还有卧底，卧底方赢。
   同一个房间玩过的词默认不再出（记在裁判这一桌的状态里） */
window.SPY = (() => {
'use strict';
const MIN = 4, MAX = 12;
const ACTS = ['sit', 'stand', 'kick', 'deal', 'end', 'said', 'skip', 'vote', 'tally', 'spycfg', 'reword'];
/* 词库：自己写的常见词，每组两个意思接近但不同 */
const WORDS = `牛奶 豆浆|饺子 馄饨|包子 馒头|汤圆 元宵|面条 米线|火锅 麻辣烫|烧烤 铁板烧|披萨 汉堡|薯条 薯片|可乐 雪碧|咖啡 奶茶|绿茶 红茶|啤酒 白酒|蛋糕 面包|月饼 粽子|冰淇淋 雪糕|巧克力 糖果|西瓜 哈密瓜|橙子 橘子|苹果 梨|草莓 樱桃|香蕉 芒果|葡萄 提子|柠檬 青柠|土豆 红薯|番茄 草莓|黄瓜 丝瓜|白菜 生菜|鸡蛋 鸭蛋|酱油 醋|
盐 糖|筷子 勺子|碗 盘子|杯子 水壶|冰箱 空调|洗衣机 洗碗机|电饭锅 高压锅|微波炉 烤箱|吹风机 卷发棒|牙刷 牙膏|毛巾 浴巾|枕头 抱枕|被子 毯子|沙发 椅子|床 沙发床|窗帘 门帘|台灯 落地灯|镜子 玻璃|钥匙 门卡|雨伞 雨衣|
手机 平板|电脑 笔记本|耳机 音箱|键盘 鼠标|充电宝 充电器|相机 摄像机|电视 投影仪|手表 手环|眼镜 墨镜|口罩 围巾|帽子 头盔|手套 袜子|拖鞋 凉鞋|运动鞋 皮鞋|裙子 裤子|衬衫 T恤|外套 风衣|羽绒服 棉袄|背包 行李箱|钱包 卡包|
口红 唇膏|香水 花露水|面膜 眼罩|洗发水 沐浴露|梳子 发卡|戒指 手镯|项链 耳环|铅笔 圆珠笔|橡皮 修正带|尺子 圆规|课本 笔记本|书包 文具盒|黑板 白板|作业 考试|老师 教授|同学 同桌|校长 班主任|图书馆 书店|教室 会议室|操场 体育馆|
医生 护士|警察 保安|厨师 服务员|司机 快递员|演员 歌手|画家 设计师|作家 编剧|律师 法官|程序员 产品经理|主持人 播音员|老板 经理|记者 摄影师|消防员 救生员|飞行员 空姐|理发师 化妆师|魔术师 杂技演员|农民 渔民|科学家 发明家|导游 领队|外卖员 快递员|
猫 狗|老虎 狮子|狼 狐狸|兔子 仓鼠|熊猫 考拉|大象 河马|长颈鹿 斑马|猴子 猩猩|马 驴|牛 羊|鸡 鸭|鸽子 麻雀|老鹰 猫头鹰|企鹅 海豹|海豚 鲸鱼|鲨鱼 鳄鱼|金鱼 锦鲤|乌龟 甲鱼|蝴蝶 蜜蜂|蚊子 苍蝇|
蚂蚁 蟑螂|蜘蛛 蝎子|青蛙 蟾蜍|蛇 蜥蜴|恐龙 龙|玫瑰 月季|向日葵 菊花|荷花 莲花|竹子 甘蔗|松树 柏树|仙人掌 多肉|草地 草原|森林 树林|山 丘陵|河 湖|海 洋|沙滩 沙漠|瀑布 喷泉|雪 冰|雨 雾|
太阳 月亮|星星 流星|彩虹 极光|台风 龙卷风|地震 海啸|春天 秋天|夏天 冬天|早上 中午|白天 晚上|周末 假期|生日 纪念日|春节 元旦|中秋节 端午节|情人节 七夕|圣诞节 万圣节|婚礼 葬礼|派对 聚会|约会 相亲|旅游 出差|露营 野餐|
飞机 火箭|火车 高铁|地铁 公交|出租车 网约车|自行车 电动车|摩托车 电瓶车|轮船 游艇|汽车 卡车|救护车 消防车|直升机 热气球|机场 火车站|加油站 充电站|红绿灯 斑马线|高速公路 立交桥|停车场 车库|地图 导航|护照 身份证|签证 机票|酒店 民宿|景点 公园|
医院 诊所|银行 ATM|超市 便利店|商场 步行街|电影院 剧院|游乐园 动物园|博物馆 美术馆|健身房 游泳馆|咖啡馆 茶馆|酒吧 KTV|餐厅 食堂|厨房 餐厅|卧室 客厅|阳台 院子|楼梯 电梯|学校 幼儿园|公司 工厂|办公室 工位|宿舍 公寓|别墅 城堡|
足球 篮球|乒乓球 羽毛球|网球 排球|游泳 潜水|跑步 散步|爬山 攀岩|滑雪 滑冰|瑜伽 普拉提|拳击 跆拳道|象棋 围棋|扑克 麻将|跳绳 踢毽子|冲浪 滑板|保龄球 台球|马拉松 长跑|奥运会 世界杯|裁判 教练|冠军 亚军|金牌 奖杯|啦啦队 粉丝|
钢琴 电子琴|吉他 尤克里里|小提琴 大提琴|鼓 锣|笛子 萧|唱歌 跳舞|演唱会 音乐节|电影 电视剧|动画片 漫画|综艺 真人秀|小说 散文|诗 歌词|相声 小品|魔术 杂技|京剧 越剧|拍照 自拍|直播 录播|游戏 电竞|微信 QQ|朋友圈 微博|
快递 外卖|红包 转账|信用卡 花呗|密码 验证码|二维码 条形码|淘宝 京东|视频 照片|网购 代购|闹钟 手表|日历 台历|蜡烛 灯泡|打火机 火柴|胶水 胶带|剪刀 刀|锤子 扳手|梯子 凳子|垃圾桶 垃圾袋|扫帚 拖把|肥皂 洗手液|纸巾 湿巾|
感冒 发烧|头疼 牙疼|打针 吃药|近视 老花|失眠 熬夜|减肥 健身|午睡 打盹|做梦 发呆|哭 笑|生气 吃醋|开心 兴奋|害怕 紧张|害羞 尴尬|无聊 发呆|聪明 机智|勇敢 胆大|懒 拖延|浪漫 温柔|小气 节约|大方 慷慨|
孙悟空 猪八戒|唐僧 沙僧|白雪公主 灰姑娘|美人鱼 公主|超人 蝙蝠侠|奥特曼 怪兽|圣诞老人 雪人|天使 仙女|吸血鬼 僵尸|外星人 机器人|魔法 法术|宝藏 金币|侦探 警察|海盗 强盗|国王 皇帝|王子 骑士|巫婆 女巫|鬼 幽灵|神仙 菩萨|忍者 武士`;
const PAIRS = WORDS.replace(/\s*\n\s*/g, '').split('|').map(s => s.trim().split(/\s+/)).filter(p => p.length === 2);

const live = S => S.phase === 'play';
const sideOf = r => r === 'civ' ? 'civ' : 'spy';
function spies(n, c) { return c.spies > 0 ? Math.min(c.spies, Math.floor((n - 1) / 2)) : n <= 6 ? 1 : n <= 9 ? 2 : 3; }
function enter(S) { const used = S.cfg.spyUsed || S.spyUsed || []; PG.enter(S, MAX, { blank: !!S.cfg.blank, fresh: S.cfg.fresh !== false, spies: S.cfg.spies | 0 }); S.spyUsed = used; S.note = '4 到 12 人，坐下后裁判点「开始」'; }

function deal(S) {
  const n = S.seats.length; if (n < MIN) return `至少 ${MIN} 个人才能开始（现在 ${n} 人）`;
  const used = new Set(S.spyUsed || []); let pool = PAIRS.map((_, i) => i).filter(i => !S.cfg.fresh || !used.has(i));
  if (!pool.length) { S.spyUsed = []; pool = PAIRS.map((_, i) => i); S.note = '词都玩过一遍了，重新开始'; }
  const pi = pool[PG.rnd(pool.length)], pair = PG.rnd(2) ? PAIRS[pi] : [PAIRS[pi][1], PAIRS[pi][0]];
  S.spyUsed = [...(S.spyUsed || []).filter(i => i !== pi), pi];
  const ids = PG.shuffle(S.seats.map(x => x.id)), k = spies(n, S.cfg), roles = {};
  ids.forEach((id, i) => { roles[id] = i < k ? 'spy' : i === k && S.cfg.blank && n >= 6 ? 'blank' : 'civ'; });
  const start = PG.rnd(n);
  S.g = { ph: 'desc', round: 1, words: pair, roles, alive: S.seats.map(x => x.id), order: [], cur: 0, votes: {}, out: [], last: null, tie: null, win: null };
  S.g.order = order(S, start); S.gid = crypto.randomUUID().slice(0, 8); S.phase = 'play'; S.hist = [];
  S.note = `第 1 轮，从${name(S, S.g.order[0])}开始描述`;
}
const name = (S, id) => S.seats.find(x => x.id === id)?.name || '有人';
/* 本轮发言顺序：从 start 号座位起，活着的人按座位顺序 */
function order(S, start) { const n = S.seats.length, out = []; for (let k = 0; k < n; k++) { const x = S.seats[(start + k) % n]; if (x && S.g.alive.includes(x.id)) out.push(x.id); } return out; }
function nextSpeaker(S) {
  const g = S.g; g.cur++;
  if (g.cur < g.order.length) { S.note = `轮到${name(S, g.order[g.cur])}描述`; return; }
  g.ph = 'vote'; g.votes = {}; S.note = g.tie ? `平票，在${g.tie.map(id => name(S, id)).join('、')}之间再投一次` : '描述完了，投票选出你觉得是卧底的人';
}
function result(S) {
  const g = S.g, a = g.alive, spyN = a.filter(id => sideOf(g.roles[id]) === 'spy').length, civN = a.length - spyN;
  if (!spyN) return 'civ'; if (spyN >= civN || (a.length <= 3 && spyN)) return 'spy'; return null;
}
function finish(S, win) {
  const g = S.g; g.ph = 'end'; g.win = win; S.phase = 'over'; S.turn = -1;
  const sc = S.match.score; S.seats.forEach(x => { if (sideOf(g.roles[x.id]) === win) sc[x.name] = (sc[x.name] || 0) + 1; });
  window.KING?.add(S, [S.seats.filter(x => sideOf(g.roles[x.id]) === win).map(x => x.name)]);   // 今晚游戏之王
  S.note = g.last?.out ? `最后出局的是${name(S, g.last.out)}（${RN[g.last.role]}）` : '';
}
/* 计票：最多票的出局；并列就在并列的人里再投一次，还并列就这一轮没人出局 */
function count(S) {
  const g = S.g, { n, top } = PG.tally(g.votes); g.last = { n, out: null, role: null };
  if (top.length === 1) {
    const id = top[0]; g.alive = g.alive.filter(x => x !== id); g.out.push(id); g.last.out = id; g.last.role = g.roles[id]; g.tie = null;
    const w = result(S); if (w) return finish(S, w);
    S.note = `${name(S, id)}出局，${g.roles[id] === 'civ' ? '是平民' : g.roles[id] === 'blank' ? '是白板' : '是卧底'}。游戏继续`;
  } else if (top.length > 1 && !g.tie) { g.tie = top; g.ph = 'desc'; g.order = top.slice(); g.cur = 0; S.note = `${top.map(id => name(S, id)).join('、')}平票，请他们再描述一次`; return; }
  else { g.tie = null; S.note = top.length ? '又平票了，这一轮没人出局' : '没人投票，这一轮没人出局'; }
  g.round++; g.ph = 'desc'; const first = S.seats.findIndex(x => x.id === g.order[0]); g.order = order(S, (first + 1 + S.seats.length) % S.seats.length); g.cur = 0;
  S.note += `。第 ${g.round} 轮，从${name(S, g.order[0])}开始`;
}
function act(S, d, X) {
  const from = X.from, s = PG.at(S, from), g = S.g, L = live(S);
  switch (d.t) {
    case 'sit': return PG.sit(S, d, X, MAX, L, (a, b) => rename(S, a, b));
    case 'stand': case 'kick': {
      const k = d.t === 'stand' ? s : d.s | 0; if (k < 0 || (d.t === 'kick' && !X.me)) return; const x = PG.leave(S, k); if (!x) return;
      if (L && g.alive.includes(x.id)) { g.alive = g.alive.filter(id => id !== x.id); g.order = g.order.filter((id, i) => id !== x.id || (i < g.cur && (g.cur--, false))); delete g.votes[x.id]; S.note = `${x.name}离开了`; const w = result(S); if (w) finish(S, w); else if (g.ph === 'desc' && g.cur >= g.order.length) nextSpeaker(S); }
      return true;
    }
    case 'deal': if (!X.me) return; { const m = deal(S); return m || true; }
    case 'end': if (!X.me) return; Object.assign(S, { phase: 'seat', g: null, note: '这一局取消了' }); return true;
    case 'spycfg': if (!X.me || L) return; if (typeof d.blank === 'boolean') S.cfg.blank = d.blank; if (typeof d.fresh === 'boolean') S.cfg.fresh = d.fresh; if (d.spies != null) S.cfg.spies = Math.max(0, Math.min(3, d.spies | 0)); return true;
    case 'reword': if (!X.me) return; S.spyUsed = []; S.note = '玩过的词清空了'; return true;
    case 'said': if (!L || g.ph !== 'desc' || g.order[g.cur] !== from) return; nextSpeaker(S); return true;
    case 'skip': if (!L || !X.me || g.ph !== 'desc') return; nextSpeaker(S); return true;   // 裁判：跳过离线或卡住的人
    case 'vote': {
      if (!L || g.ph !== 'vote' || !g.alive.includes(from)) return; const t = String(d.to || '');
      if (g.tie ? g.tie.includes(from) : false) return '平票的人这次不投票';
      if (t && (t === from || !g.alive.includes(t) || (g.tie && !g.tie.includes(t)))) return '不能投这个人';
      g.votes[from] = t || null; const voters = g.alive.filter(id => !(g.tie && g.tie.includes(id)));
      if (voters.every(id => id in g.votes)) count(S); return true;
    }
    case 'tally': if (!L || !X.me || g.ph !== 'vote') return; count(S); return true;   // 裁判：有人迟迟不投，直接计票
  }
}
function rename(S, a, b) { const g = S.g; if (!g) return; const r = x => x === a ? b : x; g.alive = g.alive.map(r); g.order = g.order.map(r); g.out = g.out.map(r); if (g.tie) g.tie = g.tie.map(r); if (a in g.roles) { g.roles[b] = g.roles[a]; delete g.roles[a]; } const v = {}; Object.entries(g.votes).forEach(([k, t]) => { v[r(k)] = t && r(t); }); g.votes = v; }
function view(S, you) {
  const g = S.g, me = S.seats[you]?.id, idx = id => S.seats.findIndex(x => x.id === id);
  const base = { cfg: { blank: !!S.cfg.blank, fresh: S.cfg.fresh !== false, spies: S.cfg.spies | 0 }, used: (S.spyUsed || []).length, total: PAIRS.length, score: Object.entries(S.match.score || {}).sort((a, b) => b[1] - a[1]).slice(0, 12) };
  if (!g) return base;
  const end = g.ph === 'end', role = me && g.roles[me];
  return { ...base, ph: g.ph, round: g.round, word: role ? (role === 'blank' ? '' : role === 'spy' ? g.words[1] : g.words[0]) : null, blank: role === 'blank',
    alive: g.alive.map(idx), out: g.out.map(idx), speaker: g.ph === 'desc' ? idx(g.order[g.cur]) : -1, left: g.ph === 'desc' ? g.order.slice(g.cur + 1).map(idx) : [],
    tie: g.tie ? g.tie.map(idx) : null, voted: g.ph === 'vote' ? Object.keys(g.votes).map(idx) : [], myVote: me && g.votes[me] !== undefined ? idx(g.votes[me]) : null,
    last: g.last && { out: g.last.out ? idx(g.last.out) : -1, role: g.last.role, n: Object.fromEntries(Object.entries(g.last.n).map(([k, v]) => [idx(k), v])) },
    roles: end ? Object.fromEntries(S.seats.map((x, i) => [i, g.roles[x.id] || null])) : g.last?.out ? { [idx(g.last.out)]: g.last.role } : {}, outRoles: Object.fromEntries(g.out.map(id => [idx(id), g.roles[id]])),
    words: end ? g.words : null, win: g.win };
}

/* ================= 画面 ================= */
const RN = { civ: '平民', spy: '卧底', blank: '白板' };
function center(V, h) {
  const g = V.g, box = h.mk('div', 'pgc'); if (!g.ph) return box;
  if (g.ph === 'desc') box.append(h.mk('p', 'pgbig', g.speaker === V.you ? '轮到你描述了' : `${h.nm(g.speaker)} 正在描述`), h.mk('p', 'pgsub', g.tie ? '平票的人再描述一次' : `第 ${g.round} 轮 · 用一句话说说你的词，别说出词本身`));
  else if (g.ph === 'vote') box.append(h.mk('p', 'pgbig', '投票'), h.mk('p', 'pgsub', `已投 ${g.voted.length} 人${V.you >= 0 && g.alive.includes(V.you) ? ' · 点头像投给你怀疑的人' : ''}`));
  else if (g.ph === 'end') {
    box.append(h.mk('p', 'pgbig ' + (g.win === 'civ' ? 'good' : 'bad'), g.win === 'civ' ? '平民赢了' : '卧底赢了'));
    const w = h.mk('div', 'pgwords'); w.append(h.mk('span', 'pgw civ', `平民：${g.words[0]}`), h.mk('span', 'pgw spy', `卧底：${g.words[1]}`)); box.append(w);
  }
  if (g.last && g.last.out >= 0 && g.ph !== 'end') box.append(h.mk('p', 'pgsub', `上一轮：${h.nm(g.last.out)}出局（${RN[g.last.role]}）`));
  return box;
}
function panel(V, h) {
  const g = V.g, w = h.mk('div', 'pgcard spy');
  if (!g.ph) { w.append(h.mk('p', 'pgsub', V.you >= 0 ? '等裁判开始，开始后这里会显示你的词' : '点座位旁边的 + 坐下')); return w; }
  if (V.you < 0 || g.word == null) { w.append(h.mk('p', 'pgsub', '你在旁观')); return w; }
  const hide = h.state.hide; const word = h.mk('button', 'pgword' + (hide ? ' hid' : ''), hide ? '点一下看词' : g.blank ? '你是白板，没有词' : g.word); word.type = 'button';
  word.title = '点一下遮住 / 显示，防止别人看到你的屏幕'; word.onclick = e => { e.stopPropagation(); h.state.hide = !hide; h.redraw(); };
  w.append(h.mk('span', 'pgl', '你的词'), word);
  if (!g.alive.includes(V.you) && g.ph !== 'end') w.append(h.mk('p', 'pgsub', '你已出局，可以继续看'));
  if (g.ph === 'end') w.append(h.mk('p', 'pgsub', `你是${RN[g.roles[V.you]] || '平民'}`));
  return w;
}
function actions(V, h) {
  const g = V.g, out = []; if (!g.ph || g.ph === 'end') return out;
  if (g.ph === 'desc') {
    if (g.speaker === V.you) out.push(h.mk('span', 'kwhat', '说完就点'), h.B('说完了', () => h.ask({ t: 'said' }), 'primary'));
    if (h.ref && g.speaker !== V.you) out.push(h.B('跳过这个人', () => h.ask({ t: 'skip' }), 'ghost'));
  } else if (g.ph === 'vote') {
    const can = V.you >= 0 && g.alive.includes(V.you) && !(g.tie && g.tie.includes(V.you));
    if (can) out.push(h.mk('span', 'kwhat', g.myVote != null ? (g.myVote >= 0 ? `已投给 ${h.nm(g.myVote)}，可以改` : '已弃权') : '点一个人的头像投票'), h.B('弃权', () => h.ask({ t: 'vote', to: '' }), 'ghost'));
    if (h.ref) out.push(h.B('现在计票', () => h.ask({ t: 'tally' }), 'ghost'));
  }
  return out;
}
/* 座位上的标签和点击（投票） */
function seat(V, s) {
  const g = V.g; if (!g.ph) return null;
  const r = { tag: null, cls: '', click: null };
  if (g.outRoles[s]) { r.tag = `出局·${RN[g.outRoles[s]]}`; r.cls = 'pgout'; }
  else if (g.ph === 'end') r.tag = RN[g.roles[s]] || '';
  else if (g.ph === 'desc' && g.speaker === s) { r.tag = '描述中'; r.cls = 'pgnow'; }
  else if (g.ph === 'vote') {
    if (g.voted.includes(s)) r.tag = '已投';
    const can = V.you >= 0 && g.alive.includes(V.you) && !(g.tie && g.tie.includes(V.you)) && s !== V.you && g.alive.includes(s) && (!g.tie || g.tie.includes(s));
    if (can) { r.click = { t: 'vote', s }; if (g.myVote === s) r.cls = 'pgpick'; }
  }
  if (g.last && g.ph !== 'end' && g.last.n[s] && g.ph !== 'vote') r.votes = g.last.n[s];
  return r;
}
const stage = V => V.g?.ph === 'desc' ? V.g.speaker : -1;
const turnMsg = V => { const g = V.g; if (!g?.ph || V.you < 0) return ''; if (g.ph === 'desc' && g.speaker === V.you) return '轮到你描述了'; if (g.ph === 'vote' && g.alive.includes(V.you) && !(g.tie && g.tie.includes(V.you)) && !g.voted.includes(V.you)) return '该投票了'; return ''; };
function cfgUI(V, h) {
  const g = V.g, L = V.phase === 'play', c = g.cfg;
  return [h.mk('p', 'kl2', `4 到 12 人。每人拿到一个词，卧底的词不一样；轮流描述、投票，找出卧底。词库共 ${g.total} 组，已玩 ${g.used} 组。`),
    h.row('卧底', h.sel([[0, '按人数自动'], [1, '1 个'], [2, '2 个'], [3, '3 个']], c.spies, v => h.ask({ t: 'spycfg', spies: +v }), L)),
    h.row('', h.check(c.blank, '6 人以上加一个白板（没有词）', v => h.ask({ t: 'spycfg', blank: v }), L)),
    h.row('', h.check(c.fresh, '玩过的词不再出', v => h.ask({ t: 'spycfg', fresh: v }), L)),
    ...(g.used ? [h.row('', h.B(`清空已玩的词（${g.used} 组）`, () => h.ask({ t: 'reword' }), 'ghost'))] : [])];
}
const RULES = [
  { h: '怎么玩', p: ['大家拿到同一个词，只有卧底拿到一个相近的词（比如平民是「饺子」，卧底是「馄饨」）。你不知道自己是不是卧底。', '开了白板的话，有一个人没有词，要靠听别人描述混过去。'] },
  { h: '每一轮', p: ['按顺序每人用一句话描述自己的词，不能直接说出词，也不能太明显。说完点「说完了」。', '都说完后投票，票最多的人出局，并公布身份。平票的人再描述一次、再投一次，还平票这一轮就没人出局。'] },
  { h: '谁赢', p: ['卧底全部出局：平民赢。', '卧底（加白板）人数追平平民，或者只剩 3 个人里还有卧底：卧底赢。'] },
  { h: '小提示', p: ['点自己的词可以遮住，防止别人看到屏幕。', '派对模式下，正在描述的人画面会变清楚。'] },
];
return { MIN, MAX, ACTS, PAIRS, title: '谁是卧底', enter, act, rename, view, center, panel, actions, seat, stage, turnMsg, cfgUI, RULES, startLabel: '开始', minText: `至少 ${MIN} 人` };
})();
