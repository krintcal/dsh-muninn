/**
 * src/gateway/qr-pairing.js — 零依赖多平台官方扫码配对中心（飞书 / 企业微信 / 钉钉 / 可选 QQ）。
 *
 * 飞书、企业微信、钉钉全部仅用 Node 内置 fetch + URLSearchParams；
 * 生成的 verification URL 统一经 src/gateway/qr.js 渲染为标准 ISO/IEC 18004 SVG 矢量二维码。
 */
import { encodeQrSvgPath } from './qr.js';

function cleanStr(v) {
  return typeof v === 'string' && v.trim() ? v.trim() : '';
}

function sleep(ms, signal) {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    if (typeof t.unref === 'function') t.unref();
    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(t);
          resolve();
        },
        { once: true },
      );
    }
  });
}

async function readJson(res, label) {
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`${label} 返回了非 JSON 内容（HTTP ${res.status}）`);
  }
  if (!res.ok && !data.error) {
    throw new Error(`${label} HTTP ${res.status}`);
  }
  return data;
}

/* ----------------------------- 飞书 / Lark ----------------------------- */

async function beginFeishu(signal) {
  let baseUrl = 'https://accounts.feishu.cn';
  const call = async (action, params, sig) => {
    const form = new URLSearchParams({ action, ...params });
    const res = await fetch(`${baseUrl}/oauth/v1/app/registration`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      redirect: 'error',
      signal: sig ?? AbortSignal.timeout(15_000),
    });
    return readJson(res, `飞书 ${action}`);
  };
  await call('init', {}, signal);
  const begun = await call(
    'begin',
    { archetype: 'PersonalAgent', auth_method: 'client_secret', request_user_info: 'open_id' },
    signal,
  );
  if (cleanStr(begun.error)) throw new Error(`飞书扫码初始化失败：${begun.error}`);
  const deviceCode = cleanStr(begun.device_code);
  const qrUrl = cleanStr(begun.verification_uri_complete);
  if (!deviceCode || !qrUrl) throw new Error('飞书未返回有效二维码链接');
  const intervalMs = Math.max(2, Number(begun.interval) || 5) * 1000;

  return {
    qrUrl,
    pollIntervalMs: intervalMs,
    poll: async (sig) => {
      const data = await call('poll', { device_code: deviceCode }, sig);
      const userInfo = data.user_info && typeof data.user_info === 'object' ? data.user_info : {};
      if (cleanStr(userInfo.tenant_brand).toLowerCase() === 'lark') {
        baseUrl = 'https://accounts.larksuite.com';
      }
      const appId = cleanStr(data.client_id);
      const appSecret = cleanStr(data.client_secret);
      if (appId && appSecret) {
        return {
          status: 'success',
          credentials: { appId, appSecret, ...(cleanStr(userInfo.open_id) ? { ownerOpenId: cleanStr(userInfo.open_id) } : {}) },
        };
      }
      const err = cleanStr(data.error);
      if (err === 'authorization_pending' || err === 'slow_down' || !err) return { status: 'waiting' };
      if (err === 'expired_token') return { status: 'expired', error: '二维码已过期' };
      if (err === 'access_denied') return { status: 'failed', error: '用户拒绝授权' };
      return { status: 'failed', error: err };
    },
  };
}

/* ----------------------------- 企业微信 ----------------------------- */

async function beginWecom(signal) {
  const plat = process.platform === 'win32' ? '2' : process.platform === 'linux' ? '3' : '1';
  const genUrl = new URL('https://work.weixin.qq.com/ai/qc/generate');
  genUrl.searchParams.set('source', 'dsh-muninn');
  genUrl.searchParams.set('plat', plat);
  const res = await fetch(genUrl, {
    method: 'GET',
    headers: { accept: 'application/json' },
    redirect: 'error',
    signal: signal ?? AbortSignal.timeout(12_000),
  });
  const body = await readJson(res, '企业微信生成二维码');
  const data = body.data && typeof body.data === 'object' ? body.data : {};
  const scode = cleanStr(data.scode);
  const qrUrl = cleanStr(data.auth_url);
  if (!scode || !qrUrl) throw new Error('企业微信未返回有效二维码链接');

  return {
    qrUrl,
    pollIntervalMs: 3000,
    poll: async (sig) => {
      const pollUrl = new URL('https://work.weixin.qq.com/ai/qc/query_result');
      pollUrl.searchParams.set('scode', scode);
      const pRes = await fetch(pollUrl, {
        method: 'GET',
        headers: { accept: 'application/json' },
        redirect: 'error',
        signal: sig ?? AbortSignal.timeout(10_000),
      });
      const pBody = await readJson(pRes, '企业微信查询扫码');
      const pData = pBody.data && typeof pBody.data === 'object' ? pBody.data : {};
      const st = cleanStr(pData.status).toLowerCase();
      if (st === 'success') {
        const bot = pData.bot_info && typeof pData.bot_info === 'object' ? pData.bot_info : {};
        const botId = cleanStr(bot.botid) || cleanStr(bot.botId);
        const secret = cleanStr(bot.secret);
        if (!botId || !secret) return { status: 'failed', error: '企业微信扫码结果缺少 Bot ID / Secret' };
        return { status: 'success', credentials: { appId: botId, appSecret: secret } };
      }
      if (st === 'expired' || st === 'timeout') return { status: 'expired', error: '二维码已过期' };
      if (st === 'fail' || st === 'failed' || st === 'error') return { status: 'failed', error: '扫码未完成' };
      return { status: 'waiting' };
    },
  };
}

/* ----------------------------- 钉钉 ----------------------------- */

async function beginDingtalk(signal) {
  const post = async (apiPath, payload, sig) => {
    const res = await fetch(`https://oapi.dingtalk.com${apiPath}`, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'error',
      signal: sig ?? AbortSignal.timeout(15_000),
    });
    return readJson(res, `钉钉 ${apiPath}`);
  };
  const initRes = await post('/app/registration/init', { source: 'DING_DWS_CLAW' }, signal);
  if (Number(initRes.errcode ?? 0) !== 0 || !cleanStr(initRes.nonce)) {
    throw new Error('钉钉注册初始化失败');
  }
  const begun = await post('/app/registration/begin', { nonce: cleanStr(initRes.nonce) }, signal);
  if (Number(begun.errcode ?? 0) !== 0) throw new Error('钉钉扫码初始化被拒绝');
  const deviceCode = cleanStr(begun.device_code);
  const qrUrl = cleanStr(begun.verification_uri_complete);
  if (!deviceCode || !qrUrl) throw new Error('钉钉未返回有效二维码链接');
  const intervalMs = Math.max(2, Number(begun.interval) || 5) * 1000;

  return {
    qrUrl,
    pollIntervalMs: intervalMs,
    poll: async (sig) => {
      const data = await post('/app/registration/poll', { device_code: deviceCode }, sig);
      if (Number(data.errcode ?? 0) !== 0) return { status: 'failed', error: '钉钉扫码查询被拒绝' };
      const st = cleanStr(data.status).toUpperCase();
      if (st === 'SUCCESS') {
        const appId = cleanStr(data.client_id);
        const appSecret = cleanStr(data.client_secret);
        if (!appId || !appSecret) return { status: 'failed', error: '钉钉扫码缺少 Client ID / Secret' };
        return { status: 'success', credentials: { appId, appSecret } };
      }
      if (st === 'EXPIRED') return { status: 'expired', error: '二维码已过期' };
      if (st === 'FAIL') return { status: 'failed', error: cleanStr(data.fail_reason) || '扫码未完成' };
      return { status: 'waiting' };
    },
  };
}

/* ----------------------------- 统一多平台 QR Hub ----------------------------- */

const STARTERS = {
  feishu: beginFeishu,
  wecom: beginWecom,
  dingtalk: beginDingtalk,
};

export function createMultiPlatformQrHub({ onPaired } = {}) {
  const sessions = new Map(); // platformId -> { status, statusMessage, qrUrl, qrSvg, lastError, controller }

  function cancel(platformId) {
    const prev = sessions.get(platformId);
    if (prev?.controller) prev.controller.abort();
    sessions.delete(platformId);
  }

  function getStatus(platformId) {
    const s = sessions.get(platformId);
    if (!s) return null;
    return {
      qrStatus: s.status,
      qrMessage: s.statusMessage,
      qrUrl: s.status === 'qr_waiting' ? s.qrUrl : '',
      qrSvg: s.status === 'qr_waiting' && s.qrUrl ? s.qrSvg : null,
      qrError: s.lastError || '',
    };
  }

  async function start(platformId) {
    const starter = STARTERS[platformId];
    if (!starter) {
      throw new Error(
        platformId === 'qq'
          ? 'QQ 机器人官方扫码依赖外部连接器，当前请直接填写 App ID / App Secret'
          : `平台 ${platformId} 暂不支持二维码配对`,
      );
    }
    cancel(platformId);
    const controller = new AbortController();
    const rec = {
      status: 'starting',
      statusMessage: '正在生成二维码…',
      qrUrl: '',
      qrSvg: null,
      lastError: '',
      controller,
    };
    sessions.set(platformId, rec);

    try {
      const begun = await starter(AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]));
      rec.status = 'qr_waiting';
      rec.statusMessage = '请使用对应手机 App 扫码确认授权';
      rec.qrUrl = begun.qrUrl;
      rec.qrSvg = encodeQrSvgPath(begun.qrUrl);
      rec.lastError = '';

      // 后台轮询授权结果
      void (async () => {
        const deadline = Date.now() + 5 * 60_000;
        while (!controller.signal.aborted && Date.now() < deadline) {
          await sleep(begun.pollIntervalMs || 3000, controller.signal);
          if (controller.signal.aborted) return;
          try {
            const polled = await begun.poll(AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]));
            if (controller.signal.aborted) return;
            if (polled.status === 'success' && polled.credentials) {
              rec.status = 'paired';
              rec.statusMessage = '扫码授权成功，凭据已自动保存';
              rec.qrUrl = '';
              rec.qrSvg = null;
              try {
                await onPaired?.(platformId, polled.credentials);
              } catch {
                /* ignore */
              }
              return;
            }
            if (polled.status === 'expired' || polled.status === 'failed') {
              rec.status = 'error';
              rec.statusMessage = polled.error || '扫码未完成';
              rec.lastError = polled.error || '扫码未完成';
              rec.qrUrl = '';
              rec.qrSvg = null;
              return;
            }
          } catch {
            /* 瞬态网络波动继续等待 */
          }
        }
        if (!controller.signal.aborted && rec.status === 'qr_waiting') {
          rec.status = 'error';
          rec.statusMessage = '二维码已过期，请重新获取';
          rec.lastError = '二维码已过期';
          rec.qrUrl = '';
          rec.qrSvg = null;
        }
      })();
    } catch (err) {
      rec.status = 'error';
      rec.statusMessage = '获取二维码失败';
      rec.lastError = err?.message ?? String(err);
      rec.qrUrl = '';
      rec.qrSvg = null;
    }

    return getStatus(platformId);
  }

  function dispose() {
    for (const id of [...sessions.keys()]) cancel(id);
  }

  return { start, cancel, getStatus, dispose };
}
