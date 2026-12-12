import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

/**
 * A1 客户端契约：回合记忆栏挂在 conversation.chat.turnTail。
 * 插槽名/id/order/inject 一旦写错，宿主会静默不渲染，所以必须钉住。
 */

const CLIENT_ENTRY = pathToFileURL(path.join(import.meta.dirname, "..", "client.js")).href;

function fakeReact() {
  function createElement(type, props, ...children) {
    const flat = [];
    for (const child of children) {
      if (Array.isArray(child)) flat.push(...child);
      else if (child !== null && child !== undefined && child !== false) flat.push(child);
    }
    return { type, props: props ?? {}, children: flat };
  }
  return {
    createElement,
    useState: (initial) => [initial, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
    useRef: (value) => ({ current: value }),
  };
}

async function loadTest() {
  const loaded = [];
  globalThis.window = { __ModuleLoader__: { load: (bundle) => loaded.push(bundle) } };
  await import(`${CLIENT_ENTRY}?t=${Date.now()}`);
  const require = (name) => {
    if (name === "react") return fakeReact();
    if (name === "react/jsx-runtime") {
      const r = fakeReact();
      return { jsx: r.createElement, jsxs: r.createElement, Fragment: "Fragment" };
    }
    throw new Error(`unexpected require: ${name}`);
  };
  return loaded[0].factory(require).__test;
}

test("turnBarLabel：读/写/被拒各自成段，无活动返回空串", async () => {
  const { turnBarLabel } = await loadTest();
  assert.equal(turnBarLabel(null), "");
  assert.equal(turnBarLabel({ total: 0 }), "");
  assert.equal(turnBarLabel({ total: 2, reads: 2, written: 0, rejected: 0 }), "读 2");
  assert.equal(turnBarLabel({ total: 3, reads: 1, written: 2, rejected: 0 }), "读 1 · 写 2");
  assert.equal(turnBarLabel({ total: 3, reads: 1, written: 1, rejected: 1 }), "读 1 · 写 1 · 被拒 1");
  assert.equal(turnBarLabel({ total: 4, reads: 0, written: 0, rejected: 0 }), "4 次");
});

test("TurnMemoryBar：缺 sessionId 或回合号时不渲染（返回 null）", async () => {
  const { TurnMemoryBar } = await loadTest();
  assert.equal(TurnMemoryBar({}), null);
  assert.equal(TurnMemoryBar({ sessionId: "s", turn: {} }), null);
  assert.equal(TurnMemoryBar({ turn: { turn: 1 } }), null);
});

test("TurnMemoryBar：账本还没数据时不渲染，不占视觉", async () => {
  const { TurnMemoryBar } = await loadTest();
  // fakeReact 的 useState 返回初值 null，等价于「首次尚未取到数据」
  assert.equal(TurnMemoryBar({ sessionId: "s", turn: { turn: 3, status: "closed" } }), null);
});

test("回合记忆栏注册到 conversation.chat.turnTail，id/order/inject 契约固定", async () => {
  const loaded = [];
  globalThis.window = { __ModuleLoader__: { load: (bundle) => loaded.push(bundle) } };
  await import(`${CLIENT_ENTRY}?reg=${Date.now()}`);
  const react = fakeReact();
  const bundle = loaded[0];
  const registrations = [];
  const ctx = {
    slots: {
      inject: (_name, fn) => fn(),
      register: (definition, component) => {
        registrations.push({ definition, component });
        return () => {};
      },
    },
    effect: (fn) => fn(),
    get: () => null,
  };
  const mod = bundle.factory((name) => {
    if (name === "react") return react;
    if (name === "react/jsx-runtime") return { jsx: react.createElement, jsxs: react.createElement, Fragment: "Fragment" };
    throw new Error(`unexpected require: ${name}`);
  });
  if (typeof mod.apply === "function") {
    try { mod.apply(ctx); } catch { /* 宿主服务缺失时其余注册会失败，这里只看 turnTail */ }
  }
  const tail = registrations.find((r) => r.definition?.name === "conversation.chat.turnTail");
  assert.ok(tail, "必须注册 turnTail");
  assert.equal(tail.definition.id, "muninn-memory");
  assert.equal(tail.definition.order, 20);
  assert.equal(typeof tail.definition.inject, "function");
  assert.deepEqual(tail.definition.inject("session-x"), { sessionId: "session-x" });
  assert.equal(typeof tail.component, "function");
});

/* ------------------------------ A2 客户端契约 ------------------------------ */

test("saveTargets：三条轨的键与中文标签固定", async () => {
  const { saveTargets } = await loadTest();
  assert.deepEqual(saveTargets().map((t) => t.key), ["memory", "user", "key"]);
  assert.deepEqual(saveTargets().map((t) => t.label), ["记忆", "偏好", "项目"]);
});

test("SaveToMemoryAction：没有 messageId 不渲染；只有 messageId 也能存（sessionId 只影响预填）", async () => {
  const { SaveToMemoryAction } = await loadTest();
  assert.equal(SaveToMemoryAction({}), null);
  assert.equal(SaveToMemoryAction({ sessionId: "s1" }), null, "没有 messageId 就没东西可存");
  // catalog 对 assistant-actions 只声明 messageId；sessionId 是探针实测的。
  // 少 sessionId 时不能整块消失，否则存记忆入口会静默失效。
  const node = SaveToMemoryAction({ messageId: "m1" });
  assert.ok(node, "只有 messageId 时也要能渲染");
  assert.ok(SaveToMemoryAction({ sessionId: "s1", messageId: "m1" }), "两个都有时正常渲染");
});

test("SaveToMemoryAction：有 sessionId 时渲染一个「存记忆」按钮（默认收起）", async () => {
  const { SaveToMemoryAction } = await loadTest();
  const node = SaveToMemoryAction({ sessionId: "s1", messageId: "m1" });
  assert.ok(node, "应当渲染");
  // fakeReact 的 useState 返回初值，open=false → 只有按钮，没有浮层
  const flat = [];
  const walk = (n) => {
    if (!n || typeof n !== "object") { if (typeof n === "string") flat.push(n); return; }
    if (Array.isArray(n)) { n.forEach(walk); return; }
    walk(n.children);
  };
  walk(node);
  assert.ok(flat.includes("存记忆"), "收起态应显示「存记忆」");
  assert.ok(!flat.includes("保存"), "收起态不该有保存按钮");
});

test("一键存入注册到 conversation.chat.assistant-actions，id/order/inject 契约固定", async () => {
  const loaded = [];
  globalThis.window = { __ModuleLoader__: { load: (bundle) => loaded.push(bundle) } };
  await import(`${CLIENT_ENTRY}?save=${Date.now()}`);
  const react = fakeReact();
  const registrations = [];
  const ctx = {
    slots: {
      inject: (_name, fn) => fn(),
      register: (definition, component) => {
        registrations.push({ definition, component });
        return () => {};
      },
    },
    effect: (fn) => fn(),
    get: () => null,
  };
  const mod = loaded[0].factory((name) => {
    if (name === "react") return react;
    if (name === "react/jsx-runtime") return { jsx: react.createElement, jsxs: react.createElement, Fragment: "Fragment" };
    throw new Error(`unexpected require: ${name}`);
  });
  if (typeof mod.apply === "function") {
    try { mod.apply(ctx); } catch { /* 其余注册可能因缺服务失败，只关心本插槽 */ }
  }
  const reg = registrations.find((r) => r.definition?.name === "conversation.chat.assistant-actions");
  assert.ok(reg, "必须注册 assistant-actions");
  assert.equal(reg.definition.id, "muninn-save");
  assert.equal(reg.definition.order, 30);
  assert.deepEqual(reg.definition.inject("session-y"), { sessionId: "session-y" });
  // turnTail 与 assistant-actions 两个插槽必须同时注册，不能互相顶掉
  assert.ok(registrations.some((r) => r.definition?.name === "conversation.chat.turnTail"), "turnTail 仍在");
});
