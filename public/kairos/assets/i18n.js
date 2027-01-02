/* 中英双语：界面照常用中文写，这一层把看得见的文字换成英文。切换不刷新页面，联机不断。 */
window.I18N = (() => {
'use strict';
const KEY = 'zoya-house-language';
const get = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const q = new URLSearchParams(location.search).get('lang');
let lang = q === 'en' || q === 'zh' ? q : get() || (/^zh/i.test(navigator.language || '') ? 'zh' : 'en');
if (q) try { localStorage.setItem(KEY, q); } catch {}

const W = {
  // 左侧面板与音量
  '房间面板': 'Room panel',
  '房间': 'Room',
  '在场的人': 'People here',
  '打开的网页': 'Open pages',
  '点房间里带标签的家具，网页会出现在这里。': 'Click a labelled item in the room and its page shows up here.',
  '我的头像': 'My avatar',
  '展开面板': 'Show panel',
  '面板': 'Panel',
  '音量': 'Volume',
  '恢复声音': 'Unmute',
  '只有你': 'Just you',
  '麦克风开着': 'Mic on',
  '麦克风关着': 'Mic off',
  '在产品屏幕上': 'On the device screen',
  '缩小时静音，放大后有声音': 'Muted while small. Enlarge it to hear',
  'Spotify 播放器不能单独调音量，可以在播放器里暂停': "Spotify's player has no separate volume. You can pause it in the player",
  '音量在播放器里调': 'Use the volume control in the player',
  '电脑有点忙，共享画面先降低一点清晰度': 'Your computer is busy, so the shared screen is a little less sharp for now',
  // 牌桌
  '牌桌': 'Card table', '自由出牌': 'Free play', '副数': 'Decks', '人数': 'Players', '级牌': 'Level', '带大小王': 'With jokers',
  '上楼': 'Upstairs', '下楼': 'Downstairs', '到二楼了': 'You are upstairs', '回到一楼了': 'Back on the ground floor', '卧室': 'Bedroom', '卫生间': 'Bathroom', '二楼走廊': 'Upstairs hall', '双人床': 'Double bed', '衣柜': 'Wardrobe', '床头柜': 'Nightstand', '马桶（侧放）': 'Toilet (side)', '洗手台（侧放）': 'Basin (side)', '白板': 'Whiteboard',
  '宠物': 'Pet', '小猫': 'Cat', '小狗': 'Dog', '不养': 'None', '种点什么': 'Plant something', '生菜': 'Lettuce', '胡萝卜': 'Carrot', '番茄': 'Tomato', '草莓': 'Strawberry', '玉米': 'Corn', '南瓜': 'Pumpkin', '菜地': 'Veggie bed', '收成': 'Harvest', '铲掉重种': 'Dig up and replant', '铲掉了，可以重新种': 'Cleared. You can plant again', '一共长 4 次，每次浇一回水': 'Grows in 4 steps. Water it once per step',
  '邮筒': 'Post box', '我的邮箱': 'My mailbox', '门口邮箱': 'Mailbox', '写信': 'Write', '收到的信': 'Inbox', '寄出的信': 'Sent', '邮编': 'Postcode', '我的邮编': 'My postcode', '填对方的房间号': 'Your friend’s room number', '开通后会分给每个房间': 'Each room gets one at launch', '收信人': 'To', '写点什么…': 'Write something…', '附上收成': 'Attach harvest', '存草稿': 'Save draft', '寄出': 'Send', '信箱还是空的': 'Your mailbox is empty', '还没有寄出过信': 'No letters sent yet', '复制邮编': 'Copy postcode', '查收新信': 'Check mail', '去写信': 'Write a letter', '写信功能正待上线': 'Letters are coming soon', 
  '颁奖': 'Award', '结束颁奖': 'End ceremony', '离开颁奖': 'Leave ceremony', '扔番茄': 'Throw a tomato', '扔鸡蛋': 'Throw an egg', '献花': 'Give flowers', '扔东西、献花': 'Throw something or give flowers', '你是今晚游戏之王': 'You are tonight’s game king', '点一个人，扔过去': 'Pick someone to throw it at', '点一个人，把花送过去': 'Pick someone to give the flowers to', '这一局打完再颁奖': 'Finish this round first', '还没有积分，先玩一局': 'No points yet. Play a round first', '今晚游戏之王颁奖': 'Game king ceremony', '今晚游戏之王': 'Tonight’s game king',
  'KTV 话筒': 'KTV mic', '拿起话筒': 'Take the mic', '放回话筒': 'Put the mic back', '继续': 'Resume', '重唱': 'Restart', '下一首': 'Next song', '人声': 'Voice', '伴奏': 'Backing', '混响': 'Reverb', '我戴着耳机': 'I’m wearing headphones', '导唱旋律': 'Guide melody', '曲库': 'Songs', '我的伴唱': 'My tracks', '点歌': 'Queue', '唱': 'Sing', '先唱': 'Sing next', '移除': 'Remove', '上传伴唱': 'Upload a track', '对歌词': 'Time the lyrics', '唱到这句了': 'This line now', '不对了': 'Stop timing', '音频文件': 'Audio file', '歌名': 'Song name', '歌词': 'Lyrics', '我有权使用这首歌': 'I have the right to use this song', '加到我的歌': 'Add to my tracks', '你在唱': 'You’re singing', '你在唱歌': 'You’re singing', '点一首歌开始': 'Pick a song to start', '拿起话筒，开唱': 'Take the mic and sing', '还没有人点歌': 'No songs queued yet', '拿到话筒了，戴耳机唱效果最好': 'You have the mic. It sounds best with headphones', '先拿起话筒': 'Take the mic first', '走到话筒这一层再唱': 'Go to the floor with the mic first', '加好了，只存在你这台设备上': 'Added. It’s saved on this device only', '歌词对好了': 'Lyrics timed', '先选一个音频文件': 'Choose an audio file first', '文件太大，最多 60 MB': 'That file is too big. The limit is 60 MB', '请先确认你有权使用这首歌': 'Please confirm you have the right to use this song', '这个文件浏览器放不了，换成 mp3 试试': 'This browser can’t play that file. Try an mp3', '存不下，浏览器空间可能满了': 'Couldn’t save it. Browser storage may be full', '这首歌没有歌词': 'No lyrics for this song', '把伴奏文件传上来就能唱，歌词可以一起贴': 'Upload a backing track to sing it. You can paste lyrics too', '拿起话筒后，才能放自己的伴唱': 'Take the mic to play your own tracks', '歌只存在你这台设备的浏览器里。唱的时候，朋友会听到伴奏和你的声音。': 'The song stays in this browser. When you sing, friends hear the backing and your voice.', '听着歌，每一句开口的时候按一下（空格键也行）': 'Listen and press once as each line starts (the space bar works too)', '歌词，一行一句。有 .lrc 歌词就整段贴进来，字幕会跟着时间走': 'Lyrics, one line each. Paste a whole .lrc to keep its timing', '戴耳机时能听到自己的声音，音质也更好；没戴请别勾，会啸叫': 'With headphones you hear yourself and sound better. Leave this off without them, or it will howl', '点一下「继续」开始放': 'Press Resume to start', '都对好了': 'All timed',
  '钢琴': 'Piano', '关上琴': 'Close piano', '延音': 'Sustain', '低八度': 'Octave down', '高八度': 'Octave up', '滑奏': 'Glide', '挪琴键': 'Scroll keys', '琴键宽窄': 'Key size', '自由弹': 'Free play', '跟着弹一首': 'Play along', '等我': 'Wait for me', '跟节奏': 'On the beat', '弹对了才往下走': 'Moves on when you hit the right key', '不停，踩准拍子': 'Keeps going, stay on the beat', '小星星': 'Twinkle Twinkle', '两只老虎': 'Frère Jacques', '欢乐颂': 'Ode to Joy', '生日快乐': 'Happy Birthday', '铃儿响叮当': 'Jingle Bells', '茉莉花': 'Jasmine Flower', '致爱丽丝': 'Für Elise', '再来一次': 'Again', '换一首': 'Another song', '好听': 'Lovely', '不错': 'Good', '等你弹亮着的那个键': 'Play the lit key', '直接用键盘弹：下排 Z–M，上排 Q–P，数字和中间一排是黑键。左右方向键换八度，空格是延音踏板': 'Use your keyboard: Z–M is the low row, Q–P the high row, black keys are on the rows above them. Left and right arrows change octave, space is the sustain pedal', '直接弹就行。按住滑过去是滑奏，切到「挪琴键」可以拖着琴键走': 'Just play. Slide across for a glissando, or switch to “Scroll keys” to drag the keyboard', 
  '掼蛋：两副牌 · 四人': 'Guandan: 2 decks · 4 players', '发牌': 'Deal', '再来一局': 'Play again', '重新发牌': 'Redeal', '结束本局': 'End game',
  '坐这里': 'Sit here', '换到这里': 'Move here', '空位': 'Empty', '已入座': 'Seated', '请离': 'Remove', '交给他': 'Hand over', '提示': 'Hint', '牌桌有更新，刷新页面才能和大家一起玩': 'The card table was updated. Refresh to keep playing together', '裁判的页面是旧版本，请裁判刷新一下': 'The dealer has an old version. Ask them to refresh', '刷新': 'Refresh', '快捷语': 'Quick chat', '点一句发给大家': 'Tap a line to send it to everyone', '说慢一点': 'Slow down a little', '快点快点，等得花都谢了': 'Hurry up, the flowers are wilting', '好牌！': 'Nice card!', '这把稳了': 'Got this one', '手滑了，不好意思': 'Oops, slipped. Sorry', '我想想…': 'Let me think…', '别走，决战到天亮': "Don't go, let's play till dawn", '厉害厉害': 'Impressive!', '再来一局！': 'One more round!', '哈哈哈哈': 'Hahaha', '你是机器人吗': 'Are you a bot?', '就这？': 'Is that all?', '炸！服不服': 'Boom! Beat that', '接好了～': 'Catch!', 'Uno！就剩一张咯': 'Uno! One card left', '这把我赢定了': 'This round is mine', '你确定要出这张？': 'You sure about that card?', '我在等你哦': "I'm waiting~", '没有能出的牌，点「摸一张」': 'No card to play. Tap “Draw”', '没有能压过的牌，点「不出」': 'Nothing can beat it. Tap “Pass”', '裁判': 'Dealer', '你现在是裁判': 'You are now the dealer', '我': 'Me', '坐下': "Sit down", '点座位旁边的 + 坐下': "Click a + between seats to sit", '点座位旁边的 + 加入，会发 7 张牌': "Click a + between seats to join. You get 7 cards", '座位满了，你在旁观': "Seats are full. You are watching", '橙色': "Orange", '黄色': "Yellow", '绿色': "Green", '蓝色': "Blue", '橙': "Orange", '黄': "Yellow", '绿': "Green", '蓝': "Blue", '↺ 逆时针': "↺ Counter-clockwise", '↻ 顺时针': "↻ Clockwise", '换成什么颜色？': "Pick a color", '刚摸到的这张能出': "You can play the card you drew", '轮到你了，选一张牌': "Your turn. Pick a card", '没有能出的牌，摸一张': "No card to play. Draw one", '这张出不了': "This card can't be played", '喊 Uno': "Call Uno", '摸一张': "Draw", '按颜色': "Sort by color", '按数字': "Sort by number", '离开牌局': "Leave game", '2 到 10 人，随时坐下、离开、换位置；9 人以上自动用两副牌。': "2 to 10 players. Sit, leave or move any time. 9 or more players use two decks.", '可以叠加 +2 / +4': "Allow stacking +2 / +4", '摸到能出为止': "Draw until you can play", '加一个机器人': "Add a bot", '分数清零': "Reset scores", '分数清零了': "Scores reset", 'Uno 规则': "Uno rules", '随时坐下，2 到 10 人都能玩': "Sit any time. 2 to 10 players", '至少两个人才能开始': "Need at least two players", '座位满了': "Seats are full", '只能出刚摸到的这张，或者不出': "You can only play the card you drew, or pass", '先摸牌': "Draw first", '颜色和数字都对不上': "Color and number don't match", '先选一个颜色': "Pick a color first", '人不够了，这一局先停下': "Not enough players. Round paused", '这一局取消了': "Round cancelled", '怎么出': "How to play", '功能牌': "Action cards", '人数和座位': "Players and seats", '可选玩法': "House rules", '每人发 7 张。轮流出牌，谁先把手里的牌出完，谁赢下这一局。': "Everyone gets 7 cards. Take turns. The first to play all their cards wins the round.", '赢的人拿到其他人手里剩下的牌的分：数字牌按数字，功能牌 20 分，万能牌 50 分。': "The winner scores the cards left in everyone else's hands: numbers at face value, action cards 20, wild cards 50.", '出一张和弃牌堆最上面那张颜色相同，或者数字/图案相同的牌。': "Play a card that matches the top of the discard pile by color, or by number or symbol.", '橙色配橙色': "Orange on orange", '同样是 7': "Both 7", '万能牌随时能出': "Wild cards can always be played", '出不了（或者不想出）就摸一张。摸到能出的，可以马上出这一张，也可以不出。': "If you can't (or don't want to) play, draw one. If it can be played, you may play it right away or pass.", '跳过：下一位停一轮': "Skip: next player misses a turn", '反转：出牌方向倒过来': "Reverse: play changes direction", '+2：下一位摸 2 张并停一轮': "+2: next player draws 2 and misses a turn", '万能：选一个颜色': "Wild: pick a color", '万能 +4：选颜色，下一位摸 4 张并停一轮': "Wild +4: pick a color; next player draws 4 and misses a turn", '两个人玩时，反转等于跳过。': "With two players, Reverse works like Skip.", '出完倒数第二张、手里只剩一张时要喊「Uno」：轮到你剩两张时先点「喊 Uno」再出牌，忘了也可以出完马上补喊。': "When you are down to one card, call “Uno”: with two cards on your turn, press “Call Uno” before playing. If you forget, you can still call right after.", '在下一个人出牌前被别人抓到没喊，罚摸 2 张。': "If someone catches you before the next player moves, you draw 2.", '2 到 10 个人都能玩，9 人以上自动用两副牌。': "2 to 10 players. 9 or more use two decks.", '打到一半也能坐下，会发 7 张牌；离开时手里的牌洗回牌堆。': "You can join mid-game and get 7 cards. When you leave, your cards are shuffled back.", '点座位之间的「+」随时换位置，手牌跟着你走，出牌顺序跟着座位走。': "Click a “+” between seats to move any time. Your hand moves with you; turn order follows the seats.", '裁判可以加机器人凑人数。': "The dealer can add bots.", '裁判在「设置」里可以打开：': "The dealer can turn these on in Settings:", '叠加：被 +2 时可以接着出 +2 或 +4，被 +4 时可以接着出 +4，最后没接上的人一起摸。': "Stacking: answer a +2 with a +2 or +4, and a +4 with a +4. Whoever can’t continue draws the total.", '摸到能出为止：出不了时一直摸，直到摸到能出的牌。': "Draw until playable: keep drawing until you get a card you can play.", '为了简单，这里出万能 +4 不需要手里没有同色牌，也没有质疑环节。': "To keep it simple, Wild +4 can be played any time and there is no challenge.", '加机器人': 'Add bot', '机器人': 'Bot', '换机器人': 'Swap in a bot', '空位补上机器人': 'Fill empty seats with bots', '掼蛋要四个人都坐下，空位可以加机器人': 'Guandan needs four players. You can add bots to empty seats', '机器人小桌': 'Bot Pip', '小桌': 'Pip', '阿牌': 'Ace', '豆豆': 'Bean', '团子': 'Mochi', '米粒': 'Rice', '花卷': 'Bun', '汤圆': 'Dumpling', '青团': 'Clover', '麻薯': 'Taffy', '糖糕': 'Cookie', '桂花': 'Osmanthus', '年糕': 'Nutmeg', '机器人阿牌': 'Bot Ace', '机器人豆豆': 'Bot Bean', '机器人团子': 'Bot Mochi', '机器人米粒': 'Bot Rice', '机器人花卷': 'Bot Bun', '离座': 'Leave seat',
  '按大小': 'Sort by rank', '按花色': 'Sort by suit', '理成一组': 'Group', '取消选择': 'Deselect', '不出': 'Pass', '出牌': 'Play',
  '把选中的牌放到最左边': 'Move the selected cards to the left', '至少要两个人入座': 'At least two players need to sit down',
  '至少两个人入座才能发牌，可以先邀请朋友进房间': 'Two players need to sit down before dealing. Invite a friend first',
  '大家坐好后点“发牌”': 'Click Deal when everyone is seated', '等裁判发牌': 'Waiting for the dealer', '选个空位坐下': 'Pick an empty seat',
  '点一个空位入座': 'Click an empty seat to sit down', '你在旁观': "You're watching", '轮到你出牌': 'Your turn',
  '等房主开桌…': 'Waiting for the host to open the table…', '正在开桌…': 'Opening the table…', '牌桌：轮到你出牌了': 'Card table: your turn',
  '牌桌发牌了': 'Cards have been dealt', '裁判离开了，正在重新开桌': 'The dealer left. Reopening the table', '当牌桌（一起打牌）': 'Card table (play together)',
  '头游': '1st', '二游': '2nd', '三游': '3rd', '末游': 'Last',
  '掼蛋': 'Guandan', '桌布': 'Table color', '音效': 'Sound', '音效已开（只影响你自己）': 'Sound on (only for you)', '音效已关': 'Sound off', '桌布只改你自己看到的': 'Only you see this color', '浅蓝': 'Light blue', '米白': 'Cream', '浅绿': 'Light green', '浅粉': 'Light pink', '浅灰': 'Light grey', '浅黄': 'Light yellow', '玩法': 'Game', '设置': 'Settings', '撤回': 'Undo', '你是裁判': "You're the dealer", '对家': 'Partner', '离线': 'Offline', '进贡': 'Tribute', '还贡': 'Return',
  '下一局': 'Next round', '再来一场': 'New match', '取消这一局': 'Cancel round', '重新开始一场（回到 2）': 'Restart match (back to 2)', '不成牌型': 'Not a valid hand', '轮到你': 'Your turn', '轮到你先出': 'You lead',
  '按哪种牌型出？': 'Play it as which hand?', '取消': 'Cancel', '选牌中': 'choosing', '点一个空位坐下': 'Click an empty seat', '点桌上的空位坐下': 'Click an empty seat on the table', '双下，两人各进贡一张': 'Double down: both give a tribute card',
  '单张': 'Single', '对子': 'Pair', '三张': 'Triple', '三带二': 'Full house', '顺子': 'Straight', '三连对': 'Tube', '钢板': 'Plate', '同花顺': 'Straight flush', '炸弹': 'Bomb', '天王炸': 'Joker bomb',
  // 品牌与顶部
  '共此刻 KAIROS': 'KAIROS', '开我的房间': 'Open my room', '广播': 'Broadcast', '停止广播': 'Stop broadcast', '停止': 'Stop', '开始广播，所有房间都听得到你': 'Broadcasting: every room can hear you', '📢 你正在广播': '📢 You are broadcasting', '离开现在这个房间，打开你自己的房间？之后把邀请链接发给朋友就行。': 'Leave this room and open your own? Then send your friends the invite link.', '共此刻': 'KAIROS', '我们的共享空间': 'Our shared space', '邀请朋友': 'Invite friends', '邀请链接': 'Invite link', '编辑空间': 'Edit room',
  '铺装': 'Surfaces', '撤销': 'Undo', '恢复默认': 'Reset', '退出': 'Exit', '保存': 'Save', '家具库': 'Furniture', '全部': 'All', '我的': 'Mine', '＋ 上传家具': '＋ Upload',
  // 底部按钮
  '打开摄像头': 'Camera on', '关闭摄像头': 'Camera off', '等待授权…': 'Waiting…', '打开麦克风': 'Mic on', '关闭麦克风': 'Mic off', '重新连接': 'Reconnect', '没有声音，点这里恢复': 'No sound? Click to fix',
  '共享': 'Share', '停止共享': 'Stop sharing', '停止放映': 'Stop video', '成员画面': 'People', '换头像': 'Avatar', '看全屋': 'Whole room', '夜晚': 'Night', '白天': 'Day', '户型': 'Floor plan', '大平层': 'Big flat', '原来的房子': 'Original house', '烟花': 'Fireworks', '缩小': 'Zoom out', '放大': 'Enlarge',
  // 成员画面
  '跟随说话的人': 'Follow speaker', '跟随说话的人：开': 'Following speaker', '全屏': 'Full screen', '退出全屏': 'Exit full screen', '回到房间': 'Back to room', '收起': 'Close',
  '点一个人放大，双击全屏。': 'Click someone to enlarge, double-click for full screen.', '没开摄像头': 'camera off', '静音': 'muted',
  // 编辑面板
  '大小': 'Size', '恢复默认大小': 'Reset size', '名称': 'Name', '链接': 'Link', '展示方式': 'Opens', '在房间里打开': 'Inside the room', '新标签页打开': 'In a new tab',
  '有些网站不允许嵌入，会显示空白，这时改用新标签页。': 'Some sites refuse to be embedded and show a blank page. Use a new tab for those.',
  '预览链接': 'Preview', '解除绑定': 'Unlink', '镜像': 'Flip', '复制': 'Copy', '删除': 'Delete', '修改': 'Edit', '空间设置': 'Room settings',
  '点一件家具可改它的名称和链接，拖动可换位置。': 'Click a piece to change its name and link. Drag to move it.', '区域': 'Area', '地板': 'Floor', '墙面': 'Wall', '墙纸': 'Wallpaper',
  '工作区墙': 'Work area wall', '影音区墙': 'Media area wall', '阅读区墙': 'Reading area wall', '搜索家具': 'Search furniture', '我的家具': 'My furniture', '属性': 'Properties',
  '有未保存的改动': 'Unsaved changes', '已保存': 'Saved', '（已到最大）': '(maximum)',
  '这是整部番剧的链接，不能一起播放。点开具体一集，复制带 ep 的链接更好。': 'This links to a whole series, which can’t be played together. Open one episode and copy its link with “ep”.',
  '还没有自己的家具。上传一张透明背景的 PNG 试试。': 'No furniture of your own yet. Try uploading a PNG with a transparent background.',
  '房间里最多放 200 件': 'A room holds at most 200 pieces', '把家具、铺装和链接都恢复成默认？保存前可以撤销。': 'Reset furniture, surfaces and links to default? You can undo before saving.',
  // 首页与登录
  '和朋友一起，': 'Enter the internet,', '进入互联网。': 'together.', '一个可以布置的 2D 房间。网页不在标签页里，在电脑、电视和书桌上。': 'A 2D room you can arrange. Web pages live on the laptop, the TV and the desk, not in tabs.',
  '邮箱': 'Email', '密码': 'Password', '登录': 'Log in', '先逛逛，不用注册': 'Look around first', '管理页': 'Admin', '退出登录': 'Log out', '选个头像': 'Pick an avatar', '头像': 'Avatar', '昵称': 'Nickname',
  '进入共享空间': 'Enter the room', '不填就以访客进入': 'Leave empty to enter as a guest', '访客': 'Guest', '先逛逛': 'Guest', '先逛逛 · 注册后可保存': 'Guest · sign up to save',
  '还没有账号？注册': 'No account? Sign up', '已有账号？登录': 'Have an account? Log in', '注册': 'Sign up', '忘记密码': 'Forgot password', '发送重置邮件': 'Send reset email', '返回登录': 'Back to log in',
  '保存新密码': 'Save new password', '新密码（至少 8 位）': 'New password (8+ characters)', '密码（至少 8 位）': 'Password (8+ characters)', '高级账号': 'Pro account', '普通账号': 'Basic account',
  '如果这个邮箱注册过，重置邮件已经发出': 'If this email has an account, a reset email is on its way', '注册好了。请打开邮箱点确认链接，再回来登录': 'Almost there. Click the link in your email, then come back and log in',
  '请设置新密码': 'Please set a new password', '登录已失效，请重新登录': 'You were logged out. Please log in again', '正在检查登录…': 'Checking login…',
  '演示版：房间改动只保存在这台电脑的浏览器里。': 'Demo: changes are saved only in this browser.', '你打开的是共享房间的链接，进入后会看到正在房间里的人。': 'This is a shared room link. You will see who is inside once you enter.',
  '朋友邀请你进房间，请先登录。联机需要高级账号。': 'A friend invited you. Please log in first. Shared rooms need a Pro account.', '逛逛可以试着布置，但不能保存、上传和联机。': 'As a guest you can try arranging, but not save, upload or join others.',
  '这是联机房间的邀请，需要高级账号。你可以先进自己的房间。': 'This invite needs a Pro account. You can enter your own room for now.', '房间保存在你的账号里。': 'Your room is saved to your account.',
  '这是联机房间的邀请，登录高级账号才能进；先带你看默认房间': 'This invite needs a Pro account. Showing the default room for now',
  // 账号错误
  '邮箱或密码不对': 'Wrong email or password', '这个邮箱已经注册过，直接登录就好': 'This email already has an account. Just log in', '密码至少 8 位': 'Password needs 8+ characters',
  '还没确认邮箱，请先点邮件里的链接': 'Please confirm your email first using the link we sent', '邮箱格式不对': 'That email doesn’t look right', '邮件发得太频繁，过一会儿再试': 'Too many emails. Try again later',
  '操作太频繁，过一会儿再试': 'Too many tries. Try again later', '现在暂停注册': 'Sign-ups are paused', '邮件服务还没配置好': 'Email isn’t set up yet', '新密码不能和旧密码一样': 'New password must differ from the old one',
  '家具库已经满了，先删掉不用的': 'Your furniture library is full. Delete some first', '你的图片空间用完了，先删掉不用的家具': 'Your image space is used up. Delete some furniture first',
  '网站空间暂时满了，请联系我们': 'The site is out of space for now. Please contact us', '图片太大': 'Image too large', '这张图太扁或太窄，用不了': 'This image is too wide or too narrow',
  '图片没有传完整，请重试': 'Upload incomplete. Please try again', '登录过期了，请重新登录': 'Login expired. Please log in again', '房间里东西太多，最多 200 件': 'Too many pieces. 200 at most',
  '网络连不上，请检查后重试': 'Can’t reach the network. Check and retry', '出错了，请稍后再试': 'Something went wrong. Try again later',
  // 上传家具
  '上传家具': 'Upload furniture', '修改家具': 'Edit furniture', '把 PNG 拖到这里': 'Drop a PNG here', '，或按 Ctrl+V 粘贴': ', or paste with Ctrl+V', '选择图片': 'Choose image',
  '最好是透明背景。会自动裁掉空白、压缩大小，原图不超过 10 MB。放进房间后，拿到房间链接的朋友也能看到。': 'A transparent background works best. Empty edges are trimmed and the file is compressed. Up to 10 MB. Friends with your room link can see it.',
  '客厅，家具最大不超过这个范围': 'Living room: furniture can’t be larger than this', '摆放': 'Placement', '放地上': 'On the floor', '放桌上': 'On a table', '挂墙上': 'On the wall', '铺地毯': 'Rug',
  '大小，差不多像': 'About the size of', '杯子': 'a cup', '椅子': 'a chair', '沙发': 'a sofa', '地毯': 'a rug', '最大': 'Maximum', '换一张图': 'Use another image', '取消': 'Cancel', '放进我的家具': 'Add to my furniture',
  '（已到最大：一个客厅）': '(maximum: one living room)', '正在处理图片…': 'Processing image…', '正在保存…': 'Saving…', '正在上传…': 'Uploading…', '原图不能超过 10 MB': 'The original can’t exceed 10 MB',
  '只能上传 PNG 图片': 'Only PNG images can be uploaded', '图片尺寸太大，长边请控制在 8000 像素以内': 'Image too large. Keep the long side under 8000 px', '这张图片打不开，可能已经损坏': 'This image can’t be opened. It may be damaged',
  '这张图是全透明的': 'This image is fully transparent', '这张图的背景不透明，放进房间会是一个方块。想要家具形状，请先去掉背景再传。': 'This image has a solid background and will look like a box. Remove the background first for a furniture shape.',
  '已自动裁掉四周的透明空白。': 'Transparent edges were trimmed.', '图片处理失败，换一张试试': 'Couldn’t process this image. Try another', '已放进我的家具，拖动可换位置': 'Added to your furniture. Drag to move it', '已修改': 'Updated', '已删除': 'Deleted',
  // 保存与账号
  '另一台设备保存过更新的布置。要用哪一份？': 'Another device saved a newer layout. Which one do you want?', '用这台的': 'This one', '用另一台的': 'The other one', '还没保存到账号': 'Not saved to your account yet',
  '链接有误，还没保存': 'The link has a problem. Not saved', '逛逛时不能保存，注册后会带上现在的布置': 'Guests can’t save. Sign up and this layout comes with you', '已保存到账号': 'Saved to your account',
  '保存失败：浏览器不允许本地存储': 'Couldn’t save: this browser blocks local storage', '布置先留着，注册后会带进账号': 'Kept for now. Sign up and it moves into your account', '有未保存的改动。': 'You have unsaved changes.',
  '保存并退出': 'Save and exit', '不保存': 'Don’t save', '有未保存的改动，退出登录会丢掉。': 'Logging out will lose unsaved changes.',
  '这台电脑上有一份没传到账号的布置，另一台设备也保存过。要用哪一份？': 'This computer has a layout that wasn’t uploaded, and another device saved too. Which one do you want?',
  // 网页窗口
  '在新标签页打开': 'Open in new tab', '页面空白？这个网站可能不允许嵌入。': 'Blank page? This site may not allow embedding.', '返回': 'Back', '设为家具链接': 'Make this the link', '换网址': 'Change page',
  '粘贴想看的网页地址': 'Paste the address of the page', '打开': 'Open', '一起看的人会跟着换，家具绑定的链接不变。': 'Everyone watching with you will follow. The furniture link stays the same.',
  '只在这个窗口里换，家具绑定的链接不变。': 'Changes only this window. The furniture link stays the same.', '请粘贴一个网页地址': 'Please paste a web address',
  '短链接打不开，请先在浏览器里打开它，再复制完整地址': 'Short links don’t work. Open it in your browser first, then copy the full address', '已经是这个网页': 'Already on this page',
  '只支持 http 或 https 网页链接': 'Only http or https links are supported', '这个链接不完整，例如 example.com': 'This link is incomplete, e.g. example.com', '本地演示内容': 'Demo content',
  '缩回屏幕': 'Back to screen', '家具模式': 'Furniture mode', '隐藏': 'Hide', '关闭': 'Close', '已隐藏': 'hidden', '已打开的网页': 'Open pages', '这个浏览器不支持全屏': 'This browser doesn’t support full screen', 'iPhone 网页不能直接全屏：点地址栏里的「aA」或「…」选「隐藏工具栏」；或者「分享 → 添加到主屏幕」，从主屏幕图标打开就是全屏。': 'iPhone web pages can’t go full screen. Tap “aA” or “…” in the address bar and choose Hide Toolbar, or use Share → Add to Home Screen and open it from the icon for full screen.',
  '退出一起看': 'Stop watching together', '已退出，继续自己看': 'Left. Keep watching on your own', '电视、电脑、平板、手机都在用': 'The TV, laptop, tablet and phone are all in use',
  '共享这个网页': 'Share this page', '别的网站不让我们读取画面，需要你打开它再选一次。': 'Other sites don’t let us read their content. Open it, then pick it again.', '1. 打开网页': '1. Open page', '2. 选它来共享': '2. Pick it to share',
  '第 2 步选“标签页”里的这个网页，要声音就勾上“共享音频”。': 'In step 2 choose this page under “Tab”. Tick “Share audio” for sound.',
  // 共享
  '打开网页': 'Open page', '共享屏幕 · 文字清楚': 'Share screen · sharp text', '网页、文档、设计稿': 'Web pages, documents, designs', '共享屏幕 · 视频流畅': 'Share screen · smooth video', '视频、动画、游戏': 'Video, animation, games',
  '共享手机屏幕': 'Share phone screen', '浏览器不支持，看替代办法': 'Not supported here. See alternatives', '放照片': 'Show photos', '可以一次选多张，不上传': 'Pick several at once. Nothing is uploaded',
  '放我的视频': 'Play my video', '从这台电脑选，不上传': 'From this computer. Nothing is uploaded', '共享到哪件产品': 'Share to which device', '房间里还没有电视、电脑、平板或手机': 'There’s no TV, laptop, tablet or phone in the room yet',
  '请选择图片': 'Please choose images', '这个浏览器不能放照片，请更新浏览器': 'This browser can’t show photos. Please update it', '这张图片打不开': 'This image can’t be opened', '你的照片': 'Your photos', '上一张': 'Previous', '下一张': 'Next', '照片': 'Photos',
  '这个浏览器不能共享屏幕，请用电脑上的 Chrome 或 Edge': 'This browser can’t share the screen. Use Chrome or Edge on a computer', '屏幕共享没有打开': 'Screen sharing didn’t start', '你的屏幕': 'Your screen', '画面和声音': 'Picture and sound', '只有画面': 'Picture only',
  '屏幕共享已停止': 'Screen sharing stopped', '屏幕': 'Screen', '正在共享画面和声音': 'Sharing picture and sound', '正在共享画面，没有声音。要声音请选标签页或整个屏幕，并勾选“共享音频”': 'Sharing picture without sound. For sound, pick a tab or the whole screen and tick “Share audio”',
  '放映': 'Video', '这个视频格式浏览器放不了，建议用 mp4': 'This browser can’t play this format. Try mp4', '已停止': 'Stopped',
  '手机怎么共享屏幕': 'Sharing from a phone', '手机和平板的浏览器不允许网页读取屏幕，可以这样代替：': 'Phone and tablet browsers don’t let websites capture the screen. Try these instead:',
  '：把截图、作品放到房间的平板或手机里，朋友马上看到。': ': put screenshots or work on the room’s tablet or phone, and friends see it right away.', '录屏后放': 'Record, then play',
  '：用系统自带的录屏录一段，再点“放我的视频”。': ': record with your phone’s screen recorder, then use “Play my video”.', '旁边有电脑': 'A computer nearby', '：把手机投屏到电脑，再从电脑共享那个窗口，就是实时的。': ': mirror the phone to the computer and share that window for a live view.', '知道了': 'Got it',
  // 联机
  '房主更新了房间': 'The host updated the room', '联机需要高级账号': 'Shared rooms need a Pro account', '正在连接…': 'Connecting…', '联机组件没加载出来，刷新重试': 'Couldn’t load the room service. Refresh to retry',
  '房主还没来，先看到的是默认房间': 'The host isn’t here yet, so this is the default room', '连不上房间服务器，正在重试…': 'Can’t reach the room server. Retrying…', '联机要从线上网址打开': 'Open the online address to join others',
  '还没有配置联机服务': 'The room service isn’t set up', '联机需要高级账号，普通账号可以布置自己的房间': 'Shared rooms need a Pro account. Basic accounts can arrange their own room',
  '把链接发给朋友，打开就能进这个房间。只有你能布置，朋友可以使用。': 'Send this link to friends to bring them in. Only you can arrange the room; friends can use it.', '你离线时，朋友看不到最新的布置。': 'While you’re offline, friends won’t see your latest layout.',
  '复制链接': 'Copy link', '已复制': 'Copied', '连接中': 'connecting', '重连中': 'reconnecting', '视频连不通，重试中': 'video not connecting, retrying', '看屏幕': 'Watch screen', '看照片': 'View photos', '看放映': 'Watch video',
  '直连': 'direct', '中转': 'relay', '没有麦克风权限，可在地址栏左侧允许': 'No mic permission. Allow it from the left of the address bar', '麦克风打不开': 'The mic can’t be opened',
  '这个浏览器不能把视频放给朋友，请用 Chrome 或 Edge': 'This browser can’t play videos for friends. Use Chrome or Edge', '房间已满': 'Room full', '你在另一台设备上打开了这个房间': 'You opened this room on another device', '你在另一台设备上打开了这个房间，这里已退出，牌局和裁判已交给那台设备。想回到这台设备，重新进入房间就行。': 'You opened this room on another device, so this one has left. The game and the dealer role moved to that device. To come back here, enter the room again.', '你在另一台设备上打开了这个房间，这里已退出，牌桌座位已交给那台设备。想回到这台设备，重新进入房间就行。': 'You opened this room on another device, so this one has left. Your seat at the card table moved to that device. To come back here, enter the room again.', '这个房间已经满 6 人了，稍后再试。': 'This room already has 6 people. Try again later.',
  // 一起看
  '浏览器拦住了自动播放，点一下播放器就会跟上': 'The browser blocked autoplay. Click the player to catch up', '还没开始': 'Not started', '同伴在听另一首，切到同一首会自动对上': 'Your friend is on another track. Switch to the same one to sync',
  '播放、暂停、进度会同步': 'Play, pause and position stay in sync', '对齐': 'Sync now', '滚动会同步': 'Scrolling stays in sync', '跳到几分几秒': 'Jump to time', '时间写成 12:30 这样': 'Write the time like 12:30',
  '一起播放': 'Play together', '一起暂停': 'Pause together', '用这里的按钮才会同步，播放器自己的按钮只影响自己': 'Only these buttons sync. The player’s own buttons affect just you',
  '这个网站自带协作：绑定同一个协作链接，内容会由它自己同步': 'This site has its own collaboration. Link the same shared file and it syncs itself', '这个网站各看各的': 'Everyone browses this site separately',
  '改为共享这个网页': 'Share this page instead', '换成具体一集的链接（带 ep），就能一起播放': 'Use a single-episode link (with “ep”) to play together', '绑定具体视频的链接，就能一起播放': 'Link a specific video to play together',
  // 摄像头
  '当前打开方式不支持摄像头，需要 https 网址或 localhost': 'The camera needs an https address or localhost', '摄像头已断开': 'Camera disconnected', '没有摄像头权限，可在地址栏左侧的网站权限里允许': 'No camera permission. Allow it in site settings left of the address bar',
  '没有找到摄像头': 'No camera found', '摄像头正被其他程序占用': 'The camera is in use by another app', '摄像头打不开': 'The camera can’t be opened',
  // 铺装、区域、家具
  '浅木板': 'Light oak', '竖木板': 'Vertical oak', '深木板': 'Dark wood', '水磨石': 'Terrazzo', '绿格': 'Green check', '橙砖': 'Orange tile', '十字花': 'Cross print', '绿条纹': 'Green stripe', '奶油': 'Cream',
  '工作区': 'Work area', '影音区': 'Media area', '茶歇角': 'Tea corner', '阅读区': 'Reading area', '音乐角': 'Music corner', '入口': 'Entrance', '露台': 'Terrace',
  '扶手椅': 'Armchair', '摊开的书': 'Open book', '一摞书': 'Stack of books', '餐椅': 'Dining chair', '挂钟': 'Wall clock', '衣帽架': 'Coat rack', '料理台': 'Kitchen counter', '格纹地垫': 'Check mat', '书桌': 'Desk',
  '台灯': 'Desk lamp', '抽屉柜': 'Drawers', '画架': 'Easel', '落地灯': 'Floor lamp', '冰箱': 'Fridge', '吉他': 'Guitar', '耳机': 'Headphones', '电子琴': 'Keyboard', '笔记本电脑': 'Laptop', '躺椅': 'Lounger',
  '矮书柜': 'Low bookcase', '咖啡杯': 'Mug', '挂画': 'Painting', '手机': 'Phone', '绿植': 'Plant', '花箱': 'Planter', '拼布坐墩': 'Patchwork pouf', '方牌桌': 'Card table', '规则': "Rules", '返回牌桌': "Back to table", '掼蛋规则': "Guandan rules", '掼蛋规则和牌型图示': "Guandan rules with examples", '怎么赢': "How to win", '四个人两两一队，坐对面的是队友（对家）。每局先把 27 张牌出完的是头游，然后是二游、三游、末游。': "Four players in two teams; your partner sits opposite you. Whoever plays all 27 cards first is 1st, then 2nd, 3rd and last.", '按名次升级，从 2 一路打到 A，先过 A 的队赢下整场。': "Teams level up by finishing order, from 2 all the way to A. The first team to pass A wins the match.", '牌的大小': "Card order", '两副牌共 108 张。单张从小到大：': "Two decks, 108 cards. Singles from low to high:", '级牌就是本局打的点数（这里以打 2 为例），比 A 还大，牌上标「级」。': "The level card is the rank being played this round (here: 2). It beats A and is marked 级.", '红心级牌叫「逢人配」，标「配」，可以当成除大小王以外的任意一张牌来凑牌型。': "The heart level card is wild (marked 配). It can stand in for any card except jokers.", '三张 8（红心 2 当 8）': "Three 8s (heart 2 as an 8)", '牌型': "Combinations", '顺子：5 张连着': "Straight: 5 in a row", '钢板：两个连着的三张': "Plate: two triples in a row", '压牌要出同一种牌型、同样张数、更大的牌。顺子里 A 可以接 K，也可以当 1 接 2。': "To beat a play, use the same combination with the same number of cards, but higher. In straights, A can follow K or act as 1 before 2.", '4 张炸弹': "4-card bomb", '5 张炸弹': "5-card bomb", '天王炸：四张王': "Joker bomb: all four jokers", '炸弹能压任何普通牌型。炸弹之间先比大小等级，同一等级再比点数：': "A bomb beats any normal play. Between bombs, compare the tier first, then the rank:", '4 张炸': "4 cards", '5 张炸': "5 cards", '6 张炸': "6 cards", '10 张炸': "10 cards", '第一局随机一人先出；之后由进贡的人先出。': "A random player leads the first round; after that, the player who paid tribute leads.", '轮到你时，出一手能压过上一手的牌，或者点「不出」。': "On your turn, play something that beats the last play, or tap Pass.", '其他人都不要，最后出牌的人重新出，牌型随意。': "If everyone passes, the last player to play leads again with any combination.", '有人出完了，其他人可以接着压他最后那手；都不要就由他的对家接着出，叫「接风」。': "When someone goes out, others may still beat their last play. If nobody does, their partner leads next.", '出错了可以点「撤回」，按出牌顺序退回。': "Made a mistake? Tap Undo to take plays back in order.", '升级': "Leveling up", '升 3 级': "+3 levels", '升 2 级': "+2 levels", '升 1 级': "+1 level", '看头游的队友排第几，头游这队升级，下一局打他们的级。': "The team that finishes 1st levels up, by how well the partner places. The next round is played at their level.", '打 A 时，要拿头游并且队友不是末游才算过 A，赢下整场；连续三次没过会回到 2。': "At A, a team must finish 1st with the partner not last to pass A and win. Fail three times and the team drops back to 2.", '最大的一张': "highest card", '10 或更小': "10 or lower", '从第二局开始，上一局的末游要把手里最大的一张给头游（红心级牌不算），头游再还一张 10 或更小的牌（不能是王和红心级牌）。进贡的人先出。': "From the second round, last place gives 1st their highest card (not the heart level card). 1st returns a card of 10 or lower (no jokers or heart level card). The tribute payer leads.", '双下：头游和二游是同一队，另外两人各进贡一张，大的给头游、小的给二游，进贡大牌的人先出。': "Double down: if 1st and 2nd are teammates, both opponents pay tribute. The higher card goes to 1st, the lower to 2nd, and the one who gave the higher card leads.", '抗贡：要进贡的人手里加起来有两张大王，就不用进贡，头游先出。': "No tribute: if the payers hold both red jokers between them, nobody pays and 1st leads.", '流苏方地毯': 'Square fringed rug', '圆点坐墩': 'Dotted pouf', '十字花坐墩': 'Cross-stitch pouf', '格子坐墩': 'Check pouf', '条纹坐墩': 'Striped pouf', '阅读桌': 'Reading desk', '唱片封套': 'Record sleeve',
  '唱片柜': 'Record cabinet', '花地毯': 'Floral rug', '书架': 'Bookshelf', '鞋柜': 'Shoe cabinet', '小盆栽': 'Small plant', '绿沙发': 'Green sofa', '绿沙发（背面）': 'Green sofa (back)', '音箱': 'Speaker', '音响': 'Speaker',
  '圆凳': 'Stool', '圆木茶几': 'Round coffee table', '平板': 'Tablet', '茶壶': 'Teapot', '圆餐桌': 'Round dining table', '电视柜': 'TV stand', '电视': 'TV', '花瓶': 'Vase', '黄木椅': 'Yellow chair', '黄木椅（背面）': 'Yellow chair (back)',
  '哔哩哔哩': 'Bilibili', '网易云音乐': 'NetEase Music', '朋友': 'Friend', '你': 'You', '房主': 'Host', '家具': 'Furniture',
  // 管理页
  '共此刻 管理页': 'KAIROS Admin', '刷新': 'Refresh', '正在检查权限…': 'Checking access…', '用量': 'Usage', '账号': 'Accounts', '上一页': 'Previous', '下一页': 'Next', '身份': 'Type', '上次保存': 'Last saved',
  '上传的图片': 'Uploaded images', '全部，最新在前': 'All, newest first', '看全部': 'Show all', '搜邮箱或昵称': 'Search email or nickname', '还没有配置账号服务。': 'The account service isn’t set up.', '请重试': 'please retry',
  '数据库': 'Database', '中转流量': 'Relay traffic', '暂时查不到': 'Unavailable', '（本机试用显示的是示例数字）': '(sample numbers in local trial)', '中转用量要配好 Cloudflare 查询密钥才会显示。': 'Relay usage appears once the Cloudflare query key is set.',
  '高级': 'Pro', '普通': 'Basic', '改为普通': 'Make Basic', '升级高级': 'Make Pro', '已修改，对方重新登录或刷新后生效': 'Updated. Takes effect when they refresh or log in again', '看图片': 'Images', '没有找到': 'Nothing found',
  '还没有上传的图片': 'No uploads yet', '请先在共此刻首页登录管理员账号，再刷新这页。': 'Log in with an admin account on the KAIROS home page, then refresh.', '这个账号不是管理员。': 'This account isn’t an admin.',
  '加载失败，请检查网络后刷新。': 'Couldn’t load. Check your network and refresh.', '加载失败，请重试': 'Couldn’t load. Please retry', '没有上传': 'No uploads',
  // 连接检测
  '共此刻 连接检测': 'KAIROS connection check', '大约半分钟，检测完点复制，把结果发给房主。不会打开摄像头，也不会记录你的 IP。': 'Takes about half a minute. Copy the result and send it to the host. The camera stays off and your IP isn’t recorded.',
  '检测中…': 'Checking…', '复制结果': 'Copy result', '请手动复制': 'Please copy manually', '结论：房间进不去，需要换网络。': 'Result: the room can’t be reached. Try another network.', '结论：可以进房间，直连不通时能走中转。': 'Result: you can join, and the relay works if direct fails.',
  '结论：可以进房间，视频大概率能直连，最终以实际通话为准。': 'Result: you can join and video will most likely connect directly. A real call is the final test.', '结论：可以进房间，但视频可能连不通，需要中转。': 'Result: you can join, but video may need a relay.',
  // 演示内容
  '把链接放在桌上': 'Put the link on the desk', '演示文章，由项目组撰写': 'Demo article by the project team', '房间会替人记住': 'Rooms remember for us', '看得见，又不打扰': 'Visible, not intrusive', '留给自己布置': 'Yours to arrange',
  '找一本书时，我们很少先想书名。更常见的是想起它放在哪里：窗边那张桌子，压在杯子下面。位置本身就是一种记忆。': 'When we look for a book, we rarely think of its title first. We remember where it is: the table by the window, under a cup. Place is a kind of memory.',
  '浏览器里的链接没有位置。标签页排成一行，越开越窄，最后只剩图标。我们知道那篇文章还开着，却要一个一个点过去。': 'Links in a browser have no place. Tabs line up and shrink until only icons are left. We know the article is still open, yet we click through them one by one.',
  '在房间里，用途和地点常常绑在一起。书桌用来做事，沙发用来看片，靠窗的地方适合读点长的东西。走到那里，人就知道接下来要做什么。': 'In a room, use and place go together. The desk is for work, the sofa for films, the window seat for longer reads. Walk there and you know what comes next.',
  '如果网页也有这样的位置，找内容就可以从“搜索”变成“走过去”。设计稿在书桌的电脑上，视频在电视里，文章摊在阅读桌。不需要菜单，家具自己就是目录。': 'If web pages had places too, finding things could change from “search” to “walk over”. Designs on the desk laptop, videos on the TV, articles on the reading desk. No menu needed: the furniture is the index.',
  '和朋友在同一个屋子里，不必一直说话。有人在画图，有人在看电影，抬头能看见就够了。想加入的时候再走近一点。': 'In the same room with friends, you don’t have to keep talking. One draws, another watches a film, and seeing each other is enough. Come closer when you want to join.',
  '网络上的“在一起”往往要求更多：开摄像头、共享屏幕、及时回复。而房间提供的是另一种距离，彼此可见，各做各的。': '“Together” online usually asks for more: cameras on, screens shared, quick replies. A room offers another distance: visible to each other, each doing their own thing.',
  '别人的房间再好看，也不如自己摆过的顺手。把常用的网站放在哪件家具上，墙面换成什么花纹，这些小决定会慢慢变成使用习惯。': 'However nice someone else’s room is, your own arrangement feels better. Which piece holds which site, which pattern goes on the wall: small choices slowly become habits.',
  '所以，不妨从一张桌子开始。把最近想读的那一页，放上去。': 'So start with one desk. Put the page you’ve been meaning to read on it.',
  '设计稿': 'Design board', '房间导航构思': 'Room navigation ideas', '＋ 便签': '＋ Note', '拖动移动，双击改字': 'Drag to move, double-click to edit', '空间即界面\n不用菜单找内容，走到那个角落就好': 'Space is the interface\nNo menus: just walk to that corner',
  '工作桌 → 设计稿': 'Work desk → designs', '电视 → 视频': 'TV → videos', '阅读桌 → 文章': 'Reading desk → articles', '待定：网页收起后，怎样让人知道它还开着？': 'Open question: once a page is tucked away, how do people know it’s still open?',
  '颜色': 'Color', '新便签': 'New note', '林间溪流': 'Forest stream', '林间溪流动画': 'Forest stream animation', '播放': 'Play', '暂停': 'Pause', '重播': 'Replay', '进度': 'Progress',
};
const VERB = { '共享屏幕': 'is sharing the screen', '放视频': 'is playing a video', '放照片': 'is showing photos' }, OF = { '的屏幕': '’s screen', '的放映': '’s video', '的照片': '’s photos', '的图片': '’s images' };
const who = s => s === '你' ? 'You' : tr(s), are = s => s === '你' ? 'are' : 'is';
const LINES = { '浏览器': 'Browser', '网站': 'Website', '房间服务': 'Room service', '穿透': 'Direct', '中转': 'Relay' };
const P = [
  [/^(.+?)正在(共享屏幕|放视频|放照片)$/, (m, a, b) => `${who(a)} ${a === '你' ? VERB[b].replace('is', 'are') : VERB[b]}`],
  [/^(.+?)开始(共享屏幕|放视频|放照片)$/, (m, a, b) => `${who(a)} started ${{ 共享屏幕: 'sharing the screen', 放视频: 'playing a video', 放照片: 'showing photos' }[b]}`],
  [/^(.+?)(的屏幕|的放映|的照片|的图片)$/, (m, a, b) => a === '你' ? 'Your ' + OF[b].slice(2) : who(a) + OF[b]],
  [/^(.+?)正在用这件产品$/, (m, a) => `${who(a)} ${are(a)} using this device`], [/^(.+?)正在用$/, (m, a) => `In use by ${who(a)}`],
  [/^(.+) 官方播放器$/, (m, a) => `Official ${tr(a)} player`], [/^(.+)换了网页$/, (m, a) => `${who(a)} changed the page`], [/^已在新标签页打开(.+)$/, (m, a) => `Opened ${tr(a)} in a new tab`],
  [/^正在和(.+)一起看$/, (m, a) => `Watching with ${who(a)}`], [/^和(.+)一起看$/, (m, a) => `With ${who(a)}`], [/^(.+)和你一起看$/, (m, a) => `${a.split('、').map(who).join(', ')} watching with you`],
  [/^(.+)离开了，你可以继续自己看$/, (m, a) => `${who(a)} left. You can keep watching on your own`], [/^(.+)换成了新网页$/, (m, a) => `${tr(a)} now shows a new page`], [/^(.+)结束了$/, (m, a) => `${tr(a)} ended`],
  [/^(修改|删除)(?!“)(.+)$/, (m, a, b) => `${a === '修改' ? 'Edit' : 'Delete'} ${tr(b)}`],
  [/^一起看 (.+)$/, (m, a) => `Watch ${tr(a)} together`], [/^一起看$/, () => 'Watch together'], [/^打开(.+)$/, (m, a) => `Open ${tr(a)}`], [/^头像 (\d+)$/, (m, a) => `Avatar ${a}`],
  [/^我的 (\d+)(\/\d+)?$/, (m, a, b) => `Mine ${a}${b || ''}`], [/^(\d+) 人$/, (m, a) => `${a} ${a === '1' ? 'person' : 'people'}`], [/^(\d+) 人在线$/, (m, a) => `${a} online`], [/^在线$/, () => 'online'],
  [/^现在 (\d+) 人，最多 (\d+) 人$/, (m, a, b) => `${a} here now, ${b} at most`], [/^(\d+) 帧$/, (m, a) => `${a} fps`], [/^(.+)（我）$/, (m, a) => `${tr(a)} (me)`], [/^(.+)：(直连|中转)$/, (m, a, b) => `${who(a)}: ${W[b]}`],
  [/^宽 ([\d.]+) 米 · 高 ([\d.]+) 米(.*)$/, (m, a, b, c) => `${a} m wide · ${b} m tall${c ? ' ' + tr(c) : ''}`],
  [/^删除“(.+)”？(?:房间里的 (\d+) 件也会一起移走。)?删除后不能撤销。$/, (m, a, b) => `Delete “${a}”?${b ? ` The ${b} in your room will be removed too.` : ''} This can’t be undone.`],
  [/^删除“(.+)”？对方房间里的也会消失，不能撤销。$/, (m, a) => `Delete “${a}”? It disappears from their room too. This can’t be undone.`], [/^把 (.+) 改为普通账号？之后不能再进联机房间。$/, (m, a) => `Make ${a} a Basic account? They won’t be able to join shared rooms.`],
  [/^没存到账号：(.+)。这台电脑上先留着$/, (m, a) => `Not saved to your account: ${tr(a)}. Kept on this computer for now`], [/^没成功：(.+)$/, (m, a) => `Didn’t work: ${tr(a)}`],
  [/^(播放中|已暂停) ([\d:]+)$/, (m, a, b) => `${a === '播放中' ? 'Playing' : 'Paused'} ${b}`], [/^(.+?)(播放到|暂停在) ([\d:]+)$/, (m, a, b, c) => `${who(a)} ${b === '播放到' ? 'played from' : 'paused at'} ${c}`],
  [/^(.+?)：(.+)$/, (m, a, b) => W[b] || /^一起看|^看/.test(b) ? `${who(a)}: ${tr(b)}` : m],
  [/^账号（高级 (\d+) 个）$/, (m, a) => `Accounts (${a} Pro)`], [/^家具图片（(\d+) 件）$/, (m, a) => `Furniture images (${a})`], [/^中转流量，(.+)$/, (m, a) => `Relay traffic, ${a}`],
  [/^中转到 50%、80%、95% 会发邮件；到 (\d+)% 自动停发，避免产生费用。(.*)$/, (m, a, b) => `Emails go out at 50%, 80% and 95%. At ${a}% the relay stops automatically to avoid charges.${b ? ' ' + tr(b) : ''}`],
  [/^(\d+) 件，(.+)$/, (m, a, b) => `${a} ${a === '1' ? 'piece' : 'pieces'}, ${b}`], [/^(.+?)在唱歌?$/, (m, a) => `${who(a)} is singing`], [/^(.+?)拿起了话筒$/, (m, a) => `${who(a)} took the mic`], [/^话筒在(.+?)手里，等唱完再拿$/, (m, a) => `${who(a)} has the mic. Wait until they’re done`], [/^(.+?)先拿到了话筒$/, (m, a) => `${who(a)} got the mic first`], [/^已点《(.+)》$/, (m, a) => `Queued “${tr(a)}”`], [/^已点 (\d+)$/, (m, a) => `Queue ${a}`], [/^第 (\d+) 首$/, (m, a) => `No. ${a}`], [/^第 (\d+) \/ (\d+) 句$/, (m, a, b) => `Line ${a} of ${b}`], [/^(\d+) 分$/, (m, a) => `${a} pts`], [/^(\d+:\d+) · 歌词没有时间$/, (m, a) => `${a} · lyrics not timed`], [/^(\d+:\d+) · 没有歌词$/, (m, a) => `${a} · no lyrics`], [/^📢 (.+) 在广播$/, (m, a) => `📢 ${a} is broadcasting`], [/^(.+)，管理员$/, (m, a) => `${tr(a)}, admin`],
  [/^正常，(\d+)KB 用时 (\d+)ms$/, (m, a, b) => `OK, ${a} KB in ${b} ms`], [/^正常，建立 (\d+)ms，往返 (\d+)ms(?:（(.+)）)?$/, (m, a, b, c) => `OK, ${a} ms to connect, ${b} ms round trip${c ? ` (${c})` : ''}`],
  [/^正常 (\d+)ms$/, (m, a) => `OK ${a} ms`], [/^不通$/, () => 'blocked'], [/^连不上$/, () => 'can’t connect'], [/^打不开或太慢$/, () => 'unreachable or too slow'], [/^要不到通行证（需要先在这个浏览器登录高级账号）$/, () => 'no pass (log in with a Pro account in this browser first)'],
  [/^至少两个人坐下才能发牌（现在 (\d+) 人）$/, (m, a) => `At least two players to deal (${a} now)`], [/^\+(\d+) 待摸$/, (m, a) => `+${a} to draw`], [/^摸 (\d+) 张$/, (m, a) => `Draw ${a}`],
  [/^要摸 (\d+) 张，或者接着压$/, (m, a) => `Draw ${a}, or stack`], [/^要摸 (\d+) 张$/, (m, a) => `You must draw ${a}`], [/^抓 (.+) 没喊 Uno$/, (m, a) => `Catch ${tr(a)}: no Uno`],
  [/^得分　(.+)$/, (m, a) => 'Score  ' + a.split('　').map(x => x.replace(/^(.+) (\d+)$/, (q, n, p) => `${tr(n)} ${p}`)).join('  ')],
  [/^(.+?)出完了，赢下这一局，得 (\d+) 分$/, (m, a, b) => `${who(a)} played their last card and wins ${b} points`], [/^(.+?)喊了 Uno！(.*)$/, (m, a, b) => `${who(a)} called Uno!${b ? ' ' + tr(b.trim()) : ''}`],
  [/^(.+?)被跳过$/, (m, a) => `${who(a)} is skipped`], [/^(.+?)反转了方向$/, (m, a) => `${who(a)} reversed direction`], [/^(.+?)摸 (\d+) 张，跳过$/, (m, a, b) => `${who(a)} draws ${b} and is skipped`],
  [/^(.+?)要摸 (\d+) 张，或者接着压$/, (m, a, b) => `${who(a)} must draw ${b}, or stack`], [/^(.+?)摸了 (\d+) 张$/, (m, a, b) => `${who(a)} drew ${b}`], [/^(.+?)不出$/, (m, a) => `${who(a)} passed`],
  [/^(.+?)现在是裁判$/, (m, a) => `${who(a)} is now the dealer`], [/^(.+?)先出$/, (m, a) => `${who(a)} goes first`], [/^(.+?)加入了(，发 7 张牌)?$/, (m, a) => `${who(a)} joined`], [/^(.+?)离开了牌局$/, (m, a) => `${who(a)} left the game`], [/^(.+?)换了位置$/, (m, a) => `${who(a)} moved seats`],
  [/^(.+?)接手了(.+)的座位$/, (m, a, b) => `${who(a)} took over ${tr(b)}'s seat`], [/^(.+?)抓到(.+?)没喊 Uno，罚摸 2 张$/, (m, a, b) => `${who(a)} caught ${tr(b)} without Uno: draw 2`],
  [/^(.+?)反转，两个人时等于跳过，再出一张$/, (m, a) => `${who(a)} reversed: with two players that's a skip, play again`],
  [/^楼([上下]) (\d+) 人$/, (m, a, b) => `${b} ${a === '上' ? 'upstairs' : 'downstairs'}`], [/^([\d.]+) 小时$/, (m, a) => `${a} h`], [/^约 ([\d.]+) (分钟|小时)$/, (m, a, b) => `about ${a} ${b === '分钟' ? 'min' : 'h'}`], [/^不到 1 分钟$/, () => 'less than a minute'],
  [/^种下了(.+)，记得浇水$/, (m, a) => `Planted ${tr(a).toLowerCase()}. Remember to water it`], [/^浇好了，(.+)后长大$/, (m, a) => `Watered. It grows in ${tr(a)}`], [/^水浇过了，(.+)后(成熟|长大一点)$/, (m, a, b) => `Watered. ${b === '成熟' ? 'Ripe' : 'Grows'} in ${tr(a)}`],
  [/^收了一篮(.+)$/, (m, a) => `You picked a basket of ${tr(a).toLowerCase()}`], [/^(.+?)种下了(.+)$/, (m, a, b) => `${a} planted ${tr(b).toLowerCase()}`], [/^(.+?)给(.+)浇了水$/, (m, a, b) => `${a} watered the ${tr(b).toLowerCase()}`], [/^(.+?)收了一篮(.+)$/, (m, a, b) => `${a} picked a basket of ${tr(b).toLowerCase()}`],
  [/^连着弹对 (\d+) 个$/, (m, a) => `${a} in a row`], [/^弹对 (\d+) \/ (\d+) 个音$/, (m, a, b) => `${a} of ${b} notes`], [/^最多连着弹对 (\d+) 个$/, (m, a) => `Best streak ${a}`], [/^(.+)在弹琴$/, (m, a) => `${a} is playing the piano`],
];
function tr(s) {
  if (lang !== 'en' || !s || !/[一-鿿]/.test(s)) return s;
  const t = s.trim(); if (W[t] != null) return s.replace(t, W[t]);
  if (t.includes('\n')) return s.split('\n').map(line).join('\n');
  for (const [r, f] of P) { const m = t.match(r); if (m) { const o = f(...m); if (o !== t) return s.replace(t, o); } }
  if (t.includes(' · ')) return s.replace(t, t.split(' · ').map(x => tr(x)).join(' · '));
  return s;
}
function line(l) { const m = l.match(/^(浏览器|网站|房间服务|穿透|中转)\s+(.*)$/); if (!m) return tr(l); let a = LINES[m[1]], r = m[2]; if (m[1] === '穿透') { const k = r.match(/^(\S+)\s+(.*)$/); if (k) { a += ' ' + (k[1] === '小米' ? 'Xiaomi' : k[1]); r = k[2]; } } return a.padEnd(18) + tr(r); }
tr.lines = s => lang === 'en' ? s.split('\n').map(line).join('\n') : s;

/* 把页面里的文字换掉：记住原文，切回中文时还原 */
const orig = new WeakMap(), ATTR = ['placeholder', 'aria-label', 'title', 'alt'], SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|IFRAME|VIDEO)$/;
const one = s => s.includes('\n') ? s.split('\n').map(line).join('\n') : tr(s);
function text(n) {
  const p = n.parentElement; if (!p || SKIP.test(p.tagName) || p.closest('[data-noi18n]')) return;
  let o = orig.get(n); if (!o || o.out !== n.data) { if (!/[一-鿿]/.test(n.data) && !o) return; o = { zh: o && o.out === n.data ? o.zh : n.data }; orig.set(n, o); }
  const v = lang === 'en' ? one(o.zh) : o.zh; o.out = v; if (n.data !== v) n.data = v;
}
function attr(el, a) {
  const k = 'i18n' + a, cur = el.getAttribute(a); if (cur == null) return; let o = el[k];
  if (!o || o.out !== cur) { if (!o && !/[一-鿿]/.test(cur)) return; o = el[k] = { zh: cur }; }
  const v = lang === 'en' ? tr(o.zh) : o.zh; o.out = v; if (cur !== v) el.setAttribute(a, v);
}
function walk(root) {
  if (root.nodeType === 3) return text(root); if (root.nodeType !== 1) return;
  for (const a of ATTR) if (root.hasAttribute?.(a)) attr(root, a); if (SKIP.test(root.tagName)) return;
  const it = document.createTreeWalker(root, 5); let n; while ((n = it.nextNode())) { if (n.nodeType === 3) text(n); else for (const a of ATTR) if (n.hasAttribute(a)) attr(n, a); }
}
let busy = false;
const mo = new MutationObserver(list => { if (busy) return; busy = true; try { for (const m of list) { if (m.type === 'characterData') text(m.target); else if (m.type === 'attributes') attr(m.target, m.attributeName); else m.addedNodes.forEach(walk); } } finally { busy = false; } });
function apply() {
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN'; document.documentElement.classList.toggle('en', lang === 'en');
  busy = true; try { walk(document.body); if (!document.i18nTitle) document.i18nTitle = document.title; document.title = lang === 'en' ? tr(document.i18nTitle) : document.i18nTitle; } finally { busy = false; }
  document.querySelectorAll('.langBtn').forEach(b => { b.textContent = lang === 'en' ? '中文' : 'EN'; b.setAttribute('aria-label', lang === 'en' ? '切换到中文' : 'Switch to English'); });
}
function set(l) { lang = l; try { localStorage.setItem(KEY, l); } catch {} const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.set('lang', l); history.replaceState(history.state, '', u); } apply(); }
function start() {
  const st = document.createElement('style'); st.textContent = 'html.en h1,html.en h2{font-family:Georgia,"Times New Roman",serif;letter-spacing:0}'; document.head.append(st);
  apply(); mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
  document.addEventListener('click', e => { const b = e.target.closest?.('.langBtn'); if (b) set(lang === 'en' ? 'zh' : 'en'); });
  addEventListener('storage', e => { if (e.key === KEY && (e.newValue === 'en' || e.newValue === 'zh') && e.newValue !== lang) { lang = e.newValue; apply(); } });   // 房间里的演示网页跟着切换
}
if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
return { tr, get lang() { return lang; }, set };
})();
