/**
 * D2 · 刷新插槽契约快照。
 *
 * 用法（先按 _tmp/extract-all.mjs 解开当前 DSH 的 app.asar）：
 *   node scripts/refresh-slot-contract.mjs <解开的 dsh 目录>
 * 例：
 *   node scripts/refresh-slot-contract.mjs E:/dsh/work/_tmp/asar025/dsh
 *
 * 为什么要这个脚本：muninn 挂在宿主的客户端插槽上，DSH 升级一旦改了插槽名、
 * kind/scope 或 props，我们的面板就会「悄悄消失」。测试只能对着快照断言，
 * 快照得跟着宿主走——所以升级后跑一次这个脚本，diff 有变化就说明要复核。
 */
import fs from 'node:fs';
import path from 'node:path';

const CATALOG = 'node_modules/@deepseek-ai/dsh-cordis-client-runner/src/client/slot-catalog.ts';
const WANTED = ['conversation.chat.turnTail', 'conversation.chat.assistant-actions'];
/** 探针实测到、但 catalog 的 ownerProps 里没写全的 props（rc.5 实测记录）。 */
const PROBED = {
  'conversation.chat.turnTail': ['turn', 'seq', 'sessionId', 'openFile'],
  'conversation.chat.assistant-actions': ['sessionId', 'messageId'],
};

function fail(message) {
  console.error(`x ${message}`);
  process.exit(1);
}

const root = process.argv[2];
if (!root) fail('用法：node scripts/refresh-slot-contract.mjs <解开的 dsh 目录>');

const catalogPath = path.join(root, CATALOG);
if (!fs.existsSync(catalogPath)) fail(`找不到插槽目录文件：${catalogPath}`);

const text = fs.readFileSync(catalogPath, 'utf8');
const blocks = text.split(/\n  \{\n    key: '/).slice(1);
const slots = {};

/** catalog 把 ownerProps 的接口声明塞在单引号字符串里（换行是字面的 \n），先还原再解析。 */
function deEscape(source) {
  return source.replace(/\\n/g, '\n').replace(/\\'/g, "'").replace(/\\\\/g, '\\');
}

for (const block of blocks) {
  const key = block.slice(0, block.indexOf("'"));
  if (!WANTED.includes(key)) continue;
  const flat = deEscape(block);
  const kind = /kind: '([^']+)'/.exec(block)?.[1] ?? '';
  const scope = /scope: '([^']+)'/.exec(block)?.[1] ?? '';
  const iface = /export interface \w+OwnerProps \{([\s\S]*?)\n\}/.exec(flat)?.[1] ?? '';
  const ownerProps = (iface.match(/^\s*(\w+)\??:/gm) ?? []).map((line) => line.trim().replace(/\??:$/, ''));
  slots[key] = { kind, scope, ownerProps, probedProps: PROBED[key] ?? [] };
}

for (const key of WANTED) {
  if (!slots[key]) fail(`catalog 里找不到插槽 ${key}——DSH 可能改名了`);
}

let dshVersion = 'unknown';
try {
  dshVersion = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version ?? 'unknown';
} catch {
  /* 没有 package.json 就留 unknown */
}

const out = {
  dshVersion,
  source: CATALOG,
  refreshedAt: new Date().toISOString().slice(0, 10),
  slots,
};

const target = path.join(process.cwd(), 'tests', 'fixtures', 'slot-contract.json');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, `${JSON.stringify(out, null, 2)}\n`, 'utf8');
console.log(`OK 写入 ${target}`);
for (const [key, value] of Object.entries(slots)) {
  console.log(`  ${key}: ${value.kind}/${value.scope} ownerProps=${value.ownerProps.join(',') || '(none)'} probed=${value.probedProps.join(',')}`);
}
