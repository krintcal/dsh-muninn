/**
 * src/ruminate.js — 自主定时整理与可取消自反刍引擎（Batch A）。
 *
 * 零新增依赖、绝不静默丢数据：
 *   Step 1 · 过期记忆新陈代谢：扫描 valid_to <= now 的非 pinned 临时记忆，先幂等备份到 archive/<track>.md，
 *            再按策略（auto-archive 自动移出热区 / ask 进 pending 队列）处理；permanent 与 pinned 永不自动删。
 *   Step 2 · 零成本语义去重提案：用本地 HRR-256 向量余弦 + 词元 Jaccard 检出重复/高度重叠条目，
 *            打包提交 pending 队列由用户确认（永不静默删）。
 *   Step 3 · 碎片日志反思与图谱维护：按需调用 reflector 提炼高阶洞察进 suggestions，并清理孤立实体。
 *
 * 支持定时心跳（带空闲防抖）、配额/过期阈值触发、手动触发与 AbortController 中途取消。
 */
import fs from 'node:fs';
import path from 'node:path';

import { ENTRY_DELIMITER } from './store.js';
import { contentHash, toFtsTokens } from './db.js';
import { LOCAL_HRR_MODEL } from './local-embedder.js';

const HOUR_MS = 60 * 60 * 1000;
const DAILY_TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseDailyTime(value) {
  const m = DAILY_TIME_RE.exec(String(value ?? '').trim());
  if (!m) return null;
  return { hour: Number(m[1]), minute: Number(m[2]), label: `${m[1]}:${m[2]}` };
}

export function computeDailySlot(dailyTime, lastRunMs = 0, now = Date.now()) {
  const parsed = parseDailyTime(dailyTime);
  if (!parsed) return null;
  const d = new Date(now);
  const todaySlot = new Date(d.getFullYear(), d.getMonth(), d.getDate(), parsed.hour, parsed.minute, 0, 0).getTime();
  const yesterdaySlot = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, parsed.hour, parsed.minute, 0, 0).getTime();
  const latestSlot = now >= todaySlot ? todaySlot : yesterdaySlot;
  const validLast = Number.isFinite(lastRunMs) && lastRunMs > 0 ? lastRunMs : 0;

  // 若最近一次不晚于 now 的本地日历时点尚未执行：
  //  - 已有历史运行记录且上次早于 latestSlot（含 23:59 跨零点到 00:02 的补跑）→ due: true
  //  - 首次运行：今天已到点，或刚刚跨过昨晚设定时间 1 小时内 → due: true
  const missedRecentSlot = validLast > 0 ? validLast < latestSlot : now >= todaySlot || now - latestSlot <= HOUR_MS;
  if (missedRecentSlot) {
    return { due: true, nextRunAt: new Date(latestSlot).toISOString(), slotMs: latestSlot };
  }
  const nextSlot =
    now < todaySlot
      ? todaySlot
      : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, parsed.hour, parsed.minute, 0, 0).getTime();
  return { due: false, nextRunAt: new Date(nextSlot).toISOString(), slotMs: nextSlot };
}

function cosine(a, b) {
  if (!a || !b || a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom > 0 ? dot / denom : 0;
}

function tokenJaccard(a, b) {
  const sa = new Set(toFtsTokens(a).split(/\s+/).filter(Boolean));
  const sb = new Set(toFtsTokens(b).split(/\s+/).filter(Boolean));
  if (sa.size === 0 || sb.size === 0) return 0;
  let inter = 0;
  for (const t of sa) {
    if (sb.has(t)) inter += 1;
  }
  const union = sa.size + sb.size - inter;
  let score = union > 0 ? inter / union : 0;
  const na = String(a ?? '').trim();
  const nb = String(b ?? '').trim();
  if (na && nb && (na.includes(nb) || nb.includes(na))) {
    const ratio = Math.min(na.length, nb.length) / Math.max(na.length, nb.length);
    score = Math.max(score, ratio);
  }
  return score;
}

function appendColdArchive(stateDir, target, entry) {
  try {
    const archiveDir = path.join(stateDir, 'archive');
    fs.mkdirSync(archiveDir, { recursive: true });
    const archiveFile = path.join(archiveDir, `${target}.md`);
    const existing = fs.existsSync(archiveFile)
      ? fs.readFileSync(archiveFile, 'utf8').split(ENTRY_DELIMITER).map((s) => s.trim()).filter(Boolean)
      : [];
    if (!existing.includes(entry)) {
      existing.push(entry);
      fs.writeFileSync(archiveFile, existing.join(ENTRY_DELIMITER), 'utf8');
    }
    return true;
  } catch {
    return false;
  }
}

export function splitLongEntry(entry, { minChars = 260 } = {}) {
  const raw = String(entry ?? '').trim();
  if (!raw) return null;
  const hasSectionSep = raw.includes('§');
  if (!hasSectionSep && raw.length <= minChars) return null;

  // 第一级：按 § 拆分
  let parts = raw.split(/\s*§\s*/).map((s) => s.trim()).filter(Boolean);

  // 第二级：对仍超长的片段按 Markdown 二级标题 (## ) 拆分
  const afterH2 = [];
  for (const p of parts) {
    if (p.length <= minChars) {
      afterH2.push(p);
    } else {
      const subs = p.split(/(?:\r?\n+|\s+)(?=##\s+)/).map((s) => s.trim()).filter(Boolean);
      afterH2.push(...subs);
    }
  }
  parts = afterH2;

  // 第三级：对仍超长的片段按 "- **主题**" 列表项拆分
  const afterBullets = [];
  for (const p of parts) {
    if (p.length <= minChars) {
      afterBullets.push(p);
    } else {
      const subs = p.split(/(?:\r?\n+|\s+)(?=-\s+\*\*[^*]+\*\*)/).map((s) => s.trim()).filter(Boolean);
      afterBullets.push(...subs);
    }
  }
  parts = afterBullets;

  // 清理残留 § 并合并过短碎片（< 28 字）到前一条
  const merged = [];
  for (const p of parts) {
    const clean = p.replace(/§/g, '').replace(/\s{2,}/g, ' ').trim();
    if (clean.length < 6) continue;
    if (merged.length > 0 && clean.length < 28 && merged[merged.length - 1].length + clean.length + 2 <= minChars * 1.4) {
      merged[merged.length - 1] = `${merged[merged.length - 1]}；${clean}`;
    } else {
      merged.push(clean);
    }
  }
  return merged.length >= 2 ? merged : null;
}

export function soulContainmentScore(chunk, soulText) {
  const c = String(chunk ?? '').trim();
  const s = String(soulText ?? '').trim();
  if (!c || !s) return 0;
  if (s.includes(c)) return 1;
  const chunkTokens = new Set(toFtsTokens(c).split(/\s+/).filter(Boolean));
  const soulTokens = new Set(toFtsTokens(s).split(/\s+/).filter(Boolean));
  if (chunkTokens.size === 0 || soulTokens.size === 0) return 0;
  let inter = 0;
  for (const t of chunkTokens) {
    if (soulTokens.has(t)) inter += 1;
  }
  return inter / chunkTokens.size;
}

export function createRuminator({
  store,
  meta,
  db,
  pending,
  reflector,
  settingsStore,
  soul,
  stateDir,
} = {}) {
  const statePath = stateDir ? path.join(stateDir, 'ruminate-state.json') : null;
  const ledgerPath = stateDir ? path.join(stateDir, '.ruminate_ledger.jsonl') : null;

  let status = 'idle'; // 'idle' | 'running' | 'done' | 'cancelled' | 'error'
  let activeController = null;
  let lastActivityAt = 0;
  let timer = null;
  let memState = null;

  function getConfig() {
    const s = typeof settingsStore?.get === 'function' ? settingsStore.get() : {};
    const dailyTime = parseDailyTime(s.ruminateDailyTime)?.label || '';
    return {
      enabled: s.ruminateEnabled !== false,
      intervalHours: Number(s.ruminateIntervalHours) > 0 ? Number(s.ruminateIntervalHours) : 24,
      dailyTime,
      expiredPolicy: s.expiredPolicy === 'ask' ? 'ask' : 'auto-archive',
      dedupThreshold:
        Number(s.ruminateDedupThreshold) >= 0.55 && Number(s.ruminateDedupThreshold) <= 0.99
          ? Number(s.ruminateDedupThreshold)
          : 0.72,
      autoReflect: s.ruminateAutoReflect !== false,
      engineMode: s.ruminateEngineMode === 'local' ? 'local' : 'ai',
      budgetGatePercent: Number(s.budgetGatePercent) || 85,
    };
  }

  function readState() {
    if (memState) return memState;
    if (!statePath) return { last_run_at: null, run_count: 0, last_summary: null };
    try {
      const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      memState = {
        last_run_at: parsed.last_run_at ?? null,
        run_count: Number(parsed.run_count) || 0,
        last_summary: parsed.last_summary ?? null,
      };
      return memState;
    } catch {
      return { last_run_at: null, run_count: 0, last_summary: null };
    }
  }

  function writeState(next) {
    memState = next;
    if (!statePath) return;
    try {
      fs.mkdirSync(path.dirname(statePath), { recursive: true });
      const tmp = `${statePath}.tmp`;
      fs.writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
      fs.renameSync(tmp, statePath);
    } catch {
      /* ignore */
    }
  }

  function appendLedger(record) {
    if (!ledgerPath) return;
    try {
      fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
      fs.appendFileSync(ledgerPath, `${JSON.stringify({ at: new Date().toISOString(), ...record })}\n`, 'utf8');
    } catch {
      /* ignore */
    }
  }

  function getHistory(limit = 15) {
    if (!ledgerPath) return [];
    try {
      if (!fs.existsSync(ledgerPath)) return [];
      const raw = fs.readFileSync(ledgerPath, 'utf8');
      const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const out = [];
      for (let i = lines.length - 1; i >= 0 && out.length < limit; i -= 1) {
        try {
          const rec = JSON.parse(lines[i]);
          if (rec && typeof rec === 'object') out.push(rec);
        } catch {
          /* skip malformed line */
        }
      }
      return out;
    } catch {
      return [];
    }
  }

  function touchActivity(ts = Date.now()) {
    lastActivityAt = ts;
  }

  function due(now = Date.now()) {
    const cfg = getConfig();
    if (!cfg.enabled) return false;
    const st = readState();
    const lastMs = st.last_run_at ? Date.parse(st.last_run_at) : 0;

    // 若设置了每日固定整理时间（HH:MM），优先按每天到点执行一次
    if (cfg.dailyTime) {
      const slot = computeDailySlot(cfg.dailyTime, Number.isNaN(lastMs) ? 0 : lastMs, now);
      if (slot?.due) return true;
    } else {
      if (!lastMs || Number.isNaN(lastMs)) return true;
      if (now - lastMs >= cfg.intervalHours * HOUR_MS) return true;
    }

    // 阈值触发：至少间隔 1 小时防抖
    if (now - lastMs >= HOUR_MS) {
      try {
        const expired = meta && store ? meta.findExpiredEntries(store, { now: new Date(now) }) : [];
        if (expired.length >= 3) return true;
      } catch {
        /* ignore */
      }
      try {
        if (store && typeof store.usage === 'function') {
          for (const t of ['memory', 'user', 'key']) {
            const u = store.usage(t);
            if (u && u.limit > 0 && (u.chars / u.limit) * 100 >= cfg.budgetGatePercent) {
              return true;
            }
          }
        }
      } catch {
        /* ignore */
      }
    }
    return false;
  }

  function getStatus() {
    const st = readState();
    const cfg = getConfig();
    const lastMs = st.last_run_at ? Date.parse(st.last_run_at) : 0;
    let nextRunAt = null;
    if (cfg.enabled) {
      if (cfg.dailyTime) {
        nextRunAt = computeDailySlot(cfg.dailyTime, Number.isNaN(lastMs) ? 0 : lastMs)?.nextRunAt ?? null;
      } else if (lastMs && !Number.isNaN(lastMs)) {
        nextRunAt = new Date(lastMs + cfg.intervalHours * HOUR_MS).toISOString();
      }
    }
    return {
      status,
      running: status === 'running',
      lastRunAt: st.last_run_at,
      nextRunAt,
      runCount: st.run_count,
      lastSummary: st.last_summary,
      history: getHistory(12),
      config: cfg,
    };
  }

  function cancel() {
    if (!activeController) return { cancelled: false, status };
    activeController.abort();
    status = 'cancelled';
    return { cancelled: true, status };
  }

  async function run({ reason = 'manual', now = Date.now() } = {}) {
    if (status === 'running') {
      return { alreadyRunning: true, status: getStatus() };
    }
    const cfg = getConfig();
    const controller = new AbortController();
    activeController = controller;
    status = 'running';
    const signal = controller.signal;

    const summary = {
      started_at: new Date(now).toISOString(),
      finished_at: null,
      reason,
      cancelled: false,
      scanned: { total: 0, tracks: 0, withExpiry: 0, longEntries: 0, soulOverlaps: 0, coldEntries: 0 },
      expired_archived: [],
      expired_staged: [],
      duplicates_staged: [],
      long_candidates: [],
      soul_overlaps: [],
      cold_candidates: [],
      insights_enqueued: 0,
      orphans_pruned: { relationsRemoved: 0, entitiesRemoved: 0 },
    };

    try {
      const allTargets = ['memory', 'user', 'key', 'project', 'daily'].filter((t) => store?.targets?.includes(t));
      const resolvedSoul = typeof soul?.get === 'function' ? String(soul.get()?.content || '') : '';
      const existingPending = pending?.enabled ? pending.list() : [];
      const alreadyStaged = new Set(
        existingPending.map((r) => `${r.target}\0${r.matched_entry ?? r.old_text ?? ''}`),
      );

      // 预统计全库扫描基数、有效期条目、超长条目与 SOUL 重叠
      if (store) {
        summary.scanned.tracks = allTargets.length;
        for (const target of allTargets) {
          let entries = [];
          try {
            entries = store.entries(target);
          } catch {
            continue;
          }
          summary.scanned.total += entries.length;
          for (const entry of entries) {
            if (/\[until:\d{4}-\d{2}-\d{2}\]/.test(entry)) summary.scanned.withExpiry += 1;
            const chunks = splitLongEntry(entry, { minChars: 260 });
            if (chunks) {
              summary.scanned.longEntries += 1;
              if (summary.long_candidates.length < 5) {
                summary.long_candidates.push({ target, chunks: chunks.length, entry: entry.slice(0, 80) });
              }
            }
            if (
              resolvedSoul &&
              ['memory', 'user', 'key'].includes(target) &&
              entry.length >= 20 &&
              soulContainmentScore(entry, resolvedSoul) >= 0.55
            ) {
              summary.scanned.soulOverlaps += 1;
              if (summary.soul_overlaps.length < 5) {
                summary.soul_overlaps.push({ target, entry: entry.slice(0, 80) });
              }
            }
          }
        }
      }

      // Step 1: 过期临时记忆新陈代谢（先冷归档备份并确认落盘，再按策略自动移出或进 pending）
      if (meta && store && !signal.aborted) {
        const expiredList = meta.findExpiredEntries(store, { now: new Date(now) });
        for (const item of expiredList) {
          if (signal.aborted) break;
          const archived = stateDir ? appendColdArchive(stateDir, item.target, item.entry) : false;

          if (archived && cfg.expiredPolicy === 'auto-archive' && item.ttl_kind === 'temporary') {
            try {
              store.remove(item.target, item.entry);
              summary.expired_archived.push({
                target: item.target,
                entry: item.entry.slice(0, 120),
                expired_at: item.expired_at,
              });
            } catch {
              /* 若已被外部改动则跳过 */
            }
          } else if (pending?.enabled) {
            const dedupKey = `${item.target}\0${item.entry}`;
            if (!alreadyStaged.has(dedupKey)) {
              try {
                const saved = pending.save({
                  target: item.target,
                  action: 'remove',
                  old_text: item.entry,
                  matched_entry: item.entry,
                  reason: 'ruminate-expired',
                });
                alreadyStaged.add(dedupKey);
                summary.expired_staged.push({
                  target: item.target,
                  entry: item.entry.slice(0, 120),
                  pending_id: saved?.id,
                });
              } catch {
                /* ignore */
              }
            }
          }
        }
      }

      // Step 2: 零成本语义去重提案（HRR-256 向量余弦 + 词元 Jaccard，全部进 pending 不静默删）
      if (store && pending?.enabled && !signal.aborted) {
        const vecMap = new Map();
        if (db && typeof db.getEmbeddings === 'function') {
          try {
            for (const row of db.getEmbeddings('fact', LOCAL_HRR_MODEL)) {
              vecMap.set(row.ownerId, row.vector);
            }
          } catch {
            /* ignore */
          }
        }

        const scanTargets = allTargets;
        for (const target of scanTargets) {
          if (signal.aborted) break;
          let entries = [];
          try {
            entries = store.entries(target);
          } catch {
            continue;
          }
          const markedDrop = new Set();
          for (let i = 0; i < entries.length; i += 1) {
            if (signal.aborted) break;
            if (markedDrop.has(i)) continue;
            for (let j = i + 1; j < entries.length; j += 1) {
              if (markedDrop.has(j)) continue;
              const a = entries[i];
              const b = entries[j];
              const jac = tokenJaccard(a, b);
              const va = vecMap.get(contentHash(target, a));
              const vb = vecMap.get(contentHash(target, b));
              const cos = va && vb ? cosine(va, vb) : 0;
              const sim = va && vb ? Math.max(jac, cos * 0.65 + jac * 0.35) : jac;
              if (sim < cfg.dedupThreshold) continue;

              // 保留 pinned 或更长/更完整的条目，仅提议移除冗余副本
              const aPinned = meta?.isPinned?.(target, a) === true;
              const bPinned = meta?.isPinned?.(target, b) === true;
              if (aPinned && bPinned) continue;
              const dropIdx = bPinned ? i : aPinned ? j : a.length >= b.length ? j : i;
              const dropEntry = entries[dropIdx];
              const dedupKey = `${target}\0${dropEntry}`;
              markedDrop.add(dropIdx);
              if (alreadyStaged.has(dedupKey)) continue;
              try {
                const saved = pending.save({
                  target,
                  action: 'remove',
                  old_text: dropEntry,
                  matched_entry: dropEntry,
                  reason: `ruminate-duplicate(${Math.round(sim * 100)}%)`,
                });
                alreadyStaged.add(dedupKey);
                summary.duplicates_staged.push({
                  target,
                  entry: dropEntry.slice(0, 120),
                  similarity: Number(sim.toFixed(2)),
                  pending_id: saved?.id,
                });
              } catch {
                /* ignore */
              }
              if (dropIdx === i) break;
            }
          }
        }
      }

      // Step 3: 碎片日志反思与图谱孤立节点清理
      if (!signal.aborted && cfg.autoReflect && reflector && typeof reflector.reflect === 'function') {
        try {
          const res = await reflector.reflect({ enqueueSuggestions: true });
          summary.insights_enqueued = Number(res?.enqueued) || 0;
          if (Array.isArray(res?.insights) && res.insights.length > 0) {
            summary.insight_previews = res.insights
              .slice(0, 5)
              .map((x) => String(x?.content || x?.text || x?.summary || x || '').trim().slice(0, 90))
              .filter(Boolean);
          }
        } catch {
          /* ignore */
        }
      }

      if (!signal.aborted && db && typeof db.pruneOrphanEntities === 'function') {
        summary.orphans_pruned = db.pruneOrphanEntities();
      }

      summary.cancelled = signal.aborted;
      summary.finished_at = new Date().toISOString();
      status = signal.aborted ? 'cancelled' : 'done';

      const prev = readState();
      writeState({
        last_run_at: summary.finished_at,
        run_count: (prev.run_count || 0) + 1,
        last_summary: summary,
      });

      appendLedger(summary);

      return summary;
    } catch (err) {
      status = 'error';
      summary.finished_at = new Date().toISOString();
      summary.error = err?.message ?? String(err);
      return summary;
    } finally {
      if (activeController === controller) activeController = null;
    }
  }

  function startTimer({ tickMs = 5 * 60_000, idleDebounceMs = 5 * 60_000 } = {}) {
    if (timer) return;
    timer = setInterval(() => {
      const now = Date.now();
      if (status === 'running') return;
      if (lastActivityAt > 0 && now - lastActivityAt < idleDebounceMs) return;
      if (!due(now)) return;
      void run({ reason: 'scheduled', now }).catch(() => undefined);
    }, tickMs);
    if (typeof timer.unref === 'function') timer.unref();
  }

  function stopTimer() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
  }

  function splitAndDedup({
    soulText,
    targets = ['memory', 'user', 'key'],
    minChars = 260,
    soulOverlapThreshold = 0.52,
  } = {}) {
    const resolvedSoul =
      typeof soulText === 'string'
        ? soulText
        : typeof soul?.get === 'function'
          ? String(soul.get()?.content || '')
          : '';
    const existingPending = pending?.enabled ? pending.list() : [];
    const alreadyStaged = new Set(
      existingPending.map((r) => `${r.target}\0${r.matched_entry ?? r.old_text ?? (r.operations?.[0]?.old_text || '')}`),
    );
    const result = {
      entries_scanned: 0,
      entries_split: 0,
      chunks_created: 0,
      soul_duplicates_filtered: 0,
      proposals_staged: 0,
      details: [],
    };
    if (!store) return result;

    for (const target of targets) {
      if (!store.targets?.includes?.(target)) continue;
      const entries = [...store.entries(target)];
      for (const entry of entries) {
        result.entries_scanned += 1;
        const chunks = splitLongEntry(entry, { minChars });
        if (!chunks) {
          // 即使不拆分，若整条与 SOUL.md 高度重复，也提议移除
          if (resolvedSoul && entry.length >= 20 && soulContainmentScore(entry, resolvedSoul) >= 0.72) {
            result.soul_duplicates_filtered += 1;
            const key = `${target}\0${entry}`;
            if (pending?.enabled && !alreadyStaged.has(key)) {
              if (stateDir) appendColdArchive(stateDir, target, entry);
              pending.save({
                target,
                action: 'remove',
                old_text: entry,
                matched_entry: entry,
                reason: '与 SOUL.md 内容高度重复（建议移除以节省配额）',
                source: 'ruminate-split',
              });
              alreadyStaged.add(key);
              result.proposals_staged += 1;
              result.details.push({ target, kind: 'soul_dup_remove', preview: entry.slice(0, 60) });
            }
          }
          continue;
        }

        const kept = [];
        const droppedSoul = [];
        for (const chunk of chunks) {
          if (resolvedSoul && soulContainmentScore(chunk, resolvedSoul) >= soulOverlapThreshold) {
            droppedSoul.push(chunk);
          } else {
            kept.push(chunk);
          }
        }
        result.entries_split += 1;
        result.chunks_created += kept.length;
        result.soul_duplicates_filtered += droppedSoul.length;

        const key = `${target}\0${entry}`;
        if (pending?.enabled && !alreadyStaged.has(key)) {
          if (stateDir) appendColdArchive(stateDir, target, entry);
          const operations = [
            { action: 'remove', old_text: entry, matched_entry: entry },
            ...kept.map((content) => ({ action: 'add', content })),
          ];
          pending.save({
            target,
            action: 'batch',
            old_text: entry,
            matched_entry: entry,
            operations,
            reason: `拆分长条目为 ${kept.length} 条原子记忆${droppedSoul.length ? `，并剔除 ${droppedSoul.length} 条与 SOUL 重复片段` : ''}`,
            source: 'ruminate-split',
          });
          alreadyStaged.add(key);
          result.proposals_staged += 1;
          result.details.push({
            target,
            kind: 'split',
            chunks: kept.length,
            soul_dropped: droppedSoul.length,
            preview: entry.slice(0, 60),
          });
        }
      }
    }
    return result;
  }

  return {
    getStatus,
    getHistory,
    touchActivity,
    due,
    run,
    cancel,
    splitAndDedup,
    startTimer,
    stopTimer,
    paths: { statePath, ledgerPath },
  };
}
