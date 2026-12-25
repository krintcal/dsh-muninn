<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/banner-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/banner-light.svg" />
  <img alt="dsh-muninn — Hermes-Grade Long-Term Memory, SOUL, Heartbeat & IM Gateway for DeepSeek Harness" src="./docs/banner-light.svg" width="100%" />
</picture>

<br/>

<p>
  <strong>让 DeepSeek Harness 真正「记得住、找得到、有灵魂、能主动联系你」的零依赖一体化引擎</strong>
</p>

<p>
  <a href="https://www.npmjs.com/package/dsh-muninn"><img alt="npm" src="https://img.shields.io/npm/v/dsh-muninn?color=2D2A4A&style=flat-square" /></a>
  <a href="https://github.com/krintcal/dsh-muninn/actions/workflows/test.yml"><img alt="CI" src="https://github.com/krintcal/dsh-muninn/actions/workflows/test.yml/badge.svg" /></a>
  <img alt="Node" src="https://img.shields.io/badge/node-%3E%3D22.5-C96442?style=flat-square&logo=node.js&logoColor=white" />
  <img alt="Zero Native Deps" src="https://img.shields.io/badge/native%20deps-0-7C6FA6?style=flat-square" />
  <img alt="Tests" src="https://img.shields.io/badge/tests-410%20passing-2E7D32?style=flat-square" />
  <a href="./LICENSE"><img alt="License" src="https://img.shields.io/badge/license-MIT-3B4252?style=flat-square" /></a>
</p>

<p>
  <a href="#核心能力一览">核心能力</a> •
  <a href="#为什么选择-dsh-muninn">对比优势</a> •
  <a href="#交互式可视化面板">可视化面板</a> •
  <a href="#系统架构">系统架构</a> •
  <a href="#快速安装">快速安装</a> •
  <a href="#模型工具一览">内置工具</a> •
  <a href="#致谢与生态参考">致谢</a>
</p>

</div>

---

**dsh-muninn**（*Muninn*，北欧神话中奥丁肩上司职「记忆」的神鸦）是专为 DeepSeek Harness (DSH) 打造的 **零原生依赖全链路伴随引擎**——把 **五轨长期记忆 + SOUL 人格演化 + 自主定时整理 + 心跳主动跟进 + 微信/多平台 IM 网关 + 顶栏一键重启** 融为一体，无需外部向量库、无需额外付费 Embedding API，装上就能跑。

---

## 核心能力一览

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧠 五轨长期记忆与温度衰减</h3>
      <ul>
        <li><b>五轨纯文本真源</b>：<code>MEMORY</code> / <code>USER</code> / 分支感知 <code>KEY</code> / <code>PROJECT</code> / <code>daily</code>，全部明文存在 <code>~/.dsh/memories/</code>。</li>
        <li><b>混合毫秒召回</b>：内置 <code>node:sqlite</code> WAL + CJK Bigram FTS5 + 256 维本地 HRR 语义向量 + 1-Hop Graph-RAG + 4 模式历史会话回溯。</li>
        <li><b>记忆温度四档视图</b>：基于命中与时效衰减实时呈现 <b>热 / 暖 / 冷 / 淡</b>（<code>pinned</code> 恒热）与一键过滤。</li>
        <li><b>AI 优先自反刍整理</b>：支持<b>每日定点（如 03:00）</b>或按小时自动清理过期临时记忆（先冷归档绝不丢数据）、语义去重、长条目拆分与 SOUL 重叠过滤；支持<b>AI 优先（外置 L2 / 宿主模型）</b>与<b>仅本地规则</b>一键切换。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>✨ SOUL 人格连续性与演化流程图</h3>
      <ul>
        <li><b>独立置顶人格槽</b>：<code>SOUL.md</code>（最高 8,000 字）固定注入系统提示最前端，内置预设与一键导入 <code>~/.hermes/SOUL.md</code>。</li>
        <li><b>历史演化流程图</b>：每次保存自动归档版本快照，在编辑器下方以 <code>v1 → vN</code> 纵向流程图展示每次成长要点、增删 diff 与一键回滚。</li>
        <li><b>统一门禁 &amp; 防回声</b>：<code>memory:soul</code> 与 <code>memory:recall</code> 共用子代理跳过闸门与热开关，注入块自带边界标记，防二次蒸馏回声室。</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>💬 微信 / 多平台 IM 网关（原生双向交互）</h3>
      <ul>
        <li><b>开箱直连</b>：零依赖腾讯官方微信 iLink 扫码长轮询 + Telegram 长轮询 + 飞书 / 企业微信 / 钉钉 / QQ 凭据与扫码配对。</li>
        <li><b>滑动静默窗口</b>：连续发多条文字/图片/语音时<b>每条新消息自动刷新等待倒计时</b>，一次性收集完整对话再合并发送（<code>!!</code> 立即发送，<code>..</code> 加倍等待）。</li>
        <li><b>审批与提问直达微信</b>：实时拦截 <code>approval/request</code> 与 <code>user-questions/request</code>，在微信直接回复「批准/拒绝」或选项序号即可继续执行，无需回电脑点击。</li>
        <li><b>主动汇报 &amp; 开机自启</b>：提供 <code>im_send</code> 主动汇报工具、全回合自动回传、以及 Windows 计划任务「开机无窗后台自启」开关。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>💓 零依赖心跳引擎 &amp; 实用效率套件</h3>
      <ul>
        <li><b>约定跟进账本</b>：通过 <code>heart_followup_create</code> 登记期待点，按活跃时段、每日配额与精确一次回执对账安全唤醒会话。</li>
        <li><b>克制防打扰门禁</b>：支持<b>专注模式</b>（30m / 1h / 2h 定时暂停自动恢复）、<b>活跃冷却</b>（刚聊过暂停唤醒）、<b>会话白名单</b>与一键刹车。</li>
        <li><b>技能安全管理</b>：支持技能禁用隔离、历史回滚、静态安全审计与 Read-Before-Write SHA-256 校验。</li>
        <li><b>内置顶栏重启助手</b>：Windows / macOS 桌面端顶栏一键安全重启（<code>Ctrl+Alt+R</code>；Windows 走 WMI 脱离进程树，macOS 由独立 Node 助手退出 Electron 进程树后经 LaunchServices 重开 .app，自动探活重载）。</li>
      </ul>
    </td>
  </tr>
</table>

---

## 为什么选择 `dsh-muninn`？

| 维度 | 普通记事本 / 单一功能插件 | **`dsh-muninn`** |
| --- | --- | --- |
| **人格连续性** | 混在杂乱记忆里，容易被稀释或覆盖 | 独立 **`SOUL.md` 人格槽** + 纵向演化流程图 + 版本一键回滚 |
| **记忆结构与代谢** | 单一大文件越积越乱、手动清理费力 | **五轨分层 + 温度衰减视图 + 每日定点反刍整理**（先冷归档再移出、长记忆自动拆分） |
| **召回方式** | 仅全量塞进 Prompt，或死板关键词匹配 | **CJK Bigram FTS5 + 256 维本地 HRR 语义向量 + 1-Hop 知识图谱**，每回合自动预取 |
| **长对话压缩** | 触发压缩时未记下来的结论直接丢失 | **两阶段 Pre-Compaction Checkpoint**（72% 水位提前落盘 + 压缩差量补漏） |
| **移动端协同** | 离开电脑就卡在审批/提问，或只能单向回复 | **微信/Telegram 双向网关**：静默窗口聚合、审批与提问直达微信、主动汇报 + 开机守护 |
| **隐私与稳定性** | 依赖外部向量库或云端服务，异常易拖垮宿主 | **100% 本地离线零原生依赖**（Node 24 异步全兜底，288 项单测护航） |

---

## 交互式可视化面板

左侧栏内置 5 栏一体化控制台（**`记忆 · 技能 · 连接 · 心跳 · 设置`**），自动跟随宿主浅色 / 深色主题无缝切换：

### 1. 记忆图谱与总览（浅色 / 深色双主题）
以 **`SOUL`** 为核心，把五轨记忆按语义关联与实体关系自动连线成可拖拽、可缩放的交互式图谱，并支持一键切到总览检索视图。

<p align="center">
  <img src="./docs/v0.24-mindmap-light.png" alt="Muninn Graph Light" width="48.5%" />
  &nbsp;
  <img src="./docs/v0.24-mindmap-dark.png" alt="Muninn Graph Dark" width="48.5%" />
</p>

### 2. 五轨条目（温度衰减 + 引擎控制台） & SOUL.md 编辑器
- **左图（条目与引擎控制台）**：按轨道与温度（`全部 / 热 / 暖 / 淡`）快速筛选，一键触发「整理 / 拆分去重 / 重建索引」，支持临时有效期快捷调整与一键撤销。
- **右图（SOUL.md 人格槽与演化流程图）**：沉浸式编辑、预设模板、`⌘S` 热生效，下方直观呈现每次人格迭代的成长里程碑与版本回滚。

<p align="center">
  <img src="./docs/v0.24-entries-light.png" alt="Muninn Engine & Tracks" width="48.5%" />
  &nbsp;
  <img src="./docs/v0.24-soul-light.png" alt="Muninn SOUL.md Editor" width="48.5%" />
</p>

### 3. 定时脚本中心、技能工作台与工程稳定性（v0.27 – v0.30 新增）
- **零模型定时脚本（`script_schedule`）**：在「心跳 → 定时脚本」配置本地脚本按天/按周/间隔/一次性自动执行，支持跨任务互斥队列（`mutexGroup`）、自动解释器识别、失败自动重试、错过补跑、GB18030/UTF-8 编码兼容与结果直推微信/Telegram。
- **自主技能工作台（Skill Workbench）**：内置技能审计、用例回归测试、评分追踪与多步复杂任务自动沉淀建议。
- **视图级 ErrorBoundary 与模块化前端**：`client.js` 按功能拆分为 11 个零依赖源模块（`src/client/`），内置语法与设计变量静态守卫（`npm run check:client`）；每个主视图由 `PanelErrorBoundary` 独立保护，单页异常只降级提示绝不整页白屏。
- **跨平台顶栏一键重启**：原生支持 Windows 与 macOS 顶栏重启按钮及 `Ctrl+Alt+R` 快捷键，安全释放旧端口并拉起新实例。

---

## 系统架构

```mermaid
flowchart LR
  subgraph L1["Plain-Text Source of Truth (~/.dsh/memories)"]
    SOUL["SOUL.md\n(Identity + Evolution)"]
    TRACKS["5-Track Markdown\nMEMORY / USER / KEY\nPROJECT / daily"]
    COLD["archive/\n(Cold Backup)"]
  end

  subgraph L2["Zero-Dep Local Engine (memory.db · node:sqlite WAL)"]
    FTS["CJK Bigram FTS5\n(BM25 Lexical)"]
    HRR["256d Local HRR / HTTP\n(Semantic Vector)"]
    GRAPH["1-Hop Graph-RAG\n(Entities & Relations)"]
    SESS["Session Index\n(4-Mode Recall)"]
  end

  subgraph L3["Autonomous Runtime & Safeguards"]
    PREFETCH["Per-Turn Auto-Prefetch\n& Unified Injection Gate"]
    RUM["Daily Rumination\nSplit · Dedup · Temp Decay"]
    HB["Heartbeat Engine\nFocus · Cooldown · Allowlist"]
  end

  subgraph L4["Multi-Channel IM Gateway"]
    IM["WeChat iLink · Telegram\nSliding Debounce · Daemon"]
    INTERACT["Approval & Question Bridge\n(approval/request · user-questions)"]
  end

  TRACKS <--> FTS & HRR & GRAPH
  SESS --> PREFETCH
  FTS & HRR & GRAPH --> PREFETCH
  SOUL & PREFETCH --> DSH["DeepSeek Harness\nSystem Prompt & Tools"]
  RUM --> COLD
  RUM --> TRACKS
  HB --> DSH
  IM <--> DSH
  INTERACT <--> IM
  INTERACT <--> DSH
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
# 运行完整单元与集成测试套件（288 tests）
npm test

# 本地源码修改后安全同步至 DSH desktop profile（不污染 pnpm store 硬链接）
npm run sync
```

---

## 模型工具一览

| 工具 | 职责 |
| --- | --- |
| `memory` | 跨五轨写入与管理：`add` / `patch`（精确 span 替换）/ `remove` / `suggest` / `search` / `graph_search` / `graph_expand` / `operations` 原子批处理 |
| `memory_search_sessions` | 跨历史会话检索，支持 `hybrid` / `fts` / `semantic` / `recent` 四种模式 |
| `memory_review_status` | 回合内自审与 Reflect 洞察结算 |
| `skill_manage` | 附带 Read-Before-Write（SHA-256 校验）与静态安全审计的本地技能管理 |
| `heart_followup_create` | 登记绑定当前会话的定时跟进期待点，由心跳引擎按多闸门门禁安全唤醒 |
| `im_send` | 主动向已连接的微信（默认）或 Telegram 账号发送进度汇报与重要提醒 |

---

## 定时脚本

在 **心跳 → 定时脚本** 里点「新建任务」，选本地文件或粘贴路径，再设好时间。也可以直接跟助手说「帮我写个备份脚本，每晚九点运行」。保存前先核对脚本内容和运行时间。

- **运行时间**　按本机时间每天运行，或每隔 1～10080 分钟运行一次。到点由 DSH 直接运行脚本，不调用模型。关闭 DSH 期间错过的任务不会补跑。
- **执行步骤**　在「高级设置」里修改程序、参数和工作目录。每个任务最多 10 步，按顺序执行。某一步失败或超时，后续步骤就会跳过。Windows 下，普通权限的 DSH 可能无法终止已提权的子进程。
- **运行记录**　每个任务保留最近 20 次记录，每步分别保留标准输出和错误输出的末尾 4000 个字符。配置和记录分别保存在记忆目录的 `schedules.json` 和 `schedule-runs.json`。

---

## 配置参考

所有核心配置均可在左侧栏 **「设置」「连接」「心跳」** 中热生效修改（无需重启），也可在 `cordis.patch.yml` 的 `config` 对象中按需覆盖：

<details>
<summary>展开完整配置项表（存储、配额、检索引擎、安全门控、反刍、心跳与网关）</summary>

| 键 | 默认值 | 说明 |
| --- | --- | --- |
| `dir` | `$DSH_PROFILE_DIR/memories` → `~/.dsh/memories` | 记忆、`memory.db`、心跳与网关状态存储目录 |
| `profileScoped` | `true` | 存在 profile 环境变量时按 profile 隔离目录 |
| `memoryCharLimit` | `4000` | `MEMORY.md` 字符配额（含 `§` 分隔符） |
| `userCharLimit` | `2400` | `USER.md` 字符配额 |
| `keyCharLimit` | `4000` | `KEY.md` 字符配额 |
| `projectLogCharLimit` | `8000` | `PROJECT.md` 字符配额 |
| `dailyLogCharLimit` | `6000` | `daily/<YYYY-MM-DD>.md` 字符配额 |
| `entryCharLimit` | `600` | 单条 `add` 字符上限（`0` = 关闭） |
| `addSimilarityLimit` | `0.75` | 重复条目相似度拦截阈值（提示改用 `patch` 合并） |
| `budgetGatePercent` | `85` | 占用超过阈值时要求使用原子 batch 先腾空间 |
| `decayHalfLifeDays` | `30` | 记忆温度衰减半衰期天数（`0` = 关闭衰减） |
| `ruminateIntervalHours` | `24` | 自主定时整理周期（小时） |
| `ruminateDailyTime` | `""` | 每日固定整理时间（`HH:MM`，如 `03:00`；留空按小时周期） |
| `expiredPolicy` | `'auto-archive'` | 过期临时记忆策略：`auto-archive`（先冷归档再移出）或 `ask`（进待审队列） |
| `soulEnabled` | `true` | 启用 `SOUL.md` 人格注入 |
| `soulSkipSubagent` | `true` | 子代理会话自动跳过 SOUL 与自动召回注入 |
| `approvalMode` | `'ask'` | 破坏性写入审批策略：`ask` / `stage` / `auto` |
| `threatScan` | `true` | 写入口 Prompt Injection 粗筛 |
| `strictReadBeforeWrite` | `true` | 技能写入前必须先读且磁盘 SHA-256 未变更 |
| `topbarRestartEnabled` | `true` | 启用 Windows / macOS 桌面端顶栏一键安全重启助手 |
| `webPanelEnabled` | `true` | 启用左侧栏面板与 loopback HTTP API 路由 |

</details>

---

## 目录结构

```text
dsh-muninn/
├── index.js                      # DSH Host 插件入口（工具注册、统一注入门禁、生命周期钩子）
├── client.js                     # 5 栏交互式可视化面板 + 侧边栏原生频道 + 顶栏重启按钮
├── cordis.patch.yml              # DSH bundle 挂载声明
├── src/
│   ├── db.js                     # node:sqlite WAL + CJK Bigram FTS5 索引内核
│   ├── local-embedder.js         # 256 维本地 HRR 语义向量引擎
│   ├── vector-store.js           # 本地 HRR / HTTP Embedding 统一向量存储
│   ├── graph-rag.js              # 1-Hop 实体关系抽取与关联召回
│   ├── session-search.js         # 4 模式历史会话索引与检索引擎
│   ├── ruminate.js               # 自主定时/每日定点整理、长记忆拆分与 SOUL 去重
│   ├── meta.js                   # 旁路生命周期元数据、TTL 过期与四档温度衰减计算
│   ├── soul.js                   # SOUL.md 人格槽管理与纵向演化时间线
│   ├── settings.js               # 面板热生效配置存储
│   ├── skill-audit.js            # 技能静态安全审计与 Metadata 预算测量
│   ├── gateway/                  # 零依赖微信/Telegram 网关、滑动静默窗口、审批/提问桥接与开机守护
│   ├── heartbeat/                # 零依赖心跳引擎（多闸门、专注模式、冷却、白名单、精确一次回执）
│   ├── restart/                  # Windows / macOS 桌面端顶栏安全重启助手（relaunch-helper.cjs）
│   └── web.js                    # 面板、引擎、心跳与网关 loopback HTTP API 路由
├── locale/                       # 中/英双语插件元数据
├── docs/                         # 双主题 Banner 与界面截图
└── tests/                        # 288 个全链路单元与集成测试
```

---

## 致谢与生态参考

`dsh-muninn` 的成长离不开开源社区与 DeepSeek Harness 插件生态中诸多优秀项目的启发与借鉴，在此向以下项目及作者致以诚挚感谢：

- **[Hermes Agent](https://github.com/NousResearch/hermes-agent)**（NousResearch）  
  核心架构灵感来源：参考学习了其五轨纯文本长期记忆分层、`SOUL.md` 人格连续性、`stage_write` 安全门控、技能先读后写校验以及 `hermes-heartbeat` 期待点账本与安全门禁设计。
- **[@michengai/dsh-im-connect](https://www.npmjs.com/package/@michengai/dsh-im-connect)**（DSH IM 助手）  
  非常出色的 DSH 多平台 IM 接入插件：参考学习了其 DSH `session/event` 生命周期投递协议、微信官方 iLink 通道实践、以及 `approval/request` 与 `user-questions/request` 双向交互桥接架构。
- **[@kanadego/dsh-heartbeat](https://www.npmjs.com/package/@kanadego/dsh-heartbeat)**  
  精致克制的 DSH 心跳唤醒插件：启发了 `dsh-muninn` 心跳模块的**专注模式定时暂停（Focus Mode）**、**活跃冷却防打扰**与**显式会话白名单**设计。
- **[dsh-spirit](https://github.com/drscrewdriver/dsh-spirit)**（drscrewdriver）  
  富有温度的 DSH 人格与时间线记忆插件：启发了记忆**四档温度衰减视图（热/暖/冷/淡）**、**统一注入门禁**与防人称混淆提示。
- **`dsh-topbar-restart`**  
  稳定可靠的 Windows / macOS DSH 桌面端顶栏重启助手（WMI / launchd 脱离进程树重启 + `BOOT_TOKEN` 探活重载），其核心实现已整合内置至 `src/restart/`。

---

## 更新日志与开源协议

- 完整版本演进记录（`0.2.0` → **`0.25.2`**）请参阅 **[CHANGELOG.md](./CHANGELOG.md)**。
- 基于 **[MIT License](./LICENSE)** 开源。欢迎 Issue 与 PR！
