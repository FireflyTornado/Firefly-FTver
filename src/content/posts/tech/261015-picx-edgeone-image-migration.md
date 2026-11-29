---
title: 使用 PicX 与 EdgeOne Pages 搭建图床实录
description: 直连源站取图是很方便，但是太卡了！而现有的图床又有着或这或那的限制。于是我最终决定从自己搭建一个图床，并把现有的引用链接迁移过去。
published: 2026-10-15
updated: 2026-11-26
tags: [blog, 图床, PicX]
category: 技术
image: https://img.nightbugclub.cn/posts/test/f3c08ec596129347ef057118aeabf4a61334156f.jpg@672w_378h_1c_!web-search-common-cover.webp
---

> [!NOTE]
> **更新说明（2026.11.26）**  
> 正文保留 2026 年 10 月使用 PicX Web UI 搭建图床的完整记录（含当时自动附加的文件名哈希）；现已停用 PicX Web UI，改用本地 `ffmpeg`（`libwebp`）压缩 + Git 直推，详见文末 [后续演进](#evolution-2026-11-26) 一节。本文封面地址已同步切换为去哈希后的线上路径。

整理刚写完的系列历史文章时，图片存放终于成了绕不开的问题。文章里塞满地图、人物肖像和历史照片，写作时直接贴原站外链确实省事，可真打开网页读起来，要么加载慢得像幻灯片，要么偶尔直接裂图；而且图片一多，哪张图归哪篇文章、换图后旧文件还留不留，光靠脑子根本管不过来。

权衡了一圈，我决定把这批图片先备份到本地，再上传到自己搭的图床，通过统一的图片域名对外访问。下面按真实折腾顺序，完整记录从架构选型、单图跑通闭环，到批量迁移时踩中的限流、SVG 识别与单引号 404 三个真坑。

---

# 最初考虑过的两条路

## 随博客本地构建，还是用独立图床？

最直观的办法其实是把图片全下进博客仓库，跟着文章一起构建发布（这里说的“本地”是指随站点静态产物一同部署，读者最终访问的仍是线上文件）。文章和图片拢在一个仓库里，查找与备份都很省心。

但历史系列里的配图还会持续增加、补换，我更希望博客仓库保持轻巧，只装文章、配置和组件；再加上我自己的源站带宽有限，图片全回源拉取未必比直链快多少。把两种路线的利弊摊开对比后，独立图床更符合长期维护节奏：

| 比较项 | 图片随博客构建 | 图片放在独立图床 |
| --- | --- | --- |
| 文件管理 | 文章与图片集中在同一仓库 | 分开管理，需维护目录对应关系 |
| 仓库体积 | 大量二进制图片会迅速撑大博客仓库 | 体积转移到独立仓库，博客保持轻量 |
| 构建与发布 | 随站点产物一同处理并部署 | 图片仓库独立部署；替换新链后再发布文章 |
| 图片处理 | 可直接接入 Astro 的图片优化管线 | 上传时经由 PicX 压缩转格式，引用最终地址 |
| 离线备份 | 单个仓库即包含完整图文 | 需分别留存文章与本地图片副本 |

顺带一提，本地图片的构建开销也取决于目录用法：以 Astro 为例，放在 `public/` 下的资源会原样复制到输出目录，放在 `src/` 并接入优化管线的图片则会利用缓存处理，不能一概理解成“每次构建都重压一遍”（具体机制见 [Astro 图片指南](https://docs.astro.build/en/guides/images/)）。

## GitHub Pages，还是 EdgeOne Pages？

定了独立图床路线后，最顺手的备选其实是 GitHub Pages——PicX 把图传进 GitHub 后，面板里顺带就给了一键部署入口，同样支持 [自定义域名](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages)。两者的核心差别在于由谁分发流量：

| 比较项 | GitHub Pages | EdgeOne Pages |
| --- | --- | --- |
| 文件源头 | GitHub 图片仓库 | 同一个 GitHub 图片仓库 |
| 接入方式 | 可沿用 PicX 一键部署入口 | 授权导入仓库并配置静态发布 |
| 更新机制 | 仓库提交后由 GitHub Actions / Pages 发布 | 仓库提交后由 EdgeOne 自动触发部署 |
| 访问与加速 | 走 GitHub Pages 网络，国内体验波动较大 | 可按项目选加速区域，支持中国大陆加速 |
| 自定义域名 | 支持绑定独立域名 | 支持绑定独立域名并关联生产环境 |
| 日常运维 | 在 GitHub 查看构建状态 | 在 EdgeOne 控制台统一管部署、域名与证书 |

我本来就在用腾讯云，主站域名也已完成 ICP 备案，最终直接把同一个图片仓库交给了 EdgeOne Pages——既能开中国大陆加速，管理后台也集中在一处。

---

# 整体架构：PicX + GitHub + EdgeOne Pages

整套链路拆成四个清晰角色：

```mermaid
flowchart LR
    classDef local fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef repo fill:#f3e8ff,stroke:#9333ea,color:#581c87
    classDef edge fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef user fill:#fef3c7,stroke:#d97706,color:#78350f

    A["本地图片"]:::local -- "PicX 上传与整理" --> B["GitHub 图片仓库"]:::repo
    B -- "自动触发部署" --> C["EdgeOne Pages"]:::edge
    D["读者浏览器"]:::user -- "请求自定义图片域名" --> C
```

[PicX 的 GitHub 图床](https://github.com/XPoet/picx#github-图床) 负责目录整理、批量上传与链接复制，GitHub 仓库负责存文件，EdgeOne Pages 负责全球/国内边缘分发，而自定义子域名则充当稳定入口——哪怕以后哪天更换底层托管商，只要切 DNS，文章里已经写死的图片链接也不用全盘重改。

> [!NOTE]
> 下文统一沿用 **EdgeOne Pages** 这一称呼。部分 [官方文档](https://pages.edgeone.ai/document/build-guide) 现已更名为 EdgeOne Makers，查阅时遇到不同叫法指的是同一平台。

---

# 先用一张封面图，把整条链路跑通

批量搬图之前，最稳妥的做法永远是**先拿一张测试图走完全流程**（没错，就是本文顶部的封面图）。只有确认上传、部署、域名解析、HTTPS 与自定义链接规则环环相通，后面遇到问题才好排查。

## 1. 准备域名与加速区域

提前备好 GitHub 账号、腾讯云账号和可管理 DNS 的域名，给图床划出独立子域名 `img.nightbugclub.cn`。选择加速区域时注意合规前提：“中国大陆”与“全球可用区（含中国大陆）”要求绑定的域名具备 ICP 备案；无备案域名则选“全球可用区（不含中国大陆）”（详见 [EdgeOne 加速区域说明](https://pages.edgeone.ai/document/domain-overview)）。

## 2. 登录 PicX 并上传测试封面

打开 [PicX](https://picx.xpoet.cn/) 进入 GitHub 图床，按 PicX v3 的 GitHub OAuth 流程完成授权：先点击“安装 PicX GitHub APP”完成应用安装，再返回点击“GitHub OAuth 授权登录”。v3 默认自动创建并使用 `picx-images-hosting` 仓库的 `master` 分支（具体初始化界面可对照 [PicX 快速开始](https://picx-docs.xpoet.cn/usage-guide/get-start.html)）。

接着在“图床配置”中新建多级目录 `posts/test`（目录配置方式见 [PicX 图床配置](https://picx-docs.xpoet.cn/usage-guide/config.html)），切到“上传图片”把封面传上去。上传完成后到 GitHub 的 `picx-images-hosting` 仓库核对，记牢三样东西：**仓库名、分支名、文件在仓库中的完整相对路径**。

这张封面经过 PicX 处理后，当时实际落在仓库里的文件名是：

```text frame="none" ".46h65a4rl"
f3c08ec596129347ef057118aeabf4a61334156f.jpg@672w_378h_1c_!web-search-common-cover.46h65a4rl.webp
```

注意扩展名前面多出来的那截 `.46h65a4rl`——PicX 开启哈希化与 WebP 压缩后，会自动在原名末尾追加一段随机哈希并转换格式，当时不用手动去改它，访问时认准仓库里实际落盘的文件名即可。另外，面板里自带的“一键部署 GitHub Pages”按钮此时不用点，直接转去配置 EdgeOne。

## 3. 在 EdgeOne 导入仓库并配置纯静态输出

登录腾讯云进入 EdgeOne Pages 新建项目，选择从 Git 仓库导入，按引导授权 GitHub 后选中 `picx-images-hosting`，生产分支填 PicX 实际写入的 `master`，加速区域选前面定好的区域。

因为这个仓库里全是现成的静态图片、不需要跑任何前端构建，构建设置按下面这张表填最省心：

| 配置项 | 填写内容 | 原因 |
| --- | --- | --- |
| 框架预设 | `Other` | 按纯静态文件发布 |
| 根目录 | `./`（默认） | 图片目录直接位于仓库根目录 |
| 安装命令 | `echo "Skip install"` | 明确跳过无关依赖安装（若平台提供跳过开关可直接勾选） |
| 构建命令 | `echo "Static images only"` | 明确跳过编译步骤 |
| 输出目录 | `./`（仓库根目录） | 保留 `posts/test/`、`posts/history/` 完整目录层级 |
| 环境变量 | 无需添加 | 静态图片分发不需要额外变量 |

**输出目录是最容易填错的一栏。** 假设仓库里是这样的层级：

```text title="picx-images-hosting 目录结构"
picx-images-hosting/
└── posts/
    ├── test/
    │   └── 封面图片.webp
    └── history/
        └── 某篇文章/
            └── 图片.webp
```

输出目录设为根目录 `./`，线上路径就会原样保留 `posts/test/...`；要是误填成 `posts/test`，访问路径就会错位；要是照搬前端模板填了 `dist`，仓库压根没生成 `dist` 目录，部署自然拿不到任何文件。

点击“开始部署”后，在详情页确认状态成功、分支为 `master` 且包含测试提交。**记住两个阶段的区别：PicX 提示上传成功只说明文件进了 GitHub，EdgeOne 部署完成才意味着线上真能访问。**

## 4. 绑定自定义域名、DNS 与 HTTPS

进入项目的“域名管理”，添加 `img.nightbugclub.cn` 并关联到**生产环境**。按控制台提示在 DNS 服务商处先完成域名归属验证，再添一条指向 EdgeOne CNAME 目标的访问解析：

| DNS 配置项 | 填写内容 |
| --- | --- |
| 主机记录 | `img` |
| 记录类型 | `CNAME` |
| 记录值 | 原样复制 EdgeOne 给出的 CNAME 目标（不带 `https://` 或路径） |
| 线路与 TTL | 保持 DNS 控制台默认值 |

等待解析生效后，在域名页申请平台免费 HTTPS 证书或部署托管证书。确认 **DNS 生效 + 关联生产环境 + HTTPS 就绪** 三件事全部打勾后，把自定义域名和文件相对于输出目录的路径直接拼起来（当时带 PicX 哈希后缀的实测地址如下）：

```text frame="none" ".46h65a4rl"
https://img.nightbugclub.cn/posts/test/f3c08ec596129347ef057118aeabf4a61334156f.jpg@672w_378h_1c_!web-search-common-cover.46h65a4rl.webp
```

注意仓库名 `picx-images-hosting` 和 GitHub 页面 URL 里的 `blob/master` 都不参与拼接。把完整 URL 贴进浏览器新标签页，封面图秒开就说明整条链路跑通了（纯图片仓没有首页文件，直接打开根域名 `https://img.nightbugclub.cn/` 返回 404 属正常现象）。

## 5. 回到 PicX 切到自定义域名规则并验证自动更新

为了让以后复制链接直接吐出自己的域名，回到 PicX 的“我的设置 → 图片链接规则配置”，新增一条规则（例如命名为 `EdgeOne`），模板写成：

```text title="PicX 自定义图片链接规则"
https://img.nightbugclub.cn/{{path}}
```

保留双层大括号 `{{path}}`，随后在“选择图片链接规则”下拉框里切到这条新规则（修改规则只影响之后复制出的链接，不影响已写入文章的旧地址）。最后顺手换张新图再传一次，确认 GitHub 产生新提交后 EdgeOne 自动拉起新一轮生产部署，日常工作流便正式定型：**PicX 上传 → GitHub 仓库更新 → EdgeOne 自动部署 → 验证新链 → 写入文章**。

---

# 批量迁移实录：自写脚本后连踩三个真坑

单图跑通后，轮到把整批历史文章的配图搬进图床。目录结构我按文章镜像一一对应，方便以后单独给某篇补图或清理：

```text frame="none"
文章：history/WWI/某篇文章.md
本地：images/history/WWI/某篇文章/图片文件.jpg
图床：posts/history/WWI/某篇文章/上传后的图片.webp
```

手工一张张下原图、上传、再回文章里核对替换实在太磨人，我顺手在项目外写了个辅助脚本 **`Firefly-Image-Migrator`**，专门负责扫描文章里的外链图片、按文章建目录批量下载备份，再根据清单里的原文件名或编号匹配图床链接、备份原文后批量替换 URL（图注、作者与版权声明全部原样不动）。工具虽算不上多顺手，但确实把重复劳动压了下来——只是真正跑起批量任务，紧接着就一头撞上了三个很有意思的实操坑。

## 坑一：不规范 UA 撞上 Wikimedia 429 限流

文章里很大一批历史配图来自 Wikimedia Commons。第一版脚本没多想，随手填了个既没说明用途、又没留联系渠道的简陋 `User-Agent`（类似 `image-downloader/0.1` 这种泛化标识），刚开跑批量下载没几张，源站立刻甩回来一片 **`HTTP 429 Too Many Requests`**，部分响应头里的 `Retry-After` 甚至直接要求静候 600 秒。

翻出 [Wikimedia Foundation User-Agent Policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy/zh) 逐条核对才恍然大悟：维基媒体基金会明确规定，所有访问其站点的自动化脚本和客户端都必须发送可识别的 `User-Agent`，标准格式为：

```text frame="none"
<client name>/<version> (<contact information>) <library/framework name>/<version>
```

其中 `<contact information>` 必须包含能让站点管理员联系到你的渠道（网站地址、邮箱或维基用户页），缺失、泛化或伪装的客户端随时可能被直接拦截或触发严厉限流。

查清根源后，我对脚本的下载链路做了四项同步改造：
1. **改写合规 User-Agent**：明确声明 Bot 身份、版本、联系地址与运行时，不再伪装浏览器，形如：
   ```text frame="none"
   FireflyImageMigratorBot/1.0 (https://example.com/contact) Node.js/24
   ```
2. **同源严格串行**：把 `upload.wikimedia.org` 和 `commons.wikimedia.org`（含重定向）收进同一个串行请求队列，绝不并发拉图，每次请求间隔约 5 秒；
3. **总带宽限速**：把下载总速率压在约 `1 MB/s`，避免短时冲高触发源站风控；
4. **本地复用 + 尊重退避**：先校验复用已下载的本地文件，真再遇 429 时严格遵守源站返回的 `Retry-After`。

改完重跑，整批图片顺顺当当地全部落了盘。不过需要客观看待的是：**下载变顺畅是规范 UA、单线程节流、带宽限速和本地复用共同作用的结果**——按规范表明身份并不等于拿到限流豁免权，面对公共图库保持礼貌的请求节奏才是长久之道（详见 [Wikimedia Robot policy](https://wikitech.wikimedia.org/wiki/Robot_policy)）。

## 坑二：最后一张 SVG 卡在 `<!DOCTYPE svg>` 文件头

整批下载眼看就要收尾，偏偏剩下一张 SVG 怎么都报校验失败。排查下来，源站其实把完整文件正常吐回来了，锅反倒出在脚本自己的格式检查上——它默认合法的 SVG 要直接以 `<svg>` 开头，而这张图的开头长这样：

```xml title="带 XML 声明与 DOCTYPE 的合法 SVG 文件头" {1-2}
<?xml version="1.0"?>
<!DOCTYPE svg>
<svg xmlns="http://www.w3.org/2000/svg">...</svg>
```

很多由 Illustrator 等工具导出的 SVG 都会在 `<svg>` 之前带着 XML 声明、注释、处理指令或 `DOCTYPE`。把识别逻辑放宽为仅解析文件头（允许跳过前置声明与 `DOCTYPE`，但不请求外部 DTD、也不把嵌着 SVG 图标的 HTML 错误页误当成图片）后，这张图立刻原封不动地保存了下来。这件事也提了个醒：排查下载失败时，一定要把“网络响应是否成功”“实际拿到的字节是什么”和“客户端自己的校验逻辑”三层拆开看。

## 坑三：固定八张图片在 EdgeOne 上死活 404

全部图片上传进 GitHub、EdgeOne 显示部署成功后，最蹊跷的问题来了：绝大多数图都秒开，唯独固定八张死活 404，重新上传也照旧。

把这八个文件名排成一列，共同点一眼扎眼——**文件名里全带英文单引号 `'`**（例如 `l'Armée`、`d'assalto`、`'75'`）。为了确认不是上传漏图或编码失误，我做了四组对照实测：

| 测试方式 | 实测结果 |
| --- | --- |
| 直接从 GitHub 仓库读取原文件 | 正常返回图片 |
| 通过 EdgeOne 自定义域名访问原路径 | 返回 404 |
| 把路径中的 `'` 手动编码成 `%27` 再访问 EdgeOne | 仍然返回 404 |
| 去掉文件名里的单引号，重新上传并部署 | 正常返回图片 |

问题干净利落地锁定在了含单引号的资源路径上。不过这里必须守住一条严谨的边界：**按 [RFC 3986](https://datatracker.ietf.org/doc/html/rfc3986#section-3.3) 规范，英文单引号 `'` 本身属于合法的 URL 路径子分隔符（`sub-delims`）**，因此不能以偏概全写成“图床或 URL 不允许单引号”。结合四组对照结果，更可能是当前 EdgeOne Pages 部署或分发链路在处理这类特殊字符路径时存在兼容性问题（具体落在索引还是转义解码环节，仅凭 404 响应无法定论）。

落到工程实践上，绕开比死磕划算得多：在脚本下载整理阶段默认开启“移除文件名中的英文单引号”（保留其余字符和匹配编号），重新上传部署后，八张图全部恢复正常显示。

---

<a id="evolution-2026-11-26"></a>
# 后续演进（2026.11.26）：告别 PicX Web UI，转向本地 WebP + Git 工作流

上面这套基于 PicX Web UI 的流程跑了一个多月，冷启动确实很省心；可等图床里的文件攒到上百张、目录按分类和文章越分越细之后，Web UI 的短板很快就藏不住了：
- **管理太别扭**：跨多级目录建文件夹、批量删旧图、替换同名图片时，在网页端来回点选远不如本地资源管理器和 Git 顺手；
- **自动附加的后缀成了负担**：此前为了防重名和方便脚本匹配，文件名末尾叠着两层自动后缀——老迁移脚本追加的 `--ff-xxxxxxxx` 编号和 PicX 自动附上的随机哈希（如 `.46h65a4rl`、`.4922iqwlyx`）。真要手动核对文章引用、重排配图或直接从仓库文件名反推 URL 时，这些尾巴反倒成了纯粹的视觉噪音。

既然图片原本就已经存进了本地和 GitHub 仓库、EdgeOne Pages 又天然监听 Git 推送自动部署，**PicX 在整条链路里其实只剩“把原图压缩转成 WebP”这一件事还在发光**。于是我在 11 月底干脆做了一次彻底精简：

## 1. 批量清理文件名后缀

先把 `picx-images-hosting` 仓库里所有存量图片末尾的旧脚本 `--ff-` 编号与 PicX 随机哈希一次性清洗干净，同步更新博客正文与封面引用。拿本文的测试封面和历史配图为例，清洗前后立见高下：

```text frame="none" del=".46h65a4rl" del="--ff-44fdcb4b17.4922iqwlyx"
# 清洗前（含 PicX 哈希 / 旧脚本 --ff 编号）
posts/test/...web-search-common-cover.46h65a4rl.webp
posts/history/WWI/.../TelegramWW1--ff-44fdcb4b17.4922iqwlyx.webp

# 清洗后（干净可预测的确定性路径）
posts/test/...web-search-common-cover.webp
posts/history/WWI/.../TelegramWW1.webp
```

去掉随机哈希后，只要知道本地文章分类、文章名和图片名，就能直接拼出线上 URL，再也不必传完一张图再去网页端逐个复制链接。

## 2. 用本地 `ffmpeg`（`libwebp`）平替 PicX 压缩

翻了下 PicX 的压缩实现，它在浏览器里走的是 `@jsquash/webp`——底层本质就是编译成 WebAssembly 的 Google `libwebp`（默认 `quality=75`、`method=4`、有损压缩并剥离元数据）。

我直接在 `picx-images-hosting/tools/` 下写了一个本地批量转码脚本 `to-webp.py`（配一个拖拽文件夹就能跑的 `批量转WebP.bat`），直接调用本机 `ffmpeg` 里同一套 Google **`libwebp`** 编码器，并补上了几个比 Web UI 更顺手的细节：
- **三档模式可选**：默认 `lossy`（`quality=75`、`compression_level=4`、`-map_metadata -1`，参数完全对齐 PicX）；`smart` 模式下如果 PNG 有损转完反倒比原图大，会自动改试无损 WebP 并择小保留；地图和线条图还可直接切 `lossless`；
- **原生避开老坑**：自动跳过 `.svg` / `.gif`，多线程原子替换写盘，并内置 `--sanitize-quotes` 与单引号文件名告警，直接把前面踩过的 EdgeOne 单引号 404 坑堵在源头。

## 3. 精简后的日常工作流

彻底甩掉 Web UI 后，整套图床退回到了最干净的 Git 形态：

```mermaid
flowchart LR
    classDef local fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef repo fill:#f3e8ff,stroke:#9333ea,color:#581c87
    classDef edge fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef user fill:#fef3c7,stroke:#d97706,color:#78350f

    A["本地文章图片目录"]:::local -- "批量转WebP.bat（libwebp）" --> B["picx-images-hosting 本地仓库"]:::local
    B -- "git push" --> C["GitHub 仓库"]:::repo
    C -- "自动触发部署" --> D["EdgeOne Pages"]:::edge
    E["读者浏览器"]:::user -- "请求确定性域名链接" --> D
```

现在给新文章配图，只需把选好的图片放进本地文章同级目录预览满意，审定后丢进 `picx-images-hosting/posts/<分类>/<文章名>/`，拖进 `批量转WebP.bat` 压完直接 `git push`，等 EdgeOne 部署变绿即大功告成——图片有了离线底稿、文件名干净可读，连目录整理和版本回滚都一并交回了最趁手的 Git。

---

# 参考资料

1. **Astro Documentation — Images**  
   介绍 Astro 中 `public/` 静态直出与 `src/` 优化缓存两套图片处理路径的区别。  
   [Astro Docs：Images](https://docs.astro.build/en/guides/images/)

2. **GitHub Docs — About custom domains and GitHub Pages**  
   说明 GitHub Pages 托管静态资源及绑定自定义域名的基本机制，用于前期方案对比。  
   [GitHub Docs：Custom domains for GitHub Pages](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/about-custom-domains-and-github-pages)

3. **PicX 官方文档 — 快速开始、图床配置与自定义链接规则**  
   涵盖 PicX v3 的 GitHub OAuth 授权、目录配置、压缩/哈希化选项以及 `{{path}}` 自定义域名规则写法。  
   [PicX 文档：自定义图片链接规则](https://picx-docs.xpoet.cn/usage-guide/settings.html#配置自定义图片链接规则)

4. **Tencent Cloud EdgeOne Pages — Git 仓库导入与构建指南**  
   记录授权导入 GitHub 仓库、自动触发部署以及纯静态仓库中根目录与输出目录（`./`）的含义。  
   [EdgeOne Pages：构建指南](https://pages.edgeone.ai/document/build-guide)

5. **Tencent Cloud EdgeOne Pages — 域名、加速区域与 HTTPS 配置**  
   详述中国大陆加速区域的 ICP 备案要求、CNAME 绑定归属验证及免费 HTTPS 证书部署流程。  
   [EdgeOne Pages：域名与加速区域说明](https://pages.edgeone.ai/document/domain-overview)

6. **Wikimedia Foundation — User-Agent Policy**  
   明确要求自动化客户端声明程序名、版本与有效联系渠道，未按规范标识的请求随时可能被拦截。  
   [Wikimedia Foundation：User-Agent Policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy/zh)

7. **Wikimedia Tech — Robot Policy**  
   说明针对维基媒体站点的批量抓取限速礼仪，以及遭遇 HTTP 429 时必须遵守的 `Retry-After` 退避规则。  
   [Wikimedia Tech：Robot Policy](https://wikitech.wikimedia.org/wiki/Robot_policy)

8. **IETF RFC 3986 — Uniform Resource Identifier (URI): Generic Syntax（Section 3.3）**  
   定义 URI 路径字符集（`pchar` / `sub-delims`），确认英文单引号 `'` 属于语法合法的路径字符。  
   [IETF：RFC 3986 Section 3.3](https://datatracker.ietf.org/doc/html/rfc3986#section-3.3)
