window.__ModuleLoader__.load({
	id: "dsh-memory-notes",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		const h = react.createElement;

		/* ------------------------------ Design tokens ------------------------------ */
		// 颜色走 DSH 主题变量（--dsw-alias-*，light/dark 由主题包切换），
		// 第二参数是脱离宿主（单测/离线渲染）时的 fallback。
		const T = {
			font: { xs: "11px", sm: "12px", md: "13px", lg: "14px", xl: "15px", display: "20px" },
			serif: "Georgia, 'Songti SC', 'Noto Serif SC', 'Times New Roman', serif",
			radius: { xs: "4px", sm: "6px", md: "8px", lg: "12px", pill: "999px" },
			space: { 0: "0px", 1: "2px", 2: "4px", 3: "6px", 4: "8px", 5: "10px", 6: "12px", 7: "14px", 8: "16px", 9: "18px", 10: "20px", 12: "24px", 14: "28px", 28: "56px" },
			color: {
				text: "var(--dsw-alias-label-primary, #1f2328)",
				textSecondary: "var(--dsw-alias-label-secondary, #4a5058)",
				textTertiary: "var(--dsw-alias-label-tertiary, #6b7280)",
				textDimmed: "var(--dsw-alias-label-dimmed, #6b7280)",
				textCaption: "var(--dsw-alias-label-caption, #6b7280)",
				bgBase: "var(--dsw-alias-bg-base, #ffffff)",
				bgLayer1: "var(--dsw-alias-bg-layer-1, #f7f7f8)",
				bgLayer2: "var(--dsw-alias-bg-layer-2, #f2f2f4)",
				hoverSubtle: "var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,0.06))",
				fillQuiet: "var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.16))",
				fill: "var(--dsw-alias-bg-skeleton, rgba(127,127,127,0.20))",
				fillStrong: "var(--dsw-alias-interactive-bg-active, rgba(127,127,127,0.25))",
				danger: "var(--dsw-alias-state-error-primary, #b3261e)",
				dangerBg: "var(--dsw-alias-interactive-bg-hover-danger, rgba(179,38,30,0.12))",
				success: "var(--dsw-alias-state-success-primary, #2e7d32)",
				successBg: "var(--dsw-alias-state-success-tertiary, rgba(46,125,50,0.14))",
				warn: "var(--dsw-alias-state-warn-primary, #d9a441)",
				brand: "var(--dsw-alias-brand-primary, #b3261e)",
				link: "var(--dsw-alias-link, #6b7280)",
				toastBg: "var(--dsw-alias-toast-bg, rgba(32,32,32,0.94))",
				toastLabel: "var(--dsw-alias-toast-label, #ffffff)",
				mask: "var(--dsw-alias-bg-mask, rgba(0,0,0,0.35))",
				dangerOnDark: "#ffb4ab",

			},
			border: {
				subtle: "var(--dsw-alias-border-l1, rgba(127,127,127,0.22))",  // 细线：分隔、卡片
				base: "var(--dsw-alias-border-l2, rgba(127,127,127,0.32))",
				strong: "var(--dsw-alias-border-l3, rgba(127,127,127,0.45))",
				stronger: "var(--dsw-alias-border-l4, rgba(127,127,127,0.70))",
				danger: "var(--dsw-alias-state-error-primary, #b3261e)",
				onDark: "rgba(255,255,255,0.55)",
			},
			shadow: {
				pop: "0 6px 24px var(--dsw-alias-bg-mask-drop, rgba(28,25,23,0.14))",
				glow: "0 6px 20px rgba(217,119,87,0.14)",
				card: "0 1px 2px rgba(28,25,23,0.04), 0 4px 14px rgba(28,25,23,0.04)",
				cardHover: "0 4px 18px rgba(28,25,23,0.09)",
			},
			line: { tight: 1.45, base: 1.55, loose: 1.68, relaxed: 1.65, pixel: "18px" },
			// Claude Desktop 暖纸编辑色板（对齐 dsh-claude-style #d97757 陶土橙）
			palette: {
				accent: "#d97757",
				accentSoft: "rgba(217,119,87,0.12)",
				accentHover: "#c46546",
				soul: "#d97757",
				soulSoft: "rgba(217,119,87,0.10)",
				memory: "#d97757",
				memorySoft: "rgba(217,119,87,0.12)",
				user: "#5d8a6e",
				userSoft: "rgba(93,138,110,0.12)",
				key: "#527296",
				keySoft: "rgba(82,114,150,0.12)",
				project: "#c88a36",
				projectSoft: "rgba(200,138,54,0.12)",
				daily: "#846e96",
				dailySoft: "rgba(132,110,150,0.12)",
			},
			fx: {
				cardShadow: "0 1px 2px rgba(28,25,23,0.04), 0 4px 14px rgba(28,25,23,0.03)",
				barWarm: "linear-gradient(90deg, #d97757, #e09c6d)",
			},
			// 活态思维脉络画布 Token（暖纸淡彩水彩晕染 + 突触光流）
			mindmap: {
				dot: "rgba(120,113,108,0.18)",
				edge: "rgba(130,120,110,0.22)",
				edgeStrong: "rgba(120,108,96,0.42)",
				edgeSemantic: "rgba(217,119,87,0.85)",
				pulse: "#d97757",
				pulseCore: "#fff7ed",
				glass: "var(--dsw-alias-bg-base, rgba(255,255,255,0.92))",
				accentBorder: "rgba(217,119,87,0.45)",
				paperBg: "#faf9f5",
				paperBgDark: "#242320",
				labelText: "#2c2825",
				labelMuted: "#6e6862",
				labelTextDark: "#f3efe8",
				labelMutedDark: "#a8a29c",
				labelPill: "rgba(255,253,249,0.92)",
				labelPillDark: "rgba(38,36,33,0.92)",
				auraSoul: "rgba(217,119,87,0.14)",
				auraMemory: "rgba(217,119,87,0.09)",
				auraUser: "rgba(93,138,110,0.09)",
				auraKey: "rgba(82,114,150,0.09)",
				auraProject: "rgba(200,138,54,0.09)",
				auraDaily: "rgba(132,110,150,0.09)",
			},
		};
		const PAGE_SIZE = 30;

		/* ------------------------------ API client ------------------------------ */

		// 文档相对路径（无前导斜杠）：GUI 用 <base href="./">，根绝对路径会逃出
		// 子路径部署（/dsh/dsh/ 之类）。
		const API = {
			state: "api/dsh-memory-notes/state",
			write: "api/dsh-memory-notes/write",
			pending: "api/dsh-memory-notes/pending",
			suggestions: "api/dsh-memory-notes/suggestions",
			sync: "api/dsh-memory-notes/sync",
			search: "api/dsh-memory-notes/search",
			pin: "api/dsh-memory-notes/pin",
			import: "api/dsh-memory-notes/import",
			graph: "api/dsh-memory-notes/graph",
			soul: "api/dsh-memory-notes/soul",
			engine: "api/dsh-memory-notes/engine",
		};

		async function fetchJson(url, body) {
			const init =
				body === undefined
					? { headers: { accept: "application/json" } }
					: {
							method: "POST",
							headers: { "content-type": "application/json", accept: "application/json" },
							body: JSON.stringify(body),
						};
			const response = await fetch(url, init);
			let data = null;
			try {
				data = await response.json();
			} catch {
				data = null;
			}
			if (!response.ok) {
				throw new Error((data && data.error) || `HTTP ${response.status}`);
			}
			return data ?? {};
		}

		/* --------------------------------- styles ------------------------------- */

		const card = {
			border: `1px solid ${T.border.base}`,
			borderRadius: T.radius.lg,
			padding: `${T.space[7]} ${T.space[8]}`,
			marginBottom: T.space[7],
			background: "transparent",
		};
		const row = { display: "flex", alignItems: "center", gap: T.space[5] };
		const muted = { opacity: 0.66, fontSize: T.font.sm };
		const smallBtn = {
			font: "inherit",
			fontSize: T.font.sm,
			padding: `${T.space[2]} ${T.space[5]}`,
			borderRadius: T.radius.md,
			border: `1px solid ${T.border.strong}`,
			background: "transparent",
			color: "inherit",
			cursor: "pointer",
		};
		const primaryBtn = {
			...smallBtn,
			border: "none",
			background: T.palette.accent,
			color: T.color.toastLabel,
			fontWeight: 500,
		};
		const dangerBtn = { ...smallBtn, border: `1px solid ${T.border.danger}`, color: T.color.danger };
		const focusShadow = `0 0 0 2px ${T.border.stronger}`;
		function withFocus(props) {
			const base = props || {};
			return {
				...base,
				onFocus: (event) => {
					const node = event && event.currentTarget;
					// 仅在键盘聚焦（:focus-visible）时显示柔和焦点环，鼠标点击绝不弹出丑黑框
					const showRing = !node || typeof node.matches !== "function" || node.matches(":focus-visible");
					if (node && node.style && showRing) {
						node.style.boxShadow = focusShadow;
						node.style.outline = "none";
					}
					if (typeof base.onFocus === "function") base.onFocus(event);
				},
				onBlur: (event) => {
					const node = event && event.currentTarget;
					if (node && node.style) {
						node.style.boxShadow = "";
						node.style.outline = "";
					}
					if (typeof base.onBlur === "function") base.onBlur(event);
				},
			};
		}
		const textarea = {
			width: "100%",
			boxSizing: "border-box",
			minHeight: "52px",
			resize: "vertical",
			font: "inherit",
			fontSize: T.font.md,
			lineHeight: T.line.tight,
			color: "inherit",
			background: "transparent",
			border: `1px solid ${T.border.base}`,
			borderRadius: T.radius.md,
			padding: `${T.space[4]} ${T.space[5]}`,
			outline: "none",
		};
		const barTrack = {
			height: "5px",
			borderRadius: T.radius.pill,
			background: T.color.fillStrong,
			overflow: "hidden",
			flex: "1 1 auto",
		};
		const trackColor = (target) => T.palette[target] || T.palette.memory;
		const barFill = (percent) => ({
			height: "100%",
			width: `${Math.max(0, Math.min(100, percent))}%`,
			borderRadius: T.radius.pill,
			background: percent >= 90 ? T.color.danger : percent >= 75 ? T.color.warn : T.fx.barWarm,
			transition: "width 240ms ease",
		});

		const SCOPED_STYLE_ID = "dsh-memory-notes-scoped-css";
		function injectScopedStyles() {
			if (typeof document === "undefined" || !document.head) return () => {};
			if (document.getElementById(SCOPED_STYLE_ID)) return () => {};
			const style = document.createElement("style");
			style.id = SCOPED_STYLE_ID;
			style.textContent = `
[data-dsh-memory-notes-view] button {
  transition: background-color 160ms cubic-bezier(0.2,0,0,1), border-color 160ms cubic-bezier(0.2,0,0,1), color 160ms ease, opacity 160ms ease, transform 120ms ease;
}
[data-dsh-memory-notes-view] button:active:not(:disabled) {
  transform: scale(0.98);
}
[data-dsh-memory-notes-view] .dmn-ghost:hover:not(:disabled) {
  opacity: 1 !important;
  background: ${T.color.hoverSubtle} !important;
}
[data-dsh-memory-notes-view] .dmn-primary:hover:not(:disabled) {
  background: ${T.palette.accentHover} !important;
}
[data-dsh-memory-notes-view] .dmn-entry {
  transition: background-color 160ms ease;
}
[data-dsh-memory-notes-view] .dmn-entry:hover {
  background: ${T.color.hoverSubtle} !important;
}
[data-dsh-memory-notes-view] .dmn-entry-actions {
  opacity: 0;
  transition: opacity 160ms ease;
}
[data-dsh-memory-notes-view] .dmn-entry:hover .dmn-entry-actions,
[data-dsh-memory-notes-view] .dmn-entry:focus-within .dmn-entry-actions {
  opacity: 1;
}
[data-dsh-memory-notes-view] .dmn-tab:hover {
  color: ${T.color.text} !important;
  background: ${T.color.hoverSubtle} !important;
}
[data-dsh-memory-notes-view] .dmn-mm-card {
  transition: box-shadow 160ms ease, border-color 160ms ease, transform 160ms ease, opacity 180ms ease;
}
[data-dsh-memory-notes-view] .dmn-mm-card:hover {
  box-shadow: ${T.shadow.cardHover} !important;
  border-color: ${T.mindmap.accentBorder} !important;
  transform: translateY(-1px);
}
[data-dsh-memory-notes-view] .dmn-mm-hub:hover {
  border-color: ${T.border.strong} !important;
}
[data-dsh-memory-notes-view] .dmn-search-wrap:focus-within {
  border-color: ${T.palette.accent} !important;
}
[data-dsh-memory-notes-view] .dmn-plain-input:focus,
[data-dsh-memory-notes-view] .dmn-plain-input:focus-visible {
  outline: none !important;
  box-shadow: none !important;
}
[data-dsh-memory-notes-view] .dmn-fade {
  animation: dmnFadeIn 180ms cubic-bezier(0.2,0,0,1);
}
@keyframes dmnFadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
[data-dsh-memory-notes-view]::-webkit-scrollbar {
  width: 6px;
}
[data-dsh-memory-notes-view]::-webkit-scrollbar-thumb {
  background: ${T.border.subtle};
  border-radius: 999px;
}
`;
			document.head.appendChild(style);
			return () => {
				try {
					style.remove();
				} catch {
					/* ignore */
				}
			};
		}

		const panel = {
			padding: `${T.space[10]} ${T.space[12]} ${T.space[28]}`,
			maxWidth: "980px",
			margin: "0 auto",
			width: "100%",
			boxSizing: "border-box",
			height: "100%",
			overflow: "auto",
		};
		function sameState(a, b) {
			return JSON.stringify(a) === JSON.stringify(b);
		}
		const title = { fontFamily: T.serif, fontSize: T.font.display, fontWeight: 600, letterSpacing: "-0.01em" };
		const note = { fontSize: T.font.sm, opacity: 0.55, margin: `${T.space[3]} 0 ${T.space[7]}` };
		const tabBar = {
			display: "inline-flex",
			flexWrap: "wrap",
			alignItems: "center",
			gap: T.space[5],
			padding: T.space[0],
			background: "transparent",
			marginBottom: T.space[0],
		};
		const tabBase = {
			font: "inherit",
			fontSize: T.font.sm,
			padding: `${T.space[2]} ${T.space[1]}`,
			border: "none",
			borderBottom: "2px solid transparent",
			borderRadius: T.radius.xs,
			background: "transparent",
			color: T.color.textTertiary,
			cursor: "pointer",
			outline: "none",
		};
		const tabActive = {
			...tabBase,
			color: T.color.text,
			borderBottom: `2px solid ${T.palette.accent}`,
			fontWeight: 600,
		};
		const tabCount = {
			marginLeft: T.space[2],
			padding: `0 ${T.space[2]}`,
			borderRadius: T.radius.pill,
			background: T.color.fillQuiet,
			fontSize: T.font.xs,
			opacity: 0.78,
		};
		const thinTrack = { height: "4px", borderRadius: T.radius.pill, background: T.color.fill, overflow: "hidden", flex: "1 1 auto" };
		const entryRow = {
			display: "flex",
			alignItems: "flex-start",
			gap: T.space[4],
			padding: `${T.space[5]} ${T.space[3]}`,
			borderBottom: `1px solid ${T.border.subtle}`,
			background: "transparent",
			width: "100%",
			boxSizing: "border-box",
		};
		const entryText = { flex: "1 1 auto", minWidth: 0, fontSize: T.font.lg, lineHeight: T.line.loose, whiteSpace: "pre-wrap", wordBreak: "break-word", maxHeight: "48px", overflow: "hidden", cursor: "pointer" };
		const ghostBtn = { display: "inline-flex", alignItems: "center", gap: T.space[1], font: "inherit", fontSize: T.font.xs, padding: `${T.space[1]} ${T.space[3]}`, border: "none", borderRadius: T.radius.sm, background: "transparent", color: "inherit", opacity: 0.62, cursor: "pointer" };
		const pillChip = {
			display: "inline-flex",
			alignItems: "center",
			gap: T.space[2],
			padding: `${T.space[1]} ${T.space[4]}`,
			borderRadius: T.radius.pill,
			border: `1px solid ${T.border.subtle}`,
			background: T.color.bgLayer1,
			fontSize: T.font.xs,
			lineHeight: T.line.tight,
			color: "inherit",
		};
		const trackBadge = {
			display: "inline-flex",
			alignItems: "center",
			padding: `0 ${T.space[3]}`,
			borderRadius: T.radius.pill,
			background: T.color.fillQuiet,
			fontSize: T.font.xs,
			fontWeight: 600,
			letterSpacing: "0.02em",
			opacity: 0.85,
		};
		const statGroup = { display: "flex", alignItems: "center", flexWrap: "wrap", gap: T.space[5] };
		const statText = { fontSize: T.font.sm, opacity: 0.66 };
		const statBadge = {
			display: "inline-block",
			minWidth: T.space[4],
			marginLeft: T.space[2],
			padding: `0 ${T.space[2]}`,
			borderRadius: T.radius.pill,
			background: T.color.fillQuiet,
			fontSize: T.font.xs,
			lineHeight: T.line.pixel,
			textAlign: "center",
		};
		const ringColor = (percent) => (percent >= 90 ? T.color.danger : percent >= 75 ? T.color.warn : T.color.success);
		const budgetRing = (percent) => {
			const clamped = Math.max(0, Math.min(100, percent));
			return {
				display: "inline-flex",
				alignItems: "center",
				justifyContent: "center",
				width: T.space[8],
				height: T.space[8],
				borderRadius: T.radius.pill,
				background: `conic-gradient(${ringColor(clamped)} ${clamped}%, ${T.color.fill} 0)`,
				flex: "0 0 auto",
			};
		};
		const budgetRingHole = { width: T.space[6], height: T.space[6], borderRadius: T.radius.pill, background: T.color.bgBase };
		const drawerMask = { position: "fixed", inset: 0, background: T.color.mask, zIndex: 39 };
		const drawerPanel = {
			position: "fixed",
			top: 0,
			right: 0,
			bottom: 0,
			width: "min(420px, 92vw)",
			boxSizing: "border-box",
			background: T.color.bgBase,
			borderLeft: `1px solid ${T.border.subtle}`,
			boxShadow: T.shadow.pop,
			overflow: "auto",
			padding: T.space[9],
			zIndex: 40,
		};
		const drawerHeader = { ...row, justifyContent: "space-between", marginBottom: T.space[7] };
		const drawerNav = { ...tabBar, marginBottom: T.space[7] };
		const drawerEmpty = { ...muted, marginTop: T.space[5] };

		const TRACK_META = [
			{
				key: "memory",
				label: "记忆",
				title: "MEMORY · 我的工作笔记",
				hint: "记环境事实与踩坑结论，例：『pnpm 12.x 与桌面端不匹配，要用运行时自带的 11.28.5』",
			},
			{
				key: "user",
				label: "用户",
				title: "USER PROFILE · 用户是谁",
				hint: "记用户偏好，例：『回答尽量简短』",
			},
			{
				key: "key",
				label: "关键",
				title: "KEY · 当前项目/分支要点",
				hint: "记当前项目/分支的关键决策，例：『这个分支先不升级 cordis，等宿主发版』",
			},
			{
				key: "project",
				label: "项目日志",
				title: "PROJECT · 项目日志",
				hint: "每回合一行进展（不注入上下文，靠 memory action:'search' 查），例：『0.14.0 面板交互 P0 完成』",
			},
			{
				key: "daily",
				label: "每日",
				title: "DAILY · 每日日志",
				hint: "当天小结（同上），例：『今天修完按条目 busy 与编辑期暂停轮询』",
			},
		];
		const flatSection = { marginBottom: T.space[8] };
		const itemBox = { padding: `${T.space[4]} ${T.space[5]}`, borderRadius: T.radius.md, marginBottom: T.space[4], background: T.color.hoverSubtle };
		const diffLine = (kind) => ({
			...muted,
			whiteSpace: "pre-wrap",
			wordBreak: "break-word",
			padding: `${T.space[1]} ${T.space[3]}`,
			marginTop: T.space[1],
			borderRadius: T.radius.xs,
			background: kind === "remove" ? T.color.dangerBg : T.color.successBg,
			color: kind === "remove" ? T.color.danger : T.color.success,
		});
		const searchInput = {
			font: "inherit",
			fontSize: T.font.sm,
			padding: `${T.space[2]} ${T.space[4]}`,
			minWidth: "160px",
			borderRadius: T.radius.md,
			border: `1px solid ${T.border.strong}`,
			background: "transparent",
			color: "inherit",
			cursor: "text",
		};
		const searchResultRow = {
			display: "block",
			width: "100%",
			boxSizing: "border-box",
			textAlign: "left",
			font: "inherit",
			fontSize: T.font.md,
			lineHeight: T.line.base,
			padding: `${T.space[3]} ${T.space[4]}`,
			border: "none",
			borderBottom: `1px solid ${T.border.subtle}`,
			background: "transparent",
			color: "inherit",
			cursor: "pointer",
			whiteSpace: "pre-wrap",
			wordBreak: "break-word",
		};
		const toastBox = {
			position: "fixed",
			left: "50%",
			bottom: "24px",
			transform: "translateX(-50%)",
			display: "flex",
			alignItems: "center",
			gap: T.space[5],
			padding: `${T.space[4]} ${T.space[7]}`,
			borderRadius: T.radius.lg,
			border: `1px solid ${T.border.strong}`,
			background: T.color.toastBg,
			color: T.color.toastLabel,
			fontSize: T.font.md,
			boxShadow: T.shadow.pop,
			zIndex: 60,
		};
		const toastBtn = { ...smallBtn, color: "inherit", border: `1px solid ${T.border.onDark}`, padding: `${T.space[1]} ${T.space[4]}` };

		function clipRaw(value, max) {
			if (typeof value !== "string") return "";
			return value.length > max ? `${value.slice(0, max)}…` : value;
		}

		function diffRows(oldText, newText, keyPrefix) {
			const nodes = [];
			if (typeof oldText === "string" && oldText !== "") {
				nodes.push(h("div", { key: `${keyPrefix}:del`, style: diffLine("remove") }, `− ${clipRaw(oldText, 240)}`));
			}
			if (typeof newText === "string" && newText !== "") {
				nodes.push(h("div", { key: `${keyPrefix}:add`, style: diffLine("add") }, `+ ${clipRaw(newText, 240)}`));
			}
			return nodes;
		}

		function trackLabel(key) {
			if (key === "soul") return "SOUL";
			if (key === "sessions") return "历史会话";
			const meta = TRACK_META.find((item) => item.key === key);
			return meta ? meta.label : key;
		}

		function formatClock(value) {
			const date = value instanceof Date ? value : new Date(value);
			if (Number.isNaN(date.getTime())) return "";
			return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
		}

		/* ----------------------------- Hermes-style SVG icons ---------------------------- */

		function svgIcon(size, extraProps, children) {
			return h(
				"svg",
				{
					viewBox: "0 0 16 16",
					width: size,
					height: size,
					fill: "none",
					stroke: "currentColor",
					strokeWidth: "1.4",
					strokeLinecap: "round",
					strokeLinejoin: "round",
					"aria-hidden": "true",
					style: { display: "inline-block", flex: "0 0 auto", verticalAlign: "middle" },
					...extraProps,
				},
				children,
			);
		}

		function BrainIcon({ size = 15, ...rest } = {}) {
			return svgIcon(size, rest, [
				h("path", { key: "m", d: "M8 3.2V13" }),
				h("path", {
					key: "l",
					d: "M8 4.2C7.4 2.8 5.6 2.5 4.5 3.4C3.5 4.2 3.4 5.5 3.8 6.3C2.7 6.8 2.2 8.2 2.8 9.4C3.2 10.2 3.9 10.6 4.4 10.7C4.2 11.9 5.2 13 6.5 13C7.2 13 7.7 12.7 8 12.2",
				}),
				h("path", {
					key: "r",
					d: "M8 4.2C8.6 2.8 10.4 2.5 11.5 3.4C12.5 4.2 12.6 5.5 12.2 6.3C13.3 6.8 13.8 8.2 13.2 9.4C12.8 10.2 12.1 10.6 11.6 10.7C11.8 11.9 10.8 13 9.5 13C8.8 13 8.3 12.7 8 12.2",
				}),
				h("path", { key: "fl", d: "M5.5 6.4C6.1 6.7 6.6 6.5 7 6.1" }),
				h("path", { key: "fr", d: "M10.5 6.4C9.9 6.7 9.4 6.5 9 6.1" }),
			]);
		}

		function SkillIcon({ size = 14 } = {}) {
			return svgIcon(size, {}, [
				h("path", { key: "a", d: "M2.5 3.5h4.2a1.8 1.8 0 0 1 1.3.6v8.7a1.5 1.5 0 0 0-1.3-.6H2.5z" }),
				h("path", { key: "b", d: "M13.5 3.5H9.3a1.8 1.8 0 0 0-1.3.6v8.7a1.5 1.5 0 0 1 1.3-.6h4.2z" }),
			]);
		}

		function TrackIcon({ target, size = 13 } = {}) {
			switch (target) {
				case "user":
					return svgIcon(size, {}, [
						h("circle", { key: "h", cx: "8", cy: "5.3", r: "2.3" }),
						h("path", { key: "b", d: "M3.2 13c.6-2.2 2.4-3.4 4.8-3.4s4.2 1.2 4.8 3.4" }),
					]);
				case "key":
					return svgIcon(size, {}, [
						h("circle", { key: "c", cx: "5.5", cy: "8", r: "2.5" }),
						h("path", { key: "s", d: "M8 8h5.5M11.5 8v2M13.5 8v1.6" }),
					]);
				case "project":
					return svgIcon(size, {}, [
						h("path", { key: "l1", d: "M8 2.6L2.5 5.6 8 8.6l5.5-3z" }),
						h("path", { key: "l2", d: "M2.5 8.5L8 11.5l5.5-3" }),
						h("path", { key: "l3", d: "M2.5 11.2L8 14l5.5-2.8" }),
					]);
				case "daily":
					return svgIcon(size, {}, [
						h("rect", { key: "r", x: "2.5", y: "3.3", width: "11", height: "10.2", rx: "1.8" }),
						h("path", { key: "t", d: "M5.3 2v2.4M10.7 2v2.4M2.5 6.8h11" }),
					]);
				default:
					return h(BrainIcon, { size });
			}
		}

		function PinIcon({ size = 12, filled = false } = {}) {
			return svgIcon(size, { fill: filled ? "currentColor" : "none" }, [
				h("path", { key: "p", d: "M6 2.5h4l-.6 3.5 1.8 1.8v1H4.8v-1L6.6 6z" }),
				h("path", { key: "s", d: "M8 8.8v4.7" }),
			]);
		}

		function SearchIcon({ size = 13 } = {}) {
			return svgIcon(size, {}, [
				h("circle", { key: "c", cx: "7.2", cy: "7.2", r: "4.2" }),
				h("path", { key: "h", d: "M10.5 10.5L13.5 13.5" }),
			]);
		}

		function ClockIcon({ size = 13 } = {}) {
			return svgIcon(size, {}, [
				h("circle", { key: "c", cx: "8", cy: "8", r: "5.5" }),
				h("path", { key: "h", d: "M8 5.2v3l2 1.2" }),
			]);
		}

		function RefreshIcon({ size = 13 } = {}) {
			return svgIcon(size, {}, [
				h("path", { key: "a", d: "M13 8a5 5 0 1 1-1.4-3.5L13 6" }),
				h("path", { key: "b", d: "M13 2.8V6H9.8" }),
			]);
		}

		function ChevronIcon({ open = false, size = 12 } = {}) {
			return svgIcon(size, {}, [
				h("path", { key: "c", d: open ? "M4.5 6.2L8 9.7l3.5-3.5" : "M6.2 4.5L9.7 8l-3.5 3.5" }),
			]);
		}

		/* ------------------------------- entry card ------------------------------ */

		function EntryCard({ target, entry, index, busy, saved, pinned, onPin, onSave, onRemove, onEditingChange }) {
			const [editing, setEditing] = react.useState(false);
			const [text, setText] = react.useState(entry);
			const [confirming, setConfirming] = react.useState(false);
			const [saveState, setSaveState] = react.useState("");
			react.useEffect(() => {
				setText(entry);
				setEditing(false);
				setSaveState("");
			}, [entry]);
			react.useEffect(() => {
				if (!editing) return undefined;
				onEditingChange?.(1);
				return () => onEditingChange?.(-1);
			}, [editing, onEditingChange]);
			react.useEffect(() => {
				if (!confirming) return undefined;
				const timer = setTimeout(() => setConfirming(false), 3000);
				return () => clearTimeout(timer);
			}, [confirming]);
			react.useEffect(() => {
				if (saveState !== "saved") return undefined;
				const timer = setTimeout(() => setSaveState(""), 2000);
				return () => clearTimeout(timer);
			}, [saveState]);

			const dirty = text !== entry;

			const handleSave = async () => {
				if (busy || !dirty) return;
				setSaveState("saving");
				try {
					const result = await onSave(entry, text);
					if (result && result.ok) setSaveState("saved");
					else setSaveState((result && result.error) || "保存失败");
				} catch (err) {
					setSaveState(err && err.message ? err.message : String(err));
				}
			};

			const handleRemove = async () => {
				if (busy) return;
				if (!confirming) {
					setConfirming(true);
					return;
				}
				setConfirming(false);
				try {
					const result = await onRemove(entry);
					if (result && result.ok === false) setSaveState(result.error || "删除失败");
				} catch (err) {
					setSaveState(err && err.message ? err.message : String(err));
				}
			};

			if (!editing) {
				const canPin = typeof onPin === "function" && (target === "memory" || target === "user" || target === "key");
				return h(
					"div",
					{
						className: "dmn-entry",
						style: { ...entryRow, borderRadius: T.radius.md },
					},
					pinned
						? h("span", { style: { color: T.palette.key, marginTop: T.space[1], flex: "0 0 auto" }, title: "已固定" }, h(PinIcon, { size: 12, filled: true }))
						: null,
					h(
						"span",
						withFocus({
							style: entryText,
							title: entry,
							tabIndex: 0,
							role: "button",
							"aria-label": "编辑这条记忆",
							onClick: () => setEditing(true),
							onKeyDown: (event) => {
								if (event.key === "Enter" || event.key === " ") {
									event.preventDefault();
									setEditing(true);
								}
							},
						}),
						entry,
					),
					saved ? h("span", { style: { ...muted, color: T.color.success, flex: "0 0 auto" } }, "已保存 ✓") : null,
					h(
						"span",
						{ className: "dmn-entry-actions", style: { display: "inline-flex", alignItems: "center", gap: T.space[1], flex: "0 0 auto" } },
						canPin
							? h(
									"button",
									withFocus({
										type: "button",
										className: "dmn-ghost",
										style: {
											...ghostBtn,
											opacity: pinned ? 1 : 0.65,
											color: pinned ? T.palette.key : "inherit",
										},
										disabled: busy,
										title: pinned ? "取消固定（免于自动归档）" : "固定这条核心记忆",
										"aria-label": pinned ? "取消固定这条记忆" : "固定这条记忆",
										onClick: () => void onPin(entry, !pinned),
									}),
									h(PinIcon, { size: 12, filled: pinned }),
								)
							: null,
						h(
							"button",
							withFocus({
								className: "dmn-ghost",
								style: ghostBtn,
								disabled: busy,
								"aria-label": "编辑这条记忆",
								onClick: () => setEditing(true),
							}),
							"编辑",
						),
					),
				);
			}
			const feedback =
				saveState === "saving"
					? h("span", { style: muted }, "保存中…")
					: saveState === "saved"
						? h("span", { style: { ...muted, color: T.color.success } }, "已保存 ✓")
						: saveState
							? h("span", { style: { color: T.color.danger, fontSize: T.font.sm, wordBreak: "break-word" } }, saveState)
							: null;
			return h(
				"div",
				{ style: { ...entryRow, flexDirection: "column", gap: T.space[3], background: T.color.hoverSubtle } },
				h(
					"textarea",
					withFocus({
						style: { ...textarea, minHeight: "60px" },
						value: text,
						disabled: busy,
						"aria-label": "编辑记忆条目",
						onChange: (event) => setText(event.target.value),
						onKeyDown: (event) => {
							if (event.key === "Escape") {
								event.preventDefault();
								setText(entry);
								setSaveState("");
								setEditing(false);
								return;
							}
							if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
								event.preventDefault();
								if (text !== entry) void handleSave();
							}
						},
					}),
				),
				h(
					"div",
					{ style: { ...row, justifyContent: "flex-end" } },
					feedback ? h("span", { style: { marginRight: "auto", display: "inline-flex" } }, feedback) : null,
					h(
						"button",
						withFocus({
							style: ghostBtn,
							disabled: busy,
							onClick: () => {
								setText(entry);
								setSaveState("");
								setEditing(false);
							},
						}),
						"取消",
					),
					h(
						"button",
						withFocus({
							style: { ...smallBtn, opacity: dirty ? 1 : 0.5 },
							disabled: busy || !dirty,
							"aria-label": "保存这条记忆",
							onClick: () => void handleSave(),
						}),
						"保存",
					),
					h(
						"button",
						withFocus({
							style: confirming ? dangerBtn : ghostBtn,
							disabled: busy,
							"aria-label": "删除这条记忆",
							onClick: () => void handleRemove(),
						}),
						confirming ? "确认删除" : "删除",
					),
				),
			);
		}
		function AddEntry({ target, onAdd }) {
			const [text, setText] = react.useState("");
			const [addBusy, setAddBusy] = react.useState(false);
			const [addError, setAddError] = react.useState("");
			const canAdd = text.trim().length > 0 && !addBusy;
			const submit = async () => {
				if (!canAdd) return;
				setAddBusy(true);
				setAddError("");
				try {
					const result = await onAdd(text);
					if (result && result.ok === false) setAddError(result.error || "添加失败");
					else setText("");
				} catch (err) {
					setAddError(err && err.message ? err.message : String(err));
				} finally {
					setAddBusy(false);
				}
			};
			return h(
				"div",
				{
					style: {
						marginTop: T.space[5],
						padding: T.space[4],
						borderRadius: T.radius.lg,
						border: `1px solid ${T.border.base}`,
						background: T.color.bgLayer1,
					},
				},
				h(
					"textarea",
					withFocus({
						style: {
							...textarea,
							border: "none",
							padding: `${T.space[1]} ${T.space[2]}`,
							minHeight: "40px",
							background: "transparent",
						},
						placeholder: "添加一条…",
						value: text,
						disabled: addBusy,
						"aria-label": "新增记忆条目",
						onChange: (event) => setText(event.target.value),
						onKeyDown: (event) => {
							if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
								event.preventDefault();
								void submit();
							}
						},
					}),
				),
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", marginTop: T.space[2], paddingTop: T.space[2], borderTop: `1px solid ${T.border.subtle}` } },
					h("span", { style: muted }, text.trim() ? `${text.trim().length} 字符 · ⌘/Ctrl + Enter` : "⌘/Ctrl + Enter 快速添加"),
					h(
						"button",
						withFocus({
							style: { ...primaryBtn, minWidth: "56px", borderRadius: T.radius.pill, opacity: canAdd ? 1 : 0.45 },
							disabled: !canAdd,
							"aria-label": "添加记忆条目",
							onClick: () => void submit(),
						}),
						addBusy ? "添加中…" : "添加",
					),
				),
				addError ? h("div", { style: { color: T.color.danger, fontSize: T.font.sm, marginTop: T.space[2] } }, addError) : null,
			);
		}
		function TrackTabs({ tracks, active, onSelect, vertical = false }) {
			const tabRefs = react.useRef({});
			const move = (event, index) => {
				let next = index;
				if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % tracks.length;
				else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + tracks.length) % tracks.length;
				else if (event.key === "Home") next = 0;
				else if (event.key === "End") next = tracks.length - 1;
				else return;
				event.preventDefault();
				const track = tracks[next];
				if (!track) return;
				onSelect(track.key);
				const node = tabRefs.current[track.key];
				if (node && typeof node.focus === "function") node.focus();
			};
			if (vertical) {
				return h(
					"div",
					{
						style: { display: "flex", flexDirection: "column", gap: T.space[1] },
						role: "tablist",
						"aria-orientation": "vertical",
						"aria-label": "记忆轨道",
					},
					tracks.map((track, index) => {
						const isActive = track.key === active;
						const pct = Math.max(0, Math.min(100, Math.round(track.percent || 0)));
						return h(
							"button",
							withFocus({
								key: track.key,
								type: "button",
								role: "tab",
								className: "dmn-tab",
								"aria-selected": isActive,
								tabIndex: isActive ? 0 : -1,
								style: {
									width: "100%",
									padding: `${T.space[4]} ${T.space[5]}`,
									borderRadius: T.radius.md,
									border: "none",
									background: isActive ? T.color.bgLayer1 : "transparent",
									color: isActive ? T.color.text : T.color.textSecondary,
									font: "inherit",
									fontSize: T.font.sm,
									fontWeight: isActive ? 600 : 400,
									cursor: "pointer",
									textAlign: "left",
									display: "flex",
									flexDirection: "column",
									gap: T.space[2],
								},
								ref: (node) => {
									tabRefs.current[track.key] = node;
								},
								onClick: () => onSelect(track.key),
								onKeyDown: (event) => move(event, index),
							}),
							h(
								"div",
								{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" } },
								h(
									"span",
									{ style: { display: "inline-flex", alignItems: "center", gap: T.space[3] } },
									h("span", {
										style: {
											width: T.space[3],
											height: T.space[3],
											borderRadius: T.radius.pill,
											background: trackColor(track.key),
											opacity: isActive ? 1 : 0.72,
										},
									}),
									track.label,
								),
								track.count ? h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, String(track.count)) : null,
							),
							h(
								"div",
								{
									style: {
										width: "100%",
										height: "2px",
										borderRadius: T.radius.pill,
										background: T.border.subtle,
										overflow: "hidden",
									},
								},
								h("div", {
									style: {
										width: `${pct}%`,
										height: "100%",
										borderRadius: T.radius.pill,
										background: pct >= 90 ? T.color.danger : isActive ? T.palette.accent : trackColor(track.key),
										opacity: isActive ? 0.9 : 0.45,
									},
								}),
							),
						);
					}),
				);
			}
			return h(
				"div",
				{ style: tabBar, role: "tablist", "aria-label": "记忆轨道" },
				tracks.map((track, index) =>
					h(
						"button",
						withFocus({
							key: track.key,
							type: "button",
							role: "tab",
							"aria-selected": track.key === active,
							tabIndex: track.key === active ? 0 : -1,
							style: {
								...(track.key === active ? tabActive : tabBase),
								display: "inline-flex",
								alignItems: "center",
								gap: T.space[2],
							},
							ref: (node) => {
								tabRefs.current[track.key] = node;
							},
							onClick: () => onSelect(track.key),
							onKeyDown: (event) => move(event, index),
						}),
						h(TrackIcon, { target: track.key, size: 13 }),
						track.label,
						track.count ? h("span", { style: tabCount }, String(track.count)) : null,
					),
				),
			);
		}

		function TrackSection({ target, title: heading, hint, view, pinnedList, onPin, busyKey, savedKey, onWrite, onAdd, onEditingChange, onDeleted, limit, onMore }) {
			const entries = Array.isArray(view.entries) ? view.entries : [];
			const pinnedSet = new Set(Array.isArray(pinnedList) ? pinnedList : []);
			const seen = new Map();
			const keyed = entries.map((entry, index) => {
				const base = `${target}:${entry}`;
				const occurrence = seen.get(base) || 0;
				seen.set(base, occurrence + 1);
				return { entry, index, key: occurrence === 0 ? base : `${base}:${occurrence}` };
			});
			return h(
				"section",
				{ style: { marginBottom: T.space[3] } },
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", marginBottom: T.space[2] } },
					h("span", { style: { fontSize: T.font.sm, fontWeight: 600, opacity: 0.8 } }, heading),
					h("span", { style: muted, title: view.usage }, `${entries.length} 条 · ${view.percent}%`),
				),
				h("div", { style: { ...row, marginBottom: T.space[5] } }, h("div", { style: thinTrack }, h("div", { style: barFill(view.percent) }))),
				entries.length === 0
					? h("div", { style: { ...muted, padding: `${T.space[3]} ${T.space[4]}`, lineHeight: T.line.loose } }, hint || "")
					: keyed.slice(0, limit).map(({ entry, index, key }) =>
							h(EntryCard, {
								key,
								target,
								entry,
								busy: busyKey === key,
								saved: savedKey === key,
								pinned: pinnedSet.has(entry),
								onPin: onPin ? (text, nextPinned) => onPin(target, text, nextPinned, key) : undefined,
								onSave: (oldText, content) => onWrite({ target, action: "patch", old_text: oldText, content }, key),
								onRemove: async (oldText) => {
									const result = await onWrite({ target, action: "remove", old_text: oldText }, key);
									if (result && result.ok) onDeleted?.({ target, text: oldText, position: index });
									return result;
								},
								onEditingChange,
							}),
						),
				keyed.length > limit
					? h(
							"div",
							{ style: { ...row, justifyContent: "center", marginBottom: T.space[3] } },
							h(
								"button",
								{
									type: "button",
									style: ghostBtn,
									"aria-label": `显示更多（还有 ${keyed.length - limit} 条）`,
									onClick: () => onMore(),
								},
								`显示更多（还有 ${keyed.length - limit} 条）`,
							),
						)
					: null,
				h(AddEntry, {
					target,
					onAdd: (content) => onAdd({ target, action: "add", content }),
				}),
			);
		}
		function PendingSection({ items, busy, onDecide, error, notice }) {
			if (!Array.isArray(items) || items.length === 0) return null;
			return h(
				"section",
				{ style: flatSection },
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", marginBottom: T.space[4] } },
					h("strong", { style: { fontSize: T.font.lg } }, "待确认的后台改动"),
					h("span", { style: muted }, `${items.length} 条`),
				),
				h(
					"div",
					{ style: muted, marginBottom: T.space[5] },
					"后台 review 想删除或改写条目，需在这里批准；条目自提案后已变则会标记「已过期」，只能丢弃。",
				),
				items.map((item) =>
					h(
						"div",
						{ key: item.id, style: itemBox },
						h(
							"div",
							{ style: { ...row, justifyContent: "space-between", marginBottom: T.space[2] } },
							h(
								"div",
								{ style: row },
								h("span", { style: { fontSize: T.font.md } }, `${item.action} · ${item.target}`),
								item.stale
									? h(
											"span",
											{ style: { ...muted, color: T.color.danger }, title: item.stale_reason || "" },
											"已过期",
										)
									: null,
							),
							h(
								"div",
								{ style: row },
								item.stale
									? null
									: h(
											"button",
											withFocus({
												style: primaryBtn,
												disabled: busy,
												onClick: () => onDecide({ id: item.id, decision: "apply" }),
											}),
											"批准",
										),
								h(
									"button",
									withFocus({
										style: item.stale ? primaryBtn : smallBtn,
										disabled: busy,
										onClick: () => onDecide({ id: item.id, decision: "discard" }),
									}),
									item.stale ? "丢弃这条过期提案" : "丢弃",
								),
							),
						),
						item.stale
							? h(
									"div",
									{ style: { ...muted, color: T.color.danger, marginTop: T.space[2] } },
									`${item.stale_reason || "条目自提案后已变"}；这条提案无法再应用，点「丢弃」清理即可。`,
								)
							: null,
						item.old_text || item.content
							? h("div", { style: { marginTop: T.space[2] } }, diffRows(item.old_text, item.content, `${item.id}:diff`))
							: null,
						item.operation_count !== undefined
							? h(
									"div",
									{ style: { ...muted, marginTop: T.space[2], maxHeight: "160px", overflow: "auto" } },
									h("div", null, `批量操作 × ${item.operation_count}`),
									(Array.isArray(item.operations) ? item.operations : []).map((op, opIndex) =>
										h(
											"div",
											{ key: `${item.id}:op:${opIndex}`, style: { paddingLeft: T.space[5], marginTop: T.space[1] } },
											h("div", { style: { ...muted, opacity: 0.8 } }, `· ${op.action}`),
											diffRows(op.old_text, op.content, `${item.id}:op:${opIndex}`),
										),
									),
									Array.isArray(item.operations) && item.operation_count > item.operations.length
										? h("div", null, `还有 ${item.operation_count - item.operations.length} 项`)
										: null,
								)
							: null,
					),
				),
				error
					? h("div", { style: { color: T.color.danger, fontSize: T.font.sm, marginTop: T.space[3] } }, error)
					: null,
				!error && notice ? h("div", { style: { ...muted, fontSize: T.font.sm, marginTop: T.space[3] } }, notice) : null,
			);
		}

		function SuggestionsSection({ items, busy, onDecide }) {
			if (!Array.isArray(items) || items.length === 0) return null;
			return h(
				"section",
				{ style: flatSection },
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", marginBottom: T.space[4] } },
					h("strong", { style: { fontSize: T.font.lg } }, "建议"),
					h("span", { style: muted }, `${items.length} 条`),
				),
				h(
					"div",
					{ style: { ...muted, marginBottom: T.space[5] } },
					"回顾时以 suggest 模式提交的记忆建议；采纳后才会真正写入对应记忆库。",
				),
				items.map((item) =>
					h(
						"div",
						{ key: item.id, style: itemBox },
						h(
							"div",
							{ style: { ...row, justifyContent: "space-between", marginBottom: T.space[2] } },
							h("span", { style: { fontSize: T.font.md } }, `${item.target} · ${formatClock(item.created_at)}`),
							h(
								"div",
								{ style: row },
								h(
									"button",
									withFocus({
										style: primaryBtn,
										disabled: busy,
										onClick: () => onDecide({ id: item.id, decision: "accept" }),
									}),
									"采纳",
								),
								h(
									"button",
									withFocus({ style: smallBtn, disabled: busy, onClick: () => onDecide({ id: item.id, decision: "discard" }) }),
									"丢弃",
								),
							),
						),
						h(
							"div",
							{ style: { ...muted, whiteSpace: "pre-wrap", wordBreak: "break-word" } },
							item.text && item.text.length > 280 ? `${item.text.slice(0, 280)}…` : item.text || "",
						),
					),
				),
			);
		}


		function writeSummary(item) {
			const values = [item.after, item.before, item.content, item.old_text];
			const text = values.find((value) => typeof value === "string" && value.trim() !== "");
			return text ? clipText(text, 80) : "";
		}

		function undoBody(item) {
			if (!item || item.batch) return undefined;
			if (item.action === "add" && typeof item.after === "string") {
				return { target: item.target, action: "remove", old_text: item.after };
			}
			if (item.action === "remove" && typeof item.before === "string") {
				return { target: item.target, action: "add", content: item.before };
			}
			if (
				(item.action === "patch" || item.action === "replace") &&
				typeof item.after === "string" &&
				typeof item.before === "string"
			) {
				return { target: item.target, action: "patch", old_text: item.after, content: item.before };
			}
			return undefined;
		}

		function ReviewsSection({ items }) {
			const list = Array.isArray(items) ? items : [];
			return h(
				"section",
				{ style: flatSection },
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", marginBottom: T.space[4] } },
					h("strong", { style: { fontSize: T.font.lg } }, "最近 review"),
					h("span", { style: muted }, `${list.length} 条`),
				),
				list.length === 0
					? h("div", { style: muted }, "还没有后台 review 记录")
					: list.map((item) =>
							h(
								"div",
								{
									key: item.id,
									style: { ...row, justifyContent: "space-between", gap: T.space[6], padding: `${T.space[1]} 0` },
								},
								h("span", { style: { fontSize: T.font.md, wordBreak: "break-word" } }, item.summary || ""),
								h("span", { style: { ...muted, whiteSpace: "nowrap" } }, formatClock(item.finished_at)),
							),
						),
			);
		}

		function WritesSection({ items, busy, onWrite }) {
			const list = Array.isArray(items) ? items : [];
			return h(
				"section",
				{ style: flatSection },
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", marginBottom: T.space[4] } },
					h("strong", { style: { fontSize: T.font.lg } }, "最近变更"),
					h("span", { style: muted }, `${list.length} 条`),
				),
				list.length === 0
					? h("div", { style: muted }, "还没有写入记录")
					: list.map((item, index) => {
							const undo = undoBody(item);
							return h(
								"div",
								{ key: `${item.ts}:${index}`, style: itemBox },
								h(
									"div",
									{ style: { ...row, justifyContent: "space-between", marginBottom: T.space[1] } },
									h(
										"span",
										{ style: { fontSize: T.font.md } },
										`${formatClock(item.ts)} · ${item.action} · ${item.target}`,
									),
									item.batch
										? h("span", { style: muted }, "批量操作不可撤销")
										: undo
											? h("button", withFocus({ style: smallBtn, disabled: busy, onClick: () => onWrite(undo) }), "撤销")
											: null,
								),
								h("div", { style: { ...muted, wordBreak: "break-word" } }, writeSummary(item)),
							);
						}),
			);
		}

		/* ---------------------------------- page --------------------------------- */

		/* --------------------------- 同步与疑似重复 --------------------------- */

		const TARGET_LABELS = {
			memory: "MEMORY",
			user: "USER",
			key: "KEY",
			project: "PROJECT",
			daily: "DAILY",
		};

		const syncTextArea = {
			width: "100%",
			boxSizing: "border-box",
			minHeight: "120px",
			marginTop: T.space[4],
			padding: `${T.space[4]} ${T.space[5]}`,
			fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace",
			fontSize: T.font.sm,
			lineHeight: T.line.tight,
			borderRadius: T.radius.md,
			border: `1px solid ${T.border.base}`,
			background: "transparent",
			color: "inherit",
			resize: "vertical",
		};

		// 0.9.0：把另一台设备的 bundle 合并进来。只加不删，删除只报告。
		function SyncSection({ busy, onMerged }) {
			const [text, setText] = react.useState("");
			const [localBusy, setLocalBusy] = react.useState(false);
			const [message, setMessage] = react.useState("");
			const [failure, setFailure] = react.useState("");

			const doExport = react.useCallback(async () => {
				setLocalBusy(true);
				setMessage("");
				setFailure("");
				try {
					const data = await fetchJson(API.sync);
					const bundle = data && data.bundle ? data.bundle : data;
					setText(JSON.stringify(bundle, null, 2));
					setMessage("已导出；复制这段 JSON 到另一台设备的输入框里合并。");
				} catch (err) {
					setFailure(err && err.message ? err.message : String(err));
				} finally {
					setLocalBusy(false);
				}
			}, []);

			const doMerge = react.useCallback(async () => {
				setLocalBusy(true);
				setMessage("");
				setFailure("");
				try {
					let bundle;
					try {
						bundle = JSON.parse(text);
					} catch {
						throw new Error("JSON 解析失败：请粘贴完整导出内容");
					}
					const data = await fetchJson(API.sync, bundle);
					const added = typeof data.added === "number" ? data.added : 0;
					setMessage(`合并完成：新增 ${added} 条；远端删除只报告不执行。`);
					if (onMerged) await onMerged();
				} catch (err) {
					setFailure(err && err.message ? err.message : String(err));
				} finally {
					setLocalBusy(false);
				}
			}, [text, onMerged]);

			const doExternalImport = react.useCallback(
				async (format, label) => {
					setLocalBusy(true);
					setMessage("");
					setFailure("");
					try {
						const data = await fetchJson(API.import, { format });
						if (!data || data.ok === false) {
							setFailure((data && data.error) || `导入 ${label} 失败`);
						} else {
							setMessage(`已从 ${label} 导入：新增 ${data.added || 0} 条，跳过 ${data.skipped || 0} 条。`);
							if (data.state && typeof onMerged === "function") onMerged(data.state);
						}
					} catch (err) {
						setFailure((err && err.message) || String(err));
					} finally {
						setLocalBusy(false);
					}
				},
				[onMerged],
			);

			return h(
				"div",
				{ style: flatSection },
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", marginBottom: T.space[3] } },
					h("strong", null, "SYNC · 同步 / 迁移"),
					h(
						"div",
						{ style: row },
						h(
							"button",
							withFocus({ style: smallBtn, disabled: busy || localBusy, onClick: () => void doExport() }),
							"导出 JSON",
						),
						h(
							"button",
							withFocus({
								style: smallBtn,
								disabled: busy || localBusy || !text.trim(),
								onClick: () => void doMerge(),
							}),
							"合并导入",
						),
						h(
							"button",
							withFocus({
								style: smallBtn,
								disabled: busy || localBusy,
								onClick: () => void doExternalImport("hermes", "Hermes"),
							}),
							"导入 Hermes",
						),
						h(
							"button",
							withFocus({
								style: smallBtn,
								disabled: busy || localBusy,
								onClick: () => void doExternalImport("claude-code", "Claude Code"),
							}),
							"导入 Claude Code",
						),
					),
				),
				h(
					"div",
					{ style: muted },
					"安全合并：远端新增才写入；远端删除只报告、不执行；内容重复会在下面「疑似重复」里提示，手动处理。",
				),
				h("textarea", withFocus({
					style: syncTextArea,
					value: text,
					placeholder: "粘贴另一台设备「导出 JSON」得到的内容…",
					"aria-label": "同步数据 JSON",
					onChange: (event) => setText(event.target.value),
					spellCheck: false,
				})),
				message ? h("div", { style: { ...muted, color: T.color.success, marginTop: T.space[3] } }, message) : null,
				failure ? h("div", { style: { ...muted, color: T.color.danger, marginTop: T.space[3] } }, failure) : null,
			);
		}

		// 0.9.0：疑似重复/冲突只提示，不自动合并。
		function ConflictsSection({ items }) {
			if (!Array.isArray(items) || items.length === 0) return null;
			return h(
				"div",
				{ style: flatSection },
				h("strong", null, "疑似重复 · 需要人工合并"),
				h(
					"div",
					{ style: { ...muted, marginTop: T.space[2] } },
					"这些条目内容高度相似（相似度 ≥ 0.8）；工具与同步都不会自动合并，请编辑其中一条。",
				),
				items.map((item, index) =>
					h(
						"div",
						{
							key: `${item.target}-${index}`,
							style: { marginTop: T.space[5], paddingTop: index === 0 ? T.space[0] : T.space[5], borderTop: index === 0 ? "none" : `1px solid ${T.border.subtle}` },
						},
						h(
							"div",
							{ style: muted },
							`${TARGET_LABELS[item.target] || item.target} · 相似度 ${Math.round((item.similarity || 0) * 100)}%`,
						),
						h("div", { style: { fontSize: T.font.sm, marginTop: T.space[2], opacity: 0.85 } }, `A: ${clipText(item.a, 160)}`),
						h("div", { style: { fontSize: T.font.sm, marginTop: T.space[1], opacity: 0.85 } }, `B: ${clipText(item.b, 160)}`),
					),
				),
			);
		}

		function DiagnosticsDrawer({ open, section, onSection, onClose, counts, children }) {
			const closeRef = react.useRef(null);

			react.useEffect(() => {
				if (!open) return undefined;
				const node = closeRef.current;
				if (node && typeof node.focus === "function") node.focus();
				return undefined;
			}, [open]);

			react.useEffect(() => {
				if (!open) return undefined;
				if (typeof document === "undefined" || !document.body || !document.body.style) return undefined;
				const previous = document.body.style.overflow;
				document.body.style.overflow = "hidden";
				return () => {
					document.body.style.overflow = previous;
				};
			}, [open]);

			if (!open) return null;

			const tabs = [
				{ key: "history", label: "历史", count: (counts && counts.history) || 0 },
				{ key: "conflicts", label: "冲突", count: (counts && counts.conflicts) || 0 },
				{ key: "sync", label: "同步", count: 0 },
			];

			return h(
				"div",
				{ "data-dsh-memory-notes-drawer": "" },
				h("div", { style: drawerMask, "aria-hidden": "true", onClick: onClose }),
				h(
					"div",
					{
						role: "dialog",
						"aria-modal": "false",
						"aria-label": "诊断面板",
						style: drawerPanel,
						tabIndex: -1,
						onKeyDown: (event) => {
							if (event && event.key === "Escape") {
								if (typeof event.preventDefault === "function") event.preventDefault();
								onClose();
							}
						},
					},
					h(
						"div",
						{ style: drawerHeader },
						h("strong", { style: { fontSize: T.font.lg } }, "诊断"),
						h(
							"button",
							withFocus({
								ref: closeRef,
								type: "button",
								style: ghostBtn,
								"aria-label": "关闭诊断面板",
								onClick: onClose,
							}),
							"关闭",
						),
					),
					h(
						"div",
						{ style: drawerNav, role: "tablist", "aria-label": "诊断分类" },
						tabs.map((tab) =>
							h(
								"button",
								withFocus({
									key: tab.key,
									type: "button",
									role: "tab",
									"aria-selected": section === tab.key,
									style: section === tab.key ? tabActive : tabBase,
									onClick: () => onSection(tab.key),
								}),
								tab.label,
								tab.count ? h("span", { style: tabCount }, String(tab.count)) : null,
							),
						),
					),
					h("div", { style: { marginTop: T.space[5] } }, children),
				),
			);
		}

		/* -------- Claude Editorial Thought Network (SVG Ink + Crisp Pills) & Bento -------- */

		function seed01(seed) {
			const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
			return v - Math.floor(v);
		}

		// 有机力导向思维网络布局（专为文字胶囊防重叠优化，沉静、舒展、无同心圆）
		function runEditorialNetworkLayout(nodes, edges, filterTrack) {
			const visible = nodes.filter((n) => n.target === "soul" || !filterTrack || n.target === filterTrack);
			const n = visible.length;
			if (n === 0) return { simNodes: [], links: [], bounds: { minX: -260, maxX: 260, minY: -180, maxY: 180 } };

			const trackAngle = new Map();
			TRACK_META.forEach((m, idx) => {
				trackAngle.set(m.key, -Math.PI / 2 + (idx / TRACK_META.length) * Math.PI * 2 + (idx % 2 ? 0.16 : -0.14));
			});

			const degreeMap = new Map();
			for (const e of edges) {
				degreeMap.set(e.source, (degreeMap.get(e.source) || 0) + 1);
				degreeMap.set(e.target, (degreeMap.get(e.target) || 0) + 1);
			}

			const simNodes = visible.map((node, i) => {
				const isSoul = node.target === "soul";
				const deg = degreeMap.get(node.id) || 0;
				const ang = (trackAngle.get(node.target) || 0) + (seed01(i * 5.7 + 1.3) - 0.5) * 1.15;
				const dist = isSoul ? 0 : 145 + seed01(i * 9.1 + 2.7) * 185;
				return {
					id: node.id,
					node,
					target: node.target,
					isSoul,
					degree: deg,
					w: isSoul ? 108 : 168,
					h: isSoul ? 38 : 32,
					x: isSoul ? 0 : Math.cos(ang) * dist,
					y: isSoul ? 0 : Math.sin(ang) * dist,
					vx: 0,
					vy: 0,
				};
			});

			const idxById = new Map(simNodes.map((sn, i) => [sn.id, i]));
			const links = [];
			const seen = new Set();

			// 1. 语义关联脉络（强引力）
			for (const e of edges) {
				const si = idxById.get(e.source);
				const ti = idxById.get(e.target);
				if (si === undefined || ti === undefined || si === ti) continue;
				const key = si < ti ? `${si}:${ti}` : `${ti}:${si}`;
				if (seen.has(key)) continue;
				seen.add(key);
				links.push({ source: si, target: ti, kind: "semantic", strength: 0.04, rest: 155 });
			}

			// 2. 同轨轻脉络（让每条记忆自然融入整体网络，避免孤岛）
			const soulIdx = idxById.get("soul:core");
			const byTrack = new Map();
			simNodes.forEach((sn, idx) => {
				if (sn.isSoul) return;
				if (!byTrack.has(sn.target)) byTrack.set(sn.target, []);
				byTrack.get(sn.target).push(idx);
			});
			for (const [, indices] of byTrack) {
				if (indices.length === 0) continue;
				indices.sort((a, b) => (simNodes[b].degree + (simNodes[b].node.pinned ? 2 : 0)) - (simNodes[a].degree + (simNodes[a].node.pinned ? 2 : 0)));
				const anchor = indices[0];
				if (soulIdx !== undefined) {
					const key = soulIdx < anchor ? `${soulIdx}:${anchor}` : `${anchor}:${soulIdx}`;
					if (!seen.has(key)) {
						seen.add(key);
						links.push({ source: soulIdx, target: anchor, kind: "vein", strength: 0.024, rest: 175 });
					}
				}
				for (let k = 1; k < indices.length; k += 1) {
					const child = indices[k];
					const parent = k > 2 ? indices[Math.floor((k - 1) / 2)] : anchor;
					const key = parent < child ? `${parent}:${child}` : `${child}:${parent}`;
					if (!seen.has(key)) {
						seen.add(key);
						links.push({ source: parent, target: child, kind: "vein", strength: 0.02, rest: 148 });
					}
				}
			}

			// 160 步椭圆防碰撞力导向（横向更宽以容纳文字胶囊，绝不相互遮挡）
			const ITERS = 160;
			for (let iter = 0; iter < ITERS; iter += 1) {
				const cooling = 1 - iter / ITERS;
				for (let i = 0; i < n; i += 1) {
					for (let j = i + 1; j < n; j += 1) {
						const a = simNodes[i];
						const b = simNodes[j];
						let dx = b.x - a.x;
						let dy = b.y - a.y;
						const minDx = (a.w + b.w) * 0.5 + 18;
						const minDy = (a.h + b.h) * 0.5 + 16;
						if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
							if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
								dx = (seed01(i * 11 + j) - 0.5) * 8;
								dy = (seed01(j * 13 + i) - 0.5) * 8;
							}
							const ox = (minDx - Math.abs(dx)) * (dx >= 0 ? 1 : -1) * 0.14;
							const oy = (minDy - Math.abs(dy)) * (dy >= 0 ? 1 : -1) * 0.22;
							if (!a.isSoul) {
								a.vx -= ox;
								a.vy -= oy;
							}
							if (!b.isSoul) {
								b.vx += ox;
								b.vy += oy;
							}
						} else {
							const d2 = dx * dx + dy * dy + 240;
							const d = Math.sqrt(d2);
							const rep = 3400 / d2;
							const fx = (dx / d) * rep;
							const fy = (dy / d) * rep;
							if (!a.isSoul) {
								a.vx -= fx;
								a.vy -= fy;
							}
							if (!b.isSoul) {
								b.vx += fx;
								b.vy += fy;
							}
						}
					}
				}

				for (const lk of links) {
					const a = simNodes[lk.source];
					const b = simNodes[lk.target];
					const dx = b.x - a.x;
					const dy = b.y - a.y;
					const d = Math.sqrt(dx * dx + dy * dy) || 1;
					const f = (d - lk.rest) * lk.strength;
					const fx = (dx / d) * f;
					const fy = (dy / d) * f;
					if (!a.isSoul) {
						a.vx += fx;
						a.vy += fy;
					}
					if (!b.isSoul) {
						b.vx -= fx;
						b.vy -= fy;
					}
				}

				for (const sn of simNodes) {
					if (sn.isSoul) {
						sn.x = 0;
						sn.y = 0;
						continue;
					}
					sn.vx -= sn.x * 0.004;
					sn.vy -= sn.y * 0.004;
					sn.vx *= 0.82;
					sn.vy *= 0.82;
					const step = 0.4 + 0.6 * cooling;
					sn.x += Math.max(-24, Math.min(24, sn.vx * step));
					sn.y += Math.max(-24, Math.min(24, sn.vy * step));
				}
			}

			let minX = -140;
			let maxX = 140;
			let minY = -120;
			let maxY = 120;
			for (const sn of simNodes) {
				minX = Math.min(minX, sn.x - sn.w / 2);
				maxX = Math.max(maxX, sn.x + sn.w / 2);
				minY = Math.min(minY, sn.y - sn.h / 2);
				maxY = Math.max(maxY, sn.y + sn.h / 2);
			}
			return {
				simNodes,
				links,
				bounds: { minX: minX - 40, maxX: maxX + 40, minY: minY - 40, maxY: maxY + 40 },
			};
		}

		function MemoryMindMapView({ graph, soul, fullScreen, onOpenMemory, onOpenSoul }) {
			const stageRef = react.useRef(null);
			const [viewMode, setViewMode] = react.useState("network"); // 默认：Claude 纯排版思维网络
			const [filterTrack, setFilterTrack] = react.useState("");
			const [hoveredId, setHoveredId] = react.useState("");
			const [selected, setSelected] = react.useState(null);
			const [pan, setPan] = react.useState({ x: 0, y: 0, zoom: 0.92 });
			const [nodeOffsets, setNodeOffsets] = react.useState({});
			const dragRef = react.useRef(null);

			const rawNodes = Array.isArray(graph && graph.nodes) ? graph.nodes : [];
			const edges = Array.isArray(graph && graph.edges) ? graph.edges : [];

			const soulText = (soul && soul.content && soul.content.trim()) || "";
			const soulPreview = soulText
				? soulText.replace(/^#+\s*/gm, "").replace(/\s+/g, " ").trim()
				: "尚未设定 SOUL.md，点击赋予助手独特的人格、语气与行为原则。";
			const soulEnabled = soul ? soul.enabled !== false : false;

			const allNodes = react.useMemo(() => {
				const filtered = rawNodes.filter((n) => n.target !== "soul");
				return [
					{
						id: "soul:core",
						target: "soul",
						label: "SOUL",
						entry: soulPreview,
						enabled: soulEnabled,
						hasContent: Boolean(soulText),
						pinned: true,
						hits: 0,
					},
					...filtered,
				];
			}, [rawNodes, soulPreview, soulEnabled, soulText]);

			const memoryNodes = react.useMemo(() => allNodes.filter((n) => n.target !== "soul"), [allNodes]);
			const nodeById = react.useMemo(() => new Map(allNodes.map((n) => [n.id, n])), [allNodes]);

			const layout = react.useMemo(
				() => runEditorialNetworkLayout(allNodes, edges, filterTrack),
				[allNodes, edges, filterTrack],
			);

			const posNodes = react.useMemo(
				() =>
					layout.simNodes.map((sn) => {
						const off = nodeOffsets[sn.id];
						return off ? { ...sn, x: sn.x + off.dx, y: sn.y + off.dy } : sn;
					}),
				[layout.simNodes, nodeOffsets],
			);

			const adjacency = react.useMemo(() => {
				const map = new Map();
				for (const lk of layout.links) {
					const a = layout.simNodes[lk.source]?.id;
					const b = layout.simNodes[lk.target]?.id;
					if (!a || !b) continue;
					if (!map.has(a)) map.set(a, new Set());
					if (!map.has(b)) map.set(b, new Set());
					map.get(a).add(b);
					map.get(b).add(a);
				}
				return map;
			}, [layout]);

			const fitView = react.useCallback(() => {
				const el = stageRef.current;
				if (!el) {
					setPan({ x: 0, y: 0, zoom: 0.92 });
					return;
				}
				const rect = el.getBoundingClientRect();
				const bw = Math.max(360, layout.bounds.maxX - layout.bounds.minX);
				const bh = Math.max(280, layout.bounds.maxY - layout.bounds.minY);
				const z = Math.max(0.48, Math.min(1.08, Math.min((rect.width - 48) / bw, (rect.height - 96) / bh)));
				const cx = (layout.bounds.minX + layout.bounds.maxX) / 2;
				const cy = (layout.bounds.minY + layout.bounds.maxY) / 2;
				setPan({ x: -cx * z, y: -cy * z, zoom: z });
			}, [layout.bounds]);

			react.useEffect(() => {
				if (viewMode === "network") fitView();
			}, [viewMode, filterTrack, fitView]);

			const focusId = hoveredId || (selected && selected.id) || "";
			const focusNeighbors = focusId ? adjacency.get(focusId) || new Set() : null;
			const isFocusActive = Boolean(focusId);

			const selectedNeighbors = react.useMemo(() => {
				if (!selected) return [];
				const ids = adjacency.get(selected.id);
				if (!ids) return [];
				return [...ids].map((id) => nodeById.get(id)).filter(Boolean);
			}, [selected, adjacency, nodeById]);

			const segBtn = (active) => ({
				height: T.space[12],
				padding: `0 ${T.space[5]}`,
				borderRadius: T.radius.pill,
				border: "none",
				background: active ? T.color.bgBase : "transparent",
				color: active ? T.color.text : T.color.textTertiary,
				boxShadow: active ? T.shadow.card : "none",
				fontSize: T.font.xs,
				fontWeight: active ? 600 : 400,
				cursor: "pointer",
			});

			const filterChip = (active) => ({
				height: T.space[12],
				padding: `0 ${T.space[4]}`,
				borderRadius: T.radius.pill,
				border: `1px solid ${active ? T.mindmap.accentBorder : T.border.subtle}`,
				background: active ? T.palette.accentSoft : T.color.bgBase,
				color: active ? T.palette.accent : T.color.textSecondary,
				fontSize: T.font.xs,
				fontWeight: active ? 600 : 400,
				cursor: "pointer",
				display: "inline-flex",
				alignItems: "center",
				gap: T.space[2],
			});

			const filteredMemory = memoryNodes.filter((n) => !filterTrack || n.target === filterTrack);
			const bentoGroups = TRACK_META.filter((m) => !filterTrack || filterTrack === m.key)
				.map((meta) => ({
					...meta,
					items: filteredMemory.filter((n) => n.target === meta.key),
				}))
				.filter((g) => g.items.length > 0);

			return h(
				"section",
				{ className: "dmn-fade", style: { display: "flex", flexDirection: "column", gap: T.space[5] } },
				// 顶部清爽控制行
				h(
					"div",
					{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[4] } },
					h(
						"div",
						{ style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: T.space[2] } },
						h("button", withFocus({ type: "button", style: filterChip(!filterTrack), onClick: () => setFilterTrack("") }), `全部 (${memoryNodes.length})`),
						TRACK_META.map((meta) => {
							const count = memoryNodes.filter((n) => n.target === meta.key).length;
							const active = filterTrack === meta.key;
							return h(
								"button",
								withFocus({
									key: meta.key,
									type: "button",
									style: filterChip(active),
									onClick: () => setFilterTrack(active ? "" : meta.key),
								}),
								h("span", { style: { width: T.space[3], height: T.space[3], borderRadius: T.radius.pill, background: trackColor(meta.key) } }),
								`${meta.label}${count ? ` ${count}` : ""}`,
							);
						}),
					),
					h(
						"div",
						{
							style: {
								display: "inline-flex",
								alignItems: "center",
								padding: T.space[1],
								borderRadius: T.radius.pill,
								background: T.color.bgLayer1,
								border: `1px solid ${T.border.subtle}`,
							},
						},
						h("button", withFocus({ type: "button", style: segBtn(viewMode === "network"), onClick: () => setViewMode("network") }), "网络"),
						h("button", withFocus({ type: "button", style: segBtn(viewMode === "bento"), onClick: () => setViewMode("bento") }), "总览"),
					),
				),

				// ==================== Claude 暖纸纯排版「思维网络」（零粒子、零水彩、纯清晰胶囊） ====================
				viewMode === "network"
					? h(
							"div",
							{
								style: {
									position: "relative",
									height: fullScreen ? "calc(100vh - 182px)" : "480px",
									minHeight: "480px",
									borderRadius: T.radius.lg,
									overflow: "hidden",
									background: T.color.bgBase,
									border: `1px solid ${T.border.subtle}`,
									boxShadow: T.shadow.card,
								},
							},
							h(
								"div",
								{
									ref: stageRef,
									style: {
										position: "relative",
										width: "100%",
										height: "100%",
										cursor: dragRef.current ? "grabbing" : "grab",
										userSelect: "none",
									},
									onPointerDown: (event) => {
										if (event.target && event.target.closest && event.target.closest("button")) return;
										dragRef.current = { kind: "pan", x: event.clientX, y: event.clientY, startX: pan.x, startY: pan.y, moved: false };
									},
									onPointerMove: (event) => {
										const d = dragRef.current;
										if (!d) return;
										const dx = event.clientX - d.x;
										const dy = event.clientY - d.y;
										if (Math.hypot(dx, dy) > 3) d.moved = true;
										if (d.kind === "node") {
											setNodeOffsets((prev) => ({
												...prev,
												[d.id]: { dx: d.origDx + dx / pan.zoom, dy: d.origDy + dy / pan.zoom },
											}));
										} else {
											setPan((prev) => ({ ...prev, x: d.startX + dx, y: d.startY + dy }));
										}
									},
									onPointerUp: () => {
										const d = dragRef.current;
										dragRef.current = null;
										if (d && d.kind === "pan" && !d.moved) setSelected(null);
									},
									onPointerLeave: () => {
										dragRef.current = null;
									},
									onDoubleClick: (event) => {
										if (event.target && event.target.closest && event.target.closest("button")) return;
										fitView();
									},
									onWheel: (event) => {
										if (!event.ctrlKey && !event.metaKey) return;
										event.preventDefault();
										const factor = event.deltaY < 0 ? 1.09 : 0.92;
										setPan((prev) => ({ ...prev, zoom: Math.max(0.45, Math.min(1.9, prev.zoom * factor)) }));
									},
								},
								// 左上角极轻提示
								h(
									"div",
									{
										style: {
											position: "absolute",
											left: T.space[6],
											top: T.space[5],
											fontSize: T.font.xs,
											color: T.color.textTertiary,
											pointerEvents: "none",
											zIndex: 3,
										},
									},
									`思维脉络 · ${layout.links.length} 条连线 · 拖拽节点微调`,
								),
								// 世界坐标层
								h(
									"div",
									{
										style: {
											position: "absolute",
											left: "50%",
											top: "50%",
											transform: `translate(${pan.x}px, ${pan.y}px) scale(${pan.zoom})`,
											transformOrigin: "0 0",
											width: 0,
											height: 0,
										},
									},
									// 极细 1px 暖灰微弯墨线
									h(
										"svg",
										{
											style: { position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" },
											width: 1,
											height: 1,
										},
										layout.links.map((lk, idx) => {
											const a = posNodes[lk.source];
											const b = posNodes[lk.target];
											if (!a || !b) return null;
											const hot = isFocusActive && (a.id === focusId || b.id === focusId);
											const dimmed = isFocusActive && !hot;
											const dx = b.x - a.x;
											const dy = b.y - a.y;
											const bend = (idx % 2 === 0 ? 1 : -1) * 0.12;
											const cx = (a.x + b.x) * 0.5 - dy * bend;
											const cy = (a.y + b.y) * 0.5 + dx * bend;
											return h("path", {
												key: `${a.id}-${b.id}`,
												d: `M ${a.x} ${a.y} Q ${cx} ${cy}, ${b.x} ${b.y}`,
												fill: "none",
												stroke: hot ? T.mindmap.edgeSemantic : lk.kind === "semantic" ? T.mindmap.edgeStrong : T.mindmap.edge,
												strokeWidth: hot ? 1.65 : lk.kind === "semantic" ? 1.15 : 0.9,
												strokeDasharray: lk.kind === "semantic" && !hot ? "3 3" : "none",
												strokeLinecap: "round",
												opacity: dimmed ? 0.14 : hot ? 0.95 : 0.72,
											});
										}),
									),
									// 精致纯文字圆角胶囊节点（零模糊、零发光球）
									posNodes.map((sn) => {
										const isSel = selected && selected.id === sn.id;
										const isHov = hoveredId === sn.id;
										const isNb = Boolean(focusNeighbors && focusNeighbors.has(sn.id));
										const active = isSel || isHov;
										const dimmed = isFocusActive && !active && !isNb;
										const color = sn.isSoul ? T.palette.accent : trackColor(sn.target);
										return h(
											"button",
											withFocus({
												key: sn.id,
												type: "button",
												className: "dmn-mm-card",
												style: {
													position: "absolute",
													left: `${sn.x}px`,
													top: `${sn.y}px`,
													transform: "translate(-50%, -50%)",
													maxWidth: sn.isSoul ? "132px" : "180px",
													height: `${sn.h}px`,
													padding: sn.isSoul ? `0 ${T.space[6]}` : `0 ${T.space[4]}`,
													borderRadius: T.radius.pill,
													border: `1px solid ${sn.isSoul || active ? T.palette.accent : isNb ? T.mindmap.accentBorder : T.border.base}`,
													background: active ? T.palette.accentSoft : sn.isSoul ? T.color.bgBase : T.color.bgLayer1,
													boxShadow: sn.isSoul || active ? T.shadow.cardHover : T.shadow.card,
													color: T.color.text,
													fontFamily: sn.isSoul ? T.serif : "inherit",
													fontSize: sn.isSoul ? T.font.md : T.font.xs,
													fontWeight: sn.isSoul || active || sn.node.pinned ? 600 : 400,
													cursor: "pointer",
													opacity: dimmed ? 0.22 : 1,
													display: "inline-flex",
													alignItems: "center",
													gap: T.space[2],
													zIndex: active ? 4 : sn.isSoul ? 3 : 2,
													transition: "opacity 160ms ease, border-color 160ms ease, background-color 160ms ease",
												},
												onMouseEnter: () => setHoveredId(sn.id),
												onMouseLeave: () => setHoveredId((p) => (p === sn.id ? "" : p)),
												onPointerDown: (event) => {
													event.stopPropagation();
													const prevOff = nodeOffsets[sn.id] || { dx: 0, dy: 0 };
													dragRef.current = {
														kind: "node",
														id: sn.id,
														x: event.clientX,
														y: event.clientY,
														origDx: prevOff.dx,
														origDy: prevOff.dy,
														moved: false,
													};
												},
												onClick: (event) => {
													event.stopPropagation();
													if (dragRef.current && dragRef.current.moved) return;
													setSelected(isSel ? null : sn.node);
												},
											}),
											h("span", {
												style: {
													width: T.space[3],
													height: T.space[3],
													borderRadius: T.radius.pill,
													background: color,
													flexShrink: 0,
												},
											}),
											h(
												"span",
												{ style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } },
												sn.isSoul ? "SOUL" : `${sn.node.pinned ? "★ " : ""}${sn.node.entry}`,
											),
										);
									}),
								),
							),

							// 右下角极简缩放胶囊（不遮挡视野）
							h(
								"div",
								{
									style: {
										position: "absolute",
										right: T.space[5],
										bottom: T.space[5],
										zIndex: 5,
										display: "inline-flex",
										alignItems: "center",
										gap: T.space[1],
										padding: T.space[1],
										borderRadius: T.radius.pill,
										background: T.mindmap.glass,
										border: `1px solid ${T.border.subtle}`,
										boxShadow: T.shadow.card,
									},
								},
								h(
									"button",
									withFocus({ type: "button", style: segBtn(false), onClick: () => setPan((p) => ({ ...p, zoom: Math.max(0.45, p.zoom * 0.86) })) }),
									"−",
								),
								h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary, minWidth: "36px", textAlign: "center" } }, `${Math.round(pan.zoom * 100)}%`),
								h(
									"button",
									withFocus({ type: "button", style: segBtn(false), onClick: () => setPan((p) => ({ ...p, zoom: Math.min(1.9, p.zoom * 1.15) })) }),
									"+",
								),
								h(
									"button",
									withFocus({
										type: "button",
										style: segBtn(false),
										onClick: () => {
											setNodeOffsets({});
											fitView();
										},
									}),
									"适应",
								),
							),

							// 右侧轻量 Claude 详情卡片
							selected
								? h(
										"aside",
										{
											className: "dmn-fade",
											style: {
												position: "absolute",
												top: T.space[5],
												right: T.space[5],
												width: "min(300px, 84%)",
												zIndex: 6,
												padding: `${T.space[6]} ${T.space[6]}`,
												borderRadius: T.radius.lg,
												background: T.color.bgBase,
												border: `1px solid ${T.border.base}`,
												boxShadow: T.shadow.pop,
											},
										},
										h(
											"div",
											{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: T.space[3] } },
											h(
												"span",
												{ style: { display: "inline-flex", alignItems: "center", gap: T.space[2], fontSize: T.font.xs, fontWeight: 600, color: selected.target === "soul" ? T.palette.accent : trackColor(selected.target) } },
												h("span", { style: { width: T.space[3], height: T.space[3], borderRadius: T.radius.pill, background: selected.target === "soul" ? T.palette.accent : trackColor(selected.target) } }),
												selected.target === "soul" ? "SOUL 核心人格" : trackLabel(selected.target),
											),
											h(
												"button",
												withFocus({ type: "button", style: { border: "none", background: "transparent", color: T.color.textTertiary, cursor: "pointer", fontSize: T.font.xs }, onClick: () => setSelected(null) }),
												"✕",
											),
										),
										h(
											"div",
											{ style: { fontSize: T.font.sm, lineHeight: T.line.relaxed, color: T.color.text, whiteSpace: "pre-wrap", maxHeight: "200px", overflowY: "auto", marginBottom: T.space[4] } },
											selected.entry,
										),
										selectedNeighbors.length > 0
											? h(
													"div",
													{ style: { borderTop: `1px solid ${T.border.subtle}`, paddingTop: T.space[3], marginBottom: T.space[4] } },
													h("div", { style: { fontSize: T.font.xs, color: T.color.textTertiary, marginBottom: T.space[2] } }, `脉络关联 (${selectedNeighbors.length})`),
													h(
														"div",
														{ style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
														selectedNeighbors.slice(0, 6).map((nb) =>
															h(
																"button",
																withFocus({
																	key: nb.id,
																	type: "button",
																	style: {
																		textAlign: "left",
																		padding: `${T.space[2]} ${T.space[3]}`,
																		borderRadius: T.radius.sm,
																		border: `1px solid ${T.border.subtle}`,
																		background: T.color.bgLayer1,
																		color: T.color.textSecondary,
																		fontSize: T.font.xs,
																		cursor: "pointer",
																		whiteSpace: "nowrap",
																		overflow: "hidden",
																		textOverflow: "ellipsis",
																	},
																	onClick: () => setSelected(nb),
																}),
																`${nb.target === "soul" ? "SOUL" : trackLabel(nb.target)} · ${nb.entry}`,
															),
														),
													),
												)
											: null,
										h(
											"div",
											{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: T.font.xs, color: T.color.textTertiary } },
											h("span", null, selected.target === "soul" ? "人格与原则" : `命中 ${selected.hits || 0} 次`),
											h(
												"button",
												withFocus({
													type: "button",
													style: { border: "none", background: "transparent", color: T.palette.accent, fontWeight: 600, fontSize: T.font.xs, cursor: "pointer" },
													onClick: () => {
														if (selected.target === "soul") onOpenSoul?.();
														else onOpenMemory?.(selected.target);
													},
												}),
												selected.target === "soul" ? "编辑 SOUL →" : "前往轨道 →",
											),
										),
									)
								: null,
						)
					: // ==================== 「总览」（Claude 编辑部 Bento 杂志墙） ====================
						h(
							"div",
							{ style: { display: "flex", flexDirection: "column", gap: T.space[6] } },
							h(
								"div",
								{
									style: {
										padding: `${T.space[6]} ${T.space[7]}`,
										borderRadius: T.radius.lg,
										background: T.color.bgBase,
										border: `1px solid ${T.border.subtle}`,
										borderLeft: `3px solid ${T.palette.accent}`,
										boxShadow: T.shadow.card,
										display: "flex",
										alignItems: "flex-start",
										justifyContent: "space-between",
										gap: T.space[6],
										flexWrap: "wrap",
									},
								},
								h(
									"div",
									{ style: { flex: "1 1 360px", minWidth: 0 } },
									h("div", { style: { fontFamily: T.serif, fontSize: T.font.lg, fontWeight: 600, color: T.color.text, marginBottom: T.space[2] } }, "SOUL · 人格与原则"),
									h("p", { style: { margin: 0, fontFamily: T.serif, fontSize: T.font.sm, lineHeight: T.line.relaxed, color: T.color.textSecondary } }, soulPreview),
								),
								h(
									"button",
									withFocus({
										type: "button",
										style: { padding: `${T.space[3]} ${T.space[5]}`, borderRadius: T.radius.md, border: `1px solid ${T.border.base}`, background: T.color.bgLayer1, color: T.color.text, fontSize: T.font.xs, cursor: "pointer" },
										onClick: () => onOpenSoul?.(),
									}),
									"编辑 SOUL →",
								),
							),
							bentoGroups.map((group) =>
								h(
									"div",
									{ key: group.key },
									h(
										"div",
										{ style: { display: "flex", alignItems: "center", gap: T.space[3], marginBottom: T.space[3], paddingBottom: T.space[2], borderBottom: `1px solid ${T.border.subtle}` } },
										h("span", { style: { width: T.space[3], height: T.space[3], borderRadius: T.radius.pill, background: trackColor(group.key) } }),
										h("span", { style: { fontFamily: T.serif, fontSize: T.font.md, fontWeight: 600, color: T.color.text } }, group.label),
										h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, `${group.items.length} 条`),
									),
									h(
										"div",
										{ style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(248px, 1fr))", gap: T.space[4] } },
										group.items.map((item) =>
											h(
												"button",
												withFocus({
													key: item.id,
													type: "button",
													className: "dmn-mm-card",
													style: {
														padding: `${T.space[5]} ${T.space[6]}`,
														borderRadius: T.radius.md,
														background: T.color.bgBase,
														border: `1px solid ${T.border.subtle}`,
														boxShadow: T.shadow.card,
														textAlign: "left",
														cursor: "pointer",
														color: T.color.text,
														fontSize: T.font.sm,
														lineHeight: T.line.base,
													},
													onClick: () => onOpenMemory?.(group.key),
												}),
												`${item.pinned ? "★ " : ""}${item.entry}`,
											),
										),
									),
								),
							),
						),
			);
		}

		/* ---------------------- Bear-style Minimal SOUL View ---------------------- */

		function SoulView({ soul, onChanged }) {
			const [draft, setDraft] = react.useState((soul && soul.content) || "");
			const [saving, setSaving] = react.useState(false);
			const [msg, setMsg] = react.useState("");
			const [err, setErr] = react.useState("");
			const [tray, setTray] = react.useState(""); // '' | 'templates' | 'history'

			react.useEffect(() => {
				if (soul && typeof soul.content === "string") setDraft(soul.content);
			}, [soul && soul.content]);

			const enabled = soul ? soul.enabled !== false : true;
			const dirty = draft.trim() !== String((soul && soul.content) || "").trim();
			const presets = Array.isArray(soul && soul.presets) ? soul.presets : [];
			const history = Array.isArray(soul && soul.history) ? soul.history : [];

			const runSoulAction = async (body, okText) => {
				setSaving(true);
				setMsg("");
				setErr("");
				try {
					const data = await fetchJson(API.soul, body);
					if (!data || data.ok === false) {
						setErr((data && data.error) || "操作失败");
					} else {
						if (data.soul) onChanged?.(data.soul);
						setMsg(okText);
					}
				} catch (e) {
					setErr((e && e.message) || String(e));
				} finally {
					setSaving(false);
				}
			};

			return h(
				"div",
				{
					className: "dmn-fade",
					"data-dsh-soul-view": "",
					style: { maxWidth: "700px", margin: "0 auto" },
				},
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[4], marginBottom: T.space[6] } },
					h(
						"div",
						{ style: { ...row, gap: T.space[4] } },
						h("span", { style: { fontFamily: T.serif, fontSize: T.font.display, fontWeight: 600 } }, "SOUL.md"),
						h(
							"button",
							withFocus({
								type: "button",
								className: "dmn-ghost",
								style: {
									...ghostBtn,
									opacity: 0.9,
									color: enabled ? T.palette.project : T.color.textTertiary,
								},
								disabled: saving,
								onClick: () => void runSoulAction({ action: "toggle", enabled: !enabled }, enabled ? "已暂停注入" : "已启用注入"),
							}),
							enabled ? "● 注入中" : "○ 已暂停",
						),
					),
					h(
						"div",
						{ style: { ...row, gap: T.space[3] } },
						h(
							"button",
							withFocus({
								type: "button",
								className: "dmn-ghost",
								style: { ...ghostBtn, opacity: tray === "templates" ? 1 : 0.65 },
								onClick: () => setTray(tray === "templates" ? "" : "templates"),
							}),
							"模板与导入",
						),
						h(
							"button",
							withFocus({
								type: "button",
								className: "dmn-ghost",
								style: { ...ghostBtn, opacity: tray === "history" ? 1 : 0.65 },
								onClick: () => setTray(tray === "history" ? "" : "history"),
							}),
							`历史（${history.length}）`,
						),
					),
				),
				tray === "templates"
					? h(
							"div",
							{
								className: "dmn-fade",
								style: {
									padding: `${T.space[5]} ${T.space[6]}`,
									marginBottom: T.space[6],
									borderRadius: T.radius.lg,
									border: `1px solid ${T.border.subtle}`,
									background: T.color.bgLayer1,
								},
							},
							soul && soul.hermes_available
								? h(
										"div",
										{ style: { ...row, justifyContent: "space-between", paddingBottom: T.space[4], marginBottom: T.space[4], borderBottom: `1px solid ${T.border.subtle}` } },
										h("span", { style: { fontSize: T.font.sm } }, "检测到本机 ~/.hermes/SOUL.md"),
										h(
											"button",
											withFocus({
												type: "button",
												className: "dmn-primary",
												style: primaryBtn,
												disabled: saving,
												onClick: () => {
													void runSoulAction({ action: "import_hermes" }, "已导入本机 Hermes SOUL.md");
													setTray("");
												},
											}),
											"一键导入",
										),
									)
								: null,
							presets.map((preset) =>
								h(
									"button",
									withFocus({
										key: preset.id,
										type: "button",
										className: "dmn-ghost",
										style: {
											display: "block",
											width: "100%",
											textAlign: "left",
											font: "inherit",
											padding: `${T.space[3]} ${T.space[4]}`,
											border: "none",
											borderRadius: T.radius.md,
											background: "transparent",
											color: "inherit",
											cursor: "pointer",
										},
										onClick: () => {
											setDraft(preset.content);
											setTray("");
										},
									}),
									h("div", { style: { fontSize: T.font.sm, fontWeight: 600 } }, preset.name),
									h("div", { style: muted }, preset.tagline),
								),
							),
						)
					: null,
				tray === "history"
					? h(
							"div",
							{
								className: "dmn-fade",
								style: {
									padding: `${T.space[5]} ${T.space[6]}`,
									marginBottom: T.space[6],
									borderRadius: T.radius.lg,
									border: `1px solid ${T.border.subtle}`,
									background: T.color.bgLayer1,
								},
							},
							history.length === 0
								? h("div", { style: muted }, "暂无历史版本，保存后会自动留下快照。")
								: history.slice(0, 8).map((item) =>
										h(
											"div",
											{
												key: item.id,
												style: { ...row, justifyContent: "space-between", padding: `${T.space[2]} 0`, borderBottom: `1px solid ${T.border.subtle}` },
											},
											h("span", { style: muted }, `${formatClock(item.saved_at)} · ${item.chars} 字`),
											h(
												"button",
												withFocus({
													type: "button",
													className: "dmn-ghost",
													style: ghostBtn,
													disabled: saving,
													onClick: () => {
														void runSoulAction({ action: "restore", id: item.id }, "已恢复历史版本");
														setTray("");
													},
												}),
												"恢复",
											),
										),
									),
						)
					: null,
				h("textarea", {
					className: "dmn-plain-input",
					style: {
						width: "100%",
						boxSizing: "border-box",
						minHeight: "220px",
						height: "min(340px, calc(100vh - 300px))",
						resize: "none",
						font: "inherit",
						fontSize: T.font.lg,
						lineHeight: T.line.loose,
						color: "inherit",
						background: "transparent",
						border: "none",
						borderTop: `1px solid ${T.border.subtle}`,
						borderBottom: `1px solid ${T.border.subtle}`,
						padding: `${T.space[7]} ${T.space[1]}`,
						outline: "none",
						boxShadow: "none",
					},
					value: draft,
					placeholder: "写下你希望助手始终秉持的人格、表达风格、沟通原则与边界…",
					"aria-label": "SOUL 人格内容",
					onChange: (e) => setDraft(e.target.value),
					onKeyDown: (e) => {
						if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
							e.preventDefault();
							if (dirty && !saving) void runSoulAction({ action: "save", content: draft }, "已保存 SOUL.md");
						}
					},
				}),
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", marginTop: T.space[5] } },
					h(
						"span",
						{ style: muted },
						msg ? msg : err ? err : `${draft.trim().length} / ${(soul && soul.limit) || 8000} 字符 · ⌘S 保存`,
					),
					h(
						"button",
						withFocus({
							type: "button",
							className: "dmn-primary",
							style: { ...primaryBtn, borderRadius: T.radius.pill, padding: `${T.space[2]} ${T.space[7]}`, opacity: dirty && !saving ? 1 : 0.4 },
							disabled: !dirty || saving,
							onClick: () => void runSoulAction({ action: "save", content: draft }, "已保存 SOUL.md ✓"),
						}),
						saving ? "保存中…" : "保存",
					),
				),
			);
		}

		/* -------------------- Claude Settings: Memory Engine Console -------------------- */

		function EngineConsoleSection({ engine, lastRecall, onRefreshed }) {
			const [info, setInfo] = react.useState(null);
			const [showConfig, setShowConfig] = react.useState(false);
			const [working, setWorking] = react.useState("");
			const [feedback, setFeedback] = react.useState("");
			const [errMsg, setErrMsg] = react.useState("");
			const [insights, setInsights] = react.useState([]);
			const [form, setForm] = react.useState({
				embedMode: "local-hrr",
				embeddingEndpoint: "",
				embeddingModel: "",
				embeddingApiKey: "",
				auxEndpoint: "",
				auxModel: "gpt-4o-mini",
				auxApiKey: "",
				maxAuxCallsPerDay: 60,
			});

			const loadEngine = react.useCallback(async () => {
				try {
					const data = await fetchJson(API.engine);
					if (data && data.ok !== false) {
						setInfo(data);
						if (data.config) {
							setForm((prev) => ({
								...prev,
								embedMode: data.config.embedMode || "local-hrr",
								embeddingEndpoint: data.config.embeddingEndpoint || "",
								embeddingModel: data.config.embeddingModel || "",
								auxEndpoint: data.config.auxEndpoint || "",
								auxModel: data.config.auxModel || "gpt-4o-mini",
								maxAuxCallsPerDay: data.config.maxAuxCallsPerDay ?? 60,
							}));
						}
					}
				} catch {
					/* 降级：仅使用 state.engine */
				}
			}, []);

			react.useEffect(() => {
				void loadEngine();
			}, [loadEngine]);

			const stats = (info && info.stats) || engine || { facts: 0, sessions: 0, messages: 0, embeddings: 0, checkpoints: 0 };
			const cfg = (info && info.config) || { embedMode: "local-hrr", embeddingModel: "local-hrr-256", maxAuxCallsPerDay: 60, auxCallsToday: 0 };
			const recall = (info && info.lastRecall && info.lastRecall.count > 0 ? info.lastRecall : lastRecall) || null;

			const runAction = async (action, payload = {}) => {
				setWorking(action);
				setErrMsg("");
				setFeedback("");
				try {
					const res = await fetchJson(API.engine, { action, ...payload });
					if (res && res.ok === false) {
						setErrMsg(res.error || "操作失败");
						return;
					}
					if (action === "reindex") {
						setFeedback(`已重建 ${res.factsIndexed ?? 0} 条语义向量与 ${res.graphLinks ?? 0} 条实体图谱关联`);
					} else if (action === "reflect") {
						const list = Array.isArray(res.insights) ? res.insights : [];
						setInsights(list);
						setFeedback(
							list.length
								? `反思完成（${res.mode === "llm" ? "LLM 深度归纳" : "本地聚簇归纳"}）：提炼 ${list.length} 条洞察，可直接采纳或丢弃`
								: "当前暂无可提炼的新洞察",
						);
					} else if (action === "save") {
						setFeedback("引擎配置已保存并热生效");
						setForm((prev) => ({ ...prev, embeddingApiKey: "", auxApiKey: "" }));
					}
					await loadEngine();
					onRefreshed?.();
				} catch (e) {
					setErrMsg((e && e.message) || String(e));
				} finally {
					setWorking("");
				}
			};

			const acceptInsight = async (ins, index) => {
				const target = ins.track || "memory";
				setWorking(`accept-${index}`);
				setErrMsg("");
				setFeedback("");
				try {
					const res = await fetchJson(API.write, { target, action: "add", content: ins.summary });
					if (res && res.ok === false) {
						setErrMsg(res.error || "采纳失败");
						return;
					}
					setInsights((prev) => prev.filter((_, idx) => idx !== index));
					setFeedback(`已采纳并写入「${trackLabel(target)}」轨道`);
					await loadEngine();
					onRefreshed?.();
				} catch (e) {
					setErrMsg((e && e.message) || String(e));
				} finally {
					setWorking("");
				}
			};

			const fieldInput = {
				width: "100%",
				boxSizing: "border-box",
				padding: `${T.space[3]} ${T.space[4]}`,
				borderRadius: T.radius.md,
				border: `1px solid ${T.border.base}`,
				background: T.color.bgBase,
				color: T.color.text,
				font: "inherit",
				fontSize: T.font.xs,
			};

			return h(
				"section",
				{
					style: {
						padding: `${T.space[6]} ${T.space[7]}`,
						borderRadius: T.radius.lg,
						background: T.color.bgBase,
						border: `1px solid ${T.border.subtle}`,
						boxShadow: T.shadow.card,
						display: "flex",
						flexDirection: "column",
						gap: T.space[5],
					},
				},
				// 标题与向量模式徽章
				h(
					"div",
					{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
					h(
						"div",
						{ style: { display: "flex", alignItems: "center", gap: T.space[3] } },
						h("span", { style: { fontFamily: T.serif, fontSize: T.font.lg, fontWeight: 600, color: T.color.text } }, "记忆引擎"),
						h(
							"span",
							{
								style: {
									fontSize: T.font.xs,
									padding: `${T.space[1]} ${T.space[3]}`,
									borderRadius: T.radius.pill,
									background: T.palette.accentSoft,
									color: T.palette.accent,
									fontWeight: 500,
								},
							},
							cfg.embedMode === "http" ? `HTTP · ${cfg.embeddingModel || "custom"}` : "本地 HRR-256 + FTS5",
						),
					),
					h(
						"div",
						{ style: { display: "inline-flex", alignItems: "center", gap: T.space[2], flexWrap: "wrap" } },
						h(
							"button",
							withFocus({
								type: "button",
								style: ghostBtn,
								disabled: Boolean(working),
								onClick: () => void runAction("reindex"),
							}),
							working === "reindex" ? "重建中…" : "重建向量索引",
						),
						h(
							"button",
							withFocus({
								type: "button",
								style: { ...primaryBtn, borderRadius: T.radius.md },
								disabled: Boolean(working),
								onClick: () => void runAction("reflect", { enqueueSuggestions: false }),
							}),
							working === "reflect" ? "反思中…" : "立即反思",
						),
					),
				),

				// 极简指标行
				h(
					"div",
					{
						style: {
							display: "flex",
							flexWrap: "wrap",
							gap: T.space[5],
							padding: `${T.space[4]} ${T.space[5]}`,
							borderRadius: T.radius.md,
							background: T.color.bgLayer1,
							fontSize: T.font.xs,
							color: T.color.textSecondary,
						},
					},
					h("span", null, `事实 ${stats.facts ?? 0}`),
					h("span", null, `历史会话 ${stats.sessions ?? 0}`),
					h("span", null, `会话消息 ${stats.messages ?? 0}`),
					h("span", null, `语义向量 ${stats.embeddings ?? 0}`),
					h("span", null, `压缩检查点 ${stats.checkpoints ?? 0}`),
					h("span", { style: { color: T.color.textTertiary } }, `L2 预算 ${cfg.auxCallsToday ?? 0}/${cfg.maxAuxCallsPerDay ?? 60}`),
				),

				feedback ? h("div", { style: { fontSize: T.font.xs, color: T.color.success } }, feedback) : null,
				errMsg ? h("div", { style: { fontSize: T.font.xs, color: T.color.danger } }, errMsg) : null,

				// 反思洞察预览
				insights.length > 0
					? h(
							"div",
							{ style: { display: "flex", flexDirection: "column", gap: T.space[2], paddingTop: T.space[2], borderTop: `1px solid ${T.border.subtle}` } },
							h("div", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, "最新认知反思"),
							insights.map((ins, i) =>
								h(
									"div",
									{
										key: `ins-${i}`,
										style: {
											padding: `${T.space[4]} ${T.space[5]}`,
											borderRadius: T.radius.md,
											background: T.color.bgLayer1,
											border: `1px solid ${T.border.subtle}`,
											display: "flex",
											alignItems: "flex-start",
											justifyContent: "space-between",
											gap: T.space[4],
										},
									},
									h(
										"div",
										{ style: { flex: 1, minWidth: 0, fontSize: T.font.xs, lineHeight: T.line.base, color: T.color.text } },
										h("strong", { style: { color: T.palette.accent, marginRight: T.space[2] } }, ins.title || "洞察"),
										ins.summary,
									),
									h(
										"div",
										{ style: { display: "inline-flex", alignItems: "center", gap: T.space[2], flexShrink: 0 } },
										h(
											"button",
											withFocus({
												type: "button",
												style: { ...primaryBtn, padding: `${T.space[1]} ${T.space[4]}`, fontSize: T.font.xs, borderRadius: T.radius.sm },
												disabled: Boolean(working),
												onClick: () => void acceptInsight(ins, i),
											}),
											working === `accept-${i}` ? "写入中…" : "采纳",
										),
										h(
											"button",
											withFocus({
												type: "button",
												style: { ...ghostBtn, padding: `${T.space[1]} ${T.space[3]}`, fontSize: T.font.xs, borderRadius: T.radius.sm },
												disabled: Boolean(working),
												onClick: () => setInsights((prev) => prev.filter((_, idx) => idx !== i)),
											}),
											"丢弃",
										),
									),
								),
							),
						)
					: null,

				// 本轮 Auto-Prefetch 召回明细
				recall && Array.isArray(recall.items) && recall.items.length > 0
					? h(
							"div",
							{ style: { display: "flex", flexDirection: "column", gap: T.space[2], paddingTop: T.space[2], borderTop: `1px solid ${T.border.subtle}` } },
							h(
								"div",
								{ style: { fontSize: T.font.xs, color: T.color.textTertiary } },
								`最近一次自动召回（${recall.count} 条${recall.query ? ` · “${recall.query.slice(0, 32)}”` : ""}）`,
							),
							recall.items.map((it, idx) =>
								h(
									"div",
									{
										key: `rc-${idx}`,
										style: {
											fontSize: T.font.xs,
											color: T.color.textSecondary,
											padding: `${T.space[2]} ${T.space[3]}`,
											borderRadius: T.radius.sm,
											background: T.color.bgLayer1,
										},
									},
									`${it.kind === "session" ? "[历史会话]" : it.kind === "checkpoint" ? "[压缩恢复]" : `[${trackLabel(it.track)}]`} ${it.text}`,
								),
							),
						)
					: null,

				// 折叠式外部 Embedding / L2 辅助模型配置
				h(
					"div",
					{ style: { borderTop: `1px solid ${T.border.subtle}`, paddingTop: T.space[3] } },
					h(
						"button",
						withFocus({
							type: "button",
							style: { border: "none", background: "transparent", padding: 0, color: T.color.textSecondary, fontSize: T.font.xs, fontWeight: 500, cursor: "pointer" },
							onClick: () => setShowConfig(!showConfig),
						}),
						showConfig ? "▾ 收起外部模型配置" : "▸ 配置外部 Embedding / L2 辅助模型（可选）",
					),
					showConfig
						? h(
								"div",
								{ style: { marginTop: T.space[4], display: "flex", flexDirection: "column", gap: T.space[3] } },
								h(
									"div",
									{ style: { display: "flex", gap: T.space[3], alignItems: "center", fontSize: T.font.xs } },
									h("span", { style: { color: T.color.textSecondary } }, "向量模式："),
									h(
										"button",
										withFocus({
											type: "button",
											style: {
												...pillChip,
												cursor: "pointer",
												borderColor: form.embedMode === "local-hrr" ? T.palette.accent : T.border.subtle,
												color: form.embedMode === "local-hrr" ? T.palette.accent : T.color.textSecondary,
											},
											onClick: () => setForm((f) => ({ ...f, embedMode: "local-hrr" })),
										}),
										"本地 HRR-256（零依赖）",
									),
									h(
										"button",
										withFocus({
											type: "button",
											style: {
												...pillChip,
												cursor: "pointer",
												borderColor: form.embedMode === "http" ? T.palette.accent : T.border.subtle,
												color: form.embedMode === "http" ? T.palette.accent : T.color.textSecondary,
											},
											onClick: () => setForm((f) => ({ ...f, embedMode: "http" })),
										}),
										"外部 HTTP Embedding",
									),
								),
								form.embedMode === "http"
									? h(
											"div",
											{ style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: T.space[3] } },
											h("input", {
												type: "text",
												style: fieldInput,
												placeholder: "Embedding Endpoint (OpenAI/Ollama)",
												value: form.embeddingEndpoint,
												onChange: (e) => setForm((f) => ({ ...f, embeddingEndpoint: e.target.value })),
											}),
											h("input", {
												type: "text",
												style: fieldInput,
												placeholder: "Embedding Model (如 bge-m3)",
												value: form.embeddingModel,
												onChange: (e) => setForm((f) => ({ ...f, embeddingModel: e.target.value })),
											}),
											h("input", {
												type: "password",
												style: { ...fieldInput, gridColumn: "1 / -1" },
												placeholder: cfg.hasEmbeddingKey ? "Embedding API Key（已配置，留空保持不变）" : "Embedding API Key（可选）",
												value: form.embeddingApiKey,
												onChange: (e) => setForm((f) => ({ ...f, embeddingApiKey: e.target.value })),
											}),
										)
									: null,
								h(
									"div",
									{ style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: T.space[3] } },
									h("input", {
										type: "text",
										style: fieldInput,
										placeholder: "L2 辅助模型 Endpoint (/v1/chat/completions)",
										value: form.auxEndpoint,
										onChange: (e) => setForm((f) => ({ ...f, auxEndpoint: e.target.value })),
									}),
									h("input", {
										type: "text",
										style: fieldInput,
										placeholder: "L2 模型名 (如 deepseek-chat / gpt-4o-mini)",
										value: form.auxModel,
										onChange: (e) => setForm((f) => ({ ...f, auxModel: e.target.value })),
									}),
									h("input", {
										type: "password",
										style: fieldInput,
										placeholder: cfg.hasAuxKey ? "L2 API Key（已配置，留空保持不变）" : "L2 API Key（可选）",
										value: form.auxApiKey,
										onChange: (e) => setForm((f) => ({ ...f, auxApiKey: e.target.value })),
									}),
									h("input", {
										type: "number",
										style: fieldInput,
										placeholder: "每日 L2 上限 (默认 60)",
										value: String(form.maxAuxCallsPerDay),
										onChange: (e) => setForm((f) => ({ ...f, maxAuxCallsPerDay: Number(e.target.value) || 0 })),
									}),
								),
								h(
									"div",
									{ style: { display: "flex", justifyContent: "flex-end" } },
									h(
										"button",
										withFocus({
											type: "button",
											style: { ...primaryBtn, borderRadius: T.radius.md },
											disabled: Boolean(working),
											onClick: () => void runAction("save", form),
										}),
										working === "save" ? "保存中…" : "保存引擎配置",
									),
								),
							)
						: null,
				),
			);
		}

		function PanelPage() {
			const [state, setState] = react.useState(null);
			const [error, setError] = react.useState("");
			const [busy, setBusy] = react.useState(false);
			const [busyKey, setBusyKey] = react.useState("");
			const [notice, setNotice] = react.useState("");
			const [activeTrack, setActiveTrack] = react.useState(null);
			const [editingCount, setEditingCount] = react.useState(0);
			const editingCountRef = react.useRef(0);
			const [savedKey, setSavedKey] = react.useState("");
			const [query, setQuery] = react.useState("");
			const [searchState, setSearchState] = react.useState({ status: "", results: [], error: "" });
			const [undoEntry, setUndoEntry] = react.useState(null);
			const [undoState, setUndoState] = react.useState("");
			const [drawerOpen, setDrawerOpen] = react.useState(false);
			const [drawerSection, setDrawerSection] = react.useState("history");
			const [pageLimit, setPageLimit] = react.useState(PAGE_SIZE);
			const [searchTarget, setSearchTarget] = react.useState("");
			const [searchScope, setSearchScope] = react.useState("current");
			const [graphData, setGraphData] = react.useState(null);
			const [constellationMode, setConstellationMode] = react.useState("normal");
			const [soulData, setSoulData] = react.useState(null);
			const [mainView, setMainView] = react.useState(typeof document !== "undefined" ? "constellation" : "memory");
			const undoTimerRef = react.useRef(null);
			const stateSigRef = react.useRef("");
			const undoDoneTimerRef = react.useRef(null);

			const applyState = react.useCallback((next) => {
				stateSigRef.current = JSON.stringify(next);
				setState(next);
			}, []);

			const onEditingChange = react.useCallback((delta) => {
				const next = Math.max(0, editingCountRef.current + delta);
				editingCountRef.current = next;
				setEditingCount(next);
			}, []);

			react.useEffect(() => {
				if (!savedKey) return undefined;
				const timer = setTimeout(() => setSavedKey(""), 2000);
				return () => clearTimeout(timer);
			}, [savedKey]);

			react.useEffect(
				() => () => {
					if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
					if (undoDoneTimerRef.current) clearTimeout(undoDoneTimerRef.current);
				},
				[],
			);

			const clearSearch = react.useCallback(() => {
				setQuery("");
				setSearchState({ status: "", results: [], error: "" });
			}, []);

			const runSearch = react.useCallback(async () => {
				const text = query.trim();
				if (!text) return;
				setSearchState({ status: "loading", results: [], error: "" });
				try {
					const qs = new URLSearchParams({ q: text, limit: "20" });
					if (searchTarget) qs.set("target", searchTarget);
					if (searchScope === "all" && searchTarget !== "sessions") qs.set("scope", "all");
					const data = await fetchJson(`${API.search}?${qs.toString()}`);
					const results = Array.isArray(data && data.results) ? data.results : [];
					setSearchState({ status: "done", results, error: "" });
				} catch (err) {
					setSearchState({
						status: "error",
						results: [],
						error: err && err.message ? err.message : String(err),
					});
				}
			}, [query, searchTarget, searchScope]);

			const handleDeleted = react.useCallback(({ target, text, position }) => {
				if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
				if (undoDoneTimerRef.current) clearTimeout(undoDoneTimerRef.current);
				setUndoEntry({ target, text, position });
				setUndoState("");
				undoTimerRef.current = setTimeout(() => {
					setUndoEntry(null);
					setUndoState("");
				}, 5000);
			}, []);

			const refresh = react.useCallback(async (silent = false) => {
				try {
					const data = await fetchJson(API.state);
					const sig = JSON.stringify(data);
					if (sig === stateSigRef.current) return data;
					stateSigRef.current = sig;
					setState(data);
					setError("");
					return data;
				} catch (err) {
					if (!silent) setError(err && err.message ? err.message : String(err));
					return null;
				}
			}, []);

			react.useEffect(() => {
				void refresh();
			}, [refresh]);

			react.useEffect(() => {
				if (!state) return undefined;
				let alive = true;
				fetchJson(API.graph)
					.then((data) => {
						if (alive && data && data.ok !== false && Array.isArray(data.nodes)) setGraphData(data);
					})
					.catch(() => {
						/* 降级：保留已有 */
					});
				fetchJson(API.soul)
					.then((data) => {
						if (alive && data && data.ok !== false && data.soul) setSoulData(data.soul);
					})
					.catch(() => {
						/* 降级：无 SOUL 服务 */
					});
				return () => {
					alive = false;
				};
			}, [state]);

			react.useEffect(() => {
				if (typeof window === "undefined" || typeof document === "undefined") return undefined;
				const timer = setInterval(() => {
					if (editingCountRef.current > 0) return;
					void refresh(true);
				}, 10000);
				const onFocus = () => {
					if (editingCountRef.current > 0) return;
					void refresh(true);
				};
				const onVisibilityChange = () => {
					if (editingCountRef.current > 0) return;
					if (document.visibilityState === "visible") void refresh(true);
				};
				window.addEventListener("focus", onFocus);
				document.addEventListener("visibilitychange", onVisibilityChange);
				return () => {
					clearInterval(timer);
					window.removeEventListener("focus", onFocus);
					document.removeEventListener("visibilitychange", onVisibilityChange);
				};
			}, [refresh]);

			const applyResult = react.useCallback(
				async (promise, key = "") => {
					if (key) setBusyKey(key);
					else setBusy(true);
					if (!key) setNotice("");
					try {
						const data = await promise;
						if (data && data.ok === false) {
							const message = data.error || "写入失败";
							if (!key) setError(message);
							return { ok: false, error: message };
						}
						if (data && data.state) applyState(data.state);
						else await refresh();
						if (!key) {
							setError("");
							setNotice("已保存");
						}
						return { ok: true };
					} catch (err) {
						const message = err && err.message ? err.message : String(err);
						if (!key) setError(message);
						return { ok: false, error: message };
					} finally {
						if (key) setBusyKey("");
						else setBusy(false);
					}
				},
				[refresh],
			);

			const onWrite = react.useCallback(
				async (body, key = "") => {
					const result = await applyResult(fetchJson(API.write, body), key);
					if (key && result && result.ok && body && body.action === "patch") {
						setSavedKey(`${body.target}:${body.content}`);
					}
					return result;
				},
				[applyResult],
			);

			const handleUndo = react.useCallback(async () => {
				if (!undoEntry) return;
				setUndoState("undoing");
				const result = await onWrite({
					target: undoEntry.target,
					action: "restore",
					content: undoEntry.text,
					position: undoEntry.position,
				});
				if (!result || result.ok === false) {
					setUndoState((result && result.error) || "撤销失败");
					return;
				}
				if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
				if (undoDoneTimerRef.current) clearTimeout(undoDoneTimerRef.current);
				setUndoEntry(null);
				setUndoState("done");
				undoDoneTimerRef.current = setTimeout(() => setUndoState(""), 2000);
			}, [undoEntry, onWrite]);

			const onAddEntry = react.useCallback(
				async (body) => {
					try {
						const data = await fetchJson(API.write, body);
						if (data && data.ok === false) return { ok: false, error: data.error || "写入失败" };
						if (data && data.state) setState(data.state);
						else await refresh();
						return { ok: true };
					} catch (err) {
						return { ok: false, error: err && err.message ? err.message : String(err) };
					}
				},
				[refresh],
			);

			const onDecide = react.useCallback(
				(body) => applyResult(fetchJson(API.pending, body)),
				[applyResult],
			);

			const onSuggest = react.useCallback(
				(body) => applyResult(fetchJson(API.suggestions, body)),
				[applyResult],
			);

			const onPin = react.useCallback(
				async (target, entry, pinned, key) => {
					setBusyKey(key || "");
					try {
						const data = await fetchJson(API.pin, { target, entry, pinned });
						if (data && data.ok !== false && data.state) applyState(data.state);
						return data;
					} catch (err) {
						return { ok: false, error: err && err.message ? err.message : String(err) };
					} finally {
						setBusyKey("");
					}
				},
				[applyState],
			);

			if (!state) {
				return h(
					"div",
					{ style: { padding: `${T.space[10]} ${T.space[12]}`, opacity: 0.7 } },
					error ? `加载失败：${error}` : "加载记忆…",
				);
			}

			const tracks = TRACK_META.filter((meta) => state.targets && state.targets[meta.key]).map((meta) => {
				const view = state.targets[meta.key];
				return { key: meta.key, label: meta.label, count: view.entries.length, percent: view.percent };
			});
			const activeKey = tracks.some((track) => track.key === activeTrack) ? activeTrack : tracks[0] && tracks[0].key;
			const activeMeta = TRACK_META.find((meta) => meta.key === activeKey) || TRACK_META[0];
			const activeView = activeKey && state.targets ? state.targets[activeKey] : null;
			const pendingCount = Array.isArray(state.pending) ? state.pending.length : 0;
			const reviewCount = Array.isArray(state.reviews) ? state.reviews.length : 0;
			const writeCount = Array.isArray(state.writes) ? state.writes.length : 0;
			const conflictCount = Array.isArray(state.conflicts) ? state.conflicts.length : 0;
			const searchResults = searchState && Array.isArray(searchState.results) ? searchState.results : [];
			const totalCount = tracks.reduce((sum, track) => sum + track.count, 0);
			const injectionKeys = ["memory", "user", "key"].filter((key) => state.targets && state.targets[key]);
			const injectionDetail = ["memory", "user", "key"]
				.map((key) => {
					const view = state.targets && state.targets[key];
					return `${TARGET_LABELS[key]} ${Math.round((view && view.percent) || 0)}%`;
				})
				.join(" · ");
			const injectionMax = injectionKeys.reduce(
				(max, key) => Math.max(max, (state.targets[key] && state.targets[key].percent) || 0),
				0,
			);
			const diagnosticCount = reviewCount + writeCount + conflictCount;
			const openDrawer = () => {
				const next = reviewCount + writeCount > 0 ? "history" : conflictCount > 0 ? "conflicts" : "sync";
				setDrawerSection(next);
				setDrawerOpen(true);
			};
			const drawerBody =
				drawerSection === "conflicts"
					? conflictCount
						? h(ConflictsSection, { items: state.conflicts })
						: h("p", { style: drawerEmpty }, "暂无冲突。")
					: drawerSection === "sync"
						? h(SyncSection, { busy, onMerged: refresh })
						: reviewCount || writeCount
							? h(
									"div",
									null,
									reviewCount ? h(ReviewsSection, { items: state.reviews }) : null,
									writeCount ? h(WritesSection, { items: state.writes, busy, onWrite }) : null,
								)
							: h("p", { style: drawerEmpty }, "暂无记录。");

			const navBar = {
				display: "inline-flex",
				alignItems: "center",
				gap: T.space[5],
			};
			const navBtn = (active) => ({
				font: "inherit",
				fontSize: T.font.sm,
				fontWeight: active ? 600 : 400,
				padding: `${T.space[2]} ${T.space[1]}`,
				border: "none",
				borderBottom: active ? `2px solid ${T.palette.accent}` : "2px solid transparent",
				background: "transparent",
				color: active ? T.color.text : T.color.textTertiary,
				cursor: "pointer",
			});

			return h(
				"div",
				{ "data-dsh-memory-notes-view": "", style: panel },
				// 极简顶栏：品牌 + 四视图切换 + 精简状态与操作（零重复数字）
				h(
					"header",
					{
						style: {
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							flexWrap: "wrap",
							gap: T.space[5],
							marginBottom: T.space[6],
							paddingBottom: T.space[5],
							borderBottom: `1px solid ${T.border.subtle}`,
						},
					},
					h(
						"div",
						{ style: { ...row, gap: T.space[6], flexWrap: "wrap" } },
						h(
							"span",
							{ style: { ...title, display: "inline-flex", alignItems: "center", gap: T.space[3] } },
							h(BrainIcon, { size: 17 }),
							"记忆",
						),
						h(
							"nav",
							{ style: navBar, "aria-label": "主视图切换" },
							h("button", withFocus({ type: "button", style: navBtn(mainView === "constellation"), onClick: () => setMainView("constellation") }), "导图"),
							h("button", withFocus({ type: "button", style: navBtn(mainView === "memory"), onClick: () => setMainView("memory") }), "条目"),
							h("button", withFocus({ type: "button", style: navBtn(mainView === "soul"), onClick: () => setMainView("soul") }), "SOUL"),
							h("button", withFocus({ type: "button", style: navBtn(mainView === "system"), onClick: () => setMainView("system") }), "设置"),
						),
					),
					h(
						"div",
						{ style: statGroup },
						totalCount > 0 ? h("span", { style: statText }, `共 ${totalCount} 条`) : null,
						injectionKeys.length > 0
							? h(
									"span",
									{
										role: "img",
										title: injectionDetail,
										"aria-label": injectionDetail,
										style: budgetRing(injectionMax),
									},
									h("span", { style: budgetRingHole }),
								)
							: null,
						pendingCount > 0 ? h("span", { style: { ...statText, color: T.color.danger, fontWeight: 600 } }, `待确认 ${pendingCount}`) : null,
						state.lastRecall && state.lastRecall.count > 0
							? h(
									"button",
									withFocus({
										type: "button",
										style: {
											...pillChip,
											font: "inherit",
											fontSize: T.font.xs,
											cursor: "pointer",
											borderColor: T.mindmap.accentBorder,
											background: T.palette.accentSoft,
											color: T.palette.accent,
											fontWeight: 500,
										},
										title: "查看本轮自动召回明细",
										onClick: () => setMainView("memory"),
									}),
									`已召回 ${state.lastRecall.count} 条`,
								)
							: null,
						notice && !error ? h("span", { style: statText }, notice) : null,
						h(
							"button",
							withFocus({
								style: ghostBtn,
								"aria-label": "打开诊断面板",
								title: "回顾与变更历史 · 冲突 · 同步",
								onClick: openDrawer,
							}),
							h(ClockIcon, { size: 12 }),
							"历史 / 同步",
							diagnosticCount > 0 ? h("span", { style: statBadge }, String(diagnosticCount)) : null,
						),
						h(
							"button",
							withFocus({
								style: ghostBtn,
								disabled: busy,
								"aria-label": "刷新记忆面板",
								onClick: () => {
									void refresh();
								},
							}),
							h(RefreshIcon, { size: 12 }),
							busy ? "刷新中…" : "刷新",
						),
					),
				),
				error ? h("div", { style: { ...muted, color: T.color.danger, marginBottom: T.space[5] } }, error) : null,
				// 视图 1：Claude 暖纸风文字思维导图 / 记忆网格
				mainView === "constellation"
					? h(MemoryMindMapView, {
							graph: graphData,
							soul: soulData,
							fullScreen: true,
							onOpenMemory: (target) => {
								if (target && state.targets && state.targets[target]) setActiveTrack(target);
								setMainView("memory");
							},
							onOpenSoul: () => setMainView("soul"),
						})
					: null,
				// 视图 3：SOUL 人格管理
				mainView === "soul"
					? h(SoulView, {
							soul: soulData,
							onChanged: (nextSoul) => {
								setSoulData(nextSoul);
								fetchJson(API.graph).then((d) => {
									if (d && d.ok !== false && Array.isArray(d.nodes)) setGraphData(d);
								}).catch(() => {});
							},
						})
					: null,
				// 视图 4：设置（同步 / 冲突 / 历史汇总，Claude Settings 居中单栏）
				mainView === "system"
					? h(
							"div",
							{ style: { maxWidth: "680px", margin: "0 auto", display: "flex", flexDirection: "column", gap: T.space[7] } },
							h(SyncSection, { busy, onMerged: refresh }),
							conflictCount > 0 ? h(ConflictsSection, { items: state.conflicts }) : null,
							reviewCount > 0 ? h(ReviewsSection, { items: state.reviews }) : null,
							writeCount > 0 ? h(WritesSection, { items: state.writes, busy, onWrite }) : null,
						)
					: null,
				// 视图 2：「条目」（顶部记忆引擎控制台 + 左侧 180px 轻量轨道栏 + 右侧 680px 阅读流与建议队列）
				mainView === "memory"
					? h(
							"div",
							{ style: { display: "flex", flexDirection: "column", gap: T.space[7] } },
							h(EngineConsoleSection, { engine: state.engine, lastRecall: state.lastRecall, onRefreshed: refresh }),
							h(
								"div",
								{
									style: {
										display: "grid",
										gridTemplateColumns: "180px minmax(0, 1fr)",
										gap: T.space[10],
										alignItems: "start",
									},
								},
							h(
								"aside",
								{ style: { position: "sticky", top: T.space[4] } },
								h(TrackTabs, {
									tracks,
									active: activeKey,
									vertical: true,
									onSelect: (key) => {
										setActiveTrack(key);
										setPageLimit(PAGE_SIZE);
									},
								}),
							),
							h(
								"div",
								{ style: { maxWidth: "680px", width: "100%", minWidth: 0 } },
								h(
									"div",
									{ style: { ...row, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3], marginBottom: T.space[6] } },
									h(
										"div",
										{
											className: "dmn-search-wrap",
											style: {
												flex: "1 1 220px",
												height: "34px",
												boxSizing: "border-box",
												display: "inline-flex",
												alignItems: "center",
												gap: T.space[3],
												padding: `0 ${T.space[5]}`,
												borderRadius: T.radius.md,
												border: `1px solid ${T.border.base}`,
												background: T.color.bgBase,
												transition: "border-color 160ms ease",
											},
										},
										h(SearchIcon, { size: 13 }),
										h("input", {
											type: "text",
											className: "dmn-plain-input",
											style: {
												...searchInput,
												flex: 1,
												border: "none",
												outline: "none",
												boxShadow: "none",
												background: "transparent",
												padding: 0,
												minWidth: "120px",
											},
											placeholder: "搜索五轨记忆…",
											"aria-label": "搜索记忆",
											value: query,
											onChange: (event) => setQuery(event.target.value),
											onKeyDown: (event) => {
												if (event.key === "Enter") {
													event.preventDefault();
													void runSearch();
												}
											},
										}),
									),
									h(
										"button",
										withFocus({
											type: "button",
											style: {
												height: "34px",
												boxSizing: "border-box",
												padding: `0 ${T.space[5]}`,
												borderRadius: T.radius.md,
												border: `1px solid ${searchTarget === "sessions" ? T.palette.accent : T.border.base}`,
												color: searchTarget === "sessions" ? T.palette.accent : T.color.textSecondary,
												background: searchTarget === "sessions" ? T.palette.accentSoft : T.color.bgBase,
												font: "inherit",
												fontSize: T.font.sm,
												fontWeight: searchTarget === "sessions" ? 600 : 400,
												cursor: "pointer",
												display: "inline-flex",
												alignItems: "center",
											},
											title: "切换检索历史对话会话",
											onClick: () => setSearchTarget(searchTarget === "sessions" ? "" : "sessions"),
										}),
										searchTarget === "sessions" ? "查会话 ✓" : "查会话",
									),
									h(
										"button",
										withFocus({
											style: {
												...primaryBtn,
												height: "34px",
												boxSizing: "border-box",
												padding: `0 ${T.space[6]}`,
												borderRadius: T.radius.md,
												fontSize: T.font.sm,
												display: "inline-flex",
												alignItems: "center",
											},
											disabled: !query.trim() || searchState?.status === "loading",
											"aria-label": "搜索记忆",
											onClick: () => void runSearch(),
										}),
										searchState?.status === "loading" ? "搜索中…" : "搜索",
									),
								),
								searchState?.status
									? h(
											"div",
											{
												style: {
													marginBottom: T.space[6],
													padding: `${T.space[4]} ${T.space[5]}`,
													borderRadius: T.radius.lg,
													border: `1px solid ${T.border.subtle}`,
													background: T.color.bgLayer1,
												},
											},
											h(
												"div",
												{ style: { ...muted, marginBottom: T.space[3] } },
												searchState.status === "loading" ? "搜索中…" : `搜索结果 · ${searchResults.length} 条`,
											),
											searchState.status === "loading"
												? null
												: searchState.status === "error"
													? h(
															"div",
															{ style: { color: T.color.danger, fontSize: T.font.sm, wordBreak: "break-word" } },
															searchState.error || "搜索失败",
														)
													: searchResults.length === 0
														? h("div", { style: muted }, "没有匹配的条目。")
														: searchResults.map((item, index) =>
																h(
																	"button",
																	withFocus({
																		key: `${item.target}:${index}`,
																		type: "button",
																		style: searchResultRow,
																		onClick: () => {
																			if (item.target !== "sessions") {
																				setActiveTrack(item.target);
																				setPageLimit(PAGE_SIZE);
																				clearSearch();
																			}
																		},
																	}),
																	`${trackLabel(item.target)}${item.date ? ` (${item.date})` : ""}${item.project ? ` [${item.project}]` : ""}${item.archived ? " [已归档]" : ""} · ${clipRaw(item.entry, 160)}`,
																),
															),
										)
									: null,
								activeView
									? h(TrackSection, {
											target: activeKey,
											title: activeMeta.title,
											hint: activeMeta.hint,
											view: activeView,
											pinnedList: state.pinned && state.pinned[activeKey],
											onPin,
											busyKey,
											savedKey,
											onWrite,
											onAdd: onAddEntry,
											onEditingChange,
											onDeleted: handleDeleted,
											limit: pageLimit,
											onMore: () => setPageLimit(pageLimit + PAGE_SIZE),
										})
									: null,
								h(SuggestionsSection, { items: state.suggestions, busy, onDecide: onSuggest }),
							),
							),
						)
					: null,
				h(PendingSection, { items: state.pending, busy, onDecide, error: "", notice: "" }),
				h(DiagnosticsDrawer, {
					open: drawerOpen,
					section: drawerSection,
					onSection: setDrawerSection,
					onClose: () => setDrawerOpen(false),
					counts: { history: reviewCount + writeCount, conflicts: conflictCount },
					children: drawerBody,
				}),
				undoEntry || undoState === "done"
					? h(
							"div",
							{ style: toastBox, role: "status", "aria-live": "polite" },
							h("span", null, undoState === "done" ? "已撤销" : "已删除 · "),
							undoEntry
								? h(
										"button",
										withFocus({
											style: toastBtn,
											disabled: undoState === "undoing",
											onClick: () => void handleUndo(),
										}),
										undoState === "undoing" ? "撤销中…" : "撤销",
									)
								: null,
							undoEntry && undoState && undoState !== "undoing" && undoState !== "done"
								? h("span", { style: { color: T.color.dangerOnDark, wordBreak: "break-word" } }, undoState)
								: null,
						)
					: null,
			);
		}


		/* ----------------------------- tool call rows ---------------------------- */

		// 每次 memory / skill_manage 调用在会话流里显示一行提示（🧠 已记住 · MEMORY 82%），
		// 对应 Hermes 的 "💾 Memory updated"；点开看完整内容与结果 JSON。

		const toolRowStyle = {
			display: "flex",
			alignItems: "center",
			gap: T.space[4],
			padding: `${T.space[3]} ${T.space[5]}`,
			margin: `${T.space[1]} 0`,
			borderRadius: T.radius.lg,
			border: `1px solid ${T.border.subtle}`,
			background: T.color.bgLayer1,
			cursor: "pointer",
			fontSize: T.font.sm,
			lineHeight: T.line.tight,
			userSelect: "none",
		};
		const toolIconBox = (status) => ({
			display: "inline-flex",
			alignItems: "center",
			justifyContent: "center",
			width: T.space[11],
			height: T.space[11],
			borderRadius: T.radius.md,
			flex: "0 0 auto",
			background:
				status === "error"
					? T.color.dangerBg
					: status === "ok"
						? T.color.successBg
						: T.color.fillQuiet,
			color:
				status === "error"
					? T.color.danger
					: status === "ok"
						? T.color.success
						: "inherit",
		});
		const toolRowBody = { display: "flex", flexDirection: "column", gap: T.space[1], minWidth: 0, flex: "1 1 auto" };
		const toolRowTop = { display: "flex", alignItems: "center", gap: T.space[3], flexWrap: "wrap", minWidth: 0 };
		const toolRowTail = {
			display: "inline-flex",
			alignItems: "center",
			gap: T.space[1],
			marginLeft: "auto",
			opacity: 0.56,
			fontSize: T.font.xs,
			whiteSpace: "nowrap",
			flex: "0 0 auto",
		};
		const toolRowMeta = { opacity: 0.66, fontSize: T.font.xs, overflow: "hidden", textOverflow: "ellipsis" };
		const toolRowDetails = {
			margin: `${T.space[1]} 0 ${T.space[3]} ${T.space[5]}`,
			padding: `${T.space[4]} ${T.space[5]}`,
			borderLeft: `2px solid ${T.border.base}`,
			borderRadius: T.radius.sm,
			background: T.color.hoverSubtle,
			display: "flex",
			flexDirection: "column",
			gap: T.space[2],
			fontSize: T.font.xs,
			lineHeight: T.line.base,
			opacity: 0.88,
			whiteSpace: "pre-wrap",
			wordBreak: "break-word",
		};
		const errorText = { color: T.color.danger };

		function clipText(value, max) {
			if (typeof value !== "string") return "";
			const text = value.replace(/\s+/g, " ").trim();
			if (text.length <= max) return text;
			return `${text.slice(0, Math.max(0, max - 1))}…`;
		}

		function callArguments(block) {
			if (!block || typeof block !== "object") return {};
			if (block.args && typeof block.args === "object" && !Array.isArray(block.args)) return block.args;
			const raw = block.call && typeof block.call.argsRaw === "string" ? block.call.argsRaw : block.argsRaw;
			if (typeof raw !== "string" || raw.trim() === "") return {};
			try {
				const value = JSON.parse(raw);
				return value && typeof value === "object" && !Array.isArray(value) ? value : {};
			} catch {
				return {};
			}
		}

		function callErrorText(block) {
			if (!block || typeof block !== "object" || !block.error || typeof block.error !== "object") return "";
			return String(block.error.reason || block.error.message || block.error.code || "");
		}

		function resultPayload(block) {
			if (!block || typeof block !== "object" || !Array.isArray(block.content)) return null;
			const text = block.content
				.filter((part) => part && part.type === "text" && typeof part.text === "string")
				.map((part) => part.text)
				.join("\n")
				.trim();
			if (text === "" || (text[0] !== "{" && text[0] !== "[")) return null;
			try {
				const value = JSON.parse(text);
				return value && typeof value === "object" && !Array.isArray(value) ? value : null;
			} catch {
				return null;
			}
		}

		function memoryCallView(args, result, failed, failureText) {
			const action = typeof args.action === "string" ? args.action : Array.isArray(args.operations) ? "operations" : "";
			const target = typeof args.target === "string" ? args.target : "";
			const where = TARGET_LABELS[target] || "";
			const usage = result && typeof result.usage === "string" ? result.usage : "";
			const suffix = [where, usage].filter(Boolean).join(" · ");
			if (failed) {
				const reason = (result && (result.error || result.message)) || failureText || "未知错误";
				return { iconKind: "memory", badge: where, status: "error", headline: "记忆写入失败", detail: clipText(String(reason), 160), failed: true };
			}
			if (!result) {
				const headline = {
					add: "正在记住一条新记忆",
					patch: "正在修改一条记忆",
					remove: "正在删除一条记忆",
					search: "正在检索记忆",
					search_sessions: "正在检索历史会话",
					suggest: "正在提交一条记忆建议",
					operations: "正在批量更新记忆",
				}[action] || "正在更新记忆";
				return {
					iconKind: "memory",
					badge: where || (action === "search_sessions" ? "SESSIONS" : ""),
					status: "running",
					headline,
					detail: clipText(args.query || args.content || args.old_text, 72),
				};
			}
			if (action === "search") {
				const count = typeof result.count === "number" ? result.count : Array.isArray(result.matches) ? result.matches.length : 0;
				return {
					iconKind: "memory",
					badge: where || "SEARCH",
					status: "ok",
					headline: `检索记忆 · 命中 ${count} 条`,
					detail: clipText(args.query, 80),
				};
			}
			if (action === "search_sessions") {
				const count = typeof result.count === "number" ? result.count : Array.isArray(result.matches) ? result.matches.length : 0;
				return {
					iconKind: "memory",
					badge: "SESSIONS",
					status: "ok",
					headline: `检索历史会话 · 命中 ${count} 条`,
					detail: clipText(args.query, 80),
				};
			}
			if (action === "suggest") {
				return { iconKind: "memory", badge: where, status: "pending", headline: "记忆建议已入队，等待确认", detail: clipText(args.content, 90) };
			}
			if (result.staged) {
				return { iconKind: "memory", badge: where, status: "pending", headline: "记忆修改已提交，等待确认", detail: clipText(result.message, 160) };
			}
			switch (action) {
				case "add":
					return { iconKind: "memory", badge: where, usage, status: "ok", headline: `已记住${suffix ? ` · ${suffix}` : ""}`, detail: clipText(args.content, 90) };
				case "patch":
					return {
						iconKind: "memory",
						badge: where,
						usage,
						status: "ok",
						headline: `已更新一条记忆${suffix ? ` · ${suffix}` : ""}`,
						detail: clipText(`${args.old_text || ""} → ${args.content || ""}`, 120),
					};
				case "remove":
					return { iconKind: "memory", badge: where, usage, status: "ok", headline: `已删除一条记忆${suffix ? ` · ${suffix}` : ""}`, detail: clipText(args.old_text, 120) };
				case "operations":
					return {
						iconKind: "memory",
						badge: where,
						usage,
						status: "ok",
						headline: `已批量更新 ${Array.isArray(args.operations) ? args.operations.length : 0} 条${suffix ? ` · ${suffix}` : ""}`,
					};
				case "list_pending": {
					const count = typeof result.pending_count === "number" ? result.pending_count : Array.isArray(result.pending) ? result.pending.length : 0;
					return { iconKind: "memory", badge: "PENDING", status: "pending", headline: `待确认修改 ${count} 项` };
				}
				case "apply_pending":
					return { iconKind: "memory", badge: "PENDING", status: "ok", headline: "已应用待确认修改", detail: clipText(result.message, 120) };
				case "discard_pending":
					return { iconKind: "memory", badge: "PENDING", status: "ok", headline: "已丢弃待确认修改" };
				default:
					return { iconKind: "memory", badge: where, usage, status: "ok", headline: "记忆已更新", detail: suffix };
			}
		}

		function skillCallView(args, result, failed, failureText) {
			const action = typeof args.action === "string" ? args.action : "";
			const skillName = typeof args.name === "string" ? args.name : "";
			if (failed) {
				const reason = (result && (result.error || result.message)) || failureText || "未知错误";
				return { iconKind: "skill", badge: "SKILL", status: "error", headline: "技能操作失败", detail: clipText(String(reason), 160), failed: true };
			}
			if (!result) {
				return { iconKind: "skill", badge: "SKILL", status: "running", headline: action === "read" ? "正在读取技能" : "正在更新技能库", detail: skillName };
			}
			const label = {
				create: "已创建技能",
				patch: "已更新技能",
				delete: "已删除技能",
				write_file: "已写入技能文件",
				read: "已读取技能",
				list: "技能列表",
			}[action] || "技能库已更新";
			return {
				iconKind: "skill",
				badge: "SKILL",
				status: "ok",
				headline: `${label}${skillName ? ` · ${skillName}` : ""}`,
				detail: clipText(result.message || result.name || "", 120),
			};
		}

		function makeToolRow(viewFn) {
			return function ToolCallRow({ block }) {
				const [open, setOpen] = react.useState(false);
				const settled = !!(block && typeof block === "object" && "kind" in block);
				const args = callArguments(block);
				const result = settled ? resultPayload(block) : null;
				const failed = settled && ((result && result.success === false) || block.isError === true);
				const view = viewFn(args, result, failed, callErrorText(block));
				const details = [];
				const actionLine = [args.action, args.target ? `目标 ${args.target}` : ""].filter(Boolean).join(" · ");
				if (actionLine) details.push(`动作：${actionLine}`);
				if (typeof args.query === "string" && args.query.trim() !== "") details.push(`查询：${args.query}`);
				if (typeof args.content === "string" && args.content.trim() !== "") details.push(`内容：${args.content}`);
				if (typeof args.old_text === "string" && args.old_text.trim() !== "") details.push(`原片段：${args.old_text}`);
				if (Array.isArray(args.operations)) details.push(`批量操作：${args.operations.length} 项`);
				if (result) details.push(`结果：${JSON.stringify(result, null, 2).slice(0, 1600)}`);
				const iconEl = view.iconKind === "skill" ? h(SkillIcon, { size: 13 }) : h(BrainIcon, { size: 13 });
				return h(
					"div",
					null,
					h(
						"div",
						withFocus({
							style: toolRowStyle,
							role: "button",
							tabIndex: 0,
							title: open ? "收起" : "查看详情",
							"aria-expanded": open,
							onClick: () => setOpen(!open),
							onKeyDown: (event) => {
								if (event.key === "Enter" || event.key === " ") {
									event.preventDefault();
									setOpen(!open);
								}
							},
						}),
						h("span", { style: toolIconBox(view.status) }, iconEl),
						h(
							"span",
							{ style: toolRowBody },
							h(
								"span",
								{ style: toolRowTop },
								h("span", { style: view.failed ? { ...errorText, fontWeight: 600 } : { fontWeight: 500 } }, view.headline),
								view.badge ? h("span", { style: trackBadge }, view.badge) : null,
							),
							view.detail ? h("span", { style: toolRowMeta }, view.detail) : null,
						),
						h("span", { style: toolRowTail }, open ? "收起" : "详情", h(ChevronIcon, { open, size: 11 })),
					),
					open ? h("div", { style: toolRowDetails }, details.length > 0 ? details.join("\n") : "（暂无详情）") : null,
				);
			};
		}

		const MemoryToolRow = makeToolRow(memoryCallView);
		const SkillToolRow = makeToolRow(skillCallView);

		/* ------------------------------- registration ---------------------------- */

		const PANEL_ID = "memory-notes";
		const PANEL_ORDER = 31;

		// 宿主的 layout face（打开面板用）；apply 时取一次，取不到就在点击时再懒取。
		let layoutFace = null;
		let appCtx = null;

		const PLACEHOLDER_COMMANDS = /^\/(memory|记忆)(\s|$)/i;

		function useMemoryStatus() {
			const [status, setStatus] = react.useState({ pending: 0, suggestions: 0 });
			react.useEffect(() => {
				let alive = true;
				const pull = async () => {
					try {
						const res = await fetch(API.state);
						const data = await res.json();
						if (!alive) return;
						setStatus({
							pending: Array.isArray(data.pending) ? data.pending.length : 0,
							suggestions: Array.isArray(data.suggestions) ? data.suggestions.length : 0,
						});
					} catch {
						/* 面板不可用就不显示徽标 */
					}
				};
				void pull();
				const timer = setInterval(pull, 20000);
				const onFocus = () => void pull();
				window.addEventListener("focus", onFocus);
				return () => {
					alive = false;
					clearInterval(timer);
					window.removeEventListener("focus", onFocus);
				};
			}, []);
			return status;
		}

		/* 输入框下方的常驻入口：待确认数、命令提示与「打开面板」。 */
		function MemoryDock(props) {
			const status = useMemoryStatus();
			let text = "";
			try {
				text = typeof props?.useInput === "function" ? props.useInput((state) => state?.text ?? "") : "";
			} catch {
				text = "";
			}
			const commandMode = typeof text === "string" && PLACEHOLDER_COMMANDS.test(text);
			const inputActions = props?.inputActions;
			const canClear =
				typeof inputActions?.clear === "function" || typeof inputActions?.setText === "function";
			const openPanel = () => {
				try {
					const face = resolveLayoutFace();
					face?.selectPanel?.(PANEL_ID);
				} catch (err) {
					console.warn("[dsh-memory-notes] cannot open the memory panel:", err);
				}
			};
			const clearInput = () => {
				try {
					if (typeof inputActions?.clear === "function") {
						inputActions.clear();
						return;
					}
					inputActions?.setText?.("");
				} catch {
					/* 清空失败不影响输入框 */
				}
			};
			const children = [
				h(
					"span",
					{ key: "label", style: { display: "inline-flex", alignItems: "center", gap: T.space[2], fontWeight: 500 } },
					h(BrainIcon, { size: 13 }),
					"记忆",
				),
			];
			if (status.pending > 0) {
				children.push(
					h(
						"span",
						{
							key: "pending",
							style: {
								padding: `0 ${T.space[3]}`,
								borderRadius: T.radius.pill,
								background: T.color.dangerBg,
								color: T.color.danger,
								fontSize: T.font.xs,
								fontWeight: 600,
							},
						},
						`待确认 ${status.pending}`,
					),
				);
			}
			if (commandMode) {
				children.push(h("span", { key: "hint" }, "· 命令：打开面板 / 清空输入"));
			}
			const dockBtn = {
				...ghostBtn,
				opacity: 0.72,
				font: "inherit",
				fontSize: T.font.xs,
				cursor: "pointer",
			};
			children.push(
				h("span", { key: "spacer", style: { flex: "1 1 auto" } }),
				h("button", withFocus({ key: "open", style: dockBtn, onClick: openPanel }), "打开面板"),
			);
			if (commandMode && canClear) {
				children.push(h("button", withFocus({ key: "clear", style: dockBtn, onClick: clearInput }), "清空输入"));
			}
			return h(
				"div",
				{
					"data-dsh-memory-notes-dock": "",
					style: {
						display: "flex",
						alignItems: "center",
						gap: T.space[3],
						fontSize: T.font.xs,
						color: T.color.textTertiary,
						padding: `${T.space[1]} ${T.space[2]}`,
					},
				},
				children,
			);
		}

		/* layout 服务可能比我们晚就绪：点击时再解析一次，别把 null 缓存成永久结论。 */
		function resolveLayoutFace() {
			if (layoutFace) return layoutFace;
			try {
				layoutFace = appCtx?.layout ?? appCtx?.get?.("layout") ?? null;
			} catch {
				layoutFace = null;
			}
			return layoutFace;
		}

		function registerMemoryEntrypoints(ctx) {
			const slots = ctx.slots;
			if (!slots || typeof slots.inject !== "function" || typeof slots.register !== "function") return () => {};
			const disposers = [];
			try {
				disposers.push(
					slots.inject("conversation.composer.dock", () => {
						try {
							return slots.register(
								{
									name: "conversation.composer.dock",
									id: "memory-notes-dock",
									order: 40,
									label: () => "记忆",
								},
								MemoryDock,
							);
						} catch (err) {
							console.warn("[dsh-memory-notes] composer dock registration failed:", err);
							return () => {};
						}
					}),
				);
			} catch {
				/* 宿主没有该 slot 时跳过 */
			}
			/* 注意：sidebar.toggle.badge 是 single slot 且被宿主占用（replaceRisk shadows-shipped-ui），
			   注册会抛 "single slot already has a registration"，曾经把 apply 整块打断、dock 都不出现。
			   待确认数量已经显示在 dock 上，这里不再注册徽标。 */
			return () => {
				for (const dispose of disposers.splice(0)) {
					try {
						dispose();
					} catch {
						/* 卸载失败不该影响宿主 */
					}
				}
			};
		}

		function PanelIcon({ size }) {
			return h(BrainIcon, { size, "data-dsh-panel-entry": PANEL_ID });
		}

		function registerPanel(ctx) {
			const slots = ctx.slots;
			if (!slots || typeof slots.inject !== "function" || typeof slots.register !== "function") return () => {};
			const disposers = [];
			disposers.push(
				slots.inject("sidebar.panellist", () =>
					slots.register(
						{
							name: "sidebar.panellist",
							id: PANEL_ID,
							order: PANEL_ORDER,
							label: () => "记忆",
						},
						PanelIcon,
					),
				),
			);
			disposers.push(
				slots.inject("main", () =>
					slots.register(
						{
							name: "main",
							key: PANEL_ID,
							inject: () => ({}),
						},
						PanelPage,
					),
				),
			);
			return () => {
				for (const dispose of disposers.splice(0)) {
					try {
						dispose();
					} catch {
						/* 卸载失败不该影响宿主 */
					}
				}
			};
		}

		function registerToolViews(ctx) {
			const slots = ctx.slots;
			if (!slots || typeof slots.inject !== "function" || typeof slots.register !== "function") return () => {};
			const disposers = [];
			disposers.push(
				slots.inject("tool.call.toolview", () =>
					slots.register({ name: "tool.call.toolview", key: "memory" }, MemoryToolRow),
				),
			);
			disposers.push(
				slots.inject("tool.call.toolview", () =>
					slots.register({ name: "tool.call.toolview", key: "skill_manage" }, SkillToolRow),
				),
			);
			return () => {
				for (const dispose of disposers.splice(0)) {
					try {
						dispose();
					} catch {
						/* 卸载失败不该影响宿主 */
					}
				}
			};
		}

		function apply(ctx) {
			const disposers = [];
			appCtx = ctx;
			try {
				layoutFace = ctx.layout ?? ctx.get?.("layout") ?? null;
			} catch {
				layoutFace = null;
			}
			try {
				disposers.push(registerPanel(ctx));
			} catch (err) {
				console.warn("[dsh-memory-notes] panel registration failed:", err);
			}
			try {
				disposers.push(registerMemoryEntrypoints(ctx));
			} catch (err) {
				console.warn("[dsh-memory-notes] composer entry registration failed:", err);
			}
			try {
				disposers.push(registerToolViews(ctx));
			} catch (err) {
				console.warn("[dsh-memory-notes] tool row registration failed:", err);
			}
			try {
				disposers.push(injectScopedStyles());
			} catch {
				/* ignore */
			}
			if (typeof ctx.effect === "function") {
				ctx.effect(
					() => () => {
						for (const dispose of disposers.splice(0)) {
							try {
								dispose();
							} catch {
								/* ignore */
							}
						}
					},
					"memory-notes: ui mounts",
				);
			}
		}

		exports.apply = apply;
		exports.inject = ["slots", "layout"];
		exports.__test = { PAGE_SIZE, sameState };
		return module.exports;
	},
});
