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
/* 进阶词库：抽象概念、成语、职业、场所、传说人物、节日习俗、网络用语、更接近的物品等，描述起来更难区分（自己写的，和上面不重复） */
const HARD = `嫉妒 羡慕|孤独 寂寞|焦虑 紧张|后悔 遗憾|感动 心动|骄傲 自豪|委屈 难过|佛系 躺平|内卷 加班|暗恋 单恋|初恋 前任|心疼 舍不得|
期待 憧憬|怀旧 想家|面子 尊严|运气 缘分|梦想 理想|承诺 誓言|秘密 隐私|谣言 八卦|偏见 误会|默契 心有灵犀|客套 寒暄|撒娇 卖萌|
吐槽 抱怨|拖延 摸鱼|熬夜 通宵|断舍离 极简|社恐 内向|仪式感 纪念日|安全感 依赖|松弛感 自在|叛逆 青春期|好奇 八卦心|勇气 冲动|自信 自恋|
温柔 善良|固执 坚持|画蛇添足 多此一举|守株待兔 刻舟求剑|亡羊补牢 未雨绸缪|对牛弹琴 鸡同鸭讲|井底之蛙 夜郎自大|掩耳盗铃 此地无银三百两|狐假虎威 仗势欺人|半途而废 虎头蛇尾|一见钟情 日久生情|杞人忧天 庸人自扰|
画饼充饥 望梅止渴|班门弄斧 自不量力|塞翁失马 因祸得福|破釜沉舟 背水一战|三顾茅庐 程门立雪|卧薪尝胆 悬梁刺股|指鹿为马 颠倒黑白|纸上谈兵 闭门造车|入木三分 一针见血|手忙脚乱 七手八脚|朝三暮四 三心二意|雪中送炭 锦上添花|
过河拆桥 卸磨杀驴|抛砖引玉 投石问路|一石二鸟 一箭双雕|保安 门卫|厨师 面点师|演员 替身|编剧 导演|翻译 同声传译|会计 出纳|房产中介 销售|网红 主播|模特 礼仪小姐|
保姆 月嫂|飞行员 空乘|老师 家教|记者 狗仔|图书馆 自习室|电影院 KTV|网吧 电竞馆|寺庙 道观|健身房 瑜伽馆|菜市场 超市|便利店 小卖部|酒吧 夜店|
机场 高铁站|公园 广场|天台 阳台|地下室 车库|露营地 农家乐|洗浴中心 温泉|教堂 婚礼现场|殡仪馆 墓地|哪吒 红孩儿|白娘子 七仙女|嫦娥 织女|诸葛亮 刘伯温|
李白 杜甫|苏轼 王安石|梁山伯 罗密欧|武松 鲁智深|林黛玉 薛宝钗|关羽 张飞|曹操 刘备|秦始皇 汉武帝|武则天 慈禧|包青天 狄仁杰|福尔摩斯 柯南|巫婆 仙女教母|
天使 丘比特|圣诞老人 财神|灶王爷 土地公|月老 红娘|阎王 判官|龙王 河神|孟婆 黑白无常|花木兰 穆桂英|春节 除夕|元宵节 中秋节|清明节 寒食节|端午节 重阳节|
压岁钱 红包|春联 福字|鞭炮 烟花|年夜饭 团圆饭|拜年 串门|相亲 联谊|婚礼 订婚|满月酒 周岁宴|毕业典礼 开学典礼|跨年 守岁|点赞 收藏|弹幕 评论|
表情包 头像|直播 短视频|热搜 头条|拼团 砍价|打卡 签到|种草 安利|追星 应援|剧透 预告|云盘 U盘|蓝牙 WiFi|自拍杆 三脚架|口红 唇釉|
粉底 遮瑕|香水 香薰|围巾 披肩|手套 袖套|旗袍 汉服|西装 中山装|领带 领结|墨镜 近视镜|耳机 助听器|手链 脚链|戒指 耳环|发卡 发箍|
电热毯 暖宝宝|保温杯 暖壶|扫地机器人 吸尘器|加湿器 空气净化器|计算器 算盘|地球仪 地图|望远镜 显微镜|指南针 导航|沙漏 闹钟|蜡烛 灯笼|风筝 气球|陀螺 溜溜球|
魔方 华容道|骰子 签筒|跷跷板 秋千|滑梯 蹦床|皮蛋 咸鸭蛋|腐乳 臭豆腐|榴莲 菠萝蜜|山竹 荔枝|花椒 胡椒|香菜 芹菜|大蒜 洋葱|生姜 沙姜|
蚝油 鱼露|奶酪 黄油|豆腐 千张|粉丝 粉条|年糕 糍粑|驴打滚 艾窝窝|糖葫芦 拔丝苹果|北京烤鸭 盐水鸭|麻婆豆腐 鱼香肉丝|宫保鸡丁 辣子鸡|小龙虾 大闸蟹|生蚝 扇贝|
三文鱼 金枪鱼|鱼翅 燕窝|人参 灵芝|枸杞 红枣|蜂蜜 枫糖浆|泡面 挂面|椰子 牛油果|打哈欠 伸懒腰|打喷嚏 咳嗽|眨眼 抛媚眼|鼓掌 击掌|拥抱 牵手|
鞠躬 作揖|下跪 求婚|握手 碰拳|翻白眼 撇嘴|广场舞 太极拳|遛狗 撸猫|做梦 梦游|装睡 赖床|偷看 偷听|跑步 竞走|蹦极 跳伞|冲浪 滑雪|
钓鱼 捞鱼|划船 漂流|狼 哈士奇|狐狸 黄鼠狼|仓鼠 松鼠|龙猫 兔子|企鹅 鸭子|乌鸦 喜鹊|鹦鹉 八哥|蝴蝶 飞蛾|蜜蜂 马蜂|萤火虫 流星|
蜗牛 乌龟|骆驼 羊驼|斑马 斑马线|熊猫 浣熊|孔雀 凤凰|麒麟 独角兽|龙 蛇|冰雹 雪花|日出 日落|月食 日食|流星 彗星|沙漠 戈壁|
岛 半岛|露水 霜|雾 霾|网球 壁球|排球 躲避球|马拉松 铁人三项|相扑 摔跤|击剑 剑道|射箭 飞镖|高尔夫 门球|呼啦圈 跳皮筋|期末考试 高考|
作业 试卷|学霸 学神|课代表 班长|暑假 寒假|校服 军训服|毕业照 证件照|同桌 室友|社团 学生会|新郎 伴郎|新娘 伴娘|爷爷 外公|姑姑 姨妈|
闺蜜 发小|情敌 前任|房东 物业|邻居 路人|偶像 榜样|粉丝 黑粉|老板 甲方|实习生 新人|星座 生肖|塔罗牌 算命|风水 八字|求签 许愿|
锦鲤 幸运星|彩票 刮刮乐|盲盒 福袋|抓娃娃 扭蛋|密室逃脱 剧本杀|狼人杀 谁是卧底|地铁 轻轨|缆车 摩天轮|热气球 滑翔伞|房车 帐篷|潜水艇 游艇|直升机 无人机|
滑板 平衡车|三轮车 黄包车|二胡 小提琴|古筝 琵琶|笛子 箫|唢呐 喇叭|架子鼓 腰鼓|京剧 川剧变脸|脱口秀 演讲|皮影戏 木偶戏|油画 水彩|书法 篆刻|
剪纸 窗花|刺绣 十字绣|陶艺 泥塑|折纸 纸飞机`;
const split = w => w.replace(/\s*\n\s*/g, '').split('|').map(s => s.trim().split(/\s+/)).filter(p => p.length === 2);
const EASY_N = split(WORDS).length, PAIRS = [...split(WORDS), ...split(HARD)];   // 编号接在原来后面，已玩记录不乱
const DECKS = ['hard', 'easy', 'mix'], deckOf = c => DECKS.includes(c?.deck) ? c.deck : 'hard';
const inDeck = (i, d) => d === 'mix' || (d === 'easy' ? i < EASY_N : i >= EASY_N);

const live = S => S.phase === 'play';
const sideOf = r => r === 'civ' ? 'civ' : 'spy';
function spies(n, c) { return c.spies > 0 ? Math.min(c.spies, Math.floor((n - 1) / 2)) : n <= 6 ? 1 : n <= 9 ? 2 : 3; }
function enter(S) { const used = S.cfg.spyUsed || S.spyUsed || []; PG.enter(S, MAX, { blank: !!S.cfg.blank, fresh: S.cfg.fresh !== false, spies: S.cfg.spies | 0, deck: deckOf(S.cfg) }); S.spyUsed = used; S.note = '4 到 12 人，坐下后裁判点「开始」'; }

function deal(S) {
  const n = S.seats.length; if (n < MIN) return `至少 ${MIN} 个人才能开始（现在 ${n} 人）`;
  const used = new Set(S.spyUsed || []); const dk = deckOf(S.cfg), all = PAIRS.map((_, i) => i).filter(i => inDeck(i, dk)); let pool = all.filter(i => !S.cfg.fresh || !used.has(i));
  if (!pool.length) { S.spyUsed = (S.spyUsed || []).filter(i => !inDeck(i, dk)); pool = all; S.note = '这个词库都玩过一遍了，重新开始'; }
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
    case 'spycfg': if (!X.me || L) return; if (typeof d.blank === 'boolean') S.cfg.blank = d.blank; if (typeof d.fresh === 'boolean') S.cfg.fresh = d.fresh; if (d.spies != null) S.cfg.spies = Math.max(0, Math.min(3, d.spies | 0)); if (DECKS.includes(d.deck)) S.cfg.deck = d.deck; return true;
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
  const base = { cfg: { blank: !!S.cfg.blank, fresh: S.cfg.fresh !== false, spies: S.cfg.spies | 0, deck: deckOf(S.cfg) }, used: (S.spyUsed || []).filter(i => inDeck(i, deckOf(S.cfg))).length, total: PAIRS.filter((_, i) => inDeck(i, deckOf(S.cfg))).length, score: Object.entries(S.match.score || {}).sort((a, b) => b[1] - a[1]).slice(0, 12) };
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
  return [h.mk('p', 'kl2', `4 到 12 人。每人拿到一个词，卧底的词不一样；轮流描述、投票，找出卧底。这个词库共 ${g.total} 组，已玩 ${g.used} 组。`),
    h.row('词库', h.sel([['hard', '进阶（更难）'], ['easy', '普通'], ['mix', '全部混在一起']], c.deck, v => h.ask({ t: 'spycfg', deck: v }), L)),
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
