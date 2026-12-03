<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/banner-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/banner-light.svg" />
  <img alt="dsh-mnemosyne — Hermes-Grade Long-Term Memory & SOUL Engine" src="./docs/banner-light.svg" width="100%" />
</picture>

<br/>

<p>
  <strong>Hermes-Grade Long-Term Memory, SOUL Continuity &amp; Hybrid Recall Engine for DeepSeek Harness</strong>
</p>

<p>
  <a href="https://github.com/krintcal/dsh-mnemosyne/releases/tag/v0.24.0"><img alt="Version" src="https://img.shields.io/badge/version-0.24.0-2D2A4A?style=flat-square" /></a>
  <a href="https://github.com/krintcal/dsh-mnemosyne/actions/workflows/test.yml"><img alt="CI" src="https://github.com/krintcal/dsh-mnemosyne/actions/workflows/test.yml/badge.svg" /></a>
  <img alt="Node" src="https://img.shields.io/badge/node-%3E%3D22.5-C96442?style=flat-square&logo=node.js&logoColor=white" />
  <img alt="Dependencies" src="https://img.shields.io/badge/dependencies-zero%20native-7C6FA6?style=flat-square" />
  <a href="./LICENSE"><img alt="License" src="https://img.shields.io/badge/license-MIT-2E7D32?style=flat-square" /></a>
</p>

<p>
  <a href="#核心能力">核心能力</a> •
  <a href="#系统架构">系统架构</a> •
  <a href="#界面一览">界面一览</a> •
  <a href="#快速安装">快速安装</a> •
  <a href="#配置参考">配置参考</a> •
  <a href="./CHANGELOG.md">更新日志</a>
</p>

</div>

---

**dsh-mnemosyne**（*Mnemosyne*，希腊神话中的记忆女神）是专为 [DeepSeek Harness (DSH)](https://github.com/deepseek-ai) 打造的 **Hermes 级长期记忆与人格连续性引擎**。

它把**人类可读的纯文本分层记忆（Markdown）**与**零依赖本地检索内核（`node:sqlite` WAL + 中英双语 FTS5 + 256 维本地 HRR 语义向量 + 1-Hop Graph-RAG）**合二为一——让 AI 不仅能“记笔记”，更能拥有稳定的人格底色（`SOUL.md`），在每一轮对话中自动浮现相关旧事，并在上下文压缩前主动落盘高价值事实。

---

## 核心能力

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧭 SOUL.md 人格连续性槽</h3>
      独立于记忆轨的 <code>SOUL.md</code> 槽位（最高 8,000 字符），排在系统提示最前端注入；支持侧栏面板实时编辑、字符配额统计与开关控制，确保跨会话的人格与语气始终如一。
    </td>
    <td width="50%" valign="top">
      <h3>📚 五轨分层纯文本记忆</h3>
      <code>MEMORY.md</code>（模型笔记）、<code>USER.md</code>（用户画像）、<code>KEY.md</code>（按 Git 分支过滤的项目要点）、<code>PROJECT.md</code>（项目日志）与 <code>daily/</code>（每日小结）。纯文本可审计、可 Git 备份，严格按配额守门，绝不静默截断。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🔎 混合检索 + 1-Hop 知识图谱</h3>
      内置 <code>node:sqlite</code> WAL 数据库，融合 <strong>CJK Bigram FTS5（BM25）</strong>、<strong>256 维本地 HRR 全息语义向量</strong>（零外部 API，亦支持热切 OpenAI 兼容 Embedding 接口）与 <strong>1-Hop 实体关联图谱（Graph-RAG）</strong>，通过实体桥接召回隐式相关记忆。
    </td>
    <td width="50%" valign="top">
      <h3>🕰️ 4 模式跨会话回溯</h3>
      自动索引历史会话记录，提供 <code>hybrid</code> / <code>fts</code> / <code>semantic</code> / <code>recent</code> 四种检索模式；模型可通过工具主动翻阅历史对话片段，不再“出了窗口就失忆”。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>⚡ 回合自动预取 &amp; 压缩前检查点</h3>
      每回合根据用户输入自动执行低延迟 <strong>Auto-Prefetch</strong> 将高相关旧事浮上上下文；上下文逼近压缩阈值时触发<strong>两阶段 Pre-Compaction Checkpoint</strong>，自动提炼并保存尚未落盘的关键结论。
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ 安全门控 &amp; Claude 风格可视面板</h3>
      写入口内置 Prompt Injection 威胁粗筛、技能先读后写校验、破坏性修改审批/暂存队列；配套左侧栏可视化面板（思维导图总览、Inline 洞察采纳、SOUL 编辑器与引擎控制台）。
    </td>
  </tr>
</table>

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

## 界面一览（v0.24 全新 Claude 风格面板）

### 记忆思维脉络（浅色 / 深色双主题自适应）

<p align="center">
  <img src="./docs/v0.24-mindmap-light.png" alt="Mnemosyne Mind-Map Light" width="48.5%" />
  &nbsp;
  <img src="./docs/v0.24-mindmap-dark.png" alt="Mnemosyne Mind-Map Dark" width="48.5%" />
</p>

### 记忆引擎控制台 & 五轨条目 / SOUL.md 人格编辑器

<p align="center">
  <img src="./docs/v0.24-entries-light.png" alt="Mnemosyne Engine & Tracks" width="48.5%" />
  &nbsp;
  <img src="./docs/v0.24-soul-light.png" alt="Mnemosyne SOUL.md Editor" width="48.5%" />
</p>

---

## 快速安装

> 环境要求：**Node.js ≥ 22.5**（内置 `node:sqlite`，零原生编译依赖）。

### 1. 安装到 DSH

```bash
# 从 npm 安装（发布后可用）
dsh plugin add dsh-mnemosyne

# 或直接从 GitHub 安装
dsh plugin add github:krintcal/dsh-mnemosyne
```

> **DSH 官方桌面端**：在插件市场搜索 `dsh-mnemosyne` 点击安装，或在本地克隆后执行 `npm run sync`。`cordis.patch.yml` 会自动挂载，默认零配置即可运行。

### 2. 开发同步与测试

```bash
# 运行完整单元测试套件（245 tests）
npm test

# 修改源码后同步至本地 DSH desktop profile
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

所有配置均为可选，在 `cordis.patch.yml` 的 `config` 对象中按需覆盖即可：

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
dsh-mnemosyne/
├── index.js              # DSH Host 插件入口（工具注册、SOUL/Context 注入、生命周期钩子）
├── client.js             # Claude 风格左侧栏 UI（思维导图、SOUL、检索、Reflect、引擎控制台）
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

## 更新日志与致谢

- 完整版本演进记录（`0.2.0` → `0.24.0`）请参阅 **[CHANGELOG.md](./CHANGELOG.md)**。
- 设计灵感源自 [Hermes Agent](https://github.com/NousResearch/hermes-agent) 的长期记忆与安全门控理念。
