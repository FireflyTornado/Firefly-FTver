---
title: 差点把 Bing “第一名”的文章改为 404：一次克制的文章链接“Slug 化”记录
description: 本来只是想把几篇网安文章挪进单独文件夹，一时上头打算把全站链接清洗成统一短 slug；直到动手前在 Bing 搜了一下自己的旧文，看见它正稳稳挂在搜索结果第一位，当场踩下了急刹车。记录这次从“大清洗冲动”到“先定 slug 再派生文件名”的规范制定与存量文章无痛迁移。
published: 2026-12-09
tags: [blog, Astro, Firefly, SEO]
category: 技术
slug: astro-blog-slug-migration
---

折腾博客这件事，很多大工程都是从一个极其微小的强迫症开始的。

前一阵写完 [0.08 毫秒“破译” 384 位证书私钥：从 eMudhra 事故拆解互联网的信任地基](/posts/emudhra-pki-trust-chain/) 之后，回头翻 `src/content/posts/study/` 目录时越看越别扭：里面既有几篇 Git 命令速查、一篇讲信息熵与压缩算法的笔记，又混着越写越成体系的网安长文。我心想，趁站里文章还不算多，干脆建个 `security/` 子目录把网安文章装进去，顺带把全站 URL 统一清洗成不带目录、不带日期的干净短 `slug`——长痛不如短痛，以后目录爱怎么挪就怎么挪。

脚本都快要敲下去了，我鬼使神差地切到 Bing，搜了一句 `picx edgeone`。

![Bing 搜索 picx edgeone 时本站图床实录文章排在首位](https://img.nightbugclub.cn/posts/tech/261209-astro-blog-slug-migration/bing-picx-edgeone-rank.webp)

看着 7,990 条结果最顶上那条链接——我 10 月 15 日写的 [使用 PicX 与 EdgeOne Pages 搭建图床实录](/posts/tech/261015-picx-edgeone-image-migration/) 居然压过了一众 GitHub 仓库排在第一，标题底下清清楚楚印着 `inn.nightbugclub.cn › posts › tech`——我盯着屏幕沉默了两秒，默默松开了准备全站改链的手。

且不论这个第一名有没有沾一点个性化搜索的运气，它至少铁板钉钉地证明了一件事：**那些老路径已经被搜索引擎实打实收录了。** 我要是今天图一时爽快把 `/posts/tech/261015-picx-edgeone-image-migration/` 洗成 `/posts/picx-edgeone-image-migration/`，明天从搜索页点进来的读者，迎面撞上的就是一张干干净净的 404。

---

# 挪一个文件夹，为什么就会 404？

动手之前，先得把 Astro 7 和 Firefly 主题生成文章链接的底层逻辑翻出来看个明白。

不少人初用静态博客时有个直觉误区，以为文章链接跟着 Markdown 里的 `title:` 走。翻开本站的文章路由 `src/pages/posts/[...slug].astro` 与 `src/utils/url-utils.ts` 就能确认：**修改文章标题从来不会改变链接**，真正决定 URL 的是内容集合的 `entry.id`——默认情况下，它就是文件相对于 `src/content/posts/` 的路径去掉后缀并转小写后的结果。换句话说，只改标题平安无事，但只要你给 `.md` 文件改名，或者把文章拖进新文件夹，URL 立刻跟着变。

而解开这层死绑定的钥匙，藏在 Astro 底层 `glob()` 加载器的默认 ID 生成逻辑里：

```js title="node_modules/astro/dist/content/loaders/glob.js"
function generateIdDefault({ entry, base, data }, isLegacy) {
  if (data.slug) {
    return String(data.slug);
  }
  // 未填写 slug 时，才回退到按相对文件路径生成
  const { slug } = getContentEntryIdAndSlug({ ... });
  return slug;
}
```

只要在 Frontmatter 里显式写上 `slug:`，Astro 在校验 Schema 之前就会直接把 `entry.id` 替换成你指定的字符串（同时支持带斜杠 `/` 的多级路径，且全站重名时会在构建阶段直接报错兜底）。

更有意思的是 Firefly 里的分工设计：路由地址、系列导航、上下篇跳转、评论组件标识全部认 **`entry.id`**，而解析本地相对封面图路径时，代码用的是物理路径 **`entry.filePath`**（`getFileDirFromPath(entry.filePath || "")`）。这两条线各走各的，互不打架——意味着一旦写上 `slug:`，线上 URL 和本地文件树就完成了物理隔离。

看到这里可能会有人问：既然 `slug` 这么省心，那为什么不从第一篇文章就写上？问得好——因为我也是第一次自己折腾建站，当初能把站点跑起来、把文章发出去就已经谢天谢地了，哪知道目录挪个窝还会连累 URL、收录和评论计数，这不也是到今天才学明白的嘛。如果恰好有刚搭起博客的新手站长刷到这里，不妨趁文章还比较少时，就把写 `slug` 的习惯立起来，省得日后像我一样对着搜索引擎截图进退两难。

---

# 改链接之前，不如先盘算一下成本？

技术上把 `slug` 改成任意短名只需要跑一遍脚本，真正拦住“全站大清洗”的，是三笔账面之外的现实成本：

1. **搜索引擎收录与外部书签**：就像开头那张 Bing 截图呈现的，旧文章一旦在公网沉淀出收录与外链，直接换 URL 等于亲手切断入口。即便可以在托管平台配 301 重定向兜底，为十几篇刚起步的旧文额外维护一张长期重定向表也略显沉重。
2. **评论系统与阅读计数**：本站 `src/config/commentConfig.ts` 配置的是 **Twikoo**，且开启了 `visitorCount: true`。Twikoo 默认以页面 `pathname` 作为键值绑定评论与访问量——URL 一变，旧评论和累计阅读数还留在老路径下，新页面会直接从零起跑。
3. **站内互链与图床**：全站扫了一遍，手写的 `(/posts/...)` 站内引用总量很少，同步成本极低；至于最让人担心的图片，因为此前早已迁移至独立图床并使用绝对地址（`https://img.nightbugclub.cn/...`），反倒成了整轮改造里唯一零迁移成本的模块。

账算到这里，结论已经摆在桌上：**已沉淀收录的零散旧文不能动 URL，但它们同样需要显式写上 `slug:` 来解除目录绑定；而新文章和整套长连载专题，则值得趁早切到一套经得起几年扩张的命名规矩上。**

---

# 先定 `slug`，再派生文件名

复盘下来，我发现过去“先随手给文件起个名字，发布前再顺带截取一个 `slug`”的做法本身就反了。更稳妥的顺序应当倒过来——**先定 `slug`，再派生文件名**：

```mermaid
flowchart LR
    A["1. 先定永久 slug<br/>全小写 kebab-case，自带语义辨识度"]
    B["2. 派生本地文件名<br/>YYMMDD-slug.md 或 YYMMDD-专题-slug.md"]
    C["3. 图床沿用现制<br/>posts/分类/文章文件名/"]

    A -->|"对外契约：发布后永不修改"| U["线上 URL / SEO / Twikoo / 站内互链"]
    A -->|"加日期与可选专题前缀"| B
    B -->|"本地排序与管理：随时可挪目录"| F["src/content/posts/ 文件树"]
    B -->|"直观映射，兼容现有迁移工具"| C
```

把这套思路写进自己的博客写作规范时，最终只收拢成四条：

- **`slug` 是一篇文章唯一的永久身份证**：严格全小写 `a-z`、数字与连字符（`kebab-case`），不含目录、不含日期、不含机械编号，并在起名阶段就刻意避开过泛的词汇（比如用 `astro-blog-slug-migration` 而不是 `slug-fix`，用 `wwi-infantry-small-arms` 而不是泛泛的 `infantry-small-arms`），兼顾搜索引擎辨识度与未来跨专题防重名；文章一经发布，原则上永不修改。
- **本地文件名由 `slug` 派生**：普通文章统一采用 `YYMMDD-<slug>.md`（或 `.mdx`），长连载专题可按需在日期与 `slug` 之间插入专题编号（如 `260924-WWI-1-from-sarajevo-to-wwi.md`）；专题归类与排序则交给 Frontmatter 的 `series` 与 `seriesOrder`。
- **大小写分界清晰**：`slug` 对外暴露，保持全小写；本地文件名允许在专题缩写或专名上保留大写（像 `WWI`、`ST1`、`Firefly`、`Battlefield1`）方便在编辑器侧边栏一眼辨认，但需要注意——已提交进 Git 的文件，绝不为了强迫症去折腾“仅改大小写”的重命名（NTFS 不区分大小写，极易把仓库状态和 Linux 构建机搅乱）。
- **图床保持现行结构**：继续沿用 `posts/<分类>/<文章文件名>/`；站内互链则统一指向目标文的实际永久路径（新文一律写 `/posts/<slug>/`）。

---

# 一场克制的迁移：存量文章如何分批落地

规矩定好后，面对站内的存量文章，我没有走极端的一刀切，而是划了一条 **“11 月分界线 + 已有的历史专题例外”** 的折中办法——那些专题文章，大多是后面几日才写好，然后按时间线需要排进前面日期的，中间也出现过几次日期与文件名调整，趁着收录尚未沉淀，正好一并换上干净短链：

| 批次 | 涵盖范围 | `slug` 策略 | 文件名与链接影响 |
| :--- | :--- | :--- | :--- |
| **旧文稳定** | 11 月前发布的随笔、技术与学习零散旧文（含 Bing 榜首那篇图床实录） | 显式写入与**当前线上路由完全一致**的路径 `slug`（如 `tech/261015-picx-edgeone-image-migration`、`tech/260911-firefly-bug-fix`） | 文件名不动，线上 URL、Twikoo 计数与外部收录原封不动 |
| **近期新文** | 11 月后新发布/待发布文章（如压缩算法、eMudhra 证书漏洞、MDX 进阶） | 全部启用新规范扁平短 `slug`（如 `compression-and-evihcra`、`emudhra-pki-trust-chain`、`astro-mdx-creative-uses`） | 同步规范文件名，并更新对应站内互链 |
| **历史专题** | 一系列整套文章 | 统一升级为去机械编号、带语义辨识度的扁平短 `slug`（如 `from-sarajevo-to-wwi`、`wwi-trench-life`、`1918-final-gamble-to-armistice`） | 保留 `YYMMDD-WWI-x-<slug>.md` 本地辨识前缀与专名大写，同步系列内互链 |

![按新规范重命名后的一战专题本地文件目录](https://img.nightbugclub.cn/posts/tech/261209-astro-blog-slug-migration/wwi-folder-filenames.webp)

> [!TIP] 一个老链接的大小写细节
> `tech/260911-Firefly-bug-fix.md` 的文件名里带着大写 `Firefly`，但 Astro 此前默认生成的路由其实已经自动转成了全小写 `/posts/tech/260911-firefly-bug-fix/`。显式锁定它的老路径时，如果照抄文件名写成大写 `Firefly`，反而会悄悄改掉线上链接——这里必须对照构建产物写成全小写 `tech/260911-firefly-bug-fix`。

批量跑完存量文章的 `slug` 写入与站内链接替换后，立刻迎来了最有成就感的现场验收环节——**把最初触发这场折腾的网安专题文章，整体搬进新建的 `src/content/posts/study/security/` 目录**（以最早搬入的几篇为例）：

- `study/security/260919-tcp-445-history-and-security.md` → 线上依然是 `/posts/study/260919-tcp-445-history-and-security/`
- `study/security/260920-internet-vulnerability-malware-history.md` → 线上依然是 `/posts/study/260920-internet-vulnerability-malware-history/`
- `study/security/260921-encryption-and-decryption.md` → 线上依然是 `/posts/study/260921-encryption-and-decryption/`
- `study/security/261029-emudhra-pki-trust-chain.md` → 线上依然是 `/posts/emudhra-pki-trust-chain/`

跑完 `astro check`、`tsc --noEmit` 与 `astro build` 全站静态构建，再用脚本核对全站每一处站内 `/posts/...` 互链——全部命中目标页，0 断链。

本地文件树终于清清爽爽，Bing 上那条排第一的老链接也安安稳稳待在原地，接下来安心填下一篇坑就行。

---

# 参考资料

1. **Astro Docs** — [Content Collections](https://docs.astro.build/en/guides/content-collections/)  
   Astro Content Layer API 与内置 `glob()` 加载器官方文档，说明默认条目 `id` 生成规则、Frontmatter `slug` 覆盖机制及自定义 `generateId` 行为。

2. **Twikoo** — [Twikoo 官方文档](https://twikoo.js.org/)  
   轻量级静态网站评论系统文档，说明评论数据与文章访问量统计按页面路径（`pathname`）映射的基本机制。
