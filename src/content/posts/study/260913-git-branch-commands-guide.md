---
title: "Git Branch 常用内容"
published: 2026-09-13
tags: [Git]
description: "本文整理 Git 中常用的分支相关命令。"
category: 学习
---

这是一份面向日常开发的 Git 分支命令可视化速查手册。每条会改变提交树或指针位置的命令，都配了笔直对齐的交互式 **“执行前 ↔ 执行后”** 标签页——直接点击顶部 Tab 原地切换，就能像翻两帧动画一样看清提交节点与指针究竟动了哪里。

---

# 快速查找与读图约定

全篇所有树状图统一使用下面这套简洁直观的标记：
- `A --- B --- C`：笔直的提交演进链（从旧到新）；
- `<-- master` / `+-- dev`：分支指针指向的提交节点；
- **普通高亮**：当前 `HEAD` 所在位置；**绿色高亮**：本次操作新生成的提交或新移动到的指针；**红色高亮**：被移除的指针或脱离分支的旧提交。

| 分类 | 操作 | 常用命令 |
| --- | --- | --- |
| **查看与比较** | [查看分支](#view-branches) | `git branch` / `-r` / `-a` / `-vv` |
|  | [查看分支图](#view-graph) | `git log --graph --oneline --decorate --all` |
|  | [比较提交与文件差异](#compare-branches) | `git log A..B` / `git diff A..B` / `git diff A...B` |
|  | [查看共同祖先](#merge-base) | `git merge-base A B` |
|  | [查看操作历史](#reflog) | `git reflog` |
| **本地分支管理** | [创建分支](#create-branch) | `git branch <branch>` / `git switch -c <branch>` |
|  | [切换分支](#switch-branch) | `git switch <branch>` / `git switch -` |
|  | [从指定提交创建分支](#create-from-commit) | `git branch <branch> <commit>` |
|  | [重命名分支](#rename-branch) | `git branch -m <new-name>` |
|  | [删除本地分支](#delete-local) | `git branch -d <branch>` / `-D` |
| **分支整合与历史调整** | [合并分支](#merge-branch) | `git merge <branch>` / `--no-ff` |
|  | [Rebase](#rebase) | `git rebase <branch>` |
|  | [Cherry-pick](#cherry-pick) | `git cherry-pick <commit>` |
|  | [Reset](#reset) | `git reset --soft` / `--mixed` / `--hard` |
| **远程仓库与同步** | [管理远程仓库](#remote-repo) | `git remote -v` / `git remote add` |
|  | [Fetch 获取更新](#fetch) | `git fetch <remote>` / `--prune` |
|  | [Pull 拉取整合](#pull) | `git pull` / `git pull --rebase` |
|  | [推送与上游跟踪](#push-upstream) | `git push -u` / `--force-with-lease` / `--set-upstream-to` |
|  | [删除远程分支](#delete-remote) | `git push <remote> --delete <branch>` |
| **过程控制与临时保存** | [冲突中断控制](#process-control) | `merge` / `rebase` / `cherry-pick` 的 `--continue` / `--abort` |
|  | [Stash 暂存](#stash) | `git stash push -u -m` / `list` / `apply` / `pop` |
|  | [Worktree 多工作目录](#worktree) | `git worktree add` / `list` / `remove` |

---

# 查看与比较

只读检查命令不会改动提交树，适合在合并、变基或删分支前摸清现场。

<a id="view-branches"></a>
## 查看分支

```bash
git branch       # 查看本地分支（* 标记当前所在分支）
git branch -r    # 查看远程跟踪分支（如 origin/master、upstream/master）
git branch -a    # 同时查看本地与远程跟踪分支
git branch -vv   # 查看本地分支对应的提交、上游跟踪关系及领先/落后数
```

`git branch -vv` 示例输出：

```text frame="none"
* master  2bd887e8 [origin/master] Merge upstream/master
  dev     a1234567 [origin/dev: ahead 2] feat: add search filter
```

<a id="view-graph"></a>
## 查看分支图

```bash
git log --graph --oneline --decorate --all -20
```

`--graph` 绘制提交拓扑，`--oneline` 压缩为单行，`--decorate` 标出 `HEAD`、分支和标签，`--all` 纳入所有本地及远程跟踪分支，末尾 `-20` 限制显示最近 20 条。

<a id="compare-branches"></a>
## 比较提交与文件差异

**`..`（两点）** 和 **`...`（三点）** 在 `git log` 与 `git diff` 里的语义刚好相反，最容易记混：

| 命令 | 实际含义 | 典型用途 |
| --- | --- | --- |
| `git log A..B --oneline` | `B` 里有、但 `A` 里还没有的提交 | 合并前看清对方新增了哪些 commit |
| `git log A...B --oneline --left-right` | 两侧各自独有的提交（`<` 属 `A`，`>` 属 `B`） | 一次看清分叉后两边各改了什么 |
| `git diff A..B` | 等价于 `git diff A B`，直接比较两分支**最新快照**总差异 | 检查两分支当前文件树的绝对差别 |
| `git diff A...B` | 比较 `merge-base(A, B)` 到 `B` 的差异 | **只看 `B` 自从分叉后改了什么**（提 PR / 合并前最常用） |

```bash
git log master..upstream/master --oneline   # upstream/master 有、master 没有的提交
git diff master...upstream/master           # 仅查看 upstream/master 分叉后的改动
```

<a id="merge-base"></a>
## 查看共同祖先

```bash
git merge-base master upstream/master
```

返回两条分支最近的共同祖先 Commit ID（下图中两条路线分道扬镳的节点 `B`）：

```text frame="none" ins=" B "
A --- B --- C          <-- master
       \
        D --- E        <-- upstream/master
```

<a id="reflog"></a>
## 查看操作历史

```bash
git reflog
```

记录本地 `HEAD` 与分支指针的近期移动轨迹（可达提交默认保留 90 天，脱离分支的不可达提交默认保留 30 天）。执行 `reset --hard`、失败的 `rebase` 或误删分支后，第一时间靠它找回事故前的 Commit ID：

```text frame="none"
a1b2c3d HEAD@{0}: merge feature
d4e5f6a HEAD@{1}: commit: update implementation
7a8b9c0 HEAD@{2}: checkout: moving from feature to master
```

---

# 本地分支管理

Git 2.23 起引入了职责清晰的 `git switch`（专管切分支）与 `git restore`（专管恢复文件），取代了身兼数职的旧版 `git checkout`。

<a id="create-branch"></a>
## 创建分支

```bash
git branch dev                          # 仅在当前提交添一个 dev 指针，HEAD 留在原分支
git switch -c dev                       # 创建 dev 并立即把 HEAD 切过去（旧版：git checkout -b dev）
git switch -c feature upstream/master   # 从指定起点创建新分支并切换
```

点击标签页，对比 `git branch` 与 `git switch -c` 对 `HEAD` 的不同影响：

::: code-group labels=[执行前, git branch dev, git switch -c dev]

```text "HEAD"
A --- B --- C   <-- master (HEAD)
```

```text "HEAD" ins="+-- dev"
A --- B --- C   <-- master (HEAD)
            |
            +-- dev              (仅添指针，HEAD 不动)
```

```text ins="+-- dev (HEAD)"
A --- B --- C   <-- master
            |
            +-- dev (HEAD)       (创建并切换 HEAD)
```

:::

<a id="switch-branch"></a>
## 切换分支

```bash
git switch dev    # 切换到已有分支（旧版：git checkout dev）
git switch -      # 切回上一次所在的分支
```

切分支不改动任何提交节点，只把 `HEAD` 从原分支跳到目标分支，并同步工作区文件：

::: code-group labels=[执行前, 执行后（git switch dev）]

```text "HEAD"
A --- B --- C   <-- master (HEAD)
            |
            +-- dev
```

```text ins="dev (HEAD)"
A --- B --- C   <-- master
            |
            +-- dev (HEAD)
```

:::

<a id="create-from-commit"></a>
## 从指定提交创建分支

```bash
git branch recovery abc1234
```

直接把新分支指针钉在任意历史提交上，常用来配合 `git reflog` 捞回误删的分支，或基于历史发布点拉临时修复分支：

::: code-group labels=[执行前, 执行后（git branch recovery abc1234）]

```text "HEAD"
A --- B --- C --- D   <-- master (HEAD)
      |
   abc1234
```

```text "HEAD" ins="+-- recovery"
A --- B --- C --- D   <-- master (HEAD)
      |
      +-- recovery    (指向 abc1234，HEAD 不动)
```

:::

<a id="rename-branch"></a>
## 重命名分支

```bash
git branch -m main           # 重命名当前分支
git branch -m master main    # 重命名指定的其他分支
```

提交链原封不动，仅更换分支指针的名称：

::: code-group labels=[执行前, 执行后（git branch -m main）]

```text "HEAD" del="master"
A --- B --- C   <-- master (HEAD)
```

```text "HEAD" ins="main"
A --- B --- C   <-- main (HEAD)
```

:::

<a id="delete-local"></a>
## 删除本地分支

```bash
git branch -d dev    # 安全删除：仅当 dev 已合入当前分支（或上游）时才放行
git branch -D dev    # 强制删除：跳过未合并检查，直接移除分支引用
```

对比安全删除（`-d`）与强制删除（`-D`）在树上的差别：

::: code-group labels=[已合并：-d 安全删除前, 已合并：-d 删除后, 未合并：-d 拒绝 / -D 强删前, 未合并：-D 强删后]

```text "HEAD"
A --- B --- C --------- M   <-- master (HEAD)
       \               /
        D ----------- E     <-- dev（已合入 master）
```

```text "HEAD" del="dev 指针已安全移除"
A --- B --- C --------- M   <-- master (HEAD)
       \               /
        D ----------- E     (dev 指针已安全移除，提交保留在历史中)
```

```text "HEAD"
A --- B --- C   <-- master (HEAD)
             \
              D <-- dev（尚有未合并提交，-d 会直接拒绝）
```

```text "HEAD" del="D (原 dev 已脱离)"
A --- B --- C   <-- master (HEAD)
             \
              D (原 dev 已脱离)   GC 前可靠 reflog 找回
```

:::

> [!WARNING]
> `git branch -D` 会直接忽略“尚有未合并提交”的保护检查。如果误删，在 Git 触发垃圾回收前仍可通过 `git reflog` 找到 `D` 的 Commit ID，再用 `git branch dev <commit>` 把分支救回来。

---

# 分支整合与历史调整

<a id="merge-branch"></a>
## 合并分支

```bash
git switch master
git merge dev           # 默认合并：可快进时直接前移指针，分叉时生成 Merge Commit
git merge --no-ff dev   # 即使可快进，也强制生成 Merge Commit 保留分支合并记录
```

当 `master` 落后于 `dev` 且自身没有新提交时，Fast-forward 与 `--no-ff` 会得到截然不同的树：

::: code-group labels=[执行前, Fast-forward（默认）, git merge --no-ff dev]

```text "HEAD"
A --- B --- C --- D --- E   <-- dev
            |
            +-- master (HEAD)
```

```text ins="master (HEAD)"
A --- B --- C --- D --- E   <-- master (HEAD), dev
```

```text ins="M   <-- master (HEAD)"
A --- B --- C --------- M   <-- master (HEAD)
             \         /
              D ----- E     <-- dev
```

:::

如果两条分支在共同祖先 `B` 之后各自都有新提交，普通 `git merge dev` 也会执行三方合并，自动生成双父节点 Merge Commit `M`：

::: code-group labels=[分叉合并前, 执行后（git merge dev）]

```text "HEAD"
A --- B --- C         <-- master (HEAD)
       \
        D --- E       <-- dev
```

```text ins="M   <-- master (HEAD)"
A --- B --- C --------- M   <-- master (HEAD)
       \               /
        D ----------- E     <-- dev
```

:::

<a id="rebase"></a>
## Rebase

```bash
git switch dev
git rebase master
```

将当前分支分叉之后的独有提交拆下来，按顺序重新应用到目标分支顶部，生成新的 `D'`、`E'` 并拉直历史（原来的 `D`、`E` 脱离分支引用）：

::: code-group labels=[执行前, 执行后（git rebase master）]

```text "HEAD"
A --- B --- C         <-- master
       \
        D --- E       <-- dev (HEAD)
```

```text "HEAD" ins="D' --- E'" del="D --- E"
A --- B --- C --- D' --- E'   <-- dev (HEAD)
       \    |
        \   +-- master
         \
          D --- E             (原提交已脱离，Commit ID 已改变)
```

:::

> [!WARNING]
> Rebase 会为重放的提交生成全新 Commit ID，属于**改写历史**。在尚未推送的个人特性分支上整理提交很顺手；但对已经推送且多人共用的公共分支执行 Rebase，会直接打乱协作者的提交历史。

<a id="cherry-pick"></a>
## Cherry-pick

```bash
git switch master
git cherry-pick <E的CommitID>
```

只把另一条分支上的单个（或数个）提交复制到当前分支顶部形成新提交 `E'`，而不把整条 `dev` 分支合进来：

::: code-group labels=[执行前, 执行后（git cherry-pick E）]

```text "HEAD" ins=" E "
A --- B --- C             <-- master (HEAD)
       \
        D --- E --- F     <-- dev
```

```text "HEAD" ins="E'"
A --- B --- C --- E'      <-- master (HEAD)
       \
        D --- E --- F     <-- dev（保持不变）
```

:::

<a id="reset"></a>
## Reset

`git reset` 会直接把当前分支指针往回退，原来的顶部提交脱离当前分支：

::: code-group labels=[执行前, 执行后（git reset HEAD~1）]

```text "HEAD"
A --- B --- C   <-- master (HEAD)
```

```text "HEAD" ins=" B " del="C (已脱离)"
A --- B --- C (已脱离)   已提交内容可靠 reflog 找回
      |
      +-- master (HEAD)
```

:::

三种模式的区别在于回退指针的同时，要不要连带重置暂存区和工作区：

| 命令 | 分支指针（HEAD） | 暂存区（Index） | 工作区（Working Tree） | 典型用途 |
| --- | --- | --- | --- | --- |
| `git reset --soft HEAD~1` | 回退 | 保留改动（已暂存） | 保留改动 | 重写提交信息或合并最近几次提交 |
| `git reset --mixed HEAD~1`（默认） | 回退 | 重置到目标提交 | 保留改动（未暂存） | 撤销提交并重新挑选要暂存的文件 |
| `git reset --hard <commit>` | 回退 | 重置到目标提交 | **强制覆盖为目标提交** | 彻底丢弃当前分支上的未保留改动 |

> [!CAUTION]
> `git reset --hard` 会直接清空工作区与暂存区里尚未提交的修改，且**未提交的改动无法靠 `git reflog` 恢复**。执行前务必先用 `git status` 确认没有需要留下的半成品。

---

# 远程仓库与同步

<a id="remote-repo"></a>
## 管理远程仓库

```bash
git remote -v                                                # 查看所有远程仓库名称与地址
git remote add upstream https://github.com/official/repo.git # 添加上游远程仓库
```

`origin` 与 `upstream` 都是约定俗成的别名：`origin` 通常指自己的远程仓库，`upstream` 常用于指向开源项目的官方源仓库。

<a id="fetch"></a>
## Fetch 获取更新

```bash
git fetch upstream           # 拉取官方最新提交并推进 upstream/*，不动本地分支与工作区
git fetch --prune            # 拉取的同时清理远程已删除、但本地残留的跟踪分支
```

`git fetch` 只把远程新提交拉到本地并推进 `upstream/master`，**本地 `master` 和 `HEAD` 纹丝不动**：

::: code-group labels=[执行前, 执行后（git fetch upstream）]

```text "HEAD"
A --- B --- C   <-- master (HEAD), upstream/master
```

```text "HEAD" ins="D --- E   <-- upstream/master"
A --- B --- C --- D --- E   <-- upstream/master
            |
            +-- master (HEAD)   (本地分支与工作区未改动)
```

:::

同步上游项目时，把 `git fetch upstream` 和 `git merge --no-ff upstream/master` 拆成两步执行，比直接 `pull` 更便于先看清分叉再决定策略。如果想看真实项目中从 `fetch`、VS Code 解冲突到 `worktree` 复盘的完整演练，可以参考前一篇 [一次 Git 上游分支合并记录](/posts/study/260912-git-upstream-merge-practice/)。

<a id="pull"></a>
## Pull 拉取整合

```bash
git pull                     # 默认等价于 fetch + merge（受 pull.rebase 配置影响）
git pull --rebase            # 拉取后以 Rebase 方式把本地提交重放到远程顶部
```

当本地 `master`（`E --- F`）与远程 `origin/master`（`D`）已经分叉时，两种 `pull` 方式的树状结果对照：

::: code-group labels=[分叉现状, git pull（fetch + merge）, git pull --rebase]

```text "HEAD"
A --- B --- D         <-- origin/master（远程新提交）
       \
        E --- F       <-- master (HEAD)
```

```text ins="M   <-- master (HEAD)"
            +-- origin/master
            |
A --- B --- D ----------- M   <-- master (HEAD)
       \                 /
        E ------------- F
```

```text "HEAD" ins="E' --- F'"
A --- B --- D --- E' --- F'   <-- master (HEAD)
            |
            +-- origin/master
```

:::

<a id="push-upstream"></a>
## 推送与上游跟踪

```bash
git push -u origin dev                              # 首次推送并建立上游跟踪，后续可直接 git push / pull
git push origin master                              # 推送本地 master 到 origin
git push --force-with-lease origin dev              # Rebase 改写个人分支后的安全强推
git branch --set-upstream-to=origin/master master   # 手动为本地分支绑定上游跟踪关系
git branch --unset-upstream                         # 取消当前分支的上游跟踪关系
```

执行 `git push -u origin dev` 前后的变化：

::: code-group labels=[首次推送前, 执行后（git push -u origin dev）]

```text "HEAD"
A --- B --- C   <-- dev (HEAD)   (远程尚无 origin/dev)
```

```text "HEAD" ins="origin/dev（已绑定上游跟踪）"
A --- B --- C   <-- dev (HEAD)
            |
            +-- origin/dev（已绑定上游跟踪）
```

:::

> [!TIP]
> 个人分支做过 `rebase` 后如需覆盖远程，始终优先用 `--force-with-lease` 代替裸 `--force`。它会在推送前校验远程分支是否仍停留在你上次拉取的位置，避免把协作者刚推上去的新提交直接抹掉。

<a id="delete-remote"></a>
## 删除远程分支

```bash
git push origin --delete dev
```

删除远程仓库里的 `dev` 分支（不会自动删掉本地的 `dev`，本地仍需另行执行 `git branch -d dev`）。

---

# 过程控制与临时保存

<a id="process-control"></a>
## 冲突中断控制

`merge`、`rebase` 与 `cherry-pick` 遇到冲突暂停时，操作套路一致——先用 `git status` 看清未解决路径，改完文件后 `git add <file>`（接受删除则 `git rm <file>`），再继续或撤回：

| 操作 | 解决冲突后继续 | 跳过当前提交 | 放弃并回到操作前 |
| --- | --- | --- | --- |
| **Merge** | `git merge --continue`（或 `git commit`） | — | `git merge --abort` |
| **Rebase** | `git rebase --continue` | `git rebase --skip` | `git rebase --abort` |
| **Cherry-pick** | `git cherry-pick --continue` | `git cherry-pick --skip` | `git cherry-pick --abort` |

> [!WARNING]
> `git rebase --skip` 会直接丢弃当前正在重放的那个提交里的全部修改，仅在确认该提交的改动已被目标分支吸收或确实不再需要时使用。

<a id="stash"></a>
## Stash 暂存

手头改到一半、还不够做一次正式提交，却需要临时切分支处理其他任务时，用 `git stash` 暂存工作区：

```bash
git stash push -m "WIP: refactor navbar"   # 暂存已跟踪文件的修改并附说明
git stash push -u -m "WIP: new component"  # -u 同时纳入尚未 git add 的新建未跟踪文件
git stash list                             # 查看暂存栈列表
git stash apply                            # 恢复最近一次暂存，但保留在栈中以便复用
git stash pop                              # 恢复最近一次暂存并从栈中移除（若冲突则不会自动移除）
git stash drop stash@{0}                   # 手动删除指定暂存记录
```

<a id="worktree"></a>
## Worktree 多工作目录

如果不想反复 `stash` 或来回切换分支，可以用 `git worktree` 在隔壁目录同时检出另一条分支或历史提交：

```bash
git worktree add ../repo-hotfix main       # 在相邻目录检出 main 分支
git worktree list                          # 查看当前挂载的所有工作目录
git worktree remove ../repo-hotfix         # 用完后移除工作目录（不会删除任何提交）
```

---

# 参考资料

1. **Git 官方手册 — `git-branch`**  
   本地与远程跟踪分支的列出、创建、重命名、上游绑定及 `-d` / `-D` 删除规则完整规范。  
   [Git Documentation：git-branch](https://git-scm.com/docs/git-branch)

2. **Git 官方手册 — `git-switch`**  
   Git 2.23 引入的专职分支切换命令，涵盖 `-c` 创建切换、`-` 切回上一分支及起点指定。  
   [Git Documentation：git-switch](https://git-scm.com/docs/git-switch)

3. **Git 官方手册 — `git-diff`**  
   明确 `git diff A..B`（两分支最新快照对比）与 `git diff A...B`（共同祖先到目标分支对比）的差异。  
   [Git Documentation：git-diff](https://git-scm.com/docs/git-diff)

4. **Git 官方手册 — `git-merge`**  
   涵盖 Fast-forward、`--no-ff`、`--continue` 与 `--abort` 等合并行为及冲突处理机制。  
   [Git Documentation：git-merge](https://git-scm.com/docs/git-merge)

5. **Git 官方手册 — `git-rebase`**  
   说明提交重放、Commit ID 变更以及冲突中断时的 `--continue` / `--skip` / `--abort` 控制流。  
   [Git Documentation：git-rebase](https://git-scm.com/docs/git-rebase)

6. **Git 官方手册 — `git-reset`**  
   界定 `--soft`、`--mixed`、`--hard` 三种模式对 HEAD、暂存区与工作区的不同影响。  
   [Git Documentation：git-reset](https://git-scm.com/docs/git-reset)

7. **Git 官方手册 — `git-stash`**  
   记录工作区暂存栈用法，包括 `-u` 纳入未跟踪文件以及 `apply` 与 `pop` 的区别。  
   [Git Documentation：git-stash](https://git-scm.com/docs/git-stash)
