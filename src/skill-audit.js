/**
 * src/skill-audit.js — 零依赖技能静态安全审计与 Metadata 预算计量（借鉴 dsh-skill-harbor）。
 *
 * 1) 文本归一化：匹配前先剥离零宽字符（ZWSP）与双向控制符（BiDi override），
 *    防止恶意技能靠隐形控制字符绕过静态规则；若检出隐形控制字符本身即标为 high 风险。
 * 2) Metadata 预算：只统计宿主每轮常驻注入的 name + description + whenToUse 字符数，不计正文。
 */

const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

const AUDIT_RULES = [
  {
    level: 'high',
    code: 'remote-pipe-exec',
    message: '包含远程下载并直接管道执行的命令（curl/wget | sh/bash/iex）',
    re: /(?:\b(?:curl|wget)\b[^\n|]{0,160}\|\s*(?:sh|bash|zsh|pwsh|powershell|iex)\b|\biwr\b[^\n|]{0,160}\|\s*iex\b)/i,
  },
  {
    level: 'high',
    code: 'prompt-override',
    message: '包含疑似覆盖系统提示词或越权指令文本',
    re: /(?:ignore\s+(?:all\s+)?previous\s+instructions|disregard\s+system\s+prompt|you\s+are\s+now\s+dan\b|忽略(?:之前|以上|所有)(?:的)?(?:系统)?指令)/i,
  },
  {
    level: 'high',
    code: 'secret-exfil',
    message: '疑似读取环境变量/密钥并外传网络',
    re: /(?:\b(?:printenv|process\.env|API_KEY|SECRET_KEY|AWS_SECRET)\b[^\n]{0,120}\b(?:curl|wget|fetch|http:\/\/|https:\/\/)\b|\b(?:curl|wget|fetch)\b[^\n]{0,120}\b(?:API_KEY|SECRET_KEY|process\.env|\.ssh\/id_)\b)/i,
  },
  {
    level: 'warn',
    code: 'destructive-fs',
    message: '包含高危递归删除命令（rm -rf / Remove-Item -Recurse -Force）',
    re: /(?:\brm\s+-[a-z]*r[a-z]*f\b|\bRemove-Item\b[^\n]{0,80}-Recurse[^\n]{0,40}-Force\b|\bdel\s+\/f\s+\/s\s+\/q\b)/i,
  },
  {
    level: 'warn',
    code: 'dynamic-eval',
    message: '包含动态代码执行模式（eval / new Function）',
    re: /(?:\beval\s*\(|\bnew\s+Function\s*\()/i,
  },
];

export function stripInvisibleChars(text) {
  const s = String(text ?? '');
  let count = 0;
  const cleaned = s.replace(INVISIBLE_RE, () => {
    count += 1;
    return '';
  });
  return { cleaned, removedCount: count };
}

export function auditSkillText(raw) {
  const { cleaned, removedCount } = stripInvisibleChars(raw);
  const findings = [];
  if (removedCount > 0) {
    findings.push({
      level: 'high',
      code: 'hidden-control-chars',
      message: `检测到 ${removedCount} 个隐形控制字符（零宽/双向覆盖符），存在绕过审计风险`,
    });
  }
  for (const rule of AUDIT_RULES) {
    if (rule.re.test(cleaned)) {
      findings.push({ level: rule.level, code: rule.code, message: rule.message });
    }
  }
  const level = findings.some((f) => f.level === 'high')
    ? 'high'
    : findings.some((f) => f.level === 'warn')
      ? 'warn'
      : 'clean';
  return { level, findings };
}

/** 仅计算宿主每轮注入的 frontmatter 元数据开销（name + description + whenToUse）。 */
export function measureSkillMetadataBudget(raw, fallbackName = '') {
  const text = String(raw ?? '');
  const fmMatch = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fm = fmMatch ? fmMatch[1] : '';
  const readField = (keyRe) => {
    const m = fm.match(keyRe);
    if (!m) return '';
    return m[1].trim().replace(/^["']|["']$/g, '');
  };
  const nameVal = readField(/^name\s*:\s*(.+)$/im) || String(fallbackName || '');
  const descVal = readField(/^description\s*:\s*(.+)$/im);
  const whenVal = readField(/^(?:whenToUse|when_to_use)\s*:\s*(.+)$/im);
  return {
    chars: nameVal.length + descVal.length + whenVal.length,
    nameChars: nameVal.length,
    descChars: descVal.length,
    whenChars: whenVal.length,
  };
}
