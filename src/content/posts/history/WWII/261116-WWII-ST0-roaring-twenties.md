---
title: WWII-专题0 咆哮的二十年代
description: 西线停火之后，世界并没有立刻走进教科书里的大萧条与第二次世界大战。在 1919 到 1929 这十年里，汽车、广播、有声电影、爵士乐与摩登女郎把现代都市生活一次推上了舞台；纽约在禁酒令与杠杆炒股里吹起全民发财梦，魏玛柏林则在借来的资金上跳出一场最先锋也最脆弱的午夜狂欢。
published: 2026-11-16
tags: [世界史, 二战]
category: 历史
series: 第二次世界大战
seriesOrder: 1
slug: roaring-twenties
---

<style>
/* =========================================================
 * 图片布局
 * ========================================================= */

/* ---------- [基础块] 默认一般图片 ----------
 * 用途：统一普通居中图片的最大宽度、边距与图注行高。
 * 用法：整块原样复制，不改参数；下方移动端规则须随块保留。
 */
.custom-md {
  --post-photo-max-width: 38rem;
}

.custom-md center {
  display: block;
}

.custom-md center > figure {
  width: 100%;
  max-width: var(--post-photo-max-width);
  margin: 1.5rem auto;
}

.custom-md center > figure > img {
  display: block;
  width: auto;
  max-width: 100%;
  height: auto;
  margin: 0 auto;
}

.custom-md center > figure > figcaption {
  margin-top: 0.5rem;
  line-height: 1.5;
}

/* 基础块移动端适配（随块保留） */
@media (max-width: 640px) {
  .custom-md center > figure {
    max-width: 100%;
    margin: 1.25rem auto;
  }
}

/* ---------- [按需模块] 地图 / 宽幅大图：全宽展示 ----------
 * 用途：让地图、全景图或复杂大图突破默认宽度限制、全宽清晰展示。
 * 用法：仅按文章增删文件名匹配项（推荐不含后缀干名），其余参数与移动端规则须随块保留。
 */
.custom-md center:has(
  > figure > img:is(
    [src*="new-york-times-crash-19291030."]
  )
) {
  --post-wide-max-height: 44rem;
  width: 100%;
  clear: both;

  & > figure {
    max-width: none;
  }

  & img {
    width: 100%;
    max-height: var(--post-wide-max-height);
    object-fit: contain;

    @media (max-width: 640px) {
      max-height: none;
    }
  }
}

/* ---------- [按需模块] 单独纵向人物肖像 / 竖图：桌面端右浮 ----------
 * 用途：桌面端右侧图文环绕，已内置排除 .image-grid、清除浮动与移动端单列回退。
 * 用法：仅按文章增删文件名匹配项（勿填已在 [grid] 中的图），清浮动与移动端规则须随块保留。
 */
.custom-md center:not(:where(.image-grid *)):has(
  > figure > img:is(
    [src*="josephine-baker-charleston-1926."],
    [src*="the-jazz-singer-1927-poster."],
    [src*="louise-brooks-flapper-portrait."],
    [src*="crowd-outside-nyse-1929."]
  )
) {
  --post-portrait-width: 14rem;
  --post-portrait-mobile-width: 18rem;
  float: right;
  width: min(34%, var(--post-portrait-width));
  margin: 0.35rem 0 1.15rem 1.5rem;

  & > figure {
    max-width: none;
    margin: 0;
  }

  & img {
    width: 100%;
    max-height: 20rem;
    object-fit: contain;
  }

  & figcaption {
    font-size: 0.82rem;
    line-height: 1.45;
  }

  @media (max-width: 640px) {
    float: none;
    width: min(100%, var(--post-portrait-mobile-width));
    margin: 1.25rem auto;
  }
}

/* 清除浮动（随右浮模块保留，确保后续独立图片/图表/表格/代码块/标题/引用/分隔线与 [grid] 避开前方右浮图） */
.custom-md center:not(:where(.image-grid *)):has(> figure > img),
.custom-md blockquote,
.custom-md .callout,
.custom-md h1,
.custom-md h2,
.custom-md h3,
.custom-md hr,
.custom-md table,
.custom-md .horizontal-scroll-container,
.custom-md .diagram-container,
.custom-md .expressive-code,
.custom-md .image-grid {
  clear: both;
}

/* ---------- [按需模块] [grid] 定制双图：等高双列对照 ----------
 * 用途：统一强相关双图的高度、间距与图注字号，移动端自动回退单列。
 * 用法：整块原样复制，不改参数；下方移动端规则须随块保留。
 */
.custom-md .image-grid {
  --post-grid-image-height: 26rem;
  --post-grid-gap: 1.25rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--post-grid-gap);
  align-items: start;
  width: 100%;
  margin: 1.5rem 0;
}

.custom-md .image-grid > center {
  width: 100% !important;
  min-width: 0;
  margin: 0 !important;
}

.custom-md .image-grid > center > figure {
  max-width: none;
  margin: 0;
}

.custom-md .image-grid > center > figure > img {
  width: 100%;
  height: var(--post-grid-image-height);
  margin: 0 auto;
  object-fit: contain;
}

.custom-md .image-grid > center > figure > figcaption {
  font-size: 0.85rem;
}

@media (max-width: 640px) {
  .custom-md .image-grid {
    grid-template-columns: 1fr;
    gap: 1rem;
  }

  .custom-md .image-grid > center > figure > img {
    height: auto;
    max-height: 30rem;
  }
}
</style>

1918 年 11 月 11 日上午十一点，西线的炮声停了下来。几个小时后，伦敦的特拉法加广场、巴黎的歌剧院大道和纽约的百老汇同时被涌上街头的人群淹没，彩带从写字楼窗口倾泻而下，陌生人抱着陌生人跳舞，仿佛过去四年那些泥泞、毒气和伤亡名单全都随着停战汽笛一笔勾销。

可就在同一个秋天，被称为“西班牙大流感”的大瘟疫横扫全球，夺走的人命甚至超过了一战本身。从战壕里侥幸走出来的年轻人，刚脱下沾满泥浆的军装，又在口罩、发烧和不断传来的噩耗里熬过了两年的冬春。

在 [WWI-7](/posts/wwi-war-to-end-all-wars/) 里，我们已经看完了巴黎和会桌上的讨价还价、重画的国界线与脆弱的战后外交。但如果把镜头从外交官的羊皮纸上挪开，直接贴到 1919 年之后欧美城市的街头、客厅与舞厅里，你会发现这十年远不只是两次世界大战之间的一段“中场休息”。相反，**我们今天习以为常的现代都市生活——满街跑的私家车、分期付款、实时广播、有声电影、夜生活、流行偶像与全民股市——几乎全是在这十年里一次成型的。**

只是这场过于超前的现代幻梦，从第一天起就带着一股劫后余生式的发烧感。

![1918 年 11 月 11 日停战日，大批纽约民众聚集在华尔街联邦国家纪念堂前欢庆一战结束](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/armistice-day-wall-street-1918.webp)

---

# 劫后余生的报复性狂欢

后世习惯把这十年叫作 **“咆哮的二十年代”（Roaring Twenties）** ，在法国则是 **“疯狂年代”（*Les Années folles*）** 。听名字像是一段太平盛世，可你要是顺着时间线往前翻两年就会明白，那股近乎亢奋的热闹劲儿，底层情绪根本不是“未来一片光明”，而是死里逃生之后的过度补偿。

四年工业化总体战把十九世纪维多利亚时代那套“克制、体面、存钱、听长辈话、慢慢等回报”的道德信条撞了个稀碎。父辈们把一整代二十岁出头的年轻人送上索姆河和凡尔登，许诺他们一场体面的凯旋，结果换回来的是满街拄拐的伤残老兵和一排排无名墓碑。活下来的人看着空荡荡的明天，脑子里只剩下一个极直白的念头：谁知道下一场灾难什么时候来？与其把钱存在银行里等它哪天变成废纸，不如今晚先点一瓶香槟。

我每次读到战间期这一段，总觉得二十年代初期的欧美社会像极了一个刚从 ICU 搬回普通病房的病人——大夫还没发话，人已经连夜溜出去吃烧烤了。不是不知道底子还虚，实在是在屋子里憋得太久了。

![1926 年，非裔美国舞者约瑟芬·贝克在巴黎摄影师瓦莱里镜头前表演查尔斯顿舞](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/josephine-baker-charleston-1926.webp)

这种既迷茫又拼命抓紧感官刺激的心态，在巴黎左岸留下了一幅最经典的群像。战后美元兑法郎一路走高，加上美国本土从 1920 年起实施了严苛的禁酒令，大批美国年轻作家、画家与记者干脆拎着箱子跨过大西洋，涌进巴黎的蒙帕纳斯和塞纳河左岸。**海明威（Ernest Hemingway）** 在小咖啡馆里用廉价白葡萄酒配着打字机写稿，**菲茨杰拉德（F. Scott Fitzgerald）** 夫妇在塞纳河畔的舞会间流连忘返。在弗勒吕斯街 27 号的沙龙里，美国旅法女作家 **格特鲁德·斯泰因（Gertrude Stein）** 借用一位法国修车行老板骂年轻学徒的话，给这群人送了一个流传百年的名字： **“迷惘的一代”（The Lost Generation）** 。

可迷惘归迷惘，巴黎的夜晚一点都不丧。1925 年 10 月 2 日，十九岁的非裔美国舞者 **约瑟芬·贝克（Josephine Baker）** 登上巴黎香榭丽舍剧院的舞台，在《黑人讽刺剧》（*La Revue Nègre*）里踩着疾风骤雨般的查尔斯顿舞步和爵士鼓点，一夜之间把习惯了古典芭蕾的巴黎观众炸开了锅。不到一年，她就成了巴黎最炙手可热的头牌明星，连毕加索和海明威都跑去台下捧场。旧欧洲那些端着架子的礼教，在萨克斯风和狂躁的切分音里，肉眼可见地松动了。

---

# 梦幻大都会

到了二十年代中期，走进纽约、芝加哥或者柏林的街头，整座城市都已经换了副模样。马路上早已是成排的汽车，霓虹灯与橱窗亮到深夜，下班后的年轻职员们也纷纷开始盘算着周末去看哪场电影、去哪家舞厅。

## 汽车、电波与有声银幕

一战前，汽车还是有钱人在乡间别墅兜风的奢侈品；可到了 1920 年代，**亨利·福特（Henry Ford）** 在底特律高地公园工厂打磨成熟的移动装配线把效率推到了极致。经典黑色 **福特 T 型车（Model T）** 的售价一路往下压，到 1925 年，双座敞篷版（Runabout）跌到了历史最低价 **260 美元**，四座旅行版也只要 **290 美元**——按当时美国普通工人大约 1,200 美元的年薪算，攒不到三个月工资就能开走一辆新车。等到 1927 年 T 型车停产时，福特已经卖出了一千五百万辆。

更有意思的是福特和竞争对手 **通用汽车（General Motors）** 的观念对撞。福特骨子里还是老派清教徒，痛恨借债消费，坚持靠降价让工人拿现金买车；可通用早在 1919 年就成立了汽车金融公司（GMAC），大张旗鼓地推起 **分期付款（Installment Buying）** ——只需付上一笔首付、剩下按月分期，顺便每年给你换新款车漆和流线车身。结果市场替消费者投了票：到了二十年代中期，超过六成的美国新车都是靠分期开回家的。

> [!NOTE]
> **“带轮子的客厅”** ：汽车普及带来的连锁反应远远超出了交通本身。公路边冒出了加油站、汽车旅馆和郊区独栋住宅；更让老一辈家长头疼的是，年轻人谈恋爱再也不必坐在女方客厅里听长辈咳嗽了——开着车往城外树林或海边一停，一整代人的约会规矩就这么被方向盘悄悄改写了。

汽车把人带出了客厅，**商业广播** 则把整个世界塞进了客厅。

1920 年 11 月 2 日，匹兹堡的 **KDKA 电台** 播报了美国总统大选开票结果，商业广播时代正式鸣响。不到十年，收音机从无线电发烧友的折腾玩具，变成了客厅里最醒目的家具：1930 年美国人口普查首次统计收音机拥有率时，全美已有超过 **40%**（约 1,200 万户）家庭摆上了这台会说话的木盒子，大城市里更是接近一半。1927 年 9 月 22 日，芝加哥士兵球场举行杰克·邓普西与吉恩·滕尼的重量级拳王复赛，全美乃至跨国约 **5,000 万听众** 同时守在收音机前听完直播。历史上头一回，纽约的银行职员、堪萨斯的农场主和芝加哥的工厂女工，在同一秒钟听着同一段爵士乐、同一场球赛和同一句牙膏广告——全国性的“大众同步文化”就这么长出来了。

[grid] ![1925 年款福特 T 型四座旅行车，流水线将其售价压低至 290 美元](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/ford-model-t-1925-touring.webp) ![约 1922 年，芝加哥十四岁少年戴着耳机调试家用无线电收音设备](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/youthful-radio-expert-1922.webp) [/grid]

![1927 年华纳兄弟有声电影里程碑《爵士歌手》原版院线海报](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/the-jazz-singer-1927-poster.webp)

紧跟着广播抢走所有人注意力的，是突然开口说话的电影。

整个二十年代，每周涌进美国电影院的观众人数从几千万一路冲向近亿，大城市里盖起了像宫殿一样挂着水晶吊灯的电影院，票价却只要一两角钱。起初银幕上还是默片的天下，卓别林、巴斯特·基顿和葛丽泰·嘉宝靠表情和肢体就能让全场哭笑。直到 **1927 年 10 月 6 日**，华纳兄弟推出 **《爵士歌手》（*The Jazz Singer*）** 。整部片子大部分依然是默片字幕，只在唱段和几处夹了同步录制的声轨，可当主演 **艾尔·乔森（Al Jolson）** 在台上即兴喊出那句 **“等等，等等，你们还什么都没听见呢！”（*Wait a minute, wait a minute, you ain't heard nothin' yet!*）** 时，台下观众瞬间沸腾。短短两三年里，默片时代轰然落幕，一批口音怪异、嗓音尖细的默片巨星一夜过气，而好莱坞的造星工业也一脚迈进了声画合一的黄金年代。

## 裁短裙摆，敲响鼓点

如果说汽车、广播和电影搭起了现代都市的硬件，那给这座城市注入灵魂和节奏的，则是 **爵士乐** 与 **摩登女郎（Flapper）** 。

二十年代在美国有个更直白的别名，叫 **“爵士时代”（The Jazz Age）** 。随着一战期间及战后大批南方非裔美国人北上寻找工业工作（“大迁徙”），原本扎根在新奥尔良的爵士乐一路北上，在芝加哥的俱乐部和纽约的 **哈莱姆区（Harlem）** 火成一片。路易斯·阿姆斯特朗（Louis Armstrong）的小号和杜克·艾灵顿（Duke Ellington）的乐队，把十九世纪舞厅里那种中规中矩、一二三四踩点走的华尔兹掀了个底朝天。爵士乐主打即兴、切分音和身体本能的摇摆——对守旧的牧师和教授来说，这简直是魔鬼的噪音；可对刚从战争阴影里钻出来的年轻人而言，这种不按规矩出牌的节奏，恰好说出了他们说不出口的躁动。

![1918—1919 年间密西西比河明轮船上的费特·马拉布尔新奥尔良爵士乐队，左四为年轻时的路易斯·阿姆斯特朗](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/fate-marable-new-orleans-jazz-band.webp)

踩着爵士鼓点大步跨进二十世纪舞台中央的，还有一整代截然不同的年轻女性。

![1920 年代影星露易丝·布鲁克斯身着钟形帽、齐耳短发与及膝直筒裙的典型摩登女郎装束](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/louise-brooks-flapper-portrait.webp)

一战把数百万青壮年男人抽进了战壕，后方的弹药厂、电车售票处、邮局和办公室空了出来，是女性顶上去让整个社会没停摆。战争结束了，可已经自己挣过工资、开过救护车、管过账本的女人，再也不可能乖乖退回维多利亚式的内室。政治权利最先松口：德国魏玛共和国在 1918 年末赋予女性普选权，英国在 1918 年给年满三十岁女性投票权（1928 年拉平到二十一岁），美国则在 **1920 年 8 月** 正式批准宪法第 19 修正案，让全美女性走进了投票站。

紧随选票而来的，是一场肉眼可见的身体革命。

战前淑女出门要盘起及腰长发、裹着勒得肋骨变形的鲸骨紧身胸衣、裙摆必须盖过脚踝；到了二十年代，街头突然冒出一群被称为 **“摩登女郎”（Flapper）** 的新物种——她们把长发一剪刀剪成利落的齐耳短发（Bob 头），扔掉紧身胸衣，换上直筒低腰连衣裙，裙摆一路往上提到膝盖，涂上鲜红口红，踩着高跟鞋在爵士舞厅里跳起甩手踢腿的查尔斯顿舞，甚至当众夹着长烟嘴抽烟、跟男人一样走进酒吧点鸡尾酒。今天回头看老照片，你会发现 1910 年和 1925 年的女性穿搭之间，隔着的根本不是十五年，而是一整个旧时代。

---

# 在大西洋两岸

现代都市的浪潮在二十年代席卷了整个西方，但如果要找两张反差最剧烈、也最能解释“这场梦为什么注定脆弱”的切片，目光必须同时落在大西洋两岸：**纽约与芝加哥代表的美国消费狂欢**，以及 **柏林代表的魏玛“黄金五年”** 。

一边手里攥着全世界的黄金，真以为好日子能永远持续下去；另一边脚下踩着借来的美元，一边危机四伏，一边把二十世纪最前卫的艺术与夜生活玩到了极致。

## 美国：沉沦的香槟与沉沦的人们

二十年代的美国，从纸面数据看简直赢麻了。本土没落下一颗炮弹，战后又从债务国一跃成为全球最大债主，工业产值、建筑摩天楼的速度和消费规模全都在刷新人类纪录。总统卡尔文·柯立芝在 1925 年对报界编辑说过的那句话成了整个十年的注脚—— **“美国人的头等大事就是做生意。”**

可只要往繁荣的灯箱底下掀开一角，你就会看见一堆离谱得像黑色幽默的“超前现代病”。

头一号荒诞大戏，就是 **禁酒令（Prohibition）** 。

1920 年 1 月 17 日，配套宪法第 18 修正案的《沃尔斯特德法》（Volstead Act）正式生效，全美禁止制造、销售和运输酒精饮料。推动禁酒的清教徒团体和乡村保守派原本盘算得很好：断了酒，家庭暴力少了、工人不旷工了、社会道德就纯洁了。结果呢？这项政策成了人类历史上最经典的“反向带货”现场。合法酒馆一关门，大城市的地下室、理发店暗门和洗衣房后面，一夜之间冒出了成千上万家 **地下酒吧（Speakeasy）** ——光纽约一座城，据当时警方和媒体估算就开出了三万多家，进去得先对着猫眼低声报暗号。

更魔幻的是两个附带后果：一是把原本零散的街头混混喂成了年入数千万美元的有组织犯罪帝国，芝加哥的 **阿尔·卡彭（Al Capone）** 靠私酒走私坐拥私人武装、贿赂市长警长，甚至大摇大摆地登上时代周刊封面；二是把 **鸡尾酒文化** 推上了巅峰——私酿工业酒精和劣质杜松子酒呛得根本咽不下去，酒保只好往里猛兑果汁、糖浆、苏打水和香料遮味，顺便把地下酒吧变成了男女混坐、打破阶层界限的新型社交场。连执法探员一边在街头抡斧头把查获的酒桶砸进下水道给记者拍照，一边自己下班拐进熟人暗门喝两杯的事，都成了当时报刊最爱画的讽刺漫画。

![美国禁酒令期间，纽约副警务专员约翰·利奇监督执法人员将查获的私酒倾倒入街头下水道](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/prohibition-disposal-nyc-sewer.webp)

比私酒更让人上头的，是 **信用消费叠加杠杆炒股** 吹起的全民暴富梦。

既然汽车、收音机、吸尘器和冰箱全都可以“今天搬回家，明天慢慢还”，那股票为什么不能也这么买？二十年代中后期，美国股市进入了一场史无前例的大牛市，道琼斯工业平均指数从 1921 年夏天的六十多点一路疯涨，到 **1929 年 9 月 3 日** 冲上了 **381.17 点**，八年翻了近六倍。真正把普通中产、理发师、秘书甚至擦鞋童全卷进牌桌的，是当时极为宽松的 **保证金交易（Buying on Margin）** ——你只需要自己掏 **10%** 的现金，剩下 **90%** 直接找券商借钱加杠杆买股。股价只要涨 10%，你的本金就直接翻倍；所有人都在算自己年底能提哪款凯迪拉克，没人去想跌 10% 会发生什么。

写到这里，我总忍不住想起 **菲茨杰拉德** 在 1925 年出版的 **《了不起的盖茨比》（*The Great Gatsby*）** 。每次重翻这本书（或者看电影里那场烟花齐放、香槟像自来水一样流淌的西卵豪宅派对），最让我起鸡皮疙瘩的都不是那些纸醉金迷的排场，而是盖茨比那笔说不清来路的私酒与债券横财，以及派对散场后满地踩碎的橘子皮与空酒杯——菲茨杰拉德早在 1925 年牛市还没冲顶时，就已经闻出了这场派对底下那种空心的焦味。等到大梦醒后的 1931 年，他在随笔《爵士时代的回声》里用一句话给这十年盖了棺：

> “那是一个奇迹的时代，一个艺术的时代，一个放纵的时代，也是一个充满讽刺的时代。”

顺带一提，这场“柯立芝繁荣”从来没有照亮过整个美国。大城市里霓虹闪烁、股票狂飙的时候，美国中西部大批农场主正被战后农产品过剩和低粮价压得连年破产；南方黑人依然挣不脱吉姆·克劳法的种族隔离枷锁；而对城市摩登生活深感恐慌的保守派乡村，在二十年代发起了猛烈反扑——1924 年严苛排外的移民法案、死灰复燃的 3K 党，以及 1925 年田纳西州那场轰动全美的 **“猴子审判”（Scopes Trial）** （中学老师因在课堂讲授达尔文进化论被告上法庭），全都在提醒旁观者：哪怕在最风光的美国，繁荣的地板下面早就布满裂缝。

## 魏玛柏林：在火山口上跳舞的黄金五年

把目光跨过大西洋移回欧洲，**魏玛共和国** 治下的柏林，呈现出的是另一种截然不同的魔幻质感。

前面聊过，1923 年德国刚经历了一场把纸币印成墙纸的恶性通货膨胀，全靠地产抵押马克和 1924 年美国牵头的《道威斯计划》引来巨额短期商业贷款，经济才勉强从悬崖边拉回来。从 **1924 到 1929 年**，德国人迎来了史称 **“黄金二十年代”（*Goldene Zwanziger*）** 的五年喘息期。

可就是这短短五年，在一家刚打输大战、赔款没还清、左右翼街头摩擦不断的年轻共和国里，柏林竟然爆发出了二十世纪罕见的文化聚变。

电影院里，德国乌发电影公司（UFA）在巴伯尔斯贝格片场砸下重金，拍出了表现主义与现代科幻的巅峰之作。1927 年 1 月，导演 **弗里茨·朗（Fritz Lang）** 的 **《大都会》（*Metropolis*）** 首映：银幕上高耸入云的未来摩天楼群、空中立交桥与飞驰的单轨列车，脚下却是像齿轮一样在地下机房里被榨干的劳工大军——我头一次看这部近百年前的默片时简直呆住了，后来半个多世纪的赛博朋克、反乌托邦建筑美学和科幻机器人造型，几乎全是从 1927 年柏林的片场里长出来的。

建筑和设计界则有 **包豪斯（Bauhaus）** 。瓦尔特·格罗皮乌斯（Walter Gropius）在魏玛创办、1925 年迁至德绍的这所学校，干脆利落地把帝国时代那些繁琐的雕花、厚重丝绒和浮夸立柱扫进了垃圾堆，换上玻璃幕墙、钢管家具、简洁几何线条和功能主义设计。今天你走进宜家或者看一眼现代写字楼，满眼都是当年德绍那栋玻璃校舍里长出来的审美基因。

[grid] ![德国德绍包豪斯校舍标志性的玻璃幕墙与悬空连廊，由瓦尔特·格罗皮乌斯设计](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/bauhaus-dessau-glass-bridge.webp) ![1926 年弗里茨·朗科幻默片《大都会》巴伯尔斯贝格片场剧照，呈现人造机械人玛丽亚经典造型](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/metropolis-1926-set-photograph.webp) [/grid]

到了剧院和夜晚，柏林的画风就变得更加辛辣、张扬、甚至带着点不管不顾的疯劲儿。**贝托尔特·布莱希特（Bertolt Brecht）** 与作曲家 **库尔特·魏尔（Kurt Weill）** 合作的 **《三分钱歌剧》（*Die Dreigroschenoper*）** 在 1928 年 8 月底于柏林首演，开场那首《匕首麦基》很快响遍大街小巷。全剧用乞丐、强盗和腐败警察把资产阶级体面扒了个精光，里面那句著名的唱词听着就像给整个魏玛社会写的注脚： **“先填饱肚子，再谈道德。”（*Erst kommt das Fressen, dann kommt die Moral.*）**

至于柏林的夜生活，连当时见多识广的巴黎人和纽约人来了都要愣上三秒。波茨坦广场上矗立着多层巨型主题娱乐宫 **“祖国之家”（Haus Vaterland）** ，里面塞进了莱茵河雷暴模拟餐厅、巴伐利亚啤酒厅、土耳其咖啡厅和美国西部酒吧，顾客吃着晚饭头顶还能响起人工闪电雷鸣；莱比锡大街转角的 **莫卡·埃夫蒂（Moka Efti）** 则是另一座横跨数层的咖啡厅兼超级舞厅，号称一天能卖出上万杯咖啡，东方快车车厢走廊、摩尔式拱门配着震天的爵士乐和查尔斯顿舞池。除此之外，柏林还有全欧洲最密集的政治讽刺卡巴莱（Cabaret）、先锋画廊，以及当时极为罕见的公开同性恋酒吧与性别研究机构。

[grid] ![1926 年柏林埃斯普拉纳德酒店花园下午茶舞会现场，爵士乐队正为身着摩登装束的市民伴奏](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/berlin-tanztee-esplanade-1926.webp) ![魏玛柏林波茨坦广场“祖国之家”娱乐宫内的异域主题歌舞杂耍表演](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/berlin-haus-vaterland-variete.webp) [/grid]

聊到魏玛柏林，又让我想起了 **《巴比伦柏林》（*Babylon Berlin*）** 里的画面：镜头前一秒还在莫卡·埃夫蒂灯红酒绿的舞池里，男女混着跳得满头大汗、香槟泡沫四溅；下一秒推出大门拐过两条街，就是灰扑扑的工人公寓、发着传单的激进派、拄着拐杖满眼怨气的战壕老兵，以及一言不合就动棍子的街头冲突。那部剧之所以让人看得脊背发凉，是因为它没有瞎编——真实的 1928 年柏林，确实就是把人类最前卫的现代文明和最撕裂的战后创伤塞进了同一条马路。

德国人后来用了一个极精准的词来形容这五年： **“在火山口上跳舞”（*Tanz auf dem Vulkan*）** 。

---

# 灰黑的一星期

1929 年 10 月 15 日，耶鲁大学著名经济学家 **欧文·费雪（Irving Fisher）** 在曼哈顿的一场晚宴演讲中，向台下略显不安的听众抛出了金融史上最著名的一句“毒奶”（次日登上《纽约时报》）：

> “股票价格看起来已经站上了一个永久性的高平台。”

![1929 年 10 月 29 日“黑色星期二”股灾爆发后，大批忧心忡忡的纽约市民聚集在华尔街纽约证券交易所门外](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/crowd-outside-nyse-1929.webp)

九天之后，**10 月 24 日，星期四**，纽约证券交易所的开盘钟声刚落，排山倒海的抛单就涌了出来。原本以为只是正常回调的散户和券商突然发现没人接盘，交易大厅里乱成一锅粥，单日成交量飙升到近 **1,290 万股**，机械行情报价纸带机远远跟不上抛售速度，滞后了足足几个小时。下午，华尔街几大银行巨头凑在一起托盘买进蓝筹股，勉强把尾盘拉住，人们松了口气，以为这只是虚惊一场。

可惜，杠杆市场里最怕的不是某一天跌得狠，而是周末两天里，雪片一样飞进千家万户的 **追加保证金通知（Margin Call）** 。

拿着 10% 首付借钱炒股的普通人，手里根本拿不出额外现金补仓。**10 月 28 日（黑色星期一）** ，道琼斯指数单日暴跌近 **13%**；紧接着的 **10 月 29 日（黑色星期二）** ，全面踩踏开始了——纽交所单日换手高达 **1,641 万股**（这个纪录后来保持了近四十年），指数再泻近 **12%**，纸带机一直嘎吱嘎吱响到天黑才把当天的崩盘价格吐完。几十亿美元的账面财富在几个小时里蒸发，到 11 月中旬，道指已经从 9 月初的高点腰斩。

> [!NOTE]
> 后世常爱说“黑色星期二那天华尔街高管排着队从摩天楼跳下来，酒店前台甚至会问客人开房是用来睡觉还是跳楼”。经济学家加尔布雷思（John Kenneth Galbraith）在名著《1929 年大崩盘》里仔细查过纽约当时的警方和法医记录——1929 年 10 月到 11 月纽约的自杀率实际上**并没有**出现传闻中的暴增，这个段子主要是当年英国小报和喜剧演员拿来讽刺华尔街的黑色玩笑，传着传着反倒成了许多人的“历史记忆”。

![1929 年 10 月 30 日《纽约时报》头版与 31 版摘录，醒目标题记录“黑色星期二”单日 1,641 万股天量崩盘](https://img.nightbugclub.cn/posts/history/WWII/261116-WWII-ST0-roaring-twenties/new-york-times-crash-19291030.webp)

1929 年 10 月 29 日下午，华尔街交易大厅的收市钟声敲响，满地是被撕碎的报价单和踩扁的礼帽。给这场十年派对兜底的金融血管破碎了。

纽约交易所门前的人群还没散去，电报便已经拍到了伦敦、巴黎和柏林的银行柜台上。当美国资本开始疯狂回撤、把借给欧洲的短期贷款一笔笔抽走时，纽约草坪上的免费香槟停了，柏林火山口上的音乐也跟着停了。

1919 到 1929 年那场短暂而耀眼的现代幻梦醒了过来。接下来等着这代人的 1930 年代，不再是汽车、爵士和霓虹灯的故事——那将是另一场完全不同的风暴。

---

# 参考资料

## 写作参考资料

1. **Frederick Lewis Allen** — _Only Yesterday: An Informal History of the 1920's_（Harper & Brothers，1931）  
   写于大崩盘次年的二十年代美国社会文化全景实录，记录福特 T 型车、广播热潮、摩登女郎、禁酒令地下酒吧与华尔街全民投机狂热。

2. **Robert Casey** — _The Model T: A Centennial History_（Johns Hopkins University Press，2008）  
   亨利·福特博物馆策展人撰写的 T 型车权威史，梳理底特律移动装配线降本过程、1925 年历史低价及通用汽车 GMAC 分期信贷带来的消费转向。

3. **美国人口普查局（U.S. Census Bureau）** — [1930 Overview](https://www.census.gov/history/www/through_the_decades/overview/1930.html)  
   1930 年美国人口普查官方历史综述，载有全美首次统计的家庭收音机拥有率与城市化人口演进背景。

4. **F. Scott Fitzgerald** — _The Great Gatsby_（Charles Scribner's Sons，1925）  
   爵士时代最具代表性的文学切片，以西卵豪宅派对与私酒暴发户悲剧勾勒美国二十年代繁荣表象下的虚幻底色。

5. **F. Scott Fitzgerald** — _Echoes of the Jazz Age_（原载 _Scribner's Magazine_，1931 年 11 月）  
   菲茨杰拉德在股灾之后回望二十年代的经典随笔，留下“奇迹、艺术、放纵与讽刺的时代”这一著名时代评语。

6. **Daniel Okrent** — _Last Call: The Rise and Fall of Prohibition_（Scribner，2010）  
   美国禁酒令全史代表作，详述《沃尔斯特德法》落地、地下酒吧（Speakeasy）爆发、鸡尾酒文化成型与芝加哥有组织犯罪崛起。

7. **德国历史博物馆 LeMO** — [Weimarer Republik: Kunst und Kultur](https://www.dhm.de/lemo/kapitel/weimarer-republik/kunst-und-kultur)  
   系统整理魏玛共和国“黄金二十年代”的建筑、电影、戏剧与前卫艺术脉络，涵盖包豪斯、《大都会》与布莱希特《三分钱歌剧》。

8. **德国历史博物馆 LeMO** — [Weimarer Republik: Alltagsleben](https://www.dhm.de/lemo/kapitel/weimarer-republik/alltagsleben)  
   聚焦魏玛时期德国普通市民的都市日常、大众娱乐、女性新角色与通胀余波下的社会心理反差。

9. **Peter Gay** — _Weimar Culture: The Outsider as Insider_（Harper & Row，1968）  
   魏玛文化史奠基之作，解析柏林在政治极化与危机阴影下爆发前卫艺术与现代主义思潮的深层动因。

10. **Eric D. Weitz** — _Weimar Germany: Promise and Tragedy_（Princeton University Press，2007）  
    立体还原 1920 年代柏林的卡巴莱夜生活、现代建筑实验与街头暴力并存的“火山口上的舞蹈”图景。

11. **美联储历史档案（Federal Reserve History）** — [Stock Market Crash of 1929](https://www.federalreservehistory.org/essays/stock-market-crash-of-1929)  
    梳理 1920 年代牛市涨幅、1929 年 9 月道指 381.17 高点、保证金杠杆机制及 10 月黑色星期一、黑色星期二的连环崩跌过程。

12. **John Kenneth Galbraith** — _The Great Crash, 1929_（Houghton Mifflin，1955）  
    1929 年华尔街股灾经典叙述史，核查纽约当年警方与法医统计，澄清“黑色星期二交易员排队跳楼”的流行都市传说。

## 文中配图来源

1. **1918 年 11 月 11 日停战日，大批纽约民众聚集在华尔街联邦国家纪念堂前欢庆一战结束**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Armistice_Day,_Wall_Street.JPG)。原摄影者不详；《纽约时报》（*The New York Times*）历史档案，1918 年 11 月 11 日摄；Commons 标注为公有领域。

2. **1926 年，非裔美国舞者约瑟芬·贝克在巴黎摄影师瓦莱里镜头前表演查尔斯顿舞**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Baker_Charleston.jpg)。摄影：Walery（Stanisław Julian Ignacy Ostroróg，1863–1929），1926 年摄于巴黎；Commons 标注为公有领域。

3. **1925 年款福特 T 型四座旅行车，流水线将其售价压低至 290 美元**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:1925_Ford_Model_T_Touring.jpg)。摄影：Lars-Göran Lindgren Sweden；[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 授权。

4. **约 1922 年，芝加哥十四岁少年戴着耳机调试家用无线电收音设备**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Youthful_radio_expert.png)。摄影：Underwood & Underwood（编号 CH 12329）；美国国会图书馆 Prints and Photographs Division 馆藏，数字编号 cph.3b39715；Commons 标注为公有领域。

5. **1927 年华纳兄弟有声电影里程碑《爵士歌手》原版院线海报**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:The_Jazz_Singer_1927_Poster.jpg)。华纳兄弟（Warner Bros.）1927 年发行原版海报，绘制者不详；Commons 标注为公有领域。

6. **1918—1919 年间密西西比河明轮船上的费特·马拉布尔新奥尔良爵士乐队，左四为年轻时的路易斯·阿姆斯特朗**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Fate_Marable%27s_New_Orleans_Band_on_the_S._S._Sidney.jpg)。原摄影者不详；杜兰大学霍根爵士档案馆（Hogan Jazz Archive, Tulane University）馆藏；Commons 标注为公有领域。

7. **1920 年代影星露易丝·布鲁克斯身着钟形帽、齐耳短发与及膝直筒裙的典型摩登女郎装束**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Louise_Brooks_ggbain_32453u_crop.jpg)。贝恩新闻社（Bain News Service）；美国国会图书馆馆藏（ggbain.32453u 裁切版）；Commons 标注为公有领域。

8. **美国禁酒令期间，纽约副警务专员约翰·利奇监督执法人员将查获的私酒倾倒入街头下水道**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:5_Prohibition_Disposal(9)_(cropped).jpg)。原摄影者不详；美国国会图书馆 Prints and Photographs Division 馆藏，数字编号 cph.3c23257（裁切版）；Commons 标注为公有领域。

9. **德国德绍包豪斯校舍标志性的玻璃幕墙与悬空连廊，由瓦尔特·格罗皮乌斯设计**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Bauhaus-Dessau_Verbindung.JPG)。摄影与上传：User:Hic et nunc（Wikimedia Commons）；[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 授权。

10. **1926 年弗里茨·朗科幻默片《大都会》巴伯尔斯贝格片场剧照，呈现人造机械人玛丽亚经典造型**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Horst_von_Harbou_-_Metropolis_set_photograph_05.jpg)。摄影：Horst von Harbou，1926 年摄于乌发片场；Commons 标注为公有领域。

11. **1926 年柏林埃斯普拉纳德酒店花园下午茶舞会现场，爵士乐队正为身着摩登装束的市民伴奏**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Bundesarchiv_Bild_183-K0623-0502-001,_Berlin,_Tanztee_im_%22Esplanade%22.jpg)。原摄影者不详，1926 年摄于柏林；德国联邦档案馆，Bild 183-K0623-0502-001；署名：Bundesarchiv, Bild 183-K0623-0502-001 / [CC BY-SA 3.0 DE](https://creativecommons.org/licenses/by-sa/3.0/de/deed.en)。

12. **魏玛柏林波茨坦广场“祖国之家”娱乐宫内的异域主题歌舞杂耍表演**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Bundesarchiv_Bild_146-1988-035-14,_Variet%C3%A9vorf%C3%BChrung_im_Haus_Vaterland.jpg)。摄影：Herbert Hoffmann；德国联邦档案馆，Bild 146-1988-035-14；署名：Bundesarchiv, Bild 146-1988-035-14 / Herbert Hoffmann / [CC BY-SA 3.0 DE](https://creativecommons.org/licenses/by-sa/3.0/de/deed.en)。

13. **1929 年 10 月 29 日“黑色星期二”股灾爆发后，大批忧心忡忡的纽约市民聚集在华尔街纽约证券交易所门外**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Crowd_outside_nyse.jpg)。美国政府历史档案（Social Security Administration 公布版本），1929 年 10 月 29 日摄；Commons 标注为公有领域。

14. **1929 年 10 月 30 日《纽约时报》头版与 31 版摘录，醒目标题记录“黑色星期二”单日 1,641 万股天量崩盘**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:19291030_Crash_of_%2729_-_New_York_Times.jpg)。《纽约时报》（*The New York Times*），1929 年 10 月 30 日发行；Commons 标注为公有领域。
