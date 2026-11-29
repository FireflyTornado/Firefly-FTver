---
title: 密码学：从“加密”与“解密”说开去
description: 最好用的加密就是公开？从最基础的加密与解密讲起，逐步理解对称加密、非对称加密、哈希、数字签名等等，以及现代密码学的原理真正要解决的问题。
published: 2026-09-21
tags: [网安, 加密, 签名]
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
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Bletchley-Park-Bombe.webp"]),
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Elliptic-curve-lines.svg"]),
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Digital-Signature-diagram.svg"]) {
  width: 100%;
  clear: both;
}

.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Bletchley-Park-Bombe.webp"]) > figure,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Elliptic-curve-lines.svg"]) > figure,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Digital-Signature-diagram.svg"]) > figure {
  width: 100%;
  max-width: none;
}

.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Bletchley-Park-Bombe.webp"]) img,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Elliptic-curve-lines.svg"]) img,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Digital-Signature-diagram.svg"]) img {
  width: 100%;
  max-width: 100%;
  max-height: var(--post-wide-max-height);
  object-fit: contain;
}

/* ---------- 单独出现的纵向人物肖像 / 竖图：桌面端右浮 ---------- */
/* 已经在 [grid] 中的图片不要加入这里。 */
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Enigma-Machine.webp"]),
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Auguste-Kerckhoffs.webp"]),
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/IBM-Quantum-System-One.webp"]) {
  float: right;
  width: min(34%, var(--post-portrait-width));
  margin: 0.35rem 0 1.15rem 1.5rem;
}

.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Enigma-Machine.webp"]) > figure,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Auguste-Kerckhoffs.webp"]) > figure,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/IBM-Quantum-System-One.webp"]) > figure {
  width: 100%;
  max-width: none;
  margin: 0;
}

.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Enigma-Machine.webp"]) img,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Auguste-Kerckhoffs.webp"]) img,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/IBM-Quantum-System-One.webp"]) img {
  width: 100%;
  max-width: 100%;
  max-height: 20rem;
  object-fit: contain;
}

.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Enigma-Machine.webp"]) figcaption,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Auguste-Kerckhoffs.webp"]) figcaption,
.custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/IBM-Quantum-System-One.webp"]) figcaption {
  font-size: 0.82rem;
  line-height: 1.45;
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

  .custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Enigma-Machine.webp"]),
  .custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Auguste-Kerckhoffs.webp"]),
  .custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/IBM-Quantum-System-One.webp"]) {
    float: none;
    width: min(100%, var(--post-portrait-mobile-width));
    margin: 1.25rem auto;
  }

  .custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Bletchley-Park-Bombe.webp"]) img,
  .custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Elliptic-curve-lines.svg"]) img,
  .custom-md center:has(> figure > img[src="https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Digital-Signature-diagram.svg"]) img {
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

打开一个带小锁图标的 HTTPS 网站、登录账号、SSH 连上服务器、核对系统镜像的 SHA-256，甚至只是解锁密码管理器——我们每天都在和密码学打交道，只是平时几乎感觉不到它的存在。

大多数人对密码学的第一印象都很直观：加密就是把人话变成乱码，解密就是把乱码还原成人话。这话没错，但只摸到了整座大厦的大门。现代密码学操心的麻烦远不止“别让旁人看懂”——数据在公网上跑了一圈有没有被偷偷改掉几个字节？对面自称银行服务器的机器是不是冒牌货？刚下的安装包真是原作者签发的吗？素未谋面的双方怎么在有人偷听的路上商量出一把共同钥匙？甚至于，未来的量子计算机一旦成真，今天这套防线还能撑多久？

顺着这些问题一路拆下去，你会发现，“加密”和“解密”只是现代密码学工具箱里的第一件工具。

---

# 把锁的图纸贴在门上，反而更安全

最基础的加解密只有三个角色：**明文（Plaintext）** 是原始可读的数据，**密文（Ciphertext）** 是加密后的结果，**密钥（Key）** 则是控制加解密行为的秘密参数。

人类最早想到的保密办法，几乎全是“把规矩藏起来”。古罗马流传下来的 **凯撒密码（Caesar Cipher）** 就是经典例子：把字母表里的每个字母统一错开固定位数（比如左移或右移 3 位），外人一眼看过去就是一串毫无意义的字母。

![凯撒密码左移 3 位字母映射示意图](https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Caesar-cipher-left-shift-of-3.svg)

这套玩法在今天毫无招架之力——英语字母拢共 26 个，攻击者把所有偏移量挨个试一遍（即**暴力破解，Brute Force**），一秒就能还原原文。可就算把规则设计得极其繁复，只要安全性压在“对手还没摸清我的加密步骤”上，整套防线就极其脆弱。

![二战时期德军使用的恩尼格玛（Enigma）机械密码机](https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Enigma-Machine.webp)

二战期间，德军对 **恩尼格玛（Enigma）密码机** 的机械复杂度自信满满，认为多组可更换转子加上接线板构成的庞大组合，就算盟军缴获机器也破不掉电文。结果布莱切利园的密码分析团队在波兰密码学家前期成果的基础上，抓住了德军的操作习惯、每日气象报文的固定格式，以及转子反射器本身的数学弱点（任意字母永远不会加密成自己），进而造出高速筛除无效转子组合的机电设备——图灵“炸弹机（Bombe）”，一步步撬开了看似铜墙铁壁的防线。

![英国布莱切利园复原展示的图灵“炸弹机（Bombe）”破译装置](https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Bletchley-Park-Bombe.webp)

这段历史从正反两面印证了 19 世纪荷兰密码学家奥古斯特·柯克霍夫（Auguste Kerckhoffs）在《军事密码学》中提出的 **Kerckhoffs 原则**：一个真正可靠的密码系统，哪怕算法规范、每一轮运算细节和协议步骤全部公开，只要密钥还在保密状态，系统就依然安全。

![提出 Kerckhoffs 原则的荷兰密码学家奥古斯特·柯克霍夫肖像](https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Auguste-Kerckhoffs.webp)

道理和买防盗门锁完全一样。一把好锁，绝不会指望“小偷没见过这把锁的内部结构图”；它追求的是就算小偷手里攥着完整设计图、门清每个弹子怎么联动，只要没拿到你的钥匙，照样打不开门。公开算法还有一个无可替代的好处：**把全世界最挑剔的密码学家和攻击者全都拉来当免费质检员。** AES、SHA-256、RSA 都是摊在阳光下的公开标准，扛住了几十年全球数学家与黑客轮番围攻仍稳如泰山，才换来今天的信任；反倒是个人私造的所谓“独家加密算法”，多半只是因为别人懒得花工夫去拆，看起来“暂时没出事”罢了。

所以，标题里那个看似反直觉的问题也有了答案：**不是“公开了就自动变安全”，而是真正过硬的算法压根不怕公开——全部秘密永远只应该压在密钥身上。**

> [!NOTE]
> “算法公开”指的是数学设计与协议标准接受公开审查，绝不意味着运行中的秘密材料可以公开。私钥、会话密钥、用户密码与随机数种子，任何时候都必须严密保管。

---

# 如何在众目睽睽之下，递出一把秘密钥匙？

一次普通的网页请求离开你的电脑后，要穿过家用路由器、运营商网络与公网上的许多跳节点，才能抵达目标服务器。如果全程明文裸奔，沿途任何能抓包的环节都能把账号、Cookie、API Token 和聊天内容看个精光。解决“不让旁观者看懂”，就是密码学的第一个目标——**机密性（Confidentiality）**。

## 对称加密：跑得飞快，但卡在“怎么交钥匙”

**对称加密（Symmetric Encryption）** 最干脆：上锁和开锁用同一把钥匙。

当下应用最广的代表是 **AES（Advanced Encryption Standard）**，常见规格有 AES-128、AES-192 和 AES-256（数字对应密钥位数）。AES 并不是把整份文件一口吞进某个超级公式，而是把数据按固定 **128 bit（16 字节）** 切块，排成 4×4 小方格，再反复做多轮洗牌：字节替换、行移位打乱位置、列混合扩散变化，每一轮都掺进由主密钥派生出的轮密钥。这样折腾下来，会产生密码学里最核心的两种效果——**混淆（Confusion）** 让密文和密钥之间的关系无从捉摸，**扩散（Diffusion）** 让明文里哪怕只改动一个字符，最终吐出的密文也会截然不同。

[grid] ![AES 加密轮函数中的字节替换（SubBytes）步骤示意图](https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/AES-SubBytes.svg) ![AES 加密轮函数中的行移位（ShiftRows）步骤示意图](https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/AES-ShiftRows.svg) [/grid]

对称加密最大的优势是**极快**，无论是 HTTPS 传输的大段网页正文、VPN 流量还是整块硬盘加密，底层扛大梁的几乎都是 AES 或 ChaCha20。但它卡在一个天生死穴上：**素未谋面的通信双方，怎么在有人围观的公网上，安全地把这把共同钥匙交给对方？** 直接明文发过去，半路被人抄走就前功尽弃了。

## 公钥与私钥：一把用来上锁，一把留着开门

为了破解密钥分发难题，**非对称加密（Asymmetric Encryption / 公钥密码学）** 把钥匙拆成了数学上紧密咬合的一对：**公钥（Public Key）** 可以大方贴在门口任人取用，**私钥（Private Key）** 则死死攥在自己手里。Bob 公开自己的公钥后，Alice 用它把消息锁好寄出去，全世界只有手里捏着对应私钥的 Bob 能解开——两人压根不需要提前秘密接头。

工程界最常打交道的两套公钥体系是 **RSA** 和 **ECC**：

- **RSA（1977 年由 Rivest、Shamir、Adleman 提出）**：依靠“把两个超大质数相乘（$n = p \times q$）极其轻松，但只给乘积 $n$ 反推回 $p$ 和 $q$ 难如登天”的数学不对称性。现代场景常用 2048、3072 或 4096 bit 密钥。不过直接拿裸 RSA 公式算明文并不安全，实战中必须叠加标准填充方案——加密用 **RSA-OAEP**，签名用 **RSA-PSS**。
- **ECC（椭圆曲线密码学）**：基于椭圆曲线上的标量乘法难题——给定公开起点 $G$ 和秘密整数 $k$，算出曲线点 $P = k \times G$ 很快；只看见 $G$ 和 $P$ 想倒推出 $k$（椭圆曲线离散对数问题），在合适参数下几乎算不出来。ECC 最迷人的地方在于**短小精悍**：256 bit ECC 的安全强度就大致对标 3072 bit RSA，传输省带宽、计算速度快，如今在 TLS 与 SSH 里越来越占主流。

![椭圆曲线几何运算与点加法直觉示意图](https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Elliptic-curve-lines.svg)

配置里经常冒出一堆带 `EC` 或 `25519` 的缩写，它们有着不同的分工：ECC 是一整类数学工具，落到具体场景里，**ECDH / X25519** 负责密钥协商，**ECDHE** 里的 `E`（Ephemeral）代表每次连接临时现算新密钥对、用来获得前向保密，而 **ECDSA / Ed25519** 则是专门干数字签名的。

## 混合加密：当着全世界的面“调出”同一份秘密

既然非对称这么神通广大，为什么不直接用它加密整张网页或整部电影？原因很现实：**太慢了**，计算开销比对称加密高出几个数量级。

因此现实协议普遍走 **混合加密（Hybrid Cryptosystem）** 路线：先请非对称密码学出场搞定身份认证和密钥协商，双方在本地算出同一把临时的对称会话密钥，随后大量业务正文全权交给 AES 或 ChaCha20 高速加密。

```mermaid
flowchart LR
    A["非对称密码学"] --> B["身份认证 + 密钥协商（如 ECDHE）"]
    B --> C["双方各自算出共享会话密钥"]
    C --> D["对称算法高速加密正文（AES / ChaCha20）"]
```

这一步里，**Diffie-Hellman 密钥交换** 堪称密码学史上最具巧思的发明之一：双方压根不在网上传输最终钥匙，而是各自藏好一份私密颜料，先跟公开底色混合后当众交换，收到对方的混合色后再掺进自己的私密颜料——最后两边竟然神奇地调出了完全相同的颜色，而全程盯着看的窃听者，面对混合色却无从把双方的秘密颜料分离出来。

![Diffie-Hellman 密钥交换“调色”原理经典示意图](https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Diffie-Hellman-Key-Exchange.svg)

把这个思路搬到椭圆曲线上就是 ECDH，每次连接都临时换新秘密颜料就是现代 TLS 标配的 ECDHE。

---

# 看不懂还不够：防篡改、验身份与“不存密码”的密码库

就算旁人看不懂密文，攻击者照样可能半路偷偷改掉几个字节，或者干脆冒充服务器来钓鱼。要补齐**完整性（Integrity）**、**身份认证（Authentication）** 与 **不可否认性（Non-repudiation）**，就需要请出哈希、MAC 和数字签名。

## 哈希：只能算指纹、不能反推原文的单行道

入门最容易踩的坑，就是把 **Hash（哈希）** 当成 **Encryption（加密）**。加密必须可逆，有钥匙就能变回原文；密码学哈希却被刻意做成**单向不可逆**——不管塞进去的是一句问候还是 4GB 的系统镜像，经 SHA-256 等算法反复分块搅拌后，吐出来的永远是一串固定长度（256 bit）的数学指纹。

合格的现代哈希（SHA-256、SHA-3、BLAKE2、BLAKE3）都带着强烈的**雪崩效应（Avalanche Effect）**：`hello` 和 `Hello` 只差一个字母大小写，算出的 SHA-256 却天差地别；同时既无法从摘要倒推原文，也极难刻意造出两份不同文件撞出同一摘要。

下载系统镜像时，官网旁附的那串 SHA-256 正是用来核对文件在半路有没有损坏或被做手脚。但千万留意它的盲区：**哈希只能证明“手里的文件和这个摘要对得上”，却证明不了“网页上贴的摘要本身没被篡改”。** 如果下载站本身沦陷，攻击者同时换掉镜像和页面的 SHA-256，单纯核对哈希照样中招。

## MAC 与数字签名：证明“真是他发的，且一字未改”

想同时防篡改又确认来源，工程里主要靠两样工具：

- **MAC（Message Authentication Code，消息认证码）**：可以理解成“带共享密钥的校验指纹”（比如常见的 HMAC-SHA256）。通信双方共享一把密钥，发送方用密钥连同消息一起算出校验码附在后面，接收方拿同一把密钥重算核对。没有密钥的第三方既改不动正文，也伪造不出合法校验码。比如 Windows 文件共享里的 SMB 签名，就是用会话密钥校验消息完整性、顺手堵死半路篡改与身份中继的常见实践。
- **数字签名（Digital Signature）**：把共享密钥升级成非对称的公钥与私钥。很多入门文章爱把数字签名说成“用私钥加密文件、大家用公钥解密”，其实对现代算法来说并不准确——系统压根不拿私钥把整份文件反向加密一遍，而是**先给原文算出哈希摘要，再用私钥按签名算法生成一小段签名**；任何人拿到原文、签名和发布者公钥，都能自己重算摘要并验证签名是否成立。

![数字签名生成与公钥验证流程示意图](https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Digital-Signature-diagram.svg)

这样做既不用对几 GB 的大文件做昂贵的公钥运算，又能保证正文改动哪怕一个比特就立刻验签失败。HTTPS 证书、操作系统安装包、SSH 登录，以及 GitHub Commit 旁亮起的 `Verified` 绿标，背后都是数字签名在担保“确实出自本人且原封未动”。不过也要记住它的边界：数字签名担保的是“签发之后未被篡改”；要是软件在打包签名之前就已经在构建环境里被投毒，合法签名也没法替源头兜底。

## 为什么靠谱的网站，压根不敢保存你的原密码？

提到数据库怎么存用户密码，很多初学者的第一反应是“用 AES 加密后存进去”。这是典型误区：只要数据库存的是可解密形态，一旦服务器失守、攻击者顺手摸走解密密钥，全站用户的明文密码立刻一览无余。

靠谱的网站只存**单向密码哈希**：注册时把密码算成哈希入库，下次登录时把用户敲进来的密码照样再算一遍比对即可，服务端从头到尾压根不知道你的原始密码是什么。

而且存密码绝不能图省事直接上普通 SHA-256——SHA-256 为了给大文件做校验，天生追求算得“快”；结果，一旦数据库泄露，攻击者拿显卡每秒就能离线撞出几十亿个候选密码。专门的**密码哈希 / 密钥派生算法（KDF）** 故意反其道而行，想方设法把单次计算变得昂贵：

- **PBKDF2 / bcrypt**：靠可调迭代次数或成本因子，强行拉长每次猜测的耗时；
- **scrypt**：不光耗 CPU，还刻意吃掉大量内存，让显卡和专用硬件难以低成本并行爆破；
- **Argon2（目前首选 Argon2id）**：把时间成本、内存占用和并行度全部开放为可调参数。

正常人登录多等几十毫秒毫无察觉，想每秒试上亿次密码的攻击者成本却会被成倍放大。与此同时，系统还会给每位用户拼上一串独一无二的随机 **Salt（盐）** 再算哈希。Salt 本身不用保密，它只干一件事：让同样设了 `password123` 的两位用户最终落库的哈希完全不同，顺手废掉攻击者提前算好的彩虹表。

---

# 别被外观骗了：Base64 只是编码，不是加密

还有个高频错觉：看见一串人眼读不懂的字符，就以为它被加密了。最常背这口锅的就是 **Base64**。

把普通的 `hello` 做一次 Base64 编码，会吐出 `aGVsbG8=`——大小写混排、尾巴还挂个等号，乍看极像密文。但它压根没有密钥，也没有任何秘密步骤：计算机里的二进制原本按 **8 bit** 一字节排列，Base64 只是把它们重新切成 **6 bit** 一组（$2^6 = 64$），对照一张公开的 64 字符表（`A-Z`、`a-z`、`0-9`、`+`、`/`）逐组换成可打印字符；末尾凑不够 3 字节（24 bit）时，补一两个 `=` 当填充（Padding）。

它根本不是为保密设计的，而是为了**让图片、证书、密钥这些任意二进制字节能稳妥塞进只认纯文本的环境**——比如 JSON 字段、电子邮件附件、网页里的 `data:image/png;base64,...`，或是 PEM 证书里 `-----BEGIN CERTIFICATE-----` 中间那一长串字符。只要认出是 Base64，任何人按公开规则一秒就能还原，它和十六进制（Hex）、URL Encoding 一样，都是数据表示方式。

一句话划清界线：**编码解决“怎么表示数据”，加密解决“谁能看懂数据”。** 把前面登场的五类技术排进一张表，各自职责一目了然：

| 技术 | 是否可逆 | 是否使用密钥 | 核心用途 |
| --- | --- | --- | --- |
| **编码（Encoding，如 Base64）** | 是 | 否 | 转换数据表示格式，方便纯文本环境传输 |
| **加密（Encryption，如 AES）** | 是 | 是 | 保护机密性，防止未授权方读取内容 |
| **哈希（Hash，如 SHA-256）** | 否 | 否 | 生成固定长度摘要，校验数据是否变化 |
| **消息认证码（MAC，如 HMAC）** | 否 | 是（共享密钥） | 同时校验数据完整性与通信方身份 |
| **数字签名（Digital Signature）** | 用公钥验签 | 私钥签名、公钥验证 | 证明来源真实、内容未被篡改与不可否认 |

---

# 算法没被破解，系统照样可能失守

现代对称算法的密钥空间大到反直觉：AES-128 有 $2^{128}$（约 $3.4 \times 10^{38}$）种组合，AES-256 更是高达 $2^{256}$。把全地球的算力绑在一起，靠蛮力穷举合法密钥也根本不现实。

所以在真实攻防里，攻击者几乎不会去硬拆 AES 或 RSA 的数学地基，他们专挑算法外围的工程短板下手——硬编码在源码里的密钥、权限敞开的私钥文件、打进日志的 Token、弱口令、协议实现缺陷，或是密码逐字符比对耗时不同引发的时间侧信道泄露。其中，最容易在写代码时酿成大祸的，是**随机数**与 **Nonce / AEAD**。

## 猜得出的“随机数”，与索尼 PS3 的惨痛教训

密钥、Salt、Token、IV 和 Nonce 全靠随机数托底。写业务时随手敲出来的普通伪随机函数（比如 JavaScript 的 `Math.random()`）压根不是为安全设计的，输出规律可能被预测。密码系统必须调用操作系统或标准库提供的 **CSPRNG（密码学安全伪随机数生成器）**，如 Linux 下的 `/dev/urandom` 或对应加密安全随机 API，保证就算截获大片历史输出也猜不到下一字节。

如果把随机数写砸了，顶级算法照样瞬间崩盘。最载入史册的翻车现场，发生在 **2010 年的索尼 PlayStation 3 破解案**。

为了确保 PS3 只运行官方授权的游戏与系统固件，索尼选用了数学上非常过硬的 **ECDSA 椭圆曲线数字签名**。按规范，每次生成 ECDSA 签名都必须现挑一个严格保密、绝不重复的随机临时数 $k$（Nonce）。可 2010 年底，黑客组织 **fail0verflow** 在第 27 届混沌通信大会（27C3）的《Console Hacking 2010》演讲中当众揭开了荒诞真相——索尼的签名代码压根没调用随机数生成器，而是把 $k$ **硬编码成了一个雷打不动的常量**。

![索尼 PlayStation 3（PS3 Slim）游戏主机实物外观](https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/Sony-PlayStation-3-Slim.webp)

按照 ECDSA 的签名方程，只要拿同一把私钥对两份不同消息签了名、却复用了同一个 $k$，两个方程一联立，用中学水平的代数消元就能直接把私钥算个底朝天。几天后，独立黑客 George Hotz（Geohot）顺着这套原理直接提取并公开了 PS3 的根私钥，任何人都能随手给自制程序签上“索尼官方认证”。数学界千锤百炼的椭圆曲线算法一毫未损，整台游戏机的安全城墙却因为一个写死的随机数瞬间塌成了平地。

## 绝不能用第二次的数字：Nonce 与 AEAD

同理，在对称加密里，早期模式有时只管隐藏内容、不管密文半路有没有被篡改。现代协议已经全面转向 **AEAD（Authenticated Encryption with Associated Data，带关联数据的认证加密）**，两大主力是 **AES-GCM** 与 **ChaCha20-Poly1305**。

它们把加密和防篡改拧成一步操作。以 AES-GCM 为例，除密钥和明文外，还会吃进两个关键参数：
- **Nonce（只用一次的数值，早期 CBC 等模式下对应称 IV 初始向量）**：确保同一把密钥加密相同明文时，每次吐出的密文都不一样。
- **AAD（Additional Authenticated Data，附加关联数据）**：像协议头、版本号这类**不需要加密但绝不能被篡改**的元数据，一并参与完整性校验。

加密完成后，算法会同时交出 **密文（Ciphertext）** 和一段 **认证标签（Authentication Tag）**。接收方解密前必须先验标签——只要密文、Nonce 或 AAD 被改动哪怕一位，整段数据立刻作废。

> [!WARNING]
> **AES-GCM 同样死忌 Nonce 复用。** 对同一把密钥而言，Nonce 未必非要“看起来很随机”，但**绝对不能重复**；一旦在同密钥下不小心把同一个 Nonce 用了两次，不仅可能泄露明文异或差异，还会直接击穿认证标签的防伪造能力。

---

# 浏览器里那把小锁，与正在逼近的量子时代

## 一次 HTTPS 连接怎么调动整套工具箱

把前面这些零件重新拼在一起，再看浏览器地址栏里那把小锁，就能彻底告别“HTTPS 就是用服务器 RSA 公钥把网页加密”这种过时误解。一次现代 HTTPS（TLS 1.3）连接，其实是整套工具箱接力上阵的结果：

```mermaid
sequenceDiagram
    participant B as 浏览器
    participant S as 目标服务器
    B->>S: 1. ClientHello（支持的加密套件与 ECDHE 公开参数）
    S->>B: 2. ServerHello + 数字证书 + 签名（证明服务器身份）
    Note over B,S: 3. 浏览器验签通过，双方各自用 ECDHE 算出共享会话密钥
    B<<->>S: 4. 后续 HTTP 流量全程由 AES-GCM / ChaCha20-Poly1305 加密并认证
```

每一步各司其职：CA 签发的**数字证书与数字签名**负责回答“我对面真是目标网站，而不是钓鱼中间人吗”；**ECDHE** 负责在有人旁观的公网上临时协商出具备前向保密的会话密钥；真正刷网页、传图片时，由 **AES-GCM 或 ChaCha20-Poly1305** 扛起高速加密与防篡改的重担；而 **SHA-256 / SHA-384** 等哈希函数则默默嵌在证书、握手摘要与密钥派生里托底。

如果把整套现代密码学收成一张速查表，往后再碰到陌生算法名，先问一句“它准备解决下面哪件事”，通常一下就能定位：

| 想解决的问题 | 对应工具 | 常见代表 |
| --- | --- | --- |
| 不让旁人看懂大量数据 | 对称加密 | AES、ChaCha20 |
| 在公开网络上商量出共享秘密 | 密钥交换 | Diffie-Hellman、ECDH / ECDHE、X25519 |
| 建立公钥 / 私钥信任体系 | 非对称密码学 | RSA、ECC |
| 校验文件或数据有没有被改动 | 单向哈希 | SHA-256、SHA-3、BLAKE2 / BLAKE3 |
| 证明消息来源且防篡改 | MAC / 数字签名 | HMAC、RSA-PSS、ECDSA、Ed25519 |
| 一步到位同时保密与防篡改 | AEAD 认证加密 | AES-GCM、ChaCha20-Poly1305 |
| 安全存储用户登录密码 | 加盐慢哈希 / KDF | Argon2id、scrypt、bcrypt、PBKDF2 |

## 写在前面十年的伏笔：后量子密码（PQC）

故事到这里还没画上句号。我们今天最依赖的 RSA 和 ECC，数学根基分别是大整数分解和离散对数难题——对经典计算机它们坚不可摧，可理论上，一旦未来造出足够大规模、低误码率的通用量子计算机，利用 **Shor 算法** 就能在多项式时间内攻破这两道城墙。

![IBM Quantum System One 量子计算系统超导稀释制冷机内部结构](https://img.nightbugclub.cn/posts/study/260921-encryption-and-decryption/IBM-Quantum-System-One.webp)

安全界并没有等到那一天才动手。出于对“现在先截获加密流量存起来，等十几年后量子计算机成熟再慢慢解密（Harvest Now, Decrypt Later）”的现实顾虑，美国国家标准与技术研究院（NIST）从 2016 年起组织了长达八年的全球公开征集与审查，并于 **2024 年 8 月正式发布了首批三项后量子密码（PQC）标准**：
- **FIPS 203（ML-KEM）**：基于格密码（CRYSTALS-Kyber 演进而来）的密钥封装标准，用于取代传统公钥密钥交换；
- **FIPS 204（ML-DSA）**：基于格密码（CRYSTALS-Dilithium）的主力数字签名标准；
- **FIPS 205（SLH-DSA）**：基于无状态哈希（SPHINCS+）的备用数字签名标准，提供不依赖格数学难题的另一套保险。

至于 AES-256 和 SHA-256 这类对称加密与哈希算法，受量子计算（Grover 算法）的冲击远小于公钥体系，通过足够的密钥和输出长度依然能够稳稳扛住。密码学从来不是陈列在博物馆里的静止定理，此刻它正沿着“公开接受检验”的古老原则，悄悄铺设面向下一个时代的轨道。

最后记住六组最容易踩坑的边界——**加密 ≠ 哈希、加密 ≠ 编码、哈希 ≠ 密码哈希、加密 ≠ 数字签名、公钥 ≠ 私钥、算法安全 ≠ 系统安全**——再去看 HTTPS、SSH、JWT、端到端加密或软件签名，眼前的迷雾就基本散开了。

---

# 参考资料

## 一、写作参考资料

1. **NIST — FIPS 197: Advanced Encryption Standard (AES)**  
   AES 官方标准文档，规定了 AES-128 / 192 / 256 的 128 bit 分组结构，以及字节替换、行移位、列混合与轮密钥加等核心变换。  
   [NIST：FIPS 197](https://csrc.nist.gov/pubs/fips/197/final)

2. **NIST — FIPS 180-4: Secure Hash Standard (SHS)**  
   美国联邦安全哈希标准，定义了 SHA-256 等单向摘要算法的数学结构与完整性校验用途。  
   [NIST：FIPS 180-4](https://csrc.nist.gov/pubs/fips/180-4/upd1/final)

3. **NIST — FIPS 186-5: Digital Signature Standard (DSS)**  
   数字签名权威规范，涵盖 RSA、ECDSA 与 EdDSA 在签名生成与公钥验证中的标准流程。  
   [NIST：FIPS 186-5](https://csrc.nist.gov/pubs/fips/186-5/final)

4. **RFC 8017 — PKCS #1: RSA Cryptography Specifications Version 2.2**  
   详述 RSA 公钥体系的工程实现细节，包括加密填充方案 RSA-OAEP 与签名方案 RSA-PSS。  
   [RFC Editor：RFC 8017](https://www.rfc-editor.org/info/rfc8017/)

5. **NIST SP 800-56A Rev. 3 — Recommendation for Pair-Wise Key-Establishment Schemes Using Discrete Logarithm Cryptography**  
   基于离散对数的密钥协商指南，涵盖传统 Diffie-Hellman 与椭圆曲线 ECDH / ECDHE 机制。  
   [NIST：SP 800-56A Rev. 3](https://csrc.nist.gov/pubs/sp/800/56/a/r3/final)

6. **RFC 8032 — Edwards-Curve Digital Signature Algorithm (EdDSA)**  
   IETF 发布的爱德华兹曲线签名规范，定义了 Ed25519 等现代椭圆曲线数字签名算法。  
   [RFC Editor：RFC 8032](https://www.rfc-editor.org/info/rfc8032/)

7. **RFC 8446 — The Transport Layer Security (TLS) Protocol Version 1.3**  
   TLS 1.3 协议完整规范，记录了现代 HTTPS 握手认证、ECDHE 前向保密协商与 AEAD 记录层加密流程。  
   [RFC Editor：RFC 8446](https://www.rfc-editor.org/info/rfc8446/)

8. **NIST SP 800-38D — Galois/Counter Mode (GCM) and GMAC**  
   AES-GCM 认证加密标准，重点规定了 AAD、认证标签以及同密钥下严禁复用 Nonce 的安全约束。  
   [NIST：SP 800-38D](https://csrc.nist.gov/pubs/sp/800/38/d/final)

9. **RFC 8439 — ChaCha20 and Poly1305 for IETF Protocols**  
   介绍流密码 ChaCha20 与消息认证码 Poly1305 组合而成的 AEAD 认证加密方案。  
   [RFC Editor：RFC 8439](https://www.rfc-editor.org/info/rfc8439/)

10. **OWASP Cheat Sheet Series — Password Storage Cheat Sheet**  
    网站口令存储最佳实践指南，解释了为何不应以可逆加密保存密码，并给出加盐与慢哈希算法的选型建议。  
    [OWASP：Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

11. **OWASP Cheat Sheet Series — Cryptographic Storage Cheat Sheet**  
    聚焦密码系统的工程落地风险，梳理了密钥管理、权限隔离与常见误用陷阱。  
    [OWASP：Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)

12. **RFC 9106 — Argon2 Memory-Hard Function for Password Hashing**  
    Argon2 密码哈希标准文档，定义了 Argon2id 的内存硬化设计及时间、内存、并行度可调参数。  
    [RFC Editor：RFC 9106](https://www.rfc-editor.org/info/rfc9106/)

13. **RFC 4648 — The Base16, Base32, and Base64 Data Encodings**  
    定义了 Base64 将 8 bit 字节重切为 6 bit 查表及 `=` 填充的公开编码规则，明确其数据表示定位。  
    [RFC Editor：RFC 4648](https://www.rfc-editor.org/info/rfc4648/)

14. **NIST SP 800-57 Part 1 Rev. 5 — Recommendation for Key Management**  
    密钥全生命周期管理指南，阐明了 Kerckhoffs 原则下密钥生成、存储与轮换的核心地位。  
    [NIST：SP 800-57 Part 1 Rev. 5](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final)

15. **NIST SP 800-90A Rev. 1 — Recommendation for Random Number Generation Using DRBG**  
    密码学安全伪随机数生成器（CSPRNG）的官方技术标准与不可预测性要求。  
    [NIST：SP 800-90A Rev. 1](https://csrc.nist.gov/pubs/sp/800/90/a/r1/final)

16. **fail0verflow — *Console Hacking 2010: PS3 Epic Fail*（27th Chaos Communication Congress, 2010）**  
    第 27 届混沌通信大会演讲档案，现场披露了索尼 PS3 在 ECDSA 签名中硬编码常量 Nonce 导致主私钥失守的始末。  
    [27C3 议程归档：Console Hacking 2010](https://events.ccc.de/congress/2010/Fahrplan/events/4087.en.html)

17. **NIST — Releases First 3 Finalized Post-Quantum Encryption Standards（2024-08-13）**  
    2024 年 8 月 NIST 官方发布公告，宣布首批三项后量子密码标准 FIPS 203（ML-KEM）、FIPS 204（ML-DSA）与 FIPS 205（SLH-DSA）正式定稿。  
    [NIST 官方发布公告](https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards)

18. **NIST — FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard**  
    基于模格问题的后量子密钥封装标准（ML-KEM）最终文本。  
    [NIST：FIPS 203](https://csrc.nist.gov/pubs/fips/203/final)

## 二、文中配图来源

1. **凯撒密码左移 3 位字母映射示意图**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Caesar_cipher_left_shift_of_3.svg)。作者 Matt_Crypto；Commons 页面标记为公有领域作品。

2. **二战时期德军使用的恩尼格玛（Enigma）机械密码机**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Enigma-Machine.jpg)。美国联邦政府作品，属于公有领域。

3. **英国布莱切利园复原展示的图灵“炸弹机（Bombe）”破译装置**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Bletchley_Park_Bombe_2.jpg)。摄影者 Mike Peel；以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 协议授权。

4. **提出 Kerckhoffs 原则的荷兰密码学家奥古斯特·柯克霍夫肖像**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Kerkhoffs.jpg)。原始收录于 Eugen Drezen《Historio de la Mondo Lingvo》（莱比锡，1931 年，第 102 页）；Commons 页面标记为公有领域作品。

5. **AES 加密轮函数中的字节替换（SubBytes）步骤示意图**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:AES-SubBytes.svg)。作者 Matt Crypto；Commons 页面标记为公有领域作品。

6. **AES 加密轮函数中的行移位（ShiftRows）步骤示意图**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:AES-ShiftRows.svg)。作者 Matt Crypto；Commons 页面标记为公有领域作品。

7. **椭圆曲线几何运算与点加法直觉示意图**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:ECClines.svg)。作者 SuperManu（基于 Chas zzz brown 的 `ECClines.png` 矢量化绘制）；以 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 协议授权。

8. **Diffie-Hellman 密钥交换“调色”原理经典示意图**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Diffie-Hellman_Key_Exchange.svg)。原始图示由杜伊斯堡-埃森大学 A.J. Vinck 创作，SVG 矢量版由 Flugaal 制作；Commons 页面标记为公有领域作品。

9. **数字签名生成与公钥验证流程示意图**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Digital_Signature_diagram.svg)。作者 Acdx；以 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 协议授权。

10. **索尼 PlayStation 3（PS3 Slim）游戏主机实物外观**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:Sony-PlayStation-PS3-Slim-Console-BR.jpg)。摄影者 Evan-Amos；Commons 页面标记为公有领域作品。

11. **IBM Quantum System One 量子计算系统超导稀释制冷机内部结构**：[Wikimedia Commons 原图页](https://commons.wikimedia.org/wiki/File:IBM_Quantum_System_One.jpg)。摄影者 OJB Quantum；以 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 协议授权。
