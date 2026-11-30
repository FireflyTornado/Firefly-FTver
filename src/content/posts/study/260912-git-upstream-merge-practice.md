---
title: "一次 Git 上游分支合并记录"
published: 2026-09-12
tags: [Git, Firefly, 前端]
description: "记录一次将 upstream/master 合并到个人 master 的过程。"
category: 学习
---

在此之前，我也用过不少次 `git add`、`git commit` 和 `git push`，但说白了只是把 Git 当成一个“存档并传到 GitHub”的工具。真正逼着我把 Git 当成一套版本管理系统去用，是从维护这个博客开始的。

我的博客 **Nightbug Inn** 基于开源主题 **Firefly** 二次定制而来：官方仓库还在持续迭代，改结构、修 Bug、推新特性；而我的版本里早就长出了定制页面、个人配置和脚本逻辑。问题于是从“怎么把代码传上去”，变成了一件现实得多的事：**怎样长期跟着上游更新走，同时既不把自己的改动冲掉，也不弄丢真实的演进历史？**

下面按当时真实的操作顺序，从决定同步上游执行 `git fetch` 开始，一路记录到终端发起合并、打开 VS Code Merge Editor 逐个拆冲突、本地验货提交，再到事后用 `git worktree` 摊开三个版本复盘的全过程。

---

# 第一步：检查现场、拉取上游，决定走 `merge --no-ff`

准备同步上游前，先在控制台确认自己站在正确的分支上，且工作区没有半截未提交的零散改动，避免一会儿和合并内容搅成一团：

```bash title="终端"
git switch master
git status
```

确认输出 `nothing to commit, working tree clean` 后，核对一眼远程仓库配置：

```bash title="终端"
git remote -v
```

```text frame="none"
origin    https://github.com/<your-name>/Firefly.git (fetch)
origin    https://github.com/<your-name>/Firefly.git (push)
upstream  https://github.com/CuteLeaf/Firefly.git (fetch)
upstream  https://github.com/CuteLeaf/Firefly.git (push)
```

这里有个以前没细想过的常识：**`origin` 和 `upstream` 都不是 Git 的保留关键字**，只是远程地址的别名——`origin` 是 `git clone` 默认起的名字，指向我自己的仓库；`upstream` 是我自己加的习惯叫法，指向 Firefly 官方仓库。同样地，`master` 是本地分支，而 `upstream/master` 只是本地记录的“上次同步时，官方 `master` 停在哪个提交”。

因此拉取上游更新时，我没有直接敲 `git pull`，而是先把动作拆开：

```bash title="终端"
git fetch upstream
git log --graph --oneline --decorate --all -20
```

`git fetch upstream` 只负责把官方新提交下载到本地并推进 `upstream/master` 指针，绝不会擅自改动我的工作区。紧接着用 `git log --graph` 扫一眼拓扑，分叉局面就摊在了眼前：从共同祖先 `C` 开始，官方沿着 `D → E → F` 继续开发，我这边也独立攒下了 `X → Y`。

摆在面前的两条路——`merge --no-ff` 与 `rebase`——可以点下面标签页原地切开对比：

::: code-group labels=[当前分叉状态, git merge --no-ff（本次选择）, git rebase（对比参考）]

```text "HEAD"
              X --- Y             <-- master (HEAD)
             /
A --- B --- C
             \
              D --- E --- F       <-- upstream/master
```

```text ins="M   <-- master (HEAD)"
              X --- Y -----------+
             /                    \
A --- B --- C                      M   <-- master (HEAD)
             \                    /
              D --- E --- F -----+     <-- upstream/master
```

```text "HEAD" ins="X' --- Y'"
A --- B --- C --- D --- E --- F --- X' --- Y'   <-- master (HEAD)
                              |
                              +-- upstream/master
```

:::

- **`git rebase upstream/master`**：把我的 `X`、`Y` 拆下来，重新逐个重放到 `F` 后面变成新的 `X'`、`Y'`。提交线会拉成一条极其干净的直线，代价是重写了原有提交的 Hash，也抹掉了“两边曾并行演进”的历史痕迹。
- **`git merge --no-ff upstream/master`**：保留双方原有提交不动，在汇合处生成一个握着两个父提交的 Merge Commit（`M`）。

对我而言，维护一个长期魔改的个人站点，Git 图里清清楚楚留着“哪天从官方分叉、各自走了多远、又在哪个节点重新汇合”，比一条假装从未分叉过的线性历史更有参考价值。特意加上 `--no-ff`，则是为了确保哪怕某次我本地恰好没有新提交、满足 Fast-forward 条件，Git 也会老老实实留下一颗合并节点，标记这里做过一次上游同步。而且 `merge` 只在顶部追加新提交，不改写旧历史，推回 `origin` 时普通 `git push` 即可，不用碰强推。

---

# 第二步：发起合并，接住控制台的六个冲突

定好路线，直接在控制台敲下合并命令：

```bash title="终端"
git merge --no-ff upstream/master
```

Git 自动合掉了绝大部分无歧义的文件，随后在六个文件处停了下来，终端给出如下冲突提示：

```text title="终端输出" {5}
Auto-merging src/components/layout/Footer.astro
CONFLICT (content): Merge conflict in src/components/layout/Footer.astro
Auto-merging src/config/FooterConfig.html
CONFLICT (content): Merge conflict in src/config/FooterConfig.html
CONFLICT (modify/delete): src/config/footerConfig.ts deleted in upstream/master and modified in HEAD.
Auto-merging src/config/navBarConfig.ts
CONFLICT (content): Merge conflict in src/config/navBarConfig.ts
Auto-merging src/config/profileConfig.ts
CONFLICT (content): Merge conflict in src/config/profileConfig.ts
Auto-merging src/config/siteConfig.ts
CONFLICT (content): Merge conflict in src/config/siteConfig.ts
Automatic merge failed; fix conflicts and then commit the result.
```

第一次看到 `Automatic merge failed`，很容易下意识以为“合并炸了”。其实恰恰相反：Git 已经把所有能自动推导的部分全部合完，只在这六个存在多种合理结果的位置停下来，把拍板权交回给开发者。

紧接着立刻跑一遍 `git status`——**整个解冲突期间，`git status` 就是最可靠的仪表盘**，能一眼看清哪些文件属于双方改动重叠（`both modified`），哪些属于一方修改、另一方删除（`deleted by them`）：

```bash title="终端"
git status
```

```text title="终端输出" {10}
On branch master
You have unmerged paths.
  (fix conflicts and run "git commit")
  (use "git merge --abort" to abort the merge)

Unmerged paths:
  (use "git add/rm <file>..." as appropriate to mark resolution)
	both modified:   src/components/layout/Footer.astro
	both modified:   src/config/FooterConfig.html
	deleted by them: src/config/footerConfig.ts
	both modified:   src/config/navBarConfig.ts
	both modified:   src/config/profileConfig.ts
	both modified:   src/config/siteConfig.ts
```

如果解到一半发现方向彻底搞拧了、想推倒重来，随时可以按提示执行 `git merge --abort`，仓库会干脆退回合并开始前的状态，比手工乱改安全得多。

---

# 第三步：打开 VS Code，逐一拆解三类冲突

接下来切进 VS Code 处理这五个 `both modified` 的内容冲突：打开左侧边栏的 **Source Control（源代码管理）** 面板，在 **Merge Changes（合并更改）** 列表里逐个点开冲突文件，再点击编辑器右下角的 **Open in Merge Editor**。

三窗格视图里最关键的是分清三个位置：
- **`Incoming`（左上）**：正在被合入的 `upstream/master`；
- **`Current`（右上）**：我当前检出的 `master`；
- **`Result`（下方）**：真正会写进最终 Merge Commit 的结果。

需要留个心眼：**`Current` 和 `Incoming` 是相对概念**——这次站在 `master` 上合 `upstream/master`，所以 `Current` 是我的、`Incoming` 是官方的；换个方向合并两者就会对调。更重要的是，**`Result` 既不必照抄 `Current`，也不必全盘吞下 `Incoming`**，完全可以按需吸收两边后手工微调。改妥并点击右下角 **Complete Merge** 后，VS Code 会把 `Result` 写入磁盘并自动替你执行 `git add`（如果习惯在终端掌控节奏，也可以手动编辑保存后执行 `git add <file>`）。

顺着六个文件挨个处理下去，刚好撞上了上游同步里最具代表性的三种冲突。

## 1. `siteConfig.ts` 与 `profileConfig.ts`：保留个人站点配置

打开 `siteConfig.ts`，官方那边写着 `title: "Firefly"`、导航栏标题 `"Firefly Blog"`，我这边则是 `"Nightbug Inn"`，连带着站点 URL、副标题、简介、关键词、主题色、页面开关、文章列表布局、Bilibili UID 和建站时间全都不一样；`profileConfig.ts` 同理，一边是主题作者的头像与社交链接，另一边是我自己的资料。

这里压根不存在“官方更新得更晚，所以官方更对”——它们只是**官方默认值与个人站点数据不同**。动手前先认清文件职责：凡是个人配置，以自己这侧为准（只扫一眼官方有没有新增必须补上的新字段）。我在 Merge Editor 里选择保留 `Current`，点击 **Complete Merge** 完成这两个文件的暂存。

## 2. `navBarConfig.ts`：语法合法、冲突清零，逻辑照样可以错

轮到 `navBarConfig.ts` 时，我切实体会到了自动拼接的暗坑。我的导航栏新增了“足迹”“娱乐”“关于本站”等分组，把仓库换成了自己的 GitHub 并加上了 Bilibili；官方新版则保留着官方的 GitHub / Gitee 入口。

在 Merge Editor 里顺手勾选合并块时，结果区里居然拼出了这样一段代码：

```ts title="src/config/navBarConfig.ts" {4}
{
    name: "Bilibili",
    // ...
    icon: "fa7-brands:gitee",
}
```

它没有任何残留的 `<<<<<<<` 标记，TypeScript 语法检查也能一路绿灯通过，可渲染到网页上就是顶着 Gitee 图标的 Bilibili 按钮。**Merge Editor 只管摆平文本冲突，编译器只管拦住语法错误，业务逻辑对不对，终究只能靠人眼核对和本地预览兜底。** 发现这个错位后，我直接在 `Result` 窗格里改回了自己完整的导航配置，再点击 **Complete Merge**。

## 3. Footer 三文件：真正的架构迁移与 `modify/delete` 冲突

整场合并最值回票价的案例藏在 Footer 上。单看 `FooterConfig.html`、`Footer.astro`、`footerConfig.ts` 里的哪一个都容易选错，把三份摆在一起，官方的改动意图才彻底明朗。

先看 `FooterConfig.html`：官方最新版几乎只是一段注释占位，而我的版本已经填进了完整的自定义页脚样式、徽章、Astro / Tailwind / Twikoo / Algolia 标识、备案区、运行时间脚本以及 `__THEME_VERSION__` 占位符。这里毫无疑问保留 `Current` 并 **Complete Merge**。

真正的架构变化在 `Footer.astro` 和 `footerConfig.ts`。旧版 Firefly 中，`Footer.astro` 先从 `@/config` 导入 `footerConfig`，判断 `if (footerConfig.enable)` 为真才去读 `FooterConfig.html`；官方新版则直接移除了 `footerConfig.ts` 这层中间开关，让 `Footer.astro` 直接读取 `FooterConfig.html`，并顺手升级了 DOM 结构与异常处理：

```mermaid
flowchart LR
    classDef old fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef newc fill:#dcfce7,stroke:#16a34a,color:#14532d

    subgraph OLD["旧版结构（我的分支）"]
        A1["footerConfig.ts"]:::old --> A2["footerConfig.enable 开关"]:::old --> A3["Footer.astro"]:::old --> A4["FooterConfig.html"]:::old
    end
    subgraph NEW["新版结构（官方 upstream）"]
        B1["Footer.astro"]:::newc --> B2["直接读取"]:::newc --> B3["FooterConfig.html"]:::newc
    end
```

难办之处在于，我的旧 `Footer.astro` 里还多写了一段官方没有的功能——从 `package.json` 读出主题版本号，把 `FooterConfig.html` 里的占位符替换成真实版本：

```ts
customFooterHtml = customFooterHtml.replace(
    /__THEME_VERSION__/g,
    themeVersion,
);
```

全选官方，版本号注入会丢；硬留旧版，又会被迫继续依赖已经废弃的 `footerConfig.ts`。于是我在 `Result` 窗格里手工做出了真正的第三版：先**拥抱官方新架构**，删去 `footerConfig` 导入与 `enable` 判断、采纳新版 DOM 与异常处理；同时把 `package.json` 读取与 `__THEME_VERSION__` 替换逻辑稳妥迁过来，保存后点击 **Complete Merge**。

理清了这一步，最后剩下的 `CONFLICT (modify/delete)` 也就水落石出了：`footerConfig.ts` 报 `deleted by them`，正是因为我这边改过它，而官方已经直接删掉了它。既然新架构已不再需要 `footerConfig.enable`，我的真实功能也已迁走，就不该凭“我改过，不能丢”的本能死守旧文件。回到控制台，敲下：

```bash
git rm src/config/footerConfig.ts
```

在冲突状态里，`git add` 意味着“我确认以当前文件内容作为冲突结果”；同理，这条 `git rm` 也不仅是删文件，而是在明确告诉 Git：**我选择“删除”作为这个 `modify/delete` 冲突的最终决议。**

---

# 第四步：验货、提交与推送

六个文件全部处理完毕，切回控制台先跑一遍 `git status` 确认没有漏网之鱼：

```bash
git status
```

```text
On branch master
All conflicts fixed but you are still merging.
  (use "git commit" to conclude merge)

Changes to be committed:
	modified:   src/components/layout/Footer.astro
	deleted:    src/config/footerConfig.ts
	...
```

看到 `All conflicts fixed` 先别急着提交——吸取前面 `navBarConfig.ts` 的教训，先在本地跑一次类型检查与构建/预览，打开浏览器亲眼确认导航栏图标、站点信息、自定义页脚以及版本号注入全都正常渲染，没有静默翻车。

验货无误后，正式落盘生成 Merge Commit 并推送到个人远程：

```bash
git commit
```

执行后终端会拉起默认编辑器，里面已经预填好标准的合并提交信息（如 `Merge remote-tracking branch 'upstream/master'`），确认无误保存退出，本次合并提交 `dcaed5bc` 正式写入历史。紧接着推送并验收最终提交图：

```bash
git push origin master
git log --graph --oneline --decorate -10
```

> [!TIP]
> 走 `merge` 路线不会改写已有提交，所以直接 `git push` 就能顺利推送。如果日后你在个人分支上选用 `rebase` 整理已推送过的提交、确实需要覆盖远程历史时，务必优先使用 `git push --force-with-lease` 而非裸 `--force`——前者会在推送前检查远程分支是否被他人推进过，大幅降低误覆盖风险。

---

# 第五步：事后用 `^1` / `^2` 与 `worktree` 摊开三个版本复盘

提交完成后，回头看 `dcaed5bc` 这颗 Merge Commit，我才真正体会到 Git 历史图的威力。普通提交只有一个父节点，而 `dcaed5bc` 牢牢攥着两个父指针：
- **`dcaed5bc^1`**：合并前我自己的 `master`；
- **`dcaed5bc^2`**：本次合入的 `upstream/master`。

即便工作区早已推进到最新版、连 `footerConfig.ts` 都被删了，只要曾经提交进历史，三个时刻的任意文件都随时可调。比如想单独对比 `Footer.astro` 的前世今生，三条命令直接读取，完全不用切分支：

```bash
git show dcaed5bc^1:src/components/layout/Footer.astro   # 合并前的个人旧版
git show dcaed5bc^2:src/components/layout/Footer.astro   # 当时的官方新版
git show dcaed5bc:src/components/layout/Footer.astro     # 最终融合版
```

如果要跨文件对照整棵项目目录树，反复 `checkout` 既麻烦又容易弄脏工作区。更顺手的是用 **`git worktree`**，在同一份 `.git` 对象库上临时开出两个并行的历史目录：

```bash
git worktree add ../Firefly-before-merge dcaed5bc^1
git worktree add ../Firefly-upstream dcaed5bc^2
```

跑完之后，桌面上同时摊开了三个彼此隔离、却共享同一套 Git 对象库的目录：

```mermaid
flowchart LR
    classDef repo fill:#f3e8ff,stroke:#9333ea,color:#581c87
    classDef wt fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef main fill:#dcfce7,stroke:#16a34a,color:#14532d

    REPO[".git 共享对象库"]:::repo --> W1["Firefly（当前 master / 最终 Result）"]:::main
    REPO --> W2["Firefly-before-merge（dcaed5bc^1 / Current）"]:::wt
    REPO --> W3["Firefly-upstream（dcaed5bc^2 / Incoming）"]:::wt
```

那两个临时目录直接检出的是具体 Commit Hash 而非分支名，因此会处于 **`detached HEAD`** 状态——这并不是报错，用来只读复盘历史快照再合适不过（如果哪天打算基于旧提交继续开发，执行 `git switch -c <新分支名>` 拉出一条分支即可）。

复盘完毕后，交给 Git 自己把临时目录收拾干净：

```bash
git worktree list
git -C ../Firefly-before-merge status
git -C ../Firefly-upstream status
git worktree remove ../Firefly-before-merge
git worktree remove ../Firefly-upstream
```

要是手快直接从资源管理器里删掉了目录，补一句 `git worktree prune` 就能清理残留登记。

> [!NOTE]
> **删除 worktree 不会删掉任何历史提交**，它只是撤掉了指向历史节点的临时工作目录。反过来也要记牢：Git 能随时捞回来的，只有**已经 `commit` 进历史的内容**。只停留在工作区里、从未提交过的改动一旦被覆盖，Git 自己也无能为力——阶段性工作及时提交，本质上是给自己留一块随时能回溯的存档点。

---

# 复盘沉淀：四条冲突判断顺序与认知转变

走完这一整套流程，最值得以后每次同步上游前翻看一眼的，是下面四条判断顺序：

1. **先定性质：个人配置，还是公共逻辑？** 站点标题、个人资料、自定义导航这类站点数据，优先保自己，只留意上游是否新增了必填字段。
2. **再看意图：改默认值，还是动架构？** 遇到跨文件联动或 `modify/delete` 冲突，先把相关文件并排读完，搞清上游是不是在重构，再决定留还是删。
3. **分清该留“功能”还是留“旧实现”。** Footer 里我真正要保的是“版本号自动注入”这项能力，而不是已被淘汰的 `footerConfig.ts` 旧外壳。
4. **冲突清零不等于完工。** 动过配置数组、对象和组件模板后，务必跑一遍本地构建与页面预览，再落盘 `git commit`。

以前脑子里装的是一串孤立口诀——`add`、`commit`、`push`，碰上报错只能照网上的命令盲试。这一趟亲手走下来，把提交节点、父指针、分支引用和有向无环图（DAG）真正串成一体后，很多行为突然全都成了可以推导的常识：`fetch` 不动工作区是因为它只更新远程对象与跟踪引用；`rebase` 会变 Hash 是因为换了父节点重新生成提交；`dcaed5bc^1` 和 `^2` 能分别回到旧版与官方版是因为 Merge Commit 真的握着两个父指针；被删掉的 `footerConfig.ts` 还能随时调出，是因为旧提交的树对象依然完好无损。

下一次终端里再蹦出满屏 `CONFLICT` 时，大概不会再觉得是“Git 报错了”。它不过是在替两边递话：两条路线各自往前走了一段，接下来你想让这个项目长成什么样，该由你来拍板了。

---

# 参考资料

1. **Scott Chacon & Ben Straub — *Pro Git*（第 2 版），第 3 章《Git 分支》**  
   系统讲解了分支指针本质、三方合并（Three-way Merge）、Fast-forward 与 Rebase 对提交图结构的影响。  
   [Pro Git：Git Branching](https://git-scm.com/book/en/v2/Git-Branching-Basic-Branching-and-Merging)

2. **Git 官方手册 — `git-merge`**  
   详述 `--no-ff`、`--abort`、冲突标记以及合并提交双父节点行为的权威命令参考。  
   [Git Documentation：git-merge](https://git-scm.com/docs/git-merge)

3. **Git 官方手册 — `git-worktree`**  
   涵盖多工作目录并行检出、detached HEAD 使用方式，以及 `list`、`remove`、`prune` 等清理子命令规范。  
   [Git Documentation：git-worktree](https://git-scm.com/docs/git-worktree)

4. **Git 官方手册 — `gitrevisions`**  
   定义 `^1`、`^2` 等祖先引用语法，以及 `git show <commit>:<path>` 读取历史树对象的精确规则。  
   [Git Documentation：gitrevisions](https://git-scm.com/docs/gitrevisions)

5. **Git 官方手册 — `git-push`**  
   说明远程推送机制以及 `--force-with-lease` 相比裸 `--force` 在防覆盖保护上的差异。  
   [Git Documentation：git-push](https://git-scm.com/docs/git-push)
