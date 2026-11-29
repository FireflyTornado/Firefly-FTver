---
title: 客栈的“营业状态”—— Presence 小组件
description: 让静态网站“活起来”！记录我如何为静态 Astro 博客设计一套实时 Presence 系统，以及具体的部署教程！
published: 2026-09-18
updated: 2026-11-29
tags: [blog, 前端, 组件]
category: 技术
---

> [!NOTE]
> **更新说明（2026.11.29）**  
> 已对照最新仓库源码同步运行环境版本与架构设计说明，具体变更记录见文末 [更新说明](#changelog)。

静态博客轻快、省心，但有个绕不开的遗憾：构建完扔上服务器，它就成了一叠安安静静的 HTML，哪怕站长此刻正在屏幕前疯狂敲代码，访客眼里的页面也纹丝不动。

为了给客栈挂上一盏小小的“营业灯”，我做了这套 **Presence 小组件**。打开网页，侧边栏就能实时显示我此刻是在写代码、上网冲浪、打游戏、和朋友聊天，还是已经离开电脑：

```text frame="none"
What am I doing?

正在写代码
Visual Studio Code
工作中

● Online · 12 分钟
```

整套方案没有把博客改造成沉重的动态 SSR 站点，也没有牺牲个人隐私。前半部分聊聊它的三层架构和藏在源码里的几个工程取舍，后半部分则是一份从源码构建到 Linux 服务端、Windows 桌面端落地的完整部署手册——想照着搭一套在自己站里，直接顺着往下做就行。

---

# 架构与工程权衡：静态页面怎么拥有实时状态

Presence 把活拆给了三个各司其职的部分：站长的 Windows 电脑负责悄悄检测前台程序并上报，Linux 服务器跑一个极轻的 Fastify API 存下最新状态，访客浏览器则通过静态页面里的前端组件定时拉取。数据流从左到右非常干脆：

```mermaid
flowchart LR
    classDef win fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef srv fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef web fill:#fef3c7,stroke:#d97706,color:#78350f

    subgraph WIN["站长的 Windows 电脑"]
        TRAY["NightbugPresenceTray.exe（托盘 UI）"]:::win
        AGENT["NightbugPresence.exe（Node SEA Agent）"]:::win
        TRAY <-->|"Named Pipe IPC"| AGENT
    end

    subgraph SRV["Linux 服务器"]
        NGINX["Nginx 反向代理（HTTPS）"]:::srv
        API["Fastify API（127.0.0.1:8765）"]:::srv
        JSON["presence.json（原子落盘）"]:::srv
        NGINX --> API --> JSON
    end

    subgraph WEB["访客浏览器（静态博客）"]
        WIDGET["presence-widget（Web Component）"]:::web
    end

    AGENT -- "HTTPS POST + Bearer Token" --> NGINX
    NGINX -- "HTTPS GET（公开无鉴权）" --> WIDGET
```

对外只暴露两个极简接口，读写权限彻底隔离：

| 接口 | 调用方 | 用途 | 是否需要 Token |
| --- | --- | --- | --- |
| `GET /api/presence/` | 访客浏览器 | 读取当前状态 JSON | 否（前端绝不接触密钥） |
| `POST /api/presence/update/` | Windows Agent | 上报状态变更或发送心跳 | 是（`Authorization: Bearer`） |

这套小玩具看着简单，但写代码时有四处刻意为之的设计，决定了它能不能长期挂在后台不出幺蛾子：

## 1. 隐私底线：只认进程名，不碰窗口标题

Windows 端通过 `user32.dll` 的 `GetForegroundWindow`、`GetWindowThreadProcessId` 和 `GetLastInputInfo` 每 5 秒取两样东西：**前台进程的可执行文件名**（如 `Code.exe`、`msedge.exe`、`QQ.exe`）以及**系统空闲毫秒数**。

它从头到尾不读窗口标题、不读正在编辑的文件名、不碰浏览器网址或聊天内容；就连“正在听音乐”也只是根据前台播放器进程（如 `cloudmusic.exe`）推测，不会去抓歌单。如果超过 10 分钟没有任何键鼠输入，系统空闲判定优先接管，统一显示为 `idle`。

## 2. 离线由浏览器裁决，`since` 与 `updatedAt` 分开计账

服务端保存的状态对象里藏着两个时间戳（单位均为毫秒）：
- **`since`**：当前这一类状态**开始**的时刻，只有状态 key 真正切换时才重置；
- **`updatedAt`**：服务端**最后一次收到上报**的时刻。

状态变化时 Agent 立刻上报；状态没变时，Agent 每 30 秒发一次心跳，服务端只刷新 `updatedAt` 而不动 `since`——这样在两个同属 `coding` 的编辑器之间切换，持续时长依然连续累计。

更有意思的是离线判定：**服务端从不定时把状态改写为 `offline`，而是由浏览器端自己算。** 前端每 30 秒拉一次 API、每 15 秒本地重绘一次界面（不发网络请求）；只要发现 `Date.now() - updatedAt` 超过 90 秒（刚好容忍约 3 次心跳抖动），就自动切到离线视图。这样哪怕站长电脑突然断电、合盖休眠或断网，网页照样能在 90 秒后优雅转离线；而访客切去别的标签页时，`visibilitychange` 会让前端自动暂停轮询，切回来再立刻补拉一次，不白白消耗流量。

## 3. 原生 Web Component + 双 EXE 零依赖桌面端

- **前端零框架运行时**：`Presence.astro` 直接注册原生自定义元素 `<presence-widget>`，不需要给这块小卡片加载 Svelte 或 React 运行时。生命周期里用 `AbortController` 统一托管事件监听，页面切换卸载时一把清理干净；重绘前先比对内容签名避免无意义闪烁，支持自定义插画且加载失败自动回退为 Emoji，同时尊重 `prefers-reduced-motion`。
- **桌面端双 EXE 分工**：日常交互交给 `.NET 8` 编译的单文件 WinForms 程序 `NightbugPresenceTray.exe`（`WinExe`，无黑框，靠 `Local\NightbugPresenceTray` Mutex 防多开）；后台检测与网络上报交给 `esbuild` + **Node.js SEA（单文件可执行应用）** 打包出来的 `NightbugPresence.exe`。两个进程通过本机 **Windows Named Pipe（`\\.\pipe\NightbugPresence`）** 走 UTF-8 JSON 行协议通信（绑定管道同时充当 Worker 单实例锁）。最终放到日常电脑上双击就能跑，不需要装 Node.js、pnpm 或 .NET Runtime。

## 4. 安全与落盘兜底

小服务也按生产标准把底线兜牢：
- **恒定时间鉴权**：服务端先对收到的 Token 和配置 Token 各自算一遍 SHA-256，再用 `crypto.timingSafeEqual` 比对，避免长度泄露与时间侧信道，且日志绝不打印密钥。
- **断电不写坏状态文件**：`PresenceStore` 把并发更新排进串行队列，落盘时先写 `0o600` 临时文件 → `fsync` 刷盘 → 原子 `rename` 覆盖 `presence.json` → 在 Linux 上再 `fsync` 一次父目录。
- **本地凭据与进程隔离**：Windows 端用 **DPAPI `CurrentUser`** 把 Token 加密存进同级 `token.dat`（绝不写进 `config.json` 或开机自启注册表）；Linux 端用无登录权限的专用 `presence` 用户运行，配合 systemd 的 `ProtectSystem=strict`、`ProtectHome=true`、`NoNewPrivileges=true` 等沙箱指令，API 只绑 `127.0.0.1:8765` 由 Nginx 反代对外。

---

# 准备源码与运行环境

先从我的 [Firefly 源码仓库](https://github.com/FireflyTornado/Firefly-FTver) 取得包含 Presence 的完整版本。整套功能涉及的目录分布如下：

```text frame="none"
src/
├── components/widget/Presence.astro    # 前端 Web Component 面板
├── config/presenceConfig.ts            # 唯一配置源：状态、进程映射、默认参数与派生类型
├── types/presenceConfig.ts             # 配置类型定义
├── utils/presence-store.ts             # 数据结构与本地开发内存存储
└── integrations/presence-dev-api.ts    # 可选：pnpm dev 本地无鉴权调试 API

server/presence/                        # Fastify 生产服务端（含三份细化部署文档）
scripts/presence-agent/                 # Windows Agent（Node SEA）与 C# 托盘源码
deploy/presence/                        # 环境变量、systemd、Nginx 部署模板
```

`src/config/presenceConfig.ts` 是整套系统的单一真相源：前端组件、开发 API、服务端类型定义和 Windows Agent 的进程映射全部共享它。首次部署建议先保留完整仓库作为构建目录，再把产物分别装到服务器和电脑上。

| 环境 | 需要准备的内容 |
| --- | --- |
| 网站项目 | Astro（本文前端组件按 Astro 写法接入，非 Astro 站见文末最小 JS 示例） |
| Linux 服务器 | Node.js 24+、pnpm、Nginx、systemd、OpenSSL |
| Windows 构建机 | Windows x64、Node.js 24+、pnpm、.NET 8 SDK |
| Windows 运行机 | Windows x64 + 普通用户可写目录（零运行环境依赖，无需装 Node / .NET） |

当前仓库根目录 `package.json` 声明 `node >=22.23.4`、`pnpm@12.23.0`，而 `server/presence/package.json` 声明 `node >=24.0.0`（Fastify `^5.6.2`），两边统一用 **Node.js 24** 最省心。下文命令中的示例域名统一写作 `https://example.com`，实操时请换成你已配好 DNS 与 HTTPS 证书的真实域名。

---

# 把前端组件移植到网站

## 1. 复制组件与配置

如果目标站同样是 Astro 项目，先按原路径复制四个文件：

```text frame="none"
src/components/widget/Presence.astro
src/config/presenceConfig.ts
src/types/presenceConfig.ts
src/utils/presence-store.ts
```

`Presence.astro` 仅对 `presence-store.ts` 做了 `import type`（只要 `PresenceData` 类型定义），不会把服务端存储打进浏览器包。如果目标项目没配 `@/` 路径别名，在 `tsconfig.json` 的 `compilerOptions.paths` 中合并一条即可（或手动改成相对路径）：

```json title="tsconfig.json"
{
  "@/*": ["./src/*"]
}
```

## 2. 处理卡片外壳与样式

组件默认包裹在 Firefly 的 `WidgetLayout.astro` 里。如果是其他 Astro 主题，去掉 `import WidgetLayout` 那一行，把外层的 `<WidgetLayout ...> ... </WidgetLayout>` 换成自己的语义容器（里面的 `<presence-widget>`、`<script>` 和 `<style>` 保持原样）：

```astro title="src/components/widget/Presence.astro"
<section id="presence-widget" class:list={["presence-card", className]} style={style}>
  <!-- 原有 <presence-widget> 及内部内容全部保留 -->
</section>
```

随后把下面这段独立卡片样式与 `.sr-only` 工具类追加入原有 `<style>`（默认折叠，点击展开复制）：

```css title="src/components/widget/Presence.astro" collapse={1-32}
.presence-card {
  --radius-large: 1rem;
  --primary: #2563eb;
  --btn-regular-bg: #f1f5f9;
  --btn-regular-bg-hover: #e2e8f0;
  --line-divider: #e5e7eb;
  padding: 1rem;
  border: 1px solid var(--line-divider);
  border-radius: var(--radius-large);
  background: #fff;
}

:global(.dark) .presence-card {
  --primary: #93c5fd;
  --btn-regular-bg: #262626;
  --btn-regular-bg-hover: #404040;
  --line-divider: #404040;
  background: #171717;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
```

原组件通过祖先元素的 `.dark` 类切换暗色主题；如果你的站点改用 `data-theme` 等属性控制暗色，顺手替换 `:global(.dark)` 选择器即可。

## 3. 在侧边栏中挂载

普通 Astro 项目直接在布局或侧边栏导入渲染：

```astro title="src/components/layout/SideBar.astro"
---
import Presence from "@/components/widget/Presence.astro";
---

<aside>
  <Presence />
</aside>
```

如果是带组件注册表的 Firefly 站点，则需在 `SideBar.astro` 的 `componentMap` 注册 `presence: Presence`，在 `src/types/sidebarConfig.ts` 的 `WidgetComponentType` 加入 `"presence"`，并在 `src/config/sidebarConfig.ts` 侧栏数组中启用（仓库源码已配齐，检查开关即可；移动端由 `mobileBottomComponents` 单独配置，不含 `position` 字段）：

```ts title="src/config/sidebarConfig.ts"
{
  type: "presence",
  enable: true,
  position: "sticky",
  showOnPostPage: true,
}
```

## 4. 确认读取地址与同域边界

前端 `loadPresence()` 默认请求根路径 `/api/presence/`（哪怕博客挂在 `/blog/` 子目录也同样请求站点根目录），由后面的 Nginx 反向代理到后端服务：

```ts title="src/components/widget/Presence.astro"
const response = await fetch("/api/presence/", {
  cache: "no-store",
  signal: this.listeners?.signal,
});
```

如果博客托管在静态平台、API 跑在独立域名上，请注意现有 Fastify 服务默认**未开启 CORS**，不能直接把 URL 换成另一个域名完事，必须在代理层或服务端配置好允许来源，并确保 HTTPS 网站只请求 HTTPS 接口。另外，**前端永远只负责公开 GET，绝不要把 Bearer Token 塞进组件或公开环境变量。**

## 5. 可选：本地开发预览

在完整仓库里跑 `pnpm install --frozen-lockfile && pnpm dev`，组件底部会自动出现一排仅开发模式可见的 **DEV 状态切换按钮**（包括一个“模拟 120 秒超时”的 `⏱️` 按钮），生产构建时会自动剔除。源码里的 `USE_MOCK_PRESENCE` 默认为 `false`——如果只想纯本地看不同状态的外观而不被真实轮询盖掉，可临时改为 `true`，调完记得改回 `false`。

若在其他 Astro 项目里想复用内存版开发 API，复制 `src/integrations/presence-dev-api.ts` 并在 `astro.config.mjs` 的 `integrations` 数组里追加 `presenceDevApi()` 即可（该开发接口无鉴权、仅存内存，不会变成生产 API）。

---

# 部署 Presence 服务端（Linux + systemd + Nginx）

下面按 Linux 原生构建 + `systemd` 常驻的标准生产方式部署。不要直接把 Windows 里的 `node_modules` 拷上 Linux，避免跨平台原生依赖和权限坑。

## 1. 在 Linux 上构建独立发布目录

确认 `node -v`、`pnpm -v`、`nginx -v` 正常后，在临时构建目录拉源码并生成纯生产依赖产物：

```bash title="Linux 终端"
mkdir -p "$HOME/presence-build"
cd "$HOME/presence-build"
git clone <源码仓库地址> Firefly
cd Firefly

pnpm install --frozen-lockfile
pnpm presence:server:build
pnpm --filter @nightbug/presence --prod deploy ./release-presence
ls -l release-presence/dist/index.js
```

`release-presence` 首次应为未使用的空目录；日后升级建议换新目录名或先清理旧构建目录。

## 2. 创建专用用户并安装目录

仍在仓库根目录执行，把程序文件（只读）和可变状态文件（可写）彻底分开：

```bash title="Linux 终端"
sudo useradd --system --user-group --home-dir /var/lib/nightbug-presence \
  --no-create-home --shell /usr/sbin/nologin presence

sudo install -d -o root -g root -m 755 /opt/nightbug-presence
sudo cp -a release-presence/. /opt/nightbug-presence/
sudo chown -R root:root /opt/nightbug-presence
sudo chmod -R a+rX /opt/nightbug-presence

sudo install -d -o presence -g presence -m 750 /var/lib/nightbug-presence
```

## 3. 生成密钥并写入环境变量

用 OpenSSL 生成 32 字节随机密钥（妥善保存，稍后 Windows 客户端要填同一份）：

```bash title="Linux 终端"
openssl rand -hex 32
```

复制仓库中的模板 `deploy/presence/nightbug-presence.env.example` 到 `/etc/nightbug-presence.env`（权限严格 `600`）并编辑：

```bash title="Linux 终端"
sudo install -o root -g root -m 600 \
  deploy/presence/nightbug-presence.env.example /etc/nightbug-presence.env
sudoedit /etc/nightbug-presence.env
```

```ini title="/etc/nightbug-presence.env"
PRESENCE_TOKEN=替换为刚生成的随机密钥
PRESENCE_HOST=127.0.0.1
PRESENCE_PORT=8765
PRESENCE_STATE_FILE=/var/lib/nightbug-presence/presence.json
```

## 4. 安装 systemd 沙箱服务并启动

安装仓库模板 `deploy/presence/nightbug-presence.service`，顺便确认本机 `node` 的真实路径：

```bash title="Linux 终端"
sudo install -o root -g root -m 644 \
  deploy/presence/nightbug-presence.service \
  /etc/systemd/system/nightbug-presence.service
command -v node
```

服务文件自带完整的最小权限沙箱配置（若 `command -v node` 不是 `/usr/bin/node`，用 `sudoedit` 修改 `ExecStart`；因启用了 `ProtectHome=true`，切勿指向个人家目录里的 Node）：

```ini title="/etc/systemd/system/nightbug-presence.service" {6,11-15}
[Service]
Type=simple
User=presence
Group=presence
WorkingDirectory=/opt/nightbug-presence
EnvironmentFile=/etc/nightbug-presence.env
ExecStart=/usr/bin/node /opt/nightbug-presence/dist/index.js
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=strict
ReadWritePaths=/var/lib/nightbug-presence
UMask=0077
```

重载并启动，先在本机测一次 GET：

```bash title="Linux 终端"
sudo systemctl daemon-reload
sudo systemctl enable --now nightbug-presence
sudo systemctl status nightbug-presence --no-pager
curl -i http://127.0.0.1:8765/api/presence/
```

首次启动尚未收到上报时，应返回 `200 OK` 与默认离线 JSON（`updatedAt: 0`）。

## 5. 配置 Nginx 反代（无需公网开放 8765）

在网站 HTTPS 的 `server {}` 块内部（或宝塔站点的 `extension/*.conf` 扩展目录里）引入仓库模板 `deploy/presence/nginx-presence.conf` 中的规则：

```nginx title="nginx-presence.conf" {2}
location ~ ^/api/presence(?:/|/update/?)?$ {
    proxy_pass http://127.0.0.1:8765;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;

    client_max_body_size 16k;
    add_header Cache-Control "no-store" always;
}
```

> [!IMPORTANT]
> `proxy_pass http://127.0.0.1:8765;` 末尾**不要额外加 `/`**，以原样保留请求 URI；正则精确匹配四个 Presence 路径，不会误伤站点其他 `/api` 路由。如果站点前面套了 CDN，记得对这两个路径关闭缓存。

语法校验通过后平滑重载 Nginx，并测一次公网 GET：

```bash title="Linux 终端"
sudo nginx -t
sudo systemctl reload nginx
curl -i https://example.com/api/presence/
```

## 6. 验证上报与鉴权

先发一条不带 Token 的请求，确认返回 `401 Unauthorized`：

```bash title="Linux 终端"
curl -i https://example.com/api/presence/update/ \
  -H 'Content-Type: application/json' \
  --data '{"state":"coding","title":"正在写代码"}'
```

再测带正确 Token 的上报。下面用 `read -rsp` 隐藏输入并通过标准输入传给 `curl --config -`，避免把真实密钥留在命令历史或进程参数里：

```bash title="Linux 终端"
read -rsp 'Presence Token: ' presence_token
printf '\n'
printf 'header = "Authorization: Bearer %s"\n' "$presence_token" | \
  curl --config - -i https://example.com/api/presence/update/ \
    -H 'Content-Type: application/json' \
    --data '{"state":"coding","title":"正在写代码","app":"Visual Studio Code","detail":"部署测试"}'
unset presence_token
```

应返回 `200 OK`。连续发两次相同的 `state` 再 GET 核对：确认 `since` 保持不变，而 `updatedAt` 正常递增——服务端就算彻底就绪了。

---

# 构建并配置 Windows 客户端

## 1. 一键打包双 EXE

在装有 Node.js 24、pnpm 和 `.NET 8 SDK` 的 Windows x64 构建机上，切到仓库根目录执行：

```powershell title="PowerShell"
pnpm install --frozen-lockfile
pnpm presence:agent:exe
```

构建脚本会依次完成 `esbuild` 打包 → 生成 Node SEA Blob 并通过 `postject` 注入 `NightbugPresence.exe` → 发布自包含单文件 C# 托盘 `NightbugPresenceTray.exe`（若在 `scripts/presence-agent/assets/icon.ico` 放了合法图标会自动嵌入），最终在 `release/presence-agent/` 输出四个文件：

```text frame="none"
release/presence-agent/
├── NightbugPresence.exe       # Node.js SEA Agent（检测、上报、CLI）
├── NightbugPresenceTray.exe   # .NET 8 WinForms 托盘程序（日常入口）
├── config.example.json
└── README.md
```

## 2. 安装目录、加密 Token 与配置

把整个发布目录复制到普通用户可写的固定位置（如 `D:\Apps\NightbugPresence\`，避免放在需要管理员权限的 `C:\Program Files`），两个 EXE 必须放在一起。先写入加密 Token（输入无回显）：

```powershell title="PowerShell"
Set-Location D:\Apps\NightbugPresence
.\NightbugPresence.exe --set-token
```

程序会调用 Windows DPAPI（`CurrentUser` 范围）把密钥加密存为同级 `token.dat`——它绑定当前机器与当前 Windows 账户，换电脑或换用户后需重新执行一次，绝不要把 Token 明文写进 `config.json`。

接着编辑同级 `config.json`（首次运行命令时若不存在会自动生成默认文件）：

```json title="config.json"
{
  "apiUrl": "https://example.com/api/presence/update/",
  "detectInterval": 5000,
  "heartbeatInterval": 30000,
  "idleTimeout": 600000
}
```

| 字段 | 含义（单位均为毫秒） | 默认示例 |
| --- | --- | --- |
| `apiUrl` | POST 上报地址（注意带 `/update/`，勿填前端 GET 地址） | `https://example.com/api/presence/update/` |
| `detectInterval` | 检测前台程序与系统空闲的频率 | `5000`（5 秒） |
| `heartbeatInterval` | 状态不变时的心跳间隔 | `30000`（30 秒） |
| `idleTimeout` | 无键鼠输入多久切换为 `idle` | `600000`（10 分钟） |

配置读取遵循 **`有效环境变量 → config.json → 内置默认值`** 的优先级（对应环境变量为 `PRESENCE_API_URL`、`PRESENCE_DETECT_INTERVAL`、`PRESENCE_HEARTBEAT_INTERVAL`、`PRESENCE_IDLE_TIMEOUT`；Token 优先读 `PRESENCE_TOKEN`，其次 `token.dat`）。拿不准当前生效的是哪一层，敲一条命令就能看清每个字段的值和来源：

```powershell title="PowerShell"
.\NightbugPresence.exe --show-config
```

## 3. 启动托盘与登录自启

日常直接双击 `NightbugPresenceTray.exe`（或用 `Start-Process -FilePath .\NightbugPresenceTray.exe -WindowStyle Hidden`），托盘会自动以无窗口方式拉起 `NightbugPresence.exe --worker`。右键托盘图标即可查看当前标题与上次同步时间、暂停/恢复上报、立即同步、查看脱敏配置摘要或重启 Agent。

需要开机登录自动运行时，直接在托盘菜单勾选“开机自启”，或执行：

```powershell title="PowerShell"
.\NightbugPresence.exe --enable-autostart
.\NightbugPresence.exe --autostart-status
```

它会在当前用户注册表 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` 写入 `NightbugPresenceTray.exe` 的绝对路径（不含 Token 或敏感参数）。以后如果挪动了程序文件夹，记得先执行 `.\NightbugPresence.exe --disable-autostart`，再从新目录重新启用一次。

---

# 个性化定制与非 Astro 站点接入

运行间隔和接口地址放在客户端 `config.json`，而**状态文案、图标插画与进程映射规则全部集中在 `src/config/presenceConfig.ts`**。

## 修改文案、添加程序映射与新增状态

在 `states` 中修改文案或新增状态，在 `processRules` 中追加精确可执行文件名（从任务管理器“详细信息”查真实进程名，规则自上而下匹配，忽略大小写、首次命中即停）：

```ts title="src/config/presenceConfig.ts"
// 1. 在 states 中新增状态（TypeScript 联合类型与开发 API 列表会自动派生）：
drawing: {
  icon: "🎨",
  title: "正在画画",
  detail: "慢慢涂两笔",
  status: "Online",
  availability: "online",
},

// 2. 在 processRules 中绑定前台进程：
{
  state: "drawing",
  processes: [
    { process: "Photoshop.exe", app: "Adobe Photoshop" },
  ],
},
```

> [!NOTE]
> 两处小提醒：第一，像 `java.exe` 这类通用运行时进程，映射成 Minecraft 时也会命中其他前台 Java 应用，按个人习惯取舍即可；第二，仓库现有代码里把聊天状态的 key 写成了 `chating`，沿用或改名时记得让 `states` 和 `processRules` 保持一致。

服务端对 `state` 只做安全字符格式校验（`/^[A-Za-z0-9_-]+$/`，最长 64 字符），没有写死白名单。因此新增状态**无需改动或重部署服务端**——只需先发布包含新状态配置的前端站点，再更新客户端 EXE 即可。

如果想把左侧 Emoji 换成自定义插画，把图片放进 `public/assets/presence/coding.webp`，再把 `ui.useIllustration` 改为 `true` 并在对应状态里补上 `illustration: "/assets/presence/coding.webp"`（图片加载失败时仍会自动回退 Emoji）。

## 改完配置后，各自需要重新构建什么？

| 修改内容 | 后续动作 |
| --- | --- |
| 图标、插画、底部状态文字、前端轮询/离线阈值 | 重新构建并部署网站 |
| 状态正文、进程映射、Agent 默认参数 | 重新构建 Agent（退出 Tray → 保留 `config.json` 与 `token.dat` → 替换两个 EXE） |
| 客户端 `config.json` 或 `token.dat` | 重启 Agent（右键托盘即可） |
| `/etc/nightbug-presence.env` | `sudo systemctl restart nightbug-presence` |
| systemd 服务文件 | `sudo systemctl daemon-reload` 后重启服务 |
| Nginx 规则 | `sudo nginx -t && sudo systemctl reload nginx` |

调整时间参数时牢记一条比例关系：**前端 `offlineTimeout` 必须明显大于 Agent 的 `heartbeatInterval`**（默认 90 秒配 30 秒）；如果拉长了心跳间隔，别忘了同步调大离线阈值。

## 非 Astro 网站如何接入？

服务端和 Windows Agent 与前端框架完全解耦。哪怕是纯静态 HTML、Vue 或 React 站点，只需要按同样的字段去读 `GET /api/presence/` 即可。下面是一份可直接放进普通页面的最小无依赖示例（默认折叠，点击展开）：

```html title="index.html"
<div id="presence" aria-live="polite">正在读取状态……</div>
<script src="/presence.js" defer></script>
```

```js title="public/presence.js" collapse={1-48}
const panel = document.querySelector("#presence");
let lastPresence;
let loading = false;

function renderPresence() {
  if (!lastPresence) return;

  if (
    lastPresence.state === "offline" ||
    Date.now() - lastPresence.updatedAt > 90_000
  ) {
    panel.textContent = "🌙 当前离线";
    return;
  }

  const parts = [lastPresence.title, lastPresence.app, lastPresence.detail];
  if (typeof lastPresence.since === "number") {
    const minutes = Math.max(
      1,
      Math.floor((Date.now() - lastPresence.since) / 60_000),
    );
    parts.push(`${minutes} 分钟`);
  }
  panel.textContent = parts.filter(Boolean).join(" · ");
}

async function refreshPresence() {
  if (document.hidden || loading) return;
  loading = true;
  try {
    const response = await fetch("/api/presence/", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    lastPresence = await response.json();
  } catch {
    if (!lastPresence) panel.textContent = "暂时无法读取状态";
  } finally {
    loading = false;
    renderPresence();
  }
}

refreshPresence();
setInterval(refreshPresence, 30_000);
setInterval(renderPresence, 15_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshPresence();
});
```

---

# 上线验证与排障速查

把网站构建发布（Firefly 为 `pnpm check && pnpm type-check && pnpm build`）之后，对着下面这条短清单跑一遍闭环验证即可：

- 公网 `GET /api/presence/` 返回 `200` 且响应头含 `Cache-Control: no-store`；
- 无 Token 的 POST 返回 `401`，正确 Token 返回 `200`，同状态连续上报时 `since` 不变、`updatedAt` 刷新；
- Windows 切到已配置的前台程序后（或右键托盘点“立即同步”并刷新网页），卡片状态同步变化；
- 退出 Tray 或暂停上报超过 90 秒后，页面自然转入 Offline；恢复后下一次轮询自动回在线。

遇到异常直接按症状定位：

| 现象 | 优先排查 |
| --- | --- |
| GET 返回网页 HTML 或 `404` | Nginx `location` 是否写在当前 HTTPS 域名块内且已 reload |
| 公网 `502`，本机 GET 也失败 | `systemctl status` 与 `journalctl` 看 Fastify 是否正常监听 `127.0.0.1:8765` |
| 公网 `502`，本机 GET 正常 | 检查 Nginx `proxy_pass` 地址及站点扩展配置是否生效 |
| POST 返回 `401` | 两端 Token 是否一致；本地环境变量 `PRESENCE_TOKEN` 是否盖掉了 `token.dat` |
| POST 返回 `400` | JSON 格式、合法 `state` 字符集与非空 `title` 是否达标 |
| API 数据已更新，网页仍显示旧值 | CDN 是否误缓存了 `/api/presence/`；前端 `USE_MOCK_PRESENCE` 是否忘了改回 `false` |
| 切了程序却一直显示普通 Online | 任务管理器核对实际 `.exe` 进程名；修改 `processRules` 后是否重编了 Agent EXE |
| 改了 `config.json` 没生效 | 是否重启了 Worker，或被更高优先级的环境变量覆盖（用 `--show-config` 验证） |
| 在线状态偶尔误闪 Offline | `offlineTimeout` 与 `heartbeatInterval` 比例是否过紧，服务器与本机时钟是否漂移 |

常用排障与停用命令：

```bash title="Linux 服务端排障 / 停用"
sudo journalctl -u nightbug-presence -n 100 --no-pager
sudo systemctl status nightbug-presence --no-pager
sudo systemctl disable --now nightbug-presence   # 彻底停用服务端
```

```powershell title="Windows 客户端诊断"
.\NightbugPresence.exe --show-config
.\NightbugPresence.exe --autostart-status
```

如果你使用的是宝塔面板，或需要完整的升级回滚与卸载清单，源码 `server/presence/` 目录下还留有三份详尽文档可以直接翻阅：
- `nightbug-presence-server-deployment-guide-merged.md`
- `nightbug-presence-bt-panel-deployment-guide-merged.md`
- `presence-windows-agent-deployment-guide.md`

折腾完这一套前后端加桌面端，落到访客眼里其实也就只是侧边栏角落里一块巴掌大的小卡片。它不用暴露我正在看哪个网页、敲哪行代码，只亮着一颗小小的呼吸绿点，安静地告诉路过客栈的人——店里此刻正亮着灯呢。

---

<a id="changelog"></a>
# 更新说明

## 2026.11.29

- 对照最新仓库 `package.json`，将根目录运行环境要求同步更新为 `node >=22.23.4`、`pnpm@12.23.0`（服务端仍为 `node >=24.0.0`）；
- 补充前端原生 Web Component、双 EXE + Named Pipe 通信、SHA-256 恒定时间鉴权与临时文件原子落盘等架构说明；
- 修正原文章节标题层级及部分配置文件代码块路径标题。

---

# 参考资料

1. **MDN Web Docs — Using custom elements**  
   介绍原生 Web Components 的注册方式与 `connectedCallback` / `disconnectedCallback` 生命周期，也是 `<presence-widget>` 零框架运行时设计的技术基础。  
   [MDN：Using custom elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements)

2. **Node.js Documentation — Single Executable Applications (SEA)**  
   官方文档，详解如何配合 `postject` 将打包后的 CommonJS 脚本注入 Node.js 二进制，构建零环境依赖的 `NightbugPresence.exe`。  
   [Node.js：Single Executable Applications](https://nodejs.org/api/single-executable-applications.html)

3. **Fastify Documentation — Getting Started & Lifecycle**  
   Presence 生产 API 选用的轻量级 Node.js HTTP 框架文档，涵盖路由注册、请求体体积限制（`bodyLimit`）与统一错误处理机制。  
   [Fastify Official Docs](https://fastify.dev/docs/latest/)

4. **systemd Documentation — `systemd.exec` Sandboxing**  
   详解 `ProtectSystem=strict`、`ProtectHome=true`、`NoNewPrivileges=true` 与 `ReadWritePaths` 等服务沙箱隔离选项的安全边界。  
   [freedesktop.org：systemd.exec](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html)

5. **Microsoft Learn — Windows Data Protection API (DPAPI)**  
   说明 `CurrentUser` 作用域下系统级加密存储机制的原理与跨用户/跨机边界，也是客户端 `token.dat` 凭据保护的底层依据。  
   [Microsoft Learn：DPAPI 概述](https://learn.microsoft.com/en-us/dotnet/standard/security/how-to-use-data-protection)
