/**
 * 0.7.0 实时快照渲染。
 *
 * 记忆块通过 `ctx.systemPrompt.context()` 注入（user-role 尾部消息），agent-loop
 * 只在渲染文本变化时才追加一条。因此这里每次 step 现算，但必须保证「同样的
 * 数据 → 逐字节相同的字符串」：不放时间戳、随机 id 或与数据无关的计数。
 *
 * 组装顺序：memory → user → key（按分支过滤）→ 空行 → 每回合收尾提示 →
 * 回顾状态行 →（分支已知时）分支行。
 */
import { cachedBranch, filterKeyEntries, primeBranch } from './tracks.js';

/**
 * 0.26.0 注入预算：存储额度管写入门，注入预算管每轮真正进上下文的字符数。
 * 截断优先级 = 数组顺序（越靠前越优先保住）：偏好与工作事实先保，长期证据后让位。
 */
export const INJECT_PRIORITY = ['memory', 'user', 'key'];

const ENTRY_SEP = '\n§\n';

/** 按字符预算保留整条条目（不切半条），返回保留集与被丢弃条数。 */
export function clipEntriesToBudget(entries, cap) {
  if (!Number.isFinite(cap) || cap <= 0) return { kept: entries, dropped: 0 };
  const kept = [];
  let used = 0;
  for (const entry of entries) {
    const add = kept.length === 0 ? entry.length : ENTRY_SEP.length + entry.length;
    if (used + add > cap) break;
    kept.push(entry);
    used += add;
  }
  return { kept, dropped: entries.length - kept.length };
}

export const SNAPSHOT_NOTE =
  'Persistent memory is injected as a runtime context message. When its contents change, a new message is ' +
  'appended at the end of the conversation, so writes made in this session are visible from the next turn. Use ' +
  'the memory tool to add, patch, or remove entries; a background curator may still propose destructive edits, ' +
  'which wait in the pending queue for approval.';

export const SEARCH_HINT =
  "project/daily 日志与更早的条目不注入上下文：需要时用 memory 工具的 action:'search' 检索（只读，不改记忆）。";

export const CLOSING_HINT =
  "每回合收尾：向 project 写 1 条本回合进展（memory 工具 target='project'，没有进展就跳过），向 daily 写 1 条当天小结（target='daily'，同一天可 patch 同一条）。";

export const REVIEW_STATUS_PREFIX = '记忆回顾：自上次回顾';

export const FLUSH_HINT =
  "上下文压缩前抢救（Pre-Compaction Flush）：当前上下文接近上限或刚经历压缩，请优先将本会话尚未落盘的关键决策、踩坑结论写入 memory/key（或 action:'suggest'）并补充 daily 小结，完成后调用 memory_review_status complete。";

/**
 * 0.11.0（T1）：计数器不再进快照。DSH 只在渲染文本变化时追加一条 user-role 消息，
 * 而 `turns_since` 每轮都变 → 每轮白追加一整块快照、破坏前缀缓存。现在只在到期时
 * 输出一行固定文案（不含计数），未到期返回空串。
 */
export function reviewStatusLine(review, mode = 'suggest') {
  if (!review?.due) return '';
  const action = mode === 'auto' ? '用 memory 工具直接写入' : "写入用 action:'suggest' 入队";
  // 每隔一个 interval 才递进一次波次号：兼顾前缀缓存，又避免首轮提醒被压埋后连续上百轮不再复现
  const interval = Math.max(1, Number(review.interval) || 10);
  const turnsSince = Number(review.turns_since) || 0;
  const wave = Math.floor(turnsSince / interval);
  const waveTag = wave >= 2 ? `（第 ${wave} 次复提醒）` : '';
  return (
    `${REVIEW_STATUS_PREFIX}${waveTag} —— 本轮先用 memory 工具完成回顾（${action}，没有可写的就说 Nothing to save. 并跳过），` +
    '完成后调用 memory_review_status 的 complete。'
  );
}

export function branchLine(branch) {
  return `当前 git 分支：${branch}（key 记忆按分支过滤）`;
}

function loadEntries(store, target) {
  try {
    return store.load(target) ?? [];
  } catch {
    return [];
  }
}

/**
 * 0.26.0：算出「本轮各轨注入多少、丢了多少」。渲染与面板共用同一份规划，避免两边口径分叉。
 * 返回 { perTarget: { [target]: { kept, dropped, cap, chars, total } }, droppedTotal, usedChars }
 */
export function planInjection({ store, targets = ['memory', 'user'], branch, activePaths, injectBudget, keyInjectCap } = {}) {
  const perTarget = {};
  let remaining = Number.isFinite(injectBudget) && injectBudget > 0 ? injectBudget : Infinity;
  const ordered = [
    ...INJECT_PRIORITY.filter((t) => targets.includes(t)),
    ...targets.filter((t) => !INJECT_PRIORITY.includes(t)),
  ];
  let droppedTotal = 0;
  let usedChars = 0;
  for (const target of ordered) {
    let entries = [];
    try {
      entries = loadEntries(store, target);
      if (target === 'key') entries = filterKeyEntries(entries, branch, activePaths);
    } catch (error) {
      console.warn(`[memory-notes] failed to load ${target} snapshot: ${error?.message ?? error}`);
    }
    const own = target === 'key' && Number.isFinite(keyInjectCap) && keyInjectCap > 0 ? keyInjectCap : Infinity;
    const { kept, dropped } = clipEntriesToBudget(entries, Math.min(own, remaining));
    const chars = kept.length ? kept.reduce((s, e, i) => s + (i ? ENTRY_SEP.length : 0) + e.length, 0) : 0;
    const total = entries.length ? entries.reduce((s, e, i) => s + (i ? ENTRY_SEP.length : 0) + e.length, 0) : 0;
    perTarget[target] = { kept, dropped, cap: own, chars, total };
    droppedTotal += dropped;
    usedChars += chars;
    if (Number.isFinite(remaining)) remaining = Math.max(0, remaining - chars);
  }
  return { perTarget, droppedTotal, usedChars };
}

/**
 * 现算快照。任何存储异常都退化为跳过该段；调用方（index.js）再包一层 try/catch。
 * `branch` 显式传入时优先（测试/宿主已知分支），否则读 tracks 的分支缓存并在后台刷新。
 */
export function renderLiveSnapshot({ store, layout, branch, activePaths, review, reviewMode = 'suggest', skillsHint = '', flushDue = false, injectBudget, keyInjectCap } = {}) {
  if (!store) return '';
  const targets = layout?.snapshotTargets ?? ['memory', 'user'];
  const cwd = layout?.cwd;
  let effectiveBranch = branch;
  if (effectiveBranch === undefined && cwd) {
    effectiveBranch = cachedBranch(cwd);
    // 缓存过期就后台刷新；本 step 先用旧值（没有旧值就先不显示分支行）。
    void primeBranch(cwd).catch(() => undefined);
  }

  const { perTarget, droppedTotal } = planInjection({
    store, targets, branch: effectiveBranch, activePaths, injectBudget, keyInjectCap,
  });

  const blocks = [];
  for (const target of targets) {
    try {
      const info = perTarget[target];
      if (!info) continue;
      const block = store.renderEntries(target, info.kept, { injectLimit: info.cap });
      if (block) blocks.push(block);
    } catch (error) {
      console.warn(`[memory-notes] failed to render ${target} snapshot: ${error?.message ?? error}`);
    }
  }

  const lines = [];
  // layeredTargets:false 时没有 project/daily 轨，别提示模型去写不存在的 target。
  lines.push(SEARCH_HINT);
  if (droppedTotal > 0) {
    lines.push(`本轮注入预算已满，另有 ${droppedTotal} 条未注入（仍在库里）：需要时用 memory 的 action:'search' 取回。`);
  }
  if (layout?.layered !== false) lines.push(CLOSING_HINT);
  const statusLine = review ? reviewStatusLine(review, reviewMode) : '';
  if (statusLine) lines.push(statusLine);
  if (flushDue) lines.push(FLUSH_HINT);
  if (effectiveBranch) lines.push(branchLine(effectiveBranch));
  if (skillsHint) lines.push(skillsHint);

  const body = blocks.length ? `${blocks.join('\n\n')}\n\n${lines.join('\n')}` : lines.join('\n');
  return `${SNAPSHOT_NOTE}\n\n${body}`;
}
