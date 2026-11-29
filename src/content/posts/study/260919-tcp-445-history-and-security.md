---
title: 从文件共享到蠕虫风暴：TCP 445 端口的前世与今生
description: 445 端口？永恒之蓝？从 NetBIOS 与 SMB 的早期时代，到 Conficker、EternalBlue、WannaCry，再到现代 SMB 签名、加密与 NTLM 防护：回顾 TCP 445 端口二十余年的变迁。
published: 2026-09-19
tags: [网安, 漏洞]
category: 学习
---

<style>
/* =========================================================
 * 统一图片布局
 * 仅需按文章维护“宽幅图选择器”和“右浮竖图选择器”两组列表；
 * 其余参数与布局规则保持一致。
 * ========================================================= */

.custom-md {
  --post-photo-max-width: 38rem;
  --post-portrait-width: 14rem;
  --post-portrait-mobile-width: 18rem;
  --post-wide-max-height: 44rem;
  --post-grid-image-height: 26rem;
  --post-grid-gap: 1.25rem;
}

/* ---------- 默认：一般图片 ---------- */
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

/* ---------- 地图 / 宽幅大图：全宽展示 ---------- */
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/Office-Caldera-2002.webp"]),
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/WannaCry-initially-affected-countries.webp"]) {
  width: 100%;
  clear: both;
}

.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/Office-Caldera-2002.webp"]) > figure,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/WannaCry-initially-affected-countries.webp"]) > figure {
  width: 100%;
  max-width: none;
}

.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/Office-Caldera-2002.webp"]) img,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/WannaCry-initially-affected-countries.webp"]) img {
  width: 100%;
  max-width: 100%;
  max-height: var(--post-wide-max-height);
  object-fit: contain;
}

/* ---------- [grid]：仅用于直接相关的两张图片 ---------- */
.custom-md .image-grid {
  display: grid !important;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--post-grid-gap);
  align-items: start;
  width: 100%;
  clear: both;
  margin: 1.5rem 0;
}

.custom-md .image-grid > center {
  display: block;
  float: none !important;
  width: 100% !important;
  min-width: 0;
  margin: 0 !important;
}

.custom-md .image-grid > center > figure {
  width: 100%;
  max-width: none;
  margin: 0;
}

.custom-md .image-grid > center > figure > img {
  display: block;
  width: 100%;
  height: var(--post-grid-image-height);
  max-width: 100%;
  margin: 0 auto;
  object-fit: contain;
}

.custom-md .image-grid > center > figure > figcaption {
  margin-top: 0.5rem;
  font-size: 0.85rem;
  line-height: 1.5;
}

/* ---------- 清除浮动 ---------- */
.custom-md blockquote,
.custom-md h1,
.custom-md h2,
.custom-md h3,
.custom-md hr,
.custom-md .image-grid {
  clear: both;
}

/* ---------- 移动端：全部回归保守单列 ---------- */
@media (max-width: 640px) {
  .custom-md center > figure {
    width: 100%;
    max-width: 100%;
    margin: 1.25rem auto;
  }

  .custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/Office-Caldera-2002.webp"]) img,
  .custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/WannaCry-initially-affected-countries.webp"]) img {
    width: 100%;
    height: auto;
    max-height: none;
  }

  .custom-md .image-grid {
    grid-template-columns: 1fr;
    gap: 1rem;
  }

  .custom-md .image-grid > center > figure > img {
    width: 100%;
    height: auto;
    max-height: 30rem;
  }
}
</style>

新买一台带公网 IP 的云服务器，上架不到十分钟，敲开防火墙拦截日志，排在最前头反复敲门的总有两个熟面孔：一个是试图爆破 SSH 的 22，另一个就是锲而不舍的 **TCP 445**。

在中文互联网的安全语境里，445 几乎成了“高危”的代名词。但凡提上一嘴，紧跟着弹出来的多半是“永恒之蓝”“勒索病毒”“千万别开公网”一连串警报。听得多了，不少人自然觉得：**445 端口本身就是个安全漏洞。**

可端口说到底只是个门牌号，真正决定祸福的，是住在这扇门后面的服务。TCP 445 背后站着 Windows 网络体系里最核心的基础协议之一——**SMB（Server Message Block）**，以及搭它顺风车的一整套文件共享、命名管道、RPC 远程管理与身份认证机制。从上世纪末办公室局域网里方便同事互传文件的共享目录，到 2008 年横扫内网的 Conficker，再到 2017 年让全球医院停诊、让航运巨头马士基全球港口停摆的 WannaCry 与 NotPetya，直至今天微软推出 **SMB over QUIC** 让 SMB 真正走出 445 端口——这串数字见证了二十多年来网络安全最剧烈的一次观念反转：从“局域网里都是自己人，默认放行”，退守到今天的“每次连接都必须先亮明身份”。

> [!NOTE]
> 本文仅讨论 TCP 445 与 SMB 的历史演变、安全机制与防御思路，不涉及任何漏洞利用代码、攻击载荷或入侵操作步骤。

---

# 甩掉 NetBIOS 的那一年：一扇为“熟人办公室”设计的门

在 Windows 资源管理器里输入 `\\192.168.1.10\share`，回车打开局域网另一台电脑的共享目录——背后干活的就是 **SMB 协议**。在微软的办公生态里，它一边管着共享文件夹和网络打印机，一边承接了大量域环境通信与远程管理任务。

不过，SMB 并不是打娘胎里就挂在 445 上的。早期的 Windows 局域网高度依赖 **NetBIOS over TCP/IP（NetBT）**，SMB 得借着 NetBIOS 会话服务才能收发数据，所以老派网管闭着眼睛也能背出下面这一排端口：

| 端口 | 协议 / 服务 | 主要用途 |
| --- | --- | --- |
| UDP 137 | NetBIOS Name Service | 局域网主机名称解析 |
| UDP 138 | NetBIOS Datagram Service | 无连接的数据报广播与通信 |
| TCP 139 | NetBIOS Session Service | 建立会话并承载早期 SMB 通信 |
| TCP 445 | Direct-hosted SMB | 脱离 NetBIOS，让 SMB 直接运行在 TCP 之上 |

到了 Windows 2000 时代，微软做了次干脆利落的减法——推行 **Direct-hosted SMB**，甩掉 NetBIOS 这层历史中介，让 SMB 直接坐上 TCP 445。从网络架构看，这是一次漂亮的瘦身；可从攻击面的角度看，TCP 445 也从此成了 Windows 系统里含金量最高、最敏感的一扇大门。

![2002 年一间软件公司办公室场景，右侧笔记本正在运行 Windows 2000 安装界面](https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/Office-Caldera-2002.webp)

很多人对 SMB 的印象只停留在“局域网传文件”，其实这扇门后面远不止共享目录。Windows 允许 SMB 承载 **命名管道（Named Pipe）**，而系统里相当一部分 **RPC（远程过程调用）** 与远程管理服务正是架在命名管道之上的：

```mermaid
flowchart LR
    P["TCP 445"] --> SMB["SMB 协议"]
    SMB --> F["文件与打印机共享"]
    SMB --> IPC["IPC$ 进程间通信"]
    SMB --> AUTH["身份认证（NTLM / Kerberos）"]
    SMB --> PIPE["Named Pipe（命名管道）"]
    PIPE --> RPC["Windows RPC 与远程管理服务"]
```

看懂了这张关系图，就能明白为什么历史上许多明明属于“RPC 服务”或“Server Service”的致命漏洞，最后全都会算到 139 和 445 头上——它们走的是同一条进门通道。

更深层的伏笔埋在时代基因里。SMB 诞生于 20 世纪 80 至 90 年代的企业局域网，那时候的头等大事是“怎么让同一栋写字楼里的电脑顺顺当当连在一起”，兼容性排第一，内网默认被当成安全区。等后来互联网把亿万陌生设备连成汪洋、企业边界变得四处漏风时，这套带着“熟人互信”基因的老协议，注定要迎来残酷的清算。

---

# 2008 年的警钟：不点鼠标，整片内网照样失守

2008 年 10 月 23 日，微软罕见地在常规补丁日之外发布紧急安全公告 **MS08-067**，修补 Windows Server Service 中的一个远程代码执行漏洞——**CVE-2008-4250**。问题出在系统解析特制 RPC 请求时的内存边界校验上：在 Windows 2000、Windows XP 和 Windows Server 2003 上，攻击者**不需要任何账号密码**，只要网络能摸到目标机器的对应服务，发去一包特制数据，就能触发内存破坏并直接接管机器。

微软在公告里少见地发出了高危预警：这个漏洞极有可能被做成网络蠕虫。仅仅一个月后，**Conficker（飞客）** 便让预警成真。

早期的电脑病毒多半得诱骗用户双击陌生邮件附件或盗版软件，Conficker 却把 MS08-067 装进了自动扫描引擎。只要内网里有一台没打补丁的电脑中招，它就会像沿着写字楼走廊逐间撬锁的机器，自动探测同网段和可达网络里的所有 Windows 主机——全程不需要任何人碰一下鼠标，几分钟内就能把整片局域网掀翻。得手之后，它还会主动关掉系统安全服务，将全球数以百万计的感染主机收编成庞大的僵尸网络。

Conficker 给全行业上了一堂昂贵的启蒙课：一旦局域网基础服务出现无需认证、可自动扩散的漏洞，只要边缘破开一个小口子，整片内网就会迅速沦陷。也就是从这几年起，运营商开始在骨干网大面积封禁 139 与 445 端口，“千万别把 445 露在公网上”正式写进了运维保命手册。

![企业机房机柜中的 19 英寸以太网交换机与配线架](https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/Ethernet-switches-patch-panel.webp)

微软自己也清楚老协议已经扛不住新时代的攻击，早在 Windows Vista 时期就推出了全新设计的 SMB 2.0，此后一路迭代到 SMB 3.0、3.02 和 3.1.1。可现实很骨感——工厂车间的老工控机、办公室服役多年的网络打印机、医院和银行里没人敢动的旧业务服务器，全离不了最古老的 **SMBv1**。为了兼容，这块协议繁杂、缺乏现代安全机制的旧木板在 Windows 里默认保留了十几年，一直拖到 2017 年彻底引爆。

---

# 2017 年：从 10 美元刹停 WannaCry，到马士基全球停摆

如果说 2008 年的 Conficker 让网管记住了 445，那么 2017 年接连砸下的两记重锤，则让这个端口号彻底出圈，成了连普通网民都听过的“高危符号”。

## MS17-010、影子经纪人与 WannaCry

故事的真正起点并不是病毒爆发那天，而是两个月前的补丁日。**2017 年 3 月 14 日**，微软发布安全公告 **MS17-010**，集中修补了 Windows SMB Server 中的多处高危缺陷，其中最致命的 **CVE-2017-0144** 允许攻击者向 SMBv1 服务发送特制数据包，无需身份认证即可远程执行代码。

聊到这里，有必要把网上最常搅在一起的四个名词拆干净：

> [!NOTE]
> **“445 端口存在永恒之蓝漏洞”并不是严谨说法**
> - **TCP 445** 只是传输层端口；
> - **SMB** 是运行其上的协议（真正出事的是老旧的 **SMBv1** 实现）；
> - **MS17-010** 是微软针对这组 SMBv1 漏洞发布的安全补丁公告；
> - **EternalBlue（永恒之蓝）** 则是针对其中漏洞（主要对应 CVE-2017-0144）编写的**攻击利用工具**。
>
> 因为它攻击的是协议实现本身，而不是猜密码，所以再复杂的管理员口令也拦不住它，真正能兜底的只有打补丁或彻底停用 SMBv1。

补丁放出一个月后，局势陡然失控。2017 年 4 月，名为 **Shadow Brokers（影子经纪人）** 的神秘组织在公网上甩出了一批高级网络武器，赫然包含 **EternalBlue**、**EternalRomance**、**EternalChampion** 和 **EternalSynergy** 等直指 Windows SMB 的利器。原本锁在极少数人手里的高级攻击工具一夜之间沦为全网可得的现成弹药，而此时全球仍有数不清的医院、高校、加油站和企业电脑压根没装上 MS17-010。

2017 年 5 月 12 日，**WannaCry（想哭）** 准时引爆。

它真正让人胆寒的地方，是把两种原本各干各的恶意能力焊成了一体：**网络蠕虫的自动横扫 + 勒索软件的文件加密**。过去勒索软件多半靠钓鱼邮件蹲守一个粗心的点击，波及面有限；WannaCry 踩着 EternalBlue，只要内网里溜进一台感染主机，就能顺着 445 自动扫描、破门、加密，短短几小时内让英国国民医疗服务体系（NHS）的大批医院被迫取消手术、德国铁路车站的发车大屏和国内无数高校实验室电脑集体弹出刺眼的红色勒索窗口。

![2017 年 5 月 12 日 WannaCry 爆发最初数小时波及国家分布图](https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/WannaCry-initially-affected-countries.webp)

事后复盘，最讽刺的是那道将近两个月的时间差——3 月 14 日补丁早已发布，5 月 12 日灾难照样席卷全球。WannaCry 刻下了一条冷冰冰的行业铁律：**补丁发布了，离风险消失还差得远。**

![2017 年 5 月慕尼黑中央火车站受 WannaCry 攻击停运并停留在启动界面的德国铁路售票机](https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/WannaCry-Munich-DB-ticket-machine.webp)

而这场险些继续吞噬全网的灾难，最后踩下刹车的方式也极富戏剧性：22 岁的英国安全研究员 **Marcus Hutchins**（网名 MalwareTech）在逆向病毒样本时，发现程序每次启动加密前都会先尝试连接一个手滚键盘般的未注册域名（`iuqerfsodp9ifjaposdfjhgosurijfaewrwergwea.com`）。他随手花十几美元把这串怪异域名注册了下来，意外激活了全球范围的“急停开关（Kill Switch）”，硬生生遏制住了第一波失控的蔓延。

事后推测，这串域名很可能是作者留来对抗安全沙箱的检测逻辑——连不上才继续搞破坏，连上了就立刻停手。

## NotPetya：补丁打齐了，凭什么照样团灭？

还没等企业界从 WannaCry 的惊魂里缓过劲来，仅仅一个多月后，2017 年 6 月底，**NotPetya** 紧接着袭来。

它套着勒索软件的界面，骨子里却是一款以彻底破坏数据为目的的恶意程序。更让防守方脊背发凉的是，NotPetya 压根不把鸡蛋全押在 SMBv1 漏洞上：它一边带着 EternalBlue 和 EternalRomance 专打没补洞的机器，一边又把窃取内网凭据的工具装进包里——哪怕目标机器已经打齐了 MS17-010，它照样能拿偷来的管理员账号，走 **SMB + PsExec / WMIC** 这些原本完全合法的 Windows 远程管理通道继续横推：

```mermaid
flowchart TD
    A["进入内网某台主机"] --> B{"目标是否存在 SMBv1 漏洞？"}
    B -- "是（未打 MS17-010）" --> C["利用 EternalBlue / EternalRomance 远程执行"]
    B -- "否（已打补丁）" --> D{"是否窃取到有效管理员凭据？"}
    D -- "是" --> E["借助 SMB 与 PsExec / WMIC 合法管理工具横向移动"]
    D -- "否" --> F["跳过或转向其他主机"]
    C --> G["感染新主机并继续扩散"]
    E --> G
```

全球最大的集装箱航运巨头 **马士基（Maersk）** 成了这场灾难最惨痛的见证者。据《连线》（*Wired*）事后详尽调查，NotPetya 从乌克兰一间办公室的一台财务软件电脑切入，顺着跨国企业内网短短几分钟就击穿了马士基遍布全球的 IT 系统——76 个港口码头的吊机停摆，港口外货车排起数公里长队，近 4.9 万台笔记本电脑与数千台服务器化为砖头，连维护全公司身份认证体系的 150 台 Active Directory 域控制器也几乎全军覆没。

![马士基（Maersk）蓝色集装箱与港口作业现场](https://img.nightbugclub.cn/posts/study/260919-tcp-445-history-and-security/Maersk-container-terminal.webp)

把这家航运巨头从彻底停摆边沿拉回来的，竟是一场巧合：攻击爆发那几分钟里，马士基位于西非**加纳**分部的一台域控制器刚好因为当地停电离线，阴差阳错成了全世界唯一幸存的完整备份。工程师最后硬是派人提着硬盘跨国接力飞回伦敦，才把整套网络身份底座重新搭了起来。

NotPetya 彻底砸碎了“打齐补丁就高枕无忧”的幻想。只要内网里哪怕有一台机器漏出高权限凭据，合法的 445 管理通道就会瞬间变成攻击者最顺手的跳板。从这一年起，围绕 445 的防御被迫从“见洞补洞”全面转向凭据治理、最小权限与内网分段隔离。

---

# 关掉 SMBv1 就高枕无忧了吗？

2017 年的账单实在太沉重，微软终于痛下决心把 SMBv1 请出了现代 Windows 的默认安装列表，全面转向 SMB 2 / SMB 3。可如果你觉得关掉 SMBv1 就彻底太平了，现实很快又给所有人泼了一盆冷水。

## SMBGhost：新协议照样会撞墙

2020 年 3 月，Windows 10 与 Windows Server 里的 SMB 3.1.1 爆出严重远程代码执行漏洞 **CVE-2020-0796**，圈内称作 **SMBGhost**。毛病出在新加入的 SMBv3 压缩功能处理特制数据包时的整数溢出上。好在这次补丁响应快、公网 445 也早已普遍被封，没有重演 WannaCry 的惨剧；但它足够提醒所有人：**换上新协议能甩掉旧包袱，却永远买不到“绝对安全”的免死金牌。**

## 今天的攻击重心：从“打穿协议”转向“借用身份”

把视线拉回今天。在一个正常打补丁的现代 Windows 网络里，靠一包特制数据直接打穿 SMB 实现的戏码已经少了很多；现实中围绕 445 的高频风险，早已转向认证机制、配置疏漏与权限滥用——弱口令、过于宽泛的共享权限、匿名或 Guest 访问、未启用 SMB 签名、老旧第三方 NAS 或 Samba 实现漏洞，以及内网攻防里长盛不衰的 **NTLM Relay（NTLM 中继）**。

与 EternalBlue 这类内存破坏漏洞不同，NTLM Relay 不攻破代码，而是直接瞄准正在发生的身份认证过程：

```mermaid
flowchart LR
    C["客户端 A"] -- "1. 发起 NTLM 认证请求" --> M["中间人 / 攻击者"]
    M -- "2. 原样转发认证消息（Relay）" --> S["目标服务器 B（SMB 服务）"]
    S -- "3. 返回 Challenge" --> M
    M -- "4. 转交 Challenge" --> C
    C -- "5. 计算合法 Response" --> M
    M -- "6. 以客户端 A 的身份通过认证" --> S
```

整个过程中，攻击者甚至不需要猜出用户的明文密码，就能把受害者的认证过程“借花献佛”转交给另一台没开签名校验的 SMB 服务器，借此执行命令或拉取敏感数据。

## 给 445 穿上铠甲：签名、加密与认证收紧

为了把这些口子逐一焊死，今天跑在 445 上的现代 Windows SMB 早就脱胎换骨了。最核心的两道护甲分工明确：

- **SMB Signing（SMB 签名）**：用会话密钥给每条 SMB 消息附带校验签名，守住的是**完整性与真实性**。一旦有人半路改包或者搞 NTLM 中继，签名校验立刻翻脸拒收。
- **SMB Encryption（SMB 加密）**：直接对传输内容加密，守住的是**机密性**，让抓包窃听者只能看到一团密文。

除此之外，新版 Windows 还在持续抬高默认基线：逐步默认要求 SMB 签名、优先用 Kerberos 替代年迈的 NTLM、提供强制阻断 NTLM 的策略（NTLM Blocking），以及专门按住弱口令爆破的 **SMB 身份认证速率限制器（SMB Authentication Rate Limiter）**。门牌号还是 445，门后站着的安保体系已经彻底换代。

---

# 走出 445：公网隔离、日志噪音与 SMB over QUIC

看到这里，你可能还会冒出三个最贴近日常运维的问题：武装到牙齿的现代 SMB 能放上公网吗？日志里满屏 445 扫描要不要慌？如果我偏偏需要跨公网访问文件共享，又该怎么办？

## 武装到牙齿的 SMB，能直接放上公网吗？

答案依然干脆：**没必要承担的攻击面，就不要去承担。**

即便系统补丁全齐、签名加密拉满，只要把 445 直接敞在公网上，全互联网的自动化扫描器、指纹探测、弱口令爆破、配置误操作乃至明天才曝光的新 0day，都会第一时间找上门。对绝大多数个人和企业服务器而言，根本不存在“必须让全世界任意 IP 直连 SMB”的理由。需要远程访问内网共享文件时，最稳妥的做法是把 445 严严实实藏在加密隧道或私有组网后面：

```mermaid
flowchart LR
    U["你的终端设备"] --> VPN["加密隧道（VPN / WireGuard / Tailscale）"]
    VPN --> LAN["受控内部网络"]
    LAN --> SMB["目标主机 TCP 445 / SMB"]
```

## 看到日志里满屏 445 扫描，意味着什么？

打开云服务器防火墙日志，看见一堆陌生 IP 昼夜不停地戳 445，刚上手运维的人很容易心头一紧：“是不是有人盯上我了？”

大可不必紧张。公网上每分每秒都有无数自动化扫描器像顺着整条街挨个拧门把手的路人，把 `22`、`23`、`80`、`443`、`445`、`3389`、`6379`、`27017` 等热门端口轮番戳一遍，碰运气找那些还没打补丁的老机器、误开公网的 NAS 或弱口令共享。面对这类日志，把三件事分清即可：
1. **445 被扫描**，只是互联网常态噪音，不等于有人在拿永恒之蓝定向打你；
2. **445 被扫描**，不等于攻击已经成功；
3. **445 被扫描**，甚至不等于你的机器开了 445——只要云安全组和系统防火墙拦死了，请求在门口就会被直接丢掉。

## 真正的新篇章：SMB over QUIC

有趣的是，既然全球运营商骨干网和企业边界防火墙早已把 TCP 445 封得密不透风，微软干脆另起炉灶——在 Windows 11、Windows Server 2022 Azure Edition 以及 Windows Server 2025 全版本里正式推出了 **SMB over QUIC**。

它的思路非常干脆：**彻底绕开 TCP 445，把 SMB 3.1.1 塞进基于 UDP 443 的 QUIC 传输通道里。** 所有 SMB 流量外层都包裹着强制的 **TLS 1.3** 加密与数字证书校验，外加客户端证书黑白名单访问控制和 KDC Proxy 支持（允许远程客户端通过 Kerberos 认证，而不必退回老旧的 NTLM），连移动办公切换 Wi-Fi 和蜂窝网络时都能无缝不断连。对网络管理员而言，这相当于自带了一层“SMB 专属 VPN”——公网边界依然把入站 TCP 445 死死关在门外，远程员工却能安全地经由 UDP 443 直连企业边缘文件服务器。

二十多年前，SMB 为了甩掉 NetBIOS 搬进了 TCP 445；二十多年后，它终于开始收拾行李，准备走出这个背负了太多历史骂名的老门牌号。

---

# 从“默认放行”到“先亮身份”：二十年砸出的四条底线

把 TCP 445 这二十多年的起落放进一张时间表，能清晰看见整个行业对“信任”的理解是如何被一场场事故推着改写的：

| 时期 | 标志节点 | 关键变化与历史教训 |
| --- | --- | --- |
| 1990s—2000 | NetBIOS（139）→ Direct-hosted SMB（445） | SMB 脱离 NetBIOS 直挂 TCP 445，兼载命名管道与 RPC；沿袭局域网默认互信基因 |
| 2008 | MS08-067（CVE-2008-4250）与 Conficker | 无需认证、无需用户点击的网络蠕虫席卷内网，139 / 445 开始被边界与运营商严防 |
| 2006—2015 | SMB 2.0 → SMB 3.1.1 持续迭代 | 协议逐步现代化的同时，SMBv1 因兼容需求仍被大量默认保留 |
| 2017.03—05 | MS17-010、Shadow Brokers 与 WannaCry | 补丁发布两月后仍引爆全球“蠕虫 + 勒索”灾难；证明补丁落地远比发布更难 |
| 2017.06 | NotPetya | 组合利用 SMB 漏洞与窃取凭据走合法管理工具横扫企业内网（如马士基）；打破“打补丁即安全”幻想 |
| 2020 | SMBGhost（CVE-2020-0796） | SMB 3.1.1 压缩功能曝高危漏洞；提醒人们淘汰 SMBv1 后仍需纵深防御 |
| 2021 至今 | 签名/加密默认强化与 SMB over QUIC | 风险重心转向 NTLM 中继与凭据滥用；SMB 开始借 UDP 443 + TLS 1.3 真正走出 445 |

读完这段历史，如果只记住一句“445 很危险，关掉它”，反而错过了最值钱的部分。二十多年的惨痛学费，最终凝结成了四条放之现代运维皆准的底线：

- **补丁必须真正落地，而不是停留在公告里。** WannaCry 证明，决定生死的是终端更新率，不是补丁发布日期。
- **内网从来不是天然安全区。** Conficker、WannaCry 与 NotPetya 走的都是同一套剧本——从边缘撕开一个缺口，再靠内部互通横扫全场。
- **复杂密码和系统补丁谁也替代不了谁。** 密码再长也挡不住无需认证的协议漏洞，补丁打得再全也防不住泄露的管理员凭据和宽松共享权限。
- **减少暴露面本身就是最划算的防御。** 不需要的服务趁早关停，需要跨公网使用的服务放进 VPN、私有组网或 SMB over QUIC 这样的强制加密隧道里，远比裸奔在公网上再叠十层规则靠谱得多。

说到底，TCP 445 从来没有突然“变成一个坏端口”。真正翻天覆地的，是我们所处的网络世界，以及工程师对网络信任的底线：**能不暴露就不暴露，能隔离就不直连，每一次连接都必须先亮明身份。**

---

# 参考资料

## 一、写作参考资料

1. **Microsoft Security Bulletin MS08-067 — Vulnerability in Server Service Could Allow Remote Code Execution**  
   微软于 2008 年 10 月发布的紧急安全公告，详述了 Windows Server Service（CVE-2008-4250）的内存边界缺陷、受影响系统范围与蠕虫化预警。  
   [Microsoft Learn：MS08-067 安全公告](https://learn.microsoft.com/en-us/security-updates/securitybulletins/2008/ms08-067)

2. **Microsoft Security Bulletin MS17-010 — Security Update for Microsoft Windows SMB Server**  
   2017 年 3 月 14 日微软针对 SMBv1 高危漏洞群（含 CVE-2017-0144）发布的原始补丁公告与影响说明。  
   [Microsoft Learn：MS17-010 安全公告](https://learn.microsoft.com/en-us/security-updates/securitybulletins/2017/ms17-010)

3. **Microsoft Security Blog — WannaCrypt ransomware worm targets out-of-date systems**  
   WannaCry 爆发当日微软安全团队发布的技术剖析，梳理了勒索加密与 SMB 蠕虫自动扫描结合的传播路径。  
   [Microsoft Security Blog：WannaCrypt 分析](https://www.microsoft.com/en-us/security/blog/2017/05/12/wannacrypt-ransomware-worm-targets-out-of-date-systems/)

4. **Microsoft Security Blog — New ransomware, old techniques: Petya adds worm capabilities**  
   记录了 NotPetya 如何同时借助 SMB 漏洞、内网凭据窃取及 PsExec / WMIC 等合法管理工具横向扩散。  
   [Microsoft Security Blog：NotPetya 分析](https://www.microsoft.com/en-us/security/blog/2017/06/27/new-ransomware-old-techniques-Petya-adds-worm-capabilities/)

5. **Andy Greenberg — *The Untold Story of NotPetya, the Most Devastating Cyberattack in History*（Wired, 2018）**  
   《连线》深度调查报道，还原了 NotPetya 击穿马士基（Maersk）全球 76 个港口、4.9 万台终端与 150 台域控制器，以及加纳分部断电域控挽救全局的始末。  
   [Wired：NotPetya 深度调查](https://www.wired.com/story/notpetya-cyberattack-ukraine-russia-code-crashed-the-world/)

6. **Microsoft Learn — SMB security hardening in Windows Server and Windows Client**  
   官方 SMB 加固文档，涵盖淘汰 SMBv1、启用加密传输以及边界端口访问控制等现代部署建议。  
   [Microsoft Learn：SMB 安全加固指南](https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-security-hardening)

7. **Microsoft Learn — Control SMB signing behavior**  
   详解 SMB Signing 的完整性校验逻辑，以及它如何阻断中间人篡改与 NTLM 中继攻击。  
   [Microsoft Learn：控制 SMB 签名行为](https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-signing)

8. **Microsoft Learn — SMB Security Enhancements**  
   汇总新版 Windows 在 SMB 上的默认安全基线升级，包括强制签名趋势、NTLM Blocking 策略与身份认证速率限制器。  
   [Microsoft Learn：SMB 安全增强特性](https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-security)

9. **Microsoft Learn — SMB over QUIC**  
   介绍 SMB 3.1.1 迁移至 UDP 443 与 TLS 1.3 加密隧道的设计思路，以及客户端证书访问控制和 KDC Proxy 等跨公网机制。  
   [Microsoft Learn：SMB over QUIC 官方文档](https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-over-quic)

## 二、文中配图来源

1. **2002 年一间软件公司办公室场景，右侧笔记本正在运行 Windows 2000 安装界面**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Interior_of_a_Caldera_International_office_Murray_Hill_NJ_June_2002.jpg)。摄影者 Jonathan Schilling；以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 协议授权。

2. **企业机房机柜中的 19 英寸以太网交换机与配线架**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:19-inch_rackmount_Ethernet_switches_and_patch_panels.jpg)。摄影者 Dsimic；以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 协议授权。

3. **2017 年 5 月 12 日 WannaCry 爆发最初数小时波及国家分布图**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Countries_initially_affected_in_WannaCry_ransomware_attack.png)。作者 User:Roke；以 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 协议授权。

4. **2017 年 5 月慕尼黑中央火车站受 WannaCry 攻击停运并停留在启动界面的德国铁路售票机**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:2017-05-14_M%C3%BCnchen,_DB_Automat_WannaCry_Hbf_%28freddy2001%29.jpg)。摄影者 User:Freddy2001；以 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 协议授权。

5. **马士基（Maersk）蓝色集装箱与港口作业现场**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:A_container_dressed_in_blue_%289123909989%29.jpg)。作者 Maersk Line；以 [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) 协议授权。
