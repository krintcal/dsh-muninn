/**
 * scripts/build-client.mjs — 零依赖 client.js 模块化组装器与静态守卫。
 *
 * 将 src/client/*.js 按文件名字典序拼接进 DSH __ModuleLoader__ 外壳，生成根目录 client.js，
 * 并自动执行：
 *   1. `node --check client.js` 语法检查；
 *   2. `T.<key>` 设计变量静态引用校验（杜绝未定义 token 导致的白屏）。
 *
 * 用法：
 *   node scripts/build-client.mjs          # 重新生成 client.js 并校验
 *   node scripts/build-client.mjs --check  # 只校验 client.js 与 src/client/*.js 完全一致（CI 用）
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT, 'src', 'client');
const OUT_FILE = path.join(ROOT, 'client.js');

const HEADER = `window.__ModuleLoader__.load({
\tid: "dsh-muninn",
\tfactory: (require) => {
\t\tvar module = { exports: {} };
\t\tvar exports = module.exports;
\t\tObject.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
\t\tlet react = require("react");
\t\tlet react_jsx_runtime = require("react/jsx-runtime");
\t\tconst h = react.createElement;
`;

const FOOTER = `\t\treturn module.exports;
\t},
});
`;

export function listClientModules() {
  if (!fs.existsSync(SRC_DIR)) {
    throw new Error(`src/client directory not found: ${SRC_DIR}`);
  }
  return fs
    .readdirSync(SRC_DIR)
    .filter((f) => f.endsWith('.js'))
    .sort((a, b) => a.localeCompare(b));
}

export function assembleClient() {
  const files = listClientModules();
  if (files.length === 0) {
    throw new Error('src/client contains no .js modules');
  }
  const chunks = files.map((file) => {
    const raw = fs.readFileSync(path.join(SRC_DIR, file), 'utf8').replace(/\r\n/g, '\n');
    return raw.endsWith('\n') ? raw : `${raw}\n`;
  });
  return `${HEADER}\n${chunks.join('\n')}${FOOTER}`;
}

export function validateTokenReferences(source) {
  const tMatch = source.match(/const T = \{([\s\S]*?)\n\t\t\};/);
  if (!tMatch) {
    throw new Error('Unable to locate `const T = { ... };` design token block in client.js');
  }
  const validKeys = new Set([...tMatch[1].matchAll(/^\t\t\t([a-zA-Z0-9_]+):/gm)].map((m) => m[1]));
  const lines = source.split('\n');
  const invalid = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const m of line.matchAll(/\bT\.([a-zA-Z0-9_]+)(?:\.([a-zA-Z0-9_]+))?/g)) {
      if (!validKeys.has(m[1])) {
        invalid.push(`client.js:${i + 1}: undefined token T.${m[1]}${m[2] ? '.' + m[2] : ''}`);
      }
    }
  }
  if (invalid.length > 0) {
    throw new Error(`Invalid design token references detected:\n${invalid.join('\n')}`);
  }
  return validKeys;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const checkOnly = process.argv.includes('--check');
  const built = assembleClient();
  const validKeys = validateTokenReferences(built);

  if (checkOnly) {
    if (!fs.existsSync(OUT_FILE)) {
      console.error('[build-client] client.js does not exist. Run `npm run build:client`.');
      process.exit(1);
    }
    const current = fs.readFileSync(OUT_FILE, 'utf8').replace(/\r\n/g, '\n');
    if (current !== built) {
      console.error('[build-client] client.js is out of sync with src/client/*.js. Run `npm run build:client`.');
      process.exit(1);
    }
    execFileSync(process.execPath, ['--check', OUT_FILE], { stdio: 'inherit' });
    console.log(`[build-client] OK (${listClientModules().length} modules, ${validKeys.size} token groups, syntax + sync verified)`);
  } else {
    fs.writeFileSync(OUT_FILE, built, 'utf8');
    execFileSync(process.execPath, ['--check', OUT_FILE], { stdio: 'inherit' });
    console.log(`[build-client] Built client.js from ${listClientModules().length} modules (${built.length} bytes, ${validKeys.size} token groups verified)`);
  }
}
