import assert from 'node:assert/strict';
import test from 'node:test';

import { writeJson } from '../src/web.js';

/**
 * C1：GET 走 ETag 协商缓存，内容未变回 304 空体。
 * 直接测真实 writeJson，不复刻契约。
 */

function fakeRes() {
  return {
    statusCode: null,
    headers: null,
    body: null,
    writeHead(status, headers) { this.statusCode = status; this.headers = headers; },
    end(body) { this.body = body ?? ''; },
  };
}

const PAYLOAD = { ok: true, targets: { memory: { used: 10 } } };

test('GET 首次请求：200 + 弱 ETag + no-cache（不是 no-store）', () => {
  const res = fakeRes();
  writeJson(res, 200, PAYLOAD, { req: { headers: {} }, cacheable: true });
  assert.equal(res.statusCode, 200);
  assert.match(res.headers.etag, /^W\/"[0-9a-f]{27}"$/);
  assert.equal(res.headers['cache-control'], 'no-cache', 'no-store 会让协商缓存失效');
  assert.equal(JSON.parse(res.body).ok, true);
  assert.equal(res.headers['content-length'], Buffer.byteLength(res.body));
});

test('内容未变 + if-none-match 命中 → 304 空体，仍带 etag', () => {
  const first = fakeRes();
  writeJson(first, 200, PAYLOAD, { req: { headers: {} }, cacheable: true });
  const tag = first.headers.etag;

  const second = fakeRes();
  writeJson(second, 200, PAYLOAD, { req: { headers: { 'if-none-match': tag } }, cacheable: true });
  assert.equal(second.statusCode, 304);
  assert.equal(second.body, '', '304 必须空体');
  assert.equal(second.headers.etag, tag);
  assert.equal(second.headers['content-length'], undefined, '304 不该声明内容长度');
});

test('内容变了 → 标签变化，回 200 全量', () => {
  const first = fakeRes();
  writeJson(first, 200, PAYLOAD, { req: { headers: {} }, cacheable: true });

  const changed = { ok: true, targets: { memory: { used: 11 } } };
  const second = fakeRes();
  writeJson(second, 200, changed, { req: { headers: { 'if-none-match': first.headers.etag } }, cacheable: true });
  assert.equal(second.statusCode, 200);
  assert.notEqual(second.headers.etag, first.headers.etag);
  assert.equal(JSON.parse(second.body).targets.memory.used, 11);
});

test('if-none-match 多值列表也能命中', () => {
  const first = fakeRes();
  writeJson(first, 200, PAYLOAD, { req: { headers: {} }, cacheable: true });
  const res = fakeRes();
  writeJson(res, 200, PAYLOAD, {
    req: { headers: { 'if-none-match': `W/"other", ${first.headers.etag}` } }, cacheable: true,
  });
  assert.equal(res.statusCode, 304);
});

test('同内容不同键序视为不同实体（JSON 序列化口径，如实反映）', () => {
  const a = fakeRes(); const b = fakeRes();
  writeJson(a, 200, { x: 1, y: 2 }, { req: { headers: {} }, cacheable: true });
  writeJson(b, 200, { y: 2, x: 1 }, { req: { headers: {} }, cacheable: true });
  assert.notEqual(a.headers.etag, b.headers.etag);
});

test('非 cacheable（POST/写操作）保持 no-store 且不带 etag', () => {
  const res = fakeRes();
  writeJson(res, 200, PAYLOAD, { req: { headers: {} } });
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.equal(res.headers.etag, undefined);
  assert.equal(res.statusCode, 200);
});

test('错误状态码即使 cacheable 也不走 304', () => {
  const first = fakeRes();
  writeJson(first, 200, PAYLOAD, { req: { headers: {} }, cacheable: true });
  const err = fakeRes();
  writeJson(err, 400, { ok: false, error: 'x' }, {
    req: { headers: { 'if-none-match': first.headers.etag } }, cacheable: true,
  });
  assert.equal(err.statusCode, 400);
  assert.equal(err.headers['cache-control'], 'no-store');
  assert.ok(err.body.length > 0);
});

test('缺 req 也不崩（cacheable 但无 headers）', () => {
  const res = fakeRes();
  writeJson(res, 200, PAYLOAD, { cacheable: true });
  assert.equal(res.statusCode, 200);
  assert.ok(res.headers.etag);
});

/* ------------------- 真实 HTTP 往返：确认 304 在 Node 层也成立 ------------------- */

test('真实 http 往返：第二次带 if-none-match 得到 304 且无 body', async () => {
  const http = await import('node:http');
  const server = http.createServer((req, res) => {
    writeJson(res, 200, PAYLOAD, { req, cacheable: true });
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address();
  try {
    const first = await fetch(`http://127.0.0.1:${port}/state`);
    assert.equal(first.status, 200);
    const tag = first.headers.get('etag');
    assert.ok(tag, '首次应带 etag');
    assert.equal(first.headers.get('cache-control'), 'no-cache');
    const body1 = await first.text();

    // cache: 'no-store' 避免 fetch 自身的缓存层介入，直接验服务端协商结果
    const second = await fetch(`http://127.0.0.1:${port}/state`, {
      headers: { 'if-none-match': tag }, cache: 'no-store',
    });
    assert.equal(second.status, 304, '服务端应回 304');
    assert.equal(await second.text(), '', '304 无 body');

    const third = await fetch(`http://127.0.0.1:${port}/state`, {
      headers: { 'if-none-match': 'W/"stale"' }, cache: 'no-store',
    });
    assert.equal(third.status, 200);
    assert.equal(await third.text(), body1, '标签不匹配时回全量且内容一致');
  } finally {
    await new Promise((ok) => server.close(ok));
  }
});
