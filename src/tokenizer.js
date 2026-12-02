/**
 * 0.18.0 统一双语分词与相似度模块（零外部依赖）。
 *
 * - `tokenize(text)`：按 Unicode 字母/数字切分的基础分词，保持旧 API 兼容。
 * - `extractTerms(text)`：面向检索（BM25）与近似检测的词元提取——英文/数字按完整词元，
 *   CJK（中日韩）连续段切分为相邻 bigram（单字保留 unigram），解决中文无空格时整句变成
 *   单个超长 token 导致检索失灵、近重复检测失效的问题。
 * - `jaccardSimilarity(a, b)`：基于 `extractTerms` 的集合 Jaccard 相似度。
 */

const BASE_SPLIT_RE = /[^\p{L}\p{N}_]+/u;
const SEGMENT_RE = /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+)|([^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+)/gu;

/** 基础分词：Unicode 字母/数字/下划线连续段，其余一律当分隔符。 */
export function tokenize(text) {
  return String(text ?? '')
    .toLowerCase()
    .split(BASE_SPLIT_RE)
    .filter(Boolean);
}

/**
 * 检索/相似度用词元提取：保留词频（数组不去重，供 BM25 算 TF）。
 * - 英文/数字：完整小写词元（与原逻辑一致）
 * - CJK 连续段：长度 1 保留单字，长度 >= 2 生成全部相邻 bigram
 */
export function extractTerms(text) {
  const baseTokens = tokenize(text);
  const terms = [];
  for (const token of baseTokens) {
    for (const match of token.matchAll(SEGMENT_RE)) {
      const cjk = match[1];
      const other = match[2];
      if (cjk) {
        const chars = Array.from(cjk);
        if (chars.length === 1) {
          terms.push(chars[0]);
        } else {
          for (let i = 0; i < chars.length - 1; i += 1) {
            terms.push(chars[i] + chars[i + 1]);
          }
        }
      } else if (other) {
        terms.push(other);
      }
    }
  }
  return terms;
}

/** 基于双语词元的 Jaccard 相似度（0..1）。 */
export function jaccardSimilarity(a, b) {
  const left = new Set(extractTerms(a));
  const right = new Set(extractTerms(b));
  if (left.size === 0 || right.size === 0) return 0;
  let overlap = 0;
  for (const term of left) {
    if (right.has(term)) overlap += 1;
  }
  return overlap / (left.size + right.size - overlap);
}
