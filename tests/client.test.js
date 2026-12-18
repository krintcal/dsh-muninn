import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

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
		useEffect: (fn) => {
			void fn;
		},
		useMemo: (fn) => fn(),
		useCallback: (fn) => fn,
		useRef: (value) => ({ current: value }),
	};
}

function requireStub(react) {
	return (name) => {
		if (name === "react") return react;
		if (name === "react/jsx-runtime") return { jsx: react.createElement, jsxs: react.createElement, Fragment: "Fragment" };
		throw new Error(`unexpected require: ${name}`);
	};
}

let cachedBundle = null;
let cachedPageSize = null;

async function loadBundle() {
	if (cachedBundle) return cachedBundle;
	const loaded = [];
	globalThis.window = { __ModuleLoader__: { load: (bundle) => loaded.push(bundle) } };
	await import(CLIENT_ENTRY);
	assert.equal(loaded.length, 1, "client bundle must call __ModuleLoader__.load once");
	cachedBundle = loaded[0];
	cachedPageSize = cachedBundle.factory(requireStub(fakeReact())).__test.PAGE_SIZE;
	return cachedBundle;
}

function fakeCtx(registrations, cleanups, extra = {}) {
	const ctx = {
		slots: {
			inject: (_name, fn) => fn(),
			register: (definition, component) => {
				registrations.push({ definition, component });
				return () => {};
			},
		},
		effect: (fn) => {
			cleanups.push(fn());
		},
		get: () => undefined,
		...extra,
	};
	return ctx;
}



function textOf(node) {
	if (node === null || node === undefined || node === false) return "";
	if (typeof node === "string" || typeof node === "number") return String(node);
	if (Array.isArray(node)) return node.map(textOf).join(" ");
	if (typeof node === "object" && Array.isArray(node.children)) return textOf(node.children);
	return "";
}

test("client bundle registers panel and per-tool rows, and cleans them up", async () => {
	const bundle = await loadBundle();
	assert.equal(bundle.id, "dsh-muninn");

	const exportsObject = bundle.factory(requireStub(fakeReact()));
	assert.equal(exportsObject.inject[0], "slots");
	assert.ok(exportsObject.inject.includes("layout"), "client must inject the layout service to open the panel");

	const registrations = [];
	const cleanups = [];
	exportsObject.apply(fakeCtx(registrations, cleanups));

	const panel = registrations.find((entry) => entry.definition.name === "sidebar.panellist");
	assert.ok(panel, "sidebar.panellist must be registered");
	assert.equal(panel.definition.id, "memory-notes");

	const main = registrations.find((entry) => entry.definition.name === "main");
	assert.ok(main, "main panel must be registered");
	assert.equal(main.definition.key, "memory-notes");

	const rows = registrations.filter((entry) => entry.definition.name === "tool.call.toolview");
	assert.deepEqual(
		rows.map((entry) => entry.definition.key).sort(),
		["memory", "skill_manage"],
	);

	const dock = registrations.find((entry) => entry.definition.name === "conversation.composer.dock");
	assert.ok(dock, "conversation.composer.dock must be registered");
	assert.equal(dock.definition.id, "memory-notes-dock");

	assert.equal(
		registrations.find((entry) => entry.definition.name === "sidebar.toggle.badge"),
		undefined,
		"sidebar.toggle.badge is a single host-owned slot and must not be registered",
	);

	assert.equal(cleanups.length, 1);
	assert.doesNotThrow(() => cleanups[0]());
});

test("输入框 dock 在命令模式下提示命令，缺省时只显示入口", async () => {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(requireStub(fakeReact()));
	const registrations = [];
	exportsObject.apply(fakeCtx(registrations, []));
	const Dock = registrations.find((entry) => entry.definition.name === "conversation.composer.dock").component;

	const commandText = textOf(Dock({ useInput: (selector) => selector({ text: "/memory pending" }) }));
	assert.match(commandText, /记忆/);
	assert.match(commandText, /命令/);

	const plainText = textOf(Dock({}));
	assert.match(plainText, /记忆/);
});

test("dock 的「打开面板」调用 layout.selectPanel，且懒解析晚到的 layout 服务", async () => {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(requireStub(fakeReact()));
	const calls = [];
	const registrations = [];
	const cleanups = [];
	exportsObject.apply(
		fakeCtx(registrations, cleanups, { layout: { selectPanel: (id) => calls.push(id) } }),
	);
	const Dock = registrations.find((entry) => entry.definition.name === "conversation.composer.dock").component;

	const row = Dock({});
	const button = row.children.find((child) => child.type === "button" && textOf(child) === "打开面板");
	assert.ok(button, "dock must render the 打开面板 button");
	button.props.onClick();
	assert.deepEqual(calls, ["memory-notes"]);
	assert.doesNotThrow(() => cleanups[0]());
});

test("memory tool row renders add, patch, running and failure states", async () => {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(requireStub(fakeReact()));
	const registrations = [];
	exportsObject.apply(fakeCtx(registrations, []));
	const MemoryRow = registrations.find(
		(entry) => entry.definition.name === "tool.call.toolview" && entry.definition.key === "memory",
	).component;

	const addRow = MemoryRow({
		block: {
			kind: "ok",
			args: { action: "add", target: "memory", content: "pnpm 只在 sync 后生效" },
			content: [{ type: "text", text: JSON.stringify({ success: true, usage: "82% — 1,800/2,200 chars" }) }],
			isError: false,
		},
	});
	const addText = textOf(addRow);
	assert.match(addText, /已记住/);
	assert.match(addText, /MEMORY/);
	assert.match(addText, /82%/);

	const patchRow = MemoryRow({
		block: {
			kind: "ok",
			args: { action: "patch", target: "memory", old_text: "old fact", content: "new fact" },
			content: [{ type: "text", text: JSON.stringify({ success: true }) }],
			isError: false,
		},
	});
	const patchText = textOf(patchRow);
	assert.match(patchText, /已更新一条记忆/);
	assert.match(patchText, /old fact → new fact/);

	const runningRow = MemoryRow({
		block: { phase: "start", args: { action: "add", target: "memory", content: "x" }, argsRaw: "{}" },
	});
	assert.match(textOf(runningRow), /正在记住一条新记忆/);

	const failedRow = MemoryRow({
		block: {
			kind: "ok",
			args: { action: "add", target: "memory", content: "x" },
			content: [
				{
					type: "text",
					text: JSON.stringify({ success: false, error: "Memory at 2,200/2,200 chars; adding this entry would exceed the limit" }),
				},
			],
			isError: false,
		},
	});
	const failedText = textOf(failedRow);
	assert.match(failedText, /记忆写入失败/);
	assert.match(failedText, /exceed the limit/);
});

test("skill tool row renders its own labels", async () => {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(requireStub(fakeReact()));
	const registrations = [];
	exportsObject.apply(fakeCtx(registrations, []));
	const SkillRow = registrations.find(
		(entry) => entry.definition.name === "tool.call.toolview" && entry.definition.key === "skill_manage",
	).component;

	const row = SkillRow({
		block: {
			kind: "ok",
			args: { action: "patch", name: "dsh-cordis-plugin" },
			content: [{ type: "text", text: JSON.stringify({ success: true, name: "dsh-cordis-plugin" }) }],
			isError: false,
		},
	});
	assert.match(textOf(row), /已更新技能/);
	assert.match(textOf(row), /dsh-cordis-plugin/);
});

/* ---------------------- Phase 1 / 4：面板的 review 与变更区块 ---------------------- */

function panelReact(values) {
	const react = fakeReact();
	let index = 0;
	react.useState = (initial) => [index < values.length ? values[index++] : initial, () => {}];
	return react;
}

function renderText(node) {
	if (node === null || node === undefined || node === false) return "";
	if (typeof node === "string" || typeof node === "number") return String(node);
	if (Array.isArray(node)) return node.map(renderText).join(" ");
	if (typeof node === "object") {
		if (typeof node.type === "function") return renderText(node.type(node.props));
		if (Array.isArray(node.children)) return renderText(node.children);
	}
	return "";
}

function panelState(overrides = {}) {
	return {
		ok: true,
		targets: {
			memory: { entries: [], used: 0, limit: 2200, percent: 0, usage: "0% — 0/2,200 chars" },
			user: { entries: [], used: 0, limit: 1375, percent: 0, usage: "0% — 0/1,375 chars" },
		},
		pending: [],
		reviews: [],
		writes: [],
		...overrides,
	};
}

function panelHookArray(state, hookValues = []) {
	const values = [
		state,
		"",
		false,
		"",
		"",
		null,
		0,
		"",
		"",
		{ status: "", results: [], error: "" },
		null,
		"",
		false,
		"history",
		cachedPageSize,
	];
	hookValues.forEach((value, index) => {
		if (12 + index < values.length) values[12 + index] = value;
	});
	return values;
}

async function renderPanel(state, hookValues = []) {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(requireStub(panelReact(panelHookArray(state, hookValues))));
	const registrations = [];
	exportsObject.apply(fakeCtx(registrations, []));
	const main = registrations.find((entry) => entry.definition.name === "main");
	assert.ok(main, "main panel must be registered");
	return renderText(main.component());
}

test("面板在 state 带 reviews 时渲染「最近 review」", async () => {
	const now = Date.now();
	const text = await renderPanel(
		panelState({
			reviews: [{ id: "r1", summary: "MEMORY +1 ~0 -0 · USER +0 ~0 -0", finished_at: now }],
		}),
		[true, "history"],
	);
	assert.match(text, /最近 review/);
	assert.match(text, /MEMORY \+1/);
	assert.match(text, /\d{2}:\d{2}/);
});

test("面板的「最近变更」：单条有撤销按钮，batch 提示不可撤销", async () => {
	const now = Date.now();
	const text = await renderPanel(
		panelState({
			writes: [
				{ ts: now, action: "add", target: "memory", before: null, after: "fresh note" },
				{ ts: now, action: "patch", target: "memory", before: "old", after: "new" },
				{ ts: now, action: "remove", target: "user", before: "gone", after: null },
				{ ts: now, action: "patch", target: "memory", before: "a", after: "b", batch: true },
			],
		}),
		[true, "history"],
	);
	assert.match(text, /最近变更/);
	assert.match(text, /fresh note/);
	assert.match(text, /撤销/);
	assert.match(text, /批量操作不可撤销/);
});

test("面板用标签页一次只展示一条轨，并显示各轨条数", async () => {
	const text = await renderPanel(panelState());
	assert.match(text, /记忆/);
	assert.match(text, /用户/);
	assert.match(text, /MEMORY · 我的工作笔记/);
	assert.doesNotMatch(text, /USER PROFILE · 用户是谁/);
});
test("面板没有 review / 变更记录时隐藏这两个区块，只留活动中心入口", async () => {
	const text = await renderPanel(panelState());
	assert.doesNotMatch(text, /最近 review/);
	assert.doesNotMatch(text, /最近变更/);
	assert.doesNotMatch(text, /导出 JSON/);
	assert.match(text, /活动中心/);
});

test("过期的 pending 在活动中心待确认页签不再渲染「批准」，只留「丢弃这条过期提案」", async () => {
	const now = Date.now();
	const text = await renderPanel(
		panelState({
			pending: [
				{
					id: "p-stale",
					created_at: now,
					target: "memory",
					action: "batch",
					operation_count: 2,
					stale: true,
					stale_reason: "条目自提案后已变：opencode 本机…",
				},
				{ id: "p-fresh", created_at: now, target: "memory", action: "patch", old_text: "old", content: "new" },
			],
		}),
		[true, "pending"],
	);
	assert.match(text, /丢弃这条过期提案/);
	assert.match(text, /条目自提案后已变/);
	const approveCount = (text.match(/批准/g) || []).length;
	// one 批准 in the section description, one on the fresh record — none on the stale one
	assert.equal(approveCount, 2, "only the fresh pending may offer 批准");
});

test("面板在 state 带 suggestions 时渲染建议区块与采纳/丢弃按钮", async () => {
	const now = Date.now();
	const text = await renderPanel(
		panelState({
			suggestions: [
				{ id: "s1", created_at: now, target: "memory", text: "pnpm only after sync" },
			],
		}),
	);
	assert.match(text, /建议/);
	assert.match(text, /memory/);
	assert.match(text, /pnpm only after sync/);
	assert.match(text, /采纳/);
	assert.match(text, /丢弃/);
});

test("面板 suggestions 为空时不渲染建议区块", async () => {
	const text = await renderPanel(panelState());
	assert.doesNotMatch(text, /采纳/);
});

/* ---------------------- 0.14.0：交互质量 P0 ---------------------- */

function expandTree(node) {
	if (node === null || node === undefined || node === false) return null;
	if (Array.isArray(node)) return node.map(expandTree).filter(Boolean);
	if (typeof node === "object" && typeof node.type === "function") return expandTree(node.type(node.props));
	if (typeof node === "object" && Array.isArray(node.children)) {
		return { ...node, children: node.children.map(expandTree).filter(Boolean) };
	}
	return node;
}

function collectNodes(node, predicate, out = []) {
	if (node === null || node === undefined || node === false) return out;
	if (Array.isArray(node)) {
		for (const child of node) collectNodes(child, predicate, out);
		return out;
	}
	if (typeof node === "object") {
		if (predicate(node)) out.push(node);
		if (Array.isArray(node.children)) for (const child of node.children) collectNodes(child, predicate, out);
	}
	return out;
}

async function renderPanelTree(state, hookValues = []) {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(requireStub(panelReact(panelHookArray(state, hookValues))));
	const registrations = [];
	exportsObject.apply(fakeCtx(registrations, []));
	const main = registrations.find((entry) => entry.definition.name === "main");
	return expandTree(main.component());
}

test("空态显示对应轨道的 hint，而不是「还没有条目」", async () => {
	const text = await renderPanel(panelState());
	assert.match(text, /记环境事实与踩坑结论/);
	assert.match(text, /pnpm 12\.x 与桌面端不匹配/);
	assert.doesNotMatch(text, /还没有条目/);
});

test("轨道标签页暴露 tablist/tab、aria-selected 与 roving tabIndex", async () => {
	const tree = await renderPanelTree(panelState());
	const tablist = collectNodes(tree, (node) => node.props && node.props.role === "tablist")[0];
	assert.ok(tablist, "tabs container must have role=tablist");
	const tabs = collectNodes(tablist, (node) => node.props && node.props.role === "tab");
	assert.equal(tabs.length, 2);
	assert.equal(tabs[0].props["aria-selected"], true);
	assert.equal(tabs[0].props.tabIndex, 0);
	assert.equal(tabs[1].props["aria-selected"], false);
	assert.equal(tabs[1].props.tabIndex, -1);
});

test("条目文本可键盘进入编辑，新增输入框有 aria-label", async () => {
	const tree = await renderPanelTree(
		panelState({
			targets: {
				memory: { entries: ["alpha"], used: 5, limit: 2200, percent: 0, usage: "0% — 5/2,200 chars" },
				user: { entries: [], used: 0, limit: 1375, percent: 0, usage: "0% — 0/1,375 chars" },
			},
		}),
	);
	const editable = collectNodes(
		tree,
		(node) => node.props && node.props.role === "button" && node.props["aria-label"] === "编辑这条记忆",
	);
	assert.ok(editable.length >= 1, "entry text must expose a keyboard-editable button");
	assert.equal(editable[0].props.tabIndex, 0);
	assert.equal(typeof editable[0].props.onKeyDown, "function");
	const addBox = collectNodes(tree, (node) => node.props && node.props["aria-label"] === "新增记忆条目")[0];
	assert.ok(addBox, "add entry textarea must have an aria-label");
	assert.equal(addBox.type, "textarea");
});

function expandUntil(node, stopName) {
	if (node === null || node === undefined || node === false) return null;
	if (Array.isArray(node)) return node.map((child) => expandUntil(child, stopName)).filter(Boolean);
	if (typeof node === "object" && typeof node.type === "function") {
		if (node.type.name === stopName) return node;
		return expandUntil(node.type(node.props), stopName);
	}
	if (typeof node === "object" && Array.isArray(node.children)) {
		return { ...node, children: node.children.map((child) => expandUntil(child, stopName)).filter(Boolean) };
	}
	return node;
}

test("条目 key 以内容为准，重复内容追加出现序号", async () => {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(
		requireStub(
			panelReact([
				panelState({
					targets: {
						memory: { entries: ["dup", "dup", "unique"], used: 9, limit: 2200, percent: 0, usage: "0% — 9/2,200 chars" },
						user: { entries: [], used: 0, limit: 1375, percent: 0, usage: "0% — 0/1,375 chars" },
					},
				}),
				"",
				false,
				"",
			]),
		),
	);
	const registrations = [];
	exportsObject.apply(fakeCtx(registrations, []));
	const main = registrations.find((entry) => entry.definition.name === "main");
	const cards = collectNodes(
		expandUntil(main.component(), "EntryCard"),
		(node) => typeof node.type === "function" && node.type.name === "EntryCard",
	);
	assert.deepEqual(
		cards.map((card) => card.props.key),
		["memory:dup", "memory:dup:1", "memory:unique"],
	);
});

test("按条目 busy：只有 key 匹配的条目被禁用，其他条目仍可编辑", async () => {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(
		requireStub(
			panelReact([
				panelState({
					targets: {
						memory: { entries: ["alpha", "beta"], used: 10, limit: 2200, percent: 0, usage: "0% — 10/2,200 chars" },
						user: { entries: [], used: 0, limit: 1375, percent: 0, usage: "0% — 0/1,375 chars" },
					},
				}),
				"",
				false,
				"memory:alpha",
			]),
		),
	);
	const registrations = [];
	exportsObject.apply(fakeCtx(registrations, []));
	const main = registrations.find((entry) => entry.definition.name === "main");
	const cards = collectNodes(
		expandUntil(main.component(), "EntryCard"),
		(node) => typeof node.type === "function" && node.type.name === "EntryCard",
	);
	const byEntry = Object.fromEntries(cards.map((card) => [card.props.entry, card.props]));
	assert.equal(byEntry.alpha.busy, true);
	assert.equal(byEntry.beta.busy, false);
});

/* ---------------------- 0.14.0：交互质量 P1 ---------------------- */

function panelHookValues(state, overrides = {}) {
	return [
		state,
		overrides.error ?? "",
		overrides.busy ?? false,
		overrides.busyKey ?? "",
		overrides.notice ?? "",
		overrides.activeTrack ?? null,
		overrides.editingCount ?? 0,
		overrides.savedKey ?? "",
		overrides.query ?? "",
		overrides.searchState ?? { status: "", results: [], error: "" },
		overrides.undoEntry ?? null,
		overrides.undoState ?? "",
	];
}

async function renderPanelElement(values) {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(requireStub(panelReact(values)));
	const registrations = [];
	exportsObject.apply(fakeCtx(registrations, []));
	const main = registrations.find((entry) => entry.definition.name === "main");
	assert.ok(main, "main panel must be registered");
	return main.component();
}

test("面板头部提供搜索框与搜索按钮，空输入时按钮禁用", async () => {
	const tree = expandTree(await renderPanelElement(panelHookValues(panelState())));
	const input = collectNodes(tree, (node) => node.type === "input")[0];
	assert.ok(input, "header must render a search input");
	assert.equal(input.props["aria-label"], "搜索记忆");
	assert.equal(input.props.placeholder, "搜索五轨记忆…");
	const button = collectNodes(tree, (node) => node.type === "button" && textOf(node) === "搜索")[0];
	assert.ok(button, "header must render a 搜索 button");
	assert.equal(button.props.disabled, true);
});

test("搜索结果显示在标签栏下方，按轨道标签 + 条目渲染并截断长条目", async () => {
	const searchState = {
		status: "done",
		results: [
			{ target: "memory", entry: "pnpm 12.x 与桌面端不匹配", score: 2 },
			{ target: "daily", entry: "d".repeat(200), score: 1 },
		],
		error: "",
	};
	const tree = expandTree(
		await renderPanelElement(panelHookValues(panelState(), { query: "pnpm", searchState })),
	);
	const text = textOf(tree);
	assert.match(text, /记忆 · pnpm 12\.x 与桌面端不匹配/);
	assert.match(text, /每日 · d{100}/);
	assert.match(text, /…/);
	assert.doesNotMatch(text, /没有匹配的条目/);
});

test("搜索无结果与请求失败分别给出空态和红字原因", async () => {
	const emptyTree = expandTree(
		await renderPanelElement(
			panelHookValues(panelState(), {
				query: "nothing",
				searchState: { status: "done", results: [], error: "" },
			}),
		),
	);
	assert.match(textOf(emptyTree), /没有匹配的条目。/);

	const errorTree = expandTree(
		await renderPanelElement(
			panelHookValues(panelState(), {
				query: "boom",
				searchState: { status: "error", results: [], error: "检索服务挂了" },
			}),
		),
	);
	assert.match(textOf(errorTree), /检索服务挂了/);
});

test("pending 用 diff 风格展示删除行与新增行，批量 ops 也逐行展示", async () => {
	const longOld = "o".repeat(350);
	const text = await renderPanel(
		panelState({
			pending: [
				{ id: "p-diff", target: "memory", action: "patch", old_text: longOld, content: "new fact" },
				{
					id: "p-batch",
					target: "memory",
					action: "batch",
					operation_count: 2,
					operations: [
						{ action: "patch", old_text: "a", content: "b" },
						{ action: "remove", old_text: "c" },
					],
				},
			],
		}),
		[true, "pending"],
	);
	assert.match(text, /− o{50}/);
	assert.match(text, /\+ new fact/);
	assert.match(text, /…/);
	assert.match(text, /· patch/);
	assert.match(text, /− a/);
	assert.match(text, /\+ b/);
	assert.match(text, /− c/);
	assert.doesNotMatch(text, /old:/);
	assert.doesNotMatch(text, /new:/);
});

test("删除成功后 TrackSection 回调 onDeleted，带轨道与原条目文本", async () => {
	const element = await renderPanelElement(
		panelHookValues(
			panelState({
				targets: {
					memory: { entries: ["alpha"], used: 5, limit: 2200, percent: 0, usage: "0% — 5/2,200 chars" },
					user: { entries: [], used: 0, limit: 1375, percent: 0, usage: "0% — 0/1,375 chars" },
				},
			}),
		),
	);
	const trackNode = collectNodes(
		element,
		(node) => typeof node.type === "function" && node.type.name === "TrackSection",
	)[0];
	assert.ok(trackNode, "TrackSection must be rendered");
	const deleted = [];
	const rendered = trackNode.type({
		...trackNode.props,
		onWrite: async () => ({ ok: true }),
		onDeleted: (payload) => deleted.push(payload),
	});
	const card = collectNodes(
		expandUntil(rendered, "EntryCard"),
		(node) => typeof node.type === "function" && node.type.name === "EntryCard",
	)[0];
	const result = await card.props.onRemove("alpha");
	assert.deepEqual(result, { ok: true });
	assert.deepEqual(deleted, [{ target: "memory", text: "alpha", position: 0 }]);
});

test("删除后底部悬浮提示「已删除 · 撤销」，撤销成功显示「已撤销」", async () => {
	const pendingTree = expandTree(
		await renderPanelElement(
			panelHookValues(panelState(), { undoEntry: { target: "memory", text: "gone" } }),
		),
	);
	const pendingText = textOf(pendingTree);
	assert.match(pendingText, /已删除/);
	assert.match(pendingText, /撤销/);
	const undoButton = collectNodes(
		pendingTree,
		(node) => node.type === "button" && textOf(node) === "撤销",
	)[0];
	assert.ok(undoButton, "toast must render a 撤销 button");

	const doneTree = expandTree(
		await renderPanelElement(panelHookValues(panelState(), { undoState: "done" })),
	);
	assert.match(textOf(doneTree), /已撤销/);
});

test("撤销失败时在 toast 里显示红字原因", async () => {
	const tree = expandTree(
		await renderPanelElement(
			panelHookValues(panelState(), {
				undoEntry: { target: "memory", text: "gone" },
				undoState: "写回失败：磁盘只读",
			}),
		),
	);
	assert.match(textOf(tree), /写回失败：磁盘只读/);
});

/* ---------------------- 0.16.0：诊断抽屉与头部统计 ---------------------- */

test("关闭态不渲染诊断抽屉，打开后渲染 dialog 与三段导航", async () => {
	const closedTree = await renderPanelTree(panelState());
	assert.equal(
		collectNodes(closedTree, (node) => node.props && node.props.role === "dialog").length,
		0,
		"closed drawer must not render a dialog node",
	);
	assert.equal(
		collectNodes(closedTree, (node) => node.props && "data-dsh-memory-notes-drawer" in node.props).length,
		0,
		"closed drawer must not render the drawer container",
	);

	const tree = await renderPanelTree(panelState(), [true, "history"]);
	const dialogs = collectNodes(tree, (node) => node.props && node.props.role === "dialog");
	assert.equal(dialogs.length, 1);
	assert.equal(dialogs[0].props["aria-label"], "活动中心");
	assert.equal(dialogs[0].props["aria-modal"], "false");
	assert.equal(dialogs[0].props.style.top, "44px");
	assert.ok(dialogs[0].props.style.borderTopLeftRadius);
	const drawer = collectNodes(tree, (node) => node.props && "data-dsh-memory-notes-drawer" in node.props)[0];
	assert.equal(drawer.children[0].props.style.top, dialogs[0].props.style.top);
	assert.ok(
		collectNodes(tree, (node) => node.props && "data-dsh-memory-notes-drawer" in node.props).length >= 1,
		"open drawer must expose the screenshot hook attribute",
	);
	const text = textOf(tree);
	for (const label of ["待确认", "变更历史", "冲突检测"]) assert.match(text, new RegExp(label));
});

test("诊断抽屉按段渲染：同步段有导出，冲突段列出冲突条目", async () => {
	const syncText = await renderPanel(panelState(), [true, "sync"]);
	assert.match(syncText, /导出 JSON/);

	const conflictText = await renderPanel(
		panelState({
			conflicts: [{ target: "memory", similarity: 0.9, a: "conflict alpha", b: "conflict beta" }],
		}),
		[true, "conflicts"],
	);
	assert.match(conflictText, /conflict alpha/);
});

test("头部统计显示总条数、待确认为红字，预算环 aria-label 逐轨明细", async () => {
	const state = panelState({
		targets: {
			memory: { entries: ["a", "b"], used: 12, limit: 2200, percent: 62, usage: "62% — 12/2,200 chars" },
			user: { entries: ["c"], used: 4, limit: 1375, percent: 4, usage: "4% — 4/1,375 chars" },
			key: { entries: [], used: 0, limit: 1375, percent: 0, usage: "0% — 0/1,375 chars" },
		},
		pending: [{ id: "p1", target: "memory", action: "add", content: "new" }],
	});
	const tree = await renderPanelTree(state);
	const text = textOf(tree);
	assert.match(text, /共 3 条/);
	assert.match(text, /待确认 1/);

	const ring = collectNodes(
		tree,
		(node) =>
			node.props &&
			typeof node.props["aria-label"] === "string" &&
			/MEMORY \d+% · USER \d+% · KEY \d+%/.test(node.props["aria-label"]),
	)[0];
	assert.ok(ring, "header must render the budget ring with per-track detail");
	assert.equal(ring.props.title, ring.props["aria-label"]);
	assert.match(ring.props["aria-label"], /MEMORY 62% · USER 4% · KEY 0%/);
});

test("建议区块留在主区，不打开抽屉也能看到采纳/丢弃", async () => {
	const text = await renderPanel(
		panelState({
			suggestions: [{ id: "s1", created_at: Date.now(), target: "memory", text: "main area suggestion" }],
		}),
	);
	assert.match(text, /main area suggestion/);
	assert.match(text, /采纳/);
	assert.match(text, /丢弃/);
});

test("诊断抽屉历史段为空时显示「暂无记录。」", async () => {
	const text = await renderPanel(panelState(), [true, "history"]);
	assert.match(text, /暂无记录。/);
});

test("诊断抽屉冲突段为空时显示「暂无冲突。」", async () => {
	const text = await renderPanel(panelState(), [true, "conflicts"]);
	assert.match(text, /暂无冲突。/);
});

/* ---------------------- 0.17.0：分页窗口与差分刷新 ---------------------- */

function manyEntriesState(count) {
	return panelState({
		targets: {
			memory: {
				entries: Array.from({ length: count }, (_, i) => `entry ${i}`),
				used: 0,
				limit: 2200,
				percent: 0,
				usage: `0% — 0/2,200 chars`,
			},
			user: { entries: [], used: 0, limit: 1375, percent: 0, usage: "0% — 0/1,375 chars" },
		},
	});
}

test("超过 30 条只渲染 30 张卡片 + 显示更多", async () => {
	const text = await renderPanel(manyEntriesState(65));
	assert.equal((text.match(/编辑/g) || []).length, 30);
	assert.match(text, /显示更多（还有 35 条）/);
});

test("显示更多后渲染到 60 条", async () => {
	const text = await renderPanel(manyEntriesState(65), [false, "history", 60]);
	assert.equal((text.match(/编辑/g) || []).length, 60);
	assert.match(text, /显示更多（还有 5 条）/);
});

test("差分刷新判等", async () => {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(requireStub(fakeReact()));
	assert.equal(exportsObject.__test.PAGE_SIZE, 30);
	assert.equal(exportsObject.__test.sameState({ a: 1 }, { a: 1 }), true);
	assert.equal(exportsObject.__test.sameState({ a: 1 }, { a: 2 }), false);
});

/* --------------------------- 0.25.0：技能主视图 --------------------------- */

test("顶栏导航包含五一级页签与记忆子视图", async () => {
	const text = await renderPanel(panelState());
	assert.match(text, /图谱/);
	assert.match(text, /条目/);
	assert.match(text, /SOUL/);
	assert.match(text, /技能/);
	assert.match(text, /连接/);
	assert.match(text, /心跳/);
	assert.match(text, /设置/);
});

test("SkillsView 渲染目录总数、截断描述、状态标签与操作按钮", async () => {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(requireStub(fakeReact()));
	const { SkillsView, clipSkillDesc, formatRelativeTime } = exportsObject.__test;

	const longDesc = "这是一段明显超过六十个字符长度的技能描述文本，用于专门验证前端自动截断功能并在鼠标悬停时通过 title 属性完整展示全部说明内容是否完全正常生效";
	assert.equal(clipSkillDesc(longDesc, 60).length, 61);
	assert.equal(formatRelativeTime("2026-12-06T03:00:00Z", Date.parse("2026-12-06T03:05:00Z")), "5 分钟前");
	assert.equal(formatRelativeTime(""), "暂无活动");

	const tree = SkillsView({
		initialData: {
			ok: true,
			dir: "C:\\Users\\demo\\.agents\\skills",
			count: 2,
			skills: [
				{
					name: "alpha-skill",
					description: longDesc,
					state: "active",
					pinned: true,
					use_count: 4,
					patch_count: 1,
					last_activity: new Date().toISOString(),
				},
				{
					name: "old-skill",
					description: "旧技能说明",
					state: "archived",
					pinned: false,
					use_count: 0,
					patch_count: 0,
					last_activity: "",
				},
			],
		},
	});
	const out = textOf(tree);
	assert.match(out, /2 个技能 · C:\\Users\\demo\\\.agents\\skills/);
	assert.match(out, /alpha-skill/);
	assert.match(out, /取消固定/);
	assert.match(out, /用了 4 次 · 改过 1 次/);
	assert.match(out, /old-skill/);
	assert.match(out, /从 Hermes 导入/);
	assert.match(out, /自动巡检设置/);
});

test("SettingsView 渲染热配置表单且不含导入 Hermes / Claude Code 按钮", async () => {
	const bundle = await loadBundle();
	const exportsObject = bundle.factory(requireStub(fakeReact()));
	const { SettingsView } = exportsObject.__test;
	const tree = SettingsView({
		initialSettings: {
			memoryCharLimit: 4000,
			userCharLimit: 2400,
			keyCharLimit: 4000,
			entryCharLimit: 650,
			budgetGatePercent: 85,
			approvalMode: "ask",
			autoPrefetch: true,
			autoExtract: true,
			prefetchMaxFacts: 5,
			prefetchMaxSessions: 2,
			prefetchMaxChars: 1200,
			decayHalfLifeDays: 30,
			strictReadBeforeWrite: true,
			curatorEnabled: true,
			curatorPaused: false,
			curatorIntervalHours: 168,
			curatorStaleAfterDays: 14,
			curatorArchiveAfterDays: 30,
			soulEnabled: true,
			soulSkipSubagent: true,
		},
	});
	const out = textOf(tree);
	assert.match(out, /记忆与配额/);
	assert.match(out, /自主整理与沉淀/);
	assert.match(out, /高级与维护/);
	assert.match(out, /记忆配额与注入预算/);
	assert.match(out, /召回与时效衰减/);
	assert.doesNotMatch(out, /最近 review/);
	const ruminateTree = SettingsView({ initialSettings: { ruminateEnabled: true, skillNudgeEnabled: true }, initialTab: "ruminate" });
	assert.match(textOf(ruminateTree), /技能自主沉淀提醒/);
	const personaTree = SettingsView({ initialSettings: { soulEnabled: true, soulSkipSubagent: true }, initialTab: "persona" });
	assert.match(textOf(personaTree), /SOUL 注入与写入安全/);
	const syncTree = SettingsView({ initialSettings: { memoryCharLimit: 4000 }, initialTab: "sync" });
	const findSync = (node) => {
		if (!node || typeof node !== "object") return null;
		if (typeof node.type === "function" && node.type.name === "SyncSection") return node;
		if (Array.isArray(node.children)) {
			for (const c of node.children) {
				const hit = findSync(c);
				if (hit) return hit;
			}
		}
		return null;
	};
	const syncEl = findSync(syncTree);
	assert.ok(syncEl, "SettingsView 同步页签应包含精简版 SyncSection");
	const syncText = textOf(syncEl.type(syncEl.props));
	assert.match(syncText, /导出 JSON/);
	assert.match(syncText, /合并导入/);
	assert.doesNotMatch(syncText, /导入 Hermes/);
	assert.doesNotMatch(syncText, /导入 Claude Code/);
});

test("smartTitle 提取主题与副标题，runBidirectionalTreeLayout 双向水平排布零重叠", async () => {
	const bundle = await loadBundle();
	const { smartTitle, runBidirectionalTreeLayout } = bundle.factory(requireStub(fakeReact())).__test;

	const t1 = smartTitle("**称呼**：叫**博士**（更亲昵时「预言家」）");
	assert.equal(t1.topic, "称呼");
	assert.match(t1.sub, /^叫博士/);

	const nodes = [
		{ id: "soul:core", target: "soul", label: "SOUL", entry: "SOUL" },
		{ id: "m1", target: "memory", label: "m1", entry: "称呼：叫博士" },
		{ id: "m2", target: "memory", label: "m2", entry: "城市：南宁" },
		{ id: "u1", target: "user", label: "u1", entry: "偏好简短回复" },
		...Array.from({ length: 10 }, (_, i) => ({ id: `k${i}`, target: "key", label: `k${i}`, entry: `关键规则 ${i}：详情` })),
		...Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, target: "project", label: `p${i}`, entry: `项目日志 ${i}` })),
	];
	const layout = runBidirectionalTreeLayout(nodes, [], "", { project: false, daily: false }, {});
	const soul = layout.simNodes.find((n) => n.isSoul);
	assert.equal(soul.x, 0);
	assert.equal(soul.y, 0);
	// 项目日志默认折叠：可见叶子应只有 2 + 1 + 10 = 13 条
	assert.equal(layout.visibleLeafCount, 13);
	assert.deepEqual(layout.collapsedTracks, ["项目日志"]);

	// 左右两侧都有枢纽
	const hubs = layout.simNodes.filter((n) => n.isHub);
	assert.ok(hubs.some((h) => h.side === -1), "左侧应有轨道枢纽");
	assert.ok(hubs.some((h) => h.side === 1), "右侧应有轨道枢纽");

	// 任意两片叶子矩形严格不重叠
	const leaves = layout.simNodes.filter((n) => !n.isSoul && !n.isHub);
	for (let i = 0; i < leaves.length; i += 1) {
		for (let j = i + 1; j < leaves.length; j += 1) {
			const a = leaves[i];
			const b = leaves[j];
			const overlapX = Math.abs(a.x - b.x) < (a.w + b.w) / 2;
			const overlapY = Math.abs(a.y - b.y) < (a.h + b.h) / 2;
			assert.equal(overlapX && overlapY, false, `叶子 ${a.id} 与 ${b.id} 不应重叠`);
		}
	}
});

test("Gateway keeps Telegram credentials separate from WeChat and shared edits", async () => {
	const bundle = await loadBundle();
	const config = { enabled: true, mirrorDesktopReplies: true, debounceSecs: 6 };
	const gw = {
		config,
		weixin: { pendingOutboxCount: 2 },
		platforms: [
			{ id: "weixin", label: "微信" },
			{ id: "telegram", label: "Telegram", enabled: false, allowedUserIds: ["123"] },
		],
	};
	const state = [gw, "telegram", {}, {}, { debounceSecs: 8 }, false];
	const react = fakeReact();
	let index;
	react.useState = (initial) => {
		const i = index++;
		if (state[i] === undefined) state[i] = initial;
		return [state[i], (v) => { state[i] = typeof v === "function" ? v(state[i]) : v; }];
	};
	const { GatewayView } = bundle.factory(requireStub(react)).__test;
	const render = () => {
		index = 0;
		return GatewayView();
	};
	const tg = render();
	const control = (tree, label) => collectNodes(tree, (n) => n.props.label === label)[0];
	assert.equal(control(tg, "Telegram 消息通道").props.checked, false);
	assert.equal(control(tg, "微信消息通道"), undefined);
	assert.equal(control(tg, "桌面端对话同步推微信"), undefined);
	assert.equal(collectNodes(tg, (n) => n.props.value === "123").length, 1);
	control(tg, "Telegram 消息通道").props.onChange(true);
	assert.equal(collectNodes(render(), (n) => n.props.saveLabel === "保存并连接")[0].props.count, 1);
	state[1] = "weixin";
	const wx = render();
	assert.equal(control(wx, "桌面端对话同步推微信").props.checked, true);
	assert.match(textOf(wx), /待补发队列/);
	assert.equal(collectNodes(wx, (n) => n.props.dataAttr === "data-gateway-sticky-bar")[0].props.count, 1);
	state[1] = "telegram";
	assert.equal(control(render(), "Telegram 消息通道").props.checked, true);
});

test("定时脚本保留秒数和原始参数，收起步骤后仍保存多步配置", async () => {
	const { SchedulesView, collapseScheduleSteps, draftFromJob, scheduleTimeout, schedulePayload } = (await loadBundle()).factory(requireStub(fakeReact())).__test;
	const steps = [
		{ command: "node", args: ["", "a\nb"], cwd: "", timeoutSeconds: 73 },
		{ command: "next", args: [], cwd: "", timeoutSeconds: 45 },
	];
	const trigger = { kind: "once", at: "2027-01-02T03:04:56.789Z" };
	const d = draftFromJob({ id: "a", name: "备份", steps, trigger });
	assert.deepEqual(schedulePayload(d).trigger, trigger);
	assert.deepEqual(schedulePayload(d).steps, steps);
	const changed = scheduleTimeout({ ...d, isNew: true, scriptPath: "old.js" }, "2.5");
	const simple = { ...changed, initialStep: d.steps[0], steps: [changed.steps[0]] };
	assert.equal(collapseScheduleSteps(simple).steps.length, 0);
	assert.equal(schedulePayload(collapseScheduleSteps(simple)).timeoutSeconds, 150);
	const edited = { ...simple, steps: [{ ...simple.steps[0], argsText: "custom" }] };
	assert.deepEqual(schedulePayload(collapseScheduleSteps(edited)).steps[0].args, ["custom"]);
	assert.deepEqual(schedulePayload(collapseScheduleSteps(changed)).steps, [{ ...steps[0], timeoutSeconds: 150 }, steps[1]]);
	assert.match(JSON.stringify(SchedulesView({ initialData: { jobs: [] } })), /助手帮你写脚本/);
});
