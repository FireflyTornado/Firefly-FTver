---
title: 什么叫你的压缩包越压越大？从 Evihcra 拆解压缩原理的“极限”
description: 一份“学习资料”有 10 GB，解压完只有几十 KB，比主人还小，是怎么回事呢？ 顺着一个反直觉的整活项目往里挖，从信息熵、霍夫曼树、LZ77 到 Zstandard，再一路拆解压缩炸弹与“反向压缩炸弹”的底裤。
published: 2026-12-07
tags: [信息论, 计算机基础, 算法]
category: 学习
slug: compression-and-evihcra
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
    [src*="Arithmetic-coding-example."]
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
    [src*="ClaudeShannon-MFO3807."]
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
</style>

最近看到了一个很有意意思的项目：**Evihcra**，它把 `Archive` 倒过来写，顺手也把“压缩”这件事倒过来干。它被称为 **“不压缩包”**，能把几 KB 的普通文件反向“压”成几十 MB 的标准 ZIP、gzip、XZ 或 7z 归档，甚至能原地处理 `.docx`、`.xlsx`、`.pptx` 文档，让体积暴涨几百倍后，Word 和 Excel 双击照样丝滑打开。

::github{repo="Henglie/Evihcra"}

如果只是往文件末尾追加一堆无意义的 `0x00` 字节来凑体积，那不过是几行脚本就能搞定的恶作剧，算不上稀奇。Evihcra 让人拍案的地方在于它不塞任何无效填充字节——生成的每一个比特都严丝合缝地遵守标准压缩协议，丢进 7-Zip、WinRAR 或系统原生解压器都能零报错还原出原文件。

一个为“省空间”而生的标准协议，怎么会反过来替你合法注水？要看懂这出戏，得先回到起点：把无损压缩究竟怎么省空间、主流算法一步步演进到今天背后的门道先理清楚，再回头拆它的底裤。

---

# 不存在的“万能压缩器”

在钻进具体算法之前，先看两条绕不过去的数学边界。

## 鸽巢原理与香农信息熵

把一段数据看成一串二进制比特。假设市面上存在一种神奇的无损压缩算法，能够把**任意** 8 字节（64 bit）的文件都压得更短——哪怕只短 1 个 bit。

数一数就知道这事绝对办不到：长度为 64 bit 的输入一共有 $2^{64}$ 种不同组合，但长度在 0 bit 到 63 bit 之间的所有更短输出加在一起，总数只有：

$$2^0 + 2^1 + 2^2 + \dots + 2^{63} = 2^{64} - 1$$

鸽子比鸽巢多了一只。无损压缩要求“压完必须能唯一还原”，意味着不同输入绝不能撞到同一个输出上。因此，**任何无损压缩算法只要把某一部分文件压小了，就必然会把另一部分文件变得一样大甚至更大**。这也是为什么你拿 7-Zip 去压已经加密过的文件，或者再压一遍 `.mp4`、`.jpg` 时，体积往往不降反升。

![信息论创始人克劳德·香农肖像](https://img.nightbugclub.cn/posts/study/261207-compression-and-evihcra/ClaudeShannon-MFO3807.webp)

那能被压小的文件，究竟省下了什么？1948 年，贝尔实验室的数学家克劳德·香农（Claude Shannon）在奠基论文《通信的数学理论》里，给“数据里到底有多少真信息”定下了精确刻度—— **信息熵（Information Entropy）**：

$$H(X) = -\sum_{i} p(x_i) \log_2 p(x_i)$$

公式不必死背，拿抛硬币想一秒就通了：假设你连抛一万次硬币并把结果记下来，如果这是一枚完全公平的硬币（正反面概率各 50%），每一次落地你都完全猜不中，每次记录都结结实实带着 1 bit 的新信息；可如果这是一枚动过手脚的假硬币，99% 的时候都朝正面，你几乎闭着眼就能猜对，结果序列里满满都是可预测的冗余，真正需要记录的“意外”少之又少。

换到文件上也是同一回事：一万个连续字母 `A` 信息熵几乎为零，一句“一万个 A”就能说清；而一万字节的密码学真随机数每个字节都毫无规律，信息熵逼近 8 bit/字节，神仙也压不动。下面这张二元信息熵曲线非常直观地画出了这条规律：当 `0` 和 `1` 的概率各占一半（0.5）时，信息熵冲到顶峰 1 bit；只要概率往任何一端倾斜，曲线就迅速塌向 0，可压缩的空间随之暴增。

![伯努利试验二元信息熵随概率变化的曲线图](https://img.nightbugclub.cn/posts/study/261207-compression-and-evihcra/Binary-entropy-plot.svg)

落到工程账本上，所有无损压缩都在做同一笔交易：

> **压缩后体积 = 压缩后的正文数据 + 解压所需的“说明书”（文件头、码表、字典参数、校验和）**

如果文件里只有 5 个字节的纯文本，你硬把它打成一个 `.zip`，结果反倒涨成一百多字节——因为文件头、文件名、CRC-32 校验和这些“说明书”本身就占了一大截，正文省下的那点空间根本不够抵扣包装费。只有在正文省下的空间远超说明书成本时，压缩才真正划算。

## 打包容器和压缩算法

日常接触的后缀名五花八门，拆开来看分属两层分工：一层负责把多个文件和目录组织在一起（**容器 / 归档层**），另一层负责把字节流压短（**压缩算法层**）。

```mermaid
flowchart LR
    subgraph Input["原始文件与目录"]
        F1["文档 / 代码 / 资源"]
    end

    subgraph Container["容器 / 打包层（管目录、属性、加密、校验）"]
        TAR["TAR（纯打包，无压缩）"]
        ZIP["ZIP / DOCX / APK（打包 + 逐条目压缩）"]
        SZ["7z（打包 + 固实压缩 + 加密）"]
    end

    subgraph Algo["压缩算法层（管字节流编码）"]
        DEF["DEFLATE（.zip / .gz / .png / .docx）"]
        LZMA["LZMA / LZMA2（.7z / .xz）"]
        ZSTD["Zstandard / Brotli（.zst / HTTP）"]
    end

    F1 --> TAR
    F1 --> ZIP
    F1 --> SZ
    TAR -. 常外包一层流压缩 .-> DEF
    TAR -. 或 .-> LZMA
    TAR -. 或 .-> ZSTD
    ZIP --> DEF
    SZ --> LZMA
```

理清这两层，很多日常困惑会瞬间解开：

| 类别 | 常见格式 | 核心职责 | 典型特点 |
| :--- | :--- | :--- | :--- |
| **纯打包容器** | `.tar` | 按序拼接文件并记录权限、时间戳与目录树 | 根本不压缩，每文件自带 512 字节头部并按 512 字节对齐 |
| **纯压缩流** | `.gz`、`.xz`、`.zst` | 只压缩**单个连续字节流**，不理解“文件夹” | 压缩目录时必须先打成 `.tar`，于是有了 `.tar.gz`、`.tar.xz` |
| **打包+压缩一体** | `.zip`、`.7z` | 同时负责目录索引、加密与内部数据流压缩 | ZIP 默认逐文件独立压缩；7z 默认支持把多文件拼成流做固实压缩 |
| **套壳 ZIP** | `.docx`、`.xlsx`、`.jar`、`.apk` | 换了扩展名的标准 ZIP 容器 | 把 `.docx` 改成 `.zip` 解压，里面躺着一堆 XML 文档与图片资源 |

---

# 从霍夫曼到 Zstandard，算法是怎么挤干文件的水分的

无损压缩七十多年的演进史，大体沿着两条主线交替突破：**怎么更聪明地找重复（建模与字典匹配）**，以及 **怎么用更少的比特表示高频事件（熵编码）**。

```mermaid
timeline
    title 无损压缩核心算法演进脉络
    1948 : 香农信息熵
         : 划定压缩下界
    1952 : 霍夫曼编码
         : 变长前缀码
    1977 : LZ77 滑动窗口
         : 字典消除重复
    1996 : DEFLATE 定稿
         : 统治 ZIP/gzip
    2001 : LZMA / LZMA2
         : 大字典与区间编码
    2009 : ANS 问世
         : 兼得压缩率与速度
    2016 : Brotli / zstd
         : 现代 Web 与存储
```

## 1. 游程编码与霍夫曼编码

最朴素的想法叫 **游程编码（RLE, Run-Length Encoding）**：把连续重复的字符写成“次数 + 字符”，比如把 `AAAAAAAABBB` 记成 `8A3B`。它对大面积纯色图像或稀疏序列极其管用，但在普通文本里几乎找不到大段连续相同字符，反而可能因为加了计数字段变长。

1952 年，当时还在 MIT 读博士的戴维·霍夫曼（David Huffman）为了免考期末考试，随手写出了至今仍在服役的 **霍夫曼编码（Huffman Coding）**。核心直觉很朴素：**出现越频繁的符号给越短的比特串，越罕见的给越长的比特串。**

光说概念容易发懵，直接拿 8 个字母的字符串 `AAABBCDE` 算一遍。如果用普通定长编码，5 种字母至少要 3 bit 表示一个，整串占 `8 × 3 = 24 bit`。现在按出现次数（`A:3, B:2, C:1, D:1, E:1`）自底向上两两合并最小节点，就能搭出一棵霍夫曼二叉树——每次往左走记 `0`，往右走记 `1`：

```mermaid
flowchart TD
    R["总频次 8"] -->|0| A["A（频次 3）→ 编码 0"]
    R -->|1| N5["频次 5"]
    N5 -->|0| B["B（频次 2）→ 编码 10"]
    N5 -->|1| N3["频次 3"]
    N3 -->|0| C["C（频次 1）→ 编码 110"]
    N3 -->|1| N2["频次 2"]
    N2 -->|0| D["D（频次 1）→ 编码 1110"]
    N2 -->|1| E["E（频次 1）→ 编码 1111"]
```

数一下账单：出现 3 次的 `A` 只要 1 bit（`0`），出现 2 次的 `B` 只要 2 bit（`10`），最罕见的 `D`、`E` 才花到 4 bit。整串 `AAABBCDE` 编出来是 `000 10 10 110 1110 1111`，总长直接从 24 bit 降到 **18 bit**：

$$
\begin{aligned}
\text{定长编码：}\quad & 8 \times 3 = 24\text{ bit} \\
\text{霍夫曼编码：}\quad & 3 \times 1 + 2 \times 2 + 1 \times 3 + 1 \times 4 + 1 \times 4 = 18\text{ bit}
\end{aligned}
$$

而且你会发现，因为所有字母都只挂在树的**叶子节点**上，没有任何一个合法编码会成为另一个编码的开头——这就是 **前缀码（Prefix-Free Code）**。解码器顺着一串没有空格的 `01` 流从树根往下走，只要撞到叶子就吐出字母并跳回树根，绝不会断错句。换成一整句英文时，霍夫曼树会长成下面这副错落有致的模样：高频的空格、`a`、`e`、`t` 霸占浅层短码，罕见字母则乖乖沉到深处。

![基于英文例句构建的经典霍夫曼编码二叉树示意图](https://img.nightbugclub.cn/posts/study/261207-compression-and-evihcra/Huffman-tree-2.svg)

顺手记住一棵合法二进制前缀树必须遵守的几何规律—— **卡夫特不等式（Kraft's Inequality）**：

$$\sum_{i=1}^{n} 2^{-l_i} \le 1$$

别被求和符号吓到，把它想象成**剪一根 1 米长的绳子**：树根是一整根 1 米的绳子，每往下分叉一层（多花 1 bit），就把手里的绳子对半剪开——深度 1 的叶子吃掉 $\frac{1}{2}$ 米，深度 2 吃掉 $\frac{1}{4}$ 米，深度 $l$ 吃掉 $\frac{1}{2^l}$ 米。无论你怎么建树，剪出来的所有叶子加在一起总长绝不可能超过原来的 1 米；如果整棵树没有浪费任何空分支（满二叉树），总和就**恰好等于 1**。回头验算一下上面 `AAABBCDE` 的码长（`1, 2, 3, 4, 4`）：

$$\frac{1}{2} + \frac{1}{4} + \frac{1}{8} + \frac{1}{16} + \frac{1}{16} = 1$$

刚好剪完一整根绳子，一丝不剩。

## 2. DEFLATE：统治互联网三十年的黄金搭档

单独的霍夫曼编码只看单个字符的频率，对“词组”和“整句话”的重复视而不见。1977 年，亚伯拉罕·伦佩尔（Abraham Lempel）与雅各布·齐夫（Jacob Ziv）提出 **LZ77** 算法，用一个**滑动窗口**解决了这件事：编码器把数据切成左右挨着的两段——左边是刚读过的 **搜索缓冲区（历史记忆）**，右边是正准备编码的 **前瞻缓冲区（当前待处理）**。只要发现右边开头的字符串在左边出现过，就不再照抄字符，而是输出一个 `(往回退几格, 照抄几个字)` 的指针。

以经典例词 `abracadabra` 为例，盯着光标怎么滑过去：

```text title="LZ77 滑动窗口编码轨迹（| 左侧为已读历史，右侧为待编码字符）"
步骤 1~7：  | abracadabra          → 前 7 个字符在历史里都没见过长重复，逐字输出 a b r a c a d
步骤 8：    abracad | abra         → 往回退 7 格正好是 "abra"！直接输出指针 (-7, 4)
最终编码：  a, b, r, a, c, a, d, (-7, 4)
```

如果数据里出现更夸张的连续重复（比如 `aaaaaaaaaa`），LZ77 甚至允许“边抄边往后延伸”：先输出一个 `a`，接着只要记一条 `(-1, 9)`，解码器每往回抄 1 个字节就把结果写到末尾，像多米诺骨牌一样瞬间铺出后面 9 个 `a`。

把 **LZ77** 和 **霍夫曼编码** 串在一起，就诞生了 1996 年定稿的 **DEFLATE（RFC 1951）**：先用 LZ77 把成片重复字符串折叠成 `(距离, 长度)` 指针，再拿霍夫曼编码压紧剩下的字面量与指针数值。为了适配不同类型的数据，DEFLATE 允许把整个流分成若干个块（Block），每个块可以任选三种模式之一：

- **非压缩块（`BTYPE = 00`）**：遇到实在压不动的高熵数据时直接原样存放，止损；
- **静态霍夫曼块（`BTYPE = 01`）**：使用 RFC 1951 写死的默认码表，省去传输码表的开销，适合极短小的数据；
- **动态霍夫曼块（`BTYPE = 10`）**：针对当前数据块现算一套最优霍夫曼树，**把码表描述塞在块头，紧接着放压缩正文**。

就是这套轻量、高速、内存开销极低（滑动窗口上限仅 32 KB）的组合，一口气统治了 ZIP、gzip、PNG、PDF、HTTP 传输和 Office 文档整整三十年。

## 3. BWT 与 LZMA2：打破 1 bit 的天花板

DEFLATE 虽然全能，却卡在两道硬天花板上：一是滑动窗口只有 32 KB，隔着几百 KB 再次出现的重复代码它根本看不见；二是霍夫曼编码要求**每个符号至少占 1 个完整比特**。如果某个字符出现的概率高达 99%，按香农公式它只携带 $-\log_2(0.99) \approx 0.014\text{ bit}$ 的信息，霍夫曼却只能硬给 1 bit，平白浪费了九成多空间。

后来者沿着两条路撬开了这层天花板：

一条路是 **BWT（Burrows-Wheeler Transform，代表：bzip2）**。它先对整块数据做一种巧妙的可逆重排，把拥有相似上下文的字符自动聚成一长串连续相同字符（好比把散落的 `banana` 重排成 `nnbaaa`），再交给前移编码（MTF）和游程/霍夫曼编码一锅端，非常适合自然语言文本与源代码，缺点是速度偏慢。

另一条路是如今高压缩率的绝对主力 **LZMA / LZMA2（代表：7z、XZ）**。它一方面把滑动窗口暴力扩到几 MB 甚至上 GB，专治大型软件源码与系统镜像里的远距离重复；另一方面直接抛弃霍夫曼，换用 **区间编码（Range Coding，算术编码的工程实现）** 搭配上下文概率预测器。

区间编码凭什么能做到“不到 1 bit 表示一个符号”？看下面这张经典的区间切分图就豁然开朗了：

![算术编码在 0 到 1 实数区间内按符号概率递归细分的原理示意图](https://img.nightbugclub.cn/posts/study/261207-compression-and-evihcra/Arithmetic-coding-example.svg)

它的思路彻底跳出了“给每个字母贴独立 01 标签”的定式，而是**把整段消息编码成 `[0, 1)` 之间的一小段实数区间**：
- 一开始你手里握着整条 `[0, 1)` 线段，按各符号的概率切分领地（图中 $P_A=50\%$ 占左半段，$P_B=33\%$ 占中段，$P_C=17\%$ 占最右段）；
- 每读进一个新符号，就钻进它对应的子区间，再把这段子区间按同样比例继续细分；
- 最终只需输出一个落进最后那段极窄区间里的二进制小数，解码器沿着相同的概率比例倒推，就能严丝合缝还原出整段原文。

现在用刚才那个“99% 是 `A`、1% 是 `B`”的极端例子试试：每来一个 `A`，区间长度只收缩到原来的 0.99 倍——连来 3 个 `A`，区间还有 $[0, 0.9703)$；哪怕连来 50 个 `A`，区间宽度依然满足 $0.99^{50} \approx 0.605 > 0.5$，**连 1 个二进制比特的精度都没花出去！** 这就是算术编码/区间编码能逼近香农信息熵极限的秘密。

至于升级版的 **LZMA2**，是在 LZMA 外层套了一套分块框架：允许把数据切成一个个独立 Chunk，按块自由切换“LZMA 压缩 / 未压缩原样存放”，还能在块边界随时重置字典与概率模型，顺带解锁了多线程压缩。

## 4. ANS 接棒后的 Zstandard 与 Brotli

很长一段时间里，工程界被迫在“快但压缩率一般（DEFLATE）”和“压缩率极高但慢得像蜗牛（LZMA）”之间二选一——区间编码精度虽高，每吐一个符号都要做精细的上下界乘法与归一化，CPU 吃不消。

转机来自波兰学者亚雷克·杜达（Jarek Duda）在 2009 年提出的 **非对称数字系统（ANS, Asymmetric Numeral Systems）**。它用**单个整数状态机**替代了算术编码里笨重的上下界双变量区间，编码时把符号信息“叠”进一个整数，解码时倒序拆解。它的查表变体（tANS / FSE）仅靠查表和位移操作，就跑出了**接近算术编码的压缩率，以及媲美霍夫曼编码的解码速度**。

今天最火的两种现代算法都站在这波突破上：

- **Zstandard（zstd，RFC 8878）**：由 LZ4 作者 Yann Collet 在 Meta 打造，集齐了大窗口 LZ 匹配、FSE（tANS 实现）与二十多档可调策略，还支持**预训练自定义字典**（压成千上万条结构相似的小 JSON 或日志时效果惊人）。如今 Linux 软件包、内核镜像、数据库与云存储都在全面转向 zstd。
- **Brotli（RFC 7932）**：Google 主导设计，除了大窗口 LZ77 与上下文建模，还在规范里直接内置了一份约 120 KB 的**静态字典**，塞满了常见英文词汇、HTML 标签、CSS 属性与 JS 关键词。因此它在 Web 文本传输上如鱼得水，成了现代 HTTPS 网页压缩的主力。

---

# 压缩炸弹与“反向压缩炸弹”

把压缩原理的正向演进摸透之后，现在终于可以回头揭开开头留下的悬念了——看看把同一份协议规范逼到正反两个极端，究竟能玩出什么花样。

## 正向极限：把 45 MB 炸成 4.5 PB

先往“极小压极大”的方向推到顶。既然 DEFLATE 靠 LZ77 指针消除重复，如果输入文件全是同一个字节（比如一亿个 `0x00`），单个 DEFLATE 流最多能压到多少倍？

RFC 1951 规定，单条 LZ77 匹配最长只能照抄 **258 字节**。在极限霍夫曼树下，代表“长度 258”和“距离 1”的两个符号最短各占 1 bit——也就是说，**仅用 2 bit 就能表示 258 字节（2,064 bit）的重复数据**。算一下理论上限：

$$\frac{258 \times 8}{2} = 1032 : 1$$

这就是**单个合法 DEFLATE 流的压缩率物理天花板：1,032 倍**。1 MB 最多吐出 1 GB，还不足以瞬间撑爆现代服务器。安全研究者于是发明了两代突破 1032:1 结界的 **压缩炸弹（Zip Bomb）**：

1. **老派嵌套炸弹 `42.zip`**：把 16 个压满全零数据的 ZIP 打进一个更大的 ZIP，如此套娃 6 层。最终文件只有 **42,374 字节（约 42 KB）**，层层递归全解开却高达 **4.5 PB**。不过它的弱点也很明显：如今绝大多数杀毒引擎与解压程序只解第一层，拒绝盲目无限递归，`42.zip` 很难直接生效。
2. **现代单层核弹 `zbsm` / `zblg` / `zbxl`**：2019 年，安全研究员 David Fifield 在 USENIX WOOT 论文《A better zip bomb》里掏出了颠覆认知的新玩法——**不套娃，单层直接引爆**。

为什么不套娃也能打破 1032:1？秘密藏在 **ZIP 容器的目录结构** 里。正常 ZIP 文件里，每个条目都有自己的文件头和独立压缩数据块；但 ZIP 规范并没有强制禁止**多个文件头互相重叠、共同指向同一段高频重复的 DEFLATE 压缩内核**。

```mermaid
flowchart LR
    subgraph NormalZIP["普通 ZIP 物理布局（一对一）"]
        H1["文件头 1"] --> D1["压缩数据块 1"]
        H2["文件头 2"] --> D2["压缩数据块 2"]
        H3["文件头 3"] --> D3["压缩数据块 3"]
    end

    subgraph BombZIP["Fifield 单层炸弹布局（多头重叠共享内核）"]
        BH1["重叠文件头 1"] --> K["同一份 1032:1 极限全零 DEFLATE 内核"]
        BH2["重叠文件头 2"] --> K
        BH3["重叠文件头 3 ... N"] --> K
        K --> OUT["单遍解压即展开成数万个超大文件"]
    end
```

解压器只跑一遍正常解压，就被迫把同一小块压缩内核反复展开成成千上万个超大文件：
- **`zbsm.zip`**（42,374 字节，与 `42.zip` 同大）：单层解压直出约 **5.5 GB**（约 129,000 : 1）；
- **`zblg.zip`**（约 9.9 MB）：单层解压高达 **281 TB**（约 2,844 万 : 1），逼近传统非 Zip64 格式的容量上限；
- **`zbxl.zip`**（约 45.9 MB，启用 Zip64）：单层直接追平 `42.zip` 的 **4.5 PB**（约 9,826 万 : 1）。

## 反向极限：Evihcra 怎样凑出 28,950%

现在把镜子翻过来。前面第一章说过，任何无损压缩都是“正文 + 说明书”的交易；第二章学过，DEFLATE 的动态霍夫曼块允许把自定义码表塞进块头，而且霍夫曼树只要满足卡夫特等式就完全合法。

那么问题来了：如果不靠塞 0 字节空块作弊，只老老实实往每个动态块里塞 **1 个字节的有效数据**，猜猜 RFC 1951 最多允许把这 1 个字节合法撑大成多少字节？答案是 :spoiler[289.5 字节（膨胀率 28,950%）]！

前面学的全部知识，在这里一次性全变成了“回旋镖”。Evihcra 干的只有三件事，件件踩在 RFC 1951 规范的刀刃上：

1. **按单字节疯狂切块（+17 bit）**：规范没限制动态霍夫曼块最少装多少正文。那就每读 1 字节就另起一个全新的动态块（`BTYPE = 10`），每次重新交一遍 **17 bit** 固定块头（`BFINAL` 1 bit + `BTYPE` 2 bit + `HLIT` 5 bit + `HDIST` 5 bit + `HCLEN` 4 bit）。
2. **用卡夫特等式反向撑爆二级码表（+57 bit + 2,212 bit）**：动态块开头要传输最多 `286 + 30 = 316` 项一级码表长度（每项取值 `0..15`）。DEFLATE 为了压短这张表，先配了一张 19 符号的二级码表（`0..15` 表示码长，`16/17/18` 表示重复省略指令，单码最长 7 bit，写这 19 项定义要 `19 × 3 = 57 bit`）。
   正常压缩器会用 `16/17/18` 把大段 `0` 折叠掉；Evihcra 偏偏**一个省略指令都不用**，反倒把闲置的 `16/17/18` 设为 `1, 2, 3` bit（吃掉 1 米绳子里的 $\frac{7}{8}$ 米），把真正要用的 `0..15` 全部挤到最长的 **7 bit**（刚好占满剩下 $\frac{1}{8}$ 米）！结果 316 项码表定义里，哪怕全是不用的 `0`，写进比特流也得逐个掏 7 bit，一口气吃掉 `316 × 7 = 2,212 bit`。
3. **反向搭出一棵“畸形歪脖子树”（+30 bit）**：DEFLATE 允许一级霍夫曼码最长 **15 bit**。正常树把高频字节放最浅层，Evihcra 故意挑 14 个根本不会出现的闲置字节占住深度 1 到 14，把真正要输出的那 1 字节正文和块结束符 `EOB (256)` 狠狠踩进最底层的 **15 bit**，又要掏出 `15 + 15 = 30 bit`。

```mermaid
flowchart TD
    subgraph Good["正常霍夫曼树（常用字节在顶层）"]
        GR["树根"] -->|0| GA["实际字节 → 1 bit"]
        GR -->|1| GN["其余分支"]
    end

    subgraph Evil["Evihcra 反向歪脖子树（闲置字节霸占浅层）"]
        ER["树根"] -->|0| ED1["闲置字节 #1（1 bit，永不使用）"]
        ER -->|1| EN1["深度 1"]
        EN1 -->|0| ED2["闲置字节 #2（2 bit，永不使用）"]
        EN1 -->|1| EN2["一路右偏到深度 14 ..."]
        EN2 -->|0| EP["真正要传的 1 字节 → 15 bit"]
        EN2 -->|1| EEOB["块结束符 EOB → 15 bit"]
    end
```

先按第二章的“剪绳子”公式验算一下，这两层故意画歪的霍夫曼树是否严丝合缝满足卡夫特等式：

$$
\begin{aligned}
\text{二级码表（}16/17/18\text{ 占 }1/2/3\text{ bit，}0\text{--}15\text{ 全占 }7\text{ bit）：}\quad & \frac{1}{2} + \frac{1}{4} + \frac{1}{8} + 16 \times \frac{1}{128} = \frac{7}{8} + \frac{1}{8} = 1 \\[6pt]
\text{一级歪脖子树（14 个闲置字节占 }1\text{--}14\text{ bit，正文与 EOB 占 }15\text{ bit）：}\quad & \sum_{k=1}^{14} 2^{-k} + 2 \times 2^{-15} = \left(1 - 2^{-14}\right) + 2^{-14} = 1
\end{aligned}
$$

两张树全都合法过关，7-Zip 和 WinRAR 看完挑不出半个字的毛病。现在把单个输入字节在单个动态块里的全部比特加起来，那个看似玄乎的数字就水落石出了：

$$
\begin{aligned}
\text{单字节总开销} &= 17\text{（固定块头）} + 57\text{（二级树定义）} \\
&\quad + 316 \times 7\text{（一级码表 316 项）} + 15 + 15\text{（1 字节正文 + EOB）} \\
&= 2316\text{ bit} = 289.5\text{ 字节}
\end{aligned}
$$

换算成膨胀率，不多不少正好是 $\frac{289.5}{1} \times 100\% = 28950\%$。

把这 2,316 bit 画成饼图，就能直观感受到这种“过度包装”有多离谱——**95.5% 的空间全被一级码表说明书吃光了，真正装载用户数据的 1 字节正文只占可怜的 0.65%**：

```mermaid
pie showData
    title Evihcra 单个 DEFLATE 动态块比特构成（总计 2,316 bit）
    "一级码表定义 (2,212 bit)" : 2212
    "二级码表定义 (57 bit)" : 57
    "1 字节正文 + EOB (30 bit)" : 30
    "固定块头 (17 bit)" : 17
```

## 为什么 7z 和 XZ 胀不了 289 倍？

回到第二章刚学过的 LZMA2 与第一章的容器分层，这个反差瞬间就能解释通。

LZMA2 采用区间编码和动态上下文概率模型，**块头里压根没有静态霍夫曼码表可以塞**，没法靠“几百字节码表包 1 字节正文”来注水。Evihcra 对它们只能换招：

- **7z（LZMA2，约 1,200%）**：利用 LZMA2 的分块特性把输入切成极细粒度的 Chunk，每块触发头部开销并强制重置概率模型（让区间编码器永远停留在“刚睡醒猜不准”的状态），再叠加每块结束必须刷出的 5 字节固定尾款，硬把 1 字节撑到约 12 字节。
- **XZ（约 6,200%）**：XZ 相当于在 LZMA2 外面又套了一层“豪华精装盒”。把单字节装进独立 XZ Block 后，每块都要额外缴纳 **Block Header + 4 字节对齐填充 + 独立校验和（比如 SHA-256 独占 32 字节）+ 文件末尾的 Index 索引条目**，层层容器税叠出 60 多倍体积。

```mermaid
xychart-beta
    title "Evihcra 极限模式下不同格式的单字节膨胀倍率对比（倍）"
    x-axis ["DEFLATE / ZIP", "XZ", "7z (LZMA2)"]
    y-axis "膨胀倍率（输出体积 / 原始体积）" 0 --> 320
    bar [289.5, 62, 12]
```

至于开头提到的 **Word 文档注水**，第一章表格最后一行其实已经埋下了答案：既然 `.docx` / `.xlsx` / `.pptx` 本质就是套了壳的 ZIP 包，Evihcra 只需拆出里面的 `word/document.xml` 等条目，用上述“合法膨胀 DEFLATE 流”原地重压，再原样写回 ZIP 目录与 CRC-32 校验。Word 双击打开时只管拿标准解压引擎读 XML，完全不在乎底层霍夫曼树歪成了什么鬼样子。

> [!WARNING]
> 别指望拿这套“赛博虚胖”去糊弄正经系统。因为膨胀全靠高度重复的合法头结构，整份文件的信息熵其实极低——只要网盘、邮件网关或备份程序顺手做一次二次压缩，几十 MB 的注水包就会瞬间泄气。更现实的风险是：海量异常动态块头会拉高解压端 CPU 开销，很容易被企业 DLP、邮件网关或杀毒引擎的启发式规则拦下。不过在安全测试领域，这类完全合规范却踩在极限边缘的畸形样本，反而是给解压库做 **Fuzzing 与解析器边界压测** 的绝佳素材。

---

# 用 70 行 Python 手搓一个合法膨胀流

纸上算完 `2,316 bit`，不如亲自写一小段纯标准库 Python 代码，把刚才推出来的“二级 7-bit 码表 + 一级 15-bit 歪脖子树”真正编码成原始 DEFLATE 流，再交给 Python 内置的 `zlib.decompress` 验明正身。

```python title="bloat_deflate.py"
import zlib

# RFC 1951 规定的二级码表写入顺序
CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]


class BitWriter:
    def __init__(self):
        self.buf = bytearray()
        self.cur = 0
        self.nbits = 0

    def write(self, val: int, count: int):
        for i in range(count):
            self.cur |= ((val >> i) & 1) << self.nbits
            self.nbits += 1
            if self.nbits == 8:
                self.buf.append(self.cur)
                self.cur = 0
                self.nbits = 0

    def write_huff(self, code: int, length: int):
        # RFC 1951: 霍夫曼码按最高位 (MSB) 优先写入比特流
        for i in range(length - 1, -1, -1):
            self.write((code >> i) & 1, 1)

    def finish(self) -> bytes:
        if self.nbits:
            self.buf.append(self.cur)
        return bytes(self.buf)


def canonical_codes(lengths: list[int]) -> dict[int, tuple[int, int]]:
    max_len = max(lengths)
    bl_count = [0] * (max_len + 1)
    for l in lengths:
        if l:
            bl_count[l] += 1
    next_code = [0] * (max_len + 1)
    code = 0
    for bits in range(1, max_len + 1):
        code = (code + bl_count[bits - 1]) << 1
        next_code[bits] = code
    codes = {}
    for sym, l in enumerate(lengths):
        if l:
            codes[sym] = (next_code[l], l)
            next_code[l] += 1
    return codes


def bloat_deflate(data: bytes) -> bytes:
    # 二级码表：闲置的 RLE 符号 16/17/18 占 1/2/3 bit，真正用到的 0..15 全逼到 7 bit
    cl_lengths = [7] * 16 + [1, 2, 3]
    cl_codes = canonical_codes(cl_lengths)

    bw = BitWriter()
    for idx, byte in enumerate(data):
        bw.write(1 if idx == len(data) - 1 else 0, 1)  # BFINAL
        bw.write(2, 2)                                 # BTYPE = 10（动态霍夫曼块）
        bw.write(286 - 257, 5)                         # HLIT = 286
        bw.write(30 - 1, 5)                            # HDIST = 30
        bw.write(19 - 4, 4)                            # HCLEN = 19

        for sym in CL_ORDER:
            bw.write(cl_lengths[sym], 3)

        # 反向一级码表：当前字节和 EOB (256) 全给 15 bit，其余用 1..14 bit 凑满卡夫特等式
        lit_lengths = [0] * 286
        lit_lengths[byte] = 15
        lit_lengths[256] = 15
        dummies = [s for s in range(256) if s != byte][:14]
        for depth, s in enumerate(dummies, start=1):
            lit_lengths[s] = depth

        dist_lengths = [1, 1] + [0] * 28
        lit_codes = canonical_codes(lit_lengths)

        for l in lit_lengths + dist_lengths:
            bw.write_huff(*cl_codes[l])

        bw.write_huff(*lit_codes[byte])
        bw.write_huff(*lit_codes[256])

    return bw.finish()


if __name__ == "__main__":
    raw = b"Hello, Evihcra!"
    bloated = bloat_deflate(raw)
    restored = zlib.decompress(bloated, -15)  # -15 表示无头尾的纯原始 DEFLATE 流

    print(f"原始数据: {raw!r} ({len(raw)} 字节)")
    print(f"逆压缩后: {len(bloated)} 字节 (膨胀率 {len(bloated) / len(raw) * 100:.2f}%)")
    print(f"标准 zlib 解压还原: {restored!r} (完全一致: {restored == raw})")

    recompressed = zlib.compress(bloated, level=9)
    print(f"二次正常压缩后: {len(recompressed)} 字节")
```

本地直接运行 `python bloat_deflate.py`，输出如下：

```text frame="terminal"
原始数据: b'Hello, Evihcra!' (15 字节)
逆压缩后: 4343 字节 (膨胀率 28953.33%)
标准 zlib 解压还原: b'Hello, Evihcra!' (完全一致: True)
二次正常压缩后: 181 字节
```

核对那几个数字：`15 × 289.5 = 4342.5` 字节，按字节边界向上凑齐正好是 **4,343 字节**，膨胀率 **28,953.33%**；标准 `zlib` 毫无怨言地把它还原回了 `b'Hello, Evihcra!'`；而在最后一行，再套一层常规 `zlib.compress(..., level=9)`，这 4,343 字节立刻瘪回 **181 字节**——亲眼见证了什么叫合法但脆弱的“赛博虚胖”。

很多时候，人们把压缩软件当成一个黑盒：扔进去就会变小。可当你真的把协议掀开、顺着比特位亲手搭完一棵“故意最差”的霍夫曼树，就会发现所谓压缩从不是什么魔法，不过是一套关于概率、编码与契约边界的精密账本——正着算能省下亿万带宽，反着算，也能把一个冷笑话做成严丝合缝的艺术品。

---

# 参考资料

## 写作参考资料

1. **Henglie** — [Evihcra](https://github.com/Henglie/Evihcra)（GitHub 开源仓库，Apache-2.0）  
   逆压缩归档工具 Evihcra 的源码与设计说明，涵盖 DEFLATE、XZ、7z LZMA2 的编码模板膨胀机制与 Office 文档重编码实现。

2. **RFC 1951** — [DEFLATE Compressed Data Format Specification version 1.3](https://datatracker.ietf.org/doc/html/rfc1951)（1996）  
   DEFLATE 压缩流的核心规范，定义了 LZ77 匹配长度上限、动态霍夫曼块头字段、二级码表顺序及范式霍夫曼编码构建规则。

3. **PKWARE** — [.ZIP File Format Specification (APPNOTE.TXT)](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT)  
   ZIP 归档容器的官方格式规范，规定了本地文件头、中央目录索引、Zip64 扩展与压缩/加密方法标识。

4. **Lasse Collin / Tukaani Project** — [The .xz File Format](https://tukaani.org/xz/xz-file-format.txt)  
   XZ 容器的底层格式文档，详细列出了 Stream、Block Header、LZMA2 过滤器链、对齐填充、SHA-256 校验与 Index 索引结构。

5. **David Fifield** — [A better zip bomb](https://www.bamsoftware.com/hacks/zipbomb/)（USENIX WOOT '19）  
   单层非嵌套压缩炸弹的原理解析与实测数据，系统推导了 DEFLATE 1032:1 理论极限及利用重叠文件头构造 `zbsm`、`zblg`、`zbxl` 的方法。

6. **Claude E. Shannon** — _A Mathematical Theory of Communication_（_Bell System Technical Journal_, Vol. 27, 1948）  
   现代信息论奠基论文，提出了信息熵定义及无损信源编码的理论下界。

7. **David A. Huffman** — _A Method for the Construction of Minimum-Redundancy Codes_（_Proceedings of the IRE_, Vol. 40, 1952）  
   霍夫曼编码的原始论文，证明了基于符号出现概率构造最优前缀码的贪心算法。

8. **Jacob Ziv & Abraham Lempel** — _A Universal Algorithm for Sequential Data Compression_（_IEEE Transactions on Information Theory_, Vol. 23, 1977）  
   LZ77 滑动窗口字典压缩算法的原始论文，奠定了 DEFLATE、LZMA 与 zstd 等众多现代压缩算法的匹配基础。

9. **Jarek Duda** — [Asymmetric numeral systems: entropy coding combining speed of Huffman coding with compression rate of arithmetic coding](https://arxiv.org/abs/1311.2540)（arXiv:1311.2540）  
   非对称数字系统（ANS）的核心论文，阐明了用单状态整数编码同时逼近算术编码压缩率与霍夫曼解码速度的数学机制。

10. **RFC 8878** — [Zstandard Compression and the 'application/zstd' Media Type](https://datatracker.ietf.org/doc/html/rfc8878)（2021）  
    Zstandard（zstd）的官方标准文档，详述了帧格式、有限状态熵编码（FSE）以及自定义字典压缩规范。

11. **RFC 7932** — [Brotli Compressed Data Format](https://datatracker.ietf.org/doc/html/rfc7932)（2016）  
    Brotli 压缩格式的官方规范，说明了其大窗口匹配、上下文建模与内置静态字典设计。

## 文中配图来源

1. **信息论创始人克劳德·香农肖像**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:ClaudeShannon_MFO3807.jpg)。摄影者 Konrad Jacobs；馆藏于上沃尔法赫数学研究所照片档案（Oberwolfach Photo Collection, photo_id=3807）；以 [CC BY-SA 2.0 de](https://creativecommons.org/licenses/by-sa/2.0/de/deed.en) 协议授权。

2. **伯努利试验二元信息熵随概率变化的曲线图**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Binary_entropy_plot.svg)。原作者 Brona，SVG 矢量化 Alessio Damato、Rubber Duck；以 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 协议授权。

3. **基于英文例句构建的经典霍夫曼编码二叉树示意图**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Huffman_tree_2.svg)。作者 Meteficha；Commons 页面标记为公有领域作品。

4. **算术编码在 0 到 1 实数区间内按符号概率递归细分的原理示意图**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Arithmetic_coding_example.svg)。作者 Evolution124；以 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 协议授权。
