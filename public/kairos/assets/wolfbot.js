/* 狼人杀机器人：只用自己这个座位看得到的东西（自己的身份、狼队友、查验结果、公开的死讯和投票、大家的发言要点），不偷看别人身份。
   好人说真话但会怀疑错；狼人会装好人、带节奏、有时悍跳预言家报假查验。每个机器人有自己的性格（激进 / 稳 / 爱跟风），说话带点挑衅 */
window.WOLFBOT = (() => {
'use strict';
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const R = s => (hash(s) % 10007) / 10007;   // 同一个 key 永远同一个随机数：机器人前后说法一致
const USED = [], PEND = [];   // 最近说过的句子（全桌共用），说出口才记下，挑句子时先跳过
const pickOf = (a, s) => { const h = hash(s), n = a.length; if (!a.some(t => /[\u4e00-\u9fa5]/.test(t))) return a[h % n]; for (let j = 0; j < n; j++) { const t = a[(h + j) % n]; if (!USED.includes(t)) { PEND.push(t); return t; } } return a[h % n]; };
const used = () => { USED.push(...PEND); PEND.length = 0; if (USED.length > 80) USED.splice(0, USED.length - 80); };
const ACC = ['{X}，你那段话我越听越不对劲，今天我先踩你。', '我直说了，{X}像狼，别洗了。', '{X}你刚才心虚什么？这票我投你。', '{X}这发言，狼味都飘到我这儿了。', '别的我不管，今天先出{X}。', '{X}，装得挺像啊，可惜骗不了我。', '{X}，你绕了半天一句有用的都没有，这是在拖时间吧？', '{X}的发言太圆了，圆得不像好人。', '我盯{X}一整轮了，越看越像狼。', '{X}，你这表情包一样的发言，我给你打个狼坑。', '{X}说话一直在跟风，自己的判断呢？', '{X}，你刚才那句“我再听听”，听了一晚上了吧？', '今天要是不出{X}，明天哭的就是我们。', '{X}，你划水划得太明显了，狼才这么怕说错话。', '{X}的票型我记着呢，今天给你个说法。', '{X}，你一直在保人，保的都是谁你自己清楚。', '我把话放这儿：{X}是狼，错了我认。', '{X}这波发言，像是背好的稿子。', '{X}，你别急着撇清，越撇越黑。', '好人不会像{X}这样东拉西扯。', '{X}踩人从来不给理由，这很狼。', '{X}，你刚才是不是在偷偷观察大家反应？', '{X}，我盯你一晚上了，今天就你。', '票我先挂{X}身上，有本事你翻盘。', '{X}给我的感觉就是狼，别问，问就是直觉。', '{X}，你那段话漏洞太多，我一个个给你数。', '我不绕弯子，今天出{X}。', '{X}这个位置太舒服了，舒服得像狼。', '{X}，你别装无辜，我看你最可疑。', '狼坑我先放{X}一个，跑不了。', '{X}你笑什么？心里有鬼吧。', '我赌一把，{X}是狼，错了我认。', '{X}，昨晚你睡得挺香啊，狼都这样。', '{X}立场一直飘，我信不过。', '今天这票不投{X}我睡不着。', '{X}，你越安静我越怀疑。', '{X}说得太圆了，好人哪有这么圆。', '把{X}推出去，晚上就知道我对不对。', '我点{X}，理由很简单：太像狼了。', '{X}，别躲在后面，我看见你了。'];
const FOL = ['我跟{Y}，{X}有问题。', '{Y}说得在理，{X}确实可疑。', '{Y}这一手我站了，{X}出局。', '{Y}的查杀我认，{X}今天必须走。', '预言家都发话了，{X}还想怎么解释？', '我站{Y}的边，{X}这票没跑了。', '{Y}起跳的姿势很真，{X}你自己出来吧。', '跟着{Y}走，先把{X}推了再说。', '{Y}点{X}，我觉得没毛病。', '跟{Y}走，今天{X}出局。', '{Y}这个判断我服，{X}投了。', '我本来也怀疑{X}，{Y}一说我更确定了。', '{X}这票我跟{Y}。', '{Y}踩{X}踩得有理有据，我站队。', '{Y}带的方向对，{X}先出。', '我和{Y}一个想法，{X}有鬼。'];
const TRU = ['{Y}我暂时信，别乱踩好人。', '{Y}应该是好人，我保一手。', '{Y}不像狼，大家别带偏了。', '{Y}的发言很真诚，我觉得是好人。', '谁踩{Y}我就看谁，{Y}我信。', '{Y}这轮说得有逻辑，先放一放。', '{Y}要是狼，我把头像吃了。', '{Y}别慌，我站你这边。', '{Y}给我的感觉挺正，先放一放。', '{Y}我愿意信一轮。', '别动{Y}，好人打好人狼最开心。', '{Y}的状态像好人，今天不出他。', '{Y}我先不怀疑，留着看后面。', '{Y}如果是狼，那他演技也太好了。', '{Y}站边一直很稳，我信。', '{Y}我暂时划进好人堆。'];
const IDLE = ['信息太少了，我先听听后面的。', '目前看不出来，谁跳出来我就盯谁。', '我先划个水，后面的发言给我精彩点。', '一个个都挺能装啊，我再看一轮。', '这轮没什么抓手，我先过。', '我手里没信息，不乱踩，听预言家的。', '大家说得都差不多，狼藏得挺深啊。', '我先不站边，等票型出来再说。', '场面有点乱，我先观察，别逼我开口。', '我是来抓狼的，不是来凑字数的，先过。', '后面的兄弟别划水了，有话直说。', '狼人今晚肯定在偷笑，我先记下几个名字。', '我手里没东西，先看看风向。', '现在说谁都是瞎猜，我等投票再说。', '今天信息不够，我先不乱踩。', '我是听的那个，你们先吵。', '嗯……我再观察观察。', '我暂时没有怀疑对象，后面的人加油。', '我就说一句：狼别太嚣张。', '我先挂机听，等有人跳身份。', '我没看出谁特别像狼，大家多说点。', '今天我不带节奏，跟着好人走。', '我心里有个人选，但先不说。', '这一轮我先保守一点。', '场面有点乱，我先理一理。', '我谁也不站，看谁先露馅。'];
const SELF = ['我是好人。', '我就一个平民。', '我身份不方便说，反正是好人。', '', '我好人，牌不大，但眼睛亮。', '我是闭眼玩家，靠发言抓狼。', '我身份不报，报了今晚就没了。', '我是一张小牌，大家别刀我啊。', '我是好人，这一点不用怀疑。', '我好人，别往我身上泼水。', '闭眼玩家一枚，好人。', '我身份一般，但绝对是好人。', '反正我是好人，信不信由你们。', '我站好人这边，从头到尾。', '好人一个，没什么好藏的。', '我好人，就是牌小了点。', '我这边是好人，没什么可说的。', '好人牌，不跳，不演。', '我是好人，晚上啥也不知道。', '我就是来找狼的普通人。', '我好人，今天谁像狼我投谁。', '我身份不大，但心是向着好人的。', '好人报到，眼睛睁着呢。', '我是好人，狼别想拉我下水。', '普通好人一个，靠耳朵抓狼。'];
const HUNT = ['我身份很硬，谁踩我谁小心。', '想出我？先想想后果。', '出我可以，我带一个走。', '我这张牌，你们最好别碰。', '真把我票出去，有人要陪我。', '动我之前先想清楚。', '我这张牌出了你们会心疼的。', '谁投我，我记住谁。', '我劝狼别碰我。', '我出局不会一个人走。', '票往我身上投？那就看谁倒霉。', '我不怕被投，怕的是你们。'];
const SAFE = ['昨晚平安夜，狼别得意得太早。', '平安夜？守卫或女巫干得漂亮。', '平安夜了，狼今天肯定憋着坏。', '没人死是好事，但狼还在我们中间。', '平安夜，好人运气不错。', '没死人，说明有人在晚上干了活。', '平安夜也别松懈，狼还在。', '狼刀落空了？那今天更要好好找。', '昨晚风平浪静，狼今天会更急。', '平安夜，我更想知道狼刀了谁。', '没人倒下，好兆头，但别大意。', '平安夜，守卫女巫辛苦了。', '平安夜？狼今晚失手了。', '平安夜，有人救了人，也有人在装。', '没人死，但我不信狼会一直失手。', '平安夜，今天好人有时间慢慢找。'];
const REME = ['{H}你踩我？我是好人，你这么急着出我，我反而要盯着你。', '{H}，你这话说得太快了吧，我看你才心虚。', '{H}别乱带节奏，踩我对你有什么好处？', '{H}，你点我总得给个理由吧？', '{H}，我哪句话不对你说出来，别空口踩人。', '{H}你这是要拿我挡刀吗？', '{H}，你敢踩我，下一轮我就盯死你。', '{H}，好人不会一上来就踩人，你自己品。', '{H}，你点我？那我也要点你了。', '{H}，踩我你得给个说法。', '{H}你冲我来，我倒想看看你是什么身份。', '我是好人，{H}，你踩错人了。', '{H}，你这么着急出我，是想替狼分票吗？', '{H}，我记住你了，今天我投你。', '好嘛{H}，你踩我，那我们俩今天只能留一个。', '{H}，换个人踩吧，我真不是狼。'];
const RMATE = ['{H}踩{X}我不太认，{X}发言挺正的。', '{H}，{X}哪里像狼了？你说清楚。', '{H}，你踩{X}理由太牵强了。', '{X}我听着是好人，{H}别带偏大家。', '{H}一直针对{X}，我反而觉得{H}有问题。', '{H}，{X}我觉得挺好的，你别乱带。', '{X}有什么问题？{H}你说具体点。', '{H}，我不同意出{X}。', '{H}，出{X}之前先想想会不会出错。', '我站{X}这边，{H}你再看看。', '{H}，{X}没那么像狼吧。', '{X}被你一说就成狼了？{H}太武断了。'];
const RAGREE_W = ['{H}说得有道理，{X}确实不对劲。', '我同意{H}，{X}今天先出。', '{H}看得准，{X}我也觉得是狼。', '{H}这个点抓得好，{X}解释不清。', '{H}这么说，{X}确实危险了。', '{H}，你说的我也想过，{X}可以出。', '{X}嘛，{H}点得对。', '我跟{H}，{X}这票我投。', '{H}眼光不错，{X}有点问题。', '{H}，那就{X}吧，我没意见。', '{X}我也不放心，{H}说得对。', '同意{H}，今天先出{X}看看。'];
const RAGREE = ['我同意{H}，{X}确实有问题。', '{H}说到点子上了，{X}我也觉得不对。', '跟{H}，{X}这票我投。', '{H}这一刀切得准，{X}你解释一下？', '{H}和我想的一样，{X}可疑。', '{H}说{X}有问题，我投赞成票。', '{H}和我想到一块了，{X}可疑。', '{H}这么一说，{X}我也觉得要出。', '{H}说得对，{X}这票我投。', '我站{H}，{X}今天先出。', '{H}找得准，我也盯着{X}。', '{H}，你说的{X}我同意，就他了。', '{H}的思路我认，{X}有狼味。', '听{H}的，{X}先出局。'];
const RNO = ['{H}踩{X}我不认同，{X}我看是好人。', '{H}，{X}没什么问题吧，你是不是看错了？', '{H}，{X}的发言我觉得挺好人的。', '别急着出{X}，{H}的理由不够。', '{H}，你踩{X}之前先想想谁会笑。', '{H}，{X}我看着挺好人的，你别急。', '{H}，我觉得{X}不是狼。', '{H}，出{X}我不同意，太冒险了。', '{X}我保一下，{H}你换个人看看。', '{H}，{X}要是好人，这票就白给了。', '{H}，我和你看法不一样，{X}挺正的。', '{H}，{X}我暂时信，你再想想。'];
const RHMM = ['{H}说{X}有问题，我先记下，听听{X}怎么解释。', '{H}踩{X}，有点道理，我再看看。', '{H}的话我听进去了，{X}我会多看一眼。', '{X}，{H}点你了，你自己解释。', '{H}说{X}有问题……我先记着。', '{H}，你这个怀疑我先保留。', '{X}可能有问题，{H}说的我会考虑。', '{H}点了{X}，等{X}自己解释吧。', '嗯，{H}说的{X}我再观察。', '{H}的说法有一点道理，{X}我留个心眼。', '{H}，你说{X}，我半信半疑。', '{X}先挂着，{H}的话我听进去了。'];
const RPROT = ['{H}你保{X}？那你俩我都要多看两眼。', '{H}急着保{X}，像不像狼队友在互保？', '{H}，{X}都这样了你还保，有点意思。', '{H}，你保{X}保得太快了吧。', '{H}和{X}这关系，有点意思。', '{H}，{X}你这么护着，我反而怀疑你们俩。', '{H}，你凭什么保{X}？', '{H}保{X}？那你俩里至少有一个我要盯。', '{H}，你保人保得这么用力，像在保队友。', '{H}，{X}我不信，你保他我也不信你。'];
const LASTG = ['我是{R}，我是好人。', '我真是{R}，你们出错人了。', '我{R}，走之前说清楚：我是好人。', '我是{R}。我走了，你们好好找狼。', '我真是{R}，你们犯错了。', '我是{R}，记住我说的话。', '我{R}，下一轮好好找狼。', '走之前交代清楚：我是{R}。', '我是{R}，别再出好人了。', '我{R}出局，狼今晚要笑了。'];
const LASTW = ['我是平民，冤啊。', '我是好人，你们投错了。', '我是{R}，你们出错人了。', '行吧，我走，你们会后悔的。', '你们被带节奏了，我是好人。', '我好人，出我狼最开心。', '好吧，我是好人，你们记得替我报仇。', '我真没想到会是我，我是平民。', '走了走了，狼还在你们中间。', '你们出错人了，我是{R}。', '我是好人，下轮别再乱投了。', '冤死了，我就一个闭眼玩家。', '我走了，大家看清楚是谁带的票。', '出我？你们会后悔的，我是{R}。'];
const SEERCALL = ['{O}在悍跳！真预言家是我。', '{O}是假的，我才是真预言家。', '{O}跳得真像，可惜我才是预言家。', '别信{O}，真预言家在这儿。', '{O}是假的，别被骗了，我才是预言家。', '两个预言家，信我，{O}是狼。', '{O}你敢跳，我就敢对跳，我才是真的。', '大家看清楚，{O}在冒充，我是预言家。', '{O}那是悍跳，预言家是我。', '{O}的查验是编的，我是真预言家。'];
const SEERSELF = ['我是预言家。', '我跳预言家。', '我预言家，听我说。', '我是预言家，今天必须说了。', '我站出来了：我是预言家。', '预言家在这儿，听我报。', '我是预言家，这轮必须跳了。', '不藏了，我预言家。', '我预言家，昨晚有结果。', '预言家是我，大家听好。'];
const CHKW = ['昨晚查了{X}，是狼！今天跟我出他。', '{X}是我的查杀，没得洗。', '查到了，{X}狼人，今天出他。', '{X}，你被我验了，狼。', '{X}是狼，我查的，今天出他！', '我验了{X}，狼人，别犹豫。', '{X}查杀，大家跟我投。', '{X}，你别装了，我查到你是狼。', '昨晚的结果：{X}是狼人。', '{X}是查杀，今天不出他好人就输了。', '我的查杀在{X}身上，投他。', '{X}，查杀，没有商量。'];
const CHKG = ['昨晚查了{X}，是金水，好人。', '{X}是我的金水，别踩。', '{X}我验过，好人，放心。', '{X}我验过，是好人。', '{X}金水，大家别动他。', '昨晚查了{X}，好人一个。', '{X}是金水，可以放心。', '我给{X}发金水，他是好人。', '{X}好人，我查的。', '{X}这张金水我给定了。'];
const FAKE_CALL = ['{O}是悍跳狼！我才是预言家。', '{O}在骗你们，我才是真预言家。', '{O}跳得太急了，真预言家是我。', '好人别被{O}骗了，预言家在这儿。', '{O}跳的是假身份，我才是真预言家。', '别信{O}，他是狼在悍跳。', '{O}的结果全是编的，真预言家在这儿。', '{O}你冒充我？我才是预言家。', '两个预言家，假的是{O}。', '{O}跳得漂亮，可惜我是真的。'];
const NOTSEER = ['{O}这个预言家我不认，跳得太急了。', '{O}的预言家，我听着像悍跳。', '{O}，你验人的理由太假了。', '{O}要是真预言家，昨晚怎么会验那个人？', '{O}的预言家身份我打个问号。', '{O}，你这查验太巧了吧。', '我不信{O}是预言家。', '{O}跳出来太急了，像狼。', '{O}，你验人的思路说不通。', '{O}的结果我不认。'];
const RN = { wolf: '狼人', seer: '预言家', witch: '女巫', hunter: '猎人', guard: '守卫', vil: '平民' };

function ctx(V) {
  const g = V.g, me = V.you, id = s => V.seats[s]?.id, nm = s => s >= 0 && V.seats[s] ? `${s + 1}号` : '有人', day = g.night;
  const alive = g.alive.filter(s => s !== me), mates = new Set(g.mates || []), wolf = g.role === 'wolf';
  const claims = g.claims || [], key = `${V.gid}:${id(me)}`;
  const persona = ['bold', 'calm', 'follow'][hash(key) % 3];
  const allSeers = [...new Set(claims.filter(c => c.k === 'seer').map(c => c.from))], seers = allSeers.filter(s => g.alive.includes(s)), nk = new Set(g.nk || []);
  const spoke = new Set(g.spoke || []), said = s => spoke.has(s);
  return { g, me, id, nm, day, alive, mates, wolf, claims, key, persona, seers, allSeers, nk, said };
}
/* 怀疑分：越高越像狼（好人视角） */
function suspicion(c, noise = true) {
  const { g, me, claims, seers, allSeers, nk, alive } = c;
  const mine = new Map((g.checks || []).map(x => [x.s, x.wolf]));
  const base = s => { if (mine.has(s)) return mine.get(s) ? -1 : 1.5; if (nk.has(s)) return allSeers.includes(s) ? 2.2 : 1.6;   /* 夜里被刀的人多半是好人 */
    if (seers.includes(s)) return seers.length === 1 ? 1.6 : s === seers[0] ? .85 : .5; return 1; };   // 对跳：先跳的更可信一点
  const pool = [...new Set([...alive, ...(g.out || [])])].filter(s => s !== me);
  const nkWolf = new Set(claims.filter(x => x.k === 'chk' && x.wolf && nk.has(x.from) && allSeers.includes(x.from)).map(x => x.to));
  const pass = prev => {
    const sc = {}; pool.forEach(s => { sc[s] = noise ? R(`${c.key}:n:${c.day}:${s}`) * (claims.length ? .6 : 1.4) : 0; });
    const cred = s => base(s) * (nkWolf.has(s) || mine.get(s) ? .2 : !prev || nk.has(s) || allSeers.includes(s) ? 1 : Math.max(.25, Math.min(1.2, 1.1 - prev[s] / 5)));   // 自己就可疑的人，他踩谁也要打折；预言家只认刀口预言家的查杀
    claims.forEach(x => {
      if (x.from === me || !(x.to in sc)) { if (x.to === me && x.k === 'sus' && x.from in sc) sc[x.from] += 1.4; return; }   // 谁踩我，我就记仇
      const w = cred(x.from) * (x.day === c.day ? 1.3 : x.day === c.day - 1 ? .8 : .5);   // 今天说的话分量最重
      const back = x.k === 'sus' && claims.some(y => y.from === x.to && y.to === x.from && y.k === 'chk' && y.wolf);   // 被查杀的人反咬查他的人，不算数
      if (x.k === 'sus') sc[x.to] += (back ? .25 : 1.1) * w; else if (x.k === 'trust') { sc[x.to] -= .7 * w; if (prev && prev[x.to] >= 3 && x.from in sc) sc[x.from] += .9; }   // 保一个明显的狼，自己也可疑
      else if (x.k === 'chk' && allSeers.includes(x.from)) sc[x.to] += (x.wolf ? 3 : -2) * w;
    });
    if (seers.length > 1) seers.forEach((s, i) => { if (s in sc) sc[s] += i ? 1.9 : 1.2; });
    // 对跳时给对方查杀的人发金水：典型的悍跳保队友
    claims.forEach(x => { if (x.k !== 'chk' || x.wolf || !(x.from in sc)) return; if (claims.some(y => y.k === 'chk' && y.wolf && y.to === x.to && y.from !== x.from && allSeers.includes(y.from))) sc[x.from] += 1.8; });
    mine.forEach((w, s) => { if (s in sc) sc[s] = w ? 99 : -99; });
    return sc;
  };
  const sc = pass(pass(null)), live = new Set(alive); Object.keys(sc).forEach(s => { if (!live.has(+s)) delete sc[s]; }); return sc;
}
/* 狼人眼里谁最危险：跳预言家的、踩我狼队友的；再顺一点大家的风向，不显眼 */
function threat(c) {
  const { claims, mates, seers, alive } = c, sc = {};
  alive.filter(s => !mates.has(s)).forEach(s => { sc[s] = R(`${c.g.night}:${c.day}:t:${s}:${c.g.alive.join()}`) * 1.2; });   // 不带自己的 key：狼队友机器人算出来一样
  seers.forEach(s => { if (s in sc) sc[s] += 4; });
  claims.forEach(x => { if (!(x.from in sc)) return; if ((x.k === 'sus' || (x.k === 'chk' && x.wolf)) && (mates.has(x.to) || x.to === c.me)) sc[x.from] += 1.6; if (x.k === 'sus' && x.to in sc) sc[x.to] += .4; });
  return sc;
}
const top = (sc, not = new Set()) => Object.entries(sc).filter(([s]) => !not.has(+s)).sort((a, b) => b[1] - a[1])[0];
const after = (c, k, lo, hi) => { const at = c.g.at || 0, due = at + lo + R(`${c.key}:${k}:${c.day}:${c.g.step}`) * (hi - lo), w = due - Date.now(); return w > 0 ? { wait: Math.min(w, 4000) } : null; };

function night(c) {
  const { g, me, id } = c, st = g.step;
  if (st === 'wolf') {
    const w = after(c, 'w', 5000, 12000); if (w) return w;
    const ps = Object.entries(g.picks || {}).filter(([s]) => +s !== me), human = ps.find(([s]) => !c.idSeat(+s)?.bot), mine = g.picks?.[me];
    if (mine !== undefined) {   // 已经选过：只在跟真人或座位靠前的机器人不一致时改，避免反复点
      const lead = human || ps.filter(([s]) => +s < me).sort((x, y) => x[0] - y[0])[0];
      return lead && lead[1] !== mine ? { t: 'wolf', to: lead[1] >= 0 ? id(lead[1]) : '' } : null;
    }
    const any = human || ps[0];
    if (any) return { t: 'wolf', to: any[1] >= 0 ? id(any[1]) : '' };   // 跟队友（真人优先）的刀
    const t = top(threat(c)); return { t: 'wolf', to: t ? id(+t[0]) : '' };
  }
  if (st === 'seer') {
    if (g.seen) return null;
    const w = after(c, 's', 5000, 11000); if (w) return w;
    const done = new Set((g.checks || []).map(x => x.s)), sc = suspicion(c), t = top(sc, done) || top(sc); return t ? { t: 'seer', to: id(+t[0]) } : null;   // 都验过了就随便再验一个，别卡住
  }
  if (st === 'guard') {
    const w = after(c, 'g', 4000, 10000); if (w) return w;
    const ok = s => s !== g.guardLast, s1 = c.seers.find(ok);
    if (s1 != null && R(`${c.key}:gs:${c.day}`) < .75) return { t: 'guard', to: id(s1) };
    const pool = g.alive.filter(ok); if (!pool.length || R(`${c.key}:g0:${c.day}`) < .1) return { t: 'guard', to: '' };
    return { t: 'guard', to: id(pickOf(pool, `${c.key}:gp:${c.day}`)) };
  }
  if (st === 'witch') {
    const w = after(c, 'h', 4000, 10000); if (w) return w;
    if (g.kill >= 0 && g.kill !== me && g.pot?.save) { const p = g.night === 1 ? .85 : c.seers.includes(g.kill) ? 1 : .45; if (R(`${c.key}:sv:${c.day}`) < p) return { t: 'witch', save: true }; }
    if (g.pot?.poison && g.night >= 2) { const t = top(suspicion(c)); if (t && t[1] >= 4 && R(`${c.key}:po:${c.day}`) < .6) return { t: 'witch', to: id(+t[0]) }; }
    return { t: 'witch' };
  }
  return null;
}

/* ---------- 发言 ---------- */
/* 回应真人刚说的话：点名回应，让真人觉得被听见了 */
/* 这些句子是在评价某人刚才的发言：他今天还没说话就不能用 */
const TALKY = /发言|那段话|说话|划水|绕了|刚才|稿子|东拉西扯|撇清|说得|表情包|跟风|再听听|理由|逻辑|反应|保人|踩人/;
const NOSPK = ['{X}还没开口我就觉得不对，等会儿好好听你说。', '我先点{X}，等{X}发言给个解释。', '{X}，一会儿轮到你，最好说清楚点。', '凭感觉，{X}有点狼，我先挂个号。', '{X}这个位置我不放心，等他说完再定。', '{X}还没说话，我先点个名，等会儿听你的。', '{X}，待会儿轮到你，我想听你解释。', '{X}这个位置我先挂着，看你怎么说。', '直觉告诉我{X}不对，等他发言验证。', '我先关注{X}，他还没开口。', '{X}，一会儿你说话我会认真听。', '{X}我暂时看不透，先打个问号。'];
const fitX = (c, list, X) => { if (c.said(X)) return list; const ok = list.filter(t => !TALKY.test(t)); return ok.length ? ok : NOSPK; };
function reactHuman(c, sc, k) {
  const { g, me, id, nm } = c, hum = s => s !== me && c.idSeat(s) && !c.idSeat(s).bot;
  const hs = c.claims.filter(x => x.day === c.day && hum(x.from) && x.k !== 'seer'); if (!hs.length) return null;
  const f = (t, H, X) => t.replace(/\{H\}/g, nm(H)).replace(/\{X\}/g, X != null ? nm(X) : '');
  const atMe = hs.find(x => x.k === 'sus' || x.k === 'chk' && x.wolf ? x.to === me : false);
  if (atMe) return { text: f(pickOf(REME, k('hm')), atMe.from), items: [{ to: id(atMe.from), k: 'sus' }] };
  const x = hs[hs.length - 1]; if (x.to == null || x.to < 0 || x.to === me || !g.alive.includes(x.to)) return null;
  const bad = x.k === 'sus' || x.k === 'chk' && x.wolf, v = sc[x.to] ?? 0;
  if (c.wolf) {
    if (bad && c.mates.has(x.to)) return { text: f(pickOf(fitX(c, RMATE, x.to), k('hd')), x.from, x.to), items: [{ to: id(x.to), k: 'trust' }] };
    if (bad) return { text: f(pickOf(fitX(c, RAGREE_W, x.to), k('ha')), x.from, x.to), items: [{ to: id(x.to), k: 'sus' }] };
    return null;
  }
  if (bad && v >= .8) return { text: f(pickOf(fitX(c, RAGREE, x.to), k('ha')), x.from, x.to), items: [{ to: id(x.to), k: 'sus' }] };
  if (bad && v < 0) return { text: f(pickOf(fitX(c, RNO, x.to), k('hn')), x.from, x.to), items: [{ to: id(x.to), k: 'trust' }] };
  if (bad) return { text: f(pickOf(fitX(c, RHMM, x.to), k('hl')), x.from, x.to), items: [] };
  if (x.k === 'trust' && v >= 1.5) return { text: f(pickOf(fitX(c, RPROT, x.to), k('hp')), x.from, x.to), items: [{ to: id(x.from), k: 'sus' }] };
  return null;
}
function speak(c) {
  const { g, me, id, nm, persona } = c, out = [], items = [], f = (t, m) => t.replace(/\{X\}/g, m.X != null ? nm(m.X) : '').replace(/\{Y\}/g, m.Y != null ? nm(m.Y) : '').replace(/\{Z\}/g, m.Z != null ? nm(m.Z) : '');   // 同一个空位出现两次也都换掉
  const k = n => `${c.key}:${n}:${c.day}:${g.step}`, last = g.step === 'last', role = g.role;
  const sus = (X, tpl = ACC) => { if (items.some(i => i.k === 'sus' && i.to === id(X))) return; out.push(f(pickOf(fitX(c, tpl, X), k('a' + X)), { X })); items.push({ to: id(X), k: 'sus' }); };
  if (!c.wolf) {
    if (last) out.push(pickOf(LASTG, k('lg')).replace('{R}', RN[role]));
    const myChk = g.checks || [], lc = myChk[myChk.length - 1], claimed = c.claims.some(x => x.from === me && x.k === 'seer');
    if (role === 'seer' && lc && (claimed || last || lc.wolf || R(k('rv')) < .85)) {
      const other = c.seers.find(s => s !== me);
      out.push(other != null ? pickOf(SEERCALL, k('sc')).replace('{O}', nm(other)) : last ? '' : pickOf(SEERSELF, k('ss')));
      out.push(pickOf(lc.wolf ? CHKW : CHKG, k('ck')).replace(/\{X\}/g, nm(lc.s)));
      items.push({ k: 'seer' }, { to: id(lc.s), k: 'chk', wolf: lc.wolf }); if (other != null) items.push({ to: id(other), k: 'sus' });
      return { text: out.join(''), items };
    }
    if (!last && !g.dead.length && g.night === 1 && R(k('sf')) < .3) out.push(pickOf(SAFE, k('sf2')));
    const rh = !last && reactHuman(c, suspicion(c), k); if (rh) { out.push(rh.text); items.push(...rh.items); }
    if (!last && R(k('self')) < .3) out.push(pickOf(SELF, k('s')));
    const sc = suspicion(c), t = top(sc), sole = c.seers.length === 1 && c.seers[0] !== me ? c.seers[0] : null;
    const sk = sole != null ? c.claims.filter(x => x.from === sole && x.k === 'chk').pop() : null;
    const follow = sk && sk.wolf && g.alive.includes(sk.to) && sk.to !== me && (persona !== 'bold' || R(k('fo')) < .7);
    if (follow) { out.push(f(pickOf(FOL, k('f')), { X: sk.to, Y: sole })); items.push({ to: id(sk.to), k: 'sus' }, { to: id(sole), k: 'trust' }); }
    else if (t && (suspicion(c, false)[t[0]] >= 1 || persona === 'bold' && R(k('pr')) < .25)) sus(+t[0]);   // 有依据才踩；莽的偶尔乱挑衅
    else if (!rh) out.push(pickOf(IDLE, k('i')));
    const lo = Object.entries(sc).sort((a, b) => a[1] - b[1])[0]; if (lo && lo[1] < -.5 && R(k('tr')) < .4) { out.push(f(pickOf(fitX(c, TRU, +lo[0]), k('t')), { Y: +lo[0] })); items.push({ to: id(+lo[0]), k: 'trust' }); }
    if (role === 'hunter' && !last && R(k('hu')) < .4) out.push(pickOf(HUNT, k('h')));
    return { text: out.join(''), items };
  }
  /* 狼人：撒谎 */
  const th = threat(c); Object.keys(th).forEach(s => { th[s] += R(`${c.key}:sn:${c.day}:${s}`) * 2.2; });   // 各踩各的，别像一伙的
  const mates = [...c.mates].filter(s => g.alive.includes(s)), good = c.alive.filter(s => !c.mates.has(s));
  const fakeBefore = c.claims.some(x => x.from === me && x.k === 'seer'), realSeer = c.seers.find(s => s !== me && !c.mates.has(s));
  const hitMate = realSeer != null && c.claims.some(x => x.from === realSeer && x.k === 'chk' && x.wolf && (c.mates.has(x.to) || x.to === me));
  const mateJumped = c.claims.some(x => x.k === 'seer' && c.mates.has(x.from));   // 一个队友跳就够了
  const jump = fakeBefore || !mateJumped && (hitMate && R(k('cj')) < (persona === 'bold' ? .55 : .3) || !c.seers.length && g.night === 1 && persona === 'bold' && R(k('fj')) < .2);
  const rw = !last && reactHuman(c, {}, k); if (rw) { out.push(rw.text); items.push(...rw.items); }
  if (last) out.push(pickOf(LASTW, k('l')).replace('{R}', RN[pickOf(['vil', 'hunter', 'guard'], k('lr'))]));
  if (jump && good.length) {
    const tgt = realSeer != null ? realSeer : +top(th)[0], gold = mates.length && R(k('gd')) < .3 ? mates[0] : null;
    out.push(realSeer != null ? pickOf(FAKE_CALL, k('fc')).replace('{O}', nm(realSeer)) : pickOf(SEERSELF, k('ss')));
    if (gold != null) { out.push(pickOf(CHKG, k('fg')).replace(/\{X\}/g, nm(gold))); items.push({ k: 'seer' }, { to: id(gold), k: 'chk', wolf: false }); if (realSeer != null) items.push({ to: id(realSeer), k: 'sus' }); }
    else { out.push(pickOf(CHKW, k('fw')).replace(/\{X\}/g, nm(tgt))); items.push({ k: 'seer' }, { to: id(tgt), k: 'chk', wolf: true }); }
    return { text: out.join(''), items };
  }
  if (!last && R(k('ws')) < .35) out.push(pickOf(SELF, k('s')));
  if (realSeer != null && hitMate) { out.push(pickOf(NOTSEER, k('ns')).replace(/\{O\}/g, nm(realSeer))); items.push({ to: id(realSeer), k: 'sus' }); }
  else { const mom = {}; c.claims.forEach(x => { if (x.k === 'sus' && good.includes(x.to)) mom[x.to] = (mom[x.to] || 0) + 1; }); const m = top(mom), t = m && R(k('mo')) < .6 ? +m[0] : +(top(th) || [])[0]; if (!isNaN(t)) sus(t); else out.push(pickOf(IDLE, k('i'))); }   // 顺着风向踩好人，不显眼
  const hot = mates.find(s => c.claims.filter(x => x.to === s && x.k === 'sus').length >= 2); if (hot != null && R(k('df')) < .35) { out.push(f(pickOf(fitX(c, TRU, hot), k('t')), { Y: hot })); items.push({ to: id(hot), k: 'trust' }); }
  return { text: out.join(''), items };
}

function vote(c) {
  const { g, id } = c; const w = after(c, 'v', 3000, 11000); if (w) return w;
  if (c.wolf) {
    const doomed = [...c.mates].find(s => c.claims.filter(x => x.to === s && (x.k === 'sus' || (x.k === 'chk' && x.wolf))).length >= 3);
    if (doomed != null && g.alive.includes(doomed) && R(`${c.key}:bus:${c.day}`) < .25) return { t: 'vote', to: id(doomed) };   // 卖队友，洗白自己
    const mom = {}; c.claims.forEach(x => { if (x.day === c.day && (x.k === 'sus' || x.k === 'chk' && x.wolf) && g.alive.includes(x.to) && x.to !== c.me) mom[x.to] = (mom[x.to] || 0) + 1; });
    const m = top(mom); if (m && !c.mates.has(+m[0]) && m[1] >= 2 && R(`${c.key}:bl:${c.day}`) < .4) return { t: 'vote', to: id(+m[0]) };   // 跟大流，装好人
    const th = threat(c); Object.keys(th).forEach(s => { th[s] += R(`${c.key}:vn:${c.day}:${s}`) * 1.5; });
    const t = top(th); return { t: 'vote', to: t ? id(+t[0]) : '' };
  }
  const t = top(suspicion(c)); return { t: 'vote', to: t ? id(+t[0]) : '' };
}

function decide(V) {
  const g = V.g; if (V.phase !== 'play' || !g?.ph || g.ph === 'end' || V.you < 0 || !g.up && g.step !== 'last' && g.step !== 'hunter') return null;
  const c = ctx(V); c.idSeat = s => V.seats[s];
  if (g.ph === 'night') return g.role === g.step && g.up ? night(c) : null;
  if (g.step === 'hunter' && g.actor === V.you) { const w = after(c, 'hs', 2500, 6000); if (w) return w; const t = top(suspicion(c)); return { t: 'shoot', to: t && (t[1] >= 1.5 || R(`${c.key}:sh`) < .5) ? c.id(+t[0]) : '' }; }
  if ((g.step === 'speak' || g.step === 'last') && g.actor === V.you) {
    if (g.talk && g.talk.turn === g.turnKey && g.talk.s === V.you) return null;   // 这一轮已经说过了，等它说完
    const w = after(c, 'sp', 1500, 3500); if (w) return w;
    PEND.length = 0; const s = speak(c), text = s.text || pickOf(IDLE, c.key); used(); return { t: 'talk', text, items: s.items };
  }
  if (g.step === 'vote' && g.up && g.myVote == null) return vote(c);
  return null;
}
return { decide };
})();
