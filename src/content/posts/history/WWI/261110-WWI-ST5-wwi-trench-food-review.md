---
title: WWI-专题5 战壕伙食评测：各国士兵吃什么？
description: 1914 年各国参谋部的纸面热量表个个堪比健身增肌餐，可热饭抬过最后三公里泥沟就会变成一坨冷白油。从全军痛骂的英式梅子苹果酱、法军一天喝到近一升的廉价红酒、华工营蒸笼里冒热气的大馒头，到德军从“炖菜大炮”一路滑坡进代用品地狱，这是一份带着吐槽与饥饿感的战壕米其林避雷指南。
published: 2026-11-10
tags: [欧洲史, 一战]
category: 历史
series: 第一次世界大战
seriesOrder: 15
slug: wwi-trench-food-review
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

/* ---------- [按需模块] 单独纵向人物肖像 / 竖图：桌面端右浮 ----------
 * 用途：桌面端右侧图文环绕，已内置排除 .image-grid、清除浮动与移动端单列回退。
 * 用法：仅按文章增删文件名匹配项（勿填已在 [grid] 中的图），清浮动与移动端规则须随块保留。
 */
.custom-md center:not(:where(.image-grid *)):has(
  > figure > img:is(
    [src*="indian-soldier-cooking-france-1914."],
    [src*="french-salut-au-pinard-1917."],
    [src*="italian-alpine-cableway-supplies."],
    [src*="ottoman-peksimet-drying-room."]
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

翻开各国参谋部 1914 年的配给手册，你可能会以为一战是一场大型公费增肌训练营。

英国陆军的野战标准口粮（Field Service Ration）白纸黑字写得像一份肉食者的狂欢：每天 **1 又 1/4 磅**（约 567 克）鲜肉或冻肉、**1 又 1/4 磅** 面包、**4 盎司**（约 113 克）培根、**3 盎司** 奶酪、**4 盎司** 果酱、**3 盎司** 白糖，外加茶叶、新鲜蔬菜和盐，算下来日供 **3,500 到 4,000 大卡** 以上；法国、德国和后来入场的美国同样对照重体力劳动标准，把战斗日配给拉到 **3,200 至 4,400 大卡** 的区间。在二十世纪初那个欧洲底层劳工一周都未必能见着几块肉的年代，不少出身贫民窟和乡村的新兵，头一回见到账面数字时甚至觉得赚到了。

可惜，军需官只管在后方仓库里按计算器，不管食物怎么熬过通往前沿的最后三公里。

一旦离敌军战壕只剩几百米，生火做饭就成了找死行为——白天一缕炊烟能直接替对面炮兵校射，夜里一点火星就能招来机枪点名。热腾腾的炖肉必须在后方几公里的炊事点煮好，再由杂役兵顶着炮弹、踩着齐膝泥浆一摇三晃地抬进交通壕。等大锅盖掀开时，肉汤早就凉得结出一层白蜡般的冷油，新鲜面包要么在路上发了霉，要么干脆被换成了能崩掉门牙的硬饼干。从 1914 年到 1918 年，交战各国每天要养活的现役军人最终膨胀到数千万人规模，工业化战争第一次逼着人类把“喂饱一支大军”做成流水线，也连带制造了一批足以载入人类黑暗料理史的名场面。

既然要给这桌横跨欧亚的战壕大餐做一份 **“避雷指南”** ，我们干脆按菜单逐国开箱——前半场看各国军需官怎么靠民族执念和抽象发明硬撑体面，后半场看看当海上封锁和运输崩溃一起砸下来时，饭盒里的笑话是怎么一步步变成悲剧的。

---

# 英国：全军痛骂梅子苹果酱，全靠煤油茶续命

英军前线最出名的“老三样”——咸牛肉罐头（Bully beef）、硬得像砖头的军用饼干，以及冷了之后凝满白油的 Maconochie 炖菜罐头——已经足够让老兵见了就反胃，但要问西线英国大兵（Tommy）怨念最深、写歌骂得最狠的一道菜，冠军竟然不是肉，而是一罐甜甜的 **“梅子苹果酱”（Plum and Apple）** 。

理论上，英国陆军每天配发 4 盎司果酱，品种本该丰富多彩。可到了前线，士兵们很快发现了一个诡异的阶级规律：草莓酱、杏酱、覆盆子酱大多神秘地消失在后方军官食堂，流到前沿泥沟里的，永远是堆成山的 **Tickler 牌梅子苹果酱**。因为产量大、成本低，数以百万计的一磅铁皮罐源源不断地涌向法国。士兵们吃得麻木之余，坚信这玩意儿里根本没多少梅子和苹果，八成拿廉价的萝卜、芜菁加糖精糊弄出来的。前线传唱最广的讽刺战歌《噢！多么可爱的战争》（*Oh! It's a Lovely War*）里直接唱道：*“要什么煎蛋和火腿，咱们有梅子苹果酱呢！”* 另一首干脆就叫《梅子苹果》的战壕小调骂得更直白：*“早饭吃果酱，喝茶配果酱，可咱们永远见不着半口草莓酱！”*

英国大兵对这罐果酱唯一表示满意的时刻，是把它吃空以后——1915 年前线手榴弹严重短缺时，士兵们把吃空的 Tickler 果酱铁皮罐塞满炸药、铁钉和碎金属，插上导火索扔进德军战壕，亲切地称之为 **“果酱罐手榴弹”（jam-tin grenade）** 或 **“蒂克勒牌火炮”** 。一道军粮沦落到包装比内容物更有杀伤力，也算是军需史上的奇观了。

![1917年5月阿拉斯战役期间，英军戈登高地团士兵在预备壕内就地切分面包与罐头口粮](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/british-gordon-highlanders-rations-arras-1917.webp)

不过，哪怕天天啃咸牛肉配梅子苹果酱，只要还能喝上一口热茶，英国士兵就能神奇地稳住心态。茶在英军里不是饮料，而是硬通货和心理止痛药——每天 5/8 盎司茶叶配上 3 盎司白糖和炼乳，一天能泡出好几轮。可前沿哪来干净的水源？后勤部门为了省容器，随手征用了大批装过车用汽油和煤油的 **2 加仑方铁桶（petrol tin）** 来往战壕里运水，空桶切掉顶盖、拴根铁丝还能直接架在火上当大茶壶。无论刷多少遍，铁皮焊缝里残留的燃料味都挥之不去。于是整个西线英军共享了一种难以言喻的魔幻风味：**“煤油味甜奶茶”** 。更绝的是，士兵们居然真喝习惯了——不少老兵在日记里承认，在零下几度的雪泥里端起那碗烫嘴的茶时，只要够热够甜，带点汽油香也无所谓。

> [!NOTE]
> **战壕里的“野生米其林”**：面对常年不变的咸牛肉和硬饼干，英军士兵发展出了一套硬核二创厨艺。把硬饼干塞进沙袋拿枪托砸成碎渣，倒进铁饭盒，拌入咸牛肉刮下来的油脂、一勺梅子苹果酱或炼乳，再浇点热水，架在用空罐头凿孔改成的简易炭炉（brazier）或固体燃料罐（Tommy's Cooker）上咕嘟咕嘟熬成一团糊——这就是传说中的 **“战壕布丁”（trench pudding）** 。卖相一言难尽，但在半夜站完岗的冷风里，这口高糖高油的热糊糊就是救命稻草。

[grid] ![1917年巴波姆附近蒂卢瓦废墟中，英军士兵用铁皮罐炭炉做饭，身旁战友正拎着两只方铁水桶](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/british-trench-brazier-thilloy.webp) ![暴风雪中，英国皇家炮兵士兵挤在师属移动茶水车前手捧热茶碗](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/british-snow-tea-canteen.webp) [/grid]

## 大英帝国的“定制外卖”：薄饼、硬砖与大馒头

如果只盯着本土英国兵，你会低估大英帝国在一战中面对的真正地狱级后勤题——当英军从南亚、大洋洲乃至中国征调来数十万作战部队与劳工时，这套“咸牛肉加饼干”的工业模板瞬间撞上了巨大的文化铁板。

![1914年驻法英属印度士兵光脚蹲在土灶边，用自带铜锅烹制符合宗教戒律的餐食](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/indian-soldier-cooking-france-1914.webp)

最先让英国军需官头皮发麻的，是 1914 年秋紧急驰援西线的 **英属印度军团**。部队的成分极其复杂：印度教徒严禁碰牛肉，穆斯林严禁碰猪肉，锡克教徒和不同种姓对屠宰方式（清真 *halal* 还是锡克教一刀断头的 *jhatka*）以及共灶做饭都有铁律。英军太清楚 1857 年“猪油牛油子弹壳”引发印度大起义的惨痛教训了，这一次半点不敢糊弄。

于是，在法国北部的泥泞农场里，出现了一战最魔幻的补给奇景：英军特意为印度部队搭建了独立的洁净屠宰场，从印度本土跨半个地球调运全麦面粉（*atta*）、澄清黄油（*ghee*）、扁豆、姜黄和各类香料；英国士兵在前线啃冷面包时，隔壁印度兵营里飘出的却是现烙 **恰巴提薄饼（chapati）** 和咖喱炖羊肉的香气。哪怕在冰冷潮湿的法兰西秋雨里，许多印度士兵仍坚持光着脚蹲在自砌的小土灶旁，用自带的铜锅按故乡规矩一口一口把饭做熟。

镜头转到地中海的加里波利半岛，**澳新军团（ANZAC）** 面对的则是另一种画风的折磨。1915 年夏天，狭窄的安扎克湾挤满尸体、骡马和露天厕所，黑压压的苍蝇成灾。澳新士兵舀起一勺果酱送到嘴边时，苍蝇往往比勺子先落下去，逼得不少人养成“边吃边疯狂甩手”的肌肉记忆。比苍蝇更要命的，是他们领到的军用硬饼干——士兵们戏称它为 **“澳新瓦片”（Anzac tiles）** 或 **“澳新威化”（Anzac wafers）** 。1915 年随澳军第 11 营在加里波利服役的天主教随军神父 **约翰·费伊（John Fahey）** 在家书里气得破口大骂：*“发明军用饼干的家伙是个彻头彻尾的恶棍。论起能不能吃，这玩意儿和一块风干的红桉木板毫无区别。”* 因为实在硬到毁天灭地、纸张又奇缺，澳新士兵索性拿铅笔和刺刀在饼干上写信、画画、做圣诞贺卡甚至雕相框寄回家——今天澳大利亚战争纪念馆里还真收藏着好几块写满字的“饼干明信片”。

> [!TIP]
> **拆一个流传百年的美食误会**：今天在澳洲和新西兰遍地都是、用燕麦片、椰丝、黄油和黄金糖浆烤得香甜酥脆的 **“澳新饼干”（ANZAC biscuit）** ，并**不是**加里波利前线士兵啃过的军粮。按澳大利亚战争纪念馆（AWM）的考据，黄油和椰丝在当时没有冷藏的远洋船上根本扛不住酷热，前线真正吃的是能硌碎牙的硬面饼干；那款香甜燕麦饼干源自后方妇女在募捐义卖会上的点心，直到战后的 1921 年左右才固定叫作 “ANZAC biscuit”。

最后，绝对不能漏掉西线另一支规模高达十四万人的特殊力量——**中国劳工旅（华工营）**。无论是英国雇佣的约九万六千名华工，还是法国雇佣的三四万名华工，招工合同里都白纸黑字写明必须供应符合中国习惯的伙食，否则这群扛起西线装卸、修路与掘壕重担的壮劳力根本干不动活。有意思的是，英国军需官最初下意识以为“中国人嘛，多发大米就完了”，结果上船一看，华工里绝大多数是来自**山东、直隶（河北）等华北地区的农民**，顿顿干啃冷大米根本顶不住高强度体力活，他们要的是 **白面**！

英国后勤部只得赶紧调整采购单，给华工营配足面粉、大米、猪肉或羊肉、新鲜蔬菜、花生油、茶叶与食盐，并且直接从华工里挑选熟悉掌勺的中国炊事员负责营地大灶。1917 年 7 月，英国官方战地摄影师约翰·沃里克·布鲁克（John Warwick Brooke）在法国北部卡埃斯特尔（Caestre）的华工营里，拍下了一张让今天中国读者一眼破防的照片：英军尖顶帐篷前，一名打着赤膊的中国炊事员把印着英文航运警示语（*“STOW AWAY FROM ENGINES AND BOILERS”*）的军用木箱改成了揉面槽，身旁土灶大锅上的圆形蒸屉里，白烟缭绕，摆得满满当当的全是 **白花花的大馒头**。当几公里外的英国兵正对着发硬的面包和梅子苹果酱叹气时，华工营的大灶硬是在法兰德斯的草地上，蒸出了一股地道的胶东烟火气。

[grid] ![1917年澳大利亚第4轻骑兵团在沙袋围起的野战炊事房外合影](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/anzac-cookhouse-abasan-1917.webp) ![1917年7月14日，法国卡埃斯特尔华工营的中国炊事员在土灶与自制面箱前蒸制白面馒头](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/chinese-labour-corps-kitchen-caestre-1917.webp) [/grid]

| 维度 | 评分 | 实测锐评 |
| :--- | :--- | :--- |
| **饱腹** | ★★★★☆ | 热量常年在线，饿不死人 |
| **口感** | ★☆☆☆☆ | 咸牛肉配梅子苹果酱无限循环，全靠士兵二创救场 |
| **慰藉** | ★★★★☆ | 汽油桶泡出煤油味甜茶，配一口朗姆酒就能稳住心态 |
| **后勤** | ★★★★★ | 海权兜底不断供，连印军薄饼和华工馒头都能按约配齐 |

---

# 法国：肉可以是“猴子”，但红酒一天都不能断

如果说英国人靠茶吊命，那法国步兵（Poilu）的血管里流的恐怕就是红酒。

![1917年法国画家 R. 塞雷所绘《向“皮纳尔老爹”致敬》，一名法军步兵正郑重向“PINARD”大酒桶行军礼](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/french-salut-au-pinard-1917.webp)

一战开打前，法国陆军的常规饮品本是白水。可 1914 年 9 月战壕刚一挖开，高层的态度一夜反转：前线水源被尸体和炮弹化学物严重污染，喝生水容易闹伤寒和痢疾，再加上伤亡惨重、士气紧绷，法军干脆把廉价佐餐红酒——士兵们亲切又戏谑地叫它 **“皮纳尔”（Pinard）** ，甚至尊称 **“皮纳尔老爹”（Le Père Pinard）** ——写进了正式每日配给。

更有意思的是这份酒量的通货膨胀曲线，活脱脱是西线战况惨烈程度的晴雨表：**1914 年刚开战时每人每天 1/4 升（250 毫升），1916 年凡尔登绞肉机开转后直接翻倍到 1/2 升，等到 1918 年干脆拉到 3/4 升**（遇上重大战役或寒冬还会额外加码，几乎等于每天干掉一整瓶红酒）。这些红酒大多混调自法国南部和北非阿尔及利亚的廉价酒庄，单宁粗粝、口感发酸，运到前线还经常被层层经手的军需官掺水。士兵们嘴上把它骂成“洗脚水”“红醋”，心里却诚实得很——真到冲锋前，能帮人压住颤抖双腿、还能顺带补充三四百大卡热量的，就是水壶里晃荡的那口酸红酒。顺带一提，这场国家级的红酒大派送还意外改变了一代法国人的饮酒地图：无数原本习惯喝啤酒的北方人和喝苹果酒的诺曼底人，全在战壕里被“驯化”成了终身红酒客。

有了酒，法国人对主食和肉的态度同样透着一股倔强。当战斗激烈、热饭送不上去时，法军应急口粮里的腌牛肉罐头被全军统一叫做 **“猴子肉”（Singe）** 。这外号的来历在老兵中间众说纷纭，最流传的说法来自曾派驻马达加斯加等热带殖民地的法国老兵——他们调侃罐头里那些纤维粗硬、看不出原本形状的碎肉块八成是拿猴子肉充数的。名字听着渗人，实际上就是普普通通的罐装咸牛肉，味道跟英军的 Bully beef 属于难兄难弟。

但跟英国人习惯凑合啃饼干不同，法国人对 **“面包必须是刚烤出来的”** 这件事有着近乎偏执的尊严。为了不让士兵长期啃崩牙的军用干饼（*galettes*），法国后勤部门直接把成排的 **轮式野战面包烤炉（boulangeries de campagne）** 拉到战线后方，像移动工厂一样昼夜不停地烘焙圆面包和军用长面包（*pain de guerre*），再靠窄轨铁路和卡车抢运到前线。与此同时，法军最看重每天两顿热汤炖菜（*la soupe*），哪怕前线炮火连天，每天仍有专门的送饭小队（*corvée de soupe*）提着沉重的保温汤桶、猫着腰在交通壕里狂奔，拿命换战友胃里的一口热乎气。

[grid] ![1916年1月，一名法军步兵在沙袋与原木加固的掩体炊事车旁双手捧杯品尝热饮](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/french-poilu-rolling-kitchen-1916.webp) ![1916年1月，法军成排架设的轮式野战面包烤炉正冒烟烤制军用面包](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/french-field-bakery-ovens-1916.webp) [/grid]

这种对热食和红酒的死磕，让法军在西线大部分时间里吃得比同壕的英军更有“人味”。代价则是极高的后勤损耗——负责抬汤和背锡酒壶的杂役兵经常在半路挨炮弹，送达战壕时，汤桶里混进几把泥土和弹片渣是家常便饭。可只要掀开桶盖还冒着白气，法国大兵还是会熟练地掏出搪瓷杯，先舀一勺热汤，再往自己水壶里灌满今天的 *Pinard*。

![1916年2月10日雪后，法军第302步兵团士兵提着饭盒排队从流动炊事车领取热汤](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/french-soup-distribution-jolival-1916.webp)

| 维度 | 评分 | 实测锐评 |
| :--- | :--- | :--- |
| **饱腹** | ★★★★☆ | 热汤加鲜面包顶饱，极少陷入系统性断粮 |
| **口感** | ★★★★☆ | 宁肯顶着炮火送热汤、拉烤炉，也要守住法兰西餐桌体面 |
| **慰藉** | ★★★★★ | *Pinard* 红酒一路涨到日供 3/4 升，冲锋前的液体镇定剂 |
| **后勤** | ★★★★☆ | 本土铁路与移动烤炉靠谱，但前沿送饭小队伤亡惨重 |

---

# 美国：后勤暴发户入场，带火国民甜甜圈

1917 年，当美军远征军（AEF，绰号 “Doughboys”）哼着歌、坐着涂满迷彩的运兵船跨越大西洋踏上法国土地时，打了三年仗、脸颊凹陷的英法老兵看着美国人的补给清单，眼睛都直了。

在欧洲列强已经开始紧缩鲜肉份额、甚至往面包里掺代用料的第四个年头，美国人带到法国的野战配给标准堪称“后勤暴发户”级别：充足的鲜牛肉或腌培根、松软的白面面包、真材实料的烘焙咖啡、份量惊人的白糖与黄油、土豆干果，甚至还有定期配发的糖果和香烟，日均热量稳稳顶在 **3,500 至 4,000 大卡** 以上。哪怕美军开上火线、脱离野战厨房，不得不啃起沉甸甸的应急“储备口粮”（Reserve Ration——含 1 磅罐装咸牛肉、两盒 8 盎司硬饼干、研磨咖啡、白糖和盐），嘴上也跟着前辈学会了把罐头咸牛肉贬损成 **“罐头威利”（Canned Willie）** 或 **“贫民窟炖菜”（Slum）** ，可只要一撤回二线，热腾腾的肉菜、咖啡和白面包立马接上，根本不是欧洲同行能比的体量。

把这种“降维打击”推向封神时刻的，不是美国陆军军需部，而是两百多位跟着大军开到法国前线的 **救世军女志愿者**。

1917 年 10 月，配属给美军第 1 步兵师的救世军少尉 **海伦·珀维安斯（Helen Purviance）** 和 **玛格丽特·谢尔顿（Margaret Sheldon）** 在法国东部的冷雨泥泞里看着满脸疲惫的新兵，原本想烤点苹果派帮大家解解乡愁。可前线小屋里连正经烤箱都没有，两人灵机一动：烤不了派，那就拿猪油炸面团吧！没有擀面杖，就用洗净的空葡萄酒瓶凑合；没有模具，就拿空的发酵粉铁罐和炼乳筒压出圆环（连传闻里最早几批面团都是借士兵洗净的钢盔或浅平底锅热油炸出来的）。

[grid] ![1918年4月8日法国安索维尔，救世军“甜甜圈姑娘”在断壁残垣旁免费向美军第26师士兵分发甜甜圈与热咖啡](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/us-doughnut-lassies-ansauville-1918.webp) ![1918年驻法美军士兵端着铁饭盒在便携式野战厨房前排队领餐](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/us-aef-portable-kitchen-mess-1918.webp) [/grid]

油锅一响，焦香混着甜味顺着潮湿的法国村巷飘出去几百米，刚从战壕里撤下来的年轻美国兵瞬间排起长队。每人免费领到几个滚烫松软的甜甜圈配上一大杯热咖啡，恍如在泥地里摸到了老家厨房的门把手。这群顶着炮声炸点心的姑娘很快赢得了 **“甜甜圈姑娘”（Doughnut Lassies）** 的传奇绰号；战后两百万美军把这份战地记忆带回本土，直接把原本不算主流的甜甜圈捧成了美国国民美食——1938 年大萧条时期，救世军为了纪念她们，甚至专门设立了沿袭至今的 **“全国甜甜圈日”（National Donut Day）** 。

| 维度 | 评分 | 实测锐评 |
| :--- | :--- | :--- |
| **饱腹** | ★★★★★ | 肉多糖多白面包管够，热量稳压欧洲同行一截 |
| **口感** | ★★★★☆ | 一线照样得啃牛肉罐头，撤回二线立刻吃回热肉热菜 |
| **慰藉** | ★★★★★ | 真烘焙咖啡配足量白糖，外加断壁残垣旁的现炸甜甜圈 |
| **后勤** | ★★★★★ | 隔着大西洋的工业暴发户，补给体量直接拉满仇恨 |

---

# 德国：开局五星野战厨房，结局“代用品”炼狱

把视线跨过铁丝网，投向战壕另一侧的德国，餐桌上的画风瞬间拧成了另一副模样。如果只看 1914 年夏天刚踏入比利时和法国时的账面，德军伙食稳坐欧洲第一梯队，甚至在“战地做饭工程化”这件事上遥遥领先所有对手。

德国人手里有两件当时堪称黑科技的法宝。第一件是德军士兵爱得不行的马拉野战炊事车——**“炖菜大炮”（Gulaschkanone）** 。这辆两轮或四轮铁车装有一根高耸的折叠烟囱，远看活脱脱像一门火炮，核心设计却是极其精巧的双层夹套锅（利用甘油或水浴保温），连灶膛带烟道一体成型。这意味着部队在泥泞公路上急行军时，炊事兵可以**边走边炖肉**；部队刚一停下扎营，掀开锅盖就是滚烫浓稠的土豆炖牛肉、熏肉豆子汤和真咖啡。协约国士兵但凡在战场上缴获一辆德军“炖菜大炮”，开心程度丝毫不亚于缴获一挺重机枪。

![约1914—1915年德国野战明信片：德军士兵围在“炖菜大炮”（野战炊事车）大锅旁打热饭](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/german-gulaschkanone-rations-1914.webp)

第二件法宝则是现代速食浓汤块的亲祖宗——**“豌豆香肠”（Erbswurst）** 。它压根不是肉肠，而是 1867 年由柏林厨师 **约翰·海因里希·格吕内贝格（Johann Heinrich Grüneberg）** 发明的压缩速食军粮：把豌豆粉、培根脂肪、洋葱和盐压成紧实的圆片，用油纸裹成香肠状。1870 年普法战争爆发前，普鲁士军方一眼相中并重金买断专利，1889 年又由食品巨头 **家乐（Knorr）** 接手量产（竟然一直卖到 2018 年才停产）。打起仗来，德国士兵的铁口粮（*Eiserne Portion*）里塞着一卷豌豆香肠，掰下一片丢进沸水里搅匀，几分钟就是一碗高热量浓汤。1914 年开局那会儿，德军一线士兵每天纸面能拿到 **3,500 到 4,000 大卡** 以上，全麦黑面包（*Kommissbrot*）厚实顶饱，肉、猪油、真咖啡甚至雪茄和啤酒都供应充足。

可惜，英国皇家海军往北海横起一道远距离海上封锁线，把德国的海外粮食、肉类、化肥和咖啡进口死死掐断之后，德军饭盒的画风开始了断崖式自由落体。

最先沦陷的是面包。1914 年底，德国政府颁布法令，强行要求在黑麦面包里掺入 **5%** 马铃薯粉以节省谷物，称之为 **K 面包（K-Brot，既指马铃薯面包 *Kartoffelbrot*，又暗指战争面包 *Kriegsbrot*）** ；没过多久比例涨到 **10%**；到 **1915 年 1 月** 全面实行面包配给券（*Brotkarte*）时，更是推出了掺入高达 **20%** 马铃薯粉的 **KK 面包**。从那以后，面粉里的东西越来越离谱：麸皮、大麦、甜菜渣、芜菁粉，甚至连士兵都在怒骂啃到了“木屑和稻草”。这种灰沉沉的战时面包又粘又酸、极难消化，吃下去胃胀烧心成了全军通病。

[grid] ![家乐（Knorr）自1889年起持续生产的德式“豌豆香肠”浓缩汤块实物与切片](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/german-erbswurst-knorr.webp) ![1915年6月柏林面包配给卡纪念明信片，印有“日用的饮食，今日赐给我们”字样与25克至200克面包券](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/german-brotkarte-1915.webp) [/grid]

更荒诞的是席卷全德国的 **代用品（Ersatz）** 狂潮。拉丁美洲的咖啡豆断货了？德国人拿烤糊的橡子、大麦、菊苣根甚至烤胡萝卜皮磨粉冲水，端上来黑乎乎苦兮兮，看着像咖啡，里面却连半毫克咖啡因都没有。果酱没水果和糖？拿芜菁加甜菜熬。到了 1916—1917 年那个马铃薯绝收的 **“芜菁之冬”（Steckrübenwinter）** 之后，原本拿来喂猪的饲料芜菁正式接管了帝国的餐桌——后方平民靠芜菁肉排、芜菁汤和芜菁面包吊命，前线曾经风光无限的“炖菜大炮”里，熬的也只剩稀汤寡水、飘着几片灰白萝卜的 **“铁丝网汤”（Drahtverhau）** 。

到 1918 年，德国一线士兵的实际日均热量已经一路暴跌至 **2,000 大卡以下**（国内部分城市平民甚至跌破 1,000 大卡）。一群在泥壕里每天消耗四千大卡体力的壮年男子，天天靠不到一半的热量硬扛，还要听后方报纸吹嘘“U 艇很快就会把英国人饿死”——这笔账，终究要在 1918 年春天的战场上连本带利地算清。

| 维度 | 评分 | 实测锐评 |
| :--- | :--- | :--- |
| **饱腹** | ★★★★★ → ★☆☆☆☆ | 1914 逼近四千大卡，1918 跌破两千 |
| **口感** | ★★★★☆ → ☆☆☆☆☆ | 从“炖菜大炮”炖肉一路滑坡进芜菁铁丝网汤 |
| **慰藉** | ★★★☆☆ → ★☆☆☆☆ | 真咖啡与啤酒断供，只剩不含咖啡因的烤橡子水 |
| **后勤** | ★★★★☆ → ★☆☆☆☆ | 炊事工程天下第一，最终败给北海上的海上封锁线 |

---

# 离开西线之后

如果说西线还有英法美靠海权和大西洋后勤硬撑出的体面，德国好歹也曾有过开局的风光，那么把镜头转向阿尔卑斯绝壁、东线大平原与中东沙漠，连这份短暂的体面都被抽干了。

## 意大利

意大利算是个颇具黑色幽默色彩的例外。1915 年参战后，意大利皇家陆军被甩上了冰天雪地的阿尔卑斯绝壁与喀斯特乱石坡，很多哨所建在近乎垂直的雪峰岩脊上，骡马和挑夫（*portatori*）一遇暴雪、雪崩或敌军炮火就寸步难行。为了不让山顶的官兵活活饿死，意大利工兵硬是在群峰峡谷间架起了密密麻麻的军用索道网络——**战地索道（*teleferica*）** ，像高空外卖缆车一样，把弹药、木柴连同装在保温容器里的每日伙食（*rancio*）一路吊上云端。可一旦钢缆被炮弹打断或大雪封山，山顶上立刻只剩一句在部队里流传的苦涩吐槽：*“等热饭终于吊上来，菜早凉透了，份量也少了一半。”*

![一战意大利高山战线：意军高山部队利用索道与滑轮向雪山绝壁吊运补给木箱、军犬与火炮](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/italian-alpine-cableway-supplies.webp)

鲜肉送不上山时，意大利兵最常面对的是印着军需处缩写 **A.M.**（*Amministrazione Militare*）的 **肉罐头（*scatoletta*）** 。因为质地粗糙、肉冻发腻又吃不出本来面目，意大利官兵很快就给 A.M. 编出了一个堪比法军“猴子肉”的毒舌解字——**“死驴肉”（*Asino Morto*）** ，这外号甚至一路跟着意军传进了二战。可只要后勤接得上，意军的标准菜单就把亚平宁半岛的灵魂刻进了骨子里：开战初期纸面日配 **750 克小麦面包**、**200 克意大利面**（北方部队常换成玉米糊 *polenta*）、**375 克鲜肉**（后期缩水到 250 克，常拿咸鳕鱼 *baccalà* 顶替），外加每天 **250 毫升红酒**；到了高海拔严冬或发起绝望冲锋前，军官还会分发辛辣呛喉的 **格拉巴酒（grappa，果渣白兰地）** 壮胆御寒。

荒诞的是，尽管前线伙食在 1917 年卡波雷托惨败前一直偏紧、南北方士兵还为“该吃玉米糊还是意面”闹过口味摩擦，但对无数来自南部贫瘠乡村、在家一年见不着几顿肉的意大利农民来说，军营大锅反而成了他们人生中头一次规律吃上意面、牛肉、奶酪和咖啡的地方——一战的军用食堂，阴差阳错地把原本四分五裂的地方口味捏成了一套统一的“意大利国民食谱”。

| 维度 | 评分 | 实测锐评 |
| :--- | :--- | :--- |
| **饱腹** | ★★★☆☆ | 前期偏紧，1918 年后才逐步稳住热量线 |
| **口感** | ★★★☆☆ | 面包、意面、奶酪配咸鳕鱼，意外替底层农民改善了伙食 |
| **慰藉** | ★★★★☆ | 每日配红酒，高山严冬和冲锋前还有烈性格拉巴酒壮胆 |
| **后勤** | ★★☆☆☆ | 阿尔卑斯绝壁全靠骡马与索道吊饭，一断缆就只能啃“死驴肉”罐头 |

## 奥匈帝国

往北翻过山头，奥匈帝国的军营食堂则是另一种修罗场。这支拼凑了奥地利人、匈牙利人、捷克人、波兰人、克罗地亚人、意大利人等十几个民族的联合陆军（*Gemeinsame Armee*），连基层连队发口令都要翻译好几种语言，饮食习惯更是南辕北辙。开战之初，这副摊子在账面上并不算寒酸：大锅炖 **古拉什（*Gulasch*）** 、猪油、黑面包和土豆还能勉强周转，为了配合维也纳和布达佩斯深入骨髓的咖啡执念，军需部门甚至专门给前线配发了便携的 **咖啡浓缩块（*Kaffeekonserve*）** ，方便士兵化水提神。

真正把奥匈餐桌掀翻的，不仅是协约国的海上封锁，还有帝国内部那道 1867 年二元体制留下的致命裂痕：**外莱塔尼亚（匈牙利）** 手握肥沃的多瑙河谷与大平原，是全帝国的粮仓和牧场；工业发达、人口稠密的 **内莱塔尼亚（奥地利）** 却严重依赖匈牙利供粮。大战一拖长，农业劳力被抽干、收成暴跌，匈牙利政府迅速选择先保自家消费与本国部队，对奥地利一侧严控谷物和牲畜出口。结果到 1917 年，帝国农业总产值暴跌约四成，牛羊存栏锐减七八成——维也纳街头爆发面包骚乱的同时，连前线战壕里的供给也跟着畸形分裂，同一条战线上都可能出现后勤冷热不均的荒诞景象。

等到战争步入最后一年，最初的咖啡浓缩块早已沦为烤菊苣、无花果渣、大麦与甜菜根压成的苦涩代用块，古拉什大锅里清汤寡水照得出人影。驻守意大利前线的奥匈部队普遍陷入严重营养不良——历史研究记录显示，**1918 年不少前线奥匈士兵的平均体重跌到了区区 50 公斤上下**。啃掺木屑的代用面包、满山挖野菜甚至宰杀瘦骨嶙峋的军马充饥，成了这个古老帝国临终前的日常。

![1915年喀尔巴阡山脉拉沃奇内，奥匈帝国士兵挤在简陋木棚下排队领取野战厨房配给](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/austro-hungarian-field-kitchen-lawoczne-1915.webp)

| 维度 | 评分 | 实测锐评 |
| :--- | :--- | :--- |
| **饱腹** | ★★☆☆☆ → ☆☆☆☆☆ | 后期全面饥荒，1918 年不少前线士兵体重跌至 50 公斤上下 |
| **口感** | ★★☆☆☆ → ☆☆☆☆☆ | 从古拉什炖肉跌成木屑面包配野菜，临终帝国的餐桌修罗场 |
| **慰藉** | ★☆☆☆☆ | 咖啡浓缩块沦为烤大麦与菊苣压块，连一点热乎盼头都难保 |
| **后勤** | ★☆☆☆☆ | 匈牙利捂紧粮仓、奥地利挨饿内耗，多民族食堂从头乱到尾 |

## 沙皇俄国

东线的沙皇俄国更魔幻：明明手握乌克兰黑土地这个全欧洲最大的粮仓，前线士兵却活生生吃到了闹革命。论起传统野战伙食底子，俄军本来极度耐造——大块厚实的粗黑麦面包（*chyorny khleb*）、扛放几个月都不坏的岩石级烤 **黑面包干（*sukhari*）** ，泡进流动炊事车熬出的 **卷心菜汤（*shchi*）** 或 **荞麦与小米粥（*kasha*）** 里，再配上一杯 **大茶炊（*samovar*）** 冲出的滚烫浓茶，本是为东欧严冬量身定做的续命套餐。

可 1914 年 8 至 9 月总动员刚启动，沙皇尼古拉二世就干了一件让所有士兵和财政大臣一起傻眼的大事——颁布全国 **禁酒令（*suhoi zakon*）** ，直接全面禁售伏特加等烈酒。沙皇原本是怕重演日俄战争动员期间满大街醉兵闹事的丑剧，却忘了国营酒类专卖收入在战前占了**整个沙俄帝国财政预算的近三分之一**。一道禁令瞬间把国库砸出黑洞，政府只能疯狂印钞引发恶性通胀；乡下农民眼看城里纸币不值钱，干脆囤起粮食偷偷私酿土酒（*samogon*），既烧掉了宝贵口粮，又让前线没酒压惊的俄军士兵彻底失去了传统的冬季麻药。

雪上加霜的是烂透的铁路调度、军需贪腐与动员失控。明明后方产粮区堆着成吨谷物，却因为机车短缺和调度混乱烂在偏远车站；前线战壕里的士兵常常连续几天断顿，好不容易领到手的黑面包发霉长毛，连给 *sukhari* 泡水的柴火都找不到。等到 1917 年严冬连首都彼得格勒都排起一眼望不到头的面包长队时，饭盒见底的俄国士兵已经不再愿意替沙皇扛枪了。

![1914年沙俄帝国军队马拉野战炊事车与正在大锅旁忙碌的俄军炊事兵](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/russian-field-kitchen-1914.webp)

| 维度 | 评分 | 实测锐评 |
| :--- | :--- | :--- |
| **饱腹** | ★★★☆☆ → ★☆☆☆☆ | 纸面黑面包干配浓汤极扎实，实际常年挨饿断顿 |
| **口感** | ★★☆☆☆ | 卷心菜汤配荞麦粥本算实在，可发霉黑面包毁掉一切 |
| **慰藉** | ★★☆☆☆ | 沙皇一纸禁酒令掐断伏特加，大茶炊热茶也暖不回溃散的军心 |
| **后勤** | ★☆☆☆☆ | 坐拥全欧粮仓却让粮食烂在车站，烂铁路直接送走沙皇 |

## 奥斯曼帝国

在主要参战国里后勤最惨烈的，当属奥斯曼帝国。这个刚打完巴尔干战争、几乎没有现代食品工业的帝国，要同时在加里波利、高加索雪山、美索不达米亚和巴勒斯坦沙漠四面作战。铁路支离破碎、卡车凤毛麟角，许多奥斯曼士兵的口粮退化到了近乎中世纪的简朴程度。撑起大军主食底线的，是帝国传承数百年、经过二次烘烤脱水、硬得像石块却能扛住长途驼运和酷热的军用硬饼 **佩克西梅特（*peksimet*）** ——在后方通风晾干房里，成千上万块硬饼像砖墙一样从地板一直码到天花板。配着它下咽的，通常只有 **碎小麦（*bulgur*）** 、杂粮大麦饼、一小把腌橄榄或无花果干，以及偶尔一碗稀薄的洋葱羊肉汤。

![一战奥斯曼军队后方通风晾干房，准备运往前线的佩克西梅特硬面包干从地面一直堆至天花板](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/ottoman-peksimet-drying-room.webp)

也正因为两边饭盒里缺的东西刚好互补，加里波利战场上演过一战最令人动容的一场“无人区物物交换”。**1915 年 5 月 19 日**，奥斯曼军团向澳新军团阵地发起惨烈反攻，战败后数千具遗体倒在酷热难当的无人区里腐烂发臭。双方破例达成协议，在 **5 月 24 日** 从早 7 时半到下午 4 时半全线停火掩埋阵亡者。几个小时前还在互相扣扳机的奥斯曼兵和澳新兵走出战壕、并肩挖坑，很快就顺手做起了跨阵营小买卖：奥斯曼士兵掏出品质极佳、让对手垂涎已久的 **土耳其烟草与卷烟**，从澳新兵手里换来自己梦寐以求的 **咸牛肉罐头、白糖和茶叶**。

可惜，一场九小时的停火填不满帝国崩坏的补给黑洞。当战事拖进巴勒斯坦与美索不达米亚漫长酷热的沙漠消耗战后，连佩克西梅特硬饼和稀汤都时常断供；成千上万奥斯曼士兵并非倒在英军机枪下，而是被坏血病、斑疹伤寒和赤裸裸的饥饿拖垮了身体。

![加里波利前线，奥斯曼士兵手捧金属浅盘排队从三口冒烟的黑铁锅前领餐](https://img.nightbugclub.cn/posts/history/WWI/261110-WWI-ST5-trench-food-review/ottoman-kitchen-crew-gallipoli.webp)

| 维度 | 评分 | 实测锐评 |
| :--- | :--- | :--- |
| **饱腹** | ★☆☆☆☆ | 佩克西梅特硬饼、碎小麦配几颗橄榄，长期徘徊在饥饿线边缘 |
| **口感** | ★☆☆☆☆ | 退化到近乎中世纪的极简口粮，连热肉汤都成了稀罕物 |
| **慰藉** | ★☆☆☆☆ | 土耳其好烟草能在停火日换罐头，却抵不过坏血病和漫长消耗 |
| **后勤** | ☆☆☆☆☆ | 多线作战叠加低工业化与残破铁路，全战最惨补给线之一 |

---

# 一个英军补给站“吃垮”了德国军队

绕了整个欧洲一圈，所有关于“谁家军粮难吃、谁家红酒发酸”的玩笑，都在 **1918 年 3 月底** 的法国北部戛然而止。

那时，德国倾尽最后家底发动了“米夏埃尔行动”（Operation Michael），试图在美军主力全面投入前击垮英法联军。头几天，德军精锐突击队势如破竹，撕开了英军第五集团军的防线，一路推进到索姆河畔的巴波姆（Bapaume）和阿尔贝（Albert）一带。从纯战术地图上看，通往亚眠的大门几乎敞开了。

然后，一件让德军司令部完全无法理解的怪事发生了：明明侦察机回报前方几乎没有成建制的英军抵抗，冲在最前面的德国步兵却在阿尔贝附近**莫名其妙地停了下来**。

德军参谋军官兼作家 **鲁道夫·宾丁（Rudolf Binding）** 奉命驱车赶往前线查明原因。车刚靠近阿尔贝，他就被眼前的荒诞景象惊得说不出话来——那是一支正在彻底失控的军队，但拦住他们的不是坦克，而是撤退不及的英军补给站：

> “刚靠近阿尔贝，我就看到了奇异的景象。一些简直不像人间生灵的怪人沿着公路迎面走来……浑身挂满一箱箱饼干、肉罐头、猪油、白糖、咖啡和烟草。有人扛着巨大的整扇培根踉踉跄跄地走着……另一些人推着装得鼓鼓囊囊的手推车，或骑着塞满战利品的自行车。公路两旁到处都坐着士兵，正大口往嘴里猛塞英国口粮。”

他在战地日记《战争中的宿命论者》（*A Fatalist at War*）里冷峻地记下了第二天的结局：那群在阿尔贝喝红酒喝到醉醺醺、满怀胜利喜悦重新出发的德国兵，刚爬上铁路路堤，就被几挺稳住阵脚的英国机枪当场扫倒了一片。

延误的那几个小时固然致命，但比失控的军纪更致命的，是德国士兵咬下那口松软白面包、咽下那勺真咖啡和咸培根时，脑子里轰然碎裂的声音。整整四年，柏林的宣传机器都在向他们灌输同一个故事：帝国的潜艇正在把英国勒死，对面的英国人和我们一样吃着代用品、啃着芜菁、马上就要饿趴下了。直到亲手撬开英军前线仓库的木箱，闻到真正的黄油、炼乳、巧克力和红酒味，这些面黄肌瘦的德国兵才在一瞬间明白了一个最残酷的真相——

原来被饿垮的，从头到尾只有自己。

从那以后，哪怕枪炮又多响了七个月，这桌跨越四年的战壕大餐已经分出了胜负。一战由重炮、铁丝网、坦克和凡尔赛的谈判桌共同写就，但撑起整场工业化总体战最底层的，是另一条看不见的火线：谁能把一罐咸牛肉、一块白面包、一口滚烫的煤油茶或者一个刚出锅的甜甜圈，源源不断地送进几百万个泥坑里的饭盒。当某一方的锅里只剩水煮芜菁，而对手还能在断壁残垣旁免费派发甜甜圈时，饥饿就已经替机枪提前宣判了结局。

---

# 参考资料

## 写作参考资料

1. **Rachel Duffett** — _The Stomach for Fighting: Food and the Soldiers of the Great War_（Manchester University Press，2012）  
   聚焦一战英军士兵的真实饮食体验，剖析纸面配给与战壕现实的落差、梅子苹果酱梗、茶文化及前线野生烹饪习惯。

2. **Rudolf Binding** — _A Fatalist at War_（译：Ian F. D. Morrow，George Allen & Unwin，1929）  
   一战德军参谋军官战地日记，留存 1918 年春季攻势期间德军在阿尔贝哄抢英军补给站粮酒、进攻受阻的一手目击记录。

3. **Xu Guoqi（徐国琦）** — _Strangers on the Western Front: Chinese Workers in the Great War_（Harvard University Press，2011）  
   系统考证一战英法招募十四万中国劳工的合同细节与营地生活，包括面向山东等北方华工配置白面、肉蔬、茶油与华籍炊事员的史实。

4. **Emmanuelle Cronier** — [Food and Nutrition](https://encyclopedia.1914-1918-online.net/article/food-and-nutrition/)（_1914-1918-online: International Encyclopedia of the First World War_）  
   总论一战全球粮食动员与军事营养学，涵盖交战各方热量测算、海上封锁“饥饿武器”及后勤体系对士气的决定性影响。

5. **Stéphane Le Bras & Emmanuelle Cronier** — [Food and Nutrition (France)](https://encyclopedia.1914-1918-online.net/article/food-and-nutrition-france/)（_1914-1918-online: International Encyclopedia of the First World War_）  
   详述法国一战期间军民食品补给、*Pinard* 红酒配给飙升、野战面包烤炉与热食配送制度。

6. **Belinda Davis** — [Food and Nutrition (Germany)](https://encyclopedia.1914-1918-online.net/article/food-and-nutrition-germany/)（_1914-1918-online: International Encyclopedia of the First World War_）  
   梳理协约国海上封锁下德国从常规配给滑向 *K-Brot*、*Ersatz* 代用品与“芜菁之冬”饥荒的演变脉络。

7. **Ian Miller** — [Food and Nutrition (Great Britain and Ireland)](https://encyclopedia.1914-1918-online.net/article/food-and-nutrition-great-britain-and-ireland/)（_1914-1918-online: International Encyclopedia of the First World War_）  
   讨论英国及爱尔兰在潜艇战威胁下的粮食保供、配给管制及与欧陆盟友/敌国截然不同的海运韧性。

8. **Ernst Langthaler** — [Food and Nutrition (Austria-Hungary)](https://encyclopedia.1914-1918-online.net/article/food-and-nutrition-austria-hungary/)（_1914-1918-online: International Encyclopedia of the First World War_）  
   分析奥匈帝国因奥匈两半分配撕裂与农业暴跌导致的军民严重营养不良及前线崩溃。

9. **Maria Concetta Dentoni** — [Food and Nutrition (Italy)](https://encyclopedia.1914-1918-online.net/article/food-and-nutrition-italy/)（_1914-1918-online: International Encyclopedia of the First World War_）  
   考察意大利皇家陆军 *rancio* 配给制度、面包与意面管制及其对统一意大利国民饮食文化的深远影响。

10. **Iaroslav Golubinov** — [Food and Nutrition (Russian Empire)](https://encyclopedia.1914-1918-online.net/article/food-and-nutrition-russian-empire/)（_1914-1918-online: International Encyclopedia of the First World War_）  
    揭示沙俄作为产粮大国却因铁路瘫痪与分配失灵引发前线断粮和 1917 年面包暴动的结构性症结。

11. **Melanie Schulze-Tanielian** — [Food and Nutrition (Ottoman Empire/Middle East)](https://encyclopedia.1914-1918-online.net/article/food-and-nutrition-ottoman-empire-middle-east/)（_1914-1918-online: International Encyclopedia of the First World War_）  
    记录奥斯曼帝国在多线作战与低工业化条件下惨烈的军粮匮乏、坏血病减员与黎巴嫩山大饥荒。

12. **Australian War Memorial** — [Anzac biscuits](https://www.awm.gov.au/articles/encyclopedia/anzac/biscuit)  
    辨析加里波利前线坚硬如木板的军用硬饼干（Anzac wafers/tiles）与战后定型的香甜燕麦“澳新饼干”之间的史实边界，并收录随军神父约翰·费伊原话。

13. **Guoqi Xu（徐国琦）** — [Chinese Labour Corps](https://encyclopedia.1914-1918-online.net/article/chinese-labour-corps/)（_1914-1918-online: International Encyclopedia of the First World War_）  
    概述一战西线英法华工营的招募规模、管理差异与营地后勤保障。

## 文中配图来源

1. **1917年5月阿拉斯战役期间，英军戈登高地团士兵在预备壕内就地切分面包与罐头口粮**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:The_Battle_of_Arras,_April-may_1917_Q5224.jpg)。John Warwick Brooke 摄；英国帝国战争博物馆（IWM）馆藏，编号 Q 5224；公有领域（英国官方一战战地照片）。
2. **1917年巴波姆附近蒂卢瓦废墟中，英军士兵用铁皮罐炭炉做饭，身旁战友正拎着两只方铁水桶**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Cooking_dinner_amid_the_ruins_of_Thilloy,_near_Bapaume_(4687912425).jpg)。苏格兰国家图书馆（National Library of Scotland）馆藏，编号 74549574；无已知版权限制（Flickr Commons）。
3. **暴风雪中，英国皇家炮兵士兵挤在师属移动茶水车前手捧热茶碗**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Cup_that_cheers_(4687962565).jpg)。苏格兰国家图书馆（National Library of Scotland）馆藏，编号 74549288；无已知版权限制（Flickr Commons）。
4. **1914年驻法英属印度士兵光脚蹲在土灶边，用自带铜锅烹制符合宗教戒律的餐食**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Indian_soldier_cooking_-_in_France_LCCN2014697839.jpg)。Bain News Service 出版；美国国会图书馆馆藏，编号 LCCN 2014697839；公有领域。
5. **1917年澳大利亚第4轻骑兵团在沙袋围起的野战炊事房外合影**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:AWMJ05998Cooking.jpg)。澳大利亚战争纪念馆（Australian War Memorial）馆藏，编号 J05998；公有领域。
6. **1917年7月14日，法国卡埃斯特尔华工营的中国炊事员在土灶与自制面箱前蒸制白面馒头**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:The_Battle_of_Passchendaele,_July-november_1917_Q5893.jpg)。John Warwick Brooke 摄；英国帝国战争博物馆（IWM）馆藏，编号 Q 5893；公有领域（英国官方一战战地照片）。
7. **1917年法国画家 R. 塞雷所绘《向“皮纳尔老爹”致敬》，一名法军步兵正郑重向“PINARD”大酒桶行军礼**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Le_salut_au_pinard._Dessin_de_R._Serrey._1917..jpg)。R. Serrey 绘（1917 年）；公有领域。
8. **1916年1月，一名法军步兵在沙袋与原木加固的掩体炊事车旁双手捧杯品尝热饮**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Cuisine_roulante_bien_prot%C3%A9g%C3%A9e,_un_poilu_go%C3%BBte_le_jus_avec_satisfaction,_dans_un_abri_en_sacs_de_terre_et_rondins_-_btv1b9044346p.jpg)。Agence de presse Meurisse 出品；法国国家图书馆（BnF）馆藏，编号 btv1b9044346p；公有领域。
9. **1916年1月，法军成排架设的轮式野战面包烤炉正冒烟烤制军用面包**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Les_fours_de_boulangerie_de_campagne_-_btv1b9044271d.jpg)。Agence de presse Meurisse 出品；法国国家图书馆（BnF）馆藏，编号 btv1b9044271d；公有领域。
10. **1916年2月10日雪后，法军第302步兵团士兵提着饭盒排队从流动炊事车领取热汤**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Distribution_de_la_soupe_pr%C3%A8s_du_poste_de_secours_du_302e_d%27infanterie_au_vallon_de_Jolival.jpg)。Paul Ernest Maurice Ribar 摄；法国当代国际文献图书馆（La contemporaine / Argonnaute）馆藏；[Licence Ouverte](https://www.etalab.gouv.fr/licence-ouverte-open-licence)。
11. **1918年4月8日法国安索维尔，救世军“甜甜圈姑娘”在断壁残垣旁免费向美军第26师士兵分发甜甜圈与热咖啡**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:111-SC-10445_-_Salvation_Army_Girls,_Gladys_and_Irene_McIntyre,_Myrtle_Turkington_and_Stella_Young,_serving_doughnuts_and_coffee_to_soldiers._26th_Division,_Ansonville,_France._-_NARA_-_55181223.jpg)。美国陆军通信兵团摄；美国国家档案馆（NARA）馆藏，编号 111-SC-10445 / 55181223；裁去档案卡底板留白；公有领域（美国联邦政府作品）。
12. **1918年驻法美军士兵端着铁饭盒在便携式野战厨房前排队领餐**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Military_Administration_-_In_Service_of_the_Interior_-_Supply_Service_-_Rations_-_Field_Kitchens_and_Bakeries_-_SERVING_RATIONS._American_soldiers_waiting_for_mess_in_front_of_portable_kitchen_in_France_-_NARA_-_45501054.jpg)。Captain Moore 供图；美国国家档案馆（NARA）馆藏，编号 45501054；裁去档案卡底板留白；公有领域（美国联邦政府作品）。
13. **约1914—1915年德国野战明信片：德军士兵围在“炖菜大炮”（野战炊事车）大锅旁打热饭**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Das_Deutsche_Heer_-_Feldk%C3%BCche._Essenausgeben.jpg)。佚名摄制，一战德国野战明信片；公有领域。
14. **家乐（Knorr）自1889年起持续生产的德式“豌豆香肠”浓缩汤块实物与切片**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Erbswurst-1.jpg)。Rainer Zenz 摄；[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。
15. **1915年6月柏林面包配给卡纪念明信片，印有“日用的饮食，今日赐给我们”字样与25克至200克面包券**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Ansichtskarte_mit_Brotkarte_1915.jpg)。佚名印制（1915 年）；公有领域。
16. **一战意大利高山战线：意军高山部队利用索道与滑轮向雪山绝壁吊运补给木箱、军犬与火炮**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Hoisting_war_material_up_mountains_to_the_Italian_Front.png)。意大利陆军官方供图；公有领域。
17. **1915年喀尔巴阡山脉拉沃奇内，奥匈帝国士兵挤在简陋木棚下排队领取野战厨房配给**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Feldk%C3%BCche,_Lawoczne._(BildID_15517151).jpg)。奥匈帝国战地新闻局摄影部（k.u.k. Kriegspressequartier）摄；奥地利国家图书馆图像档案（Bildarchiv Austria）馆藏，编号 15517151；公有领域。
18. **1914年沙俄帝国军队马拉野战炊事车与正在大锅旁忙碌的俄军炊事兵**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:The_Russian_army_from_within_(1914)_(14784914705).jpg)。原载 William Barnes Steveni _The Russian Army from Within_（1914 年）；Internet Archive Book Images 数字化；无已知版权限制（Flickr Commons）。
19. **一战奥斯曼军队后方通风晾干房，准备运往前线的佩克西梅特硬面包干从地面一直堆至天花板**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Preparation_of_dired_bread_for_the_Turkish_army._Airy_drying_rooms_for_the_stacks_of_bread_-_NARA_-_17390290.jpg)。一战德国官方摄影（Bufa 1792）；美国国家档案馆（NARA）馆藏，编号 165-GB-1792 / 17390290；裁去档案卡底板留白；公有领域。
20. **加里波利前线，奥斯曼士兵手捧金属浅盘排队从三口冒烟的黑铁锅前领餐**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Kitchen_crew_distributing_the_food_to_soldiers.jpg)。土耳其总参谋部历史档案（Turkish General Staff）；公有领域。
