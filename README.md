<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/banner-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/banner-light.svg" />
  <img alt="dsh-muninn — Hermes-Grade Long-Term Memory & SOUL Engine" src="./docs/banner-light.svg" width="100%" />
</picture>

<br/>

<p>
  <strong>让 DeepSeek Harness 真正「记得住、找得到、有灵魂」的零依赖长期记忆内核</strong>
</p>

<p>
  <a href="https://www.npmjs.com/package/dsh-muninn"><img alt="npm" src="https://img.shields.io/npm/v/dsh-muninn?color=2D2A4A&style=flat-square" /></a>
  <a href="https://github.com/krintcal/dsh-muninn/actions/workflows/test.yml"><img alt="CI" src="https://github.com/krintcal/dsh-muninn/actions/workflows/test.yml/badge.svg" /></a>
  <img alt="Node" src="https://img.shields.io/badge/node-%3E%3D22.5-C96442?style=flat-square&logo=node.js&logoColor=white" />
  <img alt="Zero Native Deps" src="https://img.shields.io/badge/native%20deps-0-7C6FA6?style=flat-square" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-245%20passing-2E7D32?style=flat-square" />
  <a href="./LICENSE"><img alt="License" src="https://img.shields.io/badge/license-MIT-3B4252?style=flat-square" /></a>
</p>

<p>
  <a href="#为什么选择-dsh-muninn">为什么选择它</a> •
  <a href="#真实使用效果">真实使用效果</a> •
  <a href="#交互式可视化面板">可视化面板</a> •
  <a href="#系统架构">系统架构</a> •
  <a href="#快速安装">快速安装</a> •
  <a href="#配置参考">配置参考</a>
</p>

</div>

---

**dsh-muninn**（*Muninn*，北欧神话中奥丁肩上司职「记忆」的神鸦）是专为 DeepSeek Harness (DSH) 打造的 **全链路长期记忆、语义召回与人格连续性引擎**。

普通记忆插件往往只是往文件里“死存几行字”，一旦条数变多、换了问法、或者长对话触发上下文压缩，AI 依然会失忆。**`dsh-muninn` 把人类可读的五轨 Markdown 记忆库与毫秒级本地 SQLite 混合检索引擎合二为一**——无需任何外部向量数据库、无需额外付费 Embedding API、零原生编译依赖，装上就能跑。

---

## 为什么选择 `dsh-muninn`？

| 维度 | 普通记事本 / 文本记忆插件 | **`dsh-muninn`** |
| --- | --- | --- |
| **人格连续性** | 混在杂乱记忆里，容易被稀释或覆盖 | 独立 **`SOUL.md` 人格槽**（最高 8,000 字），固定注入系统提示最前端，带版本历史 |
| **记忆结构** | 单一大文件，项目和偏好混在一起 | **五轨分层**（`MEMORY` / `USER` / 分支感知 `KEY` / `PROJECT` / `daily`），配额守门绝不截断 |
| **召回方式** | 仅全量塞进 Prompt，或死板关键词匹配 | **CJK Bigram FTS5 + 256 维本地 HRR 语义向量 + 1-Hop 知识图谱**，每回合自动预取 |
| **历史会话** | 关掉窗口就查不到之前的讨论 | **4 模式跨会话回溯**（`hybrid` / `fts` / `semantic` / `recent`），模型可主动翻旧账 |
| **长对话压缩** | 触发压缩时未记下来的结论直接丢失 | **两阶段 Pre-Compaction Checkpoint**，压缩前自动扫描并抢救高价值事实 |
| **隐私与运维** | 依赖外部向量库或云端 Embedding API | **100% 本地离线运行**（内置 `node:sqlite` WAL），数据全在 `~/.dsh/memories/`，亦可热切 HTTP Embedding |
| **安全防线** | 模型可直接改坏或删掉重要旧记忆 | **Prompt Injection 粗筛 + 破坏性写入审批/暂存队列 + 技能先读后写 SHA-256 校验** |

---

## 真实使用效果

### 1. 换个说法也能秒召回（本地语义 + 1-Hop 知识图谱）
> 你问：**「上次那个插件改完代码没生效是怎么解决的？」**  
> 即使原记忆里记的是 *「pnpm 硬链接导致 node_modules 读到旧副本，需要运行 sync 脚本」*，字面完全没有出现“没生效”——`dsh-muninn` 仍会在 **< 10ms** 内通过 **256 维本地 HRR 语义向量** 与 **1-Hop 实体关系图谱** 自动把相关旧事浮现到当前回合上下文，不需要你手动翻找或提醒。

### 2. 超长对话触发压缩，重点一条不丢
> 复杂调试聊了几十轮、上下文快满时，**两阶段 Pre-Compaction Checkpoint** 会在压缩前自动介入：先提炼本轮尚未落盘的架构决策、踩坑结论与偏好更新并写入记忆库，再放行窗口压缩，彻底告别“一压缩就变傻”。

### 3. 跨会话翻旧账，不再翻几十个历史聊天框
> 想起三周前在另一个会话里讨论过一段 SQL 或配置方案？直接问助手即可——模型会自动调用 **`memory_search_sessions`**，在所有历史会话消息中按混合相关性检索出原始片段与上下文。

### 4. 自动认知反思（Reflect）与一键采纳
> 随着日常使用积累记忆，点击面板里的 **「立即反思」**（或由定时自审触发），引擎会自动聚簇归纳出高阶用户画像与高频工程共识，以**建议卡片**形式呈现——你只需在面板里点一下 **「采纳」** 或 **「丢弃」**，所有改动安全可控、支持一键撤销。

---

## 交互式可视化面板

左侧栏内置独立可视化控制台，自动跟随宿主浅色 / 深色主题无缝切换：

### 1. 记忆思维脉络（浅色 / 深色双主题）
以 **`SOUL`** 为核心，把五条轨道的所有记忆按中文语义相似度自动连线成可拖拽、可缩放的交互式星图；一眼看清 AI 脑中记住的所有知识结构与关联脉络。

<p align="center">
  <img src="./docs/v0.24-mindmap-light.png" alt="Muninn Mind-Map Light" width="48.5%" />
  &nbsp;
  <img src="./docs/v0.24-mindmap-dark.png" alt="Muninn Mind-Map Dark" width="48.5%" />
</p>

### 2. 记忆引擎控制台 & 五轨管理 / SOUL.md 人格编辑器
- **左图（条目与引擎控制台）**：顶部实时展示 SQLite 事实数、已索引历史会话/消息数、本地 HRR-256 语义向量数、压缩检查点与 L2 预算；支持一键重建索引、立即反思、五轨搜索、查会话与就地编辑。
- **右图（SOUL.md 人格槽）**：独立沉浸式编辑器，支持预设模板导入、历史版本回溯、`⌘S` 快捷键保存与 8,000 字符配额实时显示。

<p align="center">
  <img src="./docs/v0.24-entries-light.png" alt="Muninn Engine & Tracks" width="48.5%" />
  &nbsp;
  <img src="./docs/v0.24-soul-light.png" alt="Muninn SOUL.md Editor" width="48.5%" />
</p>

---

## 系统架构

```mermaid
flowchart LR
  subgraph L1["Plain-Text Source of Truth (~/.dsh/memories)"]
    SOUL["SOUL.md\n(Identity Slot)"]
    TRACKS["5-Track Markdown\nMEMORY / USER / KEY\nPROJECT / daily"]
  end

  subgraph L2["Zero-Dep Local Engine (memory.db · node:sqlite WAL)"]
    FTS["CJK Bigram FTS5\n(BM25 Lexical)"]
    HRR["256d Local HRR / HTTP\n(Semantic Vector)"]
    GRAPH["1-Hop Graph-RAG\n(Entities & Relations)"]
    SESS["Session Index\n(4-Mode Recall)"]
  end

  subgraph L3["Live Runtime Context & Safeguards"]
    PREFETCH["Per-Turn Auto-Prefetch"]
    CKPT["Pre-Compaction Checkpoint\n& L1/L2 Reflect"]
    GUARD["Threat Scan · Quota Gate\nApproval / Staging Queue"]
  end

  TRACKS <--> FTS
  TRACKS <--> HRR
  TRACKS <--> GRAPH
  SESS --> PREFETCH
  FTS & HRR & GRAPH --> PREFETCH
  SOUL --> DSH["DeepSeek Harness\nSystem Prompt & Tools"]
  PREFETCH --> DSH
  DSH --> GUARD --> TRACKS
  DSH --> CKPT --> TRACKS
```

---

## 快速安装

> 环境要求：**Node.js ≥ 22.5**（直接使用内置 `node:sqlite`，零原生编译依赖）。

### 1. 安装到 DSH

```bash
# 从 npm 一键安装（推荐）
dsh plugin add dsh-muninn

# 或直接从 GitHub 安装
dsh plugin add github:krintcal/dsh-muninn
```

> **DSH 官方桌面端**：在插件市场搜索 **`dsh-muninn`** 点击安装即可；`cordis.patch.yml` 会自动挂载，默认零配置开箱即用。

### 2. 开发同步与验证

```bash
# 运行完整单元与集成测试套件（245 tests）
npm test

# 本地源码修改后同步至 DSH desktop profile
npm run sync
```

---

## 模型工具一览

| 工具 | 职责 |
| --- | --- |
| `memory` | 跨五轨写入与管理：`add` / `patch`（精确 span 替换）/ `remove` / `suggest` / `search` / `operations` 原子批处理 |
| `memory_search_sessions` | 跨历史会话检索，支持 `hybrid` / `fts` / `semantic` / `recent` 四种模式 |
| `memory_review_status` | 回合内自审与 Reflect 洞察结算 |
| `skill_manage` | 附带 Read-Before-Write（SHA-256 校验）安全门的本地技能读写管理 |

---

## 配置参考

所有配置均为可选，默认配置已针对日常与工程开发调优，如需微调可在 `cordis.patch.yml` 的 `config` 对象中按需覆盖：

<details>
<summary>展开完整配置项表（存储、配额、检索引擎、安全门控、回顾与整理）</summary>

| 键 | 默认值 | 说明 |
| --- | --- | --- |
| `dir` | `$DSH_PROFILE_DIR/memories` → `~/.dsh/memories` | 记忆与 `memory.db` 存储目录 |
| `profileScoped` | `true` | 存在 profile 环境变量时按 profile 隔离目录 |
| `memoryCharLimit` | `4000` | `MEMORY.md` 字符配额（含 `§` 分隔符） |
| `userCharLimit` | `2400` | `USER.md` 字符配额 |
| `keyCharLimit` | `4000` | `KEY.md` 字符配额 |
| `projectLogCharLimit` | `8000` | `PROJECT.md` 字符配额 |
| `dailyLogCharLimit` | `6000` | `daily/<YYYY-MM-DD>.md` 字符配额 |
| `entryCharLimit` | `600` | 单条 `add` 字符上限（`0` = 关闭） |
| `logEntryCharLimit` | `1000` | `project` / `daily` 日志轨单条上限 |
| `addSimilarityLimit` | `0.75` | 重复条目相似度拦截阈值（提示改用 `patch` 合并） |
| `budgetGatePercent` | `85` | 占用超过阈值时要求使用原子 batch 先腾空间 |
| `layeredTargets` | `true` | 是否启用全部五条记忆轨 |
| `searchEnabled` | `true` | 启用跨轨只读检索 |
| `reviewInterval` / `nudgeInterval` | `10` | 每隔多少个用户回合提示一次回合内回顾 |
| `reviewMode` | `'suggest'` | 回顾写入走建议队列（`suggest`）还是直写（`auto`） |
| `approvalMode` | `'ask'` | 破坏性写入审批策略：`ask` / `stage` / `auto` |
| `threatScan` | `true` | 写入口 Prompt Injection 粗筛 |
| `strictReadBeforeWrite` | `true` | 技能写入前必须先读且磁盘 SHA-256 未变更 |
| `webPanelEnabled` | `true` | 是否启用左侧栏面板与 HTTP 路由 |
| `curatorEnabled` | `true` | 启用后台陈旧条目/技能整理（默认 168h 周期） |

</details>

---

## 目录结构

```text
dsh-muninn/
├── index.js              # DSH Host 插件入口（工具注册、SOUL/Context 注入、生命周期钩子）
├── client.js             # 左侧栏交互式可视化面板（思维脉络、SOUL、检索、Reflect、引擎控制台）
├── cordis.patch.yml      # DSH bundle 挂载声明
├── src/
│   ├── db.js             # node:sqlite WAL + CJK Bigram FTS5 索引内核
│   ├── local-embedder.js # 256 维本地 HRR 语义向量引擎
│   ├── vector-store.js   # 本地 HRR / HTTP Embedding 统一向量存储
│   ├── graph-rag.js      # 1-Hop 实体关系抽取与关联召回
│   ├── session-search.js # 4 模式历史会话索引与检索引擎
│   ├── provider.js       # 统一 Memory Provider（Prefetch、Checkpoint、Reflect、Reindex）
│   ├── store.js          # 五轨纯文本记忆读写与配额/相似度/预算守门
│   ├── soul.js           # SOUL.md 人格槽读写管理
│   └── web.js            # 面板与引擎控制台 HTTP API 路由
├── locale/               # 中/英双语插件元数据
├── docs/                 # 双主题 Banner 与界面截图
└── tests/                # 245 个全链路单元与集成测试
```

---

## 更新日志与开源协议

- 完整版本演进记录（`0.2.0` → `0.24.0`）请参阅 **[CHANGELOG.md](./CHANGELOG.md)**。
- 基于 **[MIT License](./LICENSE)** 开源。设计灵感源自 [Hermes Agent](https://github.com/NousResearch/hermes-agent) 的长期记忆与安全门控架构。
