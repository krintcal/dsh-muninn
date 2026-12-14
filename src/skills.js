/**
 * Phase 3：把「自我进化」里最小的那一半搬过来——让 agent 能写技能文件。
 *
 * Hermes 的做法（agent/tools/skill_manager_tool.py）：
 *   - 布局 `<skills>/<category>/<name>/SKILL.md`
 *   - frontmatter 必须有 name + description，description 要短（进系统提示时只截前 60 字）
 *   - create / patch / delete / write_file / remove_file，read-before-write 强制
 *   - 删除要求 absorbed_into（说清被谁吸收），避免悄悄丢知识
 * 这里只做 DSH 需要的部分：同样的目录布局、同样的 frontmatter 校验、
 * 同样的 read-before-write 与「删除必须有去处」，只是不分 category（DSH 的技能目录是平的）。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { auditSkillText, measureSkillMetadataBudget } from './skill-audit.js';

// 与宿主 dsh-skill 完全一致（/^[a-z0-9]+(?:-[a-z0-9]+)*$/）：比宿主宽松的名字写出去
// 会被宿主 warn 后整条忽略，插件自己却列得出来 —— 那种「静默无效」最难查。
const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_BODY = 100_000;
const MAX_DESCRIPTION = 60;

const HERMES_CATEGORY_MAP = {
  'software-development': '开发调试',
  devops: '系统运维',
  productivity: '日常效率',
  research: '信息检索',
  web: '信息检索',
  media: '内容创作',
  creative: '内容创作',
  'social-media': '内容创作',
  'note-taking': '笔记归档',
  email: '日常效率',
  apple: '系统运维',
  'autonomous-ai-agents': '智能体协作',
};

export function normalizeCategory(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '未分类';
  const low = s.toLowerCase();
  return Object.hasOwn(HERMES_CATEGORY_MAP, low) ? HERMES_CATEGORY_MAP[low] : [...s.replace(/[\r\n]+/g, ' ')].slice(0, 24).join('');
}

/** 读取 frontmatter（支持顶层 key: value 及 Hermes 嵌套 metadata.hermes.category / platforms）。 */
const HEADER = /^(\uFEFF?---[ \t]*\r?\n)([\s\S]*?)(^---[ \t]*(?:\r?\n|$))/m;

function headerOf(text) {
  const match = HEADER.exec(text);
  return match?.index === 0 ? match : null;
}

// Keep unknown YAML, comments, line endings and the Markdown body intact.
function setField(text, key, value) {
  const header = headerOf(text);
  if (!header) throw new Error('missing or invalid frontmatter');
  const [, start, fields, end] = header;
  const newline = start.endsWith('\r\n') ? '\r\n' : '\n';
  const line = `${key}: ${JSON.stringify(value)}${newline}`;
  const pattern = new RegExp('^' + key + ':[^\\n]*(?:\\n[ \\t]+[^\\n]*)*\\n?', 'm');
  const next = pattern.test(fields) ? fields.replace(pattern, () => line) : fields + line;
  return start + next + end + text.slice(header[0].length);
}

export function parseFrontmatter(text) {
  const match = headerOf(text);
  if (!match) return { meta: {}, body: text, hasFrontmatter: false };
  const meta = {};
  const lines = match[2].split(/\r?\n/);
  let inHermesMeta = false;
  let hermesIndent = 0;
  let inPlatformsList = false;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (inPlatformsList) {
      const listItem = /^\s+-\s*(.+)$/.exec(line);
      if (listItem) {
        if (!Array.isArray(meta.platforms)) meta.platforms = [];
        meta.platforms.push(listItem[1].trim().replace(/^['"]|['"]$/g, ''));
        continue;
      }
      if (/^\S/.test(line) || /^\s+[A-Za-z][\w-]*:/.test(line)) {
        inPlatformsList = false;
      }
    }
    const topPair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (topPair) {
      inHermesMeta = topPair[1] === 'metadata';
      hermesIndent = 0;
      const raw = topPair[2].trim();
      if (topPair[1] === 'description' && /^[>|][-+]?(?:\s+#.*)?$/.test(raw)) {
        const parts = [];
        while (index + 1 < lines.length && /^(\s|$)/.test(lines[index + 1])) parts.push(lines[++index].trim());
        meta.description = parts.filter(Boolean).join(' ');
        continue;
      }
      if (topPair[1] === 'platforms') {
        const inlineArr = /^\[([^\]]*)\]$/.exec(raw);
        if (inlineArr) {
          meta.platforms = inlineArr[1].split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
        } else if (!raw) {
          meta.platforms = [];
          inPlatformsList = true;
        }
        continue;
      }
      const quoted = /^"((?:[^"\\]|\\.)*)"$/.exec(raw);
      if (quoted) {
        try {
          meta[topPair[1]] = JSON.parse(`"${quoted[1]}"`);
        } catch {
          meta[topPair[1]] = quoted[1];
        }
        continue;
      }
      meta[topPair[1]] = raw.replace(/^['"]|['"]$/g, '');
      continue;
    }
    if (inHermesMeta) {
      const indent = line.search(/\S/);
      if (/^\s+hermes:\s*$/.test(line)) hermesIndent = indent;
      if (indent < 0) continue;
      if (indent <= hermesIndent) {
        if (!/^\s+hermes:/.test(line)) hermesIndent = 0;
        continue;
      }
      if (!hermesIndent) continue;
      const nestedCat = /^\s+category:\s*(.+)$/.exec(line);
      if (nestedCat && !meta.category) {
        meta.category = nestedCat[1].trim().replace(/^['"]|['"]$/g, '');
      }
      const nestedPlat = /^\s+platforms:\s*(.*)$/.exec(line);
      if (nestedPlat && !meta.platforms) {
        const rawP = nestedPlat[1].trim();
        const inlineArr = /^\[([^\]]*)\]$/.exec(rawP);
        if (inlineArr) {
          meta.platforms = inlineArr[1]
            .split(',')
            .map((x) => x.trim().replace(/^['"]|['"]$/g, ''))
            .filter(Boolean);
        } else if (!rawP) {
          meta.platforms = [];
          inPlatformsList = true;
        }
      }
    }
  }
  return { meta, body: text.slice(match[0].length), hasFrontmatter: true };
}

/** 按 Hermes 的规则校验一份待写入的技能。 */
export function validateSkill({ name, description, body, allowMissingBody = false }) {
  if (typeof name !== 'string' || !NAME_RE.test(name)) return `name must match ${NAME_RE} (got ${JSON.stringify(name)})`;
  if (name.length > 64) return 'name must be at most 64 characters';
  if (body !== undefined && typeof body !== 'string') return 'body must be text';
  if (typeof description !== 'string' || !description.trim()) return 'description is required';
  // 换行会把 frontmatter 的 --- 结构打断，宿主那边整条技能就废了。
  if (/[\r\n]/.test(description)) return 'description must be a single line (no newlines)';
  if (description.length > MAX_DESCRIPTION) {
    return `description must be at most ${MAX_DESCRIPTION} characters (got ${description.length})`;
  }
  if (!allowMissingBody && body !== undefined && body.length > MAX_BODY) {
    return `SKILL.md body must be at most ${MAX_BODY} characters (got ${body.length})`;
  }
  return undefined;
}

/**
 * frontmatter 的 description 一律写成 YAML double-quoted 标量：`:` `#` `$` 引号、以及
 * 「看起来像嵌套 map」的文本都会让宿主的 yaml 解析器报错，而插件自己的正则读回来却正常。
 */
function renderSkill({ name, description, category, body }) {
  const cat = normalizeCategory(category);
  const catLine = cat && cat !== '未分类' ? `category: ${JSON.stringify(cat)}\n` : '';
  return `---\nname: ${JSON.stringify(name)}\ndescription: ${JSON.stringify(description)}\n${catLine}---\n\n${(body ?? '').trim()}\n`;
}

/** 技能库：所有写操作都落在这里，路径一律限制在根目录内。 */
export function createSkillLibrary({ dir, usageFile, ledgerFile, strictReadBeforeWrite = true }) {
  const root = path.resolve(dir);
  let strictMode = strictReadBeforeWrite !== false;
  const resolvedLedgerFile = ledgerFile || (usageFile ? path.join(path.dirname(usageFile), 'skill-ledger.jsonl') : null);
  // read-before-write：记下「读过时」的 SKILL.md 摘要，写之前比对。
  // 抄 Hermes 的 skill_manager_guards（read-before-write 强制），但用内容哈希而不是
  // 只记「读过没」——读写之间被别人改过时，旧文本上的 patch 会悄悄写坏技能。
  const reads = new Map();

  function inside(target) {
    const resolved = path.resolve(target);
    const prefix = root.endsWith(path.sep) ? root : root + path.sep;
    if (resolved !== root && !resolved.startsWith(prefix)) throw new Error(`refusing path outside ${root}`);
    let current = root;
    for (const part of path.relative(root, resolved).split(path.sep)) {
      current = path.join(current, part);
      const stat = fs.lstatSync(current, { throwIfNoEntry: false });
      if (stat?.isSymbolicLink() || (stat?.isFile() && stat.nlink > 1)) throw new Error('unsafe linked skill path');
    }
    return resolved;
  }

  function skillDir(name) {
    if (typeof name !== 'string' || !NAME_RE.test(name) || name.length > 64) throw new Error('invalid skill name');
    return inside(path.join(root, name));
  }

  function skillPath(name) {
    return inside(path.join(skillDir(name), 'SKILL.md'));
  }

  function digestOf(file) {
    try {
      return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    } catch {
      return undefined;
    }
  }

  /** 写前检查：必须读过、且读完之后文件没被改过。返回错误文案或 undefined。 */
  function requireRead(name, action) {
    if (!strictMode) return undefined;
    const seen = reads.get(name);
    if (seen === undefined) {
      return `read the skill first: skill_manage(action="read", name="${name}") before ${action}`;
    }
    if (digestOf(skillPath(name)) !== seen) {
      return `skill ${name} changed on disk since you read it; read it again before ${action}`;
    }
    return undefined;
  }

  function readUsage() {
    if (!usageFile) return Object.create(null);
    try {
      return Object.assign(Object.create(null), JSON.parse(fs.readFileSync(usageFile, 'utf8')));
    } catch {
      return {};
    }
  }

  function bumpUsage(name, field) {
    if (!usageFile) return;
    const usage = readUsage();
    const entry = (usage[name] ??= { created_at: new Date().toISOString(), use_count: 0, view_count: 0, patch_count: 0 });
    entry[field] = (entry[field] ?? 0) + 1;
    entry[field === 'view_count' ? 'last_viewed_at' : field === 'patch_count' ? 'last_patched_at' : 'last_used_at'] = new Date().toISOString();
    try {
      fs.mkdirSync(path.dirname(usageFile), { recursive: true });
      fs.writeFileSync(usageFile, JSON.stringify(usage, null, 2), 'utf8');
    } catch {
      /* 遥测失败不该影响主流程 */
    }
  }

  function recordLedger({ actor = 'agent', action = 'create', skill = '', category = '未分类', summary = '', charsAfter = 0 } = {}) {
    if (!resolvedLedgerFile || !skill) return;
    try {
      const entry = {
        id: createHash('sha256').update(`${Date.now()}:${skill}:${action}:${Math.random()}`).digest('hex').slice(0, 8),
        at: new Date().toISOString(),
        actor,
        action,
        skill,
        category: normalizeCategory(category),
        summary: String(summary || '').slice(0, 140),
        chars_after: Number(charsAfter) || 0,
      };
      fs.mkdirSync(path.dirname(resolvedLedgerFile), { recursive: true });
      const lines = fs.existsSync(resolvedLedgerFile)
        ? fs.readFileSync(resolvedLedgerFile, 'utf8').split('\n').filter((l) => l.trim())
        : [];
      lines.push(JSON.stringify(entry));
      const bounded = lines.slice(-200);
      fs.writeFileSync(resolvedLedgerFile, `${bounded.join('\n')}\n`, 'utf8');
    } catch {
      /* 账本写失败不阻塞主流程 */
    }
  }

  function listLedger(skillName = '', limit = 50) {
    if (!resolvedLedgerFile || !fs.existsSync(resolvedLedgerFile)) return [];
    try {
      const out = [];
      for (const line of fs.readFileSync(resolvedLedgerFile, 'utf8').split('\n')) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed && (!skillName || parsed.skill === skillName)) out.push(parsed);
        } catch {
          /* skip */
        }
      }
      return out.reverse().slice(0, Math.max(1, limit));
    } catch {
      return [];
    }
  }

  function list() {
    if (!fs.existsSync(root)) return [];
    const entries = [];
    for (const dirent of fs.readdirSync(root, { withFileTypes: true })) {
      if (!dirent.isDirectory() || dirent.name.startsWith('.')) continue;
      const file = path.join(root, dirent.name, 'SKILL.md');
      if (!fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) continue;
      const { meta } = parseFrontmatter(fs.readFileSync(file, 'utf8'));
      entries.push({
        name: dirent.name,
        description: meta.description ?? '',
        category: normalizeCategory(meta.category),
        path: file,
      });
    }
    return entries.sort((a, b) => a.name.localeCompare(b.name));
  }

  /** 补一条使用记录（curator 的 pin / state 也用这里写）。 */
  function patchUsage(name, patch) {
    if (!usageFile) return;
    const usage = readUsage();
    const entry = (usage[name] ??= { created_at: new Date().toISOString(), use_count: 0, view_count: 0, patch_count: 0 });
    Object.assign(entry, patch);
    try {
      fs.mkdirSync(path.dirname(usageFile), { recursive: true });
      fs.writeFileSync(usageFile, JSON.stringify(usage, null, 2), 'utf8');
    } catch {
      /* ignore */
    }
  }

  function pin(name, pinned = true) {
    if (!fs.existsSync(skillPath(name))) return { success: false, error: `skill ${name} not found` };
    patchUsage(name, { pinned: Boolean(pinned) });
    return { success: true, name, pinned: Boolean(pinned) };
  }

  /** 每个技能最近一次「被用/被看/被改」的时间，curator 用它判 stale。 */
  function activity() {
    const usage = readUsage();
    const entries = [];
    for (const skill of list()) {
      const entry = usage[skill.name] ?? {};
      const candidates = [entry.last_used_at, entry.last_viewed_at, entry.last_patched_at].filter(Boolean);
      let fallback;
      try {
        fallback = fs.statSync(skill.path).mtime.toISOString();
      } catch {
        fallback = new Date(0).toISOString();
      }
      const stamps = candidates.length > 0 ? candidates : [entry.created_at ?? fallback];
      const lastActivity = stamps.sort().at(-1) ?? fallback;
      entries.push({
        name: skill.name,
        path: skill.path,
        dir: path.dirname(skill.path),
        pinned: entry.pinned === true,
        state: entry.state ?? 'active',
        lastActivity,
        use_count: entry.use_count ?? 0,
        patch_count: entry.patch_count ?? 0,
      });
    }
    return entries;
  }

  const disabledRoot = path.join(root, '.disabled');
  const historyRoot = path.join(root, '.skill-history');

  function disabledSkillDir(name) {
    skillDir(name);
    return inside(path.join(disabledRoot, name));
  }

  function listDisabled() {
    if (!fs.existsSync(inside(disabledRoot))) return [];
    const results = [];
    for (const entry of fs.readdirSync(disabledRoot, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const file = path.join(disabledRoot, entry.name, 'SKILL.md');
      if (!fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) continue;
      let description = '';
      let category = '未分类';
      try {
        const parsed = parseFrontmatter(fs.readFileSync(file, 'utf8'));
        description = parsed.meta.description ?? '';
        category = normalizeCategory(parsed.meta.category);
      } catch {
        /* ignore */
      }
      let lastActivity = new Date(0).toISOString();
      try {
        lastActivity = fs.statSync(file).mtime.toISOString();
      } catch {
        /* ignore */
      }
      results.push({
        name: entry.name,
        description,
        category,
        path: file,
        dir: path.dirname(file),
        disabled: true,
        state: 'disabled',
        pinned: false,
        use_count: 0,
        patch_count: 0,
        lastActivity,
      });
    }
    return results.sort((a, b) => a.name.localeCompare(b.name));
  }

  function disable(name) {
    const srcDir = skillDir(name);
    if (!fs.existsSync(path.join(srcDir, 'SKILL.md'))) {
      return { success: false, error: `skill ${name} not found` };
    }
    const dstDir = disabledSkillDir(name);
    if (fs.existsSync(dstDir)) {
      return { success: false, error: `disabled copy of ${name} already exists` };
    }
    fs.mkdirSync(disabledRoot, { recursive: true });
    try {
      fs.renameSync(srcDir, dstDir);
    } catch {
      fs.cpSync(srcDir, dstDir, { recursive: true });
      fs.rmSync(srcDir, { recursive: true, force: true });
    }
    reads.delete(name);
    return { success: true, name, disabled: true };
  }

  function enable(name) {
    const srcDir = disabledSkillDir(name);
    if (!fs.existsSync(inside(path.join(srcDir, 'SKILL.md')))) {
      return { success: false, error: `disabled skill ${name} not found` };
    }
    const dstDir = skillDir(name);
    if (fs.existsSync(dstDir)) {
      return { success: false, error: `active skill ${name} already exists` };
    }
    fs.mkdirSync(root, { recursive: true });
    try {
      fs.renameSync(srcDir, dstDir);
    } catch {
      fs.cpSync(srcDir, dstDir, { recursive: true });
      fs.rmSync(srcDir, { recursive: true, force: true });
    }
    return { success: true, name, disabled: false };
  }

  function historyFileFor(name) {
    skillDir(name);
    return inside(path.join(historyRoot, `${name}.jsonl`));
  }

  function listHistory(name) {
    try {
      const hf = historyFileFor(name);
      if (!fs.existsSync(hf)) return [];
      const items = [];
      for (const line of fs.readFileSync(hf, 'utf8').split('\n')) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed && typeof parsed.id === 'string' && typeof parsed.content === 'string') items.push(parsed);
        } catch {
          /* skip bad line */
        }
      }
      return items.reverse();
    } catch {
      return [];
    }
  }

  function appendHistory(name, content) {
    const trimmed = String(content ?? '');
    if (!trimmed.trim()) return;
    const existing = listHistory(name).reverse();
    if (existing.length && existing[existing.length - 1].content === trimmed) return;
    existing.push({
      id: createHash('sha256').update(`${Date.now()}:${trimmed}`).digest('hex').slice(0, 8),
      saved_at: new Date().toISOString(),
      chars: trimmed.length,
      content: trimmed,
    });
    const bounded = existing.slice(-10);
    const hf = historyFileFor(name);
    fs.mkdirSync(path.dirname(hf), { recursive: true });
    fs.writeFileSync(hf, `${bounded.map((it) => JSON.stringify(it)).join('\n')}\n`, 'utf8');
  }

  function saveRaw(name, text, { category, actor = 'user' } = {}) {
    let raw = String(text ?? '');
    if (!raw.trim()) return { success: false, error: 'SKILL.md content cannot be empty' };
    if (Buffer.byteLength(raw, 'utf8') > 1024 * 1024) return { success: false, error: 'SKILL.md exceeds 1 MiB' };
    const activeFile = skillPath(name);
    const disFile = inside(path.join(disabledSkillDir(name), 'SKILL.md'));
    const file = fs.existsSync(activeFile) ? activeFile : fs.existsSync(disFile) ? disFile : null;
    if (!file) return { success: false, error: `skill ${name} not found` };
    if (typeof category === 'string' && category.trim()) {
      const parsed = parseFrontmatter(raw);
      if (!parsed.hasFrontmatter) return { success: false, error: 'missing or invalid frontmatter' };
      raw = setField(raw, 'category', normalizeCategory(category));
    }
    if (Buffer.byteLength(raw, 'utf8') > 1024 * 1024) return { success: false, error: 'SKILL.md exceeds 1 MiB' };
    const prev = fs.readFileSync(file, 'utf8');
    if (prev === raw) return { success: true, name, category: normalizeCategory(parseFrontmatter(raw).meta.category), path: file, text: raw, history: listHistory(name) };
    appendHistory(name, prev);
    fs.writeFileSync(file, raw, 'utf8');
    const finalCat = normalizeCategory(parseFrontmatter(raw).meta.category);
    if (file === activeFile) {
      reads.set(name, digestOf(file));
      bumpUsage(name, 'patch_count');
    }
    recordLedger({ actor, action: 'save', skill: name, category: finalCat, summary: '更新技能内容', charsAfter: raw.length });
    return { success: true, name, category: finalCat, path: file, text: raw, history: listHistory(name) };
  }

  function restoreHistory(name, historyId) {
    const target = listHistory(name).find((item) => item.id === historyId);
    if (!target) return { success: false, error: `history snapshot '${String(historyId)}' not found` };
    return saveRaw(name, target.content);
  }

  function read(name) {
    const activeFile = skillPath(name);
    if (fs.existsSync(activeFile)) {
      bumpUsage(name, 'view_count');
      reads.set(name, digestOf(activeFile));
      const text = fs.readFileSync(activeFile, 'utf8');
      return { name, path: activeFile, category: normalizeCategory(parseFrontmatter(text).meta.category), text };
    }
    const disFile = inside(path.join(disabledSkillDir(name), 'SKILL.md'));
    if (fs.existsSync(disFile)) {
      const text = fs.readFileSync(disFile, 'utf8');
      return { name, path: disFile, disabled: true, category: normalizeCategory(parseFrontmatter(text).meta.category), text };
    }
    return undefined;
  }

  function create({ name, description, category, body, actor = 'agent' }) {
    const problem = validateSkill({ name, description, body });
    if (problem) return { success: false, error: problem };
    const file = skillPath(name);
    if (fs.existsSync(file) || fs.existsSync(disabledSkillDir(name))) return { success: false, error: `skill ${name} already exists; use patch to edit it` };
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const rendered = renderSkill({ name, description, category, body });
    fs.writeFileSync(file, rendered, 'utf8');
    reads.set(name, digestOf(file));
    bumpUsage(name, 'use_count');
    const finalCat = normalizeCategory(category);
    recordLedger({ actor, action: 'create', skill: name, category: finalCat, summary: description, charsAfter: rendered.length });
    return { success: true, name, category: finalCat, path: file, text: rendered, note: 'Skill created. Edit with patch when it turns out to be wrong.' };
  }

  function patch({ name, oldString, newString, description, replaceAll = false, actor = 'agent' }) {
    const file = skillPath(name);
    // 刻意不走 read()：改技能不该把 view_count 也算一次「看」。
    if (!fs.existsSync(file)) return { success: false, error: `skill ${name} not found; call skill_manage(action="create") first` };
    const staleRead = requireRead(name, 'patch');
    if (staleRead) return { success: false, error: staleRead };
    const current = { name, path: file, text: fs.readFileSync(file, 'utf8') };
    if (typeof oldString !== 'string' || oldString.length === 0) {
      return { success: false, error: 'old_string is required for patch (read the skill first, then copy the exact text)' };
    }
    const hits = current.text.split(oldString).length - 1;
    if (hits === 0) {
      return { success: false, error: 'old_string not found in SKILL.md; read the skill again and copy the exact text' };
    }
    if (hits > 1 && !replaceAll) {
      return {
        success: false,
        error: `old_string occurs ${hits} times; include more surrounding context to make it unique, or pass replace_all=true`,
      };
    }
    // 必须用函数式替换：字符串替换会把 new_string 里的 $& / $$ / $1 当成替换模式解释，
    // 技能正文里写 shell 片段（$1、$$）时会被静默写坏。
    const replacement = newString ?? '';
    const replaced = replaceAll
      ? current.text.split(oldString).join(replacement)
      : current.text.replace(oldString, () => replacement);
    const { meta, body } = parseFrontmatter(replaced);
    const nextDescription = description ?? meta.description;
    const problem = validateSkill({ name, description: nextDescription, body });
    if (problem) return { success: false, error: problem };
    const updated = description == null ? replaced : setField(replaced, 'description', nextDescription);
    fs.writeFileSync(current.path, updated, 'utf8');
    reads.set(name, digestOf(current.path));
    bumpUsage(name, 'patch_count');
    recordLedger({
      actor,
      action: 'patch',
      skill: name,
      category: normalizeCategory(meta.category),
      summary: `修补 ${hits} 处内容`,
      charsAfter: updated.length,
    });
    return { success: true, name, path: current.path, replaced: hits };
  }

  function remove({ name, absorbedInto }) {
    const file = skillPath(name);
    if (!fs.existsSync(file)) return { success: false, error: `skill ${name} not found` };
    if (!absorbedInto || !absorbedInto.trim()) {
      return { success: false, error: 'absorbed_into is required: name the skill that now covers this one, or patch it instead of deleting' };
    }
    // 删除前必须读过、且内容没变：名字打错时这条能拦住「删掉另一个同名技能」。
    const staleRead = requireRead(name, 'delete');
    if (staleRead) return { success: false, error: staleRead };
    fs.rmSync(skillDir(name), { recursive: true, force: true });
    reads.delete(name);
    bumpUsage(name, 'use_count');
    return { success: true, name, absorbed_into: absorbedInto };
  }

  function writeFile({ name, filePath, content }) {
    const dir = skillDir(name);
    if (!fs.existsSync(skillPath(name))) {
      return { success: false, error: `skill ${name} not found; create it before adding files` };
    }
    if (typeof filePath !== 'string' || path.isAbsolute(filePath) || filePath.includes(':') ||
        filePath.split(/[\\/]/).some((part) => !part || /[. ]$/.test(part))) throw new Error('outside skill directory');
    const target = inside(path.join(dir, filePath));
    if (!target.startsWith(dir + path.sep) || target.toLowerCase() === skillPath(name).toLowerCase()) throw new Error('outside supporting files');
    if (Buffer.byteLength(content ?? '', 'utf8') > 1024 * 1024) return { success: false, error: 'file must be at most 1 MiB' };
    const staleRead = requireRead(name, 'write_file');
    if (staleRead) return { success: false, error: staleRead };
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content ?? '', 'utf8');
    return { success: true, name, path: target };
  }

  function resolveHermesDir(customDir) {
    if (typeof customDir === 'string' && customDir.trim()) return path.resolve(customDir.trim());
    const candidates = [
      process.env.HERMES_SKILLS_DIR || '',
      process.env.HERMES_HOME ? path.join(process.env.HERMES_HOME, 'skills') : '',
      path.join(os.homedir(), '.hermes', 'skills'),
      'E:\\Hermes\\core\\skills',
    ].filter(Boolean);
    for (const c of candidates) {
      try {
        if (fs.existsSync(c) && fs.statSync(c).isDirectory()) return path.resolve(c);
      } catch {
        /* ignore */
      }
    }
    return candidates[0] || '';
  }

  // Scan and copy with the same rules. Never follow links or open special files.
  function walkSkill(src, dst, budget = { entries: 0, bytes: 0 }, depth = 0) {
    if (depth > 32 || !fs.lstatSync(src).isDirectory()) throw new Error('unsafe skill tree');
    let count = 0;
    for (const item of fs.readdirSync(src, { withFileTypes: true })) {
      if (item.name.startsWith('.') || ['__pycache__', 'node_modules'].includes(item.name)) continue;
      if (++budget.entries > 4096) throw new Error('too many skill files');
      const from = path.join(src, item.name);
      const to = dst && path.join(dst, item.name);
      const stat = fs.lstatSync(from);
      if (stat.isDirectory()) {
        if (to) fs.mkdirSync(to);
        count += walkSkill(from, to, budget, depth + 1);
      } else if (stat.isFile() && stat.nlink === 1) {
        budget.bytes += stat.size;
        if (budget.bytes > 64 * 1024 * 1024) throw new Error('skill exceeds 64 MiB');
        if (to) fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL);
        count++;
      }
    }
    return count;
  }

  function overlaps(a, b) {
    const relative = path.relative(a, b);
    return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep);
  }

  function installSkill(sk, dst, overwrite) {
    if (overlaps(sk.srcDir, dst) || overlaps(dst, sk.srcDir)) throw new Error('source and destination overlap');
    const source = fs.realpathSync(sk.srcDir);
    const base = path.dirname(dst);
    fs.mkdirSync(base, { recursive: true });
    const target = path.join(fs.realpathSync(base), sk.name);
    if (overlaps(source, target) || overlaps(target, source) || overlaps(source, fs.realpathSync(base))) {
      throw new Error('source and destination overlap');
    }
    const exists = fs.existsSync(dst);
    if (exists && (!overwrite || !fs.lstatSync(inside(path.join(dst, 'SKILL.md')), { throwIfNoEntry: false })?.isFile())) {
      throw new Error('destination already exists');
    }
    const stage = fs.mkdtempSync(path.join(base, '.import-'));
    const backup = stage + '-previous';
    try {
      walkSkill(sk.srcDir, stage);
      const file = path.join(stage, 'SKILL.md');
      let raw = fs.readFileSync(file, 'utf8');
      if (parseFrontmatter(raw).hasFrontmatter) {
        for (const key of ['name', 'description', 'category']) raw = setField(raw, key, sk[key]);
      } else raw = renderSkill({ ...sk, body: raw });
      fs.writeFileSync(file, raw, 'utf8');
      if (exists) fs.renameSync(dst, backup);
      try {
        fs.renameSync(stage, dst);
      } catch (err) {
        if (exists) fs.renameSync(backup, dst);
        throw err;
      }
      reads.delete(sk.name);
      if (exists) fs.rmSync(backup, { recursive: true, force: true });
      return raw;
    } finally {
      fs.rmSync(stage, { recursive: true, force: true });
    }
  }

  function scanHermesSkills(customDir) {
    const srcRoot = resolveHermesDir(customDir);
    if (!srcRoot || !fs.lstatSync(srcRoot, { throwIfNoEntry: false })?.isDirectory()) {
      return { dir: srcRoot, found: false, categories: [], total: 0, importable: 0 };
    }
    const existingSet = new Set([
      ...list().map((s) => s.name.toLowerCase()),
      ...listDisabled().map((s) => s.name.toLowerCase()),
    ]);
    const catMap = new Map();
    const seen = new Map();
    const pushSkill = (rawCatName, skillDirPath, fallbackName) => {
      const skillFile = path.join(skillDirPath, 'SKILL.md');
      if (!fs.existsSync(skillFile)) return;
      let rawText = '';
      let files;
      try {
        const stat = fs.lstatSync(skillFile);
        if (!stat.isFile() || stat.nlink > 1 || stat.size > 1024 * 1024) return;
        files = walkSkill(skillDirPath);
        rawText = fs.readFileSync(skillFile, 'utf8');
      } catch {
        return;
      }
      const { meta } = parseFrontmatter(rawText);
      const candidateName = String(meta.name || fallbackName || path.basename(skillDirPath))
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      if (!NAME_RE.test(candidateName) || candidateName.length > 64) return;
      const rawDesc = String(meta.description || candidateName).replace(/[\r\n]+/g, ' ').trim();
      const clippedDesc = rawDesc.length > MAX_DESCRIPTION ? `${rawDesc.slice(0, MAX_DESCRIPTION - 1)}…` : rawDesc;
      const mappedCat = normalizeCategory(meta.category || rawCatName || '未分类');
      const exists = existingSet.has(candidateName);
      const platforms = Array.isArray(meta.platforms) ? meta.platforms : [];
      const audit = auditSkillText(rawText);
      const metaChars = measureSkillMetadataBudget(rawText, candidateName).chars;
      const entry = {
        name: candidateName,
        description: clippedDesc,
        category: mappedCat,
        srcDir: skillDirPath,
        exists,
        valid: Boolean(clippedDesc),
        platforms,
        files_count: files,
        meta_chars: metaChars,
        audit,
      };
      const prior = seen.get(candidateName);
      if (prior) {
        prior.valid = false;
        return;
      }
      seen.set(candidateName, entry);
      if (!catMap.has(mappedCat)) {
        catMap.set(mappedCat, { name: rawCatName || mappedCat, mapped_category: mappedCat, skills: [] });
      }
      catMap.get(mappedCat).skills.push(entry);
    };

    for (const dirent of fs.readdirSync(srcRoot, { withFileTypes: true })) {
      if (!dirent.isDirectory() || dirent.name.startsWith('.')) continue;
      const lvl1 = path.join(srcRoot, dirent.name);
      if (fs.existsSync(path.join(lvl1, 'SKILL.md'))) {
        pushSkill('未分类', lvl1, dirent.name);
        continue;
      }
      let subs;
      try {
        subs = fs.readdirSync(lvl1, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const sub of subs) {
        if (!sub.isDirectory() || sub.name.startsWith('.')) continue;
        const lvl2 = path.join(lvl1, sub.name);
        if (fs.existsSync(path.join(lvl2, 'SKILL.md'))) {
          pushSkill(dirent.name, lvl2, sub.name);
        }
      }
    }

    const categories = [...catMap.values()]
      .map((c) => ({ ...c, skills: c.skills.sort((a, b) => a.name.localeCompare(b.name)) }))
      .sort((a, b) => a.mapped_category.localeCompare(b.mapped_category));
    const allSkills = categories.flatMap((c) => c.skills);
    return {
      dir: srcRoot,
      found: true,
      categories,
      total: allSkills.length,
      importable: allSkills.filter((s) => s.valid && !s.exists).length,
    };
  }

  function importHermesSkills({ dir: customDir, names, enable = true, overwrite = false } = {}) {
    const scanned = scanHermesSkills(customDir);
    if (!scanned.found) {
      return { ok: false, dir: scanned.dir, error: `未找到 Hermes 技能目录：${scanned.dir || '(未配置)'}`, imported: [], skipped: [], failed: [], count: 0 };
    }
    if (names !== undefined && (!Array.isArray(names) || names.some((n) => typeof n !== 'string'))) {
      return { ok: false, error: 'invalid names' };
    }
    const wantSet = names ? new Set(names.map((n) => n.trim().toLowerCase())) : null;
    const imported = [];
    const skipped = [];
    const failed = [];
    const targetBase = enable ? root : disabledRoot;

    for (const cat of scanned.categories) {
      for (const sk of cat.skills) {
        if (wantSet && !wantSet.delete(sk.name)) continue;
        if (!sk.valid) {
          failed.push({ name: sk.name, error: 'duplicate name or invalid description' });
          continue;
        }
        if (sk.exists && !overwrite) {
          skipped.push({ name: sk.name, reason: '已存在同名技能' });
          continue;
        }
        try {
          const dstDir = inside(path.join(targetBase, sk.name));
          const alternate = enable ? disabledSkillDir(sk.name) : skillDir(sk.name);
          if (fs.existsSync(alternate)) throw new Error('skill exists in the other activation state');
          const normalized = installSkill(sk, dstDir, overwrite);
          if (enable) bumpUsage(sk.name, 'use_count');
          recordLedger({
            actor: 'import',
            action: 'import_hermes',
            skill: sk.name,
            category: sk.category,
            summary: `从 Hermes 导入（${sk.files_count} 个文件）`,
            charsAfter: normalized.length,
          });
          imported.push(sk.name);
        } catch (err) {
          failed.push({ name: sk.name, error: err?.message ?? String(err) });
        }
      }
    }
    for (const name of wantSet || []) failed.push({ name, error: 'skill no longer available' });
    return { ok: true, dir: scanned.dir, imported, skipped, failed, count: imported.length };
  }

  return {
    dir: root,
    list,
    listDisabled,
    read,
    create,
    patch,
    remove,
    writeFile,
    pin,
    disable,
    enable,
    saveRaw,
    listHistory,
    restoreHistory,
    listLedger,
    recordLedger,
    scanHermesSkills,
    importHermesSkills,
    setStrictReadBeforeWrite: (val) => {
      strictMode = Boolean(val);
    },
    activity,
    usage: readUsage,
    setUsage: patchUsage,
    hashFile: (target) => {
      try {
        return createHash('sha256').update(fs.readFileSync(target)).digest('hex');
      } catch {
        return undefined;
      }
    },
  };
}
