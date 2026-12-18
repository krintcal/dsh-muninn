import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { pickLocalScriptFile, computeNextRun, createScheduleManager, resolveScriptToStep, validateJobInput } from '../src/schedules.js';
import { buildRoutes, createWebApi } from '../src/web.js';

function tmpDir(prefix = 'muninn-sched-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rawReq({ method = 'GET', url = '/api/dsh-memory-notes/schedules', body, headers = {} } = {}) {
  const payload = body === undefined ? [] : [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body), 'utf8')];
  const req = Readable.from(payload);
  req.method = method;
  req.url = url;
  req.socket = { remoteAddress: '127.0.0.1' };
  req.headers = {
    host: '127.0.0.1:19387',
    ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    ...headers,
  };
  return req;
}

async function callRoute(route, req) {
  let statusCode = 200;
  let rawBody = '';
  const headers = {};
  const res = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(v) {
      statusCode = v;
    },
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    writeHead(code, h = {}) {
      statusCode = code;
      for (const [k, v] of Object.entries(h)) headers[k.toLowerCase()] = v;
    },
    end(chunk) {
      if (chunk) rawBody += String(chunk);
    },
  };
  await route.handler(req, res);
  return { statusCode, headers, payload: rawBody ? JSON.parse(rawBody) : null };
}

test('computeNextRun: daily 未到点/已过点/跨午夜边界、interval 与 enabled:false', () => {
  // 2026-12-18 19:30:00 本地时间
  const now = new Date(2026, 11, 18, 19, 30, 0, 0).getTime();

  // daily 未到点 -> 今天 20:00
  const d1 = computeNextRun({ enabled: true, trigger: { kind: 'daily', time: '20:00' } }, now);
  assert.equal(d1, new Date(2026, 11, 18, 20, 0, 0, 0).getTime());

  // daily 已过点 -> 明天 08:15
  const d2 = computeNextRun({ enabled: true, trigger: { kind: 'daily', time: '08:15' } }, now);
  assert.equal(d2, new Date(2026, 11, 19, 8, 15, 0, 0).getTime());

  // 23:59 -> 00:00 跨午夜边界
  const late = new Date(2026, 11, 18, 23, 59, 30, 0).getTime();
  const midnight = computeNextRun({ enabled: true, trigger: { kind: 'daily', time: '00:00' } }, late);
  assert.equal(midnight, new Date(2026, 11, 19, 0, 0, 0, 0).getTime());

  // interval 无 anchor -> now + 15min
  const i1 = computeNextRun({ enabled: true, trigger: { kind: 'interval', minutes: 15 } }, now);
  assert.equal(i1, now + 15 * 60_000);

  // interval 带 anchor
  const anchor = now - 5 * 60_000;
  const i2 = computeNextRun({ enabled: true, trigger: { kind: 'interval', minutes: 15 } }, now, anchor);
  assert.equal(i2, anchor + 15 * 60_000);

  // enabled:false -> null
  assert.equal(computeNextRun({ enabled: false, trigger: { kind: 'daily', time: '20:00' } }, now), null);
});

test('校验拒绝非法配置且不落盘；保存/重读一致；编辑保留 id 与运行记录；单任务截断 20 条', async () => {
  const dir = tmpDir();
  const mgr = createScheduleManager({ dir });

  const invalidCases = [
    { name: '   ', trigger: { kind: 'daily', time: '20:00' }, steps: [{ command: process.execPath, args: [] }] },
    { name: 'bad-time', trigger: { kind: 'daily', time: '25:00' }, steps: [{ command: process.execPath, args: [] }] },
    { name: 'bad-int', trigger: { kind: 'interval', minutes: 0 }, steps: [{ command: process.execPath, args: [] }] },
    { name: 'no-steps', trigger: { kind: 'daily', time: '20:00' }, steps: [] },
    { name: 'bad-args', trigger: { kind: 'daily', time: '20:00' }, steps: [{ command: process.execPath, args: [123] }] },
    { name: 'bad-cwd', trigger: { kind: 'daily', time: '20:00' }, steps: [{ command: process.execPath, args: [], cwd: path.join(dir, 'not-exist-dir') }] },
    { name: 'bad-timeout', trigger: { kind: 'daily', time: '20:00' }, steps: [{ command: process.execPath, args: [], timeoutSeconds: 999999 }] },
  ];
  for (const bad of invalidCases) {
    const res = mgr.save(bad);
    assert.equal(res.ok, false, `should reject ${bad.name}`);
    assert.equal(res.status, 400);
  }
  assert.equal(fs.existsSync(path.join(dir, 'schedules.json')), false, 'invalid saves must not write disk');

  const created = mgr.save({
    name: '测试任务',
    enabled: true,
    trigger: { kind: 'interval', minutes: 10 },
    steps: [{ command: process.execPath, args: ['-e', 'console.log("ok")'], cwd: dir, timeoutSeconds: 30 }],
  });
  assert.equal(created.ok, true);
  const jobId = created.job.id;

  // 跑 22 次验证仅保留最新 20 条
  for (let i = 0; i < 22; i += 1) {
    const r = mgr.runNow(jobId);
    assert.equal(r.ok, true);
    await r.promise;
  }
  const runsRes = mgr.runs(jobId, 50);
  assert.equal(runsRes.ok, true);
  assert.equal(runsRes.runs.length, 20);

  // 编辑保留 id、createdAt 与已有运行记录
  const updated = mgr.save({
    id: jobId,
    name: '测试任务-已改名',
    enabled: false,
    trigger: { kind: 'daily', time: '21:30' },
    steps: [{ command: process.execPath, args: ['-e', 'console.log("ok2")'], cwd: dir, timeoutSeconds: 60 }],
  });
  assert.equal(updated.ok, true);
  assert.equal(updated.job.id, jobId);
  assert.equal(updated.job.createdAt, created.job.createdAt);
  assert.equal(mgr.runs(jobId).runs.length, 20);

  // 重启重新读盘一致
  mgr.dispose();
  const mgr2 = createScheduleManager({ dir });
  const listed = mgr2.list();
  assert.equal(listed.jobs.length, 1);
  assert.equal(listed.jobs[0].name, '测试任务-已改名');
  assert.equal(listed.jobs[0].nextRun, null);
  assert.equal(mgr2.runs(jobId).runs.length, 20);
  mgr2.dispose();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('真脚本执行：①成功与环境变量 ②第一步非0跳过第二步 ③超时杀进程树 ④并发409与跳过 ⑤重启恢复 interrupted', async () => {
  const dir = tmpDir();
  const mgr = createScheduleManager({ dir });

  // ① 多步成功 + 环境变量
  const jOk = mgr.save({
    name: '多步成功',
    enabled: true,
    trigger: { kind: 'interval', minutes: 60 },
    steps: [
      { command: process.execPath, args: ['-e', 'console.log("step1:" + process.env.DSH_MUNINN_TRIGGER)'], timeoutSeconds: 15 },
      { command: process.execPath, args: ['-e', 'console.log("step2:done")'], timeoutSeconds: 15 },
    ],
  }).job;
  const rOk = await mgr.runNow(jOk.id).promise;
  assert.equal(rOk.status, 'success');
  assert.equal(rOk.exitCode, 0);
  assert.equal(rOk.steps.length, 2);
  assert.match(rOk.steps[0].stdoutTail, /step1:manual/);
  assert.match(rOk.steps[1].stdoutTail, /step2:done/);

  // ② 第一步非 0 -> 第二步记 skipped 且不执行
  const marker = path.join(dir, 'should-not-exist.txt');
  const jFail = mgr.save({
    name: '失败短路',
    enabled: true,
    trigger: { kind: 'interval', minutes: 60 },
    steps: [
      { command: process.execPath, args: ['-e', 'console.error("boom"); process.exit(2)'], timeoutSeconds: 15 },
      { command: process.execPath, args: ['-e', `require('fs').writeFileSync(${JSON.stringify(marker)}, 'bad')`], timeoutSeconds: 15 },
    ],
  }).job;
  const rFail = await mgr.runNow(jFail.id).promise;
  assert.equal(rFail.status, 'failed');
  assert.equal(rFail.exitCode, 2);
  assert.equal(rFail.steps[0].status, 'failed');
  assert.match(rFail.steps[0].stderrTail, /boom/);
  assert.equal(rFail.steps[1].status, 'skipped');
  assert.equal(fs.existsSync(marker), false);

  // ③ 超时杀进程树（父 + 孙子进程都退出）
  const childPidFile = path.join(dir, 'grandchild.pid');
  const spawnGrandchildScript = `
    const { spawn } = require('child_process');
    const fs = require('fs');
    const c = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { windowsHide: true });
    fs.writeFileSync(${JSON.stringify(childPidFile)}, String(c.pid));
    setInterval(() => {}, 1000);
  `;
  const jTo = mgr.save({
    name: '超时强杀',
    enabled: true,
    trigger: { kind: 'interval', minutes: 60 },
    steps: [
      { command: process.execPath, args: ['-e', spawnGrandchildScript], timeoutSeconds: 1 },
      { command: process.execPath, args: ['-e', 'console.log("never")'], timeoutSeconds: 10 },
    ],
  }).job;
  const rTo = await mgr.runNow(jTo.id).promise;
  assert.equal(rTo.status, 'timeout');
  assert.equal(rTo.steps[0].status, 'timeout');
  assert.equal(rTo.steps[1].status, 'skipped');
  if (fs.existsSync(childPidFile)) {
    const gpid = Number(fs.readFileSync(childPidFile, 'utf8'));
    if (gpid > 0) {
      let alive = true;
      try {
        process.kill(gpid, 0);
      } catch {
        alive = false;
      }
      assert.equal(alive, false, 'grandchild process should be killed with process tree');
    }
  }

  // ④ 并发 409 拒绝
  const jSlow = mgr.save({
    name: '慢任务',
    enabled: true,
    trigger: { kind: 'interval', minutes: 60 },
    steps: [{ command: process.execPath, args: ['-e', 'setTimeout(() => {}, 400)'], timeoutSeconds: 10 }],
  }).job;
  const firstRun = mgr.runNow(jSlow.id);
  assert.equal(firstRun.ok, true);
  const secondRun = mgr.runNow(jSlow.id);
  assert.equal(secondRun.ok, false);
  assert.equal(secondRun.status, 409);
  const delRunning = mgr.remove(jSlow.id);
  assert.equal(delRunning.ok, false);
  assert.equal(delRunning.status, 409);
  await firstRun.promise;

  // ⑤ 模拟重启：落盘中的 running 记录一律标为 interrupted
  const runsFile = path.join(dir, 'schedule-runs.json');
  const rawRuns = JSON.parse(fs.readFileSync(runsFile, 'utf8'));
  rawRuns.runs[jSlow.id].unshift({
    id: 'run-crashed1',
    jobId: jSlow.id,
    trigger: 'schedule',
    startedAt: new Date().toISOString(),
    endedAt: null,
    status: 'running',
    exitCode: null,
    steps: [{ command: 'node', args: [], status: 'running', exitCode: null, stdoutTail: '', stderrTail: '' }],
  });
  rawRuns.runs[jSlow.id].unshift(null, { id: 'foreign', jobId: 'other' });
  fs.writeFileSync(runsFile, JSON.stringify(rawRuns, null, 2), 'utf8');
  mgr.dispose();

  const mgrRecovered = createScheduleManager({ dir });
  const recRuns = mgrRecovered.runs(jSlow.id).runs;
  assert.equal(recRuns[0].id, 'run-crashed1');
  assert.equal(recRuns[0].status, 'interrupted');
  assert.equal(recRuns[0].steps[0].status, 'interrupted');
  assert.equal(mgrRecovered.runs(jSlow.id, 1.5).runs.length, 1);
  const ongoing = mgrRecovered.runNow(jSlow.id);
  mgrRecovered.dispose();
  assert.equal((await ongoing.promise).status, 'interrupted');
  assert.equal(mgrRecovered.list().jobs.find(j => j.id === jSlow.id).nextRun, null);

  fs.rmSync(dir, { recursive: true, force: true });
});

test('Web API /schedules/* 路由：鉴权、CRUD、400 校验、409 并发与 runs 查询', async () => {
  const dir = tmpDir();
  const schedules = createScheduleManager({ dir });
  const api = createWebApi({ schedules });

  // 未通过鉴权返回 401
  const authedRoutes = buildRoutes(api, {
    authorize(_req, res) {
      res.statusCode = 401;
      res.end();
      return true;
    },
  });
  const listAuthed = authedRoutes.find((r) => r.path === '/api/dsh-memory-notes/schedules');
  const denied = await callRoute(listAuthed, rawReq({ method: 'GET' }));
  assert.equal(denied.statusCode, 401);

  const routes = buildRoutes(api);
  const find = (p) => routes.find((r) => r.path === p);

  const pickUrl = '/api/dsh-memory-notes/schedules/pick';
  const pasted = await callRoute(find(pickUrl), rawReq({ method: 'POST', url: pickUrl, body: { scriptPath: '备份.mjs' } }));
  assert.equal(pasted.statusCode, 200);
  assert.deepEqual(pasted.payload.step.args, [path.resolve('备份.mjs')]);

  // 非法参数 400
  const badSave = await callRoute(
    find('/api/dsh-memory-notes/schedules/save'),
    rawReq({ method: 'POST', url: '/api/dsh-memory-notes/schedules/save', body: { job: { name: '', trigger: { kind: 'daily', time: '99:99' }, steps: [] } } }),
  );
  assert.equal(badSave.statusCode, 400);
  assert.equal(badSave.payload.ok, false);

  // 合法新建
  const saved = await callRoute(
    find('/api/dsh-memory-notes/schedules/save'),
    rawReq({
      method: 'POST',
      url: '/api/dsh-memory-notes/schedules/save',
      body: {
        job: {
          name: 'API 测试任务',
          enabled: true,
          trigger: { kind: 'interval', minutes: 5 },
          steps: [{ command: process.execPath, args: ['-e', 'setTimeout(() => console.log("api-tick"), 150)'], timeoutSeconds: 10 }],
        },
      },
    }),
  );
  assert.equal(saved.statusCode, 200);
  const jobId = saved.payload.job.id;

  // 立即运行 + 并发 409
  const run1 = await callRoute(
    find('/api/dsh-memory-notes/schedules/run'),
    rawReq({ method: 'POST', url: '/api/dsh-memory-notes/schedules/run', body: { id: jobId } }),
  );
  assert.equal(run1.statusCode, 200);
  assert.equal(run1.payload.ok, true);

  const run2 = await callRoute(
    find('/api/dsh-memory-notes/schedules/run'),
    rawReq({ method: 'POST', url: '/api/dsh-memory-notes/schedules/run', body: { id: jobId } }),
  );
  assert.equal(run2.statusCode, 409);
  assert.match(run2.payload.error, /正在运行/);

  // 等待完成并查 runs
  await new Promise((r) => setTimeout(r, 350));
  const runsRes = await callRoute(
    find('/api/dsh-memory-notes/schedules/runs'),
    rawReq({ method: 'GET', url: `/api/dsh-memory-notes/schedules/runs?id=${jobId}&limit=10` }),
  );
  assert.equal(runsRes.statusCode, 200);
  assert.equal(runsRes.payload.runs.length, 1);
  assert.equal(runsRes.payload.runs[0].status, 'success');
  assert.match(runsRes.payload.runs[0].steps[0].stdoutTail, /api-tick/);

  // 删除
  const delRes = await callRoute(
    find('/api/dsh-memory-notes/schedules/delete'),
    rawReq({ method: 'POST', url: '/api/dsh-memory-notes/schedules/delete', body: { id: jobId } }),
  );
  assert.equal(delRes.statusCode, 200);

  const listAfter = await callRoute(find('/api/dsh-memory-notes/schedules'), rawReq({ method: 'GET' }));
  assert.equal(listAfter.payload.jobs.length, 0);

  schedules.dispose();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('零门槛 scriptPath 自动解析：.py/.js/.ps1 自动补解释器、UTF-8 与工作目录', () => {
  const dir = tmpDir();
  const pyFile = path.join(dir, 'demo_daily.py');
  const jsFile = path.join(dir, 'demo_task.mjs');
  fs.writeFileSync(pyFile, 'print("hi")\n', 'utf8');
  fs.writeFileSync(jsFile, 'console.log("hi")\n', 'utf8');

  const rPy = resolveScriptToStep(pyFile, { timeoutSeconds: 900 });
  assert.equal(rPy.ok, true);
  assert.equal(rPy.suggestedName, 'demo_daily');
  assert.deepEqual(rPy.step.args, ['-X', 'utf8', pyFile]);
  assert.equal(rPy.step.cwd, dir);

  const mgr = createScheduleManager({ dir });
  const saved = mgr.save({
    name: '',
    scriptPath: jsFile,
    timeoutMinutes: 10,
    trigger: { kind: 'daily', time: '09:00' },
  });
  assert.equal(saved.ok, true);
  assert.equal(saved.job.name, 'demo_task');
  assert.equal(saved.job.steps[0].command, process.execPath);
  assert.deepEqual(saved.job.steps[0].args, [jsFile]);
  assert.equal(saved.job.steps[0].timeoutSeconds, 600);
  mgr.dispose();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('文件选择异步互斥，取消和启动失败后都能重试', async () => {
  let child;
  const pick = () => pickLocalScriptFile({ platform: 'win32', launch() {
    child = Object.assign(new EventEmitter(), { stdout: new PassThrough() });
    return child;
  } });
  const pending = pick();
  assert.equal((await pick()).status, 409);
  child.emit('close', 0);
  assert.equal((await pending).cancelled, true);
  const failed = pick();
  child.emit('error', new Error('spawn failed'));
  assert.equal((await failed).ok, false);
  const chosen = pick();
  child.stdout.end('备份.mjs\r\n');
  child.emit('close', 0);
  assert.equal((await chosen).suggestedName, '备份');
});

test('换脚本保留后续步骤、超时和调度时间，时钟回拨后重新计时', t => {
  const dir = tmpDir();
  let now = Date.now();
  const mgr = createScheduleManager({ dir, nowFn: () => now });
  t.after(() => { mgr.dispose(); fs.rmSync(dir, { recursive: true, force: true }); });
  mgr.start();
  const { id } = mgr.save({ name: '备份', trigger: { kind: 'interval', minutes: 5 },
    steps: [{ command: 'first', timeoutSeconds: 73 }, { command: 'second' }] }).job;
  const due = () => Date.parse(mgr.list().jobs[0].nextRun);
  const before = due();
  now += 1000;
  const updated = mgr.save({ id, scriptPath: 'demo.js' }).job;
  assert.equal(updated.steps[0].timeoutSeconds, 73);
  assert.equal(updated.steps[1].command, 'second');
  assert.equal(due(), before);
  assert.equal(mgr.save({ id, scriptPath: 'demo.js', timeoutSeconds: 0 }).status, 400);
  now -= 3600000;
  mgr._tickForTest();
  assert.equal(due(), now + 300000);
  mgr.dispose();
  assert.equal(mgr.runNow(id).status, 503);
});
