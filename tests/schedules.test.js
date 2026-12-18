import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import {
  computeLastDue,
  computeNextRun,
  createScheduleManager,
  decodeOutputBuffer,
  formatRunNotification,
  pickLocalScriptFile,
  resolveScriptToStep,
  validateJobInput,
} from '../src/schedules.js';
import { scheduleToolDefinition } from '../src/schedule-tool.js';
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

test('weekly 与 once 触发规则校验与下次/上次时间计算', () => {
  // 2026-12-18 是周五 (getDay() === 5)
  const friMorning = new Date(2026, 11, 18, 9, 0, 0, 0).getTime();

  // weekly: 周日 (0) 21:00 -> 2026-12-20 21:00
  const vWeekly = validateJobInput({
    name: '周日简报',
    trigger: { kind: 'weekly', days: [0], time: '21:00' },
    steps: [{ command: 'node' }],
  });
  assert.equal(vWeekly.ok, true);
  assert.deepEqual(vWeekly.job.trigger.days, [0]);
  const nextSun = computeNextRun(vWeekly.job, friMorning);
  const dSun = new Date(nextSun);
  assert.equal(dSun.getDay(), 0);
  assert.equal(dSun.getDate(), 20);
  assert.equal(dSun.getHours(), 21);

  const lastSun = computeLastDue(vWeekly.job, friMorning);
  const dLastSun = new Date(lastSun);
  assert.equal(dLastSun.getDay(), 0);
  assert.equal(dLastSun.getDate(), 13);

  // weekly 空数组应报错
  assert.equal(validateJobInput({ name: 'bad', trigger: { kind: 'weekly', days: [], time: '21:00' }, steps: [{ command: 'node' }] }).ok, false);

  // once: afterMinutes 自动换算
  const vOnce = validateJobInput(
    { name: '一次性', trigger: { kind: 'once', afterMinutes: 15 }, steps: [{ command: 'node' }] },
    { nowMs: friMorning },
  );
  assert.equal(vOnce.ok, true);
  assert.equal(Date.parse(vOnce.job.trigger.at), friMorning + 15 * 60_000);
  assert.equal(computeNextRun(vOnce.job, friMorning), friMorning + 15 * 60_000);
  assert.equal(computeNextRun(vOnce.job, friMorning + 20 * 60_000), null);
});

test('once 任务到期触发后自动停用', async (t) => {
  const dir = tmpDir();
  let now = new Date(2026, 11, 18, 22, 0, 0, 0).getTime();
  const mgr = createScheduleManager({ dir, nowFn: () => now });
  t.after(() => { mgr.dispose(); fs.rmSync(dir, { recursive: true, force: true }); });
  mgr.start();

  const saved = mgr.save({
    name: '单次执行',
    trigger: { kind: 'once', at: new Date(now + 60_000).toISOString() },
    steps: [{ command: process.execPath, args: ['-e', 'console.log("once-ok")'], timeoutSeconds: 10 }],
  });
  assert.equal(saved.ok, true);

  now += 65_000;
  mgr._tickForTest();
  await new Promise((r) => setTimeout(r, 250));

  const job = mgr.list().jobs.find((j) => j.id === saved.job.id);
  assert.equal(job.enabled, false);
  assert.equal(job.nextRun, null);
  const runs = mgr.runs(saved.job.id).runs;
  assert.equal(runs.length, 1);
  assert.equal(runs[0].status, 'success');
});

test('stopRun 手动停止运行中的任务并支持 Web /schedules/stop 路由', async (t) => {
  const dir = tmpDir();
  const mgr = createScheduleManager({ dir });
  t.after(() => { mgr.dispose(); fs.rmSync(dir, { recursive: true, force: true }); });

  const saved = mgr.save({
    name: '长跑任务',
    trigger: { kind: 'daily', time: '23:00' },
    steps: [{ command: process.execPath, args: ['-e', 'setTimeout(() => {}, 15000)'], timeoutSeconds: 30 }],
  });
  assert.equal(saved.ok, true);
  const id = saved.job.id;

  const runRes = mgr.runNow(id);
  assert.equal(runRes.ok, true);

  const api = createWebApi({ schedules: mgr });
  const stopRoute = buildRoutes(api).find((r) => r.path === '/api/dsh-memory-notes/schedules/stop');
  const stopResp = await callRoute(stopRoute, rawReq({ method: 'POST', url: '/api/dsh-memory-notes/schedules/stop', body: { id } }));
  assert.equal(stopResp.statusCode, 200);
  assert.equal(stopResp.payload.action, 'stopping');

  const finalRun = await runRes.promise;
  assert.equal(finalRun.status, 'interrupted');
  assert.match(finalRun.steps[0].stderrTail, /手动停止/);
});

test('mutexGroup 跨任务互斥排队与取消排队', async (t) => {
  const dir = tmpDir();
  const mgr = createScheduleManager({ dir });
  t.after(() => { mgr.dispose(); fs.rmSync(dir, { recursive: true, force: true }); });

  const marker = path.join(dir, 'order.txt');
  const appendCode = (tag, delayMs) =>
    `setTimeout(() => { require('fs').appendFileSync(${JSON.stringify(marker)}, ${JSON.stringify(`${tag}\n`)}); }, ${delayMs})`;

  const j1 = mgr.save({
    name: 'MAA',
    mutexGroup: 'game-gui',
    trigger: { kind: 'daily', time: '20:00' },
    steps: [{ command: process.execPath, args: ['-e', appendCode('MAA', 220)], timeoutSeconds: 10 }],
  }).job;
  const j2 = mgr.save({
    name: 'Genshin',
    mutexGroup: 'game-gui',
    trigger: { kind: 'daily', time: '20:35' },
    steps: [{ command: process.execPath, args: ['-e', appendCode('GENSHIN', 50)], timeoutSeconds: 10 }],
  }).job;
  const j3 = mgr.save({
    name: 'Third',
    mutexGroup: 'game-gui',
    trigger: { kind: 'daily', time: '21:00' },
    steps: [{ command: process.execPath, args: ['-e', appendCode('THIRD', 10)], timeoutSeconds: 10 }],
  }).job;

  const r1 = mgr.runNow(j1.id);
  const r2 = mgr.runNow(j2.id);
  const r3 = mgr.runNow(j3.id);
  assert.equal(r1.queued, false);
  assert.equal(r2.queued, true);
  assert.equal(r3.queued, true);
  assert.equal(mgr.list().jobs.find((j) => j.id === j2.id).queued, true);

  // 取消 j3 排队，只让 j1 -> j2 依次执行
  const cancel3 = mgr.stopRun(j3.id);
  assert.equal(cancel3.ok, true);
  assert.equal(cancel3.action, 'dequeued');

  await r1.promise;
  // 等待 j2 被互斥队列自动拉起并完成
  for (let i = 0; i < 30; i += 1) {
    if (mgr.runs(j2.id).runs[0]?.status === 'success') break;
    await new Promise((r) => setTimeout(r, 50));
  }
  const order = fs.readFileSync(marker, 'utf8').trim().split(/\r?\n/);
  assert.deepEqual(order, ['MAA', 'GENSHIN']);
  assert.equal(mgr.runs(j3.id).runs.length, 0);
});

test('onRunFinished 零模型通知回调：always / on_failure / off', async (t) => {
  const dir = tmpDir();
  const sent = [];
  const mgr = createScheduleManager({
    dir,
    onRunFinished: async (payload) => {
      sent.push(payload);
      return { ok: true };
    },
  });
  t.after(() => { mgr.dispose(); fs.rmSync(dir, { recursive: true, force: true }); });

  const jAlways = mgr.save({
    name: '原神日常',
    notify: { mode: 'always', platform: 'weixin' },
    trigger: { kind: 'daily', time: '20:35' },
    steps: [{ command: process.execPath, args: ['-e', 'console.log("原神一条龙走完了")'], timeoutSeconds: 10 }],
  }).job;
  const jFailOnly = mgr.save({
    name: '仅失败告警',
    notify: { mode: 'on_failure', platform: 'telegram' },
    trigger: { kind: 'daily', time: '21:00' },
    steps: [{ command: process.execPath, args: ['-e', 'console.log("ok")'], timeoutSeconds: 10 }],
  }).job;

  await mgr.runNow(jAlways.id).promise;
  await mgr.runNow(jFailOnly.id).promise;

  assert.equal(sent.length, 1);
  assert.equal(sent[0].platform, 'weixin');
  assert.match(sent[0].text, /原神日常/);
  assert.match(sent[0].text, /原神一条龙走完了/);
  assert.equal(mgr.runs(jAlways.id).runs[0].notifyResult.ok, true);
  assert.match(formatRunNotification(jAlways, mgr.runs(jAlways.id).runs[0]), /成功/);
});

test('missedPolicy: run_once 在启动时补跑过去 24 小时内错过的计划点', async (t) => {
  const dir = tmpDir();
  const base = new Date(2026, 11, 18, 8, 0, 0, 0).getTime();
  // 先在 08:00 创建每天 09:00 的任务并落盘
  const mgr1 = createScheduleManager({ dir, nowFn: () => base });
  const job = mgr1.save({
    name: '早报备份',
    missedPolicy: 'run_once',
    trigger: { kind: 'daily', time: '09:00' },
    steps: [{ command: process.execPath, args: ['-e', 'console.log("caught-up")'], timeoutSeconds: 10 }],
  }).job;
  mgr1.dispose();

  // 模拟宿主机在 10:30 才开机启动 -> 应自动补跑一次
  const later = new Date(2026, 11, 18, 10, 30, 0, 0).getTime();
  const mgr2 = createScheduleManager({ dir, nowFn: () => later });
  t.after(() => { mgr2.dispose(); fs.rmSync(dir, { recursive: true, force: true }); });
  mgr2.start();

  for (let i = 0; i < 30; i += 1) {
    if (mgr2.runs(job.id).runs[0]?.status === 'success') break;
    await new Promise((r) => setTimeout(r, 40));
  }
  const runs = mgr2.runs(job.id).runs;
  assert.equal(runs.length, 1);
  assert.equal(runs[0].trigger, 'catchup');
  assert.equal(runs[0].status, 'success');
});

test('decodeOutputBuffer 自动兼容 UTF-8、GBK 以及同一行混排 UTF-8+GBK', () => {
  assert.equal(decodeOutputBuffer(Buffer.from('9439fc36', 'hex')), '😀');
  const pureUtf8 = Buffer.from('原神一条龙走完了', 'utf8');
  assert.equal(decodeOutputBuffer(pureUtf8), '原神一条龙走完了');

  // GBK 编码的「前台窗口」: C7 B0 CC A8 B4 B0 BF DA
  const gbkWindow = Buffer.from([0xc7, 0xb0, 0xcc, 0xa8, 0xb4, 0xb0, 0xbf, 0xda]);
  assert.equal(decodeOutputBuffer(gbkWindow), '前台窗口');

  // 同一行混排：UTF-8 前缀 + GBK 片段 + UTF-8 后缀
  const mixed = Buffer.concat([
    Buffer.from('等了 60 秒（', 'utf8'),
    gbkWindow,
    Buffer.from('），照跑。', 'utf8'),
  ]);
  assert.equal(decodeOutputBuffer(mixed), '等了 60 秒（前台窗口），照跑。');
});

test('script_schedule AI 工具全链路：create / list / update / run / runs / delete', async (t) => {
  const dir = tmpDir();
  const mgr = createScheduleManager({ dir });
  t.after(() => { mgr.dispose(); fs.rmSync(dir, { recursive: true, force: true }); });
  const tool = scheduleToolDefinition({ schedules: mgr });

  const script = path.join(dir, 'hello.mjs');
  fs.writeFileSync(script, 'console.log("ai-tool-ok");\n', 'utf8');

  const created = tool.execute({
    action: 'create',
    name: 'AI 创建的任务',
    script_path: script,
    trigger: { kind: 'weekly', days: [0, 3], time: '21:00' },
    mutex_group: 'test-grp',
    notify_mode: 'on_failure',
    max_retries: 1,
    missed_policy: 'run_once',
  });
  assert.equal(created.success, true);
  const id = created.job.id;
  assert.equal(created.job.mutexGroup, 'test-grp');
  assert.equal(created.job.notify.mode, 'on_failure');
  assert.equal(created.job.retryOnFailure.maxRetries, 1);
  assert.equal(created.job.missedPolicy, 'run_once');

  // 仅更新 notify_platform 时应保留 notify_mode
  const updated = tool.execute({ action: 'update', id, notify_platform: 'telegram' });
  assert.equal(updated.success, true);
  assert.equal(updated.job.notify.mode, 'on_failure');
  assert.equal(updated.job.notify.platform, 'telegram');

  assert.equal(tool.execute({ action: 'list' }).jobs.length, 1);
  assert.equal(tool.execute({ action: 'run', id }).success, true);

  for (let i = 0; i < 30; i += 1) {
    if (tool.execute({ action: 'runs', id }).runs[0]?.status === 'success') break;
    await new Promise((r) => setTimeout(r, 40));
  }
  const runsRes = tool.execute({ action: 'runs', id });
  assert.equal(runsRes.success, true);
  assert.match(runsRes.runs[0].steps[0].stdoutTail, /ai-tool-ok/);

  assert.equal(tool.execute({ action: 'delete', id }).success, true);
  assert.equal(tool.execute({ action: 'list' }).jobs.length, 0);
});

test('休眠恢复只补跑一次，跳过过期任务，单次任务自动停用后仍按 FIFO 出队', async t => {
  const dir = tmpDir();
  let now = new Date(2026, 11, 18, 8).getTime();
  const mgr = createScheduleManager({ dir, nowFn: () => now });
  t.after(() => { mgr.dispose(); fs.rmSync(dir, { recursive: true, force: true }); });
  mgr.start();
  const base = {
    name: '补跑', trigger: { kind: 'daily', time: '09:00' }, missedPolicy: 'run_once',
    mutexGroup: 'serial', steps: [{ command: process.execPath, args: ['-e', ''] }],
  };
  const daily = mgr.save(base).job;
  const once = mgr.save({ ...base, trigger: { kind: 'once', afterMinutes: 60 } }).job;
  const skip = mgr.save({ ...base, missedPolicy: 'skip' }).job;
  now += 70 * 60000;
  mgr._tickForTest();
  assert.equal(mgr.list().jobs[1].queued, true);
  assert.equal(mgr.list().jobs[1].enabled, false);
  assert.equal(mgr.runs(skip.id).runs.length, 0);
  assert.deepEqual(mgr.runs(daily.id).runs.map(r => r.trigger), ['catchup']);
  for (let i = 0; i < 100 && mgr.runs(once.id).runs[0]?.status !== 'success'; i++) {
    await new Promise(resolve => setTimeout(resolve, 30));
  }
  assert.equal(mgr.runs(once.id).runs[0]?.status, 'success');
  assert.equal(mgr.save({ id: once.id, enabled: true }).status, 400);
});

test('运行中停用阻止重试，关闭重试清除已挂起计时器', async t => {
  const dir = tmpDir();
  const mgr = createScheduleManager({ dir });
  t.after(() => { mgr.dispose(); fs.rmSync(dir, { recursive: true, force: true }); });
  const { id } = mgr.save({
    name: '重试', trigger: { kind: 'interval', minutes: 10 }, retryOnFailure: { maxRetries: 1 },
    steps: [{ command: process.execPath, args: ['-e', 'process.exit(1)'] }],
  }).job;
  const running = mgr.runNow(id);
  mgr.save({ id, enabled: false });
  await running.promise;
  assert.equal(mgr.list().jobs[0].retrying, null);
  mgr.save({ id, enabled: true });
  await mgr.runNow(id).promise;
  assert.equal(mgr.list().jobs[0].retrying.attempt, 2);
  mgr.save({ id, retryOnFailure: { maxRetries: 0 } });
  assert.equal(mgr.list().jobs[0].retrying, null);
});

test('脚本工具拒绝错误参数及未通过宿主审批的操作', async () => {
  let called = false;
  const tool = scheduleToolDefinition({
    schedules: { remove() { called = true; return { ok: true }; } },
    approval: () => ({ request: ({ toolName }) => toolName === 'script_schedule' ? 'rejected' : 'allowed-once' }),
  });
  assert.equal((await tool.execute({ action: 'delete', id: 'job-1' })).success, false);
  assert.equal(tool.execute({ action: 'delete', id: ['job-1'] }).success, false);
  assert.equal(called, false);
  assert.equal(resolveScriptToStep('a&b.cmd').ok, false);
});
