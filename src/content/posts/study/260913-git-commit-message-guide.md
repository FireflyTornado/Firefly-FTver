---
title: "Git Commit 常用内容"
published: 2026-09-13
tags: [Git]
description: "本文记录一些提交commit时会使用到的内容。"
category: 学习
---

写好 Commit Message 并不是为了强迫症式的“整齐好看”。当项目演进到几百个提交之后，一眼扫过 `git log` 能不能立刻定位某个功能从哪引入、哪个 Bug 何时修掉，甚至 CI 能不能自动生成 Changelog 和升级版本号，靠的全是提交信息里有没有稳定的结构。

当下工程界最通用的方案是 **Conventional Commits（约定式提交）**。下面从类型速查、易混边界、完整结构到原子化提交技巧，把日常写 Commit 最常翻查的内容一次理清。

---

# 常用提交类型速查

日常提交的第一步是定 `type`——用一两个单词概括这次变更的性质：

| 类型 | 核心用途 | 常见示例 |
| --- | --- | --- |
| `feat` | 新增面向用户或调用方的新功能 | `feat(search): add keyword filtering` |
| `fix` | 修复 Bug、异常行为或兼容性缺陷 | `fix(auth): handle expired refresh token` |
| `docs` | 仅修改文档或说明性注释，不改运行逻辑 | `docs(readme): update local setup steps` |
| `style` | 仅调整代码格式（缩进、空格、引号、换行），不影响逻辑 | `style: format source files with Biome` |
| `refactor` | 重构内部结构，既不新增功能也不修特定 Bug | `refactor(api): extract request validator` |
| `perf` | 专门以提升速度或降低资源消耗为目的的优化 | `perf(cache): avoid repeated file reads` |
| `test` | 新增、修改或整理测试代码与测试数据 | `test(auth): cover empty password case` |
| `build` | 修改构建系统、打包配置或外部依赖 | `build(vite): adjust production chunk split` |
| `ci` | 修改 CI/CD 流水线与自动化发布脚本 | `ci(github): run type-check on pull requests` |
| `chore` | 不归属上述主类的杂项维护（如 `.gitignore`、清理废弃文件） | `chore: remove unused legacy assets` |
| `revert` | 撤销之前的一次或多次提交（通常由 `git revert` 生成） | `revert: revert "feat(search): add keyword filtering"` |

不同项目有时还会按团队约定扩展 `security`、`deps`、`release` 等类型（但多数项目会把依赖升级归进 `build` 或 `chore(deps)`，版本发布归进 `chore(release)`）。Conventional Commits 规范本身只强制要求 `feat`、`fix` 与破坏性变更标记，其余类型只要在同一个仓库里保持前后一致即可。

这套分类不仅给人看，还能直接驱动 **SemVer（语义化版本，`MAJOR.MINOR.PATCH`）** 与自动化发布工具：

```mermaid
flowchart LR
    FIX["fix: 修复缺陷"] --> PATCH["PATCH 修订号 +1（如 1.2.3 → 1.2.4）"]
    FEAT["feat: 新增兼容功能"] --> MINOR["MINOR 次版本号 +1（如 1.2.3 → 1.3.0）"]
    BREAK["feat! / BREAKING CHANGE"] --> MAJOR["MAJOR 主版本号 +1（如 1.2.3 → 2.0.0）"]
```

---

# 最容易纠结的四组边界

真正在敲 `git commit` 时卡住的，很少是“新写个页面该不该写 `feat`”，而是下面这四组灰色地带：

## 1. `style` 还是 `fix` / `feat`？（代码格式 vs UI 视觉）

这是前端项目最高频的误用。规范里的 **`style` 指的是代码排版风格**（例如跑了一遍 Prettier / Biome、统一双引号或缩进），**不是 CSS 样式或页面视觉效果**。如果你调整了按钮对齐错位，应写 `fix(ui): correct button alignment`；如果给页面加了深色模式或新卡片样式，应写 `feat(ui): add dark mode`。

## 2. `build`、`ci` 还是 `chore`？

三者都在“业务代码之外”，按影响对象划清即可：
- 影响**代码怎么被编译、打包，或者增删升级依赖包**（`package.json`、`vite.config.ts`、`Cargo.toml`、`build.gradle`）→ 优先用 **`build`**；
- 影响**持续集成与自动部署流水线**（`.github/workflows/`、`.gitlab-ci.yml`）→ 用 **`ci`**；
- 既不改构建也不改流水线（改 `.gitignore`、删无用静态文件、整理本地辅助脚本）→ 用 **`chore`**。

## 3. `refactor` 还是 `fix` / `perf`？

判断标准看对外行为有没有实质变化：如果改完前后功能行为一致，只是拆了大函数、消除了重复代码、理顺了模块划分，用 **`refactor`**；如果顺带修掉了一个线上异常，就以用户可感知的修补为准用 **`fix`**；如果改动目标明确就是降延迟、减请求或省内存，则用 **`perf`**。

## 4. 别把 `chore` 当成万能垃圾桶

拿不准时顺手敲个 `chore: update files` 最省事，可三个月后翻日志时你会完全看不出那天到底动了什么。只要有更贴切的 `type`，就优先选具体类型；要是发现一次改动横跨三四种类型、怎么都归不进一类，往往不是类型不够用，而是**这次提交塞得太杂，该拆成多次提交了**。

---

# 一条规范提交的完整结构

一条完整的 Conventional Commit 由 **Header（标题行）**、可选的 **Body（正文）** 和可选的 **Footer（脚注）** 组成，三部分之间严格以空行分隔：

```text
<type>[optional (<scope>)][optional !]: <description>

[optional body]

[optional footer(s)]
```

## Header：`type`、`scope` 与 `description`

- **`scope`（可选）**：放在括号里指明受影响的模块或区域，如 `auth`、`api`、`ui`、`config`、`router`。改单一模块时加上很清晰；涉及全仓的大范围整理直接省略，不必硬凑。
- **`description`（必填）**：用一句话直接说明做了什么。英文习惯用**祈使句原形、小写开头、末尾不加句号**（如 `add password reset`，而非 `Added password reset.`）；中文仓库同理，简洁直白即可。长度尽量控制在 **50 个字符以内**，这样在 `git log --oneline` 和 GitHub 列表页里不会被截断。

| 推荐写法 | 不推荐写法 | 差别在哪 |
| --- | --- | --- |
| `fix(config): handle missing site url` | `fix: bug` | 不点开 diff 也能看懂修了什么 |
| `feat(search): filter posts by tag` | `update code` | 有明确类型、范围和具体动作 |
| `docs(readme): add pnpm build commands` | `change some files` | 交代对象与目的，方便事后检索 |

## Body：写清楚“为什么”，而不是复述 diff

改了哪几行代码，`git show` 一秒就能看出来；真正容易随时间蒸发的是**当时的上下文**——原本遇到了什么问题、为什么选了当前方案而放弃了另一个方案、有没有需要留意的新副作用。遇到复杂修复或架构调整时，在标题下空一行补几句正文（英文通常建议每行约 72 字符软换行），半年后排查回溯时会非常感谢当时的自己。

## Footer 与 Breaking Change

Footer 常用于关联工单或声明不兼容变更：
- **关联 Issue / PR**：如 `Closes #128`、`Fixes #128`（GitHub / GitLab 等托管平台会在合入默认分支时自动关闭对应 Issue），以及仅建立引用关系、不关闭工单的 `Refs #128`。
- **声明 Breaking Change（破坏性变更）**：删除公开 API、改变配置文件字段格式、修改 CLI 参数或做不兼容的数据库结构迁移时，必须显式标出。规范支持两种写法，也可以同时使用：
  1. 在 Header 的冒号前加感叹号：`feat(api)!: change response format`
  2. 在 Footer 中写 `BREAKING CHANGE:` 并说明迁移影响。

---

# 原子化提交与日常落地技巧

比套对前缀更重要的习惯，是让**一次 Commit 只完成一件相对独立的事**。

如果把三个毫无关系的改动揉成一条 `feat: add search and fix login and update docs`，一旦搜索功能上线出问题想 `git revert`，就会连带把登录修复一起撤掉；做 Code Review 或用 `git bisect` 二分排查引入 Bug 的提交时，也会被无关改动干扰视线。拆成三条独立提交（`feat(search)`、`fix(auth)`、`docs`），历史瞬间清爽可控。

写代码时难免顺手在同一个文件里既修了排版又改了逻辑，有两条 Git 内置命令专门救场：

```bash
git add -p           # 交互式按代码块（hunk）挑选暂存，把同一文件里的两件事拆进不同 commit
git commit --amend   # 修正尚未推送的最近一次提交信息，或顺手补进漏掉的修改
```

如果是多人协作项目，还可以配合 **commitlint** 与 Git Hooks（或 CI 校验）在提交和提 PR 时自动拦截不合规范的标题，免去人工在 Review 里反复提醒格式。

---

# 四类完整范例

```text
# 1. 日常简洁提交
fix(auth): show error message after failed login
```

```text
# 2. 带正文说明与 Issue 关联
fix(cache): avoid loading stale configuration

Reload the configuration whenever the source file timestamp changes,
preventing outdated values from being reused across dev server restarts.

Closes #128
```

```text
# 3. 破坏性变更（同时使用 ! 与 BREAKING CHANGE 脚注）
feat(config)!: replace legacy flat configuration format

Group site, navigation, and profile options into dedicated modules.

BREAKING CHANGE: existing single-file config must be migrated to modular config files.
```

```text
# 4. 撤销已有提交
revert: revert "feat(search): add keyword filtering"

Refs: a1b2c3d
```

归根结底，Commit Message 的评判标准只有一句：**不用点开改动源码，只扫一眼提交列表，就能明白仓库经历了什么、每一次变化为什么发生。**

---

# 参考资料

1. **Conventional Commits 1.0.0 Specification**  
   约定式提交的正式标准文档，定义了 Header / Body / Footer 语法、Breaking Change 标记以及与 SemVer 版本号的对应关系。  
   [Conventional Commits v1.0.0](https://www.conventionalcommits.org/en/v1.0.0/)

2. **Semantic Versioning 2.0.0**  
   语义化版本规范，界定了 `MAJOR.MINOR.PATCH` 三段版本号在破坏性变更、向下兼容新功能与缺陷修复下的递增规则。  
   [SemVer 2.0.0](https://semver.org/)

3. **Angular — Commit Message Guidelines**  
   Conventional Commits 的重要源头之一，提供了 `feat`、`fix`、`docs`、`refactor`、`perf`、`build`、`ci` 等经典类型分类。  
   [Angular Commit Message Guidelines](https://github.com/angular/angular/blob/main/contributing-docs/commit-message-guidelines.md)

4. **Chris Beams — *How to Write a Git Commit Message*（2014）**  
   广为流传的 Git 提交写作经典指南，系统阐释了 50/72 字符惯例、祈使句标题以及“用正文解释 Why 而非 What”的七条原则。  
   [Chris Beams：How to Write a Git Commit Message](https://cbea.ms/git-commit/)
