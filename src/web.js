/**
 * 可视化面板的宿主半边：三条只读/写接口，给 `client.js`（左侧栏「记忆」面板）用。
 *
 *   GET  /api/dsh-memory-notes/state   两库条目 + 用量 + pending 列表
 *   POST /api/dsh-memory-notes/write   {target, action: add|patch|remove, old_text?, content?}
 *   POST /api/dsh-memory-notes/pending {id, decision: apply|discard}
 *
 * 信任边界照抄 DSH 生态里同类插件的做法：只接受 loopback 直连（socket 是回环、
 * Host 是回环、不是转发来的、浏览器同源标记正常）。GUI 的 token 由 web 服务自己
 * 兜住，这里只负责「不是本机浏览器就别进」。
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MemoryError } from './store.js';
import { applyRecord, pendingStaleness, summarizePending } from './pending.js';
import { exportBundle, mergeBundle } from './sync.js';
import { buildImportBundle } from './importers.js';
import { findConflictGroups } from './conflicts.js';
import { buildConstellationGraph } from './graph.js';
import { auditSkillText, measureSkillMetadataBudget } from './skill-audit.js';
import { adoptionVerdict, scoreSkill } from './skill-score.js';
import { searchMemory } from './search.js';
import { planInjection } from './snapshot.js';
import { searchSessions } from './session-search.js';
import { querySessionIndex, syncSessionIndex } from './session-indexer.js';
import { computeTemperature } from './meta.js';
import { pickLocalScriptFile, resolveScriptToStep } from './schedules.js';

const ROUTES = {
  state: '/api/dsh-memory-notes/state',
  write: '/api/dsh-memory-notes/write',
  pending: '/api/dsh-memory-notes/pending',
  suggestions: '/api/dsh-memory-notes/suggestions',
  sync: '/api/dsh-memory-notes/sync',
  search: '/api/dsh-memory-notes/search',
  pin: '/api/dsh-memory-notes/pin',
  import: '/api/dsh-memory-notes/import',
  graph: '/api/dsh-memory-notes/graph',
  soul: '/api/dsh-memory-notes/soul',
  engine: '/api/dsh-memory-notes/engine',
  skills: '/api/dsh-memory-notes/skills',
  settings: '/api/dsh-memory-notes/settings',
  gateway: '/api/dsh-memory-notes/gateway',
  heartbeat: '/api/dsh-memory-notes/heartbeat',
  turns: '/api/dsh-memory-notes/turns',
  schedules: '/api/dsh-memory-notes/schedules',
  schedulesSave: '/api/dsh-memory-notes/schedules/save',
  schedulesRun: '/api/dsh-memory-notes/schedules/run',
  schedulesStop: '/api/dsh-memory-notes/schedules/stop',
  schedulesDelete: '/api/dsh-memory-notes/schedules/delete',
  schedulesRuns: '/api/dsh-memory-notes/schedules/runs',
  schedulesPick: '/api/dsh-memory-notes/schedules/pick',
};

const MAX_BODY_BYTES = 1024 * 1024;

/* ------------------------------- 访问控制 -------------------------------- */

function isIPv4Loopback(v4) {
  const parts = v4.split('.');
  return (
    parts.length === 4 &&
    parts[0] === '127' &&
    parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)
  );
}

function isLoopbackAddress(address) {
  if (address === undefined) return false;
  const normalized = String(address).toLowerCase();
  if (normalized === '::1') return true;
  if (normalized.startsWith('::ffff:')) return isIPv4Loopback(normalized.slice(7));
  return isIPv4Loopback(normalized);
}

function isLoopbackHostname(hostname) {
  if (hostname === 'localhost' || hostname === '[::1]' || hostname === '::1') return true;
  return isIPv4Loopback(hostname);
}

export function isLoopbackRequest(request) {
  const socket = request?.socket;
  if (!isLoopbackAddress(socket?.remoteAddress)) return false;
  const headers = request?.headers ?? {};
  // 带转发头说明前面有代理，socket 地址描述的是代理而不是客户端。
  if (headers['cf-connecting-ip'] !== undefined || headers['x-forwarded-for'] !== undefined) return false;
  const host = headers.host;
  if (typeof host !== 'string' || host === '') return false;
  let hostUrl;
  try {
    hostUrl = new URL(`http://${host}`);
  } catch {
    return false;
  }
  if (!isLoopbackHostname(hostUrl.hostname)) return false;
  if (headers['sec-fetch-site'] === 'cross-site') return false;
  const origin = headers.origin;
  if (origin === undefined) return true;
  try {
    return new URL(origin).host === hostUrl.host;
  } catch {
    return false;
  }
}

/* -------------------------------- 业务逻辑 -------------------------------- */

function targetView(store, target) {
  const entries = [...store.entries(target)];
  return {
    entries,
    used: store.charCount(target),
    limit: store.limit(target),
    percent: store.percent(target),
    usage: store.usagePct(target),
  };
}

export function createWebApi({ store, pending, reviewLog, writeLog, suggestions, review, meta, soul, memoryManager, library, skillCases, curator, settings, ruminator, gateway, heartbeat, turnLedger, schedules } = {}) {
  const pendingEnabled = pending?.enabled === true;
  const suggestionsEnabled = typeof suggestions?.take === 'function';

  function pendingItems() {
    if (!pendingEnabled) return [];
    return pending.list().map((record) => ({ ...summarizePending(record), ...pendingStaleness(store, record) }));
  }

  function suggestionItems() {
    if (!suggestionsEnabled) return [];
    try {
      return (suggestions.list() ?? []).slice(-20).map(({ id, created_at, target, text }) => ({
        id,
        created_at,
        target,
        text,
      }));
    } catch {
      return [];
    }
  }

  function reviewView() {
    try {
      const value = typeof review === 'function' ? review() : review;
      if (!value || typeof value !== 'object') return { due: false, turns_since: 0, interval: 0, mode: 'off' };
      return {
        due: value.due === true,
        turns_since: Number(value.turns_since) || 0,
        interval: Number(value.interval) || 0,
        mode: value.mode === 'auto' ? 'auto' : value.mode === 'off' ? 'off' : 'suggest',
      };
    } catch {
      return { due: false, turns_since: 0, interval: 0, mode: 'off' };
    }
  }

  function reviewItems() {
    try {
      return reviewLog?.recent?.(10) ?? [];
    } catch {
      return [];
    }
  }

  function writeItems() {
    try {
      return writeLog?.recent?.(20) ?? [];
    } catch {
      return [];
    }
  }

  return {
    /** 0.26.0 A1：某会话某回合的记忆读写账（回合记忆栏用）。只读，不改记忆。 */
    turns({ sessionId, turn, messageId = '' } = {}) {
      const sid = String(sessionId ?? '').trim();
      if (!sid) return { ok: false, error: 'sessionId required' };
      if (!turnLedger || typeof turnLedger.forTurn !== 'function') {
        return { ok: true, sessionId: sid, turn: Number(turn) || 0, items: [], summary: null, available: false };
      }
      const t = Number(turn);
      if (!Number.isFinite(t)) return { ok: false, error: 'turn must be a number' };
      // 0.26.0 A2：带 messageId 时附带该条回复的候选正文（一键存入预填）。
      const reply = messageId && typeof turnLedger.replyText === 'function'
        ? turnLedger.replyText(sid, messageId)
        : '';
      return {
        ok: true,
        sessionId: sid,
        turn: t,
        available: true,
        ...(messageId ? { messageId, reply } : {}),
        items: turnLedger.forTurn(sid, t),
        summary: turnLedger.summary(sid, t),
      };
    },

    state() {
      const targets = {};
      const conflicts = [];
      for (const target of store?.targets ?? ['memory', 'user']) {
        try {
          targets[target] = targetView(store, target);
          for (const pair of findConflictGroups(targets[target].entries ?? [])) {
            conflicts.push({ target, ...pair });
          }
        } catch {
          /* 某一轨读失败不应让整个面板报错 */
        }
      }
      const pinned = {};
      const expiry = {};
      const temperature = {};
      const nowMs = Date.now();
      const halfLifeDays = Number(settings?.get?.()?.decayHalfLifeDays) || 30;
      // 0.26.0：把「本轮注入多少 / 丢了多少」也报给面板，口径与真实注入共用 planInjection。
      let inject = null;
      try {
        const st = settings?.get?.() ?? {};
        const snapshotTargets = (store?.targets ?? []).filter((t) => ['memory', 'user', 'key'].includes(t));
        const plan = planInjection({
          store,
          targets: snapshotTargets,
          injectBudget: st.injectBudgetChars,
          keyInjectCap: st.keyInjectCharLimit,
        });
        const perTarget = {};
        for (const [t, info] of Object.entries(plan.perTarget)) {
          perTarget[t] = { injected: info.chars, stored: info.total, dropped: info.dropped, cap: Number.isFinite(info.cap) ? info.cap : null };
        }
        inject = {
          budget: st.injectBudgetChars ?? null,
          keyCap: st.keyInjectCharLimit ?? null,
          soulCap: st.soulCharLimit ?? null,
          used: plan.usedChars,
          dropped: plan.droppedTotal,
          perTarget,
        };
      } catch {
        /* 注入规划失败不影响面板其余部分 */
      }
      if (meta && typeof meta.isPinned === 'function') {
        for (const target of Object.keys(targets)) {
          const entries = targets[target].entries ?? [];
          const list = entries.filter((e) => meta.isPinned(target, e));
          if (list.length) pinned[target] = list;
          if (typeof meta.get === 'function') {
            const expMap = {};
            const tempMap = {};
            for (const e of entries) {
              const rec = meta.get(target, e);
              const vt = Number(rec?.valid_to) || 0;
              if (vt > 0) {
                expMap[e] = {
                  ttl_kind: rec?.ttl_kind || 'temporary',
                  valid_to: vt,
                  expired: !rec?.pinned && vt <= nowMs,
                };
              }
              tempMap[e] = computeTemperature(rec, { halfLifeDays, now: nowMs });
            }
            if (Object.keys(expMap).length) expiry[target] = expMap;
            if (Object.keys(tempMap).length) temperature[target] = tempMap;
          }
        }
      }
      const recall = memoryManager?.getLastRecall?.();
      const engine = memoryManager?.provider?.db?.getStats?.();
      const ruminate = ruminator?.getStatus?.() ?? null;
      return {
        ok: true,
        targets,
        conflicts,
        ...(Object.keys(pinned).length ? { pinned } : {}),
        ...(Object.keys(expiry).length ? { expiry } : {}),
        ...(Object.keys(temperature).length ? { temperature } : {}),
        ...(ruminate ? { ruminate } : {}),
        ...(recall && recall.count > 0 ? { lastRecall: recall } : {}),
        ...(engine ? { engine: { provider: memoryManager.provider.name, ...engine } } : {}),
        ...(inject ? { inject } : {}),
        pending: pendingItems(),
        suggestions: suggestionItems(),
        review: reviewView(),
        reviews: reviewItems(),
        writes: writeItems(),
      };
    },

    graph({ threshold } = {}) {
      try {
        const edgeThreshold = threshold !== undefined && threshold !== '' ? Number(threshold) : undefined;
        const db = memoryManager?.provider?.db;
        return { ok: true, ...buildConstellationGraph({ store, meta, soul, db, edgeThreshold }) };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    soulGet() {
      if (!soul || typeof soul.get !== 'function') return { ok: false, error: 'SOUL store is unavailable' };
      try {
        return { ok: true, soul: soul.get() };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    soulUpdate(body) {
      if (!soul || typeof soul.save !== 'function') return { ok: false, error: 'SOUL store is unavailable' };
      const input = body && typeof body === 'object' ? body : {};
      const action = typeof input.action === 'string' ? input.action : 'save';
      try {
        let next;
        if (action === 'toggle') next = soul.setEnabled(input.enabled !== false);
        else if (action === 'restore') next = soul.restore(input.id);
        else if (action === 'import_hermes') next = soul.importFromHermes(input.path);
        else next = soul.save(input.content ?? '', { enabled: input.enabled, note: input.note || 'panel' });
        return { ok: true, soul: next };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    engineGet() {
      const stats = memoryManager?.provider?.db?.getStats?.() ?? null;
      const configView = memoryManager?.provider?.engineConfig?.getPublic?.() ?? null;
      const ruminate = ruminator?.getStatus?.() ?? null;
      return { ok: true, stats, config: configView, lastRecall: memoryManager?.getLastRecall?.() ?? null, ruminate };
    },

    async engineAction(body) {
      const input = body && typeof body === 'object' ? body : {};
      const action = typeof input.action === 'string' ? input.action : 'save';
      if (action === 'ruminate_run') {
        if (!ruminator) return { ok: false, error: 'ruminator is unavailable' };
        const summary = await ruminator.run({ reason: 'manual' });
        return { ok: true, action, summary, ruminate: ruminator.getStatus(), state: this.state() };
      }
      if (action === 'ruminate_cancel') {
        if (!ruminator) return { ok: false, error: 'ruminator is unavailable' };
        const res = ruminator.cancel();
        return { ok: true, action, ...res, ruminate: ruminator.getStatus() };
      }
      if (action === 'split_dedup') {
        if (!ruminator || typeof ruminator.splitAndDedup !== 'function') {
          return { ok: false, error: 'ruminator split_dedup is unavailable' };
        }
        const summary = ruminator.splitAndDedup();
        return { ok: true, action, summary, state: this.state() };
      }
      if (!memoryManager) return { ok: false, error: 'memory engine is unavailable' };
      try {
        if (action === 'reindex') {
          const result = await memoryManager.reindex({ syncSessions: true });
          return { ok: true, action, ...result, stats: memoryManager.provider?.db?.getStats?.() };
        }
        if (action === 'reflect') {
          const result = await memoryManager.reflect({
            topic: typeof input.topic === 'string' ? input.topic : '',
            enqueueSuggestions: input.enqueueSuggestions === true,
          });
          return { ok: true, action, ...result };
        }
        const cfgStore = memoryManager.provider?.engineConfig;
        if (!cfgStore) return { ok: false, error: 'engine config store is unavailable' };
        const next = cfgStore.save(input);
        return { ok: true, action: 'save', config: next };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    syncExport() {
      try {
        return { ok: true, bundle: exportBundle(store) };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    search({ q, target, limit, since, until, scope } = {}) {
      if (typeof q !== 'string' || !q.trim()) return { ok: true, results: [] };
      if (target === 'sessions') {
        const memDb = memoryManager?.provider?.db;
        if (memDb) {
          syncSessionIndex(memDb, {
            sessionsDir: memoryManager.provider.sessionsDir,
            maxFiles: memoryManager.provider.sessionIndexMaxFiles,
          });
          const res = querySessionIndex(memDb, { query: q, limit: Number(limit) || 10 });
          return {
            ok: true,
            results: (res.results || []).map((h) => ({
              target: 'sessions',
              session_id: h.session_id,
              message_id: h.message_id,
              entry: `[${h.session_id.slice(0, 8)}] ${h.snippet}`,
              date: h.ts ? new Date(h.ts).toISOString().slice(0, 10) : undefined,
              score: h.score,
            })),
          };
        }
        const hits = searchSessions(q, { limit });
        return {
          ok: true,
          results: hits.map((h) => ({
            target: 'sessions',
            entry: `${h.title ? `[${h.title}] ` : ''}${h.snippet}`,
            date: h.timestamp ? h.timestamp.slice(0, 10) : undefined,
            score: h.score,
          })),
        };
      }
      const targets = store?.targets ?? [];
      const filterTarget = typeof target === 'string' && targets.includes(target) ? target : undefined;
      const filterScope = scope === 'all' ? 'all' : 'current';
      return {
        ok: true,
        results: searchMemory(store, q, {
          target: filterTarget,
          limit,
          since: typeof since === 'string' && since ? since : undefined,
          until: typeof until === 'string' && until ? until : undefined,
          scope: filterScope,
        }),
      };
    },

    syncMerge(body) {
      const bundle = body && typeof body === 'object' && body.bundle ? body.bundle : body;
      try {
        const result = mergeBundle(store, bundle);
        return { ok: true, ...result, state: this.state() };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    pinEntry(body) {
      const input = body && typeof body === 'object' ? body : {};
      if (!meta || typeof meta.setPinned !== 'function') {
        return { ok: false, error: 'metadata store is unavailable' };
      }
      const target = input.target;
      const entry = typeof input.entry === 'string' ? input.entry : '';
      if (!entry.trim()) return { ok: false, error: 'entry is required' };
      try {
        store.assertTarget(target);
        const record = meta.setPinned(target, entry, input.pinned !== false);
        return { ok: true, pinned: record.pinned, state: this.state() };
      } catch (err) {
        if (err instanceof MemoryError) return { ok: false, error: err.message, ...err.detail };
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    importExternal(body) {
      const input = body && typeof body === 'object' ? body : {};
      const format = typeof input.format === 'string' ? input.format.trim() : '';
      const dir = typeof input.dir === 'string' && input.dir.trim() ? input.dir.trim() : undefined;
      try {
        const bundle = buildImportBundle(format, dir);
        const result = mergeBundle(store, bundle);
        return { ok: true, format, ...result, state: this.state() };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    write(body) {
      const input = body && typeof body === 'object' ? body : {};
      const target = input.target;
      const action = input.action;
      const content = typeof input.content === 'string' ? input.content : undefined;
      const oldText = typeof input.old_text === 'string' ? input.old_text : undefined;
      store.lastSource = 'panel';
      try {
        store.assertTarget(target);
        let result;
        if (action === 'add') {
          if (typeof content !== 'string' || !content.trim()) {
            return { ok: false, error: "content is required for 'add'" };
          }
          result = store.add(target, content);
          if (meta && typeof meta.setExpiry === 'function' && (input.ttl_days !== undefined || input.valid_to !== undefined)) {
            const rec = meta.setExpiry(target, content.trim(), { ttl_days: input.ttl_days, valid_to: input.valid_to });
            memoryManager?.provider?.db?.updateFactExpiry?.(target, content.trim(), { ttl_kind: rec.ttl_kind, valid_to: rec.valid_to });
          }
        } else if (action === 'patch') {
          if (typeof content !== 'string' || !content.trim()) {
            return { ok: false, error: "content is required for 'patch'" };
          }
          if (typeof oldText !== 'string' || !oldText.trim()) {
            return { ok: false, error: "old_text is required for 'patch'" };
          }
          result = store.patch(target, oldText, content);
          if (meta && typeof meta.setExpiry === 'function' && (input.ttl_days !== undefined || input.valid_to !== undefined)) {
            const updatedEntry = result?.entry ?? content.trim();
            const rec = meta.setExpiry(target, updatedEntry, { ttl_days: input.ttl_days, valid_to: input.valid_to });
            memoryManager?.provider?.db?.updateFactExpiry?.(target, updatedEntry, { ttl_kind: rec.ttl_kind, valid_to: rec.valid_to });
          }
        } else if (action === 'set_expiry') {
          if (!meta || typeof meta.setExpiry !== 'function') {
            return { ok: false, error: 'metadata store is unavailable' };
          }
          const entry = typeof input.entry === 'string' && input.entry.trim() ? input.entry : oldText;
          if (!entry || !entry.trim()) return { ok: false, error: "entry is required for 'set_expiry'" };
          const rec = meta.setExpiry(target, entry, { ttl_days: input.ttl_days, valid_to: input.valid_to });
          memoryManager?.provider?.db?.updateFactExpiry?.(target, entry, { ttl_kind: rec.ttl_kind, valid_to: rec.valid_to });
          result = { ttl_kind: rec.ttl_kind, valid_to: rec.valid_to };
        } else if (action === 'remove') {
          if (typeof oldText !== 'string' || !oldText.trim()) {
            return { ok: false, error: "old_text is required for 'remove'" };
          }
          result = store.remove(target, oldText);
        } else if (action === 'restore') {
          // 撤销面板删除：刚腾出的空间不算超预算，跳过预算/近似门（硬上限仍然生效）。
          if (typeof content !== 'string' || !content.trim()) {
            return { ok: false, error: "content is required for 'restore'" };
          }
          const position = Number.isInteger(input.position) ? input.position : undefined;
          result = store.add(target, content, { skipGates: true, position });
        } else {
          return { ok: false, error: `Unknown action '${String(action)}'. Use: add, patch, remove, restore` };
        }
        return { ok: true, result, state: this.state() };
      } catch (err) {
        if (err instanceof MemoryError) return { ok: false, error: err.message, ...err.detail };
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    pendingDecision(body) {
      const input = body && typeof body === 'object' ? body : {};
      if (!pendingEnabled) return { ok: false, error: 'pending queue is unavailable' };
      const id = typeof input.id === 'string' ? input.id : '';
      const loaded = pending.take(id);
      if (!loaded) return { ok: false, error: `no pending entry '${id}'` };
      if (input.decision === 'discard') {
        const dropped = pending.drop(loaded.file);
        return {
          ok: true,
          discarded_pending: id,
          ...(dropped ? {} : { drop_failed: true }),
          state: this.state(),
        };
      }
      try {
        store.lastSource = 'panel';
        const result = applyRecord(store, loaded.record);
        const dropped = pending.drop(loaded.file);
        return {
          ok: true,
          applied_pending: id,
          result,
          ...(dropped ? {} : { drop_failed: true }),
          state: this.state(),
        };
      } catch (err) {
        if (err instanceof MemoryError) return { ok: false, error: err.message, ...err.detail };
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    suggestionsDecision(body) {
      const input = body && typeof body === 'object' ? body : {};
      if (!suggestionsEnabled) return { ok: false, error: 'suggestion queue is unavailable' };
      const id = typeof input.id === 'string' ? input.id : '';
      const record = suggestions.take(id);
      if (!record) return { ok: false, error: `no suggestion '${id}'` };
      if (input.decision === 'discard') {
        const dropped = suggestions.drop(id);
        return {
          ok: true,
          discarded_suggestion: id,
          ...(dropped ? {} : { drop_failed: true }),
          state: this.state(),
        };
      }
      if (input.decision !== 'accept') {
        return { ok: false, error: "decision must be 'accept' or 'discard'" };
      }
      try {
        store.lastSource = 'panel';
        const result = store.add(record.target, record.text);
        const dropped = suggestions.drop(id);
        return {
          ok: true,
          accepted_suggestion: id,
          result,
          ...(dropped ? {} : { drop_failed: true }),
          state: this.state(),
        };
      } catch (err) {
        // 含 § / 超限等失败时保留建议，用户还能在面板里看过再决定。
        if (err instanceof MemoryError) {
          return { ok: false, error: err.message, ...err.detail, state: this.state() };
        }
        return { ok: false, error: err?.message ?? String(err), state: this.state() };
      }
    },

    skills() {
      if (!library || settings?.get?.()?.skillsEnabled === false) return { ok: false, error: 'skills are disabled' };
      try {
        const dshHome = process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh');
        const extraRoots = [path.join(dshHome, 'skills'), path.join(os.homedir(), '.agents', 'skills')].filter(
          (r) => path.resolve(r) !== path.resolve(library.dir) && fs.existsSync(r),
        );
        const caseInsensitive = process.platform === 'win32';
        const extraRootEntries = extraRoots.map((r) => {
          let names = [];
          try {
            names = fs
              .readdirSync(r, { withFileTypes: true })
              .filter((d) => d.isDirectory() && fs.existsSync(path.join(r, d.name, 'SKILL.md')))
              .map((d) => (caseInsensitive ? d.name.toLowerCase() : d.name));
          } catch {
            names = [];
          }
          return { root: r, names: new Set(names) };
        });
        const shadowsFor = (name) => {
          const key = caseInsensitive ? String(name).toLowerCase() : String(name);
          return extraRootEntries.filter((entry) => entry.names.has(key)).map((entry) => entry.root);
        };
        const inspectSkillFile = (filePath, skillName) => {
          try {
            const raw = filePath && fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
            return {
              audit: auditSkillText(raw),
              meta_chars: measureSkillMetadataBudget(raw, skillName).chars,
            };
          } catch {
            return { audit: { level: 'clean', findings: [] }, meta_chars: String(skillName || '').length };
          }
        };

        const listed = library.list() ?? [];
        const descriptions = new Map(listed.map((skill) => [skill.name, skill.description ?? '']));
        const categoriesMap = new Map(listed.map((skill) => [skill.name, skill.category || '未分类']));
        const active = (library.activity() ?? []).map((skill) => {
          const inspected = inspectSkillFile(skill.path, skill.name);
          return {
            name: skill.name,
            description: descriptions.get(skill.name) ?? '',
            category: categoriesMap.get(skill.name) || '未分类',
            state: skill.state,
            disabled: false,
            pinned: skill.pinned === true,
            use_count: skill.use_count ?? 0,
            patch_count: skill.patch_count ?? 0,
            last_activity: skill.lastActivity,
            path: skill.path,
            source_dir: library.dir,
            shadows: shadowsFor(skill.name),
            audit: inspected.audit,
            meta_chars: inspected.meta_chars,
          };
        });
        const disabled = (typeof library.listDisabled === 'function' ? library.listDisabled() : []).map((skill) => {
          const inspected = inspectSkillFile(skill.path, skill.name);
          return {
            name: skill.name,
            description: skill.description ?? '',
            category: skill.category || '未分类',
            state: 'disabled',
            disabled: true,
            pinned: false,
            use_count: skill.use_count ?? 0,
            patch_count: skill.patch_count ?? 0,
            last_activity: skill.lastActivity,
            path: skill.path,
            source_dir: path.join(library.dir, '.disabled'),
            shadows: [],
            audit: inspected.audit,
            meta_chars: inspected.meta_chars,
          };
        });
        const skills = [...active, ...disabled];
        const categories = [...new Set(skills.map((s) => s.category || '未分类'))].sort();
        const enabledSkills = active.filter((s) => s.state !== 'archived');
        const metadata_budget = {
          used: enabledSkills.reduce((sum, s) => sum + (Number(s.meta_chars) || 0), 0),
          limit: 4000,
          enabled_count: enabledSkills.length,
        };
        const ledger = typeof library.listLedger === 'function' ? library.listLedger('', 50) : [];
        const curatorInfo = curator
          ? {
              ...(typeof curator.state === 'function' ? curator.state() : {}),
              ...(typeof curator.status === 'function' ? curator.status() : {}),
              ...(typeof curator.config === 'function' ? curator.config() : {}),
            }
          : null;
        return { ok: true, dir: library.dir, count: skills.length, categories, metadata_budget, skills, ledger, curator: curatorInfo };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    async skillAction(body) {
      const input = body && typeof body === 'object' ? body : {};
      const name = typeof input.name === 'string' ? input.name : '';
      if (!library || settings?.get?.()?.skillsEnabled === false) return { ok: false, error: 'skills are disabled' };

      try {
        if (input.action === 'read') {
          const skill = library.read(name);
          if (!skill) return { ok: false, error: `skill ${name} not found` };
          const history = typeof library.listHistory === 'function' ? library.listHistory(name) : [];
          const ledger = typeof library.listLedger === 'function' ? library.listLedger(name, 30) : [];
          const cases = skillCases ? skillCases.list(name) : [];
          const score = skillCases && typeof scoreSkill === 'function'
            ? scoreSkill({ text: skill.text, cases }).score
            : undefined;
          return { ok: true, name: skill.name, category: skill.category || '未分类', text: skill.text, path: skill.path, history, ledger, cases, score };
        }
        if (input.action === 'create') {
          const result = library.create({
            name,
            description: input.description,
            category: input.category,
            body: input.body,
            actor: 'user',
          });
          return result?.success === false
            ? { ok: false, error: result.error ?? 'create failed' }
            : { ok: true, name: result.name, path: result.path, category: result.category || '未分类' };
        }
        if (input.action === 'scan_hermes') {
          if (typeof library.scanHermesSkills !== 'function') return { ok: false, error: 'not supported' };
          const result = library.scanHermesSkills(input.dir);
          return result?.ok === false
            ? { ok: false, error: result.error || 'scan failed', dir: result.dir }
            : { ok: true, ...result };
        }
        if (input.action === 'import_hermes') {
          if (!Array.isArray(input.names) || !input.names.length) return { ok: false, error: 'select at least one skill' };
          if (typeof library.importHermesSkills !== 'function') return { ok: false, error: 'not supported' };
          const result = library.importHermesSkills({
            dir: input.dir,
            names: input.names,
            enable: input.enable !== false,
            overwrite: input.overwrite === true,
          });
          return result?.ok === false ? { ok: false, error: result.error || 'import failed' } : result;
        }
        /* B1：用例集增删查。 */
        if (input.action === 'case_list') {
          if (!skillCases) return { ok: false, error: 'cases are disabled' };
          return { ok: true, name, cases: skillCases.list(name) };
        }
        if (input.action === 'case_add') {
          if (!skillCases) return { ok: false, error: 'cases are disabled' };
          const result = skillCases.add(name, input.case ?? input);
          if (result.success === false) return { ok: false, error: result.error ?? 'add case failed' };
          return { ok: true, name, case: result.case, cases: skillCases.list(name) };
        }
        if (input.action === 'case_remove') {
          if (!skillCases) return { ok: false, error: 'cases are disabled' };
          const result = skillCases.remove(name, input.id);
          if (result.success === false) return { ok: false, error: result.error ?? 'remove case failed' };
          return { ok: true, name, cases: skillCases.list(name) };
        }

        /* B2(a)：离线代理分。给了 draft 就评草案，否则评当前 SKILL.md。 */
        if (input.action === 'score') {
          if (!skillCases) return { ok: false, error: 'cases are disabled' };
          const cases = skillCases.list(name);
          const current = library.read(name);
          if (!current) return { ok: false, error: `skill ${name} not found` };
          const proposal = typeof input.text === 'string' && input.text.trim() ? input.text : '';
          const base = scoreSkill({ text: current.text, cases });
          if (!proposal) return { ok: true, name, current: base, cases: cases.length, proxyOnly: true };
          const next = scoreSkill({ text: proposal, cases, previousText: current.text });
          const verdict = adoptionVerdict({ current: base, proposal: next });
          return { ok: true, name, current: base, proposal: next, verdict, cases: cases.length, proxyOnly: true };
        }
        if (input.action === 'pin' || input.action === 'unpin') {
          const result = library.pin(name, input.action === 'pin');
          return result?.success === false
            ? { ok: false, error: result.error ?? 'pin failed' }
            : { ok: true, name, pinned: result?.pinned === true };
        }
        if (input.action === 'disable' || input.action === 'enable') {
          const fn = input.action === 'disable' ? library.disable : library.enable;
          const result = typeof fn === 'function' ? fn(name) : { success: false, error: 'not supported' };
          return result?.success === false
            ? { ok: false, error: result.error ?? `${input.action} failed` }
            : { ok: true, name, disabled: result?.disabled === true };
        }
        if (input.action === 'save') {
          if (typeof input.text !== 'string') return { ok: false, error: 'text is required' };
          const result =
            typeof library.saveRaw === 'function'
              ? library.saveRaw(name, input.text, { category: input.category, actor: 'user' })
              : { success: false, error: 'not supported' };
          return result?.success === false
            ? { ok: false, error: result.error ?? 'save failed' }
            : { ok: true, name, text: result.text, category: result.category || '未分类', history: result.history ?? [] };
        }
        if (input.action === 'restore') {
          const result =
            typeof library.restoreHistory === 'function'
              ? library.restoreHistory(name, input.history_id)
              : { success: false, error: 'not supported' };
          return result?.success === false
            ? { ok: false, error: result.error ?? 'restore failed' }
            : { ok: true, name, text: result.text, category: result.category || '未分类', history: result.history ?? [] };
        }
        if (input.action === 'delete') {
          const result = library.remove({ name, absorbedInto: input.absorbed_into });
          return result?.success === false
            ? { ok: false, error: result.error ?? 'delete failed' }
            : { ok: true, name, absorbed_into: result?.absorbed_into };
        }
        return {
          ok: false,
          error: `Unknown action '${String(input.action)}'. Use: read, create, scan_hermes, import_hermes, pin, unpin, disable, enable, save, restore, delete`,
        };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    settingsGet() {
      if (!settings) return { ok: false, error: 'settings store is unavailable' };
      return {
        ok: true,
        settings: settings.get(),
        defaults: settings.defaults,
        engine: memoryManager?.getEngineConfig?.() ?? null,
      };
    },

    settingsSave(body) {
      if (!settings) return { ok: false, error: 'settings store is unavailable' };
      const input = body && typeof body === 'object' ? body : {};
      try {
        const next = input.action === 'reset' ? settings.reset() : settings.save(input.settings ?? input);
        let engine = memoryManager?.getEngineConfig?.() ?? null;
        if (input.engine && typeof memoryManager?.updateEngineConfig === 'function') {
          engine = memoryManager.updateEngineConfig(input.engine);
        }
        return { ok: true, settings: next, engine, state: this.state() };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    gatewayGet() {
      if (!gateway) return { ok: false, error: 'gateway is unavailable' };
      return { ok: true, gateway: gateway.getStatus() };
    },

    async gatewayAction(body) {
      if (!gateway) return { ok: false, error: 'gateway is unavailable' };
      const input = body && typeof body === 'object' ? body : {};
      const action = typeof input.action === 'string' ? input.action : 'save_config';
      try {
        if (action === 'save_config') {
          gateway.saveConfig(input.config ?? input);
          return { ok: true, action, gateway: gateway.getStatus() };
        }
        if (action === 'set_autostart') {
          const res = gateway.setDaemonAutoStart(Boolean(input.enabled));
          if (!res?.ok) return { ok: false, action, error: res?.error || '开机自启设置失败', gateway: gateway.getStatus() };
          return { ok: true, action, enabled: Boolean(res.enabled), gateway: gateway.getStatus() };
        }
        if (action === 'start_qr') {
          const pid = typeof input.platform === 'string' && input.platform.trim() ? input.platform.trim() : 'weixin';
          return { ok: true, action, platform: pid, gateway: await gateway.startQrLogin(pid) };
        }
        if (action === 'reconnect') {
          return { ok: true, action, gateway: await gateway.reconnect() };
        }
        if (action === 'disconnect') {
          return { ok: true, action, gateway: await gateway.disconnect() };
        }
        if (action === 'logout') {
          return { ok: true, action, gateway: await gateway.logout() };
        }
        if (action === 'reset_session') {
          await gateway.resetSession(typeof input.chatId === 'string' ? input.chatId : undefined);
          return { ok: true, action, gateway: gateway.getStatus() };
        }
        if (action === 'create_window') {
          const win = await gateway.createWindow({
            chatId: typeof input.chatId === 'string' ? input.chatId : '',
            platform: typeof input.platform === 'string' ? input.platform : 'weixin',
            title: typeof input.title === 'string' ? input.title : '',
          });
          return { ok: true, action, window: win, gateway: gateway.getStatus() };
        }
        if (action === 'ensure_window') {
          const res = await gateway.ensureWindow(typeof input.sessionId === 'string' ? input.sessionId : '');
          return res.ok ? { ok: true, action, window: res.window, gateway: gateway.getStatus() } : { ok: false, error: res.error };
        }
        if (action === 'switch_window') {
          const res = await gateway.switchWindow(typeof input.sessionId === 'string' ? input.sessionId : '');
          return res.ok ? { ok: true, action, gateway: gateway.getStatus() } : { ok: false, error: res.error };
        }
        if (action === 'rename_window') {
          const res = gateway.renameWindow(typeof input.sessionId === 'string' ? input.sessionId : '', input.title);
          return res.ok ? { ok: true, action, gateway: gateway.getStatus() } : { ok: false, error: res.error };
        }
        if (action === 'archive_window') {
          const res = await gateway.archiveWindow(typeof input.sessionId === 'string' ? input.sessionId : '', input.archived !== false);
          return res.ok ? { ok: true, action, gateway: gateway.getStatus() } : { ok: false, error: res.error };
        }
        if (action === 'delete_window') {
          const res = await gateway.deleteWindow(typeof input.sessionId === 'string' ? input.sessionId : '');
          return res.ok ? { ok: true, action, gateway: gateway.getStatus() } : { ok: false, error: res.error };
        }
        if (action === 'configure_platform') {
          const pid = typeof input.platform === 'string' ? input.platform : '';
          if (!pid) return { ok: false, error: 'platform is required' };
          return { ok: true, action, gateway: gateway.configurePlatform(pid, input.patch ?? input) };
        }
        return { ok: false, error: `Unknown gateway action '${action}'` };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    heartbeatGet() {
      if (!heartbeat) return { ok: false, error: 'heartbeat engine not initialized' };
      try {
        const hb = heartbeat.getStatus();
        const gwSessions = gateway?.getStatus?.()?.sessions;
        const available_sessions = Array.isArray(gwSessions)
          ? gwSessions.map((s) => ({
              id: s.sessionId,
              title: s.title || s.sessionId.slice(0, 14),
              platform: s.platform || 'im',
              active: Boolean(s.active),
            }))
          : [];
        return { ok: true, heartbeat: { ...hb, available_sessions } };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    async heartbeatAction(body) {
      if (!heartbeat) return { ok: false, error: 'heartbeat engine not initialized' };
      const input = body && typeof body === 'object' ? body : {};
      const action = typeof input.action === 'string' ? input.action : '';
      const withSessions = () => {
        const hb = heartbeat.getStatus();
        const gwSessions = gateway?.getStatus?.()?.sessions;
        const available_sessions = Array.isArray(gwSessions)
          ? gwSessions.map((s) => ({
              id: s.sessionId,
              title: s.title || s.sessionId.slice(0, 14),
              platform: s.platform || 'im',
              active: Boolean(s.active),
            }))
          : [];
        return { ...hb, available_sessions };
      };
      try {
        if (action === 'save_config') {
          heartbeat.saveConfig(input.config ?? input);
          return { ok: true, action, heartbeat: withSessions() };
        }
        if (action === 'poke') {
          const res = heartbeat.setPoke(typeof input.text === 'string' ? input.text : '');
          return { ok: true, action, ...res, heartbeat: withSessions() };
        }
        if (action === 'toggle_brake') {
          const res = heartbeat.toggleBrake(typeof input.brake === 'boolean' ? input.brake : undefined);
          return { ok: true, action, ...res, heartbeat: withSessions() };
        }
        if (action === 'set_focus') {
          const res = heartbeat.setFocus(Number(input.minutes) || 0);
          return { ok: true, action, ...res, heartbeat: withSessions() };
        }
        if (action === 'clear_waiting') {
          const res = heartbeat.clearWaiting();
          return { ok: true, action, ...res, heartbeat: withSessions() };
        }
        if (action === 'reset_today') {
          const res = heartbeat.resetToday();
          return { ok: true, action, ...res, heartbeat: withSessions() };
        }
        if (action === 'cancel_expect') {
          const res = heartbeat.cancelExpect(typeof input.id === 'string' ? input.id : '');
          return res.ok ? { ok: true, action, heartbeat: withSessions() } : { ok: false, error: res.reason || 'cancel failed' };
        }
        if (action === 'tick_now') {
          const res = await heartbeat.tick();
          return { ok: true, action, result: res, heartbeat: withSessions() };
        }
        return { ok: false, error: `Unknown heartbeat action '${action}'` };
      } catch (err) {
        return { ok: false, error: err?.message ?? String(err) };
      }
    },

    schedulesList() {
      if (!schedules) return { ok: false, status: 503, error: '定时服务暂不可用' };
      return schedules.list();
    },

    schedulesSave(body) {
      if (!schedules) return { ok: false, status: 503, error: '定时服务暂不可用' };
      const input = body && typeof body === 'object' ? body : {};
      const payload = Object.hasOwn(input, 'job') ? input.job : input;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return { ok: false, status: 400, error: '任务配置必须是对象' };
      }
      return schedules.save(payload);
    },

    schedulesRun(body) {
      if (!schedules) return { ok: false, status: 503, error: '定时服务暂不可用' };
      const input = body && typeof body === 'object' ? body : {};
      const id = typeof input.id === 'string' ? input.id.trim() : '';
      if (!id) return { ok: false, status: 400, error: '缺少任务 id' };
      const res = schedules.runNow(id);
      if (!res.ok) return { ok: false, status: res.status || 400, error: res.error };
      return { ok: true, runId: res.runId, queued: Boolean(res.queued), mutexGroup: res.mutexGroup || '' };
    },

    schedulesStop(body) {
      if (!schedules) return { ok: false, status: 503, error: '定时服务暂不可用' };
      const input = body && typeof body === 'object' ? body : {};
      const id = typeof input.id === 'string' ? input.id.trim() : '';
      if (!id) return { ok: false, status: 400, error: '缺少任务 id' };
      return schedules.stopRun(id);
    },

    schedulesDelete(body) {
      if (!schedules) return { ok: false, status: 503, error: '定时服务暂不可用' };
      const input = body && typeof body === 'object' ? body : {};
      const id = typeof input.id === 'string' ? input.id.trim() : '';
      if (!id) return { ok: false, status: 400, error: '缺少任务 id' };
      return schedules.remove(id);
    },

    schedulesRuns(id, limit) {
      if (!schedules) return { ok: false, status: 503, error: '定时服务暂不可用' };
      return schedules.runs(id, limit);
    },

    schedulesPickFile(body) {
      // Resolve a pasted path for the step editor without opening a dialog.
      if (typeof body?.scriptPath === 'string') return { ...resolveScriptToStep(body.scriptPath), path: body.scriptPath };
      return pickLocalScriptFile();
    },
  };
}

/* --------------------------------- HTTP ---------------------------------- */

export function writeJson(res, status, payload, { req, cacheable = false } = {}) {
  const body = JSON.stringify(payload);
  // 0.26.0 C1：GET 用 ETag 协商缓存。内容没变就回 304 空体，省掉整份 state 的传输。
  // 注意：省的是带宽，state() 本身仍每次现算（ETag 必须在算完之后才能比）。
  if (cacheable && status === 200) {
    const tag = `W/"${createHash('sha1').update(body).digest('hex').slice(0, 27)}"`;
    const inm = req?.headers?.['if-none-match'];
    if (typeof inm === 'string' && inm.split(',').map((s) => s.trim()).includes(tag)) {
      res.writeHead(304, { etag: tag, 'cache-control': 'no-cache' });
      res.end();
      return;
    }
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-cache',
      etag: tag,
      'content-length': Buffer.byteLength(body),
    });
    res.end(body);
    return;
  }
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error('request body too large');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

function isJsonContentType(value) {
  return typeof value === 'string' && value.trim().toLowerCase().startsWith('application/json');
}

/**
 * 0.26.0 A1：GET /turns?sessionId=…&turn=…
 * 沿用与其余路由一致的鉴权/回环/方法校验；参数走 query，故单独一个 handler。
 */
function turnsRouteHandler(api, authorize) {
  return async (req, res) => {
    try {
      if (typeof authorize === 'function' && await authorize(req, res) === true) return;
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, error: 'forbidden: loopback requests only' });
        return;
      }
      if (String(req.method ?? '').toUpperCase() !== 'GET') {
        writeJson(res, 405, { ok: false, error: `method ${req.method} not allowed` });
        return;
      }
      const params = new URL(req.url ?? '/', 'http://127.0.0.1').searchParams;
      const out = api.turns({
        sessionId: params.get('sessionId'),
        turn: params.get('turn'),
        messageId: params.get('messageId') ?? '',
      });
      writeJson(res, out.ok === false ? 400 : 200, out, { req, cacheable: true });
    } catch (err) {
      writeJson(res, 400, { ok: false, error: err?.message ?? String(err) });
    }
  };
}

function handler(api, fn, method, authorize) {
  return async (req, res) => {
    try {
      // 先问宿主的 connection 服务：Host/Origin fence + GUI cookie 鉴权（0.8.0）。
      if (typeof authorize === 'function' && await authorize(req, res) === true) return;
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, error: 'forbidden: loopback requests only' });
        return;
      }
      if (method !== undefined && String(req.method ?? '').toUpperCase() !== method) {
        writeJson(res, 405, { ok: false, error: `method ${req.method} not allowed` });
        return;
      }
      if (method === 'POST') {
        const contentType = req.headers?.['content-type'];
        if (typeof contentType !== 'string' || !contentType.trim().toLowerCase().startsWith('application/json')) {
          writeJson(res, 415, { ok: false, error: 'content-type must be application/json' });
          return;
        }
      }
      const body = method === 'POST' ? await readJsonBody(req) : undefined;
      writeJson(res, 200, fn(api, body), { req, cacheable: method === 'GET' });
    } catch (err) {
      writeJson(res, 400, { ok: false, error: err?.message ?? String(err) });
    }
  };
}

/**
 * 0.9.0：同步路由同时承载 GET（导出）与 POST（合并）。
 * webServer 的同路径路由只能注册一次，所以这里自己按 method 分派。
 */
function syncRouteHandler(api, authorize) {
  return async (req, res) => {
    try {
      if (typeof authorize === 'function' && await authorize(req, res) === true) return;
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, error: 'forbidden: loopback requests only' });
        return;
      }
      const method = String(req.method ?? '').toUpperCase();
      if (method === 'GET') {
        writeJson(res, 200, api.syncExport());
        return;
      }
      if (method !== 'POST') {
        writeJson(res, 405, { ok: false, error: `method ${req.method} not allowed` });
        return;
      }
      const contentType = req.headers?.['content-type'];
      if (typeof contentType !== 'string' || !contentType.trim().toLowerCase().startsWith('application/json')) {
        writeJson(res, 415, { ok: false, error: 'content-type must be application/json' });
        return;
      }
      const body = await readJsonBody(req);
      writeJson(res, 200, api.syncMerge(body));
    } catch (err) {
      writeJson(res, 400, { ok: false, error: err?.message ?? String(err) });
    }
  };
}

/** 只读检索路由：GET-only，查询串取 q / target / limit。 */
function searchRouteHandler(api, authorize) {
  return async (req, res) => {
    try {
      if (typeof authorize === 'function' && await authorize(req, res) === true) return;
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, error: 'forbidden: loopback requests only' });
        return;
      }
      const method = String(req.method ?? '').toUpperCase();
      if (method !== 'GET') {
        writeJson(res, 405, { ok: false, error: 'method GET only' });
        return;
      }
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const params = url.searchParams;
      writeJson(
        res,
        200,
        api.search({
          q: params.get('q') ?? '',
          target: params.get('target') ?? undefined,
          limit: params.get('limit') ?? undefined,
          since: params.get('since') ?? undefined,
          until: params.get('until') ?? undefined,
          scope: params.get('scope') ?? undefined,
        }),
      );
    } catch (err) {
      writeJson(res, 400, { ok: false, error: err?.message ?? String(err) });
    }
  };
}

/** SOUL 路由：GET 读取，POST 保存/开关/回滚/导入 Hermes。 */
function soulRouteHandler(api, authorize) {
  return async (req, res) => {
    try {
      if (typeof authorize === 'function' && await authorize(req, res) === true) return;
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, error: 'forbidden: loopback requests only' });
        return;
      }
      const method = String(req.method ?? '').toUpperCase();
      if (method === 'GET') {
        writeJson(res, 200, api.soulGet());
        return;
      }
      if (method !== 'POST') {
        writeJson(res, 405, { ok: false, error: 'method GET or POST only' });
        return;
      }
      if (!isJsonContentType(req.headers?.['content-type'])) {
        writeJson(res, 415, { ok: false, error: 'content-type must be application/json' });
        return;
      }
      const body = await readJsonBody(req);
      writeJson(res, 200, api.soulUpdate(body));
    } catch (err) {
      writeJson(res, 400, { ok: false, error: err?.message ?? String(err) });
    }
  };
}

function engineRouteHandler(api, authorize) {
  return async (req, res) => {
    try {
      if (typeof authorize === 'function' && await authorize(req, res) === true) return;
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, error: 'forbidden: loopback requests only' });
        return;
      }
      const method = String(req.method ?? '').toUpperCase();
      if (method === 'GET') {
        writeJson(res, 200, api.engineGet());
        return;
      }
      if (method !== 'POST') {
        writeJson(res, 405, { ok: false, error: 'method GET or POST only' });
        return;
      }
      if (!isJsonContentType(req.headers?.['content-type'])) {
        writeJson(res, 415, { ok: false, error: 'content-type must be application/json' });
        return;
      }
      const body = await readJsonBody(req);
      writeJson(res, 200, await api.engineAction(body));
    } catch (err) {
      writeJson(res, 400, { ok: false, error: err?.message ?? String(err) });
    }
  };
}

/** 技能路由：GET 列技能，POST 做 read / pin / unpin / delete。 */
function skillsRouteHandler(api, authorize) {
  return async (req, res) => {
    try {
      if (typeof authorize === 'function' && await authorize(req, res) === true) return;
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, error: 'forbidden: loopback requests only' });
        return;
      }
      const method = String(req.method ?? '').toUpperCase();
      if (method === 'GET') {
        writeJson(res, 200, api.skills());
        return;
      }
      if (method !== 'POST') {
        writeJson(res, 405, { ok: false, error: 'method GET or POST only' });
        return;
      }
      if (!isJsonContentType(req.headers?.['content-type'])) {
        writeJson(res, 415, { ok: false, error: 'content-type must be application/json' });
        return;
      }
      const body = await readJsonBody(req);
      writeJson(res, 200, await api.skillAction(body));
    } catch (err) {
      writeJson(res, 400, { ok: false, error: err?.message ?? String(err) });
    }
  };
}

/** 热配置路由：GET 读取当前设置，POST 保存或恢复默认。 */
function settingsRouteHandler(api, authorize) {
  return async (req, res) => {
    try {
      if (typeof authorize === 'function' && await authorize(req, res) === true) return;
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, error: 'forbidden: loopback requests only' });
        return;
      }
      const method = String(req.method ?? '').toUpperCase();
      if (method === 'GET') {
        writeJson(res, 200, api.settingsGet());
        return;
      }
      if (method !== 'POST') {
        writeJson(res, 405, { ok: false, error: 'method GET or POST only' });
        return;
      }
      if (!isJsonContentType(req.headers?.['content-type'])) {
        writeJson(res, 415, { ok: false, error: 'content-type must be application/json' });
        return;
      }
      const body = await readJsonBody(req);
      writeJson(res, 200, api.settingsSave(body));
    } catch (err) {
      writeJson(res, 400, { ok: false, error: err?.message ?? String(err) });
    }
  };
}

/** 网关路由：GET 读取微信网关状态与配置，POST 执行扫码/重连/断开/保存配置。 */
function gatewayRouteHandler(api, authorize) {
  return async (req, res) => {
    try {
      if (typeof authorize === 'function' && await authorize(req, res) === true) return;
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, error: 'forbidden: loopback requests only' });
        return;
      }
      const method = String(req.method ?? '').toUpperCase();
      if (method === 'GET') {
        writeJson(res, 200, api.gatewayGet());
        return;
      }
      if (method !== 'POST') {
        writeJson(res, 405, { ok: false, error: 'method GET or POST only' });
        return;
      }
      if (!isJsonContentType(req.headers?.['content-type'])) {
        writeJson(res, 415, { ok: false, error: 'content-type must be application/json' });
        return;
      }
      const body = await readJsonBody(req);
      writeJson(res, 200, await api.gatewayAction(body));
    } catch (err) {
      writeJson(res, 400, { ok: false, error: err?.message ?? String(err) });
    }
  };
}

/** 心跳路由：GET 读取心跳门禁/期待点/14天历史（全脱敏），POST 执行配置/敲一次/刹车/解锁/取消。 */
function heartbeatRouteHandler(api, authorize) {
  return async (req, res) => {
    try {
      if (typeof authorize === 'function' && await authorize(req, res) === true) return;
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, error: 'forbidden: loopback requests only' });
        return;
      }
      const method = String(req.method ?? '').toUpperCase();
      if (method === 'GET') {
        writeJson(res, 200, api.heartbeatGet());
        return;
      }
      if (method !== 'POST') {
        writeJson(res, 405, { ok: false, error: 'method GET or POST only' });
        return;
      }
      if (!isJsonContentType(req.headers?.['content-type'])) {
        writeJson(res, 415, { ok: false, error: 'content-type must be application/json' });
        return;
      }
      const body = await readJsonBody(req);
      writeJson(res, 200, await api.heartbeatAction(body));
    } catch (err) {
      writeJson(res, 400, { ok: false, error: err?.message ?? String(err) });
    }
  };
}

function scheduleJsonRoute(methodExpected, fn, authorize) {
  return async (req, res) => {
    try {
      if (typeof authorize === 'function' && await authorize(req, res) === true) return;
      if (!isLoopbackRequest(req)) {
        writeJson(res, 403, { ok: false, error: 'forbidden: loopback requests only' });
        return;
      }
      const method = String(req.method ?? '').toUpperCase();
      if (method !== methodExpected) {
        writeJson(res, 405, { ok: false, error: `method ${methodExpected} only` });
        return;
      }
      let body;
      if (methodExpected === 'POST') {
        if (!isJsonContentType(req.headers?.['content-type'])) {
          writeJson(res, 415, { ok: false, error: 'content-type must be application/json' });
          return;
        }
        body = await readJsonBody(req);
      }
      const result = await fn(req, body);
      const status = typeof result?.status === 'number' ? result.status : result?.ok === false ? 400 : 200;
      const out = { ...result };
      delete out.status;
      writeJson(res, status, out);
    } catch (err) {
      writeJson(res, 400, { ok: false, error: err?.message ?? String(err) });
    }
  };
}

/** 组装路由（形状同 webServer.register 契约：{kind:'exact', path, handler}）。 */
export function buildRoutes(api, options = {}) {
  const { authorize } = options;
  return [
    { kind: 'exact', path: ROUTES.state, handler: handler(api, (a) => a.state(), 'GET', authorize) },
    { kind: 'exact', path: ROUTES.write, handler: handler(api, (a, body) => a.write(body), 'POST', authorize) },
    {
      kind: 'exact',
      path: ROUTES.pending,
      handler: handler(api, (a, body) => a.pendingDecision(body), 'POST', authorize),
    },
    {
      kind: 'exact',
      path: ROUTES.suggestions,
      handler: handler(api, (a, body) => a.suggestionsDecision(body), 'POST', authorize),
    },
    { kind: 'exact', path: ROUTES.sync, handler: syncRouteHandler(api, authorize) },
    { kind: 'exact', path: ROUTES.search, handler: searchRouteHandler(api, authorize) },
    { kind: 'exact', path: ROUTES.pin, handler: handler(api, (a, body) => a.pinEntry(body), 'POST', authorize) },
    { kind: 'exact', path: ROUTES.import, handler: handler(api, (a, body) => a.importExternal(body), 'POST', authorize) },
    { kind: 'exact', path: ROUTES.graph, handler: handler(api, (a) => a.graph(), 'GET', authorize) },
    { kind: 'exact', path: ROUTES.soul, handler: soulRouteHandler(api, authorize) },
    { kind: 'exact', path: ROUTES.engine, handler: engineRouteHandler(api, authorize) },
    { kind: 'exact', path: ROUTES.skills, handler: skillsRouteHandler(api, authorize) },
    { kind: 'exact', path: ROUTES.settings, handler: settingsRouteHandler(api, authorize) },
    { kind: 'exact', path: ROUTES.gateway, handler: gatewayRouteHandler(api, authorize) },
    { kind: 'exact', path: ROUTES.heartbeat, handler: heartbeatRouteHandler(api, authorize) },
    { kind: 'exact', path: ROUTES.turns, handler: turnsRouteHandler(api, authorize) },
    { kind: 'exact', path: ROUTES.schedules, handler: scheduleJsonRoute('GET', () => api.schedulesList(), authorize) },
    { kind: 'exact', path: ROUTES.schedulesSave, handler: scheduleJsonRoute('POST', (_req, body) => api.schedulesSave(body), authorize) },
    { kind: 'exact', path: ROUTES.schedulesRun, handler: scheduleJsonRoute('POST', (_req, body) => api.schedulesRun(body), authorize) },
    { kind: 'exact', path: ROUTES.schedulesStop, handler: scheduleJsonRoute('POST', (_req, body) => api.schedulesStop(body), authorize) },
    { kind: 'exact', path: ROUTES.schedulesDelete, handler: scheduleJsonRoute('POST', (_req, body) => api.schedulesDelete(body), authorize) },
    {
      kind: 'exact',
      path: ROUTES.schedulesRuns,
      handler: scheduleJsonRoute(
        'GET',
        (req) => {
          const parsed = new URL(req.url || ROUTES.schedulesRuns, 'http://localhost');
          return api.schedulesRuns(parsed.searchParams.get('id') || '', parsed.searchParams.get('limit'));
        },
        authorize,
      ),
    },
    { kind: 'exact', path: ROUTES.schedulesPick, handler: scheduleJsonRoute('POST', (_req, body) => api.schedulesPickFile(body), authorize) },
  ];
}

/**
 * 把路由挂到 web 服务上。webServer 是可选服务（CLI 宿主没有），所以走
 * `ctx.inject` 等它出现；注册失败只记日志，绝不影响工具与提示词。
 *
 * 0.8.0 起把 `connection` 也 inject 起来：每个请求先过 `requestRejection`
 * （Host/Origin fence + 浏览器 cookie 鉴权），拿不到 connection 服务的宿主
 * fail-open（纯 CLI 宿主本来就没有 HTTP 入口）。
 */
export function registerWebPanel(ctx, { store, pending, reviewLog, writeLog, suggestions, review, meta, soul, memoryManager, library, skillCases, curator, settings, ruminator, gateway, heartbeat, turnLedger, schedules }) {
  if (typeof ctx?.inject !== 'function') return;
  const api = createWebApi({ store, pending, reviewLog, writeLog, suggestions, review, meta, soul, memoryManager, library, skillCases, curator, settings, ruminator, gateway, heartbeat, turnLedger, schedules });
  ctx.inject(['webServer', 'connection'], (webCtx) => {
    try {
      const service = (name) => {
        try {
          return webCtx.get?.(name) ?? webCtx[name];
        } catch {
          return webCtx[name];
        }
      };
      const server = service('webServer');
      if (!server || typeof server.register !== 'function') return;
      const connection = service('connection');
      const hasAdmit = typeof connection?.admit === 'function';
      const hasLegacyReject = typeof connection?.requestRejection === 'function';
      if (!hasAdmit && !hasLegacyReject) {
        console.warn('[memory-notes] connection service unavailable: panel routes run without GUI token auth');
      }
      let authWarned = false;
      const authorize = async (req, res) => {
        let decision;
        try {
          decision = hasAdmit ? await connection.admit(req) : hasLegacyReject ? await connection.requestRejection(req) : undefined;
        } catch (err) {
          if (hasAdmit && hasLegacyReject) {
            try {
              decision = await connection.requestRejection(req);
            } catch {
              decision = 503;
            }
          } else if (hasAdmit && /connection[.:]authentication.*without inject/i.test(err?.message || '')) {
            if (!authWarned) console.warn('[memory-notes] DSH authentication unavailable, using loopback fence');
            authWarned = true;
          } else decision = 503;
        }
        const status = decision?.rejection?.status ?? decision?.rejection ?? decision?.status ?? decision;
        const denied = decision === false || decision?.allowed === false || decision?.ok === false || Boolean(decision?.rejection);
        if (!denied && (typeof status !== 'number' || (status >= 200 && status < 300))) return false;
        const rejection = Number.isInteger(status) && status >= 400 && status <= 599 ? status : 403;
        res.statusCode = rejection;
        if (typeof res.setHeader === 'function') res.setHeader('cache-control', 'no-store');
        else if (typeof res.writeHead === 'function') res.writeHead(rejection, { 'cache-control': 'no-store' });
        res.end();
        return true;
      };
      const registerRoutes = () => {
        const disposers = [];
        const cleanup = () => {
          for (const dispose of disposers.splice(0)) {
            try {
              dispose();
            } catch {
              /* 卸载失败不该影响宿主 */
            }
          }
        };
        try {
          for (const route of buildRoutes(api, { authorize })) {
            const dispose = server.register(route);
            if (typeof dispose === 'function') disposers.push(dispose);
          }
        } catch (err) {
          cleanup();
          throw err;
        }
        return cleanup;
      };
      if (typeof webCtx.effect === 'function') {
        webCtx.effect(registerRoutes, 'dsh-memory-notes: web routes');
      } else {
        return registerRoutes();
      }
    } catch (err) {
      webCtx.logger?.warn?.(`dsh-memory-notes: web panel routes not registered: ${err?.message ?? err}`);
    }
  });
}
