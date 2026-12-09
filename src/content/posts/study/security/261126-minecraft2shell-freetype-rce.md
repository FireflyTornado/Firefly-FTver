---
title: 我就玩个游戏，怎么电脑自己弹出了计算器？
description: 没点钓鱼链接，没下盗版外挂，只是连进一个 Minecraft 联机服、拉了个带自定义字体的资源包，屏幕上刚跳出一行字，Windows 的计算器就自己蹦了出来。从 2026 年 11 月连发的 Minecraft2Shell 与 Java4Shell 说起，用大白话拆穿“内存安全语言”的两扇隐形暗门，再看看一个连专属 CVE 都没有的漏洞，怎么打破“CVE 月月有、关我什么事”的侥幸心理。
published: 2026-11-26
tags: [网安, 漏洞, Minecraft, Java]
category: 学习
series: 互联网安全札记
seriesOrder: 6
slug: minecraft2shell-freetype-rce
---

打开正版 *Minecraft: Java Edition*，连进一个联机服务器，点下“接受服务器资源包”——没下载来路不明的 `.exe`，没装任何野生 Mod，只是静静看着游戏画面里的行动栏跳出一行文字。下一秒，游戏窗口闪退，Windows 自带的 **计算器（`calc.exe`）** 自己从桌面上弹了出来。

这就是 2026 年 11 月 22 日，安全研究员 **bikini** 在 GitHub 上公开的概念验证演示——**Minecraft2Shell**。

> [!NOTE] 为什么是“弹计算器”？
> **我能替你打开计算器，那当然也可以“替你”执行任何程序或者代码。** 远在千里之外的服务器能直接指挥你的电脑启动本地程序，本身就是一件细思极恐的事情。安全研究员要证明漏洞能实现 **RCE（远程代码执行）**，又不能真删你文件或盗号，于是行业约定俗成弹一个每台系统自带、绝对无害且一眼可见的程序（Windows 上常弹 `calc.exe`，macOS 常弹 `Calculator`）当“暗号”。白帽写的是打开计算器给你打个招呼；换成黑客，只要把命令换成静默拉取木马、打包浏览器密码或加密硬盘，甚至连窗口都不会弹。

这一幕也顺带戳破了另一种常见的淡定心态。在上一篇 [PHP2Shell 与 NGINX2Root：AI 正在撬动互联网的根基](/posts/php2shell-nginx2root-ai-era/) 里我们聊的是机房里的服务端与反向代理，不少人的第一反应或许还是：“那是运维该掉头发的事，我平时不开网站，写程序也早用上 Java 这类内存安全语言了，CVE 月月都有，关我什么事？”可 Minecraft2Shell 直接把漏洞从机房搬进了普通玩家的桌面，还偏偏砸在了以内存安全著称的 Java 游戏头上。

---

# 字体文件，怎么还能“执行代码”？

听到这个问题，绝大多数人的第一反应都是满头问号：一个资源包里能有什么？贴图、音效，顶多再加一套好看的自定义字体。图片和字体不都是静态素材吗，怎么看一眼文字还能把电脑看穿了？

反直觉的冷知识恰恰藏在 **`.ttf`（TrueType）字体文件**里。

很多人以为字体文件就像一叠画好的字母矢量图，放大缩小照着轮廓描边就完事了。但在上世纪 90 年代低分辨率显示器的年代，把矢量字直接缩小到十几像素高，横竖笔画经常糊成一团、粗细不均。为了解决这个问题，TrueType 规范在字体文件里塞进了一套微型编程语言与虚拟机，叫做 **Hinting（字体微调指令）**。每当你打开一份带 TrueType 字体的文档或游戏界面，字体渲染引擎都要一边读字形轮廓，一边**运行字体里自带的小程序**，实时把笔画微调到最顺眼的像素网格上。

换句话说，**加载一份陌生字体，某种意义上等同于让电脑替它执行一段微小的字节码。**

回头看 Minecraft 的演进：从 2024 年初的快照 **`24w03a`**（对应正式版 1.20.5）开始，Mojang 为了改善自定义字体的渲染效果，通过游戏底层图形库 LWJGL（`lwjgl-freetype`）把老牌开源字体引擎 **FreeType** 打包进了 *Minecraft: Java Edition* 客户端。

问题正出在 FreeType 这座运行了三十年的 C 语言老引擎里。在处理 TrueType 复合字形的微调指令时，解释器（`src/truetype/ttinterp.c`）里有一条负责移动坐标点的 **`SHZ`（Shift Zone）** 指令，在特定点位分配与轮廓上限不匹配的畸形字体下，循环修改点坐标时漏掉了严格的物理边界校验。

如果用日常画面打个比方：FreeType 原本在内存里划好了一张 10×10 的草稿纸给字体画笔画，恶意字体却借着 `SHZ` 指令，一笔划出了草稿纸的边线，直接把墨水涂到了紧挨着草稿纸的**相邻系统控制区**上——也就是经典的**堆内存越界写**。配合字体字节码本身的计算能力绕过随机化防护，攻击者就能顺着这一笔越界墨水，把游戏客户端的下一步执行权直接拐向自己准备好的系统指令。

这也顺带解释了为什么这次风波只打玩家、不打 Paper 或 Spigot 这类多人服务端：**服务器只负责算方块坐标和生物血量，压根不渲染玩家的字体资源包。** 枪口这一次，直接对准了普通玩家的个人电脑。

---

# 内存安全的 Java 真的还安全吗？

稍微懂点编程的读者看到这里，脑子里大概会冒出第二个问号：*Minecraft: Java Edition* 名字里都带着 Java，Java 是出了名的**内存安全语言**——数组越界会直接抛异常，没有手动分配释放指针，按理说根本不该出现“写穿堆内存”这种 C 语言专属毛病才对。

如果把 **JVM（Java 虚拟机）** 比作一座铺满软垫、装满护栏的儿童游乐场，只要你的代码老老实实待在围墙里玩耍，确实几乎不可能摔出内存越界的大伤。

可现实软件从来不可能 100% 住在游乐场里。为了干那些 Java 不擅长或者嫌慢的脏活累活，现代运行时在围墙底下开了**两扇直通裸机内存的暗门**——偏偏在 2026 年 11 月短短五天之内，这两扇暗门被接连踹了个对穿：

```mermaid
flowchart TD
    J["Java 安全围墙内<br/>(自动数组越界检查 / 垃圾回收 / 无裸指针)"]

    D1["暗门 1：调用外部原生 C 库 (JNI / LWJGL)"]
    D2["暗门 2：JVM 内部硬件加速汇编 (C2 JIT Intrinsics)"]

    M["Minecraft2Shell (11 月 22 日)<br/>恶意字体包 → lwjgl-freetype → FreeType SHZ 堆越界写"]
    J4["Java4Shell / CVE-2026-114938 (11 月 17 日)<br/>畸形 Base64 → OpenJDK AVX-512 汇编解码堆越界写"]

    R["绕过 Java 内存保护，直接落入原生堆破坏 / RCE"]

    J --> D1 --> M --> R
    J --> D2 --> J4 --> R
```

- **第一扇暗门：外包给原生 C 库（Minecraft2Shell）**  
  Java 想渲染复杂的 TrueType 字体，没必要用纯 Java 重写一套 FreeType，直接通过 JNI 绑定把 `.ttf` 文件递给底层的 C 语言库处理。数据一旦跨出围墙交到 FreeType 手里，Java 的软垫与护栏瞬间失效。
- **第二扇暗门：为了提速自己写底层汇编（Java4Shell）**  
  就在 Minecraft2Shell 公开前五天的 **2026 年 11 月 17 日**，安全团队 Calif 刚刚披露了一枚 CVSS 高达 9.2 的 OpenJDK 核心漏洞 **`CVE-2026-114938`**，并戏谑地给报告起了个改写 Java 经典口号的标题——**_Java4Shell: Write once, RCE everywhere_**。  
  它的根源甚至不需要外部第三方库：为了让 `java.util.Base64.Decoder` 在现代 x86-64 处理器（支持 AVX-512 VBMI 指令集的 Intel Ice Lake+ 与 AMD Zen 4+）上跑得飞快，OpenJDK 内置了一段手写的底层向量汇编加速例程（`StubRoutines::implDecode`）。结果一段长度计算下溢，让一串来自 HTTP 认证头、JWT 或普通表单的畸形 Base64 字符串，就能直接把 JVM 自己的堆内存写穿（在来不及升级 JDK 时，运维甚至需要手动加启动参数把这项硬件加速关掉）：

```bash title="start-java-service.sh"
# Java4Shell 临时缓解：关闭 JVM 的 Base64 底层原生加速例程
java -XX:-UseBASE64Intrinsics -jar your-service.jar
```

两件事相隔五天，把同一条冷酷的工程现实摊在所有人面前：**选一门内存安全语言能挡住你自己写出的 90% 低级失误，但只要程序脚下还垫着 C 语言写的字体引擎、图像解码库、压缩库或底层 SIMD 汇编优化，绝对的“内存安全”就不存在。**

---

# 跨越五年，还在“弹计算器”

对老玩家和网安爱好者来说，“Minecraft 弹计算器”有一幕极具宿命感的既视感。我在前面的 [从 Morris 到 Log4Shell：互联网安全四十年攻防简史](/posts/study/260920-internet-vulnerability-malware-history/) 里写过，五年前（2021 年底）的 **Log4Shell** 之所以火出安全圈，正是因为有人演示在 Minecraft 聊天框里敲一行 `${jndi:ldap://...}`，就能当场让服务器和在场玩家的电脑统统弹出计算器。

五年过去，同样的游戏，同样的计算器，背后折射出的安全隐患却已经悄悄换了模样：

| 对比维度 | 2021 Log4Shell（`CVE-2021-44228`） | 2026 Minecraft2Shell |
| :--- | :--- | :--- |
| **触发动作** | 在游戏聊天框输入特制字符串 | 连入恶意服务器并加载字体资源包 |
| **主要受害面** | 服务端与客户端通杀（波及全球 Java 生态） | 专打玩家本地客户端（服务端不渲染字体） |
| **漏洞藏身之处** | Java 生态日志组件 `Log4j`（数据越界成表达式） | 捆绑的 C 语言原生字体库 `FreeType`（字节码触发堆越界写） |
| **上游与下游关系** | 漏洞随 `Log4j` 首发同步全网拉响最高警报 | 上游 **FreeType 2.15.0** 早在 10 月已修复，下游捆绑旧版拖到 11 月底才暴雷 |
| **Minecraft 专属 CVE** | 挂钩 10.0 满分高危 CVE，全网铺天盖地告警 | **Minecraft 本体未获分配独立 CVE 与 CVSS 评分** |

请多看一眼表格的最后两行——它恰恰是对 **“CVE 年年有，等大新闻弹窗再说”** 最辛辣的回击。

第一重讽刺在于 **依赖滞后（Dependency Lag）**：FreeType 上游团队早在 2026 年 10 月发布的 **2.15.0** 里就修补了这类 TrueType 解释器越界隐患；可无数把 FreeType 静态打包进安装包的游戏、桌面软件和工具链，并不会随着上游发版自动更新。Mojang 直到 11 月底 PoC 公开后，才紧急通过版本清单推送定制修补包（如 `3.4.3-mojang-2.15.0`）把客户端底层的旧版 FreeType 强行换掉。

第二重讽刺在于 **统计盲区**：因为代码缺陷长在第三方捆绑库里，Minecraft 本体压根没有领到属于自己的 CVE 编号和 CVSS 评分。如果一个人判断风险的唯一习惯，就是扫一眼“我常用的软件有没有上高危 CVE 榜”，那么类似 Minecraft2Shell 这样藏在依赖树第三层的暗雷，甚至不会在他的雷达上闪一下红点。

---

# 回到桌面：普通玩家和开发者能拿走什么？

聊到最后，这事一点也不玄乎，落回日常就两条极实在的动作：

- **如果你是 Minecraft 玩家**：别把这事当成远在机房的遥远新闻。第一，保持官方启动器在线更新，让它把带 FreeType 2.15.0 的新版依赖拉下来；第二，进多人游戏设置里，把陌生服务器的 **服务器资源包（Server Resource Packs）** 选项从默认自动下载改成 **“询问（Prompt）”** 或直接禁用，别随手接受来历不明野服推送的资源包。
- **如果你是软件开发者**：选 Java、Go、Rust 这类现代语言挡住业务层内存错误当然是对的，但别忘了把打包进发布物里的每一个**原生 C/C++ 依赖**也纳入自动化依赖审计与更新清单——上游修了漏洞不等于你的用户已经安全，中间那段沉默的“滞后窗口”，恰恰是攻击者最喜欢挑软柿子捏的黄金时间。

至于平时就想安静挖挖矿的玩家，记住上面那两步就够了——毕竟谁也不想正盖房子呢，桌面上突然蹦出个计算器替你算账。

---

# 参考资料

1. **Loginsoft** — [Minecraft2Shell: How a Booby-Trapped Font in a Resource Pack Became Remote Code Execution in Minecraft Java](https://www.loginsoft.com/blog/minecraft2shell-how-a-booby-trapped-font-in-a-resource-pack-became-remote-code-execution-in-minecraft-java/)（2026-11）  
   详述 GitHub 用户 bikini 披露的 Minecraft2Shell 客户端 PoC 复现链条、FreeType `SHZ` 指令堆越界写原理及玩家缓解建议。

2. **FreeType Project** — [The FreeType Project Official Site](https://freetype.org/)（附 [FreeType 2.15.0 Release Files](https://sourceforge.net/projects/freetype/files/freetype2/2.15.0/)）  
   开源字体渲染引擎 FreeType 官网与 2.15.0 修复版本归档，涵盖 TrueType 字节码解释器与相关内存边界修复。

3. **Calif Research** — [Java4Shell: Write once, RCE everywhere](https://calif.io/java4shell/)（2026-11-17）  
   `CVE-2026-114938`（Java4Shell）首发技术报告，剖析 OpenJDK 在支持 AVX-512 VBMI 的 x86-64 平台上 Base64 底层向量解码汇编引发的堆越界写与 `-XX:-UseBASE64Intrinsics` 缓解方案。

4. **CISA** — [Known Exploited Vulnerabilities Catalog](https://www.cisa.gov/known-exploited-vulnerabilities-catalog)  
   美国网络安全和基础设施安全局已知漏洞目录及同期高危 Java / 基础设施安全预警参考。

5. **Apache Log4j** — [Release Notes](https://logging.apache.org/log4j/2.x/release-notes.html)  
   Apache Log4j 官方变更记录，作为文中 2021 年 Log4Shell（`CVE-2021-44228`）与 2026 年 Minecraft2Shell 跨时空对照的原始依据。
