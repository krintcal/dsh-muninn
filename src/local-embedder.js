/**
 * src/local-embedder.js — 零依赖 256 维本地 HRR 全息语义向量引擎（仿 Hermes Holographic）。
 *
 * 无需 Ollama 或外部 API Key，开箱即可为每条记忆生成确定性 256 维 Float32 归一化向量：
 *  1. 英文词元 + 字符 3-gram 随机投影；
 *  2. 中文 bigram + 单字加权投影；
 *  3. 中英双语核心概念同义折叠（如 pnpm/npm/包管理、sqlite/数据库/索引 等共享概念基向量），
 *     解决“换一种说法提问却搜不到”的字面匹配短板。
 */
import { tokenize } from './tokenizer.js';

export const LOCAL_HRR_DIMS = 256;
export const LOCAL_HRR_MODEL = 'local-hrr-256';

const CJK_RUN = /[\u3400-\u9fff\uf900-\ufaff]+/g;

// 中英开发与日常偏好高频概念同义折叠表（每个桶共享一个高权重概念基向量）
const CONCEPT_GROUPS = [
  ['concept:pkg', ['pnpm', 'npm', 'yarn', 'bun', '包管理', '依赖', 'package', 'install']],
  ['concept:db', ['sqlite', 'fts5', 'sql', 'db', 'database', '数据库', '索引', '检索', '查询', 'bm25']],
  ['concept:os_mac', ['macos', 'mac', 'osx', 'darwin', '苹果', 'apple']],
  ['concept:git', ['git', 'branch', 'commit', 'merge', 'pr', '分支', '提交', '合并', '仓库', 'repo']],
  ['concept:test', ['test', 'tests', 'jest', 'vitest', 'assert', '测试', '单测', '单元测试', '校验', '验证']],
  ['concept:ui', ['ui', 'css', 'svg', 'canvas', 'webgl', 'claude', '前端', '界面', '样式', '风格', '暖纸', '排版', '导图', '星图', '主题']],
  ['concept:memory', ['memory', 'recall', 'prefetch', 'hermes', '记忆', '召回', '遗忘', '压缩', '快照', '笔记']],
  ['concept:soul', ['soul', 'persona', 'tone', '人格', '人设', '原则', '语气', '灵魂']],
  ['concept:lang_zh', ['中文', '汉语', '简洁', '回复', 'chinese']],
  ['concept:runtime', ['node', 'nodejs', 'python', 'ts', 'typescript', 'js', 'javascript', 'esm', '运行时']],
  ['concept:llm', ['llm', 'model', 'ollama', 'openai', 'deepseek', 'embedding', 'vector', '向量', '模型', '大模型']],
  ['concept:deploy', ['sync', 'restart', 'build', 'deploy', 'profile', '同步', '重启', '部署', '构建']],
];

const TERM_TO_CONCEPTS = new Map();
for (const [concept, words] of CONCEPT_GROUPS) {
  for (const w of words) {
    const key = w.toLowerCase();
    if (!TERM_TO_CONCEPTS.has(key)) TERM_TO_CONCEPTS.set(key, []);
    TERM_TO_CONCEPTS.get(key).push(concept);
  }
}

function fnv1a32(str, seed = 2166136261) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/** 将单个特征以 4 路稀疏随机签名投影进 256 维 Float32 向量（HRR 叠加）。 */
function projectFeature(vec, feature, weight) {
  const h1 = fnv1a32(feature, 2166136261);
  const h2 = fnv1a32(feature, 16777619);
  for (let k = 0; k < 4; k += 1) {
    const idx = ((h1 + k * 7919 + (h2 >>> (k * 5))) >>> 0) % LOCAL_HRR_DIMS;
    const sign = ((h2 >>> k) & 1) === 0 ? 1 : -1;
    vec[idx] += sign * weight;
  }
}

export function embedLocalHrr(text) {
  const vec = new Float32Array(LOCAL_HRR_DIMS);
  const s = String(text ?? '').trim().toLowerCase();
  if (!s) return vec;

  const baseTokens = tokenize(s);
  const matchedConcepts = new Set();

  for (const tok of baseTokens) {
    if (CJK_RUN.test(tok)) {
      CJK_RUN.lastIndex = 0;
      for (const m of tok.matchAll(CJK_RUN)) {
        const run = m[0];
        if (run.length <= 2) {
          projectFeature(vec, `zh:${run}`, 1.2);
          const cs = TERM_TO_CONCEPTS.get(run);
          if (cs) cs.forEach((c) => matchedConcepts.add(c));
        } else {
          for (let i = 0; i < run.length - 1; i += 1) {
            const bi = run.slice(i, i + 2);
            projectFeature(vec, `zh:${bi}`, 1.15);
            const cs = TERM_TO_CONCEPTS.get(bi);
            if (cs) cs.forEach((c) => matchedConcepts.add(c));
          }
          // 额外匹配 3-4 字概念词（如「包管理」「数据库」「单元测试」）
          for (let len = 3; len <= 4; len += 1) {
            for (let i = 0; i <= run.length - len; i += 1) {
              const seg = run.slice(i, i + len);
              const cs = TERM_TO_CONCEPTS.get(seg);
              if (cs) cs.forEach((c) => matchedConcepts.add(c));
            }
          }
        }
      }
    } else {
      projectFeature(vec, `en:${tok}`, 1.3);
      if (tok.length >= 4) {
        for (let i = 0; i <= tok.length - 3; i += 1) {
          projectFeature(vec, `ng:${tok.slice(i, i + 3)}`, 0.35);
        }
      }
      const cs = TERM_TO_CONCEPTS.get(tok);
      if (cs) cs.forEach((c) => matchedConcepts.add(c));
    }
  }

  // 同义概念基向量给予显著权重，实现跨词/跨语言语义拉近
  for (const c of matchedConcepts) {
    projectFeature(vec, c, 2.4);
  }

  // L2 归一化
  let normSq = 0;
  for (let i = 0; i < LOCAL_HRR_DIMS; i += 1) normSq += vec[i] * vec[i];
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < LOCAL_HRR_DIMS; i += 1) vec[i] /= norm;
  }
  return vec;
}

export function createLocalHrrEmbedder() {
  return async (text) => embedLocalHrr(text);
}
