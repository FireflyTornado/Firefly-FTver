---
title: PHP2Shell 与 NGINX2Root：AI 正在撬动互联网的根基
description: CVE 年年有、月月有，安全圈是不是又在贩卖焦虑？面对 2026 年秋天接连引爆的 PHP2Shell 与 NGINX2Root，潜伏十余年的底层 C 状态机缺陷在四周内先后被 AI 审计代理掀翻——拆解两起 9.2 分核心漏洞的技术链条，看懂为什么这一波不能用老眼光淡定旁观。
published: 2026-11-20
tags: [网安, 漏洞, AI, 互联网]
category: 学习
series: 互联网安全札记
seriesOrder: 5
slug: php2shell-nginx2root-ai-era
---

每逢漏洞爆发，评论区里总会冒出一句听起来极其冷静、甚至颇有几分道理的话：**“CVE 年年有、月月有，PHP 和 NGINX 又不是头一回打补丁，何必大惊小怪？”**

这种“警报疲劳”太好理解了。每年公开的 CVE 动辄数以万计，其中绝大多数确实只是某个冷门插件的反射型 XSS、需要管理员权限才能触发的本地崩溃，或者压根没人用的边缘接口。见多了动辄冠以“史诗级”“核弹级”的标题党，麻木几乎是一种自我保护机制。

但 2026 年 10 月到 11 月的这短短四周，把“平常心”按在地上摩擦了一遍：10 月微软单月补丁星期二一次性修出 1,400 余个漏洞刷新历史；10 月 21 日，潜伏长达十年的 PHP 核心引擎高危漏洞 **PHP2Shell** 与 Brotli 解压库越界写 **HTTP2Shell** 同日炸场；还没等运维喘过气，11 月 18 日，挡在全网最前线的反向代理 NGINX 又端出了一组潜伏十一年的 HTTP/2 远程代码执行漏洞群 **NGINX2Root**。

它们确实都挂着普通的 CVE 编号，可真正让人坐不住的，不是“又多了几个洞”，而是**这几个洞长在哪里、躺了多久，以及是谁把它们翻出来的**。

---

# PHP2Shell：业务代码还没跑，内存已经漏穿了

2026 年 10 月 21 日，PHP 官方紧急发布了全线支持分支的安全更新（8.5.12、8.4.27、8.3.36、8.2.35），用来堵住两处代号合称 **PHP2Shell** 的核心内存安全漏洞：**`CVE-2026-109618`** 与 **`CVE-2026-109619`**（CVSS 评分均高达 9.2）。

令人倒吸一口凉气的是它的影响跨度——从 **PHP 5.4 到 8.5**，几乎横跨了过去十年的所有主流版本。而支撑这十年庞大 Web 生态（WordPress、Drupal、Magento 以及数不清的企业站）的底层引擎，这次栽在了一个极其经典、却又极其隐蔽的 C 语言机制上：**`longjmp()` 异常跳转与常驻 Worker 状态残留**。

## `longjmp()` 跳过的清理与跨请求“借尸还魂”

正常情况下，PHP-FPM 采用常驻工作进程（Worker）池模式：同一个 Worker 进程处理完请求 A，清理完本次请求的局部状态，接着马不停蹄地承接请求 B。问题就出在“异常中断”的那一瞬间：

- **`CVE-2026-109618`（OOM 触发未初始化与悬垂状态）**：当一个畸形的大体量请求（如特制 multipart 表单上传）撞上 PHP 的 `memory_limit` 内存上限时，Zend 引擎会调用 C 标准库的 `longjmp()` 强行中断当前执行路径、跳出多层函数栈。由于部分上下文清理逻辑没有妥善兜底这种突然跳转，会话处理、上传进度反序列化或哈希表桶等内部数据结构被留在了**半初始化或悬垂状态**。
- **`CVE-2026-109619`（`session.upload_progress` 释放后重用）**：PHP 默认开启了文件上传进度追踪功能（`session.upload_progress.enabled = On`）。只要攻击者向服务器上的**任意 PHP 接口**（哪怕这个页面压根不处理文件上传、只输出一行 `OK`）发出一份特制 multipart 上传请求，PHP 底层会话层就会抢在业务代码运行之前介入解析；当致命错误或异常中断触发内存释放后，部分全局或内部状态指针仍残留在常驻 Worker 中。

紧接着，攻击者发起第二个请求，落进同一个 Worker 进程里——旧的悬垂指针被直接复用，一场典型的 **UAF（Use-After-Free，释放后重用）** 就此闭环：

```mermaid
flowchart LR
    R1["请求 1：未认证攻击者发送特制 multipart 上传<br/>(任意 PHP 接口均可触发)"]
    U1["PHP 底层前置解析 session.upload_progress<br/>(早于业务代码与身份校验执行)"]
    OOM["触碰 memory_limit 触发 OOM<br/>C 层 longjmp() 强行跳出，跳过完整状态清理"]
    UAF["同一 PHP-FPM Worker 承接请求 2<br/>踩中未初始化内存或已释放的悬垂指针"]
    L1["内存泄露：借 PHPSESSID 响应 Cookie<br/>吐出其他并发请求的密码、API Key 或 TLS 私钥"]
    L2["结合堆喷射与泄露地址绕过 ASLR<br/>劫持控制流实现未认证 RCE"]

    R1 --> U1 --> OOM --> UAF
    UAF --> L1
    UAF --> L2
```

这套组合拳最凶险的地方有两层：一是它可以像 2014 年的 Heartbleed 那样静默抽干进程堆内存，通过 `PHPSESSID` 把其他用户请求里的凭据、Token 乃至私钥顺带吐给攻击者；二是利用泄露出来的内存地址绕过 ASLR 后，再配合堆喷射直接拿下远程代码执行（RCE）。

这直接击碎了“我业务代码写得规范、没装乱七八糟插件就没事”的心理安慰——**漏洞触发在你的框架路由、登录鉴权和业务代码第一行执行之前**。10 月 20 日漏洞细节提前泄露后，自动化扫描流量几乎立刻铺满公网，甚至迫使欧洲多国部分政府与机构站点在补丁发布前后临时下线避险。

---

# NGINX2Root：一行少减的变量，在互联网正门藏了十一年

PHP2Shell 的余波尚未散尽，仅仅四周后的 **2026 年 11 月 18 日**，F5 与 NGINX 官方协调披露了一组影响 NGINX 开源版（1.9.5 至 1.31.8）与 NGINX Plus 的高危内存安全漏洞群，安全圈称之为 **NGINX2Root**。

这批公告一共放出 5 个 CVE，波及 HTTP/2、HTTP/3（`CVE-2026-121810`）、DNS 解析器 `resolver`（`CVE-2026-123634`）以及邮件代理模块（`CVE-2026-113425`）。其中最核心的两枚 9.2 分高危洞，双双砸在现代网站几乎标配的 **HTTP/2 协议栈** 上。

## `CVE-2026-123007`：流控窗口退回引发的无符号整数下溢

先看那颗从 **2015 年 NGINX 1.9.5** 引入 HTTP/2 之初就埋下的定时炸弹——`CVE-2026-123007`。

按照 HTTP/2 协议标准（RFC 9113 第 6.9 节），连接级流量控制窗口存在硬顶上限 `NGX_HTTP_V2_MAX_WINDOW`，即 $2^{31} - 1$ 字节（约 2 GB）。NGINX 在连接结构体里用无符号整数 `h2c->send_window` 记录当前还剩多少可发送额度：往队列里塞响应数据时扣减额度，收到客户端发来的 `WINDOW_UPDATE` 帧时增加额度，并严格检查新额度不能超过上限。

逻辑看似天衣无缝，破口藏在 **“中途撤单退款”** 的边缘路径里：

1. 当客户端发来 `RST_STREAM` 取消一条仍有未发送响应数据排队的流时，清理函数 `ngx_http_v2_filter_cleanup()` 会把原本预扣掉的发送额度退回给连接：`h2c->send_window += window`。
2. 这笔退款却**没有核对退回后是否超出了上限** `NGX_HTTP_V2_MAX_WINDOW`。攻击者反复建立流、让响应排队再取消，就能把 `h2c->send_window` 悄悄顶破 $2^{31} - 1$。
3. 接下来，当 NGINX 校验后续进来的 `WINDOW_UPDATE` 帧时，灾难发生了：

```c title="src/http/v2/ngx_http_v2.c"
/* 当 h2c->send_window 已被异常退款顶破 NGX_HTTP_V2_MAX_WINDOW 后，
 * 下面这个无符号减法会发生整数下溢，回绕成一个极其庞大的正数，
 * 边界检查随之失效 */
if (window > NGX_HTTP_V2_MAX_WINDOW - h2c->send_window) {
    return NGX_HTTP_V2_FLOW_CTRL_ERROR;
}
```

一旦状态机账本算崩，NGINX 在后续打包发送数据（尤其是 TLS 场景）时会算错内存拷贝长度，直接触发 **堆缓冲区越界读写**——轻则让 Worker 进程段错误崩溃（DoS），重则配合内存布局操纵走向未认证 RCE。

而看一眼官方在稳定版 `1.30.7` 与主线版 `1.31.9` 里给出的核心修复补丁，简短得令人发笑——只是在校验剩余窗口时，把排队待发送的字节数 `h2c->send_queued` 一并扣掉：

```diff title="src/http/v2/ngx_http_v2.c"
- if (window > NGX_HTTP_V2_MAX_WINDOW - h2c->send_window) {
+ if (window > NGX_HTTP_V2_MAX_WINDOW - h2c->send_window - h2c->send_queued) {
```

同批另一枚 9.2 分漏洞 **`CVE-2026-123633`** 同样发生在 HTTP/2 反向代理路径（影响 1.19.7 起）：当 Worker 连接槽位吃紧时，处于活跃代理状态的连接未能正确清除可复用标志，结果在请求尚未结束时就被提前关闭释放，留下又一处标准的 UAF。

> [!NOTE] 冷静看“NGINX2Root”这个名字
> 别被名字里的 `2Root` 带偏了节奏。`CVE-2026-123007` 与 `CVE-2026-123633` 要求服务器开启 HTTP/2，且单靠它们本身拿到的是低权限的 **NGINX Worker 进程** 执行权（实战稳定 RCE 往往还需绕过 ASLR）。安全研究之所以将其称作 `NGINX2Root`，是因为边缘网关一旦失守，攻击者通常会顺势串联本地内核提权或容器逃逸，把 Worker 权限一路抬到宿主机 `root`——正如我在 [从 Morris 到 Log4Shell：互联网安全四十年攻防简史](/posts/study/260920-internet-vulnerability-malware-history/) 末尾提到的，现代高危入侵早已是 **Exploit Chain（漏洞利用链）** 的天下。

此外，这次修复还暴露出一个极易被忽视的运维暗坑：很多管理员升级完 NGINX 二进制后习惯敲一句 `nginx -s reload` 平滑重载，但在存在长连接或异常状态下，老版本 Worker 未必立刻退出内存；面对这种内存破坏级漏洞，**完整 `restart`**（或在无法立刻升级时先关闭 `http2` 临时退回 HTTP/1.1）才算真正止血。

---

# 不再能用老眼光看待的 CVE

拆完技术细节，再回头直面开头那个反问：**“CVE 月月有，为什么这一轮不能照常划走？”**

把 PHP2Shell 与 NGINX2Root 并排摆在桌面上，有三个结构性变化，正在把过去十年的安全常识连根拔起。

## 1.“复杂度护城河”正在被 AI 抹平

过去十年，PHP 和 NGINX 的源码每天都在阳光下接受全球最顶尖安全研究员的审视，为什么 `longjmp()` 跨请求残留藏了十年、HTTP/2 取消流退款下溢藏了十一年，偏偏在 **2026 年秋天短短四周内先后被掀翻**？

答案写在两起事件的致谢名单里：**PHP2Shell** 由 Wiz、Calif、OpenAI 与 Google 等团队借助前沿 AI 模型协作挖掘发现（OpenAI 甚至专门发表了题为 _Patch the Planet_ 的文章，讨论 AI 代理密集挖出高危洞后的全球协同修补难题）；**NGINX2Root** 同样由 Wiz Atlas 等融合了大模型的 AI 代码审计框架在核心基础设施中扫出。

传统人工审计和模糊测试（Fuzzing）有一个天然瓶颈：面对跨越十几个函数、需要精准构造 OOM 异常跳转或多次 HTTP/2 流取消时序的**深层状态机漏洞**，人类精力有限，Fuzzing 也极难碰巧撞出完整前置条件。过去大家潜意识里依赖的“代码太复杂、攻击链太绕，没人有工夫啃”这道隐形护城河，正在被 7×24 小时不知疲倦追踪跨函数数据流的 AI 审计代理批量踏平。

## 2.挨打的不是边角插件，而是整条 Web 主干道

如果把视角再拉高半格，把 10 月 21 日与 PHP2Shell 同日引爆的 **HTTP2Shell（`CVE-2026-111497`）**——Google Brotli 压缩解压库的越界写（波及 Node.js、Python、.NET、Envoy、curl 等几乎所有现代网络栈）——一起画进架构图，你会发现 2026 年秋天失守的不是某个边角组件，而是**一个 HTTP 请求从公网进门到返回响应的整条中轴线**：

```mermaid
flowchart LR
    U["公网未认证 HTTP/2 请求"]
    N["边缘反向代理：NGINX<br/>NGINX2Root (CVE-2026-123007 / 123633)<br/>HTTP/2 流控下溢 & 代理连接 UAF"]
    B["网络传输 / 解压层：Brotli<br/>HTTP2Shell (CVE-2026-111497)<br/>压缩流越界写 (Node.js / .NET / Envoy)"]
    P["服务端运行时：PHP 引擎<br/>PHP2Shell (CVE-2026-109618 / 109619)<br/>OOM longjmp & 上传进度 UAF"]
    App["你的业务代码与身份鉴权<br/>(尚未轮到执行)"]

    U --> N --> B --> P --> App
```

当一个请求连你写的业务代码大门都还没摸到，脚下踩过的反向代理、压缩库、语言运行时已经接连爆出 9.2 分内存破坏时，“CVE 月月有”就不再是背景噪音，而是整座建筑的地基正在同时经受压力测试。

## 3.崩溃的不只是代码，还有“按月打补丁”的旧节拍

以往运维对月度 CVE 保持淡定，底气来自一条稳定的时间差：厂商发公告后，攻击者逆向补丁、写稳定利用链、做成自动化扫描器，往往需要数周，刚好给企业留出“测试环境验证 → 月底维护窗升级”的从容节奏。

AI 既加速了找洞，也同样压缩了漏洞武器化与自动化利用的周期。PHP2Shell 从 10 月 20 日细节外泄到全网大规模自动化扫描，缓冲时间从“周”坍缩成了 **“小时”**。一边是微软单月 1,400+ CVE 带来的补丁洪流，一边是核心运行时小时级的在野利用竞赛——继续拿五年前的月度修补节拍应对 2026 年的攻防速度，大概率会在补丁还没推上生产之前就已经失守。

---

# 面对“漏洞通货膨胀”，光建立警惕心还不够

看清这些变化，倒也不必陷入另一种极端——每天盯着 CVE 推送提心吊胆。单靠人力追着每一个新编号跑，在 AI 挖洞时代注定跑不赢。

真正能让人重新找回底气的，是把防御重心从“祈祷底层组件别出洞”转向**默认纵深与快速止血**：

- **按暴露面分级，不再按 CVE 数量焦虑**：把最高优先级死死锁在直接暴露公网的边界入口（NGINX / 网关）、核心运行时（PHP / Node.js / JVM）与基础解析库上，内网隔离层按常规节奏滚动修复；
- **裁剪用不到的默认特性**：比如根本不做大文件上传进度条的站点，直接关闭 `session.upload_progress.enabled`；遇到类似 NGINX2Root 的紧急空窗期，提前准备好一套“一键降级关 `http2` + 完整重启 Worker”的应急剧本；
- **把 Worker 关进真笼子**：严格坚持非 root 运行、最小文件权限、只读根文件系统与容器/沙箱隔离——就算边缘进程某天真的被人拿下 RCE，也要让他的攻击链断在低权限 Worker 里，绝不让 `Worker RCE` 轻松演变成 `2Root`。

说到底，整数下溢、野指针、释放后重用都不是什么新花样，全写在几十年前的 C 语言教材里。只是过去没人有精力逐行翻旧账，现在 AI 有了。

---

# 参考资料

1. **Wiz Research** — [PHP2Shell: AI uncovers critical RCE vulnerabilities affecting 70% of the Internet](https://www.wiz.io/blog/php2shell-ai-uncovers-critical-rce-vulnerabilities-affecting-70-percent-of-the-internet)（2026-10）  
   详述 PHP2Shell（`CVE-2026-109618` 与 `CVE-2026-109619`）的 AI 辅助发现过程、OOM `longjmp()` 状态残留成因及跨请求 RCE 利用链。

2. **OpenAI** — [Patch the Planet: global response coordination as agents uncover critical vulnerabilities](https://openai.com/index/patch-the-planet-global-response-coordination-as-agents-uncover-critical-vulnerabilities/)（2026-10）  
   回顾前沿 AI 代理在大规模代码审计中发现 PHP 核心漏洞的协调披露流程，探讨 AI 时代全球漏洞响应节奏的转变。

3. **Akamai** — [Understanding PHP2Shell: Everything You Need to Know](https://www.akamai.com/blog/security/understanding-php2shell-everything-you-need-to-know)（2026-10）  
   剖析 `session.upload_progress` 默认前置解析机制、常驻 Worker UAF 触发路径以及单纯依赖 WAF 难以完全拦截的原因。

4. **Wiz Research** — [Unauthenticated Remote Code Execution in NGINX: CVE-2026-123633 and CVE-2026-123007](https://www.wiz.io/blog/nginx-http2-rce-vulnerabilities)（2026-11）  
   披露 NGINX HTTP/2 模块中流控窗口整数下溢与反向代理连接槽位 UAF 的技术分析、AI 审计发现背景与影响评估。

5. **F5 Security Advisory** — [K000164058: NGINX Security Notification Index](https://my.f5.com/manage/s/article/K000164058)（附 [K000163926: CVE-2026-123007](https://my.f5.com/manage/s/article/K000163926)，2026-11-18）  
   F5 官方于 2026 年 11 月 18 日发布的 NGINX 协调安全通告索引，列出受影响开源版（`1.9.5–1.31.8`）与修复版本（`1.30.7` / `1.31.9`）及禁用 HTTP/2 缓解方案。

6. **IETF** — [RFC 9113: HTTP/2](https://www.rfc-editor.org/info/rfc9113)  
   HTTP/2 协议正式规范，第 6.9 节定义了流控窗口最大值 $2^{31}-1$ 与超限返回 `FLOW_CONTROL_ERROR` 的强制约束。

7. **CISA** — [Known Exploited Vulnerabilities Catalog](https://www.cisa.gov/known-exploited-vulnerabilities-catalog)  
   美国网络安全和基础设施安全局已知在野利用漏洞目录，收录了 2026 年 10 月快速遭到自动化扫描与利用的 PHP2Shell 与 HTTP2Shell 等高危条目。
