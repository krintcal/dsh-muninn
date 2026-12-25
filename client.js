window.__ModuleLoader__.load({
	id: "dsh-muninn",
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
			schedule: {
				line: "1px", stripe: "3px", logHeight: "240px", fieldMin: "160px", stepMin: "150px",
				time: "136px", dateTime: "210px", interval: "110px", timeout: "86px", retries: "68px", delay: "92px",
			},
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
				qrBg: "var(--dsw-alias-qr-bg, #ffffff)",
				qrFg: "var(--dsw-alias-qr-fg, #111111)",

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
			skills: "api/dsh-memory-notes/skills",
			settings: "api/dsh-memory-notes/settings",
			gateway: "api/dsh-memory-notes/gateway",
			heartbeat: "api/dsh-memory-notes/heartbeat",
			turns: "api/dsh-memory-notes/turns",
			schedules: "api/dsh-memory-notes/schedules",
			schedulesSave: "api/dsh-memory-notes/schedules/save",
			schedulesRun: "api/dsh-memory-notes/schedules/run",
			schedulesStop: "api/dsh-memory-notes/schedules/stop",
			schedulesDelete: "api/dsh-memory-notes/schedules/delete",
			schedulesRuns: "api/dsh-memory-notes/schedules/runs",
			schedulesPick: "api/dsh-memory-notes/schedules/pick",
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
[data-dsh-memory-notes-view] .dmn-toast-in {
  animation: dmnToastIn 180ms cubic-bezier(0.2,0,0,1);
}
@keyframes dmnToastIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
[data-dsh-memory-notes-view] .dmn-skeleton {
  animation: dmnPulse 1.4s ease-in-out infinite;
}
@keyframes dmnPulse {
  0%, 100% { opacity: 0.45; }
  50% { opacity: 0.85; }
}
@media (prefers-reduced-motion: reduce) {
  [data-dsh-memory-notes-view] *,
  [data-dsh-memory-notes-view] *::before,
  [data-dsh-memory-notes-view] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
[data-dsh-memory-notes-view] .dmn-memory-grid {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: ${T.space[10]};
  align-items: start;
}
[data-dsh-memory-notes-view] .dmn-settings-grid {
  display: grid;
  grid-template-columns: 140px minmax(0, 1fr);
  gap: ${T.space[8]};
  align-items: start;
}
@media (max-width: 860px) {
  [data-dsh-memory-notes-view] .dmn-memory-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: ${T.space[5]};
  }
  [data-dsh-memory-notes-view] .dmn-memory-rail {
    position: static !important;
  }
  [data-dsh-memory-notes-view] .dmn-memory-rail [role="tablist"] {
    flex-direction: row !important;
    flex-wrap: wrap !important;
  }
  [data-dsh-memory-notes-view] .dmn-settings-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  [data-dsh-memory-notes-view] .dmn-settings-toc {
    display: none !important;
  }
}
[data-dsh-memory-notes-view]::-webkit-scrollbar {
  width: 6px;
}
[data-dsh-memory-notes-view]::-webkit-scrollbar-thumb {
  background: ${T.border.subtle};
  border-radius: 999px;
}
[data-dmn-sidebar] {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow-x: hidden;
}
[data-dmn-sidebar] .dmn-sb-row {
  transition: background-color 140ms ease;
}
[data-dmn-sidebar] .dmn-sb-row:hover {
  background: ${T.color.bgLayer2} !important;
}
[data-dmn-sidebar] .dmn-sb-actions {
  display: none !important;
}
[data-dmn-sidebar] .dmn-sb-row:hover .dmn-sb-actions,
[data-dmn-sidebar] .dmn-sb-row[data-menu-open="1"] .dmn-sb-actions {
  display: inline-flex !important;
}
[data-dmn-sidebar] .dmn-sb-row:hover .dmn-sb-time,
[data-dmn-sidebar] .dmn-sb-row[data-menu-open="1"] .dmn-sb-time {
  display: none !important;
}
#dmn-topbar-restart-host {
  position: fixed;
  z-index: 1100;
  display: flex;
  align-items: center;
  -webkit-app-region: no-drag;
  pointer-events: none;
}
#dmn-topbar-restart-host[hidden] {
  display: none;
}
html[data-platform="darwin"] #dmn-topbar-restart-host .dmn-tr-divider {
  display: none;
}
.dmn-tr-divider {
  flex: none;
  width: 1px;
  height: 14px;
  margin: 0 6px;
  pointer-events: none;
  background: ${T.border.strong};
}
.dmn-tr-btn {
  flex: none;
  height: 28px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  border: 0;
  border-radius: ${T.radius.sm};
  background: transparent;
  color: ${T.color.textSecondary};
  font-family: inherit;
  font-size: ${T.font.lg};
  line-height: 1;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  pointer-events: auto;
  -webkit-app-region: no-drag;
  transition: background-color 120ms ease, color 120ms ease;
}
.dmn-tr-btn:hover {
  background: ${T.color.hoverSubtle};
  color: ${T.color.text};
}
.dmn-tr-btn[data-state="armed"] {
  color: ${T.palette.accent};
  background: ${T.palette.accentSoft};
}
.dmn-tr-btn[data-state="busy"] {
  color: ${T.color.textSecondary};
  opacity: 0.85;
}
.dmn-tr-btn[data-state="busy"] svg {
  animation: dmnTrSpin 0.9s linear infinite;
}
.dmn-tr-btn[data-state="error"] {
  color: ${T.color.danger};
}
@keyframes dmnTrSpin {
  to { transform: rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .dmn-tr-btn[data-state="busy"] svg {
    animation: none;
    opacity: 0.55;
  }
}
#dmn-topbar-restart-toast {
  position: fixed;
  z-index: 1200;
  left: 50%;
  bottom: 28px;
  max-height: calc(100vh - 72px);
  box-sizing: border-box;
  overflow: hidden;
  transform: translate(-50%, 6px);
  max-width: min(460px, 72vw);
  pointer-events: none;
  padding: 7px 12px;
  border-radius: ${T.radius.md};
  font-size: ${T.font.sm};
  line-height: 1.5;
  white-space: pre-line;
  background: ${T.color.toastBg};
  color: ${T.color.toastLabel};
  box-shadow: ${T.shadow.pop};
  opacity: 0;
  transition: opacity 140ms ease, transform 140ms ease;
}
#dmn-topbar-restart-toast[data-visible="1"] {
  opacity: 1;
  transform: translate(-50%, 0);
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

		function storageGet(key, fallback = "") {
			try {
				const v = typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
				return v !== null && v !== undefined && v !== "" ? v : fallback;
			} catch {
				return fallback;
			}
		}

		function storageSet(key, val) {
			try {
				if (typeof localStorage !== "undefined") localStorage.setItem(key, String(val));
			} catch {
				/* ignore */
			}
		}

		const _navListeners = new Set();
		let _pendingConnectTarget = null;
		function requestOpenConnect(platform = "") {
			_pendingConnectTarget = { subTab: "channels", platform: platform || "" };
			for (const fn of _navListeners) {
				try {
					fn(_pendingConnectTarget);
				} catch {
					/* ignore */
				}
			}
		}

		function ConnectNavBridge({ onOpenGateway }) {
			react.useEffect(() => {
				if (_pendingConnectTarget) {
					onOpenGateway();
				}
				const fn = () => onOpenGateway();
				_navListeners.add(fn);
				return () => _navListeners.delete(fn);
			}, [onOpenGateway]);
			return null;
		}

		/* ---------------------- P0 统一组件库与全局 Toast 总线 ---------------------- */
		const _toastListeners = new Set();
		let _toastSeq = 0;
		const notify = {
			_emit(tone, text) {
				const clean = String(text || "").trim();
				if (!clean) return;
				const item = { id: ++_toastSeq, tone, text: clean };
				for (const fn of _toastListeners) {
					try {
						fn(item);
					} catch {
						/* ignore */
					}
				}
			},
			success(text) {
				notify._emit("success", text);
			},
			error(text) {
				notify._emit("error", text);
			},
			info(text) {
				notify._emit("info", text);
			},
		};

		function ToastHost() {
			const [items, setItems] = react.useState([]);
			react.useEffect(() => {
				const timers = new Map();
				const onPush = (item) => {
					setItems((prev) => {
						const filtered = prev.filter((x) => !(x.tone === item.tone && x.text === item.text));
						return [...filtered, item].slice(-3);
					});
					if (item.tone !== "error") {
						const t = setTimeout(() => {
							setItems((prev) => prev.filter((x) => x.id !== item.id));
							timers.delete(item.id);
						}, 3200);
						timers.set(item.id, t);
					}
				};
				_toastListeners.add(onPush);
				return () => {
					_toastListeners.delete(onPush);
					for (const t of timers.values()) clearTimeout(t);
					timers.clear();
				};
			}, []);

			if (items.length === 0) return null;
			return h(
				"div",
				{
					"data-dmn-toast-host": "",
					role: "status",
					"aria-live": "polite",
					style: {
						position: "fixed",
						left: T.space[6],
						bottom: T.space[6],
						zIndex: 40,
						display: "flex",
						flexDirection: "column",
						gap: T.space[2],
						maxWidth: "min(360px, 90vw)",
						maxHeight: `calc(100vh - 44px - ${T.space[6]})`,
						overflowY: "auto",
						pointerEvents: "none",
					},
				},
				items.map((item) => {
					const dotColor =
						item.tone === "error"
							? T.color.dangerOnDark
							: item.tone === "success"
								? T.color.success
								: T.palette.accent;
					return h(
						"div",
						{
							key: item.id,
							className: "dmn-toast-in",
							style: {
								pointerEvents: "auto",
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								gap: T.space[3],
								padding: `${T.space[3]} ${T.space[5]}`,
								borderRadius: T.radius.md,
								background: T.color.toastBg,
								color: T.color.toastLabel,
								boxShadow: T.shadow.pop,
								fontSize: T.font.sm,
								lineHeight: T.line.tight,
							},
						},
						h(
							"div",
							{ style: { display: "inline-flex", alignItems: "center", gap: T.space[3], minWidth: 0 } },
							h("span", {
								style: {
									width: "8px",
									height: "8px",
									borderRadius: T.radius.pill,
									background: dotColor,
									flexShrink: 0,
								},
							}),
							h("span", { style: { wordBreak: "break-word" } }, item.text),
						),
						h(
							"button",
							withFocus({
								type: "button",
								"aria-label": "关闭提示",
								style: {
									border: "none",
									background: "transparent",
									color: T.color.toastLabel,
									opacity: 0.72,
									cursor: "pointer",
									font: "inherit",
									fontSize: T.font.xs,
									padding: `0 ${T.space[1]}`,
									flexShrink: 0,
								},
								onClick: () => setItems((prev) => prev.filter((x) => x.id !== item.id)),
							}),
							"✕",
						),
					);
				}),
			);
		}

		function uiToneColor(tone) {
			if (tone === "success") return T.color.success;
			if (tone === "warn") return T.color.warn;
			if (tone === "danger") return T.color.danger;
			if (tone === "accent") return T.palette.accent;
			return T.color.textTertiary;
		}

		function UiStatusDot({ tone = "muted", size = 9 }) {
			return h("span", {
				style: {
					width: `${size}px`,
					height: `${size}px`,
					borderRadius: T.radius.pill,
					background: uiToneColor(tone),
					display: "inline-block",
					flexShrink: 0,
				},
			});
		}

		function UiStatusLine({ tone = "muted", title: heading, subtitle, actions }) {
			return h(
				"div",
				{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
				h(
					"div",
					{ style: { display: "flex", alignItems: "center", gap: T.space[3], minWidth: 0 } },
					h(UiStatusDot, { tone, size: 10 }),
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: T.space[1], minWidth: 0 } },
						h("strong", { style: { fontSize: T.font.md, color: T.color.text, fontWeight: 600 } }, heading),
						subtitle ? h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, subtitle) : null,
					),
				),
				actions ? h("div", { style: { display: "flex", alignItems: "center", gap: T.space[2], flexWrap: "wrap" } }, actions) : null,
			);
		}

		function UiCard({ title: heading, subtitle, extra, collapsible = false, defaultOpen = true, style: extraStyle, children }) {
			const [open, setOpen] = react.useState(defaultOpen);
			const showBody = !collapsible || open;
			return h(
				"section",
				{
					style: {
						padding: `${T.space[6]} ${T.space[7]}`,
						borderRadius: T.radius.lg,
						background: T.color.bgLayer2,
						border: `1px solid ${T.border.subtle}`,
						display: "flex",
						flexDirection: "column",
						gap: showBody ? T.space[4] : T.space[0],
						...(extraStyle || {}),
					},
				},
				heading || extra
					? h(
							"div",
							{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
							collapsible
								? h(
										"button",
										withFocus({
											type: "button",
											"aria-expanded": open,
											style: {
												border: "none",
												background: "transparent",
												padding: 0,
												cursor: "pointer",
												font: "inherit",
												display: "inline-flex",
												alignItems: "center",
												gap: T.space[2],
												color: T.color.text,
												textAlign: "left",
											},
											onClick: () => setOpen((v) => !v),
										}),
										h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, open ? "▾" : "▸"),
										h("strong", { style: { fontSize: T.font.md, fontWeight: 600 } }, heading),
										subtitle ? h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary, fontWeight: 400 } }, subtitle) : null,
									)
								: h(
										"div",
										{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
										heading ? h("strong", { style: { fontSize: T.font.md, fontWeight: 600, color: T.color.text } }, heading) : null,
										subtitle ? h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, subtitle) : null,
									),
							extra || null,
						)
					: null,
				showBody ? children : null,
			);
		}

		function UiSwitch({ checked, onChange, label, desc, disabled = false, bordered = false }) {
			const on = Boolean(checked);
			return h(
				"div",
				{
					style: {
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						gap: T.space[4],
						...(bordered ? { padding: `${T.space[3]} ${T.space[0]}`, borderTop: `1px solid ${T.border.subtle}` } : {}),
					},
				},
				h(
					"div",
					{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
					h("span", { style: { fontSize: T.font.sm, color: T.color.text } }, label),
					desc ? h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, desc) : null,
				),
				h(
					"button",
					withFocus({
						type: "button",
						role: "switch",
						"aria-checked": on,
						"aria-label": label,
						disabled,
						style: {
							width: "40px",
							height: "22px",
							padding: T.space[1],
							borderRadius: T.radius.pill,
							border: `1px solid ${on ? T.palette.accent : T.border.base}`,
							background: on ? T.palette.accent : T.color.fillQuiet,
							cursor: disabled ? "not-allowed" : "pointer",
							opacity: disabled ? 0.55 : 1,
							display: "inline-flex",
							alignItems: "center",
							justifyContent: on ? "flex-end" : "flex-start",
							flexShrink: 0,
						},
						onClick: () => !disabled && onChange(!on),
					}),
					h("span", {
						style: {
							width: "16px",
							height: "16px",
							borderRadius: T.radius.pill,
							background: T.color.bgBase,
							boxShadow: T.shadow.card,
							display: "block",
						},
					}),
				),
			);
		}

		function UiSegmented({ options, value, onChange, disabled = false }) {
			return h(
				"div",
				{
					role: "group",
					style: {
						display: "inline-flex",
						padding: T.space[1],
						borderRadius: T.radius.pill,
						background: T.color.bgLayer1,
						border: `1px solid ${T.border.subtle}`,
						gap: T.space[1],
					},
				},
				(options || []).map((opt) => {
					const active = opt.id === value;
					return h(
						"button",
						withFocus({
							key: String(opt.id),
							type: "button",
							"aria-pressed": active,
							disabled,
							style: {
								border: "none",
								borderRadius: T.radius.pill,
								padding: `${T.space[1]} ${T.space[4]}`,
								font: "inherit",
								fontSize: T.font.xs,
								fontWeight: active ? 600 : 400,
								color: active ? T.color.text : T.color.textTertiary,
								background: active ? T.color.bgBase : "transparent",
								boxShadow: active ? T.shadow.card : "none",
								cursor: disabled ? "not-allowed" : "pointer",
								whiteSpace: "nowrap",
							},
							onClick: () => !disabled && onChange(opt.id),
						}),
						opt.label,
					);
				}),
			);
		}

		function UiField({ label, hint, children }) {
			return h(
				"label",
				{ style: { display: "flex", flexDirection: "column", gap: T.space[1], minWidth: 0 } },
				label ? h("span", { style: { fontSize: T.font.xs, color: T.color.textSecondary } }, label) : null,
				children,
				hint ? h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, hint) : null,
			);
		}

		function ConfirmButton({ label, confirmLabel = "确认？", onConfirm, disabled = false, danger = true, style: extraStyle }) {
			const [armed, setArmed] = react.useState(false);
			react.useEffect(() => {
				if (!armed) return undefined;
				const t = setTimeout(() => setArmed(false), 3000);
				return () => clearTimeout(t);
			}, [armed]);

			const toneColor = danger ? T.color.danger : T.palette.accent;
			const toneBorder = danger ? T.border.danger : T.palette.accent;
			return h(
				"button",
				withFocus({
					type: "button",
					className: armed ? "" : "dmn-ghost",
					disabled,
					style: {
						...(extraStyle || {}),
						font: "inherit",
						fontSize: T.font.xs,
						padding: `${T.space[1]} ${T.space[4]}`,
						borderRadius: T.radius.md,
						border: `1px solid ${armed ? toneBorder : T.border.subtle}`,
						background: armed ? (danger ? T.color.dangerBg : T.palette.accentSoft) : "transparent",
						color: armed ? toneColor : danger ? T.color.danger : T.color.textSecondary,
						fontWeight: armed ? 600 : 400,
						cursor: disabled ? "not-allowed" : "pointer",
						flexShrink: 0,
					},
					onClick: () => {
						if (disabled) return;
						if (!armed) {
							setArmed(true);
							return;
						}
						setArmed(false);
						if (typeof onConfirm === "function") onConfirm();
					},
				}),
				armed ? confirmLabel : label,
			);
		}

		function SaveBar({ count, saving = false, saveLabel = "保存", onSave, onDiscard, dataAttr }) {
			if (!count || count <= 0) return null;
			const props = {
				style: {
					position: "sticky",
					bottom: T.space[4],
					zIndex: 8,
					display: "flex",
					flexWrap: "wrap",
					alignItems: "center",
					justifyContent: "space-between",
					gap: T.space[4],
					padding: `${T.space[4]} ${T.space[6]}`,
					borderRadius: T.radius.lg,
					background: T.color.toastBg,
					color: T.color.toastLabel,
					boxShadow: T.shadow.pop,
				},
			};
			if (dataAttr) props[dataAttr] = "";
			return h(
				"div",
				props,
				h("span", { style: { fontSize: T.font.sm } }, `有 ${count} 项未保存更改`),
				h(
					"div",
					{ style: { display: "flex", alignItems: "center", gap: T.space[3] } },
					h(
						"button",
						withFocus({
							type: "button",
							style: { ...smallBtn, color: T.color.toastLabel, borderColor: T.border.onDark },
							disabled: saving,
							onClick: onDiscard,
						}),
						"放弃",
					),
					h(
						"button",
						withFocus({
							type: "button",
							style: { ...primaryBtn, borderRadius: T.radius.pill, padding: `${T.space[2]} ${T.space[6]}` },
							disabled: saving,
							onClick: onSave,
						}),
						saving ? "保存中…" : saveLabel,
					),
				),
			);
		}

		function UiEmptyState({ message, actionLabel, onAction }) {
			return h(
				"div",
				{
					style: {
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						flexWrap: "wrap",
						gap: T.space[3],
						padding: `${T.space[4]} ${T.space[2]}`,
						color: T.color.textTertiary,
						fontSize: T.font.sm,
					},
				},
				h("span", null, message),
				actionLabel && typeof onAction === "function"
					? h(
							"button",
							withFocus({
								type: "button",
								className: "dmn-ghost",
								style: { ...ghostBtn, fontSize: T.font.xs },
								onClick: onAction,
							}),
							actionLabel,
						)
					: null,
			);
		}

		function UiSkeleton({ lines = 3, card = true }) {
			const widths = ["52%", "88%", "70%", "64%"];
			const body = h(
				"div",
				{ style: { display: "flex", flexDirection: "column", gap: T.space[3] } },
				Array.from({ length: lines }).map((_, idx) =>
					h("div", {
						key: idx,
						className: "dmn-skeleton",
						style: {
							height: idx === 0 ? "16px" : "12px",
							width: widths[idx % widths.length],
							borderRadius: T.radius.sm,
							background: T.color.fillQuiet,
						},
					}),
				),
			);
			return card ? h(UiCard, null, body) : body;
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
		const drawerMask = { position: "fixed", top: "44px", right: 0, bottom: 0, left: 0, background: T.color.mask, zIndex: 39 };
		const drawerPanel = {
			position: "fixed",
			top: "44px",
			borderTop: `1px solid ${T.border.subtle}`,
			borderTopLeftRadius: T.radius.lg,
			WebkitAppRegion: "no-drag",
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
		const drawerNav = { ...tabBar, flexWrap: "wrap", marginBottom: T.space[7] };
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
			fontSize: T.font.sm,
			lineHeight: T.line.base,
			whiteSpace: "pre-wrap",
			wordBreak: "break-word",
			padding: `${T.space[2]} ${T.space[4]}`,
			marginTop: T.space[2],
			borderRadius: T.radius.sm,
			background: `color-mix(in srgb, ${kind === "remove" ? T.color.danger : T.color.success} 8%, ${T.color.bgBase})`,
			border: `1px solid ${T.border.subtle}`,
			borderLeft: `3px solid ${kind === "remove" ? T.color.danger : T.color.success}`,
			color: T.color.text,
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
			maxHeight: "calc(100vh - 68px)",
			maxWidth: "92vw",
			boxSizing: "border-box",
			overflowY: "auto",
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
				nodes.push(
					h(
						"div",
						{ key: `${keyPrefix}:del`, style: diffLine("remove") },
						h("span", { style: { color: T.color.danger, fontWeight: 700, marginRight: T.space[2] } }, "−"),
						clipRaw(oldText, 320),
					),
				);
			}
			if (typeof newText === "string" && newText !== "") {
				nodes.push(
					h(
						"div",
						{ key: `${keyPrefix}:add`, style: diffLine("add") },
						h("span", { style: { color: T.color.success, fontWeight: 700, marginRight: T.space[2] } }, "+"),
						clipRaw(newText, 320),
					),
				);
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

		/* ---------------------- 视图级 ErrorBoundary（防局部异常导致整页白屏） ---------------------- */
		const BaseComponent = typeof react.Component === "function" ? react.Component : null;
		const PanelErrorBoundary = BaseComponent
			? class PanelErrorBoundaryImpl extends BaseComponent {
					constructor(props) {
						super(props);
						this.state = { error: null };
					}
					static getDerivedStateFromError(error) {
						return { error: error || new Error("Render error") };
					}
					componentDidCatch(error) {
						try {
							console.warn(`[dsh-muninn] view "${this.props.label || "panel"}" render error:`, error);
						} catch {
							/* ignore */
						}
					}
					componentDidUpdate(prevProps) {
						if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
							this.setState({ error: null });
						}
					}
					render() {
						if (!this.state.error) return this.props.children ?? null;
						const msg = this.state.error?.message || String(this.state.error);
						return h(
							"div",
							{
								"data-dmn-error-boundary": this.props.label || "panel",
								style: {
									padding: T.space[6],
									margin: `${T.space[4]} auto`,
									maxWidth: "640px",
									borderRadius: T.radius.lg,
									border: `1px solid ${T.color.dangerBorder}`,
									background: T.color.dangerBg,
									color: T.color.text,
									display: "flex",
									flexDirection: "column",
									gap: T.space[3],
								},
							},
							h(
								"div",
								{ style: { fontSize: T.font.md, fontWeight: 600, color: T.color.danger } },
								`「${this.props.label || "当前视图"}」渲染遇到异常（已隔离，未影响其他页面）`,
							),
							h(
								"div",
								{
									style: {
										fontSize: T.font.xs,
										fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
										color: T.color.textSecondary,
										wordBreak: "break-word",
										padding: T.space[3],
										borderRadius: T.radius.md,
										background: T.color.bgBase,
										border: `1px solid ${T.color.borderLight}`,
									},
								},
								msg,
							),
							h(
								"div",
								{ style: { display: "flex", gap: T.space[2], alignItems: "center" } },
								h(
									"button",
									{
										type: "button",
										style: { ...primaryBtn, padding: `${T.space[2]} ${T.space[4]}`, fontSize: T.font.xs },
										onClick: () => this.setState({ error: null }),
									},
									"重新渲染",
								),
								typeof this.props.onReset === "function"
									? h(
											"button",
											{
												type: "button",
												className: "dmn-ghost",
												style: { ...ghostBtn, padding: `${T.space[2]} ${T.space[4]}`, fontSize: T.font.xs },
												onClick: () => {
													this.setState({ error: null });
													this.props.onReset();
												},
											},
											"返回导图",
										)
									: null,
							),
						);
					}
				}
			: function PanelErrorBoundaryPassthrough({ children }) {
					return children ?? null;
				};

		function withBoundary(label, resetKey, onReset, child) {
			return BaseComponent ? h(PanelErrorBoundary, { label, resetKey, onReset }, child) : child;
		}

		/* ------------------------------- entry card ------------------------------ */

		function EntryCard({ target, entry, index, busy, saved, pinned, expiry, temp, onPin, onSetExpiry, onSave, onRemove, onEditingChange }) {
			const [editing, setEditing] = react.useState(false);
			const [text, setText] = react.useState(entry);
			const [confirming, setConfirming] = react.useState(false);
			const [saveState, setSaveState] = react.useState("");
			const [ttlOpen, setTtlOpen] = react.useState(false);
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
					if (result && result.ok) {
						setSaveState("saved");
						notify.success("记忆已更新");
					} else {
						const e = (result && result.error) || "保存失败";
						setSaveState(e);
						notify.error(e);
					}
				} catch (err) {
					const m = err && err.message ? err.message : String(err);
					setSaveState(m);
					notify.error(m);
				}
			};

			const handleCopy = async () => {
				try {
					if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
						await navigator.clipboard.writeText(entry);
						notify.success("已复制条目内容");
						return;
					}
					notify.error("当前环境不支持剪贴板复制");
				} catch {
					notify.error("复制失败，请手动选中复制");
				}
			};

			const handleDirectRemove = async () => {
				if (busy) return;
				try {
					const result = await onRemove(entry);
					if (result && result.ok === false) {
						const e = result.error || "删除失败";
						setSaveState(e);
						notify.error(e);
					}
				} catch (err) {
					const m = err && err.message ? err.message : String(err);
					setSaveState(m);
					notify.error(m);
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
				const ttlBadge = (() => {
					if (!expiry || !expiry.valid_to || pinned) return null;
					const daysLeft = Math.ceil((expiry.valid_to - Date.now()) / 86400000);
					const isExp = expiry.expired || daysLeft <= 0;
					const canQuickEdit = typeof onSetExpiry === "function";
					return h(
						"span",
						{ style: { position: "relative", display: "inline-flex", flex: "0 0 auto" } },
						h(
							"button",
							withFocus({
								type: "button",
								disabled: busy || !canQuickEdit,
								style: {
									...pillChip,
									font: "inherit",
									fontSize: T.font.xs,
									padding: `0 ${T.space[2]}`,
									cursor: canQuickEdit ? "pointer" : "default",
									color: isExp ? T.color.danger : T.color.textSecondary,
									borderColor: isExp ? T.color.danger : T.border.subtle,
								},
								title: `到期时间：${new Date(expiry.valid_to).toISOString().slice(0, 10)}${canQuickEdit ? "（点击快速调整）" : ""}`,
								onClick: () => canQuickEdit && setTtlOpen((v) => !v),
							}),
							isExp ? "已过期" : `${daysLeft} 天后到期`,
						),
						ttlOpen && canQuickEdit
							? h(
									"div",
									{
										style: {
											position: "absolute",
											right: 0,
											top: "100%",
											marginTop: T.space[1],
											zIndex: 14,
											minWidth: "108px",
											padding: T.space[1],
											borderRadius: T.radius.md,
											background: T.color.bgBase,
											border: `1px solid ${T.border.base}`,
											boxShadow: T.shadow.pop,
											display: "flex",
											flexDirection: "column",
											gap: T.space[1],
										},
									},
									[
										{ days: 0, label: "转为永久" },
										{ days: 7, label: "7 天后到期" },
										{ days: 14, label: "14 天后到期" },
										{ days: 30, label: "30 天后到期" },
									].map((opt) =>
										h(
											"button",
											withFocus({
												key: opt.days,
												type: "button",
												className: "dmn-ghost",
												style: { ...ghostBtn, border: "none", justifyContent: "flex-start", width: "100%", fontSize: T.font.xs },
												onClick: () => {
													setTtlOpen(false);
													void onSetExpiry(entry, opt.days);
													notify.success(opt.days === 0 ? "已转为永久记忆" : `已设为 ${opt.days} 天后到期`);
												},
											}),
											opt.label,
										),
									),
								)
							: null,
					);
				})();
				return h(
					"div",
					{
						className: "dmn-entry",
						style: { ...entryRow, borderRadius: T.radius.md },
					},
					pinned
						? h("span", { style: { color: T.palette.key, marginTop: T.space[1], flex: "0 0 auto" }, title: "已固定" }, h(PinIcon, { size: 12, filled: true }))
						: temp
							? h("span", {
									"aria-label": `温度 ${temp.label}`,
									title: `温度：${temp.label}（${Math.round((temp.score || 0) * 100)}%）· 命中 ${temp.hits || 0} 次`,
									style: {
										width: T.space[3],
										height: T.space[3],
										marginTop: T.space[3],
										borderRadius: T.radius.pill,
										flex: "0 0 auto",
										background:
											temp.level === "hot"
												? T.palette.accent
												: temp.level === "warm"
													? T.color.warn
													: temp.level === "cool"
														? T.palette.key
														: T.color.textTertiary,
										opacity: temp.level === "faded" ? 0.45 : 0.9,
									},
								})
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
					ttlBadge,
					saved ? h("span", { style: { ...muted, color: T.color.success, flex: "0 0 auto" } }, "已保存 ✓") : null,
					h(
						"span",
						{ className: "dmn-entry-actions", style: { display: "inline-flex", alignItems: "center", gap: T.space[1], flex: "0 0 auto" } },
						ttlBadge && typeof onSetExpiry === "function"
							? h(
									"button",
									withFocus({
										type: "button",
										className: "dmn-ghost",
										style: ghostBtn,
										disabled: busy,
										title: "转为永久记忆",
										onClick: () => void onSetExpiry(entry, 0),
									}),
									"转永久",
								)
							: null,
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
								type: "button",
								className: "dmn-ghost",
								style: ghostBtn,
								disabled: busy,
								"aria-label": "复制这条记忆",
								onClick: () => void handleCopy(),
							}),
							"复制",
						),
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
						typeof onRemove === "function"
							? h(ConfirmButton, {
									label: "删除",
									confirmLabel: "确认删？",
									disabled: busy,
									onConfirm: () => void handleDirectRemove(),
								})
							: null,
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
					{ style: { ...row, justifyContent: "flex-end", flexWrap: "wrap" } },
					feedback ? h("span", { style: { marginRight: "auto", display: "inline-flex" } }, feedback) : null,
					typeof onSetExpiry === "function"
						? h(
								"select",
								withFocus({
									"aria-label": "设置记忆有效期",
									style: {
										font: "inherit",
										fontSize: T.font.xs,
										padding: `${T.space[1]} ${T.space[3]}`,
										borderRadius: T.radius.sm,
										border: `1px solid ${T.border.base}`,
										background: T.color.bgBase,
										color: T.color.textSecondary,
										marginRight: feedback ? T.space[2] : "auto",
									},
									defaultValue: "",
									disabled: busy,
									onChange: (event) => {
										const val = event.target.value;
										if (val !== "") void onSetExpiry(entry, Number(val));
									},
								}),
								h("option", { value: "" }, expiry && expiry.valid_to ? "调整有效期…" : "有效期：永久"),
								h("option", { value: "0" }, "永久有效"),
								h("option", { value: "7" }, "7 天后到期"),
								h("option", { value: "14" }, "14 天后到期"),
								h("option", { value: "30" }, "30 天后到期"),
							)
						: null,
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
			const [ttlDays, setTtlDays] = react.useState(0);
			const [addBusy, setAddBusy] = react.useState(false);
			const [addError, setAddError] = react.useState("");
			const canAdd = text.trim().length > 0 && !addBusy;
			const submit = async () => {
				if (!canAdd) return;
				setAddBusy(true);
				setAddError("");
				try {
					const result = await onAdd(text, ttlDays > 0 ? ttlDays : undefined);
					if (result && result.ok === false) setAddError(result.error || "添加失败");
					else {
						setText("");
						setTtlDays(0);
					}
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
						"div",
						{ style: { display: "inline-flex", alignItems: "center", gap: T.space[2] } },
						h(
							"select",
							withFocus({
								"aria-label": "新记忆有效期",
								value: String(ttlDays),
								disabled: addBusy,
								style: {
									font: "inherit",
									fontSize: T.font.xs,
									padding: `${T.space[1]} ${T.space[3]}`,
									borderRadius: T.radius.pill,
									border: `1px solid ${T.border.subtle}`,
									background: T.color.bgBase,
									color: T.color.textSecondary,
								},
								onChange: (event) => setTtlDays(Number(event.target.value) || 0),
							}),
							h("option", { value: "0" }, "永久"),
							h("option", { value: "7" }, "临时 7 天"),
							h("option", { value: "14" }, "临时 14 天"),
							h("option", { value: "30" }, "临时 30 天"),
						),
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

		function TrackSection({ target, title: heading, hint, view, pinnedList, expiryMap, tempMap, onPin, busyKey, savedKey, onWrite, onAdd, onEditingChange, onDeleted, limit, onMore, injectInfo }) {
			const [tempFilter, setTempFilter] = react.useState("all");
			const entries = Array.isArray(view.entries) ? view.entries : [];
			const pinnedSet = new Set(Array.isArray(pinnedList) ? pinnedList : []);
			const hasTemp = Boolean(tempMap && Object.keys(tempMap).length > 0);
			const seen = new Map();
			const allKeyed = entries.map((entry, index) => {
				const base = `${target}:${entry}`;
				const occurrence = seen.get(base) || 0;
				seen.set(base, occurrence + 1);
				return { entry, index, key: occurrence === 0 ? base : `${base}:${occurrence}`, temp: tempMap && tempMap[entry] };
			});
			const keyed =
				tempFilter === "all" || !hasTemp
					? allKeyed
					: allKeyed.filter(({ temp }) => {
							const lv = temp && temp.level;
							if (tempFilter === "hot") return lv === "hot";
							if (tempFilter === "warm") return lv === "warm";
							if (tempFilter === "faded") return lv === "cool" || lv === "faded";
							return true;
						});
			return h(
				"section",
				{
					style: { marginBottom: T.space[3] },
					onKeyDown: (e) => {
						if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
						const activeEl = typeof document !== "undefined" ? document.activeElement : null;
						if (!activeEl || activeEl.tagName === "TEXTAREA" || activeEl.tagName === "INPUT") return;
						const items = Array.from(e.currentTarget.querySelectorAll(".dmn-entry [role='button'], .dmn-entry button"));
						const idx = items.indexOf(activeEl);
						if (idx < 0) return;
						const next = e.key === "ArrowDown" ? items[idx + 1] : items[idx - 1];
						if (next && typeof next.focus === "function") {
							e.preventDefault();
							next.focus();
						}
					},
				},
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[2], marginBottom: T.space[2] } },
					h("span", { style: { fontSize: T.font.sm, fontWeight: 600, opacity: 0.8 } }, heading),
					h(
						"div",
						{ style: { ...row, gap: T.space[3] } },
						hasTemp && entries.length > 0
							? h(UiSegmented, {
									value: tempFilter,
									onChange: setTempFilter,
									ariaLabel: "按记忆温度筛选",
									options: [
										{ value: "all", label: "全部" },
										{ value: "hot", label: "热" },
										{ value: "warm", label: "暖" },
										{ value: "faded", label: "淡" },
									],
								})
							: null,
						h("span", { style: muted, title: view.usage }, `${keyed.length}${tempFilter !== "all" ? `/${entries.length}` : ""} 条 · ${view.percent}%`),
						view.percent > 100
							? h("span", { style: { ...muted, color: T.color.danger, fontWeight: 600 }, title: "存量已超存储额度：新写入会被预算闸拦住，先收敛存量" }, "超额")
							: null,
						injectInfo
							? h(
									"span",
									{ style: muted, title: `本轮真正进上下文 ${injectInfo.injected} 字符${injectInfo.cap ? `（上限 ${injectInfo.cap}）` : ""}${injectInfo.dropped ? `；另有 ${injectInfo.dropped} 条未注入，可用 search 取回` : ""}` },
									`· 注入 ${injectInfo.injected}${injectInfo.dropped ? ` (未注 ${injectInfo.dropped})` : ""}`,
								)
							: null,
					),
				),
				h("div", { style: { ...row, marginBottom: T.space[5] } }, h("div", { style: thinTrack }, h("div", { style: barFill(view.percent) }))),
				entries.length === 0
					? h("div", { style: { ...muted, padding: `${T.space[3]} ${T.space[4]}`, lineHeight: T.line.loose } }, hint || "")
					: keyed.length === 0
						? h(UiEmptyState, { message: "当前温度筛选下暂无条目" })
						: keyed.slice(0, limit).map(({ entry, index, key, temp }) =>
								h(EntryCard, {
									key,
									target,
									entry,
									busy: busyKey === key,
									saved: savedKey === key,
									pinned: pinnedSet.has(entry),
									expiry: expiryMap && expiryMap[entry],
									temp,
									onPin: onPin ? (text, nextPinned) => onPin(target, text, nextPinned, key) : undefined,
									onSetExpiry: (entryText, ttl_days) => onWrite({ target, action: "set_expiry", entry: entryText, ttl_days }, key),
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
					onAdd: (content, ttl_days) => onAdd({ target, action: "add", content, ...(ttl_days ? { ttl_days } : {}) }),
				}),
			);
		}
		function PendingSection({ items, busy, onDecide, error, notice }) {
			if (!Array.isArray(items) || items.length === 0) return null;
			const staleItems = items.filter((it) => it && it.stale);
			const validItems = items.filter((it) => it && !it.stale);
			const runBatch = async (list, decision, okLabel) => {
				for (const it of list) {
					const result = await onDecide({ id: it.id, decision });
					if (!result?.ok) return notify.error(result?.error || "批量操作中断");
				}
				notify.success(okLabel);
			};
			return h(
				"section",
				{
					id: "dmn-pending-section",
					style: {
						...flatSection,
						padding: `${T.space[6]} ${T.space[7]}`,
						borderRadius: T.radius.lg,
						background: T.color.bgLayer2,
						border: `1px solid ${T.border.subtle}`,
					},
				},
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3], marginBottom: T.space[4] } },
					h(
						"div",
						{ style: { ...row, gap: T.space[3] } },
						h("strong", { style: { fontSize: T.font.lg } }, "待确认的后台改动"),
						h("span", { style: muted }, `${items.length} 条`),
					),
					h(
						"div",
						{ style: { ...row, gap: T.space[2], flexWrap: "wrap" } },
						staleItems.length > 1
							? h(
									"button",
									withFocus({
										type: "button",
										className: "dmn-ghost",
										style: ghostBtn,
										disabled: busy,
										onClick: () => void runBatch(staleItems, "discard", `已清理 ${staleItems.length} 条过期提案`),
									}),
									`清理全部过期 (${staleItems.length})`,
								)
							: null,
						validItems.length > 1
							? h(ConfirmButton, {
									label: `全部批准 (${validItems.length})`,
									confirmLabel: "确认全部批准？",
									danger: false,
									disabled: busy,
									onConfirm: () => void runBatch(validItems, "apply", `已批量批准 ${validItems.length} 条提案`),
								})
							: null,
						items.length > 1
							? h(ConfirmButton, {
									label: "全部丢弃",
									confirmLabel: "确认全部丢弃？",
									danger: true,
									disabled: busy,
									onConfirm: () => void runBatch(items, "discard", `已丢弃 ${items.length} 条提案`),
								})
							: null,
					),
				),
				h(
					"div",
					{ style: { ...muted, marginBottom: T.space[5] } },
					"后台整理拟删除或改写条目时需在这里批准；若条目自提案后已变动则标记「已过期」，直接丢弃即可。",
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
			const runBatch = async (decision, okLabel) => {
				for (const it of items) {
					const result = await onDecide({ id: it.id, decision });
					if (!result?.ok) return notify.error(result?.error || "批量操作中断");
				}
				notify.success(okLabel);
			};
			return h(
				"section",
				{
					style: {
						...flatSection,
						padding: `${T.space[6]} ${T.space[7]}`,
						borderRadius: T.radius.lg,
						background: T.color.bgLayer2,
						border: `1px solid ${T.border.subtle}`,
					},
				},
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3], marginBottom: T.space[4] } },
					h(
						"div",
						{ style: { ...row, gap: T.space[3] } },
						h("strong", { style: { fontSize: T.font.lg } }, "建议"),
						h("span", { style: muted }, `${items.length} 条`),
					),
					items.length > 1
						? h(
								"div",
								{ style: { ...row, gap: T.space[2] } },
								h(ConfirmButton, {
									label: `全部采纳 (${items.length})`,
									confirmLabel: "确认全部采纳？",
									danger: false,
									disabled: busy,
									onConfirm: () => void runBatch("accept", `已采纳 ${items.length} 条记忆建议`),
								}),
								h(ConfirmButton, {
									label: "全部丢弃",
									confirmLabel: "确认全部丢弃？",
									danger: true,
									disabled: busy,
									onConfirm: () => void runBatch("discard", `已丢弃 ${items.length} 条记忆建议`),
								}),
							)
						: null,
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
					h("strong", null, "SYNC · 同步"),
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
				const previous = typeof document !== "undefined" ? document.activeElement : null;
				const node = closeRef.current;
				if (node && typeof node.focus === "function") node.focus();
				return () => previous?.focus?.();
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
				{ key: "pending", label: "待确认", count: (counts && counts.pending) || 0 },
				{ key: "history", label: "变更历史", count: (counts && counts.history) || 0 },
				{ key: "conflicts", label: "冲突检测", count: (counts && counts.conflicts) || 0 },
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
						"aria-label": "活动中心",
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
						h("strong", { style: { fontSize: T.font.lg } }, "活动中心"),
						h(
							"button",
							withFocus({
								ref: closeRef,
								type: "button",
								style: ghostBtn,
								"aria-label": "关闭活动中心",
								onClick: onClose,
							}),
							"关闭",
						),
					),
					h(
						"div",
						{ style: drawerNav, role: "tablist", "aria-label": "活动中心分类" },
						tabs.map((tab) =>
							h(
								"button",
								withFocus({
									key: tab.key,
									type: "button",
									role: "tab",
									"aria-selected": section === tab.key,
									tabIndex: section === tab.key ? 0 : -1,
									onKeyDown: (event) => {
										const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
										if (!step) return;
										event.preventDefault();
										const next = (tabs.indexOf(tab) + step + tabs.length) % tabs.length;
										event.currentTarget.parentElement.children[next].focus();
										onSection(tabs[next].key);
									},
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

		function smartTitle(text, max = 24) {
			const clean = String(text ?? "")
				.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
				.replace(/[`*_~]/g, "")
				.replace(/(?:^|\n)\s*#+\s*/g, " ")
				.replace(/(?:^|\n)\s*[-*+]\s+/g, " ")
				.replace(/\s+/g, " ")
				.trim();
			if (!clean) return { topic: "未命名记忆", sub: "", full: "" };
			const colonIdx = clean.search(/[：:]/);
			if (colonIdx >= 2 && colonIdx <= 14) {
				const topic = clean.slice(0, colonIdx).trim();
				const rest = clean.slice(colonIdx + 1).trim();
				const sub = rest.length > 18 ? `${rest.slice(0, 17)}…` : rest;
				return { topic, sub, full: clean };
			}
			const punctIdx = clean.search(/[。；，,;]/);
			if (punctIdx >= 4 && punctIdx <= max) {
				return { topic: clean.slice(0, punctIdx).trim(), sub: "", full: clean };
			}
			const topic = clean.length <= max ? clean : `${clean.slice(0, max - 1)}…`;
			return { topic, sub: "", full: clean };
		}

		function trackSoftBg(target) {
			const map = {
				memory: T.palette.memorySoft,
				user: T.palette.userSoft,
				key: T.palette.keySoft,
				project: T.palette.projectSoft,
				daily: T.palette.dailySoft,
			};
			return map[target] || T.palette.accentSoft;
		}

		// P0：双向水平树（XMind 式）—— SOUL 居中、轨道按条数左右平衡、叶子定高竖排零重叠
		function runBidirectionalTreeLayout(nodes, edges, filterTrack, expandedLogs = {}, logShowAll = {}) {
			const soulNode = nodes.find((n) => n.target === "soul") || null;
			const memNodes = nodes.filter((n) => n.target !== "soul");
			const byTrack = new Map();
			for (const n of memNodes) {
				const list = byTrack.get(n.target) || [];
				list.push(n);
				byTrack.set(n.target, list);
			}

			const activeTracks = TRACK_META.filter((m) => {
				if (filterTrack) return m.key === filterTrack && (byTrack.get(m.key)?.length || 0) > 0;
				return (byTrack.get(m.key)?.length || 0) > 0;
			});

			const ROW_H = 36;
			const ROW_GAP = 8;
			const GROUP_GAP = 24;
			const SOUL_W = 120;
			const SOUL_H = 42;
			const HUB_W = 132;
			const HUB_H = 36;
			const LEAF_W = 240;

			const simNodes = [];
			const links = [];
			if (soulNode) {
				simNodes.push({
					id: soulNode.id,
					node: soulNode,
					target: "soul",
					isSoul: true,
					isHub: false,
					side: 0,
					w: SOUL_W,
					h: SOUL_H,
					x: 0,
					y: 0,
				});
			}
			const soulIdx = soulNode ? 0 : -1;

			// 为每个轨道计算可见条目与块高，再按高度贪心分配左右两侧（单轨筛选全放右侧）
			const groups = activeTracks.map((meta) => {
				const allList = byTrack.get(meta.key) || [];
				const isLogTrack = meta.key === "project" || meta.key === "daily";
				const collapsed = !filterTrack && isLogTrack && !expandedLogs[meta.key];
				let visibleList = collapsed ? [] : allList;
				let hiddenMore = 0;
				if (!collapsed && isLogTrack && !logShowAll[meta.key] && allList.length > 8) {
					visibleList = allList.slice(0, 8);
					hiddenMore = allList.length - 8;
				}
				const leafSlots = visibleList.length + (hiddenMore > 0 ? 1 : 0);
				const blockH = collapsed ? HUB_H : Math.max(HUB_H, leafSlots * (ROW_H + ROW_GAP) - ROW_GAP);
				return { meta, allList, visibleList, hiddenMore, collapsed, isLogTrack, blockH };
			});

			const leftGroups = [];
			const rightGroups = [];
			let leftH = 0;
			let rightH = 0;
			if (filterTrack) {
				for (const g of groups) rightGroups.push(g);
			} else {
				const sorted = [...groups].sort((a, b) => b.blockH - a.blockH);
				for (const g of sorted) {
					if (rightH <= leftH) {
						rightGroups.push(g);
						rightH += g.blockH + GROUP_GAP;
					} else {
						leftGroups.push(g);
						leftH += g.blockH + GROUP_GAP;
					}
				}
			}

			const placeSide = (sideGroups, side) => {
				if (sideGroups.length === 0) return;
				const totalH = sideGroups.reduce((s, g) => s + g.blockH, 0) + (sideGroups.length - 1) * GROUP_GAP;
				let cursorY = -totalH / 2;
				const hubX = side * 172;
				const leafX = side * (172 + HUB_W / 2 + 54 + LEAF_W / 2);

				for (const g of sideGroups) {
					const hubY = cursorY + g.blockH / 2;
					const hubId = `hub:${g.meta.key}`;
					const hubIdx = simNodes.length;
					simNodes.push({
						id: hubId,
						node: { id: hubId, target: g.meta.key, label: g.meta.label, entry: `${g.meta.label}（共 ${g.allList.length} 条）`, isHub: true },
						target: g.meta.key,
						isSoul: false,
						isHub: true,
						collapsed: g.collapsed,
						isLogTrack: g.isLogTrack,
						count: g.allList.length,
						side,
						w: HUB_W,
						h: HUB_H,
						x: hubX,
						y: hubY,
					});
					if (soulIdx >= 0) {
						links.push({ source: soulIdx, target: hubIdx, kind: "hub", targetTrack: g.meta.key, side });
					}

					if (!g.collapsed) {
						const leafSlots = g.visibleList.length + (g.hiddenMore > 0 ? 1 : 0);
						const leavesTotalH = leafSlots * (ROW_H + ROW_GAP) - ROW_GAP;
						let leafY = hubY - leavesTotalH / 2 + ROW_H / 2;
						for (const item of g.visibleList) {
							const leafIdx = simNodes.length;
							simNodes.push({
								id: item.id,
								node: item,
								target: item.target,
								isSoul: false,
								isHub: false,
								side,
								w: LEAF_W,
								h: ROW_H,
								x: leafX,
								y: leafY,
							});
							links.push({ source: hubIdx, target: leafIdx, kind: "branch", targetTrack: g.meta.key, side });
							leafY += ROW_H + ROW_GAP;
						}
						if (g.hiddenMore > 0) {
							const moreId = `more:${g.meta.key}`;
							const moreIdx = simNodes.length;
							simNodes.push({
								id: moreId,
								node: { id: moreId, target: g.meta.key, label: `再显示 ${g.hiddenMore} 条`, isMore: true },
								target: g.meta.key,
								isSoul: false,
								isHub: false,
								isMore: true,
								side,
								w: LEAF_W,
								h: ROW_H,
								x: leafX,
								y: leafY,
							});
							links.push({ source: hubIdx, target: moreIdx, kind: "branch", targetTrack: g.meta.key, side });
						}
					}
					cursorY += g.blockH + GROUP_GAP;
				}
			};

			placeSide(leftGroups, -1);
			placeSide(rightGroups, 1);

			// 语义跨轨连线（默认隐藏，仅在 hover/选中某节点时高亮展示）
			const idxById = new Map(simNodes.map((sn, i) => [sn.id, i]));
			const seen = new Set();
			for (const e of edges) {
				const si = idxById.get(e.source);
				const ti = idxById.get(e.target);
				if (si === undefined || ti === undefined || si === ti) continue;
				if (simNodes[si].isSoul || simNodes[ti].isSoul) continue;
				const key = si < ti ? `${si}:${ti}` : `${ti}:${si}`;
				if (seen.has(key)) continue;
				seen.add(key);
				links.push({ source: si, target: ti, kind: "semantic" });
				if (seen.size >= 50) break;
			}

			let minX = -180;
			let maxX = 180;
			let minY = -120;
			let maxY = 120;
			for (const sn of simNodes) {
				minX = Math.min(minX, sn.x - sn.w / 2);
				maxX = Math.max(maxX, sn.x + sn.w / 2);
				minY = Math.min(minY, sn.y - sn.h / 2);
				maxY = Math.max(maxY, sn.y + sn.h / 2);
			}
			const visibleLeafCount = simNodes.filter((sn) => !sn.isSoul && !sn.isHub && !sn.isMore).length;
			const collapsedTracks = groups.filter((g) => g.collapsed).map((g) => g.meta.label);
			return {
				simNodes,
				links,
				visibleLeafCount,
				collapsedTracks,
				bounds: { minX: minX - 48, maxX: maxX + 48, minY: minY - 40, maxY: maxY + 40 },
			};
		}

		// 知识图谱布局：支持按轨道过滤，最高度节点居中 + 一级邻居环绕 + 外圈有序排布
		function runEntityGraphLayout(entityGraph, filterTrack = "") {
			const allRawNodes = Array.isArray(entityGraph && entityGraph.nodes) ? entityGraph.nodes : [];
			const rawNodes = filterTrack
				? allRawNodes.filter(
						(ent) =>
							(Array.isArray(ent.tracks) && ent.tracks.includes(filterTrack)) ||
							(Array.isArray(ent.facts) && ent.facts.some((f) => f && f.track === filterTrack)),
					)
				: allRawNodes;
			const keptIds = new Set(rawNodes.map((n) => n.id));
			const rawEdges = (Array.isArray(entityGraph && entityGraph.edges) ? entityGraph.edges : []).filter(
				(e) => keptIds.has(e.source) && keptIds.has(e.target),
			);
			if (rawNodes.length === 0) {
				return { simNodes: [], links: [], visibleLeafCount: 0, collapsedTracks: [], bounds: { minX: -240, maxX: 240, minY: -160, maxY: 160 } };
			}
			const centerEnt = rawNodes[0];
			const centerNeighbors = new Set();
			for (const e of rawEdges) {
				if (e.source === centerEnt.id) centerNeighbors.add(e.target);
				if (e.target === centerEnt.id) centerNeighbors.add(e.source);
			}
			const ring1 = rawNodes.slice(1).filter((e) => centerNeighbors.has(e.id)).slice(0, 10);
			const ring1Ids = new Set(ring1.map((e) => e.id));
			const ring2 = rawNodes.slice(1).filter((e) => !ring1Ids.has(e.id));

			const makeNode = (ent, x, y, isCenter) => ({
				id: ent.id,
				node: { ...ent, isEntity: true, target: ent.kind || "concept", entry: ent.name },
				target: ent.kind || "concept",
				isSoul: isCenter,
				isHub: false,
				isEntity: true,
				side: x >= 0 ? 1 : -1,
				w: Math.max(110, Math.min(188, ent.name.length * 10 + 58)),
				h: isCenter ? 40 : 32,
				x,
				y,
			});

			const simNodes = [makeNode(centerEnt, 0, 0, true)];
			ring1.forEach((ent, i) => {
				const ang = -Math.PI / 2 + (i / Math.max(1, ring1.length)) * Math.PI * 2;
				simNodes.push(makeNode(ent, Math.cos(ang) * 185, Math.sin(ang) * 165, false));
			});
			ring2.forEach((ent, i) => {
				const ang = -Math.PI / 2 + (i / Math.max(1, ring2.length)) * Math.PI * 2;
				const rx = 355 + (i % 2) * 44;
				const ry = 290 + (i % 2) * 36;
				simNodes.push(makeNode(ent, Math.cos(ang) * rx, Math.sin(ang) * ry, false));
			});

			const idxById = new Map(simNodes.map((sn, i) => [sn.id, i]));
			const links = [];
			for (const e of rawEdges) {
				const si = idxById.get(e.source);
				const ti = idxById.get(e.target);
				if (si === undefined || ti === undefined || si === ti) continue;
				links.push({ source: si, target: ti, kind: "entity" });
			}

			let minX = -180;
			let maxX = 180;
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
				visibleLeafCount: simNodes.length,
				collapsedTracks: [],
				bounds: { minX: minX - 48, maxX: maxX + 48, minY: minY - 40, maxY: maxY + 40 },
			};
		}

		function MemoryMindMapView({ graph, soul, fullScreen, onOpenMemory, onOpenSoul }) {
			const stageRef = react.useRef(null);
			const [viewMode, setViewMode] = react.useState("entities"); // 'entities' (图谱) | 'bento' (总览)
			const [filterTrack, setFilterTrack] = react.useState("");
			const [bentoQuery, setBentoQuery] = react.useState("");
			const [expandedLogs, setExpandedLogs] = react.useState({ project: false, daily: false });
			const [logShowAll, setLogShowAll] = react.useState({ project: false, daily: false });
			const [hoveredId, setHoveredId] = react.useState("");
			const [selected, setSelected] = react.useState(null);
			const [pan, setPan] = react.useState({ x: 0, y: 0, zoom: 0.96 });
			const [nodeOffsets, setNodeOffsets] = react.useState({});
			const dragRef = react.useRef(null);

			const rawNodes = Array.isArray(graph && graph.nodes) ? graph.nodes : [];
			const edges = Array.isArray(graph && graph.edges) ? graph.edges : [];
			const entityGraph = (graph && graph.entityGraph) || { nodes: [], edges: [] };

			const soulText = (soul && soul.content && soul.content.trim()) || "";
			const soulPreview = soulText
				? soulText.replace(/^#+\s*/gm, "").replace(/\s+/g, " ").trim()
				: "尚未设定 SOUL.md，点击配置回复风格、协作约定与行为边界。";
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
				() =>
					viewMode === "entities"
						? runEntityGraphLayout(entityGraph, filterTrack)
						: runBidirectionalTreeLayout(allNodes, edges, filterTrack, expandedLogs, logShowAll),
				[viewMode, entityGraph, allNodes, edges, filterTrack, expandedLogs, logShowAll],
			);

			react.useEffect(() => {
				setNodeOffsets({});
				setSelected(null);
			}, [filterTrack, viewMode]);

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
				if (viewMode === "network" || viewMode === "entities") fitView();
			}, [viewMode, filterTrack, expandedLogs, logShowAll, fitView]);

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

			const bentoQ = bentoQuery.trim().toLowerCase();
			const filteredMemory = memoryNodes.filter((n) => {
				if (filterTrack && n.target !== filterTrack) return false;
				if (viewMode === "bento" && bentoQ) {
					return String(n.entry || "").toLowerCase().includes(bentoQ);
				}
				return true;
			});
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
							const empty = count === 0;
							return h(
								"button",
								withFocus({
									key: meta.key,
									type: "button",
									disabled: empty,
									style: { ...filterChip(active), opacity: empty ? 0.42 : 1, cursor: empty ? "not-allowed" : "pointer" },
									onClick: () => !empty && setFilterTrack(active ? "" : meta.key),
								}),
								h("span", { style: { width: T.space[3], height: T.space[3], borderRadius: T.radius.pill, background: trackColor(meta.key) } }),
								`${meta.label} ${count}`,
							);
						}),
					),
					h(UiSegmented, {
						options: [
							{ id: "entities", label: `图谱${entityGraph.nodes.length ? ` (${entityGraph.nodes.length})` : ""}` },
							{ id: "bento", label: "总览" },
						],
						value: viewMode === "bento" ? "bento" : "entities",
						onChange: (next) => {
							setSelected(null);
							setViewMode(next);
						},
					}),
				),

				// ==================== 分层放射「脑图」与「实体图谱」 ====================
				viewMode === "network" || viewMode === "entities"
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
									viewMode === "entities"
										? layout.simNodes.length > 0
											? `图谱 · ${layout.simNodes.length} 个节点 · ${layout.links.length} 条关联`
											: "图谱 · 当前轨道暂无关联节点"
										: `显示 ${layout.visibleLeafCount ?? 0} / ${memoryNodes.length} 条${layout.collapsedTracks && layout.collapsedTracks.length ? ` · ${layout.collapsedTracks.join("、")}已折叠` : ""} · 双击空白处适应画布`,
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
									// 水平三次贝塞尔树枝（从节点边缘出发）；语义跨轨线默认隐藏，仅聚焦时浮现
									h(
										"svg",
										{
											style: { position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" },
											width: 1,
											height: 1,
										},
										layout.links.map((lk) => {
											const a = posNodes[lk.source];
											const b = posNodes[lk.target];
											if (!a || !b) return null;
											const hot = isFocusActive && (a.id === focusId || b.id === focusId);
											if (lk.kind === "semantic" && !hot) return null;
											const dimmed = isFocusActive && !hot;
											let d;
											if (lk.kind === "hub" || lk.kind === "branch") {
												const dir = lk.side || (b.x >= a.x ? 1 : -1);
												const x1 = a.x + dir * (a.w / 2);
												const y1 = a.y;
												const x2 = b.x - dir * (b.w / 2);
												const y2 = b.y;
												const mx = (x1 + x2) * 0.5;
												d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
											} else {
												const mx = (a.x + b.x) * 0.5;
												const my = (a.y + b.y) * 0.5 - 24;
												d = `M ${a.x} ${a.y} Q ${mx} ${my}, ${b.x} ${b.y}`;
											}
											const branchStroke = lk.targetTrack ? trackColor(lk.targetTrack) : T.mindmap.edgeStrong;
											return h("path", {
												key: `${a.id}-${b.id}-${lk.kind}`,
												d,
												fill: "none",
												stroke: hot ? T.palette.accent : lk.kind === "hub" || lk.kind === "branch" ? branchStroke : T.mindmap.edgeStrong,
												strokeWidth: hot ? 1.8 : lk.kind === "hub" ? 1.5 : 1.25,
												strokeDasharray: lk.kind === "semantic" ? "4 3" : "none",
												strokeLinecap: "round",
												opacity: dimmed ? 0.14 : hot ? 0.95 : lk.kind === "hub" || lk.kind === "branch" ? 0.45 : 0.38,
											});
										}),
									),
									// 三级视觉分层节点（SOUL / 轨道枢纽 / 记忆叶子）
									posNodes.map((sn) => {
										const isSel = selected && selected.id === sn.id;
										const isHov = hoveredId === sn.id;
										const isNb = Boolean(focusNeighbors && focusNeighbors.has(sn.id));
										const active = isSel || isHov;
										const dimmed = isFocusActive && !active && !isNb;
										const color = sn.isSoul ? T.palette.accent : trackColor(sn.target);
										const parsed = !sn.isSoul && !sn.isHub && !sn.isEntity && !sn.isMore ? smartTitle(sn.node.entry || sn.node.label) : null;
										const nodeStyle = sn.isSoul
											? {
													width: `${sn.w}px`,
													height: `${sn.h}px`,
													padding: `0 ${T.space[6]}`,
													borderRadius: T.radius.pill,
													border: `1.5px solid ${T.palette.accent}`,
													background: active ? T.palette.accentSoft : T.color.bgBase,
													boxShadow: T.shadow.glow,
													fontFamily: T.serif,
													fontSize: T.font.lg,
													fontWeight: 600,
													justifyContent: "center",
												}
											: sn.isHub
												? {
														width: `${sn.w}px`,
														height: `${sn.h}px`,
														padding: `0 ${T.space[4]}`,
														borderRadius: T.radius.md,
														border: `1px solid ${active ? color : T.border.base}`,
														borderLeft: `3px solid ${color}`,
														background: trackSoftBg(sn.target),
														boxShadow: T.shadow.card,
														fontSize: T.font.sm,
														fontWeight: 600,
														justifyContent: "space-between",
													}
												: sn.isMore
													? {
															width: `${sn.w}px`,
															height: `${sn.h}px`,
															padding: `0 ${T.space[4]}`,
															borderRadius: T.radius.md,
															border: `1px dashed ${T.border.base}`,
															background: "transparent",
															fontSize: T.font.xs,
															fontWeight: 500,
															justifyContent: "center",
														}
													: {
															width: sn.isEntity ? "auto" : `${sn.w}px`,
															maxWidth: sn.isEntity ? "200px" : `${sn.w}px`,
															height: `${sn.h}px`,
															padding: `0 ${T.space[4]}`,
															borderRadius: sn.isEntity ? T.radius.pill : T.radius.md,
															border: `1px solid ${active ? T.palette.accent : isNb ? T.mindmap.accentBorder : T.border.base}`,
															background: active ? T.palette.accentSoft : T.color.bgLayer2,
															boxShadow: active ? T.shadow.cardHover : T.shadow.card,
															fontSize: T.font.sm,
															fontWeight: active || sn.node.pinned ? 600 : 400,
															justifyContent: "flex-start",
														};
										return h(
											"button",
											withFocus({
												key: sn.id,
												type: "button",
												className: "dmn-mm-card",
												title: parsed ? parsed.full : sn.node.entry || sn.node.label,
												style: {
													position: "absolute",
													left: `${sn.x}px`,
													top: `${sn.y}px`,
													transform: "translate(-50%, -50%)",
													color: sn.isMore ? T.color.textSecondary : T.color.text,
													cursor: "pointer",
													opacity: dimmed ? 0.2 : 1,
													display: "inline-flex",
													alignItems: "center",
													gap: T.space[2],
													zIndex: active ? 4 : sn.isSoul ? 3 : sn.isHub ? 3 : 2,
													transition: "opacity 160ms ease, border-color 160ms ease, background-color 160ms ease",
													...nodeStyle,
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
													if (sn.isMore) {
														setLogShowAll((prev) => ({ ...prev, [sn.target]: true }));
														return;
													}
													if (sn.isHub) {
														if (sn.isLogTrack) {
															setExpandedLogs((prev) => ({ ...prev, [sn.target]: !prev[sn.target] }));
														} else {
															setFilterTrack((prev) => (prev === sn.target ? "" : sn.target));
														}
														return;
													}
													setSelected(isSel ? null : sn.node);
												},
											}),
											!sn.isHub && !sn.isMore
												? h("span", {
														style: {
															width: T.space[3],
															height: T.space[3],
															borderRadius: T.radius.pill,
															background: color,
															flexShrink: 0,
														},
													})
												: null,
											sn.isSoul
												? h("span", null, "SOUL")
												: sn.isHub
													? h(
															"span",
															{ style: { display: "inline-flex", alignItems: "center", justifyContent: "space-between", width: "100%", gap: T.space[2] } },
															h("span", { style: { whiteSpace: "nowrap" } }, `${sn.node.label}${sn.isLogTrack ? (sn.collapsed ? " ▸" : " ▾") : ""}`),
															h(
																"span",
																{
																	style: {
																		fontSize: T.font.xs,
																		padding: `0 ${T.space[2]}`,
																		borderRadius: T.radius.pill,
																		background: T.color.bgBase,
																		color: color,
																	},
																},
																String(sn.count),
															),
														)
													: sn.isMore
														? h("span", null, sn.node.label)
														: sn.isEntity
															? h("span", { style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, `${sn.node.name} (${sn.node.factCount || 0})`)
															: h(
																	"span",
																	{ style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: "left" } },
																	sn.node.pinned ? "★ " : "",
																	h("strong", { style: { fontWeight: 600 } }, parsed.topic),
																	parsed.sub ? h("span", { style: { color: T.color.textTertiary, fontWeight: 400 } }, ` · ${parsed.sub}`) : null,
																),
										);
									}),
								),
							),

							// 左下角缩放胶囊（彻底避开右下角第三方桌宠挂件）
							h(
								"div",
								{
									style: {
										position: "absolute",
										left: T.space[5],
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
												selected.target === "soul"
													? "SOUL 核心人格"
													: selected.isEntity
														? `节点 · ${selected.kind || "concept"}`
														: trackLabel(selected.target),
											),
											h(
												"button",
												withFocus({ type: "button", style: { border: "none", background: "transparent", color: T.color.textTertiary, cursor: "pointer", fontSize: T.font.xs }, onClick: () => setSelected(null) }),
												"✕",
											),
										),
										selected.isEntity
											? h(
													"div",
													{ style: { display: "flex", flexDirection: "column", gap: T.space[2], marginBottom: T.space[4] } },
													h("strong", { style: { fontSize: T.font.md, color: T.color.text } }, selected.name),
													h("div", { style: muted }, `关联 ${selected.factCount || 0} 条记忆`),
													Array.isArray(selected.facts) && selected.facts.length > 0
														? selected.facts.map((f) =>
																h(
																	"button",
																	withFocus({
																		key: f.id,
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
																		},
																		onClick: () => onOpenMemory && onOpenMemory(f.track),
																	}),
																	`${trackLabel(f.track)} · ${f.label}`,
																),
															)
														: null,
												)
											: h(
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
									h(
										"p",
										{
											style: {
												margin: 0,
												fontFamily: T.serif,
												fontSize: T.font.sm,
												lineHeight: T.line.relaxed,
												color: T.color.textSecondary,
												display: "-webkit-box",
												WebkitLineClamp: 3,
												WebkitBoxOrient: "vertical",
												overflow: "hidden",
											},
										},
										soulPreview,
									),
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
							h(
								"div",
								{ style: { display: "flex", alignItems: "center", gap: T.space[2] } },
								h("input", {
									type: "text",
									value: bentoQuery,
									placeholder: "按关键词筛选总览卡片…",
									"aria-label": "筛选总览卡片",
									style: {
										flex: "1 1 240px",
										maxWidth: "360px",
										font: "inherit",
										fontSize: T.font.sm,
										padding: `${T.space[2]} ${T.space[4]}`,
										borderRadius: T.radius.md,
										border: `1px solid ${T.border.base}`,
										background: T.color.bgBase,
										color: T.color.text,
									},
									onChange: (e) => setBentoQuery(e.target.value),
								}),
								bentoQuery
									? h(
											"button",
											withFocus({ type: "button", className: "dmn-ghost", style: ghostBtn, onClick: () => setBentoQuery("") }),
											"清空",
										)
									: null,
							),
							bentoGroups.length === 0
								? h(UiEmptyState, { message: bentoQuery ? `未找到包含「${bentoQuery}」的记忆条目` : "暂无记忆条目" })
								: bentoGroups.map((group) =>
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
													title: item.entry,
													style: {
														padding: `${T.space[5]} ${T.space[6]}`,
														borderRadius: T.radius.md,
														background: T.color.bgLayer2,
														border: `1px solid ${T.border.subtle}`,
														textAlign: "left",
														cursor: "pointer",
														color: T.color.text,
														fontSize: T.font.sm,
														lineHeight: T.line.base,
													},
													onClick: () => onOpenMemory?.(group.key),
												}),
												h(
													"span",
													{
														style: {
															display: "-webkit-box",
															WebkitLineClamp: 4,
															WebkitBoxOrient: "vertical",
															overflow: "hidden",
															wordBreak: "break-word",
														},
													},
													`${item.pinned ? "★ " : ""}${item.entry}`,
												),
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
			const evolution = Array.isArray(soul && soul.evolution) ? soul.evolution : [];
			const charLimit = (soul && soul.limit) || 8000;
			const charPct = Math.min(100, Math.round((draft.trim().length / Math.max(1, charLimit)) * 100));

			const runSoulAction = async (body, okText) => {
				setSaving(true);
				setMsg("");
				setErr("");
				try {
					const data = await fetchJson(API.soul, body);
					if (!data || data.ok === false) {
						const e = (data && data.error) || "操作失败";
						setErr(e);
						notify.error(e);
					} else {
						if (data.soul) onChanged?.(data.soul);
						setMsg(okText);
						notify.success(okText);
					}
				} catch (e) {
					const m = (e && e.message) || String(e);
					setErr(m);
					notify.error(m);
				} finally {
					setSaving(false);
				}
			};

			return h(
				"div",
				{
					className: "dmn-fade",
					"data-dsh-soul-view": "",
					style: { maxWidth: "740px", margin: "0 auto", display: "flex", flexDirection: "column", gap: T.space[6] },
				},
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[4] } },
					h(
						"div",
						{ style: { ...row, gap: T.space[4] } },
						h("span", { style: { fontFamily: T.serif, fontSize: T.font.display, fontWeight: 600 } }, "SOUL.md"),
						h(UiSwitch, {
							checked: enabled,
							disabled: saving,
							label: enabled ? "注入中" : "已暂停",
							onChange: (next) => void runSoulAction({ action: "toggle", enabled: next }, next ? "已启用 SOUL 注入" : "已暂停 SOUL 注入"),
						}),
					),
					h(
						"div",
						{ style: { ...row, gap: T.space[3] } },
						h(
							"button",
							withFocus({
								type: "button",
								className: "dmn-ghost",
								style: { ...ghostBtn, opacity: tray === "templates" ? 1 : 0.72 },
								onClick: () => setTray(tray === "templates" ? "" : "templates"),
							}),
							"模板与导入",
						),
					),
				),
				h(
					"div",
					{ style: { display: "flex", alignItems: "center", gap: T.space[4] } },
					h("div", { style: { ...thinTrack, flex: 1 } }, h("div", { style: barFill(charPct) })),
					h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary, flexShrink: 0 } }, `${draft.trim().length} / ${charLimit} 字 · ⌘S 保存`),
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
					placeholder: "写下助手的人格、表达风格、沟通原则与边界（建议明确称呼关系，如「用户称呼我为 X；我称呼用户为 Y」，避免人称混淆）…",
					"aria-label": "SOUL 人格内容",
					onChange: (e) => setDraft(e.target.value),
					onKeyDown: (e) => {
						if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
							e.preventDefault();
							if (dirty && !saving) void runSoulAction({ action: "save", content: draft }, "已保存 SOUL.md");
						}
					},
				}),
				// SOUL 自我成长与重塑演化流程图（紧接编辑区下方）
				h(
					UiCard,
					{
						title: `SOUL 演化流程图（${evolution.length} 个里程碑）`,
						subtitle: "记录每次人格重塑与成长的关键变化，支持一键回滚",
					},
					evolution.length === 0
						? h(UiEmptyState, { message: "尚未记录演化轨迹，保存 SOUL.md 后将从 v1 开始记录每次成长。" })
						: h(
								"div",
								{
									"data-soul-evolution-flow": "",
									style: { display: "flex", flexDirection: "column", gap: T.space[0] },
								},
								evolution.map((node, idx) => {
									const isLast = idx === evolution.length - 1;
									const deltaText =
										idx === 0
											? `${node.chars} 字`
											: node.delta_chars > 0
												? `+${node.delta_chars} 字`
												: `${node.delta_chars} 字`;
									const deltaColor =
										idx === 0
											? T.color.textTertiary
											: node.delta_chars > 0
												? T.color.success
												: node.delta_chars < 0
													? T.color.warn
													: T.color.textTertiary;
									return h(
										"div",
										{
											key: `${node.version}-${node.id}`,
											style: { display: "grid", gridTemplateColumns: "28px minmax(0, 1fr)", gap: T.space[3] },
										},
										// 左侧流程图节点与连线
										h(
											"div",
											{ style: { display: "flex", flexDirection: "column", alignItems: "center" } },
											h("span", {
												style: {
													width: node.is_current ? "14px" : "10px",
													height: node.is_current ? "14px" : "10px",
													marginTop: T.space[3],
													borderRadius: T.radius.pill,
													background: node.is_current ? T.palette.accent : T.color.bgBase,
													border: `2px solid ${node.is_current ? T.palette.accent : T.border.strong}`,
													boxShadow: node.is_current ? T.shadow.glow : "none",
													flexShrink: 0,
												},
											}),
											!isLast
												? h("div", {
														style: {
															width: "2px",
															flex: 1,
															minHeight: "24px",
															background: T.border.subtle,
															margin: `${T.space[1]} 0`,
														},
													})
												: null,
										),
										// 右侧里程碑卡片
										h(
											"div",
											{
												style: {
													marginBottom: isLast ? T.space[0] : T.space[4],
													padding: `${T.space[4]} ${T.space[5]}`,
													borderRadius: T.radius.md,
													background: T.color.bgLayer1,
													border: `1px solid ${node.is_current ? T.mindmap.accentBorder : T.border.subtle}`,
													display: "flex",
													flexDirection: "column",
													gap: T.space[2],
												},
											},
											h(
												"div",
												{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[2] } },
												h(
													"div",
													{ style: { ...row, gap: T.space[2], flexWrap: "wrap" } },
													h(
														"span",
														{
															style: {
																fontSize: T.font.xs,
																fontWeight: 600,
																padding: `${T.space[1]} ${T.space[3]}`,
																borderRadius: T.radius.pill,
																background: node.is_current ? T.palette.accentSoft : T.color.fillQuiet,
																color: node.is_current ? T.palette.accent : T.color.textSecondary,
															},
														},
														`${node.version} · ${node.stage_label}`,
													),
													h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, formatClock(node.saved_at)),
													h("span", { style: { fontSize: T.font.xs, color: deltaColor, fontWeight: 500 } }, deltaText),
												),
												!node.is_current && node.id && node.id !== "current"
													? h(ConfirmButton, {
															label: "回滚到此版",
															confirmLabel: "确认回滚？",
															danger: false,
															disabled: saving,
															onConfirm: () => void runSoulAction({ action: "restore", id: node.id }, `已回滚至 ${node.version}`),
														})
													: node.is_current
														? h("span", { style: { fontSize: T.font.xs, color: T.palette.accent, fontWeight: 600 } }, "当前生效")
														: null,
											),
											h("div", { style: { fontSize: T.font.sm, color: T.color.text, fontWeight: 500 } }, node.growth_summary),
											Array.isArray(node.added_points) && node.added_points.length > 0
												? h(
														"div",
														{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
														node.added_points.map((pt, pIdx) =>
															h("span", { key: `a-${pIdx}`, style: { fontSize: T.font.xs, color: T.color.success } }, `+ ${pt}`),
														),
													)
												: null,
											Array.isArray(node.removed_points) && node.removed_points.length > 0
												? h(
														"div",
														{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
														node.removed_points.map((pt, pIdx) =>
															h("span", { key: `r-${pIdx}`, style: { fontSize: T.font.xs, color: T.color.textTertiary } }, `− ${pt}`),
														),
													)
												: null,
										),
									);
								}),
							),
				),
				h(SaveBar, {
					count: dirty ? 1 : 0,
					saving,
					saveLabel: "保存 SOUL.md",
					onDiscard: () => setDraft((soul && soul.content) || ""),
					onSave: () => void runSoulAction({ action: "save", content: draft }, "已保存 SOUL.md"),
				}),
			);
		}

		/* -------------------- Skills View (第 5 主视图：技能库管理) -------------------- */

		function clipSkillDesc(text, max = 60) {
			const clean = String(text ?? "").replace(/\s+/g, " ").trim();
			if (clean.length <= max) return clean;
			return `${clean.slice(0, max)}…`;
		}

		function formatRelativeTime(iso, nowMs = Date.now()) {
			if (!iso) return "暂无活动";
			const ts = Date.parse(iso);
			if (!Number.isFinite(ts)) return "暂无活动";
			const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
			if (diffSec < 60) return "刚刚";
			const diffMin = Math.floor(diffSec / 60);
			if (diffMin < 60) return `${diffMin} 分钟前`;
			const diffHour = Math.floor(diffMin / 60);
			if (diffHour < 24) return `${diffHour} 小时前`;
			const diffDay = Math.floor(diffHour / 24);
			if (diffDay < 30) return `${diffDay} 天前`;
			const diffMonth = Math.floor(diffDay / 30);
			if (diffMonth < 12) return `${diffMonth} 个月前`;
			return `${Math.floor(diffMonth / 12)} 年前`;
		}

		const SKILL_CATEGORIES = ["开发调试", "系统运维", "日常效率", "信息检索", "内容创作", "笔记归档", "智能体协作", "未分类"];

		function renderSkillMarkdown(rawText) {
			const stripped = String(rawText || "").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "").trim();
			if (!stripped) return h("div", { style: muted }, "（正文为空）");
			const lines = stripped.split(/\r?\n/);
			const blocks = [];
			let i = 0;
			let keyIdx = 0;
			while (i < lines.length) {
				const line = lines[i];
				if (/^```/.test(line.trim())) {
					const codeLines = [];
					i += 1;
					while (i < lines.length && !/^```/.test(lines[i].trim())) {
						codeLines.push(lines[i]);
						i += 1;
					}
					i += 1;
					blocks.push(
						h(
							"pre",
							{
								key: `md-code-${keyIdx++}`,
								style: {
									margin: `${T.space[2]} 0`,
									padding: `${T.space[3]} ${T.space[4]}`,
									borderRadius: T.radius.md,
									background: T.color.bgBase,
									border: `1px solid ${T.border.subtle}`,
									fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
									fontSize: T.font.xs,
									lineHeight: T.line.base,
									overflowX: "auto",
									whiteSpace: "pre-wrap",
									wordBreak: "break-word",
								},
							},
							codeLines.join("\n"),
						),
					);
					continue;
				}
				const hMatch = /^(#{1,3})\s+(.+)$/.exec(line.trim());
				if (hMatch) {
					const lvl = hMatch[1].length;
					blocks.push(
						h(
							"div",
							{
								key: `md-h-${keyIdx++}`,
								style: {
									fontSize: lvl === 1 ? T.font.lg : lvl === 2 ? T.font.md : T.font.sm,
									fontWeight: 600,
									color: T.color.text,
									marginTop: T.space[4],
									marginBottom: T.space[1],
								},
							},
							hMatch[2],
						),
					);
					i += 1;
					continue;
				}
				if (/^>\s*/.test(line.trim())) {
					blocks.push(
						h(
							"div",
							{
								key: `md-q-${keyIdx++}`,
								style: {
									borderLeft: `3px solid ${T.mindmap.accentBorder}`,
									paddingLeft: T.space[3],
									margin: `${T.space[2]} 0`,
									color: T.color.textSecondary,
									fontSize: T.font.sm,
								},
							},
							line.trim().replace(/^>\s*/, ""),
						),
					);
					i += 1;
					continue;
				}
				if (/^([-*]|\d+\.)\s+/.test(line.trim())) {
					const items = [];
					while (i < lines.length && /^([-*]|\d+\.)\s+/.test(lines[i].trim())) {
						items.push(lines[i].trim().replace(/^([-*]|\d+\.)\s+/, ""));
						i += 1;
					}
					blocks.push(
						h(
							"ul",
							{
								key: `md-ul-${keyIdx++}`,
								style: {
									margin: `${T.space[2]} 0`,
									paddingLeft: T.space[6],
									fontSize: T.font.sm,
									lineHeight: T.line.loose,
									color: T.color.text,
								},
							},
							items.map((it, idx) => h("li", { key: `li-${idx}` }, it)),
						),
					);
					continue;
				}
				if (!line.trim()) {
					i += 1;
					continue;
				}
				blocks.push(
					h(
						"p",
						{
							key: `md-p-${keyIdx++}`,
							style: {
								margin: `${T.space[2]} 0`,
								fontSize: T.font.sm,
								lineHeight: T.line.loose,
								color: T.color.text,
								whiteSpace: "pre-wrap",
								wordBreak: "break-word",
							},
						},
						line,
					),
				);
				i += 1;
			}
			return h("div", { style: { display: "flex", flexDirection: "column" } }, blocks);
		}

		function SkillsView({ initialData = null } = {}) {
			const [data, setData] = react.useState(initialData);
			const [loading, setLoading] = react.useState(!initialData);
			const [error, setError] = react.useState("");
			const [notice, setNotice] = react.useState("");
			const [filter, setFilter] = react.useState("");
			const [statusFilter, setStatusFilter] = react.useState("all"); // all | active | disabled | risky
			const initFirstSkill = Array.isArray(initialData && initialData.skills) && initialData.skills.length > 0 ? initialData.skills[0].name : "";
			const [selectedName, setSelectedName] = react.useState(initFirstSkill);
			const [collapsedCats, setCollapsedCats] = react.useState({});
			const [contents, setContents] = react.useState({});
			const [readingName, setReadingName] = react.useState("");
			const [busyName, setBusyName] = react.useState("");
			const [editingName, setEditingName] = react.useState("");
			const [editDraft, setEditDraft] = react.useState("");
			const [deletingName, setDeletingName] = react.useState("");
			const [absorbedInto, setAbsorbedInto] = react.useState("");
			const [extraTab, setExtraTab] = react.useState(""); // '' | 'history' | 'ledger' | 'cases'
			const [casePrompt, setCasePrompt] = react.useState("");
			const [caseExpect, setCaseExpect] = react.useState("");
			// 新建技能面板
			const [createOpen, setCreateOpen] = react.useState(false);
			const [newSkill, setNewSkill] = react.useState({ name: "", category: "开发调试", description: "", body: "## 适用场景\n\n## 执行步骤\n1. " });
			// Hermes 导入面板
			const [hermesOpen, setHermesOpen] = react.useState(false);
			const [hermesDir, setHermesDir] = react.useState("");
			const [hermesScan, setHermesScan] = react.useState(null);
			const [hermesSelected, setHermesSelected] = react.useState({});
			const [hermesEnable, setHermesEnable] = react.useState(true);
			const [hermesBusy, setHermesBusy] = react.useState("");
			// Curator 巡检设置面板
			const [curatorOpen, setCuratorOpen] = react.useState(false);
			const [curatorForm, setCuratorForm] = react.useState(null);
			const [curatorSaving, setCuratorSaving] = react.useState(false);

			const listSeq = react.useRef(0);
			const detailSeq = react.useRef(0);
			const savedCurator = react.useRef(null);
			const loadSkills = react.useCallback(async (preferred = "") => {
				const seq = ++listSeq.current;
				setLoading(true);
				setError("");
				try {
					const res = await fetchJson(API.skills);
					if (seq !== listSeq.current) return;
					if (!res || res.ok === false) {
						setError((res && res.error) || "加载技能列表失败");
					} else {
						setData(res);
						const list = Array.isArray(res.skills) ? res.skills : [];
						setSelectedName((prev) => list.find((s) => s.name === (preferred || prev))?.name || list[0]?.name || "");
					}
				} catch (err) {
					setError((err && err.message) || String(err));
				} finally {
					if (seq === listSeq.current) setLoading(false);
				}
			}, []);

			const loadSkillDetail = react.useCallback(async (name) => {
				if (!name) return;
				const seq = ++detailSeq.current;
				setReadingName(name);
				try {
					const res = await fetchJson(API.skills, { action: "read", name });
					if (seq !== detailSeq.current) return;
					if (!res || res.ok === false) {
						setContents((prev) => ({ ...prev, [name]: { error: (res && res.error) || "读取失败" } }));
					} else {
						setContents((prev) => ({
							...prev,
							[name]: {
								text: String(res.text ?? ""),
								path: res.path || "",
								category: res.category || "未分类",
								history: Array.isArray(res.history) ? res.history : [],
								ledger: Array.isArray(res.ledger) ? res.ledger : [],
								cases: Array.isArray(res.cases) ? res.cases : [],
								score: typeof res.score === "number" ? res.score : undefined,
							},
						}));
					}
				} catch (err) {
					if (seq !== detailSeq.current) return;
					setContents((prev) => ({ ...prev, [name]: { error: (err && err.message) || String(err) } }));
				} finally {
					if (seq === detailSeq.current) setReadingName("");
				}
			}, []);

			react.useEffect(() => {
				if (!initialData) void loadSkills();
			}, [initialData, loadSkills]);

			react.useEffect(() => {
				if (selectedName) void loadSkillDetail(selectedName);
				else setReadingName("");
				return () => { ++detailSeq.current; };
			}, [selectedName, data, loadSkillDetail]);

			const openCuratorPanel = async () => {
				const next = !curatorOpen;
				setCuratorOpen(next);
				if (next) {
					setCuratorForm(null);
					setError("");
					setCuratorSaving(true);
					try {
						const res = await fetchJson(API.settings);
						if (!res?.settings || res.ok === false) throw new Error(res?.error || "读取设置失败");
						savedCurator.current = res.settings;
						setCuratorForm(res.settings);
					} catch (err) {
						setError(err.message);
						setCuratorOpen(false);
					} finally {
						setCuratorSaving(false);
					}
				}
			};

			const saveCuratorPatch = async (patch) => {
				if (curatorSaving || Object.entries(patch).every(([key, value]) => savedCurator.current?.[key] === value)) {
					setCuratorForm(savedCurator.current);
					return;
				}
				setError("");
				setCuratorSaving(true);
				try {
					const next = { ...(curatorForm || {}), ...patch };
					setCuratorForm(next);
					const res = await fetchJson(API.settings, { settings: patch });
					if (res && res.ok !== false && res.settings) {
						savedCurator.current = res.settings;
						setCuratorForm(res.settings);
						setNotice("技能自动巡检设置已保存并热生效");
					} else {
						setCuratorForm(savedCurator.current);
						setError((res && res.error) || "保存巡检设置失败");
					}
				} catch (err) {
					setCuratorForm(savedCurator.current);
					setError((err && err.message) || String(err));
				} finally {
					setCuratorSaving(false);
				}
			};

			const runHermesScan = async (customDir = hermesDir) => {
				setHermesScan(null);
				setHermesSelected({});
				setHermesBusy("scan");
				setError("");
				try {
					const res = await fetchJson(API.skills, { action: "scan_hermes", ...(customDir.trim() ? { dir: customDir.trim() } : {}) });
					if (!res || res.ok === false) {
						setError((res && res.error) || "扫描 Hermes 目录失败");
					} else {
						setHermesScan(res);
						if (res.dir) setHermesDir(res.dir);
						const initSel = {};
						for (const cat of Array.isArray(res.categories) ? res.categories : []) {
							for (const sk of Array.isArray(cat.skills) ? cat.skills : []) {
								if (!sk.exists && sk.valid !== false) initSel[sk.name] = true;
							}
						}
						setHermesSelected(initSel);
					}
				} catch (err) {
					setError((err && err.message) || String(err));
				} finally {
					setHermesBusy("");
				}
			};

			const runHermesImport = async () => {
				if (hermesBusy || !hermesScan?.found) return;
				const names = hermesSelectedList.map((s) => s.name);
				if (names.length === 0) {
					setError("请至少勾选一个技能再导入");
					return;
				}
				setHermesBusy("import");
				setError("");
				try {
					const res = await fetchJson(API.skills, {
						action: "import_hermes",
						dir: hermesScan.dir,
						names,
						enable: hermesEnable,
					});
					if (!res || res.ok === false) {
						setError((res && res.error) || "导入失败");
					} else {
						const impCount = Array.isArray(res.imported) ? res.imported.length : 0;
						const skipCount = Array.isArray(res.skipped) ? res.skipped.length : 0;
						setNotice(`已从 Hermes 导入 ${impCount} 个技能${skipCount ? `（跳过 ${skipCount} 个同名）` : ""}`);
						setHermesOpen(false);
						setHermesScan(null);
						setHermesSelected({});
						await loadSkills();
						if (res.failed?.length) setError(`成功 ${impCount} 个，失败 ${res.failed.length} 个：${res.failed[0].name} · ${res.failed[0].error}`);
					}
				} catch (err) {
					setError((err && err.message) || String(err));
				} finally {
					setHermesBusy("");
				}
			};

			const runCreateSkill = async () => {
				const name = newSkill.name.trim().toLowerCase();
				const description = newSkill.description.trim();
				if (!name || !description) {
					setError("请填写技能名（kebab-case）和一句话简介");
					return;
				}
				setBusyName("__create__");
				setError("");
				try {
					const res = await fetchJson(API.skills, {
						action: "create",
						name,
						category: newSkill.category,
						description,
						body: newSkill.body,
					});
					if (!res || res.ok === false) {
						setError((res && res.error) || "创建失败");
					} else {
						setNotice(`已新建技能「${res.name}」`);
						setCreateOpen(false);
						setNewSkill({ name: "", category: "开发调试", description: "", body: "## 适用场景\n\n## 执行步骤\n1. " });
						setFilter("");
						setStatusFilter("all");
						setCollapsedCats({});
						setDeletingName("");
						setAbsorbedInto("");
						setExtraTab("");
						await loadSkills(res.name);
					}
				} catch (err) {
					setError((err && err.message) || String(err));
				} finally {
					setBusyName("");
				}
			};

			const runActionAndReload = async (skill, action, extra = {}, okMsg = "") => {
				setBusyName(skill.name);
				setError("");
				setNotice("");
				try {
					const res = await fetchJson(API.skills, { action, name: skill.name, ...extra });
					if (!res || res.ok === false) {
						setError((res && res.error) || "操作失败");
						return null;
					}
					if (okMsg) setNotice(okMsg);
					await loadSkills();
					return res;
				} catch (err) {
					setError((err && err.message) || String(err));
					return null;
				} finally {
					setBusyName("");
				}
			};

			const runSaveSkill = async (name, text, category) => {
				setBusyName(name);
				setError("");
				setNotice("");
				try {
					const res = await fetchJson(API.skills, { action: "save", name, text, ...(category ? { category } : {}) });
					if (!res || res.ok === false) {
						setError((res && res.error) || "保存失败");
						return;
					}
					setContents((prev) => ({
						...prev,
						[name]: { ...(prev[name] || {}), text: String(res.text ?? text), category: res.category || category || "未分类", history: Array.isArray(res.history) ? res.history : [] },
					}));
					setEditingName("");
					setCollapsedCats((prev) => ({ ...prev, [res.category]: false }));
					setNotice(`已保存「${name}」`);
					await loadSkills();
				} catch (err) {
					setError((err && err.message) || String(err));
				} finally {
					setBusyName("");
				}
			};

			const runRestoreSkill = async (name, historyId) => {
				const res = await runActionAndReload({ name }, "restore", { history_id: historyId }, `已将「${name}」回滚至快照 ${historyId}`);
				if (res) {
					setCollapsedCats((prev) => ({ ...prev, [res.category]: false }));
					setContents((prev) => ({
						...prev,
						[name]: { ...(prev[name] || {}), text: String(res.text ?? ""), category: res.category, history: Array.isArray(res.history) ? res.history : [] },
					}));
					setEditingName("");
				}
			};

			const runDelete = async (name) => {
				const target = absorbedInto.trim();
				if (!target) {
					setError("请填写由哪个技能接管（absorbed_into）");
					return;
				}
				const res = await runActionAndReload({ name }, "delete", { absorbed_into: target }, `已删除「${name}」（由「${target}」接管）`);
				if (res) {
					setDeletingName("");
					setAbsorbedInto("");
					setContents((prev) => {
						const next = { ...prev };
						delete next[name];
						return next;
					});
					setExtraTab("");
				}
			};

			const runSkillCase = async (name, body, okText) => {
				setBusyName(name);
				setError("");
				try {
					const res = await fetchJson(API.skills, { action: body.action, name, ...(body.id ? { id: body.id } : {}), ...(body.case ? { case: body.case } : {}) });
					if (!res || res.ok === false) {
						setError((res && res.error) || "用例操作失败");
						return;
					}
					setContents((prev) => ({ ...prev, [name]: { ...(prev[name] || {}), cases: Array.isArray(res.cases) ? res.cases : [] } }));
					if (body.action === "case_add") {
						setCasePrompt("");
						setCaseExpect("");
					}
					setNotice(okText);
					await loadSkillDetail(name);
				} catch (err) {
					setError((err && err.message) || String(err));
				} finally {
					setBusyName("");
				}
			};

			const skills = Array.isArray(data && data.skills) ? data.skills : [];
			const totalSkills = typeof (data && data.count) === "number" ? data.count : skills.length;
			const skillsDir = (data && data.dir) || "";
			const metaBudget = (data && data.metadata_budget) || { used: 0, limit: 4000, enabled_count: 0 };
			const globalLedger = Array.isArray(data && data.ledger) ? data.ledger : [];
			const q = filter.trim().toLowerCase();

			const visibleSkills = skills.filter((s) => {
				if (statusFilter === "active" && (s.disabled || s.state === "archived" || s.state === "disabled")) return false;
				if (statusFilter === "disabled" && !(s.disabled || s.state === "disabled")) return false;
				if (statusFilter === "risky" && !((s.audit && s.audit.level && s.audit.level !== "clean") || (Array.isArray(s.shadows) && s.shadows.length > 0))) return false;
				if (!q) return true;
				return (
					String(s.name || "").toLowerCase().includes(q) ||
					String(s.description || "").toLowerCase().includes(q) ||
					String(s.category || "").toLowerCase().includes(q)
				);
			});

			const groupedMap = new Map();
			for (const sk of visibleSkills) {
				const cat = sk.category || "未分类";
				if (!groupedMap.has(cat)) groupedMap.set(cat, []);
				groupedMap.get(cat).push(sk);
			}
			const groupedCategories = [...groupedMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));

			const activeSkill = visibleSkills.find((s) => s.name === selectedName) || visibleSkills[0] || null;
			react.useEffect(() => {
				if (activeSkill && activeSkill.name !== selectedName) {
					setSelectedName(activeSkill.name);
					setDeletingName("");
					setAbsorbedInto("");
					setCasePrompt("");
					setCaseExpect("");
					setExtraTab("");
				}
			}, [activeSkill?.name, selectedName]);
			const contentEntry = activeSkill ? contents[activeSkill.name] : null;

			const hermesAllScanned = (hermesScan && Array.isArray(hermesScan.categories) ? hermesScan.categories : []).flatMap((c) => c.skills || []);
			const hermesSelectedList = hermesAllScanned.filter((s) => !s.exists && s.valid !== false && hermesSelected[s.name] === true);
			const hermesDeltaChars = hermesEnable ? hermesSelectedList.reduce((sum, s) => sum + (Number(s.meta_chars) || 0), 0) : 0;

			const cardBox = {
				padding: `${T.space[5]} ${T.space[6]}`,
				borderRadius: T.radius.lg,
				background: T.color.bgLayer2,
				border: `1px solid ${T.border.subtle}`,
				display: "flex",
				flexDirection: "column",
				gap: T.space[4],
			};
			const fieldInput = {
				font: "inherit",
				fontSize: T.font.sm,
				minWidth: 0, padding: `${T.space[2]} ${T.space[3]}`,
				borderRadius: T.radius.md,
				border: `1px solid ${T.border.base}`,
				background: T.color.bgBase,
				color: T.color.text,
				outline: "none",
				boxSizing: "border-box",
				width: "100%",
			};

			return h(
				"div",
				{
					className: "dmn-fade",
					"data-dsh-skills-view": "",
					style: { overflowWrap: "anywhere", minWidth: 0, maxWidth: "1040px", margin: "0 auto", display: "flex", flexDirection: "column", gap: T.space[5] },
				},
				// 顶部操作栏
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
						h(
							"div",
							{ style: { display: "flex", alignItems: "baseline", gap: T.space[3], flexWrap: "wrap" } },
							h("span", { style: { fontFamily: T.serif, fontSize: T.font.display, fontWeight: 600 } }, "技能工作台"),
							h("span", { style: { ...pillChip, fontSize: T.font.xs } }, `元数据 ${metaBudget.used} / ${metaBudget.limit} 字 · ${metaBudget.enabled_count} 启用`),
						),
						h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, `${totalSkills} 个技能${skillsDir ? ` · ${skillsDir}` : ""}`),
					),
					h(
						"div",
						{ style: { ...row, gap: T.space[2], flexWrap: "wrap" } },
						h(
							"button",
							withFocus({
								type: "button",
								style: primaryBtn,
								disabled: Boolean(editingName || busyName || hermesBusy),
								onClick: () => {
									setCreateOpen((v) => !v);
									setHermesOpen(false);
									setCuratorOpen(false);
								},
							}),
							"+ 新建技能",
						),
						h(
							"button",
							withFocus({
								type: "button",
								style: smallBtn,
								onClick: () => {
									const next = !hermesOpen;
									setHermesOpen(next);
									setCreateOpen(false);
									setCuratorOpen(false);
									if (next && !hermesBusy) void runHermesScan();
								},
							}),
							"从 Hermes 导入",
						),
						h(
							"button",
							withFocus({
								type: "button",
								style: ghostBtn,
								onClick: () => {
									setCreateOpen(false);
									setHermesOpen(false);
									if (!curatorSaving) void openCuratorPanel();
								},
							}),
							"自动巡检设置",
						),
						h(
							"button",
							withFocus({
								type: "button",
								style: ghostBtn,
								disabled: Boolean(loading || busyName || editingName),
								onClick: () => void loadSkills(),
							}),
							h(RefreshIcon, { size: 12 }),
							"刷新",
						),
					),
				),
				error ? h("div", { style: { fontSize: T.font.xs, color: T.color.danger } }, error) : null,
				!error && notice ? h("div", { style: { fontSize: T.font.xs, color: T.color.success } }, notice) : null,

				// 可折叠：Curator 自动巡检设置
				curatorOpen
					? h(
							"section",
							{ style: cardBox },
							h(
								"div",
								{ style: { ...row, justifyContent: "space-between" } },
								h("strong", { style: { fontSize: T.font.md } }, "技能自动巡检（Curator）"),
								h("button", withFocus({ type: "button", style: ghostBtn, onClick: () => setCuratorOpen(false) }), "收起"),
							),
							curatorForm
								? h(
										"div",
										{ style: { display: "flex", flexDirection: "column", gap: T.space[3] } },
										h(UiSwitch, {
											checked: curatorForm.curatorEnabled !== false,
											disabled: curatorSaving,
											label: "启用 Curator 自动巡检",
											desc: "定期检查长期未用的陈旧技能并自动留快照归档（已固定技能免疫）",
											onChange: (v) => void saveCuratorPatch({ curatorEnabled: v }),
										}),
										curatorForm.curatorEnabled !== false
											? h(
													react.Fragment,
													null,
													h(UiSwitch, {
														checked: curatorForm.curatorPaused === true,
														disabled: curatorSaving,
														label: "临时暂停后台巡检",
														desc: "保留下方周期参数但暂不执行巡检",
														onChange: (v) => void saveCuratorPatch({ curatorPaused: v }),
													}),
													h(
														"div",
														{ style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 160px), 1fr))", gap: T.space[3] } },
														h(
															"label",
															{ style: { display: "flex", flexDirection: "column", gap: T.space[1], fontSize: T.font.xs, color: T.color.textSecondary } },
															"巡检周期（小时）",
															h("input", {
																type: "number",
																min: 1,
																max: 720,
																disabled: curatorSaving,
																value: curatorForm.curatorIntervalHours ?? 168,
																style: fieldInput,
																onChange: (e) => setCuratorForm((f) => ({ ...f, curatorIntervalHours: Number(e.target.value) })),
																onBlur: () => void saveCuratorPatch({ curatorIntervalHours: Number(curatorForm.curatorIntervalHours) || 168 }),
															}),
														),
														h(
															"label",
															{ style: { display: "flex", flexDirection: "column", gap: T.space[1], fontSize: T.font.xs, color: T.color.textSecondary } },
															"陈旧判定（天）",
															h("input", {
																type: "number",
																min: 1,
																max: 365,
																disabled: curatorSaving,
																value: curatorForm.curatorStaleAfterDays ?? 14,
																style: fieldInput,
																onChange: (e) => setCuratorForm((f) => ({ ...f, curatorStaleAfterDays: Number(e.target.value) })),
																onBlur: () => void saveCuratorPatch({ curatorStaleAfterDays: Number(curatorForm.curatorStaleAfterDays) || 14 }),
															}),
														),
														h(
															"label",
															{ style: { display: "flex", flexDirection: "column", gap: T.space[1], fontSize: T.font.xs, color: T.color.textSecondary } },
															"自动归档（天）",
															h("input", {
																type: "number",
																min: 1,
																max: 730,
																disabled: curatorSaving,
																value: curatorForm.curatorArchiveAfterDays ?? 30,
																style: fieldInput,
																onChange: (e) => setCuratorForm((f) => ({ ...f, curatorArchiveAfterDays: Number(e.target.value) })),
																onBlur: () => void saveCuratorPatch({ curatorArchiveAfterDays: Number(curatorForm.curatorArchiveAfterDays) || 30 }),
															}),
														),
													),
												)
											: null,
									)
								: h(UiSkeleton, { lines: 2 }),
						)
					: null,

				// 可折叠：新建技能
				createOpen
					? h(
							"section",
							{ style: cardBox },
							h(
								"div",
								{ style: { ...row, justifyContent: "space-between" } },
								h("strong", { style: { fontSize: T.font.md } }, "新建技能"),
								h("button", withFocus({ type: "button", style: ghostBtn, onClick: () => setCreateOpen(false) }), "取消"),
							),
							h(
								"div",
								{ style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))", gap: T.space[3] } },
								h("input", {
									type: "text",
									placeholder: "技能名（小写字母与连字符，如 git-release-flow）",
									value: newSkill.name,
									style: fieldInput,
									onChange: (e) => setNewSkill((s) => ({ ...s, name: e.target.value })),
								}),
								h(
									"select",
									{
										value: newSkill.category,
										style: fieldInput,
										onChange: (e) => setNewSkill((s) => ({ ...s, category: e.target.value })),
									},
									SKILL_CATEGORIES.map((c) => h("option", { key: c, value: c }, c)),
								),
							),
							h("input", {
								type: "text",
								placeholder: "一句话描述何时触发该技能（≤ 60 字，将注入系统提示词索引）",
								value: newSkill.description,
								style: fieldInput,
								onChange: (e) => setNewSkill((s) => ({ ...s, description: e.target.value })),
							}),
							h("textarea", {
								rows: 6,
								value: newSkill.body,
								style: { ...fieldInput, fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" },
								onChange: (e) => setNewSkill((s) => ({ ...s, body: e.target.value })),
							}),
							h(
								"div",
								{ style: { ...row, justifyContent: "flex-end", gap: T.space[2] } },
								h("button", withFocus({ type: "button", style: primaryBtn, disabled: Boolean(busyName || editingName), onClick: () => void runCreateSkill() }), busyName === "__create__" ? "创建中…" : "创建技能"),
							),
						)
					: null,

				// 可折叠：从 Hermes 导入（两阶段扫描 + 勾选 + 预算预览）
				hermesOpen
					? h(
							"section",
							{ style: cardBox },
							h(
								"div",
								{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[2] } },
								h("strong", { style: { fontSize: T.font.md } }, "从 Hermes 技能库导入"),
								h("button", withFocus({ type: "button", style: ghostBtn, onClick: () => setHermesOpen(false) }), "关闭"),
							),
							h(
								"div",
								{ style: { ...row, gap: T.space[2] } },
								h("input", {
									type: "text",
									placeholder: "留空自动探测本机 Hermes 目录（如 E:\\Hermes\\core\\skills）",
									value: hermesDir,
									style: { ...fieldInput, flex: 1 },
									disabled: Boolean(hermesBusy),
									onChange: (e) => {
										setHermesDir(e.target.value);
										setHermesScan(null);
										setHermesSelected({});
									},
								}),
								h("button", withFocus({ type: "button", style: smallBtn, disabled: Boolean(hermesBusy), onClick: () => void runHermesScan(hermesDir) }), hermesBusy === "scan" ? "扫描中…" : "扫描目录"),
							),
							hermesScan
								? !hermesScan.found
									? h("div", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, `未找到目录：${hermesScan.dir || "(未检测到本机 Hermes)"}，请手动输入路径后重新扫描。`)
									: h(
											"div",
											{ style: { display: "flex", flexDirection: "column", gap: T.space[3] } },
											h(
												"div",
												{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[2], fontSize: T.font.xs, color: T.color.textSecondary } },
												h("span", null, `发现 ${hermesScan.total} 个技能（可导入 ${hermesScan.importable} 个） · 目录：${hermesScan.dir}`),
												h(
													"span",
													{ style: { color: metaBudget.used + hermesDeltaChars > metaBudget.limit ? T.color.danger : T.palette.accent, fontWeight: 600 } },
													`元数据预算预览：${metaBudget.used} + ${hermesDeltaChars} = ${metaBudget.used + hermesDeltaChars} / ${metaBudget.limit} 字`,
												),
											),
											h(
												"div",
												{ style: { maxHeight: "260px", overflowY: "auto", display: "flex", flexDirection: "column", gap: T.space[3], padding: T.space[3], borderRadius: T.radius.md, background: T.color.bgBase, border: `1px solid ${T.border.subtle}` } },
												(hermesScan.categories || []).map((cat) =>
													h(
														"div",
														{ key: cat.mapped_category, style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
														h("strong", { style: { fontSize: T.font.xs, color: T.color.textSecondary } }, `${cat.mapped_category} (${cat.skills.length})`),
														cat.skills.map((sk) =>
															h(
																"label",
																{
																	key: sk.name,
																	style: { display: "flex", alignItems: "flex-start", gap: T.space[2], fontSize: T.font.xs, opacity: sk.exists ? 0.5 : 1, cursor: sk.exists ? "default" : "pointer" },
																},
																h("input", {
																	type: "checkbox",
																	disabled: hermesBusy || sk.exists || sk.valid === false,
																	checked: hermesSelected[sk.name] === true,
																	onChange: (e) => setHermesSelected((prev) => ({ ...prev, [sk.name]: e.target.checked })),
																}),
																h(
																	"div",
																	{ style: { flex: 1, minWidth: 0 } },
																	h(
																		"div",
																		{ style: { ...row, gap: T.space[2], flexWrap: "wrap" } },
																		h("strong", { style: { color: T.color.text } }, sk.name),
																		sk.valid === false ? h("span", { style: muted }, "名称重复或描述无效") : sk.exists ? h("span", { style: { ...pillChip, fontSize: T.font.xs } }, "已存在") : null,
																		sk.files_count > 1 ? h("span", { style: muted }, `含 ${sk.files_count} 个文件`) : null,
																		Array.isArray(sk.platforms) && sk.platforms.length > 0 ? h("span", { style: muted }, sk.platforms.join("/")) : null,
																		h("span", { style: muted }, `+${sk.meta_chars} 字`),
																	),
																	h("div", { style: { color: T.color.textTertiary } }, sk.description),
																),
															),
														),
													),
												),
											),
											h(
												"div",
												{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
												h(
													"label",
													{ style: { ...row, gap: T.space[2], fontSize: T.font.xs, color: T.color.textSecondary, cursor: "pointer" } },
													h("input", { type: "checkbox", disabled: Boolean(hermesBusy), checked: hermesEnable, onChange: (e) => setHermesEnable(e.target.checked) }),
													"导入后立即启用（取消勾选将先导入到禁用区，不占元数据预算）",
												),
												h(
													"button",
													withFocus({
														type: "button",
														style: primaryBtn,
														disabled: hermesBusy || hermesSelectedList.length === 0,
														onClick: () => void runHermesImport(),
													}),
													hermesBusy === "import" ? "导入中…" : `确认导入 (${hermesSelectedList.length})`,
												),
											),
										)
								: null,
						)
					: null,

				// 双栏主工作台：左侧分类目录树 (240px) + 右侧详情/预览/编辑
				loading && !data
					? h(UiSkeleton, { lines: 5 })
					: h(
							"div",
							{ style: { display: "flex", flexWrap: "wrap", minWidth: 0, gap: T.space[5], alignItems: "start" } },
							// 左栏：分类目录树
							h(
								"aside",
								{
									style: {
										display: "flex", flex: "1 1 240px", minWidth: 0, boxSizing: "border-box", maxWidth: "100%",
										flexDirection: "column",
										gap: T.space[3],
										padding: T.space[4],
										borderRadius: T.radius.lg,
										background: T.color.bgLayer2,
										border: `1px solid ${T.border.subtle}`,
									},
								},
								h("input", {
									type: "search",
									placeholder: "搜索技能名或分类…",
									value: filter,
									style: { ...fieldInput, fontSize: T.font.xs },
									disabled: Boolean(busyName || editingName),
									onChange: (e) => setFilter(e.target.value),
								}),
								h(
									"div",
									{ style: { display: "flex", gap: T.space[1], flexWrap: "wrap" } },
									[
										["all", "全部"],
										["active", "启用"],
										["disabled", "禁用"],
										["risky", "风险"],
									].map(([k, lbl]) =>
										h(
											"button",
											withFocus({
												key: k,
												type: "button",
												style: {
													border: "none",
													borderRadius: T.radius.pill,
													padding: `${T.space[1]} ${T.space[3]}`,
													font: "inherit",
													fontSize: T.font.xs,
													cursor: "pointer",
													background: statusFilter === k ? T.palette.accentSoft : "transparent",
													color: statusFilter === k ? T.palette.accent : T.color.textTertiary,
													fontWeight: statusFilter === k ? 600 : 400,
												},
												disabled: Boolean(busyName || editingName),
												onClick: () => setStatusFilter(k),
											}),
											lbl,
										),
									),
								),
								groupedCategories.length === 0
									? h("div", { style: { fontSize: T.font.xs, color: T.color.textTertiary, padding: T.space[3] } }, "没有匹配的技能")
									: groupedCategories.map(([cat, list]) => {
											const isCollapsed = collapsedCats[cat] === true;
											return h(
												"div",
												{ key: cat, style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
												h(
													"button",
													withFocus({
														type: "button",
														style: {
															display: "flex",
															alignItems: "center",
															justifyContent: "space-between",
															border: "none",
															background: "transparent",
															padding: `${T.space[1]} ${T.space[2]}`,
															font: "inherit",
															fontSize: T.font.xs,
															fontWeight: 600,
															color: T.color.textSecondary,
															cursor: "pointer",
														},
														onClick: () => setCollapsedCats((prev) => ({ ...prev, [cat]: !isCollapsed })),
													}),
													h("span", null, `${isCollapsed ? "▸" : "▾"} ${cat}`),
													h("span", { style: muted }, String(list.length)),
												),
												!isCollapsed
													? list.map((sk) => {
															const active = sk.name === selectedName;
															const risky = (sk.audit && sk.audit.level && sk.audit.level !== "clean") || (Array.isArray(sk.shadows) && sk.shadows.length > 0);
															const tone = sk.disabled ? "muted" : risky ? "warn" : sk.pinned ? "accent" : "success";
															return h(
																"button",
																withFocus({
																	key: sk.name,
																	type: "button",
																	style: {
																		display: "flex",
																		alignItems: "center",
																		justifyContent: "space-between",
																		gap: T.space[2],
																		width: "100%",
																		textAlign: "left",
																		padding: `${T.space[2]} ${T.space[3]}`,
																		borderRadius: T.radius.md,
																		border: `1px solid ${active ? T.mindmap.accentBorder : "transparent"}`,
																		background: active ? T.palette.accentSoft : "transparent",
																		color: active ? T.color.text : T.color.textSecondary,
																		font: "inherit",
																		fontSize: T.font.xs,
																		fontWeight: active ? 600 : 400,
																		cursor: "pointer",
																	},
																	disabled: Boolean(busyName || editingName),
																	onClick: () => {
																		setSelectedName(sk.name);
																		setExtraTab("");
																		setCasePrompt("");
																		setCaseExpect("");
																		setAbsorbedInto("");
																		setEditingName("");
																		setDeletingName("");
																		if (sk.name === selectedName && contentEntry?.error) void loadSkillDetail(sk.name);
																	},
																}),
																h(
																	"div",
																	{ style: { display: "flex", alignItems: "center", gap: T.space[2], minWidth: 0, flex: 1 } },
																	h(UiStatusDot, { tone, size: 6 }),
																	h("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, sk.name),
																),
																sk.use_count > 0 ? h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary, flexShrink: 0 } }, String(sk.use_count)) : null,
															);
														})
													: null,
											);
										}),
							),

							// 右栏：技能详情工作区
							h(
								"section",
								{ style: { ...cardBox, flex: "999 1 360px", minWidth: 0, maxWidth: "100%", boxSizing: "border-box", minHeight: "380px" } },
								!activeSkill
									? h(
											"div",
											{ style: { display: "flex", flexDirection: "column", gap: T.space[5] } },
											h(UiEmptyState, {
												message: skills.length === 0 ? "技能库为空：完成复杂任务时 Agent 会自动提示沉淀，也可点击上方「+ 新建技能」或「从 Hermes 导入」。" : "没有匹配的技能，请调整筛选条件。",
											}),
											globalLedger.length > 0
												? h(
														"div",
														{ style: { display: "flex", flexDirection: "column", gap: T.space[2], borderTop: `1px solid ${T.border.subtle}`, paddingTop: T.space[4] } },
														h("strong", { style: { fontSize: T.font.sm } }, "最近技能成长动态"),
														globalLedger.slice(0, 8).map((ev) =>
															h(
																"div",
																{ key: ev.id, style: { ...row, justifyContent: "space-between", fontSize: T.font.xs, color: T.color.textSecondary } },
																h("span", null, `[${ev.actor === "agent" ? "Agent" : "用户"}] ${ev.action} · ${ev.skill}${ev.summary ? ` — ${clipSkillDesc(ev.summary, 42)}` : ""}`),
																h("span", { style: muted }, formatRelativeTime(ev.at)),
															),
														),
													)
												: null,
										)
									: h(
											"div",
											{ style: { display: "flex", flexDirection: "column", gap: T.space[4] } },
											// 详情顶栏
											h(
												"div",
												{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3], borderBottom: `1px solid ${T.border.subtle}`, paddingBottom: T.space[4] } },
												h(
													"div",
													{ style: { display: "flex", flexDirection: "column", gap: T.space[1], minWidth: 0 } },
													h(
														"div",
														{ style: { ...row, gap: T.space[2], flexWrap: "wrap" } },
														h("strong", { style: { fontSize: T.font.lg } }, activeSkill.name),
														h(
															"select",
															{
																"aria-label": "技能分类",
																value: activeSkill.category || "未分类",
																disabled: Boolean(busyName || editingName || readingName || !contentEntry?.text),
																style: { ...fieldInput, width: "auto", fontSize: T.font.xs, padding: `${T.space[1]} ${T.space[2]}` },
																onChange: (e) => {
																	const text = (contentEntry && contentEntry.text) || "";
																	if (text) void runSaveSkill(activeSkill.name, text, e.target.value);
																},
															},
															[...new Set([...SKILL_CATEGORIES, activeSkill.category || "未分类"])].map((c) => h("option", { key: c, value: c }, c)),
														),
														activeSkill.disabled ? h("span", { style: { ...pillChip, fontSize: T.font.xs } }, "已禁用") : null,
														activeSkill.pinned ? h("span", { style: { ...pillChip, fontSize: T.font.xs, color: T.palette.accent, borderColor: T.mindmap.accentBorder } }, "已固定") : null,
														Array.isArray(activeSkill.shadows) && activeSkill.shadows.length > 0
															? h("span", { style: { ...pillChip, fontSize: T.font.xs, color: T.color.warn } }, `遮蔽 ${activeSkill.shadows.length} 处同名`)
															: null,
													),
													h("span", { style: { fontSize: T.font.sm, color: T.color.textSecondary } }, activeSkill.description || "无描述"),
													h(
														"span",
														{ style: { fontSize: T.font.xs, color: T.color.textTertiary } },
														`用了 ${activeSkill.use_count || 0} 次 · 改过 ${activeSkill.patch_count || 0} 次 · ${formatRelativeTime(activeSkill.last_activity)} · 元数据 ${activeSkill.meta_chars || 0} 字`,
													),
												),
												h(
													"div",
													{ style: { ...row, gap: T.space[2], flexWrap: "wrap" } },
													editingName === activeSkill.name
														? h(
																react.Fragment,
																null,
																h("button", withFocus({ type: "button", style: primaryBtn, disabled: busyName === activeSkill.name, onClick: () => void runSaveSkill(activeSkill.name, editDraft) }), "保存"),
																h("button", withFocus({ type: "button", style: ghostBtn, onClick: () => setEditingName("") }), "取消"),
															)
														: h(
																"button",
																withFocus({
																	type: "button",
																	style: smallBtn,
																	disabled: Boolean(busyName || readingName || !contentEntry?.text),
																	onClick: () => {
																		setEditDraft((contentEntry && contentEntry.text) || "");
																		setDeletingName("");
																		setEditingName(activeSkill.name);
																	},
																}),
																"编辑",
															),
													h(
														"button",
														withFocus({
															type: "button",
															style: ghostBtn,
															disabled: Boolean(busyName || editingName || activeSkill.disabled),
															onClick: () =>
																void runActionAndReload(
																	activeSkill,
																	activeSkill.pinned ? "unpin" : "pin",
																	{},
																	activeSkill.pinned ? `已取消固定「${activeSkill.name}」` : `已固定「${activeSkill.name}」`,
																),
														}),
														activeSkill.pinned ? "取消固定" : "固定",
													),
													h(
														"button",
														withFocus({
															type: "button",
															style: ghostBtn,
															disabled: Boolean(busyName || editingName),
															onClick: () =>
																void runActionAndReload(
																	activeSkill,
																	activeSkill.disabled ? "enable" : "disable",
																	{},
																	activeSkill.disabled ? `已启用「${activeSkill.name}」` : `已禁用「${activeSkill.name}」`,
																),
														}),
														activeSkill.disabled ? "启用" : "禁用",
													),
													h(
														"button",
														withFocus({
															type: "button",
															style: { ...ghostBtn, color: T.color.danger },
															disabled: Boolean(busyName || editingName || activeSkill.disabled || readingName || !contentEntry?.text),
															onClick: () => setDeletingName(deletingName === activeSkill.name ? "" : activeSkill.name),
														}),
														"删除",
													),
												),
											),
											// 删除确认行（需要 absorbed_into）
											deletingName === activeSkill.name
												? h(
														"div",
														{ style: { ...row, gap: T.space[2], padding: T.space[3], borderRadius: T.radius.md, background: T.color.bgBase, border: `1px solid ${T.border.subtle}` } },
														h("input", {
															type: "text",
															placeholder: "删除需填写接管去向（absorbed_into，如另一个技能名或 superseded）",
															value: absorbedInto,
															style: { ...fieldInput, flex: 1 },
															onChange: (e) => setAbsorbedInto(e.target.value),
														}),
														h("button", withFocus({ type: "button", style: { ...smallBtn, color: T.color.danger }, disabled: busyName === activeSkill.name, onClick: () => void runDelete(activeSkill.name) }), "确认删除"),
													)
												: null,
											// 安全审计提醒
											activeSkill.audit && activeSkill.audit.level && activeSkill.audit.level !== "clean"
												? h(
														"div",
														{ style: { padding: `${T.space[2]} ${T.space[4]}`, borderRadius: T.radius.md, background: T.color.bgBase, border: `1px solid ${T.border.subtle}`, borderLeft: `3px solid ${T.color.warn}`, fontSize: T.font.xs, color: T.color.text } },
														`静态安全审计（${activeSkill.audit.level}）：${(activeSkill.audit.findings || []).map((f) => f.label || f.rule).join(" · ") || "检测到潜在高危模式"}`,
													)
												: null,
											// 正文预览 / 编辑器
											readingName === activeSkill.name
												? h(UiSkeleton, { lines: 4 })
												: contentEntry && contentEntry.error
													? h("div", { style: { fontSize: T.font.xs, color: T.color.danger } }, contentEntry.error)
													: editingName === activeSkill.name
														? h("textarea", {
																rows: 14,
																value: editDraft, disabled: Boolean(busyName),
																style: { ...fieldInput, fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", lineHeight: T.line.base },
																onChange: (e) => setEditDraft(e.target.value),
															})
														: h(
																"div",
																{ style: { padding: `${T.space[2]} ${T.space[1]}`, maxHeight: "420px", overflowY: "auto" } },
																renderSkillMarkdown((contentEntry && contentEntry.text) || ""),
															),
											// 底部子标签：成长日志 / 版本历史 / 回归用例
											h(
												"div",
												{ style: { borderTop: `1px solid ${T.border.subtle}`, paddingTop: T.space[3], display: "flex", flexDirection: "column", gap: T.space[3] } },
												h(
													"div",
													{ style: { ...row, gap: T.space[3], flexWrap: "wrap" } },
													[
														["ledger", `成长日志 (${(contentEntry && contentEntry.ledger ? contentEntry.ledger.length : 0)})`],
														["history", `版本历史 (${(contentEntry && contentEntry.history ? contentEntry.history.length : 0)})`],
														["cases", `回归用例 (${(contentEntry && contentEntry.cases ? contentEntry.cases.length : 0)}${contentEntry && typeof contentEntry.score === "number" ? ` · ${contentEntry.score}分` : ""})`],
													].map(([k, lbl]) =>
														h(
															"button",
															withFocus({
																key: k,
																type: "button",
																style: {
																	...ghostBtn,
																	fontSize: T.font.xs,
																	color: extraTab === k ? T.palette.accent : T.color.textSecondary,
																	fontWeight: extraTab === k ? 600 : 400,
																},
																onClick: () => setExtraTab(extraTab === k ? "" : k),
															}),
															`${extraTab === k ? "▾" : "▸"} ${lbl}`,
														),
													),
												),
												extraTab === "ledger"
													? h(
															"div",
															{ style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
															contentEntry && contentEntry.ledger && contentEntry.ledger.length > 0
																? contentEntry.ledger.map((ev) =>
																		h(
																			"div",
																			{ key: ev.id, style: { ...row, justifyContent: "space-between", fontSize: T.font.xs, color: T.color.textSecondary } },
																			h("span", null, `[${ev.actor === "agent" ? "Agent" : "用户"}] ${ev.action}${ev.summary ? ` · ${ev.summary}` : ""}`),
																			h("span", { style: muted }, formatRelativeTime(ev.at)),
																		),
																	)
																: h("div", { style: muted }, "暂无成长记录"),
														)
													: null,
												extraTab === "history"
													? h(
															"div",
															{ style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
															contentEntry && contentEntry.history && contentEntry.history.length > 0
																? contentEntry.history.map((snap) =>
																		h(
																			"div",
																			{ key: snap.id, style: { ...row, justifyContent: "space-between", fontSize: T.font.xs } },
																			h("span", { style: { color: T.color.textSecondary } }, `${snap.id} · ${formatRelativeTime(snap.saved_at)} · ${snap.chars} 字`),
																			h("button", withFocus({ type: "button", style: smallBtn, disabled: Boolean(busyName || editingName), onClick: () => void runRestoreSkill(activeSkill.name, snap.id) }), "回滚到此版"),
																		),
																	)
																: h("div", { style: muted }, "暂无历史快照（每次编辑保存会自动留快照）"),
														)
													: null,
												extraTab === "cases"
													? h(
															"div",
															{ style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
															h("div", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, "离线代理分仅衡量技能正文对用例关键词的覆盖度，不代表真实效果。"),
															(contentEntry && contentEntry.cases ? contentEntry.cases : []).map((c) =>
																h(
																	"div",
																	{ key: c.id, style: { ...row, justifyContent: "space-between", gap: T.space[2], fontSize: T.font.xs } },
																	h("span", { style: { color: T.color.textSecondary } }, `${c.prompt}${c.expect ? ` → ${c.expect}` : ""}`),
																	h("button", withFocus({ type: "button", style: ghostBtn, disabled: Boolean(busyName || activeSkill.disabled), onClick: () => void runSkillCase(activeSkill.name, { action: "case_remove", id: c.id }, "已删除用例") }), "删"),
																),
															),
															h(
																"div",
																{ style: { ...row, gap: T.space[2], flexWrap: "wrap" } },
																h("input", { type: "text", placeholder: "测试场景 prompt…", value: casePrompt, style: { ...fieldInput, flex: 1, minWidth: "160px" }, onChange: (e) => setCasePrompt(e.target.value) }),
																h("input", { type: "text", placeholder: "期望命中关键词（可选）", value: caseExpect, style: { ...fieldInput, flex: 1, minWidth: "140px" }, onChange: (e) => setCaseExpect(e.target.value) }),
																h(
																	"button",
																	withFocus({
																		type: "button",
																		style: smallBtn,
																		disabled: Boolean(busyName || activeSkill.disabled || !casePrompt.trim()),
																		onClick: () => {
																			void runSkillCase(activeSkill.name, { action: "case_add", case: { prompt: casePrompt.trim(), expect: caseExpect.trim() } }, "已新增回归用例");
																		},
																	}),
																	"添加用例",
																),
															),
														)
													: null,
											),
										),
							),
						),
			);
		}

		function RuminateVisualizer({ enabled, dailyTime, intervalHours, engineMode = "ai", onRefreshed }) {
			const [info, setInfo] = react.useState(null);
			const [loading, setLoading] = react.useState(true);
			const [working, setWorking] = react.useState("");
			const [selectedIdx, setSelectedIdx] = react.useState(0);

			const loadInfo = react.useCallback(async () => {
				try {
					const data = await fetchJson(API.engine);
					if (data && data.ruminate) setInfo(data.ruminate);
				} catch {
					/* ignore */
				} finally {
					setLoading(false);
				}
			}, []);

			react.useEffect(() => {
				void loadInfo();
			}, [loadInfo, enabled, dailyTime, intervalHours]);

			const triggerAction = async (action) => {
				setWorking(action);
				try {
					const res = await fetchJson(API.engine, { action });
					if (res && res.ok === false) {
						notify.error(res.error || "执行失败");
						return;
					}
					if (res && res.ruminate) {
						setInfo(res.ruminate);
						setSelectedIdx(0);
					}
					if (action === "ruminate_run") {
						const s = res.summary || {};
						const arch = Array.isArray(s.expired_archived) ? s.expired_archived.length : 0;
						const dup = Array.isArray(s.duplicates_staged) ? s.duplicates_staged.length : 0;
						const ins = Number(s.insights_enqueued) || 0;
						notify.success(`自反刍完成：归档 ${arch} · 检重 ${dup} · 洞察 ${ins}`);
					} else if (action === "ruminate_cancel") {
						notify.info("已取消当前整理任务");
					} else if (action === "split_dedup") {
						const s = res.summary || {};
						notify.success(
							s.proposals_staged > 0
								? `生成 ${s.proposals_staged} 条拆分/去重提案，请在右上角「活动中心 → 待确认」批准`
								: "当前没有需要拆分或与 SOUL 重复的长记忆",
						);
					} else if (action === "reflect") {
						const r = res.reflection || {};
						const modeLabel = r.mode === "llm" ? "外置 AI" : r.mode === "host-llm" ? "宿主 AI" : "本地聚簇";
						const count = Array.isArray(r.insights) ? r.insights.length : 0;
						notify.success(`反思完成（${modeLabel}）：提炼 ${count} 条洞察${r.enqueued ? `，已入建议队列 ${r.enqueued} 条` : ""}`);
					}
					await loadInfo();
					if (typeof onRefreshed === "function") await onRefreshed();
				} catch (e) {
					notify.error((e && e.message) || String(e));
				} finally {
					setWorking("");
				}
			};

			const fmtShort = (iso) => {
				if (!iso) return "--";
				const ms = Date.parse(iso);
				if (Number.isNaN(ms)) return "--";
				const d = new Date(ms);
				const pad = (n) => String(n).padStart(2, "0");
				const now = new Date();
				const sameDay =
					d.getFullYear() === now.getFullYear() &&
					d.getMonth() === now.getMonth() &&
					d.getDate() === now.getDate();
				return sameDay ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
			};

			const fmtFull = (iso) => {
				if (!iso) return "尚未执行";
				const ms = Date.parse(iso);
				if (Number.isNaN(ms)) return String(iso);
				const d = new Date(ms);
				const pad = (n) => String(n).padStart(2, "0");
				const now = new Date();
				const sameDay =
					d.getFullYear() === now.getFullYear() &&
					d.getMonth() === now.getMonth() &&
					d.getDate() === now.getDate();
				const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
				return sameDay ? `今天 ${hm}` : `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`;
			};

			const fmtNext = (iso) => {
				if (!enabled) return "已暂停";
				if (!iso) return "空闲自动触发";
				const diff = Date.parse(iso) - Date.now();
				if (Number.isNaN(diff)) return fmtFull(iso);
				if (diff <= 0) return "即将执行";
				const mins = Math.round(diff / 60000);
				if (mins < 60) return `${mins}m 后`;
				const hrs = Math.floor(mins / 60);
				const rem = mins % 60;
				return rem > 0 ? `${hrs}h ${rem}m 后` : `${hrs}h 后`;
			};

			const running = Boolean(info?.running || working === "ruminate_run");
			const history = Array.isArray(info?.history) ? info.history.slice(0, 10) : [];
			const chrono = [...history].reverse();
			const safeIdx = history.length > 0 ? Math.min(selectedIdx, history.length - 1) : -1;
			const activeRec = safeIdx >= 0 ? history[safeIdx] : info?.lastSummary || null;

			const getCounts = (rec) => ({
				arch: Array.isArray(rec?.expired_archived) ? rec.expired_archived.length : 0,
				expStaged: Array.isArray(rec?.expired_staged) ? rec.expired_staged.length : 0,
				dup: Array.isArray(rec?.duplicates_staged) ? rec.duplicates_staged.length : 0,
				longCnt: Number(rec?.scanned?.longEntries) || (Array.isArray(rec?.long_candidates) ? rec.long_candidates.length : 0),
				soulCnt: Number(rec?.scanned?.soulOverlaps) || (Array.isArray(rec?.soul_overlaps) ? rec.soul_overlaps.length : 0),
				scannedTotal: Number(rec?.scanned?.total) || 0,
				ins: Number(rec?.insights_enqueued) || 0,
				orph: Number(rec?.orphans_pruned?.entitiesRemoved) || 0,
			});

			const cur = getCounts(activeRec);
			const statusTone = running
				? T.palette.accent
				: !enabled
					? T.color.textTertiary
					: info?.status === "error"
						? T.color.danger
						: T.color.success;
			const statusText = running
				? "正在整理"
				: !enabled
					? "已暂停"
					: info?.status === "error"
						? "上次异常"
						: `距下次 ${fmtNext(info?.nextRunAt)}`;

			const maxBarVal = Math.max(
				1,
				...chrono.map((r) => {
					const c = getCounts(r);
					return c.arch + c.expStaged + c.dup + c.ins + c.orph;
				}),
			);
			const svgW = 520;
			const svgH = 74;
			const padX = 16;
			const slotW = chrono.length > 0 ? (svgW - padX * 2) / Math.max(chrono.length, 6) : 60;
			const barW = Math.min(26, Math.max(12, slotW * 0.48));
			const plotBottom = 54;
			const plotMaxH = 36;

			const renderStepNode = (num, title, valueText, lit) =>
				h(
					"div",
					{ style: { display: "flex", alignItems: "center", gap: T.space[3], flex: "0 1 auto" } },
					h(
						"div",
						{
							style: {
								width: "28px",
								height: "28px",
								borderRadius: T.radius.pill,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								fontSize: T.font.xs,
								fontWeight: 700,
								fontFamily: T.serif,
								background: lit ? T.palette.accentSoft : T.color.bgBase,
								color: lit ? T.palette.accent : T.color.textTertiary,
								border: `1px solid ${lit ? T.palette.accent : T.border.subtle}`,
								flexShrink: 0,
							},
						},
						num,
					),
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: "1px" } },
						h("span", { style: { fontSize: T.font.xs, color: T.color.textSecondary, fontWeight: 600 } }, title),
						h(
							"span",
							{ style: { fontSize: T.font.xs, color: lit ? T.palette.accent : T.color.textTertiary, fontWeight: lit ? 600 : 400 } },
							valueText,
						),
					),
				);

			const renderConnector = (lit) =>
				h("div", {
					style: {
						flex: "1 1 20px",
						height: "1px",
						background: lit ? T.palette.accent : T.border.subtle,
						opacity: lit ? 0.55 : 0.7,
						minWidth: "14px",
					},
				});

			const durMs =
				activeRec?.started_at && activeRec?.finished_at
					? Math.max(0, Date.parse(activeRec.finished_at) - Date.parse(activeRec.started_at))
					: null;
			const activePreviews = [
				...(Array.isArray(activeRec?.expired_archived)
					? activeRec.expired_archived.map((x) => `归档/${x.target}: ${x.entry || x.preview || ""}`)
					: []),
				...(Array.isArray(activeRec?.duplicates_staged)
					? activeRec.duplicates_staged.map(
							(x) => `检重/${x.target}(${Math.round((x.similarity || 0) * 100)}%): ${x.entry || x.preview || ""}`,
						)
					: []),
				...(Array.isArray(activeRec?.long_candidates)
					? activeRec.long_candidates.map((x) => `可拆分长记忆/${x.target}(可拆 ${x.chunks} 段): ${x.entry || ""}`)
					: []),
				...(Array.isArray(activeRec?.soul_overlaps)
					? activeRec.soul_overlaps.map((x) => `与 SOUL 重叠/${x.target}: ${x.entry || ""}`)
					: []),
				...(Array.isArray(activeRec?.insight_previews)
					? activeRec.insight_previews.map((x) => `洞察: ${x}`)
					: []),
			];

			return h(
				"div",
				{ style: { display: "flex", flexDirection: "column", gap: T.space[5] } },
				// 1. 极简顶部眉条：标题 + 状态摘要 + 快捷操作
				h(
					"div",
					{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
					h(
						"div",
						{ style: { display: "flex", alignItems: "center", gap: T.space[3], flexWrap: "wrap" } },
						h("strong", { style: { fontSize: T.font.md } }, "自主定时记忆整理（自反刍）"),
						h(
							"span",
							{
								style: {
									fontSize: T.font.xs,
									padding: "2px 8px",
									borderRadius: T.radius.pill,
									background: engineMode === "ai" ? T.palette.accentBg : T.color.bgLayer2,
									color: engineMode === "ai" ? T.palette.accent : T.color.textSecondary,
									fontWeight: 500,
								},
							},
							engineMode === "ai" ? "AI 优先整理" : "仅本地规则",
						),
						h(
							"span",
							{ style: { display: "inline-flex", alignItems: "center", gap: T.space[2], fontSize: T.font.xs, color: T.color.textSecondary } },
							h("span", { style: { width: "7px", height: "7px", borderRadius: T.radius.pill, background: statusTone } }),
							loading ? "读取中…" : `${statusText} · 累计 ${info?.runCount ?? 0} 次`,
						),
					),
					h(
						"div",
						{ style: { display: "flex", alignItems: "center", gap: T.space[2], flexWrap: "wrap" } },
						running
							? h(
									"button",
									withFocus({
										type: "button",
										className: "dmn-ghost",
										style: { ...ghostBtn, padding: `${T.space[1]} ${T.space[3]}`, fontSize: T.font.xs },
										disabled: working === "ruminate_cancel",
										onClick: () => void triggerAction("ruminate_cancel"),
									}),
									"停止",
								)
							: h(
									"button",
									withFocus({
										type: "button",
										style: { ...primaryBtn, padding: `${T.space[2]} ${T.space[5]}`, fontSize: T.font.xs },
										disabled: Boolean(working),
										onClick: () => void triggerAction("ruminate_run"),
									}),
									working === "ruminate_run" ? "整理中…" : "立即整理",
								),
						h(
							"button",
							withFocus({
								type: "button",
								className: "dmn-ghost",
								style: { ...ghostBtn, padding: `${T.space[2]} ${T.space[3]}`, fontSize: T.font.xs },
								disabled: Boolean(working),
								title: "扫描过长可拆分条目及与 SOUL.md 重叠内容（送入待确认队列）",
								onClick: () => void triggerAction("split_dedup"),
							}),
							working === "split_dedup" ? "扫描中…" : "拆分去重",
						),
						h(
							"button",
							withFocus({
								type: "button",
								className: "dmn-ghost",
								style: { ...ghostBtn, padding: `${T.space[2]} ${T.space[3]}`, fontSize: T.font.xs },
								disabled: Boolean(working),
								title: "提炼近期高频偏好与工程约束为高阶洞察",
								onClick: () => void triggerAction("reflect"),
							}),
							working === "reflect" ? "反思中…" : "立即反思",
						),
					),
				),
				// 2. 轻量无框三节点流程轨道
				h(
					"div",
					{ style: { display: "flex", alignItems: "center", gap: T.space[3], padding: `${T.space[2]} ${T.space[1]}` } },
					renderStepNode(
						"01",
						"过期代谢",
						activeRec
							? cur.arch + cur.expStaged > 0
								? `${cur.arch} 归档 · ${cur.expStaged} 待审`
								: cur.scannedTotal > 0
									? `已扫 ${cur.scannedTotal} 条 · 0 过期`
									: "0 归档 · 0 待审"
							: "待巡检",
						cur.arch + cur.expStaged > 0,
					),
					renderConnector(cur.dup + cur.longCnt + cur.soulCnt > 0),
					renderStepNode(
						"02",
						"语义去重与拆分",
						activeRec
							? cur.dup + cur.longCnt + cur.soulCnt > 0
								? `${cur.dup} 重复 · ${cur.longCnt} 可拆分${cur.soulCnt > 0 ? ` · ${cur.soulCnt} SOUL重叠` : ""}`
								: cur.scannedTotal > 0
									? `全库 ${cur.scannedTotal} 条 · 无重复`
									: "0 组重复"
							: "待巡检",
						cur.dup + cur.longCnt + cur.soulCnt > 0,
					),
					renderConnector(cur.ins + cur.orph > 0),
					renderStepNode("03", "反思与图谱", activeRec ? `${cur.ins} 洞察 · ${cur.orph} 孤立` : "待巡检", cur.ins + cur.orph > 0),
				),
				// 3. 迷你 SVG 整理产出趋势图 + 单条选中详情
				h(
					"div",
					{
						style: {
							background: T.color.bgBase,
							border: `1px solid ${T.border.subtle}`,
							borderRadius: T.radius.md,
							padding: `${T.space[4]} ${T.space[5]}`,
							display: "flex",
							flexDirection: "column",
							gap: T.space[3],
						},
					},
					h(
						"div",
						{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[2] } },
						h("span", { style: { fontSize: T.font.xs, color: T.color.textSecondary, fontWeight: 600 } }, "近期整理产出趋势（点击柱子切换）"),
						h(
							"div",
							{ style: { display: "flex", alignItems: "center", gap: T.space[4], fontSize: T.font.xs, color: T.color.textTertiary } },
							h("span", { style: { display: "inline-flex", alignItems: "center", gap: T.space[1] } },
								h("span", { style: { width: "7px", height: "7px", borderRadius: T.radius.pill, background: T.palette.accent } }), "归档"),
							h("span", { style: { display: "inline-flex", alignItems: "center", gap: T.space[1] } },
								h("span", { style: { width: "7px", height: "7px", borderRadius: T.radius.pill, background: T.color.warn } }), "检重"),
							h("span", { style: { display: "inline-flex", alignItems: "center", gap: T.space[1] } },
								h("span", { style: { width: "7px", height: "7px", borderRadius: T.radius.pill, background: T.palette.user } }), "洞察"),
						),
					),
					chrono.length === 0
						? h("div", { style: { fontSize: T.font.xs, color: T.color.textTertiary, padding: `${T.space[3]} 0` } }, "尚无巡检曲线，点右上角「立即整理」即可生成首条记录。")
						: h(
								"svg",
								{ viewBox: `0 0 ${svgW} ${svgH}`, style: { width: "100%", height: "76px", display: "block", overflow: "visible" } },
								h("line", { x1: padX, y1: plotBottom, x2: svgW - padX, y2: plotBottom, stroke: T.border.subtle, strokeWidth: "1" }),
								...chrono.map((rec, ci) => {
									const revIdx = history.length - 1 - ci;
									const isSel = revIdx === safeIdx;
									const c = getCounts(rec);
									const total = c.arch + c.expStaged + c.dup + c.ins + c.orph;
									const cx = padX + slotW * ci + slotW / 2;
									const x = cx - barW / 2;
									const unitH = plotMaxH / maxBarVal;
									const hIns = c.ins * unitH;
									const hDup = (c.dup + c.expStaged) * unitH;
									const hArch = (c.arch + c.orph) * unitH;
									const totalH = Math.max(total > 0 ? 6 : 3, hIns + hDup + hArch);
									let yCursor = plotBottom;
									const segs = [];
									if (total === 0) {
										segs.push(h("rect", { key: "zero", x, y: plotBottom - 3, width: barW, height: 3, rx: 1.5, fill: T.border.base }));
									} else {
										if (hIns > 0) {
											yCursor -= hIns;
											segs.push(h("rect", { key: "ins", x, y: yCursor, width: barW, height: hIns, rx: 3, fill: T.palette.user }));
										}
										if (hDup > 0) {
											yCursor -= hDup;
											segs.push(h("rect", { key: "dup", x, y: yCursor, width: barW, height: hDup, rx: 3, fill: T.color.warn }));
										}
										if (hArch > 0) {
											yCursor -= hArch;
											segs.push(h("rect", { key: "arch", x, y: yCursor, width: barW, height: hArch, rx: 3, fill: T.palette.accent }));
										}
									}
									return h(
										"g",
										{ key: `bar-${ci}`, style: { cursor: "pointer" }, opacity: isSel ? 1 : 0.58, onClick: () => setSelectedIdx(revIdx) },
										isSel
											? h("rect", { x: x - 4, y: plotBottom - totalH - 16, width: barW + 8, height: totalH + 18, rx: 6, fill: T.palette.accentSoft })
											: null,
										...segs,
										h("text", { x: cx, y: plotBottom - totalH - 4, textAnchor: "middle", fontSize: T.font.xs, fill: isSel ? T.color.text : T.color.textTertiary, fontWeight: isSel ? "700" : "400" }, String(total)),
										h("text", { x: cx, y: plotBottom + 14, textAnchor: "middle", fontSize: T.font.xs, fill: isSel ? T.palette.accent : T.color.textTertiary, fontWeight: isSel ? "600" : "400" }, fmtShort(rec.finished_at || rec.at || rec.started_at)),
									);
								}),
							),
					// 当前选中柱子的单行精致摘要
					activeRec
						? h(
								"div",
								{ style: { borderTop: `1px solid ${T.border.subtle}`, paddingTop: T.space[3], display: "flex", flexDirection: "column", gap: T.space[2], fontSize: T.font.xs, color: T.color.textSecondary } },
								h(
									"div",
									{ style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: T.space[2] } },
									h(
										"span",
										null,
										h("strong", { style: { color: T.color.text } }, fmtFull(activeRec.finished_at || activeRec.at || activeRec.started_at)),
										` · ${activeRec.reason === "manual" ? "手动触发" : "定时巡检"}${durMs !== null ? ` · ${durMs}ms` : ""}`,
									),
									h(
										"span",
										{ style: { color: T.color.textTertiary } },
										`${cur.scannedTotal > 0 ? `扫描 ${cur.scannedTotal} 条 · ` : ""}归档 ${cur.arch} · 检重 ${cur.dup}${cur.longCnt > 0 ? ` · 可拆分 ${cur.longCnt}` : ""} · 洞察 ${cur.ins}`,
									),
								),
								activePreviews.length > 0
									? h(
											"div",
											{ style: { display: "flex", flexDirection: "column", gap: T.space[1], color: T.color.textTertiary } },
											...activePreviews.slice(0, 4).map((line, pi) => h("div", { key: `pv-${pi}` }, `· ${line}`)),
										)
									: h(
											"div",
											{ style: { color: T.color.textTertiary } },
											cur.ins > 0
												? `已提炼 ${cur.ins} 条高阶洞察并送入「建议」队列。`
												: "本次巡检未发现过期记忆或重复条目，记忆库状态整洁。",
										),
							)
						: null,
				),
			);
		}

		/* -------------------- Settings View (即时自动保存 · 4-Tab 分段 · 联动互斥) -------------------- */

		function SettingsView({ busy, onSaved, onOpenSkills, conflicts = [], targets = null, engine = null, lastRecall = null, initialSettings = null, initialTab = "memory" } = {}) {
			const normalizeTab = (t) => (t === "ruminate" ? "autonomous" : t === "persona" || t === "sync" ? "advanced" : ["memory", "autonomous", "advanced"].includes(t) ? t : "memory");
			const [form, setForm] = react.useState(initialSettings);
			const [defaults, setDefaults] = react.useState(null);
			const [loading, setLoading] = react.useState(!initialSettings);
			const [saveState, setSaveState] = react.useState("idle"); // idle | saving | saved | error
			const [undoSnap, setUndoSnap] = react.useState(null);
			const [activeTab, setActiveTab] = react.useState(normalizeTab(initialTab));
			const [query, setQuery] = react.useState("");
			react.useEffect(() => {
				setActiveTab(normalizeTab(initialTab));
				setQuery("");
			}, [initialTab]);
			const [advRecallOpen, setAdvRecallOpen] = react.useState(false);

			const formRef = react.useRef(form);
			formRef.current = form;
			const debounceRef = react.useRef(null);
			const savedBadgeRef = react.useRef(null);
			const saveSeqRef = react.useRef(0);
			const saveQueue = react.useRef(Promise.resolve());
			const queueSave = (body) => {
				const request = saveQueue.current.then(() => fetchJson(API.settings, body));
				saveQueue.current = request.catch(() => {});
				return request;
			};

			const loadSettings = react.useCallback(async () => {
				setLoading(true);
				try {
					const data = await fetchJson(API.settings);
					if (!data || data.ok === false) {
						notify.error((data && data.error) || "读取设置失败");
					} else if (data.settings) {
						setForm(data.settings);
						if (data.defaults) setDefaults(data.defaults);
					}
				} catch (e) {
					notify.error((e && e.message) || String(e));
				} finally {
					setLoading(false);
				}
			}, []);

			react.useEffect(() => {
				void loadSettings();
				return () => {
					if (debounceRef.current) {
						clearTimeout(debounceRef.current);
						void queueSave({ settings: formRef.current }).catch((err) => notify.error(err.message));
					}
					if (savedBadgeRef.current) clearTimeout(savedBadgeRef.current);
				};
			}, [loadSettings]);

			const persistSettings = react.useCallback(
				async (nextForm, { prevSnap = null, toast = "" } = {}) => {
					if (!nextForm) return;
					const seq = ++saveSeqRef.current;
					setSaveState("saving");
					try {
						const data = await queueSave({ settings: nextForm });
						if (seq !== saveSeqRef.current) return;
						if (!data || data.ok === false) {
							setSaveState("error");
							notify.error((data && data.error) || "保存失败");
							return;
						}
						if (data.settings) setForm(data.settings);
						if (prevSnap) setUndoSnap(prevSnap);
						setSaveState("saved");
						if (toast) notify.success(toast);
						if (savedBadgeRef.current) clearTimeout(savedBadgeRef.current);
						savedBadgeRef.current = setTimeout(() => setSaveState("idle"), 2600);
						if (typeof onSaved === "function") await onSaved();
					} catch (e) {
						if (seq !== saveSeqRef.current) return;
						setSaveState("error");
						notify.error((e && e.message) || String(e));
					}
				},
				[onSaved],
			);

			const applyImmediate = (patch, { toast = "", recordUndo = false } = {}) => {
				const prev = formRef.current || {};
				const next = { ...prev, ...patch };
				if (debounceRef.current) {
					clearTimeout(debounceRef.current);
					debounceRef.current = null;
				}
				formRef.current = next;
				setForm(next);
				void persistSettings(next, { prevSnap: recordUndo ? prev : null, toast });
			};

			const applyDebounced = (key, value) => {
				const prev = formRef.current || {};
				const next = { ...prev, [key]: value };
				formRef.current = next;
				++saveSeqRef.current;
				setForm(next);
				if (debounceRef.current) clearTimeout(debounceRef.current);
				debounceRef.current = setTimeout(() => {
					debounceRef.current = null;
					void persistSettings(formRef.current);
				}, 600);
			};

			const flushDebounced = () => {
				if (!debounceRef.current) return;
				clearTimeout(debounceRef.current);
				debounceRef.current = null;
				void persistSettings(formRef.current);
			};

			const resetGroup = (keys, label) => {
				if (!defaults) return;
				const patch = {};
				for (const k of keys) {
					if (defaults[k] !== undefined) patch[k] = defaults[k];
				}
				applyImmediate(patch, { toast: `已恢复「${label}」默认设置`, recordUndo: true });
			};

			const resetAll = async () => {
				const prev = formRef.current;
				clearTimeout(debounceRef.current);
				debounceRef.current = null;
				const seq = ++saveSeqRef.current;
				setSaveState("saving");
				try {
					const data = await queueSave({ action: "reset" });
					if (seq !== saveSeqRef.current) return;
					if (!data || data.ok === false) {
						setSaveState("error");
						notify.error((data && data.error) || "重置失败");
					} else {
						if (data.settings) setForm(data.settings);
						if (prev) setUndoSnap(prev);
						setSaveState("saved");
						notify.success("已恢复全部默认设置");
						if (typeof onSaved === "function") await onSaved();
					}
				} catch (e) {
					if (seq !== saveSeqRef.current) return;
					setSaveState("error");
					notify.error((e && e.message) || String(e));
				}
			};

			const handleUndo = () => {
				if (!undoSnap) return;
				clearTimeout(debounceRef.current);
				debounceRef.current = null;
				const snap = undoSnap;
				setUndoSnap(null);
				setForm(snap);
				void persistSettings(snap, { toast: "已撤销上次批量更改" });
			};

			const TABS = [
				{ id: "memory", label: "记忆与配额" },
				{ id: "autonomous", label: "自主整理与沉淀" },
				{ id: "advanced", label: "高级与维护" },
			];

			const groupCard = {
				border: `1px solid ${T.border.subtle}`,
				borderRadius: T.radius.lg,
				padding: `${T.space[6]} ${T.space[7]}`,
				background: T.color.bgLayer2,
				display: "flex",
				flexDirection: "column",
				gap: T.space[4],
			};
			const fieldGrid = {
				display: "grid",
				gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
				gap: T.space[4],
			};
			const fieldBox = { display: "flex", flexDirection: "column", gap: T.space[1] };
			const labelStyle = { fontSize: T.font.xs, color: T.color.textSecondary };
			const numInput = {
				font: "inherit",
				fontSize: T.font.sm,
				padding: `${T.space[2]} ${T.space[4]}`,
				borderRadius: T.radius.md,
				border: `1px solid ${T.border.base}`,
				background: T.color.bgBase,
				color: T.color.text,
				outline: "none",
				boxSizing: "border-box",
				width: "100%",
			};
			const segWrap = {
				display: "inline-flex",
				alignItems: "center",
				gap: T.space[1],
				padding: T.space[1],
				borderRadius: T.radius.md,
				background: T.color.bgBase,
				border: `1px solid ${T.border.subtle}`,
			};
			const segBtn = (active) => ({
				border: "none",
				borderRadius: T.radius.sm,
				padding: `${T.space[2]} ${T.space[4]}`,
				font: "inherit",
				fontSize: T.font.xs,
				fontWeight: active ? 600 : 400,
				background: active ? T.palette.accentSoft : "transparent",
				color: active ? T.palette.accent : T.color.textSecondary,
				cursor: "pointer",
			});

			const renderCardHead = (title, resetKeys = null, subtitle = "") =>
				h(
					"div",
					{ style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: T.space[3], flexWrap: "wrap" } },
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
						h("strong", { style: { fontSize: T.font.md } }, title),
						subtitle ? h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, subtitle) : null,
					),
					resetKeys && defaults
						? h(
								"button",
								withFocus({
									type: "button",
									className: "dmn-ghost",
									style: { ...ghostBtn, fontSize: T.font.xs, padding: `${T.space[1]} ${T.space[3]}` },
									onClick: () => resetGroup(resetKeys, title),
								}),
								"恢复本组默认",
							)
						: null,
				);

			const renderNum = (key, label, min, max, hintText = "") => {
				const defVal = defaults && defaults[key] !== undefined ? defaults[key] : null;
				const sub = [defVal !== null ? `默认 ${defVal}` : "", hintText].filter(Boolean).join(" · ");
				return h(
					UiField,
					{ label, hint: sub },
					h(
						"input",
						withFocus({
							type: "number",
							min,
							max,
							value: form && form[key] !== undefined ? String(form[key]) : "",
							style: numInput,
							onChange: (e) => applyDebounced(key, Number(e.target.value)),
							onBlur: flushDebounced,
							onKeyDown: (e) => {
								if (e.key === "Enter") flushDebounced();
							},
						}),
					),
				);
			};

			const renderQuotaField = (key, title, targetKey) => {
				const limit = Number(form?.[key]) || 0;
				const used = Number(targets?.[targetKey]?.used) || 0;
				const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
				const gate = Number(form?.budgetGatePercent) || 85;
				const barColor = pct >= 95 ? T.color.danger : pct >= gate ? T.color.warn : T.palette.accent;
				return h(
					"div",
					{ style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
					renderNum(key, `${title} 上限`, 500, 20000, targets?.[targetKey] ? `已用 ${used} 字 (${pct}%)` : "字"),
					targets?.[targetKey]
						? h(
								"div",
								{ style: { height: "4px", borderRadius: T.radius.pill, background: T.border.subtle, overflow: "hidden" } },
								h("div", { style: { width: `${pct}%`, height: "100%", borderRadius: T.radius.pill, background: barColor } }),
							)
						: null,
				);
			};

			const renderToggle = (key, label, desc, { disabled = false } = {}) =>
				h(
					"div",
					{ style: disabled ? { opacity: 0.45, pointerEvents: "none" } : undefined },
					h(UiSwitch, {
						checked: Boolean(form && form[key]),
						onChange: (next) => applyImmediate({ [key]: next }),
						label,
						desc,
						bordered: true,
					}),
				);

			/** 回测用的下拉：选项来自宿主，空列表时给一句人话而不是空白框。 */
			const renderSelect = (key, label, options, hint, onChange) =>
				h(
					UiField,
					{ label, hint },
					h(
						"select",
						withFocus({
							value: form && form[key] !== undefined ? String(form[key]) : "",
							style: numInput,
							disabled: !options.length,
							onChange: (e) => onChange(e.target.value),
						}),
						options.length
							? options.map((opt) => h("option", { key: opt.id, value: opt.id }, opt.label))
							: h("option", { value: "" }, "（宿主没给出可选项）"),
					),
				);

			const q = query.trim().toLowerCase();
			const matchBlock = (tabId, keywords) => {
				if (!q) return activeTab === tabId;
				const haystack = `${TABS.find((tab) => tab.id === tabId)?.label} ${keywords}`.toLowerCase();
				return q.split(/\s+/).every((term) => haystack.includes(term));
			};

			const isDailyMode = Boolean(form?.ruminateDailyTime);
			const ruminateOn = form?.ruminateEnabled !== false;
			const skillNudgeOn = form?.skillNudgeEnabled !== false;
			const soulOn = form?.soulEnabled !== false;

			const saveBadgeText =
				saveState === "saving"
					? "保存中…"
					: saveState === "saved"
						? "已自动保存"
						: saveState === "error"
							? "保存失败"
							: "修改即时生效";
			const saveBadgeColor =
				saveState === "saved"
					? T.color.success
					: saveState === "error"
						? T.color.danger
						: saveState === "saving"
							? T.palette.accent
							: T.color.textTertiary;

			// 渲染各独立设置卡片
			const showQuota = matchBlock("memory", "记忆 配额 上限 字符 注入 预算 memory user key soul 审批 门控 approval 写入");
			const showRecall = matchBlock("memory", "召回 预取 抽取 时效 衰减 半衰期 会话 索引 prefetch extract decay session");
			const showRuminate = matchBlock("autonomous", "定时 整理 自反刍 每日 周期 归档 过期 反思 认知 沉淀 22:00 ruminate");
			const showSkillNudge = matchBlock("autonomous", "技能 沉淀 提醒 自主 工具 调用 阈值 冷却 间隔 排错 巡检 陈旧 归档 skill nudge curator");
			const showAdvancedEngine = Boolean(engine) && matchBlock("advanced", "引擎 反思 向量 索引 辅助 模型 embedding reflect reindex");
			const showSoul = matchBlock("advanced", "soul 人格 注入 闸门 子代理 严格 先读后写 sha256 安全");
			const showSync = matchBlock("advanced", "同步 导出 导入 合并 冲突 恢复 默认 重置 维护 sync");
			const anyMatch = showQuota || showRecall || showRuminate || showSkillNudge || showAdvancedEngine || showSoul || showSync;

			return h(
				"div",
				{
					className: "dmn-fade",
					"data-dsh-settings-view": "",
					style: { maxWidth: "840px", margin: "0 auto", display: "flex", flexDirection: "column", gap: T.space[5] },
				},
				// 顶部标题 + 自动保存状态胶囊 + 撤销按钮
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
					h(
						"div",
						{ style: { display: "flex", alignItems: "baseline", gap: T.space[3] } },
						h("span", { style: { fontFamily: T.serif, fontSize: T.font.display, fontWeight: 600 } }, "设置"),
						h(
							"span",
							{
								style: {
									fontSize: T.font.xs,
									color: saveBadgeColor,
									fontWeight: saveState === "saved" || saveState === "saving" ? 600 : 400,
								},
							},
							saveBadgeText,
						),
					),
					h(
						"div",
						{ style: { display: "flex", alignItems: "center", gap: T.space[2] } },
						undoSnap
							? h(
									"button",
									withFocus({
										type: "button",
										className: "dmn-ghost",
										style: { ...ghostBtn, fontSize: T.font.xs, color: T.palette.accent, opacity: 1 },
										onClick: handleUndo,
									}),
									"撤销上次更改",
								)
							: null,
						h(
							"div",
							{ style: { position: "relative", display: "flex", alignItems: "center" } },
							h(
								"input",
								withFocus({
									type: "search",
									placeholder: "筛选设置项（如 SOUL、22:00）",
									value: query,
									style: { ...numInput, width: "220px", fontSize: T.font.xs, padding: `${T.space[2]} ${T.space[4]}` },
									onChange: (e) => setQuery(e.target.value),
								}),
							),
						),
					),
				),
				// 顶部 3 段式轻量 Tab（搜索时显示跨页筛选提示）
				q
					? h(
							"div",
							{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: T.font.xs, color: T.color.textSecondary } },
							h("span", null, `正在跨分组筛选 “${query.trim()}”`),
							h(
								"button",
								withFocus({ type: "button", className: "dmn-ghost", style: ghostBtn, onClick: () => setQuery("") }),
								"清空筛选",
							),
						)
					: h(
							"div",
							{ style: { display: "flex", alignItems: "center", gap: T.space[2], borderBottom: `1px solid ${T.border.subtle}`, paddingBottom: T.space[2], flexWrap: "wrap" } },
							...TABS.map((t) => {
								const active = activeTab === t.id;
								return h(
									"button",
									withFocus({
										key: t.id,
										type: "button",
										className: "dmn-tab",
										style: {
											border: "none",
											borderRadius: T.radius.pill,
											padding: `${T.space[2]} ${T.space[5]}`,
											font: "inherit",
											fontSize: T.font.xs,
											fontWeight: active ? 600 : 400,
											background: active ? T.palette.accentSoft : "transparent",
											color: active ? T.palette.accent : T.color.textSecondary,
											cursor: "pointer",
										},
										onClick: () => setActiveTab(t.id),
									}),
									t.label,
								);
							}),
						),
				loading && !form
					? h(UiSkeleton, { lines: 4 })
					: !anyMatch
						? h(
								"div",
								{ style: { ...groupCard, alignItems: "center", color: T.color.textTertiary, fontSize: T.font.sm } },
								`没有找到与 “${query.trim()}” 相关的设置项`,
							)
						: h(
								"div",
								{ style: { display: "flex", flexDirection: "column", gap: T.space[5] } },
								// ---- Tab 1: 记忆与配额 ----
								form && showQuota
									? h(
											"section",
											{ id: "sec-quota", style: groupCard },
											renderCardHead("记忆配额与注入预算", ["memoryCharLimit", "userCharLimit", "keyCharLimit", "injectBudgetChars", "keyInjectCharLimit", "soulCharLimit", "entryCharLimit", "budgetGatePercent", "autoEvictOnLimit", "approvalMode"]),
											h(
												"div",
												{ style: fieldGrid },
												renderQuotaField("memoryCharLimit", "MEMORY.md", "memory"),
												renderQuotaField("userCharLimit", "USER.md", "user"),
												renderQuotaField("keyCharLimit", "KEY.md", "key"),
												renderNum("injectBudgetChars", "单轮总注入预算", 2000, 30000, "字"),
												renderNum("keyInjectCharLimit", "KEY 单轮注入上限", 500, 12000, "字"),
												renderNum("soulCharLimit", "SOUL 注入上限", 500, 12000, "字"),
											),
											renderToggle("autoEvictOnLimit", "超限时自动冷归档最冷条目", "单轨写满时自动将最冷的非置顶旧记忆归档至 archive/（可检索不丢失），避免写入失败报错"),
											h(
												"div",
												{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: T.space[4], flexWrap: "wrap", borderTop: `1px solid ${T.border.subtle}`, paddingTop: T.space[3] } },
												h(
													"div",
													{ style: fieldBox },
													h("span", { style: { fontSize: T.font.sm, fontWeight: 500 } }, "破坏性写入审批模式"),
													h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, "删除或批量覆盖记忆时的确认方式"),
												),
												h(
													"div",
													{ style: segWrap },
													h("button", withFocus({ type: "button", style: segBtn((form.approvalMode || "ask") === "ask"), onClick: () => applyImmediate({ approvalMode: "ask" }) }), "先入待确认"),
													h("button", withFocus({ type: "button", style: segBtn(form.approvalMode === "auto"), onClick: () => applyImmediate({ approvalMode: "auto" }) }), "自动生效"),
												),
											),
										)
									: null,
								form && showRecall
									? h(
											"section",
											{ id: "sec-auto", style: groupCard },
											renderCardHead("召回与时效衰减", ["autoPrefetch", "autoExtract", "prefetchMaxFacts", "prefetchMaxSessions", "prefetchMaxChars", "decayHalfLifeDays", "sessionIndexMaxFiles"]),
											renderToggle("autoPrefetch", "自动预取相关记忆", "每轮模型前自动检索三路 RRF 相关事实与历史"),
											renderToggle("autoExtract", "自动抽取新事实", "对话结束后后台抽取值得沉淀的事实"),
											h(
												"div",
												{ style: { borderTop: `1px solid ${T.border.subtle}`, paddingTop: T.space[3], display: "flex", flexDirection: "column", gap: T.space[3] } },
												h(
													"button",
													withFocus({
														type: "button",
														className: "dmn-ghost",
														style: { ...ghostBtn, alignSelf: "flex-start", padding: `${T.space[1]} 0`, opacity: 0.85 },
														onClick: () => setAdvRecallOpen((v) => !v),
													}),
													advRecallOpen || Boolean(q) ? "▾ 收起高级配额与召回参数" : "▸ 展开高级配额与召回参数（7 项）",
												),
												advRecallOpen || Boolean(q)
													? h(
															"div",
															{ style: fieldGrid },
															renderNum("entryCharLimit", "单条记忆字数上限", 100, 4000, "字"),
															renderNum("budgetGatePercent", "预算门控阈值（%）", 50, 100, "%"),
															renderNum("prefetchMaxFacts", "每轮预取事实条数", 1, 20),
															renderNum("prefetchMaxSessions", "每轮预取历史会话数", 0, 10),
															renderNum("prefetchMaxChars", "预取注入字符预算", 200, 6000),
															renderNum("decayHalfLifeDays", "时效半衰期天数（0=关闭）", 0, 365),
															renderNum("sessionIndexMaxFiles", "历史会话索引上限", 50, 5000, "个"),
														)
													: null,
											),
										)
									: null,
								// ---- Tab 2: 自主整理与沉淀 ----
								form && showRuminate
									? h(
											"section",
											{ id: "sec-ruminate", style: groupCard },
											h(RuminateVisualizer, {
												enabled: ruminateOn,
												dailyTime: form.ruminateDailyTime || "",
												intervalHours: form.ruminateIntervalHours || 24,
												engineMode: form.ruminateEngineMode || "ai",
												onRefreshed: onSaved,
											}),
											h(
												"div",
												{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: T.space[4], flexWrap: "wrap" } },
												h(
													"div",
													{ style: fieldBox },
													h("span", { style: { fontSize: T.font.sm, fontWeight: 500 } }, "整理推理模式"),
													h(
														"span",
														{ style: { fontSize: T.font.xs, color: T.color.textTertiary } },
														(form.ruminateEngineMode || "ai") === "ai"
															? "优先调用已配置的外置 L2 / 宿主 AI 做语义提炼，缺省自动降级本地规则"
															: "仅使用纯本地 HRR-256 与规则聚簇，不调用任何大模型（零费用）",
													),
												),
												h(
													"div",
													{ style: segWrap },
													h("button", withFocus({ type: "button", style: segBtn((form.ruminateEngineMode || "ai") === "ai"), onClick: () => applyImmediate({ ruminateEngineMode: "ai" }) }), "AI 优先（推荐）"),
													h("button", withFocus({ type: "button", style: segBtn(form.ruminateEngineMode === "local"), onClick: () => applyImmediate({ ruminateEngineMode: "local" }) }), "仅本地规则"),
												),
											),
											renderToggle("ruminateEnabled", "启用定时自主整理", "空闲时自动清理过期临时记忆、检出重复条目"),
											ruminateOn
												? h(
														react.Fragment,
														null,
														h(
															"div",
															{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3], borderTop: `1px solid ${T.border.subtle}`, paddingTop: T.space[3] } },
															h(
																"div",
																{ style: fieldBox },
																h("span", { style: { fontSize: T.font.sm, fontWeight: 500 } }, "触发调度方式"),
																h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, isDailyMode ? `每天 ${form.ruminateDailyTime} 到点执行一次` : `每 ${form.ruminateIntervalHours || 24} 小时在空闲时执行`),
															),
															h(
																"div",
																{ style: segWrap },
																h("button", withFocus({ type: "button", style: segBtn(!isDailyMode), onClick: () => applyImmediate({ ruminateDailyTime: "" }) }), "按小时周期"),
																h("button", withFocus({ type: "button", style: segBtn(isDailyMode), onClick: () => applyImmediate({ ruminateDailyTime: form.ruminateDailyTime || "22:00" }) }), "每日固定时间"),
															),
														),
														h(
															"div",
															{ style: fieldGrid },
															isDailyMode
																? h(
																		"label",
																		{ style: fieldBox },
																		h("span", { style: labelStyle }, "每日整理时间"),
																		h(
																			"input",
																			withFocus({
																				type: "time",
																				"aria-label": "每日定时整理时间",
																				value: form.ruminateDailyTime || "22:00",
																				style: numInput,
																				onChange: (e) => applyImmediate({ ruminateDailyTime: e.target.value }),
																			}),
																		),
																	)
																: renderNum("ruminateIntervalHours", "整理间隔（小时）", 1, 720, "小时"),
															h(
																"label",
																{ style: fieldBox },
																h("span", { style: labelStyle }, "过期临时记忆处理策略"),
																h(
																	"select",
																	withFocus({
																		value: form.expiredPolicy || "auto-archive",
																		style: numInput,
																		onChange: (e) => applyImmediate({ expiredPolicy: e.target.value }),
																	}),
																	h("option", { value: "auto-archive" }, "auto-archive（先冷归档备份再移出）"),
																	h("option", { value: "ask" }, "ask（先进待确认队列等我批准）"),
																),
															),
														),
														renderToggle("ruminateAutoReflect", "整理时自动归纳碎片日志", "调用反思引擎提炼高阶认知并沉淀"),
														h(
															"div",
															{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3], borderTop: `1px solid ${T.border.subtle}`, paddingTop: T.space[3] } },
															h(
																"div",
																{ style: fieldBox },
																h("span", { style: { fontSize: T.font.sm, fontWeight: 500 } }, "认知沉淀方式"),
																h(
																	"span",
																	{ style: { fontSize: T.font.xs, color: T.color.textTertiary } },
																	(form.insightDeliveryMode || "auto") === "auto"
																		? "由她自主写入记忆轨（可在历史中随时撤销），不再弹审批工单"
																		: "先进入条目页「建议」栏，等你手动点采纳后再写入",
																),
															),
															h(
																"div",
																{ style: segWrap },
																h("button", withFocus({ type: "button", style: segBtn((form.insightDeliveryMode || "auto") === "auto"), onClick: () => applyImmediate({ insightDeliveryMode: "auto" }) }), "自主沉淀（推荐）"),
																h("button", withFocus({ type: "button", style: segBtn(form.insightDeliveryMode === "suggest"), onClick: () => applyImmediate({ insightDeliveryMode: "suggest" }) }), "先入建议栏确认"),
															),
														),
													)
												: h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, "已暂停自动整理；打开上方开关即可配置调度时间与策略。"),
										)
									: null,
								form && showSkillNudge
									? h(
											"section",
											{ id: "sec-skill-nudge", style: groupCard },
											renderCardHead(
												"技能自主沉淀提醒",
												["skillNudgeEnabled", "skillNudgeMinTools", "skillNudgeCooldownTurns", "skillNudgeErrorRecovery"],
												"参考 Hermes 技能自进化：完成复杂多步任务或排错成功后，在下一轮静默提示沉淀为可复用技能",
											),
											renderToggle("skillNudgeEnabled", "复杂任务后自动提示沉淀技能", "按会话隔离注入轻量提醒，不污染主记忆前缀缓存"),
											skillNudgeOn
												? h(
														react.Fragment,
														null,
														renderToggle("skillNudgeErrorRecovery", "报错排错成功后提前提醒", "工具失败后换策略成功时，即使未达工具次数上限也提示记录经验"),
														h(
															"div",
															{ style: fieldGrid },
															renderNum("skillNudgeMinTools", "触发工具调用次数阈值", 2, 30, "次"),
															renderNum("skillNudgeCooldownTurns", "两次提醒最小间隔轮数", 1, 50, "轮"),
														),
													)
												: null,
											h(
												"div",
												{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: T.space[3], paddingTop: T.space[3], borderTop: `1px solid ${T.border.subtle}`, fontSize: T.font.xs, color: T.color.textTertiary } },
												h("span", null, "技能库的自动巡检、陈旧判定与归档策略已归入「技能」页统一管理。"),
												typeof onOpenSkills === "function"
													? h(
															"button",
															withFocus({
																type: "button",
																className: "dmn-ghost",
																style: { ...ghostBtn, fontSize: T.font.xs, color: T.palette.accent, padding: `${T.space[1]} ${T.space[2]}` },
																onClick: onOpenSkills,
															}),
															"前往技能页 →",
														)
													: null,
											),
										)
									: null,
								// ---- Tab 3: 高级与维护 ----
								showAdvancedEngine && engine
									? h(
											"section",
											{ id: "sec-engine", style: groupCard },
											renderCardHead("记忆引擎与辅助模型", null, "本地 HRR-256 + FTS5 检索索引、手动反思与可选外部模型配置"),
											h(EngineConsoleSection, { engine, lastRecall, onRefreshed: onSaved }),
										)
									: null,
								form && showSoul
									? h(
											"section",
											{ style: groupCard },
											renderCardHead("SOUL 注入与写入安全", ["soulEnabled", "soulSkipSubagent", "strictReadBeforeWrite"]),
											renderToggle("soulEnabled", "启用 SOUL 设定注入", "关闭后停止向系统提示注入 SOUL.md"),
											renderToggle("soulSkipSubagent", "子代理跳过 SOUL 注入", "后台工具子代理仅执行任务，不注入 SOUL.md", { disabled: !soulOn }),
											renderToggle("strictReadBeforeWrite", "严格先读后写（SHA-256）", "修改技能前要求先读取当前版本，防并发覆盖"),
										)
									: null,
								showSync
									? h(
											"div",
											{ id: "sec-sync", style: { display: "flex", flexDirection: "column", gap: T.space[5] } },
											h(SyncSection, { busy, onMerged: onSaved }),
											Array.isArray(conflicts) && conflicts.length > 0 ? h(ConflictsSection, { items: conflicts }) : null,
											h(
												"section",
												{ style: groupCard },
												h(
													"div",
													{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
													h(
														"div",
														{ style: fieldBox },
														h("strong", { style: { fontSize: T.font.md } }, "重置全部设置"),
														h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, "将所有配额、召回与定时整理参数恢复为出厂默认值（不影响已保存的记忆内容）"),
													),
													h(ConfirmButton, {
														label: "恢复全部默认",
														confirmLabel: "确认恢复全部默认？",
														disabled: saveState === "saving" || loading,
														danger: true,
														onConfirm: () => void resetAll(),
													}),
												),
											),
										)
									: null,
							),
			);
		}

		/* -------------------- Claude Settings: WeChat Gateway View -------------------- */

		function HeartbeatPanel() {
			const [hb, setHb] = react.useState(null);
			const [cfg, setCfg] = react.useState(null);
			const [savedCfg, setSavedCfg] = react.useState(null);
			const [pokeText, setPokeText] = react.useState("");
			const [pokeExpanded, setPokeExpanded] = react.useState(false);
			const [moreOpen, setMoreOpen] = react.useState(false);
			const [focusOpen, setFocusOpen] = react.useState(false);
			const [showPastExp, setShowPastExp] = react.useState(false);
			const [loading, setLoading] = react.useState(true);
			const [working, setWorking] = react.useState("");

			const syncHb = react.useCallback((payload, preserveCfg = false) => {
				if (!payload) return;
				setHb(payload);
				if (payload.config) {
					setSavedCfg(payload.config);
					setCfg((prev) => (preserveCfg && prev ? prev : payload.config));
				}
			}, []);

			const load = react.useCallback(
				async (preserveCfg = false) => {
					try {
						const data = await fetchJson(API.heartbeat);
						if (!data || data.ok === false) {
							notify.error((data && data.error) || "心跳服务不可用");
						} else {
							syncHb(data.heartbeat, preserveCfg);
						}
					} catch (e) {
						notify.error((e && e.message) || String(e));
					} finally {
						setLoading(false);
					}
				},
				[syncHb],
			);

			react.useEffect(() => {
				void load(false);
				const t = setInterval(() => void load(true), 15000);
				return () => clearInterval(t);
			}, [load]);

			const dirtyCfgCount =
				cfg && savedCfg
					? Object.keys(cfg).filter((k) => JSON.stringify(cfg[k]) !== JSON.stringify(savedCfg[k])).length
					: 0;

			const runAction = async (action, extra = {}) => {
				setWorking(action);
				try {
					const data = await fetchJson(API.heartbeat, { action, ...extra });
					if (!data || data.ok === false) {
						notify.error((data && data.error) || "操作失败");
						return;
					}
					syncHb(data.heartbeat, false);
					if (action === "save_config") notify.success("心跳门禁参数已保存并热生效");
					else if (action === "poke") {
						setPokeText("");
						notify.success(data.queued ? `已写入待用敲醒提示（${data.length} 字）` : "已清空待用敲醒提示");
					} else if (action === "toggle_brake") notify.info(data.brake ? "已启用一键刹车，暂停所有到期提醒" : "已解除刹车");
					else if (action === "set_focus") notify.info(data.focus_until ? `已开启专注模式（${extra.minutes || 0} 分钟后自动恢复）` : "已结束专注模式");
					else if (action === "clear_waiting") notify.success("已清除等待回复锁（未改动配额与退避）");
					else if (action === "reset_today") notify.success("已重置今日计数");
					else if (action === "cancel_expect") notify.success("已取消该期待点");
					else if (action === "tick_now") {
						const r = data.result || {};
						notify.info(r.fired ? "已按门禁唤醒一条到期期待点" : `当前未触发（${r.reason || "无到期项"}）`);
					}
				} catch (e) {
					notify.error((e && e.message) || String(e));
				} finally {
					setWorking("");
				}
			};

			const cardStyle = {
				padding: `${T.space[6]} ${T.space[7]}`,
				borderRadius: T.radius.lg,
				background: T.color.bgLayer2,
				border: `1px solid ${T.border.subtle}`,
				display: "flex",
				flexDirection: "column",
				gap: T.space[4],
			};

			const inputStyle = {
				font: "inherit",
				fontSize: T.font.sm,
				padding: `${T.space[2]} ${T.space[3]}`,
				borderRadius: T.radius.sm,
				border: `1px solid ${T.border.base}`,
				background: T.color.bgBase,
				color: T.color.text,
			};

			const formatCountdown = (iso) => {
				if (!iso) return "暂无计划";
				const ms = Date.parse(iso) - Date.now();
				if (!Number.isFinite(ms)) return "暂无计划";
				if (ms <= 0) return "即将检查";
				const mins = Math.ceil(ms / 60000);
				if (mins < 60) return `约 ${mins} 分钟后`;
				const hrs = Math.floor(mins / 60);
				const rem = mins % 60;
				return rem > 0 ? `约 ${hrs} 小时 ${rem} 分后` : `约 ${hrs} 小时后`;
			};

			const formatTime = (iso) => {
				if (!iso) return "—";
				try {
					const d = new Date(iso);
					const pad = (n) => String(n).padStart(2, "0");
					return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
				} catch {
					return String(iso);
				}
			};

			if (loading && !hb) {
				return h(UiSkeleton, { lines: 4 });
			}

			const gate = (hb && hb.gate) || { allow: false, reason: "DISABLED", label: "心跳已关闭", next_wake_at: null };
			const history = (hb && hb.history) || { days: [], total: 0 };
			const expectations = (hb && Array.isArray(hb.expectations)) ? hb.expectations : [];
			const lastInject = hb && hb.last_inject;
			const gateTone = hb && hb.corrupt
				? "danger"
				: hb && hb.brake
					? "warn"
					: gate.allow
						? "success"
						: gate.reason === "WAITING_REPLY" || gate.reason === "BACKOFF" || gate.reason === "FOCUS_MODE" || gate.reason === "ACTIVE_COOLDOWN"
							? "warn"
							: "muted";

			const statusBadge = (st) => {
				const map = {
					pending: { label: "待到期", color: T.palette.accent, bg: T.palette.accentSoft },
					dispatching: { label: "派发中", color: T.color.warn, bg: T.color.fillQuiet },
					accepted: { label: "已接受", color: T.color.success, bg: T.color.successBg },
					unknown: { label: "未知", color: T.color.danger, bg: T.color.dangerBg },
					expired: { label: "已过期", color: T.color.textTertiary, bg: T.color.fillQuiet },
					cancelled: { label: "已取消", color: T.color.textTertiary, bg: T.color.fillQuiet },
				};
				const info = map[st] || { label: st || "—", color: T.color.textTertiary, bg: T.color.fillQuiet };
				return h(
					"span",
					{
						style: {
							fontSize: T.font.xs,
							padding: `${T.space[1]} ${T.space[3]}`,
							borderRadius: T.radius.pill,
							color: info.color,
							background: info.bg,
							fontWeight: 600,
						},
					},
					info.label,
				);
			};

			const deliveryLabel = (ds) => {
				if (ds === "delivered") return "已送达";
				if (ds === "failed") return "投递失败";
				if (ds === "pending") return "待回执核对";
				return "未知";
			};

			// 14 天趋势图（零依赖纯 SVG）
			const days = Array.isArray(history.days) ? history.days : [];
			const maxVal = Math.max(1, ...days.map((d) => Number(d.count || 0)));
			const chartW = 560;
			const chartH = 92;
			const barW = days.length > 0 ? Math.floor((chartW - 20) / days.length) : 32;

			const pendingExpectations = expectations.filter((e) => e.status === "pending" || e.status === "dispatching");
			const pastExpectations = expectations.filter((e) => e.status !== "pending" && e.status !== "dispatching");

			const renderExpRow = (exp) =>
				h(
					"div",
					{
						key: `${exp.id}:${exp.revision}`,
						style: {
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							gap: T.space[3],
							padding: `${T.space[3]} ${T.space[4]}`,
							borderRadius: T.radius.md,
							background: T.color.bgLayer1,
							border: `1px solid ${T.border.subtle}`,
						},
					},
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: T.space[1], minWidth: 0 } },
						h(
							"div",
							{ style: { ...row, gap: T.space[2], flexWrap: "wrap" } },
							statusBadge(exp.status),
							h("span", { style: { fontSize: T.font.sm, fontWeight: 600, color: T.color.text } }, exp.id),
							h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, `到期 ${formatTime(exp.due_at)}`),
						),
						exp.why
							? h("span", { style: { fontSize: T.font.xs, color: T.color.textSecondary, wordBreak: "break-word" } }, exp.why)
							: null,
					),
					exp.status === "pending"
						? h(ConfirmButton, {
								label: "取消",
								confirmLabel: "确认取消？",
								disabled: Boolean(working),
								onConfirm: () => void runAction("cancel_expect", { id: exp.id }),
							})
						: null,
				);

			return h(
				"div",
				{ style: { display: "flex", flexDirection: "column", gap: T.space[6] } },
				hb && hb.corrupt
					? h(
							"div",
							{
								style: {
									padding: `${T.space[4]} ${T.space[5]}`,
									borderRadius: T.radius.md,
									background: T.color.dangerBg,
									border: `1px solid ${T.border.danger}`,
									color: T.color.danger,
									fontSize: T.font.sm,
								},
							},
							"检测到心跳账本 state.json 损坏，已自动备份并触发 STATE_CORRUPT 停机保护。请检查并修复账本文件后再恢复。",
						)
					: null,

				// 1. 顶部实时状态与门禁控制卡
				h(
					UiCard,
					null,
					h(UiStatusLine, {
						tone: gateTone,
						title: gate.label || "心跳状态",
						subtitle: `下次检查：${formatCountdown(gate.next_wake_at)} · 今日配额：${(hb && hb.today_count) || 0} / ${(cfg && cfg.proactive_per_day) || 3}${hb && hb.focus_remaining_minutes > 0 ? ` · 专注剩余 ${hb.focus_remaining_minutes}m` : ""}${hb && hb.backoff_minutes > 0 ? ` · 退避 ${hb.backoff_minutes}m` : ""}`,
						actions: h(
							react.Fragment,
							null,
							cfg
								? h(UiSwitch, {
										checked: Boolean(cfg.enabled),
										disabled: Boolean(working) || Boolean(hb && hb.corrupt),
										label: cfg.enabled ? "已开启" : "已关闭",
										onChange: (next) => {
											const nextCfg = { ...cfg, enabled: next };
											setCfg(nextCfg);
											void runAction("save_config", { config: nextCfg });
										},
									})
								: null,
							hb && hb.focus_remaining_minutes > 0
								? h(
										"button",
										withFocus({
											type: "button",
											className: "dmn-ghost",
											style: { ...ghostBtn, color: T.color.warn, borderColor: T.color.warn },
											disabled: Boolean(working) || Boolean(hb && hb.corrupt),
											onClick: () => void runAction("set_focus", { minutes: 0 }),
										}),
										`结束专注 (${hb.focus_remaining_minutes}m)`,
									)
								: h(
										"div",
										{ style: { position: "relative" } },
										h(
											"button",
											withFocus({
												type: "button",
												className: "dmn-ghost",
												style: ghostBtn,
												disabled: Boolean(working) || Boolean(hb && hb.corrupt),
												onClick: () => setFocusOpen((v) => !v),
											}),
											"专注 ▾",
										),
										focusOpen
											? h(
													"div",
													{
														style: {
															position: "absolute",
															right: 0,
															top: "100%",
															marginTop: T.space[1],
															zIndex: 12,
															minWidth: "120px",
															padding: T.space[2],
															borderRadius: T.radius.md,
															background: T.color.bgBase,
															border: `1px solid ${T.border.base}`,
															boxShadow: T.shadow.pop,
															display: "flex",
															flexDirection: "column",
															gap: T.space[1],
														},
													},
													[
														{ label: "专注 30 分钟", minutes: 30 },
														{ label: "专注 1 小时", minutes: 60 },
														{ label: "专注 2 小时", minutes: 120 },
													].map((opt) =>
														h(
															"button",
															withFocus({
																key: opt.minutes,
																type: "button",
																className: "dmn-ghost",
																style: { ...ghostBtn, justifyContent: "flex-start", width: "100%", border: "none" },
																disabled: Boolean(working),
																onClick: () => {
																	setFocusOpen(false);
																	void runAction("set_focus", { minutes: opt.minutes });
																},
															}),
															opt.label,
														),
													),
												)
											: null,
									),
							h(
								"button",
								withFocus({
									type: "button",
									className: "dmn-ghost",
									style: {
										...ghostBtn,
										color: hb && hb.brake ? T.color.success : T.color.danger,
										borderColor: hb && hb.brake ? T.color.success : T.border.danger,
									},
									disabled: Boolean(working) || Boolean(hb && hb.corrupt),
									onClick: () => void runAction("toggle_brake"),
								}),
								hb && hb.brake ? "解除刹车" : "一键刹车",
							),
							hb && hb.waiting_reply
								? h(
										"button",
										withFocus({
											type: "button",
											className: "dmn-ghost",
											style: ghostBtn,
											disabled: Boolean(working),
											onClick: () => void runAction("clear_waiting"),
										}),
										"解除等待",
									)
								: null,
							h(
								"div",
								{ style: { position: "relative" } },
								h(
									"button",
									withFocus({
										type: "button",
										className: "dmn-ghost",
										"aria-label": "更多操作",
										style: { ...ghostBtn, padding: `${T.space[1]} ${T.space[3]}` },
										disabled: Boolean(hb && hb.corrupt),
										onClick: () => setMoreOpen((v) => !v),
									}),
									"⋯",
								),
								moreOpen
									? h(
											"div",
											{
												style: {
													position: "absolute",
													right: 0,
													top: "100%",
													marginTop: T.space[1],
													zIndex: 12,
													minWidth: "136px",
													padding: T.space[2],
													borderRadius: T.radius.md,
													background: T.color.bgBase,
													border: `1px solid ${T.border.base}`,
													boxShadow: T.shadow.pop,
													display: "flex",
													flexDirection: "column",
													gap: T.space[1],
												},
											},
											h(
												"button",
												withFocus({
													type: "button",
													className: "dmn-ghost",
													style: { ...ghostBtn, justifyContent: "flex-start", width: "100%", border: "none" },
													disabled: Boolean(working),
													onClick: () => {
														setMoreOpen(false);
														void runAction("tick_now");
													},
												}),
												working === "tick_now" ? "检查中…" : "立即检查一次",
											),
											h(
												"button",
												withFocus({
													type: "button",
													className: "dmn-ghost",
													style: { ...ghostBtn, justifyContent: "flex-start", width: "100%", border: "none" },
													disabled: Boolean(working),
													onClick: () => {
														setMoreOpen(false);
														void runAction("reset_today");
													},
												}),
												"重置今日计数",
											),
										)
									: null,
							),
						),
					}),
					lastInject
						? h(
								"div",
								{
									style: {
										fontSize: T.font.xs,
										color: T.color.textSecondary,
										padding: `${T.space[3]} ${T.space[4]}`,
										borderRadius: T.radius.md,
										background: T.color.bgLayer1,
										border: `1px solid ${T.border.subtle}`,
									},
								},
								`最近一次提醒：${formatTime(lastInject.at)} · 宿主状态：${lastInject.status === "accepted" ? "已接受" : lastInject.status} · 投递核对：${deliveryLabel(lastInject.delivery_status)}${lastInject.request_id ? ` · #${lastInject.request_id}` : ""}`,
							)
						: null,
				),

				// 2. 期待点清单（最常看，置前并按待到期 / 历史分组）
				h(
					UiCard,
					{
						title: `期待点清单（待到期 ${pendingExpectations.length}）`,
						subtitle: "对话中约定稍后跟进时，模型会自动登记到这里",
					},
					pendingExpectations.length === 0
						? h(UiEmptyState, { message: "暂无待到期期待点" })
						: h(
								"div",
								{ style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
								pendingExpectations.slice(0, 20).map(renderExpRow),
							),
					pastExpectations.length > 0
						? h(
								"div",
								{ style: { display: "flex", flexDirection: "column", gap: T.space[2], paddingTop: T.space[2], borderTop: `1px solid ${T.border.subtle}` } },
								h(
									"button",
									withFocus({
										type: "button",
										style: {
											border: "none",
											background: "transparent",
											padding: 0,
											cursor: "pointer",
											font: "inherit",
											fontSize: T.font.xs,
											color: T.color.textTertiary,
											display: "inline-flex",
											alignItems: "center",
											gap: T.space[1],
											alignSelf: "flex-start",
										},
										onClick: () => setShowPastExp((v) => !v),
									}),
									`${showPastExp ? "▾" : "▸"} 已完成 / 已取消（${pastExpectations.length}）`,
								),
								showPastExp
									? h(
											"div",
											{ style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
											pastExpectations.slice(0, 20).map(renderExpRow),
										)
									: null,
							)
						: null,
				),

				// 3. 敲一次 (Poke) 紧凑单行，点击展开多行
				h(
					UiCard,
					{
						title: "敲一次（附加提示）",
						extra: hb && hb.has_pending_poke
							? h("span", { style: { fontSize: T.font.xs, color: T.palette.accent, fontWeight: 600 } }, `已排队 · ${hb.pending_poke_length} 字`)
							: null,
					},
					!pokeExpanded && !pokeText
						? h(
								"div",
								{ style: { display: "flex", alignItems: "center", gap: T.space[2] } },
								h("input", {
									type: "text",
									style: { ...inputStyle, flex: 1 },
									placeholder: "输入下次到期提醒的附加内容（点击展开，最多 800 字）…",
									onFocus: () => setPokeExpanded(true),
									onClick: () => setPokeExpanded(true),
									readOnly: true,
								}),
								hb && hb.has_pending_poke
									? h(
											"button",
											withFocus({
												type: "button",
												className: "dmn-ghost",
												style: ghostBtn,
												disabled: Boolean(working),
												onClick: () => void runAction("poke", { text: "" }),
											}),
											"清除",
										)
									: null,
							)
						: h(
								"div",
								{ style: { display: "flex", flexDirection: "column", gap: T.space[3] } },
								h("textarea", {
									rows: 3,
									maxLength: 800,
									autoFocus: true,
									style: { ...inputStyle, width: "100%", boxSizing: "border-box", resize: "vertical" },
									placeholder: "输入想附带给下次到期期待点的提醒内容（最多 800 字）…",
									value: pokeText,
									onChange: (e) => setPokeText(e.target.value),
								}),
								h(
									"div",
									{ style: { ...row, justifyContent: "space-between", alignItems: "center" } },
									h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, `${pokeText.length} / 800`),
									h(
										"div",
										{ style: { ...row, gap: T.space[2] } },
										h(
											"button",
											withFocus({
												type: "button",
												className: "dmn-ghost",
												style: ghostBtn,
												onClick: () => {
													setPokeExpanded(false);
													setPokeText("");
												},
											}),
											"收起",
										),
										hb && hb.has_pending_poke
											? h(
													"button",
													withFocus({
														type: "button",
														className: "dmn-ghost",
														style: ghostBtn,
														disabled: Boolean(working),
														onClick: () => void runAction("poke", { text: "" }),
													}),
													"清除待用提示",
												)
											: null,
										h(
											"button",
											withFocus({
												type: "button",
												className: "dmn-primary",
												style: { ...primaryBtn, padding: `${T.space[2]} ${T.space[5]}`, borderRadius: T.radius.pill },
												disabled: Boolean(working) || !pokeText.trim() || Boolean(hb && hb.corrupt),
												onClick: () => {
													setPokeExpanded(false);
													void runAction("poke", { text: pokeText });
												},
											}),
											working === "poke" ? "提交中…" : "写入待用提示",
										),
									),
								),
							),
				),

				// 4. 14 天趋势（零依赖纯 SVG + 悬浮提示）
				h(
					UiCard,
					{
						title: "最近 14 天提醒记录",
						extra: h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, `共 ${history.total || 0} 次`),
					},
					history.total === 0
						? h(UiEmptyState, { message: "还没有记录" })
						: h(
								"svg",
								{
									viewBox: `0 0 ${chartW} ${chartH + 18}`,
									style: { width: "100%", height: "110px", display: "block" },
									role: "img",
									"aria-label": "最近14天提醒柱状图",
								},
								days.map((d, idx) => {
									const val = Number(d.count || 0);
									const hBar = val > 0 ? Math.max(6, Math.round((val / maxVal) * (chartH - 16))) : 2;
									const x = 10 + idx * barW + 4;
									const y = chartH - hBar;
									const label = String(d.date || "").slice(5);
									return h(
										"g",
										{ key: d.date || idx },
										h("title", null, `${d.date || ""} · ${val} 次`),
										h("rect", {
											x,
											y,
											width: Math.max(8, barW - 8),
											height: hBar,
											rx: 3,
											fill: val > 0 ? T.palette.accent : T.border.subtle,
										}),
										idx % 2 === 0
											? h(
													"text",
													{
														x: x + Math.max(8, barW - 8) / 2,
														y: chartH + 13,
														textAnchor: "middle",
														fill: T.color.textTertiary,
														style: { fontSize: T.font.xs },
													},
													label,
												)
											: null,
									);
								}),
							),
				),

				// 5. 热生效门禁参数（默认折叠）
				cfg
					? h(
							UiCard,
							{ title: "门禁参数", subtitle: "活跃时段、每日上限与回执截止", collapsible: true, defaultOpen: false },
							h(UiSwitch, {
								checked: Boolean(cfg.enabled),
								onChange: (next) => setCfg((prev) => ({ ...(prev || {}), enabled: next })),
								label: "启用心跳期待引擎",
								desc: "每分钟检查一次门禁与到期期待点，按约定时间唤醒会话",
							}),
							h(
								"div",
								{ style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: T.space[4] } },
								h(
									UiField,
									{ label: "活跃时段 (HH:MM-HH:MM)", hint: "默认 09:00-23:00" },
									h("input", {
										type: "text",
										style: inputStyle,
										value: cfg.window || "09:00-23:00",
										onChange: (e) => setCfg((prev) => ({ ...(prev || {}), window: e.target.value })),
									}),
								),
								h(
									UiField,
									{ label: "每日提醒上限 (次)", hint: "默认 3 次" },
									h("input", {
										type: "number",
										min: 1,
										max: 50,
										style: inputStyle,
										value: cfg.proactive_per_day ?? 3,
										onChange: (e) => setCfg((prev) => ({ ...(prev || {}), proactive_per_day: Number(e.target.value) })),
									}),
								),
								h(
									UiField,
									{ label: "默认有效期 (分钟)", hint: "默认 1440 分钟" },
									h("input", {
										type: "number",
										min: 5,
										max: 10080,
										style: inputStyle,
										value: cfg.expect_default_ttl_minutes ?? 1440,
										onChange: (e) => setCfg((prev) => ({ ...(prev || {}), expect_default_ttl_minutes: Number(e.target.value) })),
									}),
								),
								h(
									UiField,
									{ label: "回执核对截止 (分钟)", hint: "默认 10 分钟" },
									h("input", {
										type: "number",
										min: 1,
										max: 120,
										style: inputStyle,
										value: cfg.receipt_deadline_minutes ?? 10,
										onChange: (e) => setCfg((prev) => ({ ...(prev || {}), receipt_deadline_minutes: Number(e.target.value) })),
									}),
								),
								h(
									UiField,
									{ label: "活跃冷却 (分钟)", hint: "刚发过消息后暂停唤醒，默认 15" },
									h("input", {
										type: "number",
										min: 0,
										max: 240,
										style: inputStyle,
										value: cfg.cooldown_minutes ?? 15,
										onChange: (e) => setCfg((prev) => ({ ...(prev || {}), cooldown_minutes: Number(e.target.value) })),
									}),
								),
							),
						)
					: null,

				// 6. 允许唤醒的会话白名单（默认折叠）
				cfg
					? (() => {
							const avail = Array.isArray(hb && hb.available_sessions) ? hb.available_sessions : [];
							const allowed = Array.isArray(cfg.allowed_sessions) ? cfg.allowed_sessions : [];
							const toggleSession = (sid) => {
								setCfg((prev) => {
									const cur = Array.isArray(prev && prev.allowed_sessions) ? prev.allowed_sessions : [];
									const exists = cur.includes(sid);
									const next = exists ? cur.filter((x) => x !== sid) : [...cur, sid];
									return { ...(prev || {}), allowed_sessions: next };
								});
							};
							return h(
								UiCard,
								{
									title: `允许唤醒的会话（${allowed.length === 0 ? "全部" : `已选 ${allowed.length} 个`}）`,
									subtitle: "留空表示允许全部会话；勾选后仅唤醒列表内的会话",
									collapsible: true,
									defaultOpen: false,
									extra: allowed.length > 0
										? h(
												"button",
												withFocus({
													type: "button",
													className: "dmn-ghost",
													style: { ...ghostBtn, padding: `${T.space[1]} ${T.space[3]}` },
													onClick: () => setCfg((prev) => ({ ...(prev || {}), allowed_sessions: [] })),
												}),
												"清空限制",
											)
										: null,
								},
								avail.length === 0
									? h(UiEmptyState, { message: "暂无已绑定的通道会话（留空即允许全部）" })
									: h(
											"div",
											{ style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
											avail.map((s) => {
												const checked = allowed.includes(s.id);
												return h(
													"label",
													{
														key: s.id,
														style: {
															display: "flex",
															alignItems: "center",
															justifyContent: "space-between",
															gap: T.space[3],
															padding: `${T.space[2]} ${T.space[4]}`,
															borderRadius: T.radius.md,
															background: T.color.bgLayer1,
															border: `1px solid ${checked ? T.palette.accent : T.border.subtle}`,
															cursor: "pointer",
														},
													},
													h(
														"span",
														{ style: { display: "flex", alignItems: "center", gap: T.space[3], minWidth: 0 } },
														h("input", {
															type: "checkbox",
															checked,
															onChange: () => toggleSession(s.id),
														}),
														h(
															"span",
															{
																style: {
																	fontSize: T.font.sm,
																	color: T.color.text,
																	overflow: "hidden",
																	textOverflow: "ellipsis",
																	whiteSpace: "nowrap",
																},
															},
															s.title || s.id,
														),
													),
													h(
														"span",
														{ style: { fontSize: T.font.xs, color: T.color.textTertiary, flexShrink: 0 } },
														s.platform || "会话",
													),
												);
											}),
										),
							);
						})()
					: null,
				h(SaveBar, {
					count: dirtyCfgCount,
					saving: working === "save_config",
					saveLabel: "保存门禁配置",
					onDiscard: () => setCfg(savedCfg),
					onSave: () => void runAction("save_config", { config: cfg }),
				}),
			);
		}

		function GatewayView() {
			const [gw, setGw] = react.useState(null);
			const [activePlatform, setActivePlatform] = react.useState(() => {
				if (_pendingConnectTarget && _pendingConnectTarget.platform) return _pendingConnectTarget.platform;
				return "weixin";
			});

			react.useEffect(() => {
				if (_pendingConnectTarget) {
					if (_pendingConnectTarget.platform) setActivePlatform(_pendingConnectTarget.platform);
					_pendingConnectTarget = null;
				}
				const onJump = (target) => {
					if (!target) return;
					if (target.platform) setActivePlatform(target.platform);
					_pendingConnectTarget = null;
				};
				_navListeners.add(onJump);
				return () => _navListeners.delete(onJump);
			}, []);
			const [tgPatch, setTgDraft] = react.useState({});
			const [extraDrafts, setExtraDrafts] = react.useState({});
			const [edits, setEdits] = react.useState({});
			const savedSnapshot = gw?.config;
			const form = savedSnapshot && { ...savedSnapshot, ...edits };
			const requestSeq = react.useRef(0);
			const [loading, setLoading] = react.useState(true);
			const [working, setWorking] = react.useState("");
			const [err, setErr] = react.useState("");

			const syncFromPayload = react.useCallback((payload) => {
				if (!payload) return;
				setGw(payload);
				if (payload.config) setEdits((prev) => Object.fromEntries(
					Object.entries(prev).filter(([key, val]) => payload.config[key] !== val),
				));
			}, []);

			const load = react.useCallback(
				async () => {
					const seq = ++requestSeq.current;
					try {
						const data = await fetchJson(API.gateway);
						if (seq !== requestSeq.current) return;
						if (!data || data.ok === false) {
							setErr((data && data.error) || "网关服务不可用");
						} else {
							syncFromPayload(data.gateway);
							setErr("");
						}
					} catch (e) {
						if (seq === requestSeq.current) setErr(e?.message || String(e));
					} finally {
						setLoading(false);
					}
				},
				[syncFromPayload],
			);

			react.useEffect(() => {
				void load(false);
			}, [load]);

			const wx = (gw && gw.weixin) || { status: "unpaired", statusMessage: "未连接", connected: false, qrUrl: "", qrSvg: null };
			const anyQrWaiting =
				wx.status === "qr_waiting" ||
				Boolean(gw && Array.isArray(gw.platforms) && gw.platforms.some((p) => p && (p.status === "qr_waiting" || p.qrStatus === "qr_waiting")));

			// 等待任意平台扫码期间每 2.5 秒自动轮询登录状态
			react.useEffect(() => {
				if (!anyQrWaiting || working) return undefined;
				const t = setInterval(() => void load(true), 2500);
				return () => clearInterval(t);
			}, [anyQrWaiting, load, working]);

			const dirtyKeys = Object.keys(edits);
			const dirtyCount = dirtyKeys.length;

			const updateField = (key, val) => {
				if (working === "save_config") return;
				setEdits((prev) => {
					const next = { ...prev };
					if (savedSnapshot[key] === val) delete next[key];
					else next[key] = val;
					return next;
				});
			};

			const runAction = async (action, extra = {}) => {
				if (working) return;
				++requestSeq.current;
				setWorking(action);
				setErr("");
				try {
					const data = await fetchJson(API.gateway, { action, ...extra });
					if (!data || data.ok === false) {
						const e = (data && data.error) || "操作失败，请稍后重试";
						setErr(e);
						notify.error(e);
						return;
					}
					syncFromPayload(data.gateway);
					if (action === "save_config") setEdits((prev) => Object.fromEntries(
						Object.entries(prev).filter(([key, value]) => extra.config[key] !== value),
					));
					if (action === "configure_platform") {
						if (extra.platform === "telegram") setTgDraft({});
						else setExtraDrafts((prev) => ({ ...prev, [extra.platform]: {} }));
					}
					if (action === "save_config") notify.success("网关设置已保存并热生效");
					else if (action === "start_qr") {
						const pid = extra.platform || "weixin";
						if (pid === "weixin") {
							const w = data.gateway && data.gateway.weixin;
							if (w && w.status === "qr_waiting" && w.qrUrl) notify.info("已生成微信二维码，请用手机扫码确认");
							else if (w && w.lastError) notify.error(`获取微信二维码失败：${w.lastError}，请检查网络后重试`);
							else notify.error("未能获取到微信二维码，请检查本机网络后重试");
						} else {
							const list = (data.gateway && data.gateway.platforms) || [];
							const p = list.find((x) => x.id === pid);
							if (p && p.qrStatus === "qr_waiting" && p.qrUrl) notify.info(`已生成${p.label}二维码，请用手机 App 扫码授权`);
							else if (p && p.qrError) notify.error(`获取二维码失败：${p.qrError}`);
							else notify.error("未能获取到二维码，请稍后重试");
						}
					}
					else if (action === "configure_platform") notify.success("平台配置已保存");
					else if (action === "set_autostart") notify.success(data.enabled ? "已开启桌面端开机静默自启" : "已关闭桌面端开机静默自启");
					else if (action === "reconnect") notify.info("正在重连微信网关…");
					else if (action === "disconnect") notify.info("已断开微信连接");
					else if (action === "logout") notify.info("已退出微信登录");
					else if (action === "reset_session") notify.success("已开启新的对话窗口");
				} catch (e) {
					const m = (e && e.message) || String(e);
					setErr(m);
					notify.error(m);
				} finally {
					setWorking("");
				}
			};

			const cardStyle = {
				padding: `${T.space[6]} ${T.space[7]}`,
				borderRadius: T.radius.lg,
				background: T.color.bgLayer2,
				border: `1px solid ${T.border.subtle}`,
				display: "flex",
				flexDirection: "column",
				gap: T.space[5],
			};

			const inputStyle = {
				minWidth: 0, maxWidth: "100%", boxSizing: "border-box",
				font: "inherit",
				fontSize: T.font.sm,
				padding: `${T.space[2]} ${T.space[3]}`,
				borderRadius: T.radius.sm,
				border: `1px solid ${T.border.base}`,
				background: T.color.bgBase,
				color: T.color.text,
			};

			const renderSwitch = (key, label, desc) =>
				h(UiSwitch, {
					checked: key === "mirrorDesktopReplies" ? form?.[key] !== false : Boolean(form?.[key]),
					disabled: Boolean(working),
					onChange: (next) => updateField(key, next),
					label,
					desc,
				});

			const statusColor =
				wx.status === "connected"
					? T.color.success
					: wx.status === "qr_waiting"
						? T.color.warn
						: wx.status === "error"
							? T.color.danger
							: T.color.textTertiary;

			const presets = [
				{ secs: 0, label: "即时 0s" },
				{ secs: 4, label: "轻快 4s" },
				{ secs: 6, label: "微信推荐 6s" },
				{ secs: 12, label: "慢聊 12s" },
			];

			const sessions = (gw && Array.isArray(gw.sessions) ? gw.sessions : []);
			const platforms = (gw && Array.isArray(gw.platforms) && gw.platforms.length > 0)
				? gw.platforms
				: [
						{ id: "weixin", label: "微信", builtin: true, connected: wx.connected },
						{ id: "telegram", label: "Telegram", builtin: true, connected: false },
						{ id: "feishu", label: "飞书 / Lark", builtin: false, connected: false },
						{ id: "wecom", label: "企业微信", builtin: false, connected: false },
						{ id: "dingtalk", label: "钉钉", builtin: false, connected: false },
						{ id: "qq", label: "QQ 机器人", builtin: false, connected: false },
					];
			const curPlatform = platforms.find((p) => p.id === activePlatform) || { id: activePlatform, label: activePlatform };
			const tgSaved = {
				enabled: Boolean(curPlatform.enabled),
				botToken: "",
				allowedUserIds: (curPlatform.allowedUserIds || []).join(", "),
			};
			const tgDraft = { ...tgSaved, ...tgPatch };
			const extraDraft = { appId: curPlatform.appId || "", appSecret: "", ...extraDrafts[activePlatform] };
			const setExtraDraft = (update) => setExtraDrafts((prev) => ({
				...prev, [activePlatform]: update(prev[activePlatform] || {}),
			}));
			const platformHasCreds = (p) => {
				if (!p) return false;
				if (p.id === "weixin" || p.id === "telegram") return Boolean(p.hasToken);
				return Boolean(p.appId && p.hasSecret);
			};
			const curGroup = (gw && Array.isArray(gw.groups)) ? gw.groups.find((g) => g.platform === activePlatform) : null;
			const curWindows = curGroup && Array.isArray(curGroup.windows) ? curGroup.windows : [];
			const curHasCreds = platformHasCreds(curPlatform);

			return h(
				"div",
				{
					className: "dmn-fade",
					"data-dsh-gateway-view": "",
					style: { maxWidth: "820px", margin: "0 auto", display: "flex", flexDirection: "column", gap: T.space[6] },
				},
				// 顶部标题与操作
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[4] } },
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
						h("span", { style: { fontFamily: T.serif, fontSize: T.font.display, fontWeight: 600 } }, "连接"),
						h("span", { style: muted }, "按平台管理接口凭据、对话窗口与收发节奏"),
					),
					h(
						"div",
						{ style: { ...row, gap: T.space[2] } },
						h(
							"button",
							withFocus({
								type: "button",
								className: "dmn-ghost",
								style: ghostBtn,
								disabled: Boolean(working),
								onClick: () => void load(true),
							}),
							"刷新状态",
						),
						curPlatform.supportsQr || activePlatform === "weixin"
							? h(
									"button",
									withFocus({
										type: "button",
										className: "dmn-primary",
										style: { ...primaryBtn, borderRadius: T.radius.pill, padding: `${T.space[2]} ${T.space[6]}` },
										disabled: Boolean(working),
										onClick: () => void runAction("start_qr", { platform: activePlatform }),
									}),
									working === "start_qr"
										? "获取二维码…"
										: activePlatform === "weixin"
											? wx.connected ? "重新扫码" : "扫码连接微信"
											: `扫码配对${curPlatform.label}`,
								)
							: null,
					),
				),
				h(
					"div",
					{ style: { display: "grid", gridTemplateColumns: "min(34%, 164px) minmax(0, 1fr)", gap: T.space[6], alignItems: "start" } },
					// 左侧竖排平台栏（按真实凭据判断状态，绝不误报已配置）
					h(
						"aside",
						{
							style: {
								position: "sticky",
								top: T.space[4],
								display: "flex",
								flexDirection: "column",
								gap: T.space[1],
							},
						},
						platforms.map((p) => {
							const active = p.id === activePlatform;
							const hasCreds = platformHasCreds(p);
							const qrWaiting = p.status === "qr_waiting" || p.qrStatus === "qr_waiting";
							const tone = p.connected
								? "success"
								: qrWaiting
									? "warn"
									: hasCreds
										? "accent"
										: "muted";
							const shortStatus = p.connected
								? "在线"
								: qrWaiting
									? "扫码中"
									: hasCreds
										? "已配置"
										: "未配置";
							return h(
								"button",
								withFocus({
									key: p.id,
									type: "button",
									className: "dmn-tab",
									style: {
										display: "flex",
										alignItems: "center",
										justifyContent: "space-between",
										gap: T.space[2],
										width: "100%",
										padding: `${T.space[3]} ${T.space[4]}`,
										borderRadius: T.radius.md,
										border: `1px solid ${active ? T.mindmap.accentBorder : "transparent"}`,
										background: active ? T.palette.accentSoft : "transparent",
										color: active ? T.color.text : T.color.textSecondary,
										font: "inherit",
										fontSize: T.font.sm,
										fontWeight: active ? 600 : 400,
										cursor: "pointer",
										textAlign: "left",
									},
									onClick: () => {
										setActivePlatform(p.id);
										setErr("");
									},
								}),
								h(
									"span",
									{ style: { display: "inline-flex", alignItems: "center", gap: T.space[2], minWidth: 0 } },
									h(UiStatusDot, { tone, size: 7 }),
									h("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.label),
								),
								h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary, flexShrink: 0 } }, shortStatus),
							);
						}),
					),
					// 右侧状态优先主区（严格 1:1 对应当前选中平台）
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: T.space[5], minWidth: 0 } },
				err ? h("div", { role: "alert", style: { color: T.color.danger } }, err) : null,
				loading && !gw
					? h(UiSkeleton, { lines: 4 })
					: h(
							"div",
							{ style: { display: "flex", flexDirection: "column", gap: T.space[5] } },
							// 1. 当前所选平台的连接/凭据卡片
							activePlatform === "weixin"
								? h(
										"section",
										{ style: cardStyle },
										h(
											"div",
											{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
											h(
												"div",
												{ style: { display: "flex", alignItems: "center", gap: T.space[3] } },
												h("span", {
													style: {
														width: "9px",
														height: "9px",
														borderRadius: T.radius.pill,
														background: statusColor,
														display: "inline-block",
														flexShrink: 0,
													},
												}),
												h("strong", { style: { fontSize: T.font.md } }, wx.statusMessage || "未连接"),
												wx.allowedUserId
													? h("span", { style: { ...pillChip, fontSize: T.font.xs } }, `已绑定 ${wx.allowedUserId.slice(0, 12)}`)
													: null,
											),
											h(
												"div",
												{ style: { ...row, gap: T.space[2] } },
												wx.hasToken && !wx.connected
													? h(
															"button",
															withFocus({
																type: "button",
																style: smallBtn,
																disabled: Boolean(working),
																onClick: () => void runAction("reconnect"),
															}),
															"重连",
														)
													: null,
												wx.connected || wx.status === "qr_waiting"
													? h(ConfirmButton, {
															label: "断开",
															confirmLabel: "确认断开？",
															danger: false,
															disabled: Boolean(working),
															onConfirm: () => void runAction("disconnect"),
														})
													: null,
												wx.hasToken
													? h(ConfirmButton, {
															label: "退出登录",
															confirmLabel: "确认退出？",
															danger: true,
															disabled: Boolean(working),
															onConfirm: () => void runAction("logout"),
														})
													: null,
											),
										),
										wx.lastError ? h("div", { style: { fontSize: T.font.xs, color: T.color.danger } }, wx.lastError) : null,
										form
											? h(
													"div",
													{ style: { paddingTop: T.space[3], borderTop: `1px solid ${T.border.subtle}` } },
													renderSwitch("enabled", "微信消息通道", "开启后，手机微信可随时收发消息并同步到 DSH；关闭则暂停后台接收"),
												)
											: null,
										// 内联二维码扫码面板
										wx.status === "qr_waiting" && wx.qrUrl
											? h(
													"div",
													{
														"data-gateway-qr": "",
														style: {
															display: "flex",
															alignItems: "center",
															gap: T.space[6],
															flexWrap: "wrap",
															padding: T.space[5],
															borderRadius: T.radius.md,
															background: T.color.bgBase,
															border: `1px solid ${T.border.subtle}`,
														},
													},
													wx.qrSvg && wx.qrSvg.path
														? h(
																"svg",
																{
																	viewBox: `0 0 ${wx.qrSvg.viewSize} ${wx.qrSvg.viewSize}`,
																	role: "img",
																	"aria-label": "微信登录二维码",
																	style: {
																		width: "184px",
																		height: "184px",
																		background: T.color.qrBg,
																		borderRadius: T.radius.sm,
																		border: `1px solid ${T.border.subtle}`,
																		flexShrink: 0,
																	},
																},
																h("path", { d: wx.qrSvg.path, fill: T.color.qrFg }),
															)
														: null,
													h(
														"div",
														{ style: { flex: 1, minWidth: "200px", display: "flex", flexDirection: "column", gap: T.space[3] } },
														h("strong", { style: { fontSize: T.font.md } }, "请打开微信扫描左侧二维码"),
														h("span", { style: muted }, "扫码确认后将自动保存登录态，后续后台守护重启无需重复扫码。"),
														h(
															"span",
															{
																style: {
																	fontSize: T.font.xs,
																	color: T.color.textTertiary,
																	wordBreak: "break-all",
																	fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
																},
															},
															wx.qrUrl,
														),
													),
												)
											: null,
									)
								: activePlatform === "telegram"
									? h(
											"section",
											{ style: cardStyle },
											h(
												"div",
												{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
												h("strong", { style: { fontSize: T.font.md } }, `Telegram · ${curPlatform.statusMessage || "未配置"}`),
												h(UiSwitch, {
													label: "Telegram 消息通道",
													checked: tgDraft.enabled,
													disabled: Boolean(working),
													onChange: (enabled) => setTgDraft((prev) => ({ ...prev, enabled })),
												}),
											),
											h("span", { style: muted }, curPlatform.hint || "官方 Bot API 长轮询，无需公网 IP，共享下方滑动静默窗口与记忆引擎。"),
											h(
												"div",
												{ style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))", gap: T.space[3] } },
												h("input", {
													type: "password",
													disabled: Boolean(working), style: inputStyle,
													placeholder: curPlatform.hasToken ? "Bot Token（已配置，留空保持不变）" : "粘贴 @BotFather Bot Token…",
													value: tgDraft.botToken,
													onChange: (e) => setTgDraft((d) => ({ ...d, botToken: e.target.value })),
												}),
												h("input", {
													type: "text",
													disabled: Boolean(working), style: inputStyle,
													placeholder: "允许的用户 ID（逗号分隔，留空不限）",
													value: tgDraft.allowedUserIds,
													onChange: (e) => setTgDraft((d) => ({ ...d, allowedUserIds: e.target.value })),
												}),
											),
											h(SaveBar, {
												count: Object.keys(tgPatch).filter((key) => tgDraft[key] !== tgSaved[key]).length,
												saving: Boolean(working),
												saveLabel: tgDraft.enabled ? "保存并连接" : "保存 Telegram",
												onDiscard: () => setTgDraft({}),
												onSave: () => {
													if (tgDraft.enabled && !tgDraft.botToken.trim() && !curPlatform.hasToken) return notify.error("请填写 Bot Token");
													void runAction("configure_platform", {
														platform: "telegram",
														patch: { ...tgPatch, botToken: tgDraft.botToken.trim() || undefined },
													});
												},
											}),
											)
									: h(
											"section",
											{ style: cardStyle },
											h(
												"div",
												{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
												h("strong", { style: { fontSize: T.font.md } }, `${curPlatform.label} · ${curPlatform.statusMessage || "未配置"}`),
												h(
													"button",
													withFocus({
														type: "button",
														style: { ...smallBtn, borderRadius: T.radius.pill, padding: `${T.space[1]} ${T.space[5]}` },
														disabled: Boolean(working),
														onClick: () =>
															void runAction("configure_platform", {
																platform: curPlatform.id,
																patch: {
																	enabled: true,
																	appId: extraDraft.appId,
																	...(extraDraft.appSecret.trim() ? { appSecret: extraDraft.appSecret.trim() } : {}),
																},
															}),
													}),
													"保存凭据",
												),
											),
											h("span", { style: muted }, curPlatform.hint || "保留平台接入配置槽，与微信/Telegram 共享同一静默窗口与记忆引擎。"),
											curPlatform.qrError ? h("div", { style: { fontSize: T.font.xs, color: T.color.danger } }, curPlatform.qrError) : null,
											curPlatform.qrStatus === "qr_waiting" && curPlatform.qrUrl
												? h(
														"div",
														{
															"data-gateway-qr": curPlatform.id,
															style: {
																display: "flex",
																alignItems: "center",
																gap: T.space[6],
																flexWrap: "wrap",
																padding: T.space[5],
																borderRadius: T.radius.md,
																background: T.color.bgBase,
																border: `1px solid ${T.border.subtle}`,
															},
														},
														curPlatform.qrSvg && curPlatform.qrSvg.path
															? h(
																	"svg",
																	{
																		viewBox: `0 0 ${curPlatform.qrSvg.viewSize} ${curPlatform.qrSvg.viewSize}`,
																		role: "img",
																		"aria-label": `${curPlatform.label}扫码二维码`,
																		style: {
																			width: "184px",
																			height: "184px",
																			background: T.color.qrBg,
																			borderRadius: T.radius.sm,
																			border: `1px solid ${T.border.subtle}`,
																			flexShrink: 0,
																		},
																	},
																	h("path", { d: curPlatform.qrSvg.path, fill: T.color.qrFg }),
																)
															: null,
														h(
															"div",
															{ style: { flex: 1, minWidth: "200px", display: "flex", flexDirection: "column", gap: T.space[3] } },
															h("strong", { style: { fontSize: T.font.md } }, `请打开${curPlatform.label}扫描左侧二维码`),
															h("span", { style: muted }, "扫码确认后将自动拿回 App ID / Secret 并保存，无需手工去开放平台复制粘贴。"),
															h(
																"span",
																{
																	style: {
																		fontSize: T.font.xs,
																		color: T.color.textTertiary,
																		wordBreak: "break-all",
																		fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
																	},
																},
																curPlatform.qrUrl,
															),
														),
													)
												: null,
											h(
												"div",
												{ style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))", gap: T.space[3] } },
												h("input", {
													type: "text",
													style: inputStyle,
													placeholder: "App ID / Client ID / Bot ID",
													value: extraDraft.appId,
													onChange: (e) => setExtraDraft((d) => ({ ...d, appId: e.target.value })),
												}),
												h("input", {
													type: "password",
													style: inputStyle,
													placeholder: curPlatform.hasSecret ? "App Secret（已保存，留空不变）" : "App Secret",
													value: extraDraft.appSecret,
													onChange: (e) => setExtraDraft((d) => ({ ...d, appSecret: e.target.value })),
												}),
											),
										),

							// 1.5 开机自启（全局启动选项，与单平台消息节奏分离）
							gw && gw.daemon
								? h(
										"section",
										{ style: cardStyle },
										h(UiSwitch, {
											checked: Boolean(gw.daemon.enabled),
											disabled: Boolean(working) || !gw.daemon.supported,
											label: "开机静默自启 DSH 桌面端",
											desc: gw.daemon.supported
												? `Windows 登录时自动最小化启动 DeepSeek Harness 桌面端，保持微信、定时任务与全部桌面插件开机即在线（计划任务 ${gw.daemon.taskName || "DSH-Muninn-Gateway"}）`
												: gw.daemon.reason || "当前系统暂不支持计划任务开机自启",
											onChange: (next) => void runAction("set_autostart", { enabled: next }),
										}),
									)
								: null,

							// 2. 当前平台的对话窗口列表（严格 1:1 对应左侧所选平台）
							h(
								UiCard,
								{
									title: `${curPlatform.label} · 对话窗口（${curWindows.length}）`,
									extra: h(
										"button",
										withFocus({
											type: "button",
											style: smallBtn,
											disabled: Boolean(working),
											onClick: () => void runAction("create_window", { platform: activePlatform, ...(curGroup && curGroup.chatId ? { chatId: curGroup.chatId } : {}) }),
										}),
										`+ 新建${curPlatform.label}窗口`,
									),
								},
								curWindows.length > 0
									? h(
											"div",
											{ style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
											curWindows.map((s) =>
												h(
													"div",
													{
														key: s.sessionId,
														style: {
															...row,
															justifyContent: "space-between",
															gap: T.space[3],
															padding: `${T.space[3]} ${T.space[4]}`,
															borderRadius: T.radius.md,
															background: T.color.bgBase,
															border: `1px solid ${s.active ? T.mindmap.accentBorder : T.border.subtle}`,
															fontSize: T.font.xs,
														},
													},
													h(
														"div",
														{ style: { display: "flex", alignItems: "center", gap: T.space[2], minWidth: 0, flex: 1 } },
														h(UiStatusDot, { tone: s.active ? "accent" : "muted", size: 7 }),
														h("span", { style: { fontSize: T.font.sm, fontWeight: s.active ? 600 : 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, s.title || s.sessionId.slice(0, 14)),
														h("span", { style: { ...muted, flexShrink: 0 } }, `${s.messageCount || 0} 轮`),
													),
													h(
														"div",
														{ style: { ...row, gap: T.space[2], flexShrink: 0 } },
														s.active
															? h("span", { style: { ...pillChip, fontSize: T.font.xs, color: T.palette.accent, borderColor: T.mindmap.accentBorder } }, "当前接收")
															: h(
																	"button",
																	withFocus({
																		type: "button",
																		style: { ...ghostBtn, fontSize: T.font.xs, padding: `${T.space[1]} ${T.space[2]}` },
																		disabled: Boolean(working),
																		onClick: () => void runAction("switch_window", { sessionId: s.sessionId }),
																	}),
																	"设为当前",
																),
														h(
															"button",
															withFocus({
																type: "button",
																style: { ...ghostBtn, fontSize: T.font.xs, padding: `${T.space[1]} ${T.space[2]}` },
																disabled: Boolean(working),
																onClick: () => void runAction("archive_window", { sessionId: s.sessionId, archived: true }),
															}),
															"归档",
														),
														h(ConfirmButton, {
															label: "删除",
															confirmLabel: "确认删除？",
															disabled: Boolean(working),
															onConfirm: () => void runAction("delete_window", { sessionId: s.sessionId }),
														}),
													),
												),
											),
										)
									: h(UiEmptyState, {
											message: curHasCreds || curPlatform.connected
												? `暂无${curPlatform.label}对话窗口，收到消息后自动创建，也可手动新建。`
												: `尚未配置${curPlatform.label}接口，请在上方完成连接配置后再接收消息。`,
											actionLabel: curHasCreds || curPlatform.connected ? `+ 新建${curPlatform.label}窗口` : undefined,
											onAction: curHasCreds || curPlatform.connected ? () => void runAction("create_window", { platform: activePlatform }) : undefined,
										}),
							),

							// 3. 对话节奏与免打扰（仅在已接入的内置频道显示，默认折叠）
							form && (activePlatform === "weixin" || activePlatform === "telegram")
								? h(
										UiCard,
										{
											title: "对话节奏与免打扰（微信与 Telegram 共用）",
											subtitle: `当前静默 ${form.debounceSecs ?? 6}s · ${(form.sendMode || "queue") === "queue" ? "排队" : "插话"}`,
											collapsible: true,
											defaultOpen: false,
										},
										h(
											"div",
											{ style: { display: "flex", flexDirection: "column", gap: T.space[3] } },
											h(
												"div",
												{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
												h("span", { style: { fontSize: T.font.sm, color: T.color.text } }, "滑动静默窗口（秒）"),
												h(
													"div",
													{ style: { ...row, gap: T.space[2], flexWrap: "wrap" } },
													presets.map((p) => {
														const active = Number(form.debounceSecs) === p.secs;
														return h(
															"button",
															withFocus({
																key: `deb-${p.secs}`,
																type: "button",
																style: {
																	...smallBtn,
																	borderRadius: T.radius.pill,
																	fontSize: T.font.xs,
																	padding: `${T.space[1]} ${T.space[4]}`,
																	borderColor: active ? T.mindmap.accentBorder : T.border.subtle,
																	background: active ? T.palette.accentSoft : T.color.bgBase,
																	color: active ? T.palette.accent : T.color.textSecondary,
																	fontWeight: active ? 600 : 400,
																},
																onClick: () => updateField("debounceSecs", p.secs),
															}),
															p.label,
														);
													}),
													h("input", {
														type: "number",
														min: 0,
														max: 60,
														"aria-label": "自定义静默窗口秒数",
														value: form.debounceSecs ?? 6,
														style: { ...inputStyle, width: "68px" },
														onChange: (e) => updateField("debounceSecs", Math.max(0, Math.min(60, Math.round(Number(e.target.value))))),
													}),
												),
											),
											h(
												"span",
												{ style: { fontSize: T.font.xs, color: T.color.textTertiary } },
												"静默窗口内一次性收集完连续消息（文字、图片、语音）再合并发送；每发一条新消息都会自动刷新等待倒计时（末尾加 !! 立即发送，加 .. 本轮加倍等待）。",
											),
										),
										h(
											"div",
											{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3], paddingTop: T.space[2], borderTop: `1px solid ${T.border.subtle}` } },
											h(
												"div",
												{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
												h("span", { style: { fontSize: T.font.sm, color: T.color.text } }, "生成中收到新消息时"),
												h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, "选择排队等当前回复完成，或直接插话并入当前推理"),
											),
											h(UiSegmented, {
												options: [
													{ id: "queue", label: "排队等待" },
													{ id: "steer", label: "插话打断" },
												],
												value: form.sendMode || "queue",
												onChange: (mode) => updateField("sendMode", mode),
											}),
										),
										renderSwitch("segmentReply", "分段消息回复", "按段落将长回复拆成 1–3 条消息依次发出，便于移动端阅读（主动推送不拆段以省额度）"),
										activePlatform === "weixin"
											? renderSwitch("mirrorDesktopReplies", "桌面端对话同步推微信", "关闭后，你在电脑端发的对话不再消耗微信回复额度（手机微信消息、定时晚报与主动汇报仍正常推送）")
											: null,
										activePlatform === "weixin" && wx && wx.pendingOutboxCount > 0
											? h(
													"div",
													{
														style: {
															fontSize: T.font.xs,
															color: T.palette.accent,
															padding: `${T.space[2]} ${T.space[3]}`,
															borderRadius: T.radius.sm,
															background: T.palette.accentSoft,
														},
													},
													`待补发队列：${wx.pendingOutboxCount} 条消息/附件等待送达（手机微信发任意消息刷新会话窗口后将自动补发）`,
												)
											: null,
										renderSwitch("quietHoursEnabled", "夜间免打扰时段", "在设定时段内静默，减少夜间打扰"),
										form.quietHoursEnabled
											? h(
													"div",
													{ style: { ...row, gap: T.space[3], flexWrap: "wrap" } },
													h("input", {
														type: "text",
														"aria-label": "免打扰开始时间",
														value: form.quietStart || "23:30",
														style: { ...inputStyle, width: "86px" },
														onChange: (e) => updateField("quietStart", e.target.value),
													}),
													h("span", { style: muted }, "至"),
													h("input", {
														type: "text",
														"aria-label": "免打扰结束时间",
														value: form.quietEnd || "08:00",
														style: { ...inputStyle, width: "86px" },
														onChange: (e) => updateField("quietEnd", e.target.value),
													}),
													h(
														"select",
														withFocus({
															value: form.quietMode || "mute-proactive",
															style: inputStyle,
															onChange: (e) => updateField("quietMode", e.target.value),
														}),
														h("option", { value: "mute-proactive" }, "仅禁定时提醒（你发消息仍回）"),
														h("option", { value: "mute-all" }, "完全静默（只收不回）"),
													),
												)
											: null,
									)
								: null,

							// 4. 快捷指令速查（仅内置频道显示，默认折叠）
							activePlatform === "weixin" || activePlatform === "telegram"
								? h(
										UiCard,
										{ title: "快捷指令速查", subtitle: "在聊天窗口直接发送", collapsible: true, defaultOpen: false },
										h(
											"div",
											{ style: { display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", gap: `${T.space[2]} ${T.space[5]}`, fontSize: T.font.xs } },
											[
												["/debounce 8", "调整滑动静默窗口秒数"],
												["/remember 内容 7d", "写入带有效期的记忆条目"],
												["/ruminate", "立即执行一次记忆整理"],
												["/quiet on | off", "临时开关免打扰"],
												["/new · /stop · /status", "新建会话 · 停止生成 · 查看状态"],
											].flatMap(([cmd, desc]) => [
												h("code", { key: `${cmd}-k`, style: { color: T.palette.accent, fontWeight: 600 } }, cmd),
												h("span", { key: `${cmd}-v`, style: { color: T.color.textSecondary } }, desc),
											]),
										),
									)
								: null,
						),
				// 吸底未保存提示条
				h(SaveBar, {
					count: dirtyCount,
					saving: Boolean(working),
					saveLabel: "保存配置",
					dataAttr: "data-gateway-sticky-bar",
					onDiscard: () => setEdits({}),
					onSave: () => {
						if (["quietStart", "quietEnd"].some((key) => dirtyKeys.includes(key) && !/^([01]\d|2[0-3]):[0-5]\d$/.test(form[key]))) {
							return notify.error("请按 HH:MM 格式填写免打扰时间");
						}
						void runAction("save_config", { config: edits });
					},
				}),
							),
					),
			);
		}

		/* -------------------- Claude Settings: Memory Engine Console -------------------- */

		function EngineConsoleSection({ engine, lastRecall, onRefreshed }) {
			const [info, setInfo] = react.useState(null);
			const [expanded, setExpanded] = react.useState(false);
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
						const e = res.error || "操作失败，请稍后重试";
						setErrMsg(e);
						notify.error(e);
						return;
					}
					if (action === "reindex") {
						const text = `已重建 ${res.factsIndexed ?? 0} 条语义向量与 ${res.graphLinks ?? 0} 条实体图谱关联`;
						setFeedback(text);
						notify.success(text);
					} else if (action === "reflect") {
						const list = Array.isArray(res.insights) ? res.insights : [];
						setInsights(list);
						const text = list.length
							? `反思完成：提炼 ${list.length} 条洞察，可直接采纳或丢弃`
							: "当前暂无可提炼的新洞察";
						setFeedback(text);
						notify.info(text);
					} else if (action === "ruminate_run") {
						const s = res.summary || {};
						const archived = Array.isArray(s.expired_archived) ? s.expired_archived.length : 0;
						const staged = (Array.isArray(s.expired_staged) ? s.expired_staged.length : 0) + (Array.isArray(s.duplicates_staged) ? s.duplicates_staged.length : 0);
						const ins = Number(s.insights_enqueued) || 0;
						const text = `记忆整理完成：归档过期 ${archived} 条 · 待确认提案 ${staged} 条 · 新洞察 ${ins} 条`;
						setFeedback(text);
						notify.success(text);
					} else if (action === "ruminate_cancel") {
						setFeedback("已取消当前整理任务");
						notify.info("已取消当前整理任务");
					} else if (action === "split_dedup") {
						const s = res.summary || {};
						const text = s.proposals_staged > 0
							? `已生成 ${s.proposals_staged} 条拆分/去重提案（拆分 ${s.entries_split || 0} 条长记忆 · 剔除 ${s.soul_duplicates_filtered || 0} 条 SOUL 重复），请在右上角「活动中心 → 待确认」一键批准`
							: "当前没有需要拆分或与 SOUL 重复的长记忆";
						setFeedback(text);
						notify.success(text);
					} else if (action === "save") {
						setFeedback("引擎配置已保存并热生效");
						notify.success("引擎配置已保存并热生效");
						setForm((prev) => ({ ...prev, embeddingApiKey: "", auxApiKey: "" }));
					}
					await loadEngine();
					onRefreshed?.();
				} catch (e) {
					const m = (e && e.message) || String(e);
					setErrMsg(m);
					notify.error(m);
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

			const lastRunShort = info && info.ruminate && info.ruminate.lastRunAt
				? String(info.ruminate.lastRunAt).slice(11, 16)
				: "";

			return h(
				"section",
				{
					style: {
						padding: expanded ? `${T.space[5]} ${T.space[6]}` : `${T.space[3]} ${T.space[5]}`,
						borderRadius: T.radius.lg,
						background: T.color.bgLayer2,
						border: `1px solid ${T.border.subtle}`,
						display: "flex",
						flexDirection: "column",
						gap: expanded || insights.length > 0 ? T.space[4] : T.space[0],
					},
				},
				// 单行状态条（默认收起，点击展开详细统计与外部模型配置）
				h(
					"div",
					{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
					h(
						"button",
						withFocus({
							type: "button",
							"aria-expanded": expanded,
							style: {
								border: "none",
								background: "transparent",
								padding: 0,
								cursor: "pointer",
								font: "inherit",
								display: "inline-flex",
								alignItems: "center",
								flexWrap: "wrap",
								gap: T.space[3],
								color: T.color.text,
								textAlign: "left",
							},
							onClick: () => setExpanded((v) => !v),
						}),
						h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, expanded ? "▾" : "▸"),
						h("strong", { style: { fontSize: T.font.sm, fontWeight: 600 } }, "记忆引擎"),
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
						h(
							"span",
							{ style: { fontSize: T.font.xs, color: T.color.textTertiary } },
							`事实 ${stats.facts ?? 0} · 会话 ${stats.sessions ?? 0}${lastRunShort ? ` · 上次整理 ${lastRunShort}` : ""}`,
						),
					),
					h(
						"div",
						{ style: { display: "inline-flex", alignItems: "center", gap: T.space[2], flexWrap: "wrap" } },
						h(
							"button",
							withFocus({
								type: "button",
								className: "dmn-ghost",
								style: ghostBtn,
								disabled: Boolean(working),
								title: "重新为全库记忆建立本地 HRR-256 / 外部语义向量与 FTS5 索引",
								onClick: () => void runAction("reindex"),
							}),
							working === "reindex" ? "重建中…" : "重建索引",
						),
					),
				),

				// 展开态：完整指标 + 召回明细 + 外部模型配置
				expanded
					? h(
							"div",
							{
								style: {
									display: "flex",
									flexWrap: "wrap",
									gap: T.space[5],
									padding: `${T.space[3]} ${T.space[4]}`,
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
							info && info.ruminate && info.ruminate.lastRunAt
								? h(
										"span",
										{ style: { color: T.color.textTertiary } },
										`上次整理 ${String(info.ruminate.lastRunAt).slice(0, 16).replace("T", " ")}`,
									)
								: null,
						)
					: null,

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

				// 本轮 Auto-Prefetch 召回明细（展开后展示）
				expanded && recall && Array.isArray(recall.items) && recall.items.length > 0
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

				// 折叠式外部 Embedding / L2 辅助模型配置（展开后展示）
				expanded
					? h(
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
						)
					: null,
			);
		}

		/* -------------------- Schedules View (第 8 主视图：零模型定时脚本) -------------------- */

		function formatTime(iso) {
			if (!iso) return "—";
			try {
				const d = new Date(iso);
				if (Number.isNaN(d.getTime())) return String(iso);
				const pad = (n) => String(n).padStart(2, "0");
				return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
			} catch {
				return String(iso);
			}
		}

		const WEEKDAY_LABELS = ["日", "一", "二", "三", "四", "五", "六"];
		const TRIGGER_LABELS = { manual: "手动", schedule: "计划", catchup: "补跑", retry: "重试" };

		function formatScheduleTrigger(trigger) {
			if (!trigger || typeof trigger !== "object") return "未配置";
			if (trigger.kind === "daily") return `每天 ${trigger.time || "00:00"}`;
			if (trigger.kind === "weekly") {
				const days = Array.isArray(trigger.days) ? [...trigger.days].sort((a, b) => a - b) : [];
				const key = days.join(",");
				let dayLabel = "";
				if (key === "1,2,3,4,5") dayLabel = "工作日";
				else if (key === "0,6") dayLabel = "周末";
				else if (days.length === 7) dayLabel = "每天";
				else dayLabel = `每周${days.map((d) => WEEKDAY_LABELS[d] || "").join("、")}`;
				return `${dayLabel} ${trigger.time || "00:00"}`;
			}
			if (trigger.kind === "interval") return `每 ${trigger.minutes || 1} 分钟`;
			if (trigger.kind === "once") return `单次 ${formatTime(trigger.at)}`;
			return "未知触发";
		}

		function toLocalDateTimeInput(iso) {
			const d = iso ? new Date(iso) : new Date(Date.now() + 60 * 60 * 1000);
			if (Number.isNaN(d.getTime())) return "";
			const pad = (n) => String(n).padStart(2, "0");
			return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
		}

		function formatScheduleNextRun(iso, enabled = true, nowMs = Date.now()) {
			if (!enabled) return "已停用";
			if (!iso) return "--";
			const ts = Date.parse(iso);
			if (!Number.isFinite(ts)) return "--";
			const d = new Date(ts);
			const now = new Date(nowMs);
			const pad = (n) => String(n).padStart(2, "0");
			const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
			const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
			if (sameDay) return `今天 ${hm}`;
			const tmr = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
			const isTomorrow = d.getFullYear() === tmr.getFullYear() && d.getMonth() === tmr.getMonth() && d.getDate() === tmr.getDate();
			if (isTomorrow) return `明天 ${hm}`;
			return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`;
		}

		function scheduleStatusMeta(job) {
			if (job && job.running) return { label: "运行中", tone: "accent" };
			if (job && job.queued) return { label: "排队中", tone: "warn" };
			if (job && job.retrying) return { label: `待重试 (${job.retrying.attempt})`, tone: "warn" };
			const st = job && job.lastRun ? job.lastRun.status : "";
			if (st === "success") return { label: "上次成功", tone: "success" };
			if (st === "timeout") return { label: "上次超时", tone: "warn" };
			if (st === "failed") return { label: "上次失败", tone: "danger" };
			if (st === "interrupted") return { label: "已停止", tone: "warn" };
			if (st === "skipped") return { label: "上次跳过", tone: "muted" };
			return { label: "空闲", tone: "muted" };
		}

		function formatDurationMs(startIso, endIso) {
			const s = Date.parse(startIso || "");
			const e = Date.parse(endIso || "");
			if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return "--";
			const sec = (e - s) / 1000;
			if (sec < 60) return `${sec.toFixed(sec < 10 ? 1 : 0)}s`;
			const m = Math.floor(sec / 60);
			const rem = Math.round(sec % 60);
			return `${m}m ${rem}s`;
		}

		function summarizeStepCommand(step) {
			if (!step || !step.command) return "未配置命令";
			const baseCmd = String(step.command).split(/[\\/]/).pop() || step.command;
			const args = Array.isArray(step.args) ? step.args : [];
			const scriptArg = [...args].reverse().find((a) => /\.(py|js|mjs|cjs|ps1|bat|cmd|exe|sh)$/i.test(a));
			if (scriptArg) {
				const scriptName = String(scriptArg).split(/[\\/]/).pop();
				return `${baseCmd} → ${scriptName}`;
			}
			const preview = args.length ? ` ${args.slice(0, 2).join(" ")}${args.length > 2 ? " …" : ""}` : "";
			return `${baseCmd}${preview}`;
		}

		function formatTimeoutLabel(secs) {
			const n = Number(secs) || 0;
			if (n <= 0) return "--";
			if (n < 60) return `${n} 秒`;
			if (n % 60 === 0) return `${n / 60} 分钟`;
			return `${Math.floor(n / 60)} 分 ${n % 60} 秒`;
		}

		function detectScriptKindHint(filePath) {
			const clean = String(filePath || "").trim().replace(/^["']|["']$/g, "");
			if (!clean) return "支持 Python、Node.js、PowerShell、批处理和可执行文件";
			const low = clean.toLowerCase();
			if (low.endsWith(".py")) return "Python · UTF-8";
			if (low.endsWith(".js") || low.endsWith(".mjs") || low.endsWith(".cjs")) return "Node.js";
			if (low.endsWith(".ps1")) return "PowerShell · 执行策略 Bypass";
			if (low.endsWith(".bat") || low.endsWith(".cmd")) return "批处理 · cmd";
			return "直接运行此文件";
		}

		const draftFromJob = (job) => {
			const steps = Array.isArray(job.steps) ? job.steps : [];
			const firstTimeout = (steps[0]?.timeoutSeconds ?? 1800) / 60;
			const kind = ["daily", "weekly", "interval", "once"].includes(job.trigger?.kind) ? job.trigger.kind : "daily";
			return {
				isNew: false,
				id: job.id || "",
				name: job.name || "",
				enabled: job.enabled !== false,
				scriptPath: "",
				timeoutMinutes: String(Number(firstTimeout.toFixed(3))),
				triggerKind: kind,
				dailyTime: (job.trigger && job.trigger.time) || "20:00",
				weeklyDays: Array.isArray(job.trigger?.days) && job.trigger.days.length ? [...job.trigger.days] : [0],
				intervalMinutes: String((job.trigger && job.trigger.minutes) || 60),
				onceAtLocal: toLocalDateTimeInput(job.trigger?.at || ""),
				originalAt: job.trigger?.at,
				mutexGroup: job.mutexGroup || "",
				notifyMode: job.notify?.mode || "off",
				notifyPlatform: job.notify?.platform === "telegram" ? "telegram" : "weixin",
				maxRetries: String(job.retryOnFailure?.maxRetries ?? 0),
				retryDelaySeconds: String(job.retryOnFailure?.delaySeconds ?? 120),
				missedPolicy: job.missedPolicy === "run_once" ? "run_once" : "skip",
				steps: (steps.length ? steps : [{ command: "", args: [], cwd: "", timeoutSeconds: 1800 }]).map((s) => ({
					command: s.command || "",
					originalArgs: s.args,
					argsText: Array.isArray(s.args) ? s.args.join("\n") : "",
					cwd: s.cwd || "",
					timeoutSeconds: String(s.timeoutSeconds ?? 1800),
				})),
			};
		};
		function schedulePayload(d) {
			let trigger;
			if (d.triggerKind === "interval") {
				trigger = { kind: "interval", minutes: Number(d.intervalMinutes) };
			} else if (d.triggerKind === "weekly") {
				trigger = { kind: "weekly", days: Array.isArray(d.weeklyDays) ? d.weeklyDays : [], time: d.dailyTime };
			} else if (d.triggerKind === "once") {
				const parsed = d.onceAtLocal ? new Date(d.onceAtLocal) : null;
				if (!parsed || Number.isNaN(parsed.getTime())) throw new Error("请选择有效的单次执行时间");
				const unchanged = d.originalAt && d.onceAtLocal === toLocalDateTimeInput(d.originalAt);
				trigger = { kind: "once", at: unchanged ? d.originalAt : parsed.toISOString() };
			} else {
				trigger = { kind: "daily", time: d.dailyTime };
			}
			const payload = {
				...(d.id ? { id: d.id } : {}),
				name: d.name,
				enabled: d.enabled,
				trigger,
				mutexGroup: String(d.mutexGroup || "").trim(),
				notify: {
					mode: d.notifyMode || "off",
					platform: d.notifyPlatform === "telegram" ? "telegram" : "weixin",
				},
				retryOnFailure: {
					maxRetries: Number(d.maxRetries) || 0,
					delaySeconds: Number(d.retryDelaySeconds || 120),
				},
				missedPolicy: d.missedPolicy === "run_once" ? "run_once" : "skip",
			};
			if (!d.steps.length) {
				if (!d.scriptPath.trim()) throw new Error("请选择脚本或粘贴路径");
				return { ...payload, scriptPath: d.scriptPath.trim(), timeoutSeconds: Math.round(Number(d.timeoutMinutes) * 60) };
			}
			payload.steps = d.steps.map((step) => ({
				command: step.command, cwd: step.cwd,
				args: step.originalArgs?.join("\n") === step.argsText ? step.originalArgs
					: step.argsText ? step.argsText.split(/\r?\n/) : [],
				timeoutSeconds: Number(step.timeoutSeconds),
			}));
			return payload;
		}

		function scheduleTimeout(d, value) {
			const steps = d.steps.slice();
			if (steps.length) steps[0] = { ...steps[0], timeoutSeconds: String(Math.round(Number(value) * 60)) };
			return { ...d, timeoutMinutes: value, steps };
		}

		function collapseScheduleSteps(d) {
			if (d.steps.length !== 1) return d;
			const step = d.steps[0];
			const minutes = Number(step.timeoutSeconds) / 60;
			const timeoutMinutes = Number.isFinite(minutes) ? String(Number(minutes.toFixed(3))) : "";
			const original = d.initialStep;
			const unchanged = original && ["command", "argsText", "cwd"].every((key) => original[key] === step[key]);
			return { ...d, timeoutMinutes, steps: d.isNew && unchanged ? [] : d.steps };
		}

		const runLabels = { running: "运行中", success: "成功", skipped: "已跳过", failed: "失败", interrupted: "已中断", timeout: "超时" };

		function SchedulesView({ initialData = null } = {}) {
			const [data, setData] = react.useState(initialData);
			const [loading, setLoading] = react.useState(!initialData);
			const [error, setError] = react.useState("");
			const [workingId, setWorkingId] = react.useState("");
			const [editing, setEditing] = react.useState(null);
			const [advOpen, setAdvOpen] = react.useState(false);
			const [picking, setPicking] = react.useState(false);
			const [formError, setFormError] = react.useState("");
			const [saving, setSaving] = react.useState(false);
			const [runsOpenId, setRunsOpenId] = react.useState("");
			const [runsMap, setRunsMap] = react.useState({});
			const [runsError, setRunsError] = react.useState("");
			const [expandedRunId, setExpandedRunId] = react.useState("");

			const localTz = (() => {
				try {
					return Intl.DateTimeFormat().resolvedOptions().timeZone || "本地时区";
				} catch {
					return "本地时区";
				}
			})();

			const listPending = react.useRef(false);
			const listSeq = react.useRef(0);
			const runsSeq = react.useRef(0);
			const loadList = react.useCallback(async (silent = false) => {
				const seq = ++listSeq.current;
				listPending.current = true;
				if (!silent) setLoading(true);
				try {
					const res = await fetchJson(API.schedules);
					if (seq !== listSeq.current) return;
					if (res && res.ok !== false) {
						setData(res);
						setError("");
					} else {
						setError((res && res.error) || "读取定时任务失败");
					}
				} catch (err) {
					if (seq === listSeq.current) setError((err && err.message) || String(err));
				} finally {
					if (seq === listSeq.current) {
						listPending.current = false;
						setLoading(false);
					}
				}
			}, []);

			const loadRuns = react.useCallback(async (jobId) => {
				const seq = ++runsSeq.current;
				if (!jobId) return;
				try {
					const res = await fetchJson(`${API.schedulesRuns}?id=${encodeURIComponent(jobId)}&limit=20`);
					if (seq === runsSeq.current && res && res.ok !== false && Array.isArray(res.runs)) {
						setRunsError("");
						setRunsMap((prev) => ({ ...prev, [jobId]: res.runs }));
					}
				} catch (err) {
					if (seq === runsSeq.current) setRunsError(err.message || "读取运行记录失败");
				}
			}, []);

			react.useEffect(() => {
				if (!initialData) void loadList(false);
				return () => { listSeq.current++; runsSeq.current++; };
			}, [initialData, loadList]);

			const paused = Boolean(editing || picking || saving || workingId);
			react.useEffect(() => {
				if (paused) return;
				const t = setInterval(() => {
					if (!listPending.current) void loadList(true);
				}, 4000);
				return () => clearInterval(t);
			}, [paused, loadList]);

			react.useEffect(() => {
				if (runsOpenId) void loadRuns(runsOpenId);
				return () => { runsSeq.current++; };
			}, [runsOpenId, data, loadRuns]);

			const blankDraft = () => ({
				isNew: true,
				id: "",
				name: "",
				enabled: true,
				scriptPath: "",
				timeoutMinutes: "30",
				triggerKind: "daily",
				dailyTime: "20:00",
				weeklyDays: [0],
				intervalMinutes: "60",
				onceAtLocal: toLocalDateTimeInput(""),
				mutexGroup: "",
				notifyMode: "off",
				notifyPlatform: "weixin",
				maxRetries: "0",
				retryDelaySeconds: "120",
				missedPolicy: "skip",
				steps: [],
			});

			const handlePickFile = async (expand = false) => {
				if (picking || saving) return;
				setPicking(true);
				setFormError("");
				try {
					const res = await fetchJson(API.schedulesPick, expand ? { scriptPath: editing.scriptPath } : {});
					if (!res || res.ok === false) {
						setFormError((res && res.error) || "打开文件选择框失败");
						return;
					}
					if (res.cancelled || !res.path) return;
					setEditing((d) => {
						if (!d) return d;
						const nextStep = res.step
							? {
									command: res.step.command || "",
									argsText: Array.isArray(res.step.args) ? res.step.args.join("\n") : "",
									cwd: res.step.cwd || "",
									timeoutSeconds: String(Math.round(Number(d.timeoutMinutes) * 60)),
								}
							: null;
						return {
							...d,
							scriptPath: res.path,
							name: d.name.trim() ? d.name : res.suggestedName || d.name,
							initialStep: expand ? nextStep : null,
							steps: expand && nextStep ? [nextStep] : d.steps,
						};
					});
					if (expand) setAdvOpen(true);
				} catch (err) {
					setFormError((err && err.message) || String(err));
				} finally {
					setPicking(false);
				}
			};

			const handleSaveForm = async () => {
				if (!editing || picking || saving) return;
				setFormError("");
				setSaving(true);
				try {
					const payload = schedulePayload(editing);
					const res = await fetchJson(API.schedulesSave, { job: payload });
					if (!res || res.ok === false) {
						setFormError((res && res.error) || "保存失败");
						return;
					}
					notify.success(editing.id ? `已保存「${res.job.name}」` : `已创建任务「${res.job.name}」`);
					setEditing(null);
					setAdvOpen(false);
					await loadList(true);
				} catch (err) {
					setFormError((err && err.message) || String(err));
				} finally {
					setSaving(false);
				}
			};

			const handleToggle = async (job, nextEnabled) => {
				setWorkingId(job.id);
				try {
					await fetchJson(API.schedulesSave, {
						job: { id: job.id, enabled: nextEnabled },
					});
					notify.success(nextEnabled ? `已启用「${job.name}」` : `已停用「${job.name}」`);
					await loadList(true);
				} catch (err) {
					notify.error((err && err.message) || String(err));
				} finally {
					setWorkingId("");
				}
			};

			const handleRunNow = async (job) => {
				setWorkingId(job.id);
				try {
					const res = await fetchJson(API.schedulesRun, { id: job.id });
					notify.success(res && res.queued ? `「${job.name}」已加入互斥队列等待` : `已启动「${job.name}」`);
					setRunsError("");
					setExpandedRunId("");
					setRunsOpenId(job.id);
					await loadList(true);
				} catch (err) {
					notify.error((err && err.message) || String(err));
				} finally {
					setWorkingId("");
				}
			};

			const handleStopRun = async (job) => {
				setWorkingId(job.id);
				try {
					const res = await fetchJson(API.schedulesStop, { id: job.id });
					const label = res && res.action === "dequeued"
						? `已取消排队「${job.name}」`
						: res && res.action === "retry_cancelled"
							? `已取消重试「${job.name}」`
							: `已请求停止「${job.name}」`;
					notify.success(label);
					await loadList(true);
				} catch (err) {
					notify.error((err && err.message) || String(err));
				} finally {
					setWorkingId("");
				}
			};

			const handleDelete = async (job) => {
				setWorkingId(job.id);
				try {
					await fetchJson(API.schedulesDelete, { id: job.id });
					if (runsOpenId === job.id) setRunsOpenId("");
					if (editing && editing.id === job.id) setEditing(null);
					notify.success(`已删除任务「${job.name}」`);
					await loadList(true);
				} catch (err) {
					notify.error((err && err.message) || String(err));
				} finally {
					setWorkingId("");
				}
			};

			const cardBox = {
				padding: `${T.space[5]} ${T.space[6]}`,
				borderRadius: T.radius.lg,
				background: T.color.bgLayer2,
				border: `${T.schedule.line} solid ${T.border.subtle}`,
				display: "flex",
				flexDirection: "column",
				gap: T.space[4],
			};
			const fieldInput = {
				font: "inherit",
				fontSize: T.font.sm,
				padding: `${T.space[2]} ${T.space[4]}`,
				borderRadius: T.radius.md,
				border: `${T.schedule.line} solid ${T.border.base}`,
				background: T.color.bgBase,
				color: T.color.text,
				minWidth: 0,
				boxSizing: "border-box",
				width: "100%",
			};
			const fieldLabel = {
				fontSize: T.font.xs,
				color: T.color.textSecondary,
				fontWeight: 500,
			};
			const monoBox = {
				margin: T.space[0],
				padding: `${T.space[3]} ${T.space[4]}`,
				borderRadius: T.radius.md,
				background: T.color.bgBase,
				border: `${T.schedule.line} solid ${T.border.subtle}`,
				fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
				fontSize: T.font.xs,
				lineHeight: T.line.base,
				whiteSpace: "pre-wrap",
				wordBreak: "break-word",
				maxHeight: T.schedule.logHeight,
				overflowY: "auto",
				color: T.color.text,
			};

			const renderEditorBody = () => {
				if (!editing) return null;
				return h(
					"fieldset",
					{ disabled: saving || picking, style: { minWidth: 0, padding: 0, margin: 0, border: 0, display: "flex", flexDirection: "column", gap: T.space[4], paddingTop: editing.isNew ? 0 : T.space[3], borderTop: editing.isNew ? "none" : `${T.schedule.line} solid ${T.border.subtle}` } },
					formError
						? h(
								"div",
								{
									style: {
										padding: `${T.space[2]} ${T.space[4]}`,
										borderRadius: T.radius.md,
										background: T.color.bgBase,
										border: `${T.schedule.line} solid ${T.border.subtle}`,
										borderLeft: `${T.schedule.stripe} solid ${T.color.danger}`,
										fontSize: T.font.xs,
										color: T.color.danger,
									},
								},
								formError,
							)
						: null,
					// 展开为步骤后，以步骤为准。
					!editing.steps.length
						? h(
								"div",
								{ style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
								h("span", { style: fieldLabel }, "脚本或程序"),
								h(
									"div",
									{ style: { ...row, gap: T.space[2] } },
									h("input", {
										type: "text",
										placeholder: "粘贴文件路径",
										value: editing.scriptPath, disabled: picking,
										style: { ...fieldInput, flex: 1 },
										onChange: (e) => setEditing((d) => ({ ...d, scriptPath: e.target.value })),
									}),
									h(
										"button",
										withFocus({
											type: "button",
											style: smallBtn,
											disabled: picking,
											onClick: () => void handlePickFile(),
										}),
										picking ? "选择中…" : "浏览文件…",
									),
								),
								h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, detectScriptKindHint(editing.scriptPath)),
							)
						: null,
					// 核心字段：任务名称 + 触发方式
					h(
						"div",
						{ style: { display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${T.schedule.fieldMin}), 1fr))`, gap: T.space[4], alignItems: "end" } },
						h(
							"label",
							{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
							h("span", { style: fieldLabel }, "任务名称"),
							h("input", {
								type: "text",
								placeholder: "例如，每晚备份",
								value: editing.name,
								style: fieldInput,
								onChange: (e) => setEditing((d) => ({ ...d, name: e.target.value })),
							}),
						),
						h(UiSegmented, {
							options: [
								{ id: "daily", label: "每天" },
								{ id: "weekly", label: "每周" },
								{ id: "interval", label: "间隔" },
								{ id: "once", label: "单次" },
							],
							value: editing.triggerKind,
							onChange: (v) => setEditing((d) => ({ ...d, triggerKind: v })),
						}),
					),
					// 每周星期多选
					editing.triggerKind === "weekly"
						? h(
								"div",
								{ style: { ...row, gap: T.space[2], flexWrap: "wrap" } },
								h("span", { style: fieldLabel }, "执行日"),
								[1, 2, 3, 4, 5, 6, 0].map((dayNum) => {
									const active = Array.isArray(editing.weeklyDays) && editing.weeklyDays.includes(dayNum);
									return h(
										"button",
										withFocus({
											key: `wk-${dayNum}`,
											type: "button",
											style: {
												...pillChip,
												cursor: "pointer",
												borderColor: active ? T.palette.accent : T.border.base,
												background: active ? T.palette.accentSoft : T.color.bgBase,
												color: active ? T.palette.accent : T.color.textSecondary,
												fontWeight: active ? 600 : 400,
											},
											onClick: () =>
												setEditing((d) => {
													const prev = Array.isArray(d.weeklyDays) ? d.weeklyDays : [];
													const next = prev.includes(dayNum)
														? (prev.length > 1 ? prev.filter((x) => x !== dayNum) : prev)
														: [...prev, dayNum].sort((a, b) => a - b);
													return { ...d, weeklyDays: next };
												}),
										}),
										`周${WEEKDAY_LABELS[dayNum]}`,
									);
								}),
							)
						: null,
					// 执行时间 + 超时（分钟）
					h(
						"div",
						{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
						editing.triggerKind === "daily" || editing.triggerKind === "weekly"
							? h(
									"div",
									{ style: { ...row, gap: T.space[3], flexWrap: "wrap" } },
									h("span", { style: fieldLabel }, "执行时间"),
									h("input", {
										type: "time",
										value: editing.dailyTime,
										style: { ...fieldInput, width: T.schedule.time },
										onChange: (e) => setEditing((d) => ({ ...d, dailyTime: e.target.value })),
									}),
									h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, localTz),
								)
							: editing.triggerKind === "once"
								? h(
										"div",
										{ style: { ...row, gap: T.space[3], flexWrap: "wrap" } },
										h("span", { style: fieldLabel }, "执行时间"),
										h("input", {
											type: "datetime-local",
											value: editing.onceAtLocal,
											style: { ...fieldInput, width: T.schedule.dateTime },
											onChange: (e) => setEditing((d) => ({ ...d, onceAtLocal: e.target.value })),
										}),
										h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, "跑完自动停用"),
									)
								: h(
										"div",
										{ style: { ...row, gap: T.space[3], flexWrap: "wrap" } },
										h("span", { style: fieldLabel }, "每隔"),
										h("input", {
											type: "number",
											min: 1,
											max: 10080,
											value: editing.intervalMinutes,
											style: { ...fieldInput, width: T.schedule.interval },
											onChange: (e) => setEditing((d) => ({ ...d, intervalMinutes: e.target.value })),
										}),
										h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, "分钟执行一次"),
									),
						!advOpen && editing.steps.length <= 1
							? h(
									"div",
									{ style: { ...row, gap: T.space[2] } },
									h("span", { style: fieldLabel }, "超时"),
									h("input", {
										type: "number",
										min: 1 / 60,
										max: 1440,
										step: "any",
										value: editing.timeoutMinutes,
										style: { ...fieldInput, width: T.schedule.timeout },
										onChange: (e) => setEditing((d) => scheduleTimeout(d, e.target.value)),
									}),
									h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, "分钟"),
								)
							: null,
					),
					// 执行结果推送（零模型直推微信/Telegram）
					h(
						"div",
						{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
						h(
							"div",
							{ style: { ...row, gap: T.space[3], flexWrap: "wrap" } },
							h("span", { style: fieldLabel }, "结果通知"),
							h(UiSegmented, {
								options: [
									{ id: "off", label: "关闭" },
									{ id: "on_failure", label: "仅失败" },
									{ id: "always", label: "每次推送" },
								],
								value: editing.notifyMode,
								onChange: (v) => setEditing((d) => ({ ...d, notifyMode: v })),
							}),
						),
						editing.notifyMode !== "off"
							? h(UiSegmented, {
									options: [
										{ id: "weixin", label: "微信" },
										{ id: "telegram", label: "Telegram" },
									],
									value: editing.notifyPlatform,
									onChange: (v) => setEditing((d) => ({ ...d, notifyPlatform: v })),
								})
							: null,
					),
					// 折叠按钮：专家模式默认收起
					h(
						"div",
						{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[2] } },
						h(
							"button",
							withFocus({
								type: "button",
								style: { ...ghostBtn, fontSize: T.font.xs, color: T.color.textTertiary, paddingLeft: 0 }, disabled: picking, "aria-expanded": advOpen,
								onClick: () => {
									if (!advOpen && editing.steps.length === 0) {
										if (editing.scriptPath.trim()) return void handlePickFile(true);
										const initialStep = { command: "", argsText: "", cwd: "", timeoutSeconds: String(Math.round(Number(editing.timeoutMinutes) * 60)) };
										setEditing((d) => ({ ...d, initialStep, steps: [initialStep] }));
									} else if (advOpen) {
										setEditing(collapseScheduleSteps);
									}
									setAdvOpen((v) => !v);
								},
							}),
							advOpen ? "▾ 收起更多选项" : editing.steps.length ? `▸ 更多选项 · 互斥 / 重试 / 步骤（${editing.steps.length}）` : "▸ 更多选项 · 互斥 / 重试 / 步骤",
						),
						h(
							"div",
							{ style: { ...row, gap: T.space[2] } },
							h("button", withFocus({ type: "button", style: ghostBtn, disabled: picking || saving, onClick: () => { setEditing(null); setAdvOpen(false); } }), "取消"),
							h("button", withFocus({ type: "button", style: primaryBtn, disabled: saving || picking, onClick: () => void handleSaveForm() }), saving ? "保存中…" : "保存"),
						),
					),
					// 专家模式（仅主动展开才显示）
					advOpen
						? h(
								"div",
								{ style: { display: "flex", flexDirection: "column", gap: T.space[4], paddingTop: T.space[3], borderTop: `${T.schedule.line} solid ${T.border.subtle}` } },
								// 互斥组 / 错过补跑 / 失败重试
								h(
									"div",
									{ style: { display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${T.schedule.fieldMin}), 1fr))`, gap: T.space[3] } },
									h(
										"label",
										{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
										h("span", { style: fieldLabel }, "互斥组（同组任务自动排队）"),
										h("input", {
											type: "text",
											placeholder: "留空不互斥，例如 game-gui",
											value: editing.mutexGroup,
											style: { ...fieldInput, fontSize: T.font.xs },
											onChange: (e) => setEditing((d) => ({ ...d, mutexGroup: e.target.value })),
										}),
									),
									h(
										"div",
										{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
										h("span", { style: fieldLabel }, "错过计划点"),
										h(UiSegmented, {
											options: [
												{ id: "skip", label: "跳过" },
												{ id: "run_once", label: "开机补跑一次" },
											],
											value: editing.missedPolicy,
											onChange: (v) => setEditing((d) => ({ ...d, missedPolicy: v })),
										}),
									),
									h(
										"div",
										{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
										h("span", { style: fieldLabel }, "失败重试（次 / 间隔秒）"),
										h(
											"div",
											{ style: { ...row, gap: T.space[2] } },
											h("input", {
												type: "number",
												min: 0,
												max: 3,
												value: editing.maxRetries,
												style: { ...fieldInput, width: T.schedule.retries, fontSize: T.font.xs },
												onChange: (e) => setEditing((d) => ({ ...d, maxRetries: e.target.value })),
											}),
											h("input", {
												type: "number",
												min: 5,
												max: 3600,
												value: editing.retryDelaySeconds,
												disabled: Number(editing.maxRetries) <= 0,
												style: { ...fieldInput, width: T.schedule.delay, fontSize: T.font.xs },
												onChange: (e) => setEditing((d) => ({ ...d, retryDelaySeconds: e.target.value })),
											}),
										),
									),
								),
								h(
									"div",
									{ style: { ...row, justifyContent: "space-between" } },
									h("span", { style: fieldLabel }, `依次运行 · ${editing.steps.length} 步`),
									editing.steps.length < 10
										? h(
												"button",
												withFocus({
													type: "button",
													style: smallBtn,
													onClick: () =>
														setEditing((d) => ({
															...d,
															steps: [...d.steps, { command: "", argsText: "", cwd: "", timeoutSeconds: "1800" }],
														})),
												}),
												"+ 添加步骤",
											)
										: null,
								),
								editing.steps.map((st, idx) =>
									h(
										"div",
										{
											key: `step-${idx}`,
											style: {
												padding: `${T.space[4]} ${T.space[5]}`,
												borderRadius: T.radius.md,
												background: T.color.bgBase,
												border: `${T.schedule.line} solid ${T.border.subtle}`,
												display: "flex",
												flexDirection: "column",
												gap: T.space[3],
											},
										},
										h(
											"div",
											{ style: { ...row, justifyContent: "space-between" } },
											h("strong", { style: { fontSize: T.font.xs, color: T.color.text } }, `步骤 ${idx + 1}`),
											editing.steps.length > 1
												? h(
														"button",
														withFocus({
															type: "button",
															style: { ...ghostBtn, fontSize: T.font.xs, color: T.color.danger },
															onClick: () => setEditing((d) => ({ ...d, steps: d.steps.filter((_, i) => i !== idx) })),
														}),
														"删除",
													)
												: null,
										),
										h(
											"label",
											{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
											h("span", { style: fieldLabel }, "程序路径"),
											h("input", {
												type: "text",
												value: st.command,
												style: { ...fieldInput, fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", fontSize: T.font.xs },
												onChange: (e) => setEditing((d) => ({ ...d, steps: d.steps.map((x, i) => (i === idx ? { ...x, command: e.target.value } : x)) })),
											}),
										),
										h(
											"label",
											{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
											h("span", { style: fieldLabel }, "参数（每行一项）"),
											h("textarea", {
												rows: 3,
												value: st.argsText,
												style: { ...fieldInput, fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", fontSize: T.font.xs, lineHeight: T.line.base },
												onChange: (e) => setEditing((d) => ({ ...d, steps: d.steps.map((x, i) => (i === idx ? { ...x, argsText: e.target.value } : x)) })),
											}),
										),
										h(
											"div",
											{ style: { display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${T.schedule.stepMin}), 1fr))`, gap: T.space[3] } },
											h(
												"label",
												{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
												h("span", { style: fieldLabel }, "工作目录"),
												h("input", {
													type: "text",
													value: st.cwd,
													style: { ...fieldInput, fontSize: T.font.xs },
													onChange: (e) => setEditing((d) => ({ ...d, steps: d.steps.map((x, i) => (i === idx ? { ...x, cwd: e.target.value } : x)) })),
												}),
											),
											h(
												"label",
												{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
												h("span", { style: fieldLabel }, `超时（秒 · ${formatTimeoutLabel(st.timeoutSeconds)}）`),
												h("input", {
													type: "number",
													min: 1,
													max: 86400,
													value: st.timeoutSeconds,
													style: { ...fieldInput, fontSize: T.font.xs },
													onChange: (e) => setEditing((d) => ({ ...d, steps: d.steps.map((x, i) => (i === idx ? { ...x, timeoutSeconds: e.target.value } : x)) })),
												}),
											),
										),
									),
								),
							)
						: null,
				);
			};

			const jobs = Array.isArray(data && data.jobs) ? data.jobs : [];

			return h(
				"div",
				{
					"data-dsh-schedules-view": "",
					style: { width: "100%", minWidth: 0, overflowWrap: "anywhere", display: "flex", flexDirection: "column", gap: T.space[5] },
				},
				// 标题栏
				h(
					"div",
					{ style: { ...row, justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: T.space[3] } },
					h(
						"div",
						{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
						h("span", { style: { fontFamily: T.serif, fontSize: T.font.display, fontWeight: 600 } }, "定时脚本"),
						h("span", { style: muted }, "可以直接选本地脚本，也可以请助手帮你写脚本、设好运行时间。"),
					),
					h(
						"button",
						withFocus({
							type: "button",
							style: primaryBtn,
							disabled: Boolean(editing || workingId),
							onClick: () => {
								setFormError("");
								setAdvOpen(false);
								setEditing(blankDraft());
							},
						}),
						"+ 新建任务",
					),
				),
				error ? h("div", { style: { fontSize: T.font.xs, color: T.color.danger } }, error) : null,

				// 仅「新建任务」时在顶部弹出极简卡片
				editing && editing.isNew
					? h(
							"section",
							{ style: { ...cardBox, border: `${T.schedule.line} solid ${T.mindmap.accentBorder}` } },
							h(
								"div",
								{ style: { ...row, justifyContent: "space-between" } },
								h("strong", { style: { fontSize: T.font.md } }, "新建定时脚本"),
								h("button", withFocus({ type: "button", style: ghostBtn, disabled: picking || saving, onClick: () => { setEditing(null); setAdvOpen(false); } }), "关闭"),
							),
							renderEditorBody(),
						)
					: null,

				// 任务列表卡片（点击「编辑」在当前卡片内部原地展开）
				loading && !data
					? h(UiSkeleton, { lines: 4 })
					: jobs.length === 0
						? editing || error ? null : h(UiEmptyState, { message: "还没有定时脚本。请保持 DSH 运行，任务才能按时执行。" })
						: h(
								"div",
								{ style: { display: "flex", flexDirection: "column", gap: T.space[4] } },
								jobs.map((job) => {
									const statusMeta = scheduleStatusMeta(job);
									const isEditingThis = Boolean(editing && !editing.isNew && editing.id === job.id);
									const isRunsOpen = runsOpenId === job.id;
									const jobRuns = Array.isArray(runsMap[job.id]) ? runsMap[job.id] : [];
									const busy = Boolean(workingId || editing);
									const steps = Array.isArray(job.steps) ? job.steps : [];
									const cmdSummary = steps.map(summarizeStepCommand).join("  →  ");
									const totalTimeout = steps.reduce((sum, s) => sum + (Number(s.timeoutSeconds) || 0), 0);
									return h(
										"section",
										{
											key: job.id,
											style: {
												...cardBox,
												border: `${T.schedule.line} solid ${isEditingThis ? T.mindmap.accentBorder : T.border.subtle}`,
												opacity: job.enabled === false && !isEditingThis ? 0.72 : 1,
											},
										},
										h(
											"div",
											{ style: { ...row, justifyContent: "space-between", flexWrap: "wrap", gap: T.space[3] } },
											h(
												"div",
												{ style: { display: "flex", alignItems: "center", gap: T.space[3], flexWrap: "wrap", minWidth: 0 } },
												h(UiStatusDot, { tone: statusMeta.tone, size: 8 }),
												h("strong", { style: { fontSize: T.font.lg } }, job.name),
												h("span", { style: { ...pillChip, fontSize: T.font.xs, color: T.palette.accent, borderColor: T.mindmap.accentBorder, background: T.palette.accentSoft } }, formatScheduleTrigger(job.trigger)),
												job.mutexGroup
													? h("span", { style: { ...pillChip, fontSize: T.font.xs, color: T.color.textSecondary } }, `互斥 · ${job.mutexGroup}`)
													: null,
												job.notify && job.notify.mode !== "off"
													? h(
															"span",
															{ style: { ...pillChip, fontSize: T.font.xs, color: T.color.textSecondary } },
															`${job.notify.platform === "telegram" ? "TG" : "微信"}${job.notify.mode === "always" ? "推送" : "告警"}`,
														)
													: null,
												h("span", { style: { fontSize: T.font.xs, color: T.color.textSecondary } }, statusMeta.label),
											),
											h(
												"div",
												{ style: { ...row, gap: T.space[2], flexWrap: "wrap" } },
												h(UiSwitch, {
													checked: job.enabled !== false,
													disabled: busy,
													onChange: (next) => void handleToggle(job, next),
												}),
												job.running || job.queued || job.retrying
													? h(
															"button",
															withFocus({
																type: "button",
																style: { ...smallBtn, borderColor: T.border.danger, color: T.color.danger },
																disabled: busy,
																onClick: () => void handleStopRun(job),
															}),
															job.running ? "停止" : job.queued ? "取消排队" : "取消重试",
														)
													: h(
															"button",
															withFocus({
																type: "button",
																style: smallBtn,
																disabled: busy,
																onClick: () => void handleRunNow(job),
															}),
															"立即运行",
														),
												h(
													"button",
													withFocus({
														type: "button",
														style: ghostBtn,
														"aria-expanded": isRunsOpen,
														onClick: () => { setRunsError(""); setExpandedRunId(""); setRunsOpenId(isRunsOpen ? "" : job.id); },
													}),
													isRunsOpen ? "收起记录" : "运行记录",
												),
												h(
													"button",
													withFocus({
														type: "button",
														style: { ...ghostBtn, color: isEditingThis ? T.palette.accent : undefined },
														disabled: busy && (!isEditingThis || saving || picking),
														onClick: () => {
															setFormError("");
															setAdvOpen(false);
															setEditing(isEditingThis ? null : draftFromJob(job));
														},
													}),
													isEditingThis ? "取消编辑" : "编辑",
												),
												h(ConfirmButton, {
													label: "删除",
													confirmLabel: "确认删除？",
													danger: true,
													disabled: busy || job.running,
													onConfirm: () => void handleDelete(job),
												}),
											),
										),
										h(
											"div",
											{
												style: {
													display: "flex",
													alignItems: "center",
													justifyContent: "space-between",
													flexWrap: "wrap",
													gap: T.space[3],
													padding: `${T.space[2]} ${T.space[4]}`,
													borderRadius: T.radius.md,
													background: T.color.bgBase,
													border: `${T.schedule.line} solid ${T.border.subtle}`,
													fontSize: T.font.xs,
												},
											},
											h(
												"span",
												{
													style: {
														fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
														color: T.color.textSecondary,
														overflow: "hidden",
														textOverflow: "ellipsis",
														whiteSpace: "nowrap",
													},
													title: cmdSummary,
												},
												cmdSummary,
											),
											h(
												"span",
												{ style: { color: T.color.textTertiary, minWidth: 0 } },
												`下次 ${formatScheduleNextRun(job.nextRun, job.enabled)} · 超时 ${formatTimeoutLabel(totalTimeout)}` +
													(job.lastRun
														? ` · 上次 ${formatRelativeTime(job.lastRun.startedAt)}（${formatDurationMs(job.lastRun.startedAt, job.lastRun.endedAt)}，退出码 ${job.lastRun.exitCode ?? "-"}）`
														: ""),
											),
										),
										isEditingThis ? renderEditorBody() : null,
										isRunsOpen
											? h(
													"div",
													{ style: { borderTop: `${T.schedule.line} solid ${T.border.subtle}`, paddingTop: T.space[3], display: "flex", flexDirection: "column", gap: T.space[2] } },
													runsError ? h("div", { style: muted }, runsError)
													: !runsMap[job.id] ? h(UiSkeleton, { lines: 2 })
													: jobRuns.length === 0
														? h("div", { style: muted }, "还没有运行记录。")
														: jobRuns.map((run) => {
																const isExp = expandedRunId === run.id;
																return h(
																	"div",
																	{
																		key: run.id,
																		style: {
																			padding: `${T.space[2]} ${T.space[4]}`,
																			borderRadius: T.radius.md,
																			background: T.color.bgBase,
																			border: `${T.schedule.line} solid ${T.border.subtle}`,
																			display: "flex",
																			flexDirection: "column",
																			gap: T.space[2],
																		},
																	},
																	h(
																		"button",
																		withFocus({
																			type: "button",
																			style: {
																				display: "flex",
																				alignItems: "center",
																				justifyContent: "space-between",
																				width: "100%",
																				border: "none",
																				background: "transparent",
																				padding: 0,
																				font: "inherit",
																				fontSize: T.font.xs,
																				color: T.color.text,
																				cursor: "pointer",
																			},
																			onClick: () => setExpandedRunId(isExp ? "" : run.id),
																		}),
																		h(
																			"span",
																			null,
																			`${isExp ? "▾" : "▸"} ${formatTime(run.startedAt)} · ${TRIGGER_LABELS[run.trigger] || "计划"}${run.attempt > 1 ? ` #${run.attempt}` : ""} · ${runLabels[run.status] || run.status}${run.exitCode !== null && run.exitCode !== undefined ? ` (退出码 ${run.exitCode})` : ""}${run.notifyResult ? (run.notifyResult.ok ? " · 已推送" : " · 推送失败") : ""}`,
																		),
																		h("span", { style: muted }, formatDurationMs(run.startedAt, run.endedAt)),
																	),
																	isExp && Array.isArray(run.steps)
																		? h(
																				"div",
																				{ style: { display: "flex", flexDirection: "column", gap: T.space[3], paddingTop: T.space[2] } },
																				run.steps.map((st, sIdx) =>
																					h(
																						"div",
																						{ key: `${run.id}-st-${sIdx}`, style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
																						h(
																							"div",
																							{ style: { fontSize: T.font.xs, color: T.color.textSecondary } },
																							`${summarizeStepCommand(st)} · ${runLabels[st.status] || st.status}${st.exitCode !== null && st.exitCode !== undefined ? ` (退出码 ${st.exitCode})` : ""}`,
																						),
																						st.stdoutTail ? h("pre", { style: monoBox }, st.stdoutTail) : null,
																						st.stderrTail ? h("pre", { style: { ...monoBox, borderLeft: `${T.schedule.stripe} solid ${T.color.danger}` } }, st.stderrTail) : null,
																					),
																				),
																			)
																		: null,
																);
															}),
												)
											: null,
									);
								}),
							),
			);
		}


		function HeartbeatHubView() {
			const initSub = storageGet("dsh-muninn:hb-subtab", "heartbeat");
			const [subTab, setSubTab] = react.useState(initSub === "schedules" ? "schedules" : "heartbeat");
			return h(
				"div",
				{ className: "dmn-fade", style: { maxWidth: "820px", width: "100%", margin: "0 auto", display: "flex", flexDirection: "column", gap: T.space[5] } },
				h(
					"div",
					{ style: { display: "flex", alignItems: "center", justifyContent: "flex-start" } },
					h(UiSegmented, {
						options: [
							{ id: "heartbeat", label: "心跳" },
							{ id: "schedules", label: "定时脚本" },
						],
						value: subTab,
						onChange: (next) => {
							storageSet("dsh-muninn:hb-subtab", next);
							setSubTab(next);
						},
					}),
				),
				subTab === "schedules"
					? h(SchedulesView, null)
					: h(
							"div",
							{ style: { display: "flex", flexDirection: "column", gap: T.space[6] } },
							h(
								"div",
								{ style: { display: "flex", flexDirection: "column", gap: T.space[1] } },
								h("span", { style: { fontFamily: T.serif, fontSize: T.font.display, fontWeight: 600 } }, "心跳"),
								h("span", { style: muted }, "按约定时间唤醒会话，自动跳过重复提醒。"),
							),
							h(HeartbeatPanel, null),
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
			const [settingsTabHint, setSettingsTabHint] = react.useState("memory");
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
				const next = pendingCount > 0 ? "pending" : reviewCount + writeCount > 0 ? "history" : "conflicts";
				setDrawerSection(next);
				setDrawerOpen(true);
			};
			const drawerBody =
				drawerSection === "pending"
					? pendingCount
						? h(PendingSection, { items: state.pending, busy, onDecide, error, notice })
						: h("p", { style: drawerEmpty }, "暂无待确认的后台改动。")
					: drawerSection === "conflicts"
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
							h(
								"button",
								withFocus({
									type: "button",
									style: navBtn(mainView === "constellation" || mainView === "memory" || mainView === "soul"),
									onClick: () => {
										const saved = storageGet("dsh-muninn:mem-subtab", "constellation");
										setMainView(saved === "memory" || saved === "soul" ? saved : "constellation");
									},
								}),
								"记忆",
							),
							h("button", withFocus({ type: "button", style: navBtn(mainView === "skills"), onClick: () => setMainView("skills") }), "技能"),
							h("button", withFocus({ type: "button", style: navBtn(mainView === "gateway"), onClick: () => setMainView("gateway") }), "连接"),
							h("button", withFocus({ type: "button", style: navBtn(mainView === "heartbeat"), onClick: () => setMainView("heartbeat") }), "心跳"),
							h("button", withFocus({ type: "button", style: navBtn(mainView === "system"), onClick: () => { setSettingsTabHint("memory"); setMainView("system"); } }), "设置"),
						),
					),
					h(
						"div",
						{ style: statGroup },
						totalCount > 0 ? h("span", { style: statText }, `共 ${totalCount} 条`) : null,
						injectionKeys.length > 0
							? h(
									"span",
									{ style: { display: "inline-flex", alignItems: "center", gap: T.space[2] }, title: injectionDetail },
									h(
										"span",
										{
											role: "img",
											title: injectionDetail,
											"aria-label": injectionDetail,
											style: budgetRing(injectionMax),
										},
										h("span", { style: budgetRingHole }),
									),
									h("span", { style: { ...statText, fontSize: T.font.xs } }, `${Math.round(injectionMax)}%`),
								)
							: null,
						pendingCount > 0
							? h(
									"button",
									withFocus({
										type: "button",
										style: {
											border: "none",
											background: "transparent",
											padding: 0,
											font: "inherit",
											cursor: "pointer",
											...statText,
											color: T.color.danger,
											fontWeight: 600,
										},
										title: "打开活动中心查看待确认改动",
										onClick: () => {
											setDrawerSection("pending");
											setDrawerOpen(true);
										},
									}),
									`待确认 ${pendingCount}`,
								)
							: null,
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
								"aria-label": "打开活动中心",
								title: "待确认改动 · 变更历史 · 冲突检测",
								onClick: openDrawer,
							}),
							h(ClockIcon, { size: 12 }),
							"活动中心",
							pendingCount > 0 ? h("span", { style: statBadge }, String(pendingCount)) : null,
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
				mainView === "constellation" || mainView === "memory" || mainView === "soul"
					? h(
							"div",
							{
								style: {
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
									flexWrap: "wrap",
									gap: T.space[3],
									marginBottom: T.space[5],
								},
							},
							h(UiSegmented, {
								options: [
									{ id: "constellation", label: "图谱" },
									{ id: "memory", label: "条目" },
									{ id: "soul", label: "SOUL" },
								],
								value: mainView,
								onChange: (next) => {
									storageSet("dsh-muninn:mem-subtab", next);
									setMainView(next);
								},
							}),
						)
					: null,
				// 视图 1：暖纸风文字思维导图 / 记忆网格
				mainView === "constellation"
					? withBoundary(
							"导图",
							mainView,
							null,
							h(MemoryMindMapView, {
								graph: graphData,
								soul: soulData,
								fullScreen: true,
								onOpenMemory: (target) => {
									if (target && state.targets && state.targets[target]) setActiveTrack(target);
									setMainView("memory");
								},
								onOpenSoul: () => setMainView("soul"),
							}),
						)
					: null,
				// 视图 3：SOUL 人格管理
				mainView === "soul"
					? withBoundary(
							"SOUL",
							mainView,
							() => setMainView("constellation"),
							h(SoulView, {
								soul: soulData,
								onChanged: (nextSoul) => {
									setSoulData(nextSoul);
									fetchJson(API.graph).then((d) => {
										if (d && d.ok !== false && Array.isArray(d.nodes)) setGraphData(d);
									}).catch(() => {});
								},
							}),
						)
					: null,
				// 视图 5：技能库管理
				mainView === "skills"
					? withBoundary("技能", mainView, () => setMainView("constellation"), h(SkillsView, null))
					: null,
				// 视图 6：多平台 IM 连接管理
				mainView === "gateway"
					? withBoundary("连接", mainView, () => setMainView("constellation"), h(GatewayView, null))
					: null,
				// 视图 7：心跳与定时脚本中心（子栏切换：心跳 | 定时脚本）
				mainView === "heartbeat"
					? withBoundary("心跳与定时脚本", mainView, () => setMainView("constellation"), h(HeartbeatHubView, null))
					: null,
				// 视图 4：设置（热生效设置表单 + 引擎维护 + 精简同步）
				mainView === "system"
					? withBoundary(
							"设置",
							mainView,
							() => setMainView("constellation"),
							h(SettingsView, {
								busy,
								onSaved: refresh,
								onOpenSkills: () => setMainView("skills"),
								conflicts: state.conflicts,
								targets: state.targets,
								engine: state.engine,
								lastRecall: state.lastRecall,
								initialTab: settingsTabHint,
							}),
						)
					: null,
				// 视图 2：「条目」（轻量状态条 + 左侧 180px 轨道栏 + 右侧 680px 阅读流）
				mainView === "memory"
					? withBoundary(
							"条目",
							`${mainView}:${activeTrack}`,
							() => setMainView("constellation"),
							h(
								"div",
								{ style: { display: "flex", flexDirection: "column", gap: T.space[4] } },
							pendingCount > 0
								? h(
										"div",
										{
											style: {
												display: "flex",
												alignItems: "center",
												justifyContent: "space-between",
												gap: T.space[3],
												padding: `${T.space[2]} ${T.space[4]}`,
												borderRadius: T.radius.md,
												background: T.palette.accentSoft,
												border: `1px solid ${T.mindmap.accentBorder}`,
												fontSize: T.font.xs,
												color: T.color.text,
											},
										},
										h("span", null, `有 ${pendingCount} 条后台整理改动待确认`),
										h(
											"button",
											withFocus({
												type: "button",
												className: "dmn-ghost",
												style: { ...ghostBtn, border: "none", padding: `${T.space[1]} ${T.space[2]}`, fontSize: T.font.xs, color: T.palette.accent, fontWeight: 600 },
												onClick: () => {
													setDrawerSection("pending");
													setDrawerOpen(true);
												},
											}),
											"打开处理 →",
										),
									)
								: null,
							state.engine
								? h(
										"div",
										{
											style: {
												display: "flex",
												alignItems: "center",
												justifyContent: "space-between",
												gap: T.space[3],
												padding: `${T.space[2]} ${T.space[4]}`,
												borderRadius: T.radius.md,
												background: T.color.bgLayer1,
												border: `1px solid ${T.border.subtle}`,
												fontSize: T.font.xs,
												color: T.color.textTertiary,
											},
										},
										h(
											"span",
											null,
											`记忆整理：${state.engine.ruminate && state.engine.ruminate.lastRunAt ? `上次 ${formatTime(state.engine.ruminate.lastRunAt)}` : "自动待命中"} · 事实 ${state.engine.facts ?? 0} 条`,
										),
										h(
											"button",
											withFocus({
												type: "button",
												className: "dmn-ghost",
												style: { ...ghostBtn, border: "none", padding: `${T.space[1]} ${T.space[2]}`, fontSize: T.font.xs, color: T.color.textSecondary },
												onClick: () => {
													setSettingsTabHint("autonomous");
													setMainView("system");
												},
											}),
											"定时整理与维护 →",
										),
									)
								: null,
							h(
								"div",
								{ className: "dmn-memory-grid" },
							h(
								"aside",
								{ className: "dmn-memory-rail", style: { position: "sticky", top: T.space[4] } },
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
											expiryMap: state.expiry && state.expiry[activeKey],
											tempMap: state.temperature && state.temperature[activeKey],
											onPin,
											busyKey,
											savedKey,
											onWrite,
											onAdd: onAddEntry,
											onEditingChange,
											onDeleted: handleDeleted,
											limit: pageLimit,
											onMore: () => setPageLimit(pageLimit + PAGE_SIZE),
											injectInfo: state.inject && state.inject.perTarget ? state.inject.perTarget[activeKey] : null,
										})
									: null,
								h(SuggestionsSection, { items: state.suggestions, busy, onDecide: onSuggest }),
							),
							),
						),
						)
					: null,
				h(DiagnosticsDrawer, {
					open: drawerOpen,
					section: drawerSection,
					onSection: setDrawerSection,
					onClose: () => setDrawerOpen(false),
					counts: { pending: pendingCount, history: reviewCount + writeCount, conflicts: conflictCount },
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
				h(ToastHost, null),
				h(ConnectNavBridge, { onOpenGateway: () => setMainView("gateway") }),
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

		/** 回合记忆栏的文案（纯函数，便于测试）。无活动返回空串。 */
		function turnBarLabel(summary) {
			const s = summary;
			if (!s || !s.total) return "";
			const parts = [];
			if (s.reads) parts.push(`读 ${s.reads}`);
			if (s.written) parts.push(`写 ${s.written}`);
			if (s.rejected) parts.push(`被拒 ${s.rejected}`);
			return parts.length ? parts.join(" · ") : `${s.total} 次`;
		}

		/**
		 * 0.26.0 A1：回合记忆栏。挂在 conversation.chat.turnTail（常显）。
		 * props 已在 rc.5 实测：{ turn: { turn, status, start:{seq}, end:{seq}, … }, seq, sessionId }
		 * 只在「这一轮真的动过记忆」时出现，不动就返回 null，不占视觉。
		 */
		function TurnMemoryBar(props) {
			const turnNo = Number(props?.turn?.turn) || 0;
			const sid = String(props?.sessionId || "");
			const closed = props?.turn?.status === "closed";
			const [data, setData] = react.useState(null);
			const [expanded, setExpanded] = react.useState(false);

			react.useEffect(() => {
				if (!sid || !turnNo) return undefined;
				let alive = true;
				const load = async () => {
					try {
						const res = await fetchJson(`${API.turns}?sessionId=${encodeURIComponent(sid)}&turn=${turnNo}`);
						if (alive && res && res.ok) setData(res);
					} catch {
						/* 账本读不到就不显示，绝不打扰对话 */
					}
				};
				void load();
				if (closed) return () => { alive = false; };
				const timer = setInterval(() => void load(), 2000);
				return () => { alive = false; clearInterval(timer); };
			}, [sid, turnNo, closed]);

			if (!sid || !turnNo) return null;
			const s = data && data.summary;
			if (!s || !s.total) return null;

			const label = turnBarLabel(s);

			const chip = {
				display: "inline-flex",
				alignItems: "center",
				gap: T.space[2],
				fontSize: T.font.xs,
				color: s.rejected ? T.color.warn : T.color.textTertiary,
				background: T.color.bgLayer1,
				border: `1px solid ${T.border.subtle}`,
				borderRadius: T.radius.pill,
				padding: `${T.space[1]} ${T.space[4]}`,
				cursor: "pointer",
			};
			const itemRow = {
				display: "flex",
				gap: T.space[3],
				fontSize: T.font.xs,
				color: T.color.textSecondary,
				padding: `${T.space[1]} 0`,
			};

			return h(
				"div",
				{ "data-dsh-muninn-turnbar": "", style: { padding: `${T.space[2]} 0` } },
				h(
					"button",
					withFocus({
						style: chip,
						title: "这一轮对记忆做了什么；点开看明细",
						onClick: () => setExpanded(!expanded),
					}),
					h("span", null, "记忆"),
					h("span", { style: { color: T.color.textSecondary } }, label),
					s.targets && s.targets.length ? h("span", null, `· ${s.targets.join("/")}`) : null,
				),
				expanded
					? h(
							"div",
							{ style: { padding: `${T.space[3]} ${T.space[4]}` } },
							(data.items || []).map((it, i) =>
								h(
									"div",
									{ key: `${it.callId || i}`, style: itemRow },
									h("span", { style: { color: T.color.textTertiary } }, it.kind === "write" ? "写" : it.kind === "read" ? "读" : "·"),
									h("span", null, `${it.action}${it.batch ? ` ×${it.count}` : ""}`),
									it.target ? h("span", { style: { color: T.color.textTertiary } }, it.target) : null,
									it.ok === false ? h("span", { style: { color: T.color.danger } }, "被拒") : null,
								),
							),
							h(
								"button",
								withFocus({
									style: { ...chip, marginTop: T.space[3] },
									onClick: () => {
										try {
											resolveLayoutFace()?.selectPanel?.(PANEL_ID);
										} catch {
											/* 打不开面板就算了 */
										}
									},
								}),
								"打开记忆面板",
							),
						)
					: null,
			);
		}

		/** 一键存入的轨道选项与文案（纯函数，便于测试）。 */
		function saveTargets() {
			return [
				{ key: "memory", label: "记忆" },
				{ key: "user", label: "偏好" },
				{ key: "key", label: "项目" },
			];
		}

		/**
		 * 0.26.0 A2：一键存入。挂在 conversation.chat.assistant-actions（回合末常显）。
		 * props 实测只有 { sessionId, messageId }，没有正文——所以候选正文从
		 * /turns?...&messageId= 取（宿主侧从 assistant/message 事件抄的），取不到就手填。
		 */
		function SaveToMemoryAction(props) {
			const sid = String(props?.sessionId || "");
			const mid = String(props?.messageId || "");
			const [open, setOpen] = react.useState(false);
			const [target, setTarget] = react.useState("memory");
			const [text, setText] = react.useState("");
			const [busy, setBusy] = react.useState(false);
			const [notice, setNotice] = react.useState("");

			const begin = async () => {
				setOpen(true);
				setNotice("");
				if (!sid || !mid) return;
				try {
					const res = await fetchJson(
						`${API.turns}?sessionId=${encodeURIComponent(sid)}&messageId=${encodeURIComponent(mid)}`,
					);
					if (res && res.ok && typeof res.reply === "string" && res.reply.trim()) {
						setText(res.reply.trim());
					}
				} catch {
					/* 取不到就留空，让人手填 */
				}
			};

			const submit = async () => {
				const content = text.trim();
				if (!content || busy) return;
				setBusy(true);
				try {
					const res = await fetchJson(API.write, { action: "add", target, content });
					if (res && res.ok !== false) {
						const label = saveTargets().find((t) => t.key === target)?.label || target;
						setNotice(`已存入${label}`);
						setText("");
						setOpen(false);
					} else {
						setNotice((res && res.error) || "没存进去");
					}
				} catch (err) {
					setNotice(`没存进去：${err?.message || err}`);
				} finally {
					setBusy(false);
				}
			};

			// 只要拿到 messageId 就能存（POST /write 不需要 sessionId）；
			// sessionId 只用来取候选正文，拿不到就退化成手填。
			if (!mid) return null;
			const btn = {
				fontSize: T.font.xs,
				color: T.color.textTertiary,
				background: "transparent",
				border: "none",
				padding: `${T.space[1]} ${T.space[3]}`,
				borderRadius: T.radius.sm,
				cursor: "pointer",
			};
			const field = {
				fontSize: T.font.xs,
				color: T.color.text,
				background: T.color.bgLayer1,
				border: `1px solid ${T.border.subtle}`,
				borderRadius: T.radius.sm,
				padding: T.space[3],
				width: "100%",
				boxSizing: "border-box",
				fontFamily: "inherit",
				resize: "vertical",
			};

			return h(
				"span",
				{ "data-dsh-muninn-save": "", style: { display: "inline-flex", alignItems: "center", gap: T.space[2] } },
				h("button", withFocus({ style: btn, title: "把这条回复存入记忆", onClick: begin }), notice || "存记忆"),
				open
					? h(
							"span",
							{
								style: {
									display: "flex",
									flexDirection: "column",
									gap: T.space[3],
									position: "absolute",
									zIndex: 30,
									right: 0,
									width: "320px",
									marginTop: T.space[4],
									padding: T.space[5],
									background: T.color.bgBase,
									border: `1px solid ${T.border.base}`,
									borderRadius: T.radius.md,
									boxShadow: T.shadow.pop,
								},
							},
							h(
								"span",
								{ style: { display: "flex", gap: T.space[2] } },
								saveTargets().map((t) =>
									h(
										"button",
										withFocus({
											key: t.key,
											style: {
												...btn,
												color: target === t.key ? T.color.text : T.color.textTertiary,
												background: target === t.key ? T.color.fillQuiet : "transparent",
											},
											onClick: () => setTarget(t.key),
										}),
										t.label,
									),
								),
							),
							h("textarea", {
								style: { ...field, minHeight: "72px" },
								value: text,
								placeholder: "写一句要记住的结论（留空就手填）",
								onInput: (e) => setText(e.target?.value ?? ""),
							}),
							h(
								"span",
								{ style: { display: "flex", gap: T.space[3], justifyContent: "flex-end" } },
								h("button", withFocus({ style: btn, onClick: () => setOpen(false) }), "取消"),
								h(
									"button",
									withFocus({ style: { ...btn, color: T.color.brand }, onClick: () => void submit() }),
									busy ? "保存中…" : "保存",
								),
							),
						)
					: null,
			);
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
			/* 0.26.0 A1：回合记忆栏。turnTail 是 list slot（可共存），常显；
			   单独 try 包住，注册失败绝不能连带打断上面的 dock。 */
			try {
				disposers.push(
					slots.inject("conversation.chat.turnTail", () => {
						try {
							return slots.register(
								{
									name: "conversation.chat.turnTail",
									id: "muninn-memory",
									order: 20,
									inject: (sessionId) => ({ sessionId }),
								},
								TurnMemoryBar,
							);
						} catch (err) {
							console.warn("[dsh-muninn] turnTail registration failed:", err);
							return () => {};
						}
					}),
				);
			} catch {
				/* 宿主没有该 slot 时跳过 */
			}
			/* 0.26.0 A2：一键存入。assistant-actions 也是 list slot，props 只有 sessionId/messageId。 */
			try {
				disposers.push(
					slots.inject("conversation.chat.assistant-actions", () => {
						try {
							return slots.register(
								{
									name: "conversation.chat.assistant-actions",
									id: "muninn-save",
									order: 30,
									inject: (sessionId) => ({ sessionId }),
								},
								SaveToMemoryAction,
							);
						} catch (err) {
							console.warn("[dsh-muninn] assistant-actions registration failed:", err);
							return () => {};
						}
					}),
				);
			} catch {
				/* 宿主没有该 slot 时跳过 */
			}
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

		function registerSidebarChannelSwitcher(ctx) {
			const slots = ctx && ctx.slots;
			const readSlot = slots && (slots.entriesOfSlot || slots.entries || slots.get);
			if (!slots || typeof readSlot !== "function" || typeof window === "undefined") return () => {};
			let wrappedEntry = null;
			let originalComp = null;

			function SidebarChannelPanel({ onOpenGateway, hostOpenSession }) {
				const [gw, setGw] = react.useState(null);
				const [loading, setLoading] = react.useState(true);
				const [renamingId, setRenamingId] = react.useState("");
				const [renameVal, setRenameVal] = react.useState("");
				const [menuId, setMenuId] = react.useState("");
				const [confirmDeleteId, setConfirmDeleteId] = react.useState("");
				const [unreadIds, setUnreadIds] = react.useState({});
				const [collapsed, setCollapsed] = react.useState(() => {
					try {
						const raw = storageGet("dsh-muninn:sidebar-collapsed", "{}");
						const parsed = JSON.parse(raw);
						return parsed && typeof parsed === "object" ? parsed : {};
					} catch {
						return {};
					}
				});
				const seenCountsRef = react.useRef({});

				const toggleGroup = (plat) => {
					setCollapsed((prev) => {
						const next = { ...prev, [plat]: !prev[plat] };
						storageSet("dsh-muninn:sidebar-collapsed", JSON.stringify(next));
						return next;
					});
				};

				const load = react.useCallback(async () => {
					try {
						const d = await fetchJson(API.gateway);
						if (d && d.ok !== false && d.gateway) {
							setGw(d.gateway);
							const allWins = Array.isArray(d.gateway.groups)
								? d.gateway.groups.flatMap((g) => (Array.isArray(g.windows) ? g.windows : []))
								: [];
							const prevMap = seenCountsRef.current;
							const isInit = Object.keys(prevMap).length === 0;
							const newlyUnread = {};
							for (const w of allWins) {
								const cnt = Number(w.messageCount || 0);
								if (!isInit && prevMap[w.sessionId] !== undefined && cnt > prevMap[w.sessionId]) {
									newlyUnread[w.sessionId] = true;
								}
								prevMap[w.sessionId] = cnt;
							}
							if (Object.keys(newlyUnread).length > 0) {
								setUnreadIds((u) => ({ ...u, ...newlyUnread }));
							}
						}
					} catch {
						/* ignore */
					} finally {
						setLoading(false);
					}
				}, []);
				react.useEffect(() => {
					void load();
					const t = setInterval(() => void load(), 8000);
					return () => clearInterval(t);
				}, [load]);

				const [selectedId, setSelectedId] = react.useState("");
				const [menuPos, setMenuPos] = react.useState(null);

				react.useEffect(() => {
					if (!menuId) return;
					const close = (e) => {
						if (e && e.type === "mousedown" && e.target && typeof e.target.closest === "function" && e.target.closest("[data-dmn-sb-menu]")) return;
						setMenuId("");
						setMenuPos(null);
						setConfirmDeleteId("");
					};
					const onKey = (e) => {
						if (e.key === "Escape") close();
					};
					window.addEventListener("mousedown", close, true);
					window.addEventListener("scroll", close, true);
					window.addEventListener("keydown", onKey, true);
					return () => {
						window.removeEventListener("mousedown", close, true);
						window.removeEventListener("scroll", close, true);
						window.removeEventListener("keydown", onKey, true);
					};
				}, [menuId]);

				const openMenuAt = (sessionId, anchorRect) => {
					setConfirmDeleteId("");
					if (menuId === sessionId) {
						setMenuId("");
						setMenuPos(null);
						return;
					}
					const vh = typeof window !== "undefined" ? window.innerHeight : 800;
					const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
					const menuW = 120;
					const estH = 116;
					const openUp = anchorRect.bottom + estH > vh - 8;
					const left = Math.max(8, Math.min(anchorRect.right - menuW, vw - menuW - 8));
					setMenuPos({
						left,
						top: Math.max(44, Math.round(openUp ? Math.min(anchorRect.top - estH - 4, vh - estH - 8) : anchorRect.bottom + 4)),
					});
					setMenuId(sessionId);
				};

				const fmtRelative = (iso) => {
					if (!iso) return "";
					const ms = Date.parse(iso);
					if (Number.isNaN(ms)) return "";
					const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
					if (diffSec < 60) return "刚刚";
					const mins = Math.floor(diffSec / 60);
					if (mins < 60) return `${mins}分钟`;
					const hrs = Math.floor(mins / 60);
					if (hrs < 24) return `${hrs}小时`;
					const days = Math.floor(hrs / 24);
					return `${days}天`;
				};

				const dispatchHostOpen = (targetId) => {
					try {
						const sessSvc = ctx.get?.("sessions") || ctx.sessions;
						if (sessSvc && typeof sessSvc.open === "function") {
							sessSvc.open(targetId);
							return true;
						}
						if (typeof hostOpenSession === "function") {
							hostOpenSession(targetId);
							return true;
						}
						const lf = layoutFace || ctx.layout || ctx.get?.("layout");
						if (lf && typeof lf.selectSession === "function") {
							lf.selectSession(targetId);
							return true;
						}
						const nav = ctx.get?.("navigation") || ctx.get?.("router");
						if (nav && typeof nav.openSession === "function") {
							nav.openSession(targetId);
							return true;
						}
						if (typeof window !== "undefined") {
							window.location.hash = `#/session/${encodeURIComponent(targetId)}`;
							return true;
						}
					} catch {
						/* ignore */
					}
					return false;
				};

				const openSession = async (sessionId) => {
					setSelectedId(sessionId);
					setMenuId("");
					setMenuPos(null);
					setUnreadIds((u) => {
						if (!u[sessionId]) return u;
						const next = { ...u };
						delete next[sessionId];
						return next;
					});
					let targetId = sessionId;
					try {
						const sessSvc = ctx.get?.("sessions") || ctx.sessions;
						const listed = sessSvc?.list?.getSnapshot?.()?.byId;
						if (listed && !listed[sessionId]) {
							// 空白/尚未在宿主实体化的频道窗口：先让后端 agents.create 实体化，再切入会话
							const res = await fetchJson(API.gateway, { action: "ensure_window", sessionId });
							if (res && res.ok !== false) {
								if (res.gateway) setGw(res.gateway);
								if (res.window && res.window.sessionId) {
									targetId = res.window.sessionId;
									setSelectedId(targetId);
								}
							}
							// 等待客户端 sessions.list 收到宿主推送（最多 400ms）
							if (typeof sessSvc?.list?.getSnapshot === "function") {
								for (let i = 0; i < 8; i++) {
									if (sessSvc.list.getSnapshot()?.byId?.[targetId]) break;
									await new Promise((r) => setTimeout(r, 50));
								}
							}
						}
					} catch {
						/* ignore */
					}
					dispatchHostOpen(targetId);
				};

				const platformBadge = (p) => {
					if (p === "feishu" || p === "lark") return "飞书";
					if (p === "telegram") return "TG";
					if (p === "wecom") return "企微";
					if (p === "dingtalk") return "钉钉";
					if (p === "qq") return "QQ";
					return "微信";
				};

				const groups = (gw && Array.isArray(gw.groups) ? gw.groups : []);
				const wx = gw && gw.weixin;
				const tg = gw && gw.telegram;

				const quickAction = async (body) => {
					try {
						const d = await fetchJson(API.gateway, body);
						if (d && d.ok !== false && d.gateway) setGw(d.gateway);
						return d;
					} catch {
						return null;
					}
				};

				const createAndOpen = async (platform, chatId) => {
					const d = await quickAction({ action: "create_window", platform, chatId });
					if (d && d.window && d.window.sessionId) {
						void openSession(d.window.sessionId);
					}
				};

				const primaryGroup = groups[0] || null;
				const rowActBtn = {
					border: "none",
					background: "transparent",
					color: T.color.textTertiary,
					width: "22px",
					height: "22px",
					padding: 0,
					borderRadius: T.radius.xs,
					display: "inline-flex",
					alignItems: "center",
					justifyContent: "center",
					cursor: "pointer",
					flexShrink: 0,
				};
				const iconBtnStyle = {
					border: "none",
					background: "transparent",
					width: "28px",
					height: "28px",
					padding: 0,
					borderRadius: T.radius.pill,
					color: T.color.textSecondary,
					display: "inline-flex",
					alignItems: "center",
					justifyContent: "center",
					cursor: "pointer",
					flexShrink: 0,
				};

				return h(
					"div",
					{
						"data-dmn-sidebar": "",
						style: {
							width: "100%",
							maxWidth: "100%",
							minWidth: 0,
							boxSizing: "border-box",
							display: "flex",
							flexDirection: "column",
							gap: T.space[1],
							padding: `0 ${T.space[2]}`,
						},
					},
					// 顶栏：完全对齐原生「工作区 ⌄」+ 右侧 3 枚 28px 线性图标按钮
					h(
						"div",
						{
							style: {
								display: "flex",
								alignItems: "center",
								justifyContent: "space-between",
								gap: T.space[2],
								width: "100%",
								minWidth: 0,
								height: "30px",
								padding: `0 ${T.space[1]}`,
							},
						},
						h(
							"button",
							withFocus({
								type: "button",
								title: "打开频道连接管理",
								style: {
									display: "inline-flex",
									alignItems: "center",
									gap: T.space[2],
									height: "28px",
									padding: `0 ${T.space[3]}`,
									borderRadius: T.radius.sm,
									border: "none",
									background: "transparent",
									color: T.color.textSecondary,
									font: "inherit",
									fontSize: T.font.md,
									fontWeight: 500,
									cursor: "pointer",
									minWidth: 0,
								},
								onClick: onOpenGateway,
							}),
							h("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, wx && wx.connected ? "微信在线" : tg && tg.connected ? "TG 在线" : "频道"),
							h(
								"svg",
								{ width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" },
								h("polyline", { points: "6 9 12 15 18 9" }),
							),
						),
						h(
							"div",
							{ style: { display: "inline-flex", alignItems: "center", gap: T.space[1], flexShrink: 0 } },
							h(
								"button",
								withFocus({
									type: "button",
									title: wx && wx.connected ? "微信通道在线" : tg && tg.connected ? "Telegram 通道在线" : "未连接通道",
									style: iconBtnStyle,
									onClick: onOpenGateway,
								}),
								h(
									"svg",
									{ width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: (wx && wx.connected) || (tg && tg.connected) ? T.color.success : "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" },
									h("path", { d: "M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" }),
									h("path", { d: "M13.73 21a2 2 0 0 1-3.46 0" }),
								),
							),
							h(
								"button",
								withFocus({
									type: "button",
									title: "频道连接与节奏设置",
									style: iconBtnStyle,
									onClick: onOpenGateway,
								}),
								h(
									"svg",
									{ width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" },
									h("line", { x1: "4", y1: "6", x2: "20", y2: "6" }),
									h("line", { x1: "4", y1: "12", x2: "20", y2: "12" }),
									h("line", { x1: "4", y1: "18", x2: "20", y2: "18" }),
									h("circle", { cx: "9", cy: "6", r: "2", fill: "currentColor" }),
									h("circle", { cx: "15", cy: "12", r: "2", fill: "currentColor" }),
									h("circle", { cx: "10", cy: "18", r: "2", fill: "currentColor" }),
								),
							),
							primaryGroup
								? h(
										"button",
										withFocus({
											type: "button",
											title: `新建${primaryGroup.label}聊天窗口`,
											style: iconBtnStyle,
											onClick: () => void createAndOpen(primaryGroup.platform, primaryGroup.chatId),
										}),
										h(
											"svg",
											{ width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" },
											h("path", { d: "M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" }),
											h("path", { d: "M18 3v6M15 6h6" }),
										),
									)
								: null,
						),
					),
					loading && !gw
						? h("div", { style: { ...muted, padding: T.space[2] } }, "加载频道…")
						: groups.length === 0
							? h("div", { style: { ...muted, padding: T.space[2], lineHeight: T.line.base } }, "暂无频道会话，点上方按钮扫码连接。")
							: groups.map((grp) =>
									h(
										"div",
										{ key: grp.platform, style: { display: "flex", flexDirection: "column", gap: "1px", width: "100%", minWidth: 0, marginTop: T.space[2] } },
										h(
											"div",
											{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: T.space[1], width: "100%", minWidth: 0, height: "26px", padding: `0 ${T.space[3]}` } },
											h(
												"button",
												withFocus({
													type: "button",
													style: {
														border: "none",
														background: "transparent",
														padding: 0,
														color: T.color.textSecondary,
														font: "inherit",
														fontSize: T.font.md,
														fontWeight: 500,
														cursor: "pointer",
														display: "inline-flex",
														alignItems: "center",
														gap: T.space[2],
														minWidth: 0,
														overflow: "hidden",
														textOverflow: "ellipsis",
														whiteSpace: "nowrap",
													},
													onClick: () => toggleGroup(grp.platform),
												}),
												h("span", null, grp.label),
												h(
													"svg",
													{
														width: "12",
														height: "12",
														viewBox: "0 0 24 24",
														fill: "none",
														stroke: "currentColor",
														strokeWidth: "2",
														strokeLinecap: "round",
														strokeLinejoin: "round",
														style: { transform: collapsed[grp.platform] ? "rotate(-90deg)" : "none", opacity: 0.7 },
													},
													h("polyline", { points: "6 9 12 15 18 9" }),
												),
											),
											h(
												"button",
												withFocus({
													type: "button",
													style: { ...rowActBtn, opacity: 0.5 },
													title: `新建${grp.label}聊天窗口`,
													onClick: () => void createAndOpen(grp.platform, grp.chatId),
												}),
												"+",
											),
										),
										!collapsed[grp.platform]
											? grp.windows.map((s) =>
													h(
														"div",
														{
															key: s.sessionId,
															className: "dmn-sb-row",
															"data-menu-open": menuId === s.sessionId ? "1" : "0",
															onContextMenu: (e) => {
																e.preventDefault();
																openMenuAt(s.sessionId, { top: e.clientY, bottom: e.clientY, left: e.clientX, right: e.clientX + 120 });
															},
															style: {
																position: "relative",
																width: "100%",
																minWidth: 0,
																height: "30px",
																minHeight: "30px",
																display: "flex",
																alignItems: "center",
																boxSizing: "border-box",
																padding: `0 ${T.space[3]}`,
																borderRadius: T.radius.sm,
																background: selectedId === s.sessionId ? T.color.bgLayer2 : "transparent",
															},
														},
														renamingId === s.sessionId
															? h(
																	"div",
																	{ style: { display: "flex", alignItems: "center", gap: T.space[1], width: "100%", minWidth: 0 } },
																	h("input", {
																		type: "text",
																		value: renameVal,
																		autoFocus: true,
																		style: {
																			flex: 1,
																			minWidth: 0,
																			font: "inherit",
																			fontSize: T.font.xs,
																			padding: `${T.space[1]} ${T.space[2]}`,
																			borderRadius: T.radius.xs,
																			border: `1px solid ${T.border.base}`,
																			background: T.color.bgBase,
																			color: T.color.text,
																		},
																		onChange: (e) => setRenameVal(e.target.value),
																		onKeyDown: (e) => {
																			if (e.key === "Enter" && renameVal.trim()) {
																				void quickAction({ action: "rename_window", sessionId: s.sessionId, title: renameVal.trim() });
																				setRenamingId("");
																			} else if (e.key === "Escape") {
																				setRenamingId("");
																			}
																		},
																	}),
																	h(
																		"button",
																		withFocus({
																			type: "button",
																			style: { ...ghostBtn, padding: `0 ${T.space[2]}`, fontSize: T.font.xs, flexShrink: 0 },
																			onClick: () => {
																				if (renameVal.trim()) void quickAction({ action: "rename_window", sessionId: s.sessionId, title: renameVal.trim() });
																				setRenamingId("");
																			},
																		}),
																		"✓",
																	),
																)
															: h(
																	"div",
																	{ style: { display: "flex", alignItems: "center", gap: T.space[2], width: "100%", minWidth: 0 } },
																	h(
																		"button",
																		withFocus({
																			type: "button",
																			title: `${s.title || `${platformBadge(s.platform)}对话`}${s.active ? "（当前接收新消息）" : ""}`,
																			style: {
																				display: "flex",
																				alignItems: "center",
																				gap: T.space[2],
																				flex: 1,
																				minWidth: 0,
																				padding: 0,
																				border: "none",
																				background: "transparent",
																				color: selectedId === s.sessionId || unreadIds[s.sessionId] ? T.color.text : T.color.textSecondary,
																				cursor: "pointer",
																				textAlign: "left",
																				font: "inherit",
																				fontSize: T.font.md,
																				fontWeight: selectedId === s.sessionId || unreadIds[s.sessionId] ? 500 : 400,
																			},
																			onClick: (e) => {
																				e.currentTarget?.blur?.();
																				void openSession(s.sessionId);
																			},
																		}),
																		unreadIds[s.sessionId]
																			? h(UiStatusDot, { tone: "success", size: 6 })
																			: s.active
																				? h(
																						"svg",
																						{
																							width: "13",
																							height: "13",
																							viewBox: "0 0 24 24",
																							fill: "none",
																							stroke: T.color.textTertiary,
																							strokeWidth: "1.8",
																							strokeLinecap: "round",
																							strokeLinejoin: "round",
																							style: { flexShrink: 0 },
																						},
																						h("circle", { cx: "12", cy: "12", r: "9" }),
																						h("polyline", { points: "12 7 12 12 15 14" }),
																					)
																				: h("span", { style: { width: "13px", flexShrink: 0 } }),
																		h("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, flex: 1 } }, s.title || `${platformBadge(s.platform)}对话`),
																	),
																	h(
																		"span",
																		{ className: "dmn-sb-time", style: { fontSize: T.font.xs, color: T.color.textTertiary, flexShrink: 0 } },
																		fmtRelative(s.lastActiveAt),
																	),
																	h(
																		"span",
																		{ className: "dmn-sb-actions", style: { alignItems: "center", gap: T.space[1], flexShrink: 0 } },
																		h(
																			"button",
																			withFocus({
																				type: "button",
																				"aria-label": "更多操作",
																				title: "更多操作",
																				style: rowActBtn,
																				onClick: (e) => {
																					e.stopPropagation();
																					const rect = e.currentTarget.getBoundingClientRect();
																					e.currentTarget?.blur?.();
																					openMenuAt(s.sessionId, rect);
																				},
																			}),
																			"⋯",
																		),
																		h(
																			"button",
																			withFocus({
																				type: "button",
																				"aria-label": "归档窗口",
																				title: "归档窗口",
																				style: rowActBtn,
																				onClick: (e) => {
																					e.stopPropagation();
																					void quickAction({ action: "archive_window", sessionId: s.sessionId });
																				},
																			}),
																			h(
																				"svg",
																				{ width: "13", height: "13", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" },
																				h("rect", { x: "3", y: "4", width: "18", height: "4", rx: "1" }),
																				h("path", { d: "M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" }),
																				h("line", { x1: "10", y1: "12", x2: "14", y2: "12" }),
																			),
																		),
																		h(
																			"button",
																			withFocus({
																				type: "button",
																				"aria-label": s.active ? "当前接收消息" : "设为当前接收窗口",
																				title: s.active ? "当前接收消息" : "设为当前接收窗口",
																				style: { ...rowActBtn, color: s.active ? T.color.text : T.color.textTertiary },
																				onClick: (e) => {
																					e.stopPropagation();
																					e.currentTarget?.blur?.();
																					if (!s.active) void quickAction({ action: "switch_window", sessionId: s.sessionId });
																				},
																			}),
																			h(
																				"svg",
																				{ width: "13", height: "13", viewBox: "0 0 24 24", fill: s.active ? "currentColor" : "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" },
																				h("path", { d: "M12 17v5" }),
																				h("path", { d: "M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" }),
																			),
																		),
																	),
																),
														menuId === s.sessionId && menuPos
															? h(
																	"div",
																	{
																		"data-dmn-sb-menu": "",
																		style: {
																			position: "fixed",
																			left: `${menuPos.left}px`,
																			...(menuPos.top !== undefined ? { top: `${menuPos.top}px` } : {}),
																			maxHeight: `calc(100vh - ${menuPos.top + 8}px)`,
																			overflowY: "auto",
																			boxSizing: "border-box",
																			zIndex: 9999,
																			minWidth: "116px",
																			padding: T.space[1],
																			borderRadius: T.radius.md,
																			background: T.color.bgBase,
																			border: `1px solid ${T.border.base}`,
																			boxShadow: T.shadow.pop,
																			display: "flex",
																			flexDirection: "column",
																			gap: T.space[1],
																		},
																	},
																	!s.active
																		? h(
																				"button",
																				withFocus({
																					type: "button",
																					className: "dmn-ghost",
																					style: { ...ghostBtn, border: "none", justifyContent: "flex-start", width: "100%", fontSize: T.font.xs },
																					onClick: () => {
																						setMenuId("");
																						void quickAction({ action: "switch_window", sessionId: s.sessionId });
																					},
																				}),
																				"设为当前",
																			)
																		: null,
																	h(
																		"button",
																		withFocus({
																			type: "button",
																			className: "dmn-ghost",
																			style: { ...ghostBtn, border: "none", justifyContent: "flex-start", width: "100%", fontSize: T.font.xs },
																			onClick: () => {
																				setMenuId("");
																				setRenamingId(s.sessionId);
																				setRenameVal(s.title || "");
																			},
																		}),
																		"重命名",
																	),
																	confirmDeleteId === s.sessionId
																		? h(
																				"button",
																				withFocus({
																					type: "button",
																					className: "dmn-ghost",
																					style: { ...ghostBtn, border: "none", justifyContent: "flex-start", width: "100%", fontSize: T.font.xs, color: T.color.danger, fontWeight: 600 },
																					onClick: () => {
																						setConfirmDeleteId("");
																						setMenuId("");
																						void quickAction({ action: "delete_window", sessionId: s.sessionId });
																					},
																				}),
																				"确认删除？",
																			)
																		: h(
																				"button",
																				withFocus({
																					type: "button",
																					className: "dmn-ghost",
																					style: { ...ghostBtn, border: "none", justifyContent: "flex-start", width: "100%", fontSize: T.font.xs, color: T.color.danger },
																					onClick: () => setConfirmDeleteId(s.sessionId),
																				}),
																				"删除",
																			),
																)
															: null,
													),
												)
											: null,
									),
								),
				);
			}

			const sync = () => {
				if (wrappedEntry) return;
				let entries;
				try {
					entries = readSlot.call(slots, "sidebar.workspaces");
				} catch {
					return;
				}
				if (!Array.isArray(entries) || entries.length === 0) return;
				const official = entries.find((e) => e && typeof e.component === "function" && !e.component.__dshNativeTabWrapped && !e.component.__muninnChannelWrapped);
				if (!official) return;
				originalComp = official.component;
				const OrigTree = originalComp;

				function MuninnWorkspaceChannelShell(innerProps) {
					const [tab, setTab] = react.useState(() => {
						const saved = storageGet("dsh-muninn:sidebar-tab", "work");
						return saved === "channels" ? "channels" : "work";
					});
					const switchTab = (next) => {
						storageSet("dsh-muninn:sidebar-tab", next);
						setTab(next);
					};
					const hostOpen = innerProps && (typeof innerProps.openSession === "function" ? innerProps.openSession : typeof innerProps.open === "function" ? innerProps.open : undefined);
					const tabStyle = (active) => ({
						flex: 1,
						minWidth: 0,
						padding: `${T.space[1]} ${T.space[2]}`,
						borderRadius: T.radius.sm,
						border: "none",
						background: active ? T.color.bgBase : "transparent",
						color: active ? T.color.text : T.color.textTertiary,
						fontWeight: active ? 600 : 400,
						fontSize: T.font.xs,
						cursor: "pointer",
						font: "inherit",
						boxShadow: active ? T.shadow.card : "none",
					});
					const openGatewayPanel = () => {
						requestOpenConnect();
						try {
							const lf = layoutFace || ctx.layout || ctx.get?.("layout");
							if (lf && typeof lf.selectPanel === "function") lf.selectPanel(PANEL_ID);
						} catch {
							/* ignore */
						}
					};
					return h(
						"div",
						{
							style: {
								width: "100%",
								maxWidth: "100%",
								minWidth: 0,
								boxSizing: "border-box",
								display: "flex",
								flexDirection: "column",
								gap: T.space[2],
							},
						},
						h(
							"div",
							{
								style: {
									display: "flex",
									alignItems: "center",
									gap: T.space[1],
									padding: T.space[1],
									margin: `0 ${T.space[2]}`,
									width: "calc(100% - 8px)",
									boxSizing: "border-box",
									borderRadius: T.radius.md,
									background: T.color.bgLayer1,
									border: `1px solid ${T.border.subtle}`,
								},
							},
							h("button", withFocus({ type: "button", style: tabStyle(tab === "work"), onClick: () => switchTab("work") }), "工作"),
							h("button", withFocus({ type: "button", style: tabStyle(tab === "channels"), onClick: () => switchTab("channels") }), "频道"),
						),
						tab === "channels" ? h(SidebarChannelPanel, { onOpenGateway: openGatewayPanel, hostOpenSession: hostOpen }) : h(OrigTree, innerProps),
					);
				}

				MuninnWorkspaceChannelShell.__muninnChannelWrapped = true;
				MuninnWorkspaceChannelShell.__dshNativeTabWrapped = true;
				MuninnWorkspaceChannelShell.__dshNativeTabOriginal = originalComp;
				official.component = MuninnWorkspaceChannelShell;
				wrappedEntry = official;
			};

			sync();
			const unsub = typeof slots.subscribe === "function" ? slots.subscribe("sidebar.workspaces", sync) : () => {};
			let tries = 0;
			const timer = window.setInterval(() => {
				sync();
				if (wrappedEntry || ++tries >= 16) window.clearInterval(timer);
			}, 300);
			return () => {
				window.clearInterval(timer);
				try {
					unsub();
				} catch {
					/* ignore */
				}
				if (wrappedEntry && originalComp) {
					wrappedEntry.component = originalComp;
					wrappedEntry = null;
					originalComp = null;
				}
			};
		}

		/* ----------------- 顶栏重启按钮（合并优化自 dsh-topbar-restart） ----------------- */
		function registerTopbarRestartClient() {
			if (typeof document === "undefined" || typeof window === "undefined") return () => {};
			if (document.getElementById("dsh-topbar-restart-host") || document.getElementById("dmn-topbar-restart-host")) {
				return () => {};
			}
			const RESTART_API = "api/dsh-memory-notes/restart";
			const ICON_SVG =
				'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
				'<polyline points="23 4 23 10 17 10"></polyline>' +
				'<path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>' +
				"</svg>";

			let disposed = false;
			let state = "idle"; // 'idle' | 'armed' | 'busy' | 'error'
			let bootToken = null;
			let skipConfirm = false;
			let lastError = "";
			let busySecs = 0;
			let confirmTimer = 0;
			let errorTimer = 0;
			let busyTimer = 0;
			let toastTimer = 0;
			let supported = true;

			const host = document.createElement("div");
			host.id = "dmn-topbar-restart-host";
			host.hidden = true;
			const divider = document.createElement("span");
			divider.className = "dmn-tr-divider";
			const button = document.createElement("button");
			button.type = "button";
			button.className = "dmn-tr-btn";
			button.setAttribute("data-state", "idle");
			const iconEl = document.createElement("span");
			iconEl.innerHTML = ICON_SVG;
			const labelEl = document.createElement("span");
			labelEl.textContent = "重启";
			button.append(iconEl, labelEl);
			host.append(divider, button);

			const toast = document.createElement("div");
			toast.id = "dmn-topbar-restart-toast";
			toast.setAttribute("role", "status");
			toast.setAttribute("aria-live", "polite");

			const say = (msg, sticky = false) => {
				if (disposed) return;
				toast.textContent = msg;
				toast.setAttribute("data-visible", "1");
				window.clearTimeout(toastTimer);
				if (!sticky) {
					toastTimer = window.setTimeout(() => toast.setAttribute("data-visible", "0"), 6000);
				}
			};
			const quiet = () => {
				window.clearTimeout(toastTimer);
				toast.setAttribute("data-visible", "0");
			};

			const paint = () => {
				if (disposed) return;
				button.setAttribute("data-state", state);
				if (state === "idle") {
					labelEl.textContent = "重启";
					button.title = skipConfirm
						? "重启 DSH（Ctrl+Alt+R · 右键恢复二次确认）"
						: "重启 DSH（Ctrl+Alt+R · 右键以后不再询问）";
				} else if (state === "armed") {
					labelEl.textContent = "再点一次";
					button.title = "再点一次确认重启 DSH（会中断进行中的回合）";
				} else if (state === "busy") {
					labelEl.textContent = `重启中 ${busySecs}s`;
					button.title = "正在重启 DSH，启动完成后页面将自动载入…";
				} else {
					labelEl.textContent = "失败";
					button.title = lastError ? `重启失败：${lastError}` : "重启失败，点击重试";
				}
			};

			const setState = (next) => {
				state = next;
				window.clearTimeout(confirmTimer);
				window.clearTimeout(errorTimer);
				if (busyTimer) {
					window.clearInterval(busyTimer);
					busyTimer = 0;
				}
				if (next === "busy") {
					busySecs = 1;
					busyTimer = window.setInterval(() => {
						if (disposed || state !== "busy") return;
						busySecs += 1;
						paint();
					}, 1000);
				} else if (next === "armed") {
					confirmTimer = window.setTimeout(() => {
						if (state === "armed") {
							setState("idle");
							quiet();
						}
					}, 5000);
				} else if (next === "error") {
					errorTimer = window.setTimeout(() => {
						if (state === "error") {
							setState("idle");
							quiet();
						}
					}, 8000);
				}
				paint();
			};

			const fail = (msg) => {
				lastError = msg;
				say(msg);
				setState("error");
			};

			const waitForReturn = async (oldToken) => {
				const deadline = Date.now() + 90_000;
				await new Promise((r) => window.setTimeout(r, 1400));
				while (!disposed && Date.now() < deadline) {
					try {
						const info = await fetchJson(`${RESTART_API}/info`);
						if (info && info.token && info.token !== oldToken) {
							window.location.reload();
							return;
						}
						if (info && info.restartFailed) {
							fail(info.restartFailed);
							return;
						}
					} catch {
						/* 重启期间连接断开属正常现象 */
					}
					await new Promise((r) => window.setTimeout(r, 800));
				}
				if (!disposed) fail("等待新进程超时，请手动重新打开 DSH。");
			};

			const triggerRestart = async () => {
				setState("busy");
				say("正在重启 DSH，完成后页面将自动刷新…", true);
				try {
					const res = await fetch(`${RESTART_API}/trigger`, {
						method: "POST",
						headers: { accept: "application/json" },
					});
					const data = await res.json().catch(() => ({}));
					if (!res.ok || data.ok === false) {
						fail(data.error || `重启请求失败 (${res.status})`);
						return;
					}
					const oldToken = data.token || bootToken;
					void waitForReturn(oldToken);
				} catch (err) {
					fail((err && err.message) || "无法连接本地重启接口");
				}
			};

			const onActivate = () => {
				if (state === "busy") return;
				if (state === "armed" || skipConfirm) {
					void triggerRestart();
				} else {
					setState("armed");
					say("再点一次确认重启 DSH（5 秒内有效）");
				}
			};

			button.addEventListener("click", onActivate);
			button.addEventListener("contextmenu", (e) => {
				e.preventDefault();
				if (state === "busy") return;
				const next = !skipConfirm;
				skipConfirm = next;
				paint();
				say(next ? "已开启点击直接重启（右键可恢复二次确认）" : "已恢复重启前二次确认");
				void fetch(`${RESTART_API}/prefs`, {
					method: "POST",
					headers: { "content-type": "application/json", accept: "application/json" },
					body: JSON.stringify({ skipConfirm: next }),
				}).catch(() => {});
			});

			const onKeyDown = (e) => {
				if (e.ctrlKey && e.altKey && !e.shiftKey && String(e.key || "").toLowerCase() === "r") {
					if (host.hidden) return;
					e.preventDefault();
					onActivate();
				}
			};
			window.addEventListener("keydown", onKeyDown);

			const findStrip = () => {
				for (const menuHost of document.querySelectorAll("[data-windows-menu]")) {
					const shadow = menuHost.shadowRoot;
					if (!shadow) continue;
					const bar = shadow.querySelector('[role="menubar"]');
					if (!bar) continue;
					const rect = menuHost.getBoundingClientRect();
					if (rect.width <= 0 || rect.height <= 0) continue;
					return { bar, rect };
				}
				return null;
			};

			const beforeConversationHeaderRight = () => {
				// 会话头部最右侧是 corner 槽位，其左边紧挨 utilities（可能为空）。按钮放在它们左侧。
				const corner = document.querySelector("[data-conversation-header-corner]");
				if (corner) {
					for (const el of [corner.previousElementSibling, corner]) {
						if (!el) continue;
						const rect = el.getBoundingClientRect();
						if (rect.width > 0 && rect.height > 0 && rect.top < 120) {
							return { mode: "before", right: rect.left - 10, top: rect.top, height: rect.height };
						}
					}
				}
				return { mode: "before", right: window.innerWidth - 16, top: 11, height: 28 };
			};

			const findDarwinAnchor = () => {
				if (document.documentElement.getAttribute("data-platform") !== "darwin") return null;
				const leading = document.querySelector("[data-shell-leading]");
				// 侧栏收起：DSH 把“展开侧栏 / 新会话”挪到红绿灯右侧的 leading 座；顶栏空间要被会话标题占用，
				// 所以把重启键挂在会话头部右侧工具按钮的左边（全局面板没有会话头时退回到窗口右上角）。
				if (leading && !leading.hasAttribute("inert")) {
					const rect = leading.getBoundingClientRect();
					if (rect.width > 0 && rect.height > 0) return beforeConversationHeaderRight();
				}
				// 侧栏展开：贴在侧栏右上角的收起按钮左侧。
				const toggle = document.querySelector("[data-sidebar-toggle]");
				if (toggle) {
					const rect = toggle.getBoundingClientRect();
					if (rect.width > 0 && rect.height > 0 && rect.top < 80) {
						return { mode: "before", right: rect.left - 6, top: rect.top, height: Math.max(28, rect.height) };
					}
				}
				return null;
			};

			const tickPlace = () => {
				if (disposed) return;
				if (!supported) {
					host.hidden = true;
					return;
				}
				// 如果旧版独立插件已挂载，主动隐藏避免双按钮重复
				if (document.getElementById("dsh-topbar-restart-host")) {
					host.hidden = true;
					return;
				}
				// macOS：DSH 没有 Windows 菜单条。侧栏展开时贴在侧栏右上角收起按钮的左侧；
				// 侧栏收起时接在 DSH 自带的“展开侧栏 / 新会话”按钮右侧（红绿灯之后）。
				const anchor = findDarwinAnchor();
				if (anchor) {
					host.hidden = false;
					host.style.right = "auto";
					if (anchor.mode === "after") {
						host.style.left = `${Math.round(anchor.left)}px`;
					} else {
						host.style.left = "auto";
						host.style.right = `${Math.max(4, Math.round(window.innerWidth - anchor.right))}px`;
					}
					const height = Math.max(28, Math.round(anchor.height));
					const top = Math.max(0, Math.round(anchor.top + (anchor.height - height) / 2));
					host.style.top = `${top}px`;
					host.style.height = `${height}px`;
					return;
				}
				if (document.documentElement.getAttribute("data-platform") === "darwin") {
					host.hidden = true;
					return;
				}
				const strip = findStrip();
				if (!strip) {
					host.hidden = true;
					return;
				}
				let right = null;
				for (const child of strip.bar.children) {
					const box = child.getBoundingClientRect();
					if (box.width > 0 && box.height > 0 && (right === null || box.right > right)) right = box.right;
				}
				const left = (right === null ? strip.rect.right : right) + 4;
				const height = Math.max(28, Math.round(strip.rect.height));
				const top = Math.max(0, Math.round(strip.rect.top + (strip.rect.height - height) / 2));
				host.style.right = "auto";
				host.style.left = `${Math.round(left)}px`;
				host.style.top = `${top}px`;
				host.style.height = `${height}px`;
				host.hidden = false;
				if (top < 44 && left + host.offsetWidth > window.innerWidth - 144) host.hidden = true;
			};

			const mountDom = () => {
				if (disposed || !document.body) return;
				document.body.append(host, toast);
				paint();
				tickPlace();
				void fetchJson(`${RESTART_API}/info`)
					.then((info) => {
						if (info && info.token) bootToken = info.token;
						supported = !(info && info.available === false);
						if (!supported) host.hidden = true;
						else tickPlace();
					})
					.catch(() => {});
				void fetchJson(`${RESTART_API}/prefs`)
					.then((p) => {
						if (p && typeof p.skipConfirm === "boolean") {
							skipConfirm = p.skipConfirm;
							paint();
						}
					})
					.catch(() => {});
			};

			if (document.body) mountDom();
			else document.addEventListener("DOMContentLoaded", mountDom, { once: true });

			const trackTimer = window.setInterval(tickPlace, 500);
			return () => {
				disposed = true;
				window.clearInterval(trackTimer);
				window.clearTimeout(confirmTimer);
				window.clearTimeout(errorTimer);
				window.clearTimeout(toastTimer);
				if (busyTimer) window.clearInterval(busyTimer);
				window.removeEventListener("keydown", onKeyDown);
				try {
					host.remove();
					toast.remove();
				} catch {
					/* ignore */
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
				disposers.push(registerSidebarChannelSwitcher(ctx));
			} catch (err) {
				console.warn("[dsh-memory-notes] sidebar channel switcher failed:", err);
			}
			try {
				disposers.push(injectScopedStyles());
			} catch {
				/* ignore */
			}
			try {
				disposers.push(registerTopbarRestartClient());
			} catch (err) {
				console.warn("[dsh-memory-notes] topbar restart mount failed:", err);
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
		exports.__test = { PAGE_SIZE, sameState, PanelErrorBoundary, SkillsView, GatewayView, SettingsView, SchedulesView, collapseScheduleSteps, draftFromJob, schedulePayload, scheduleTimeout, formatScheduleTrigger, formatScheduleNextRun, scheduleStatusMeta, formatDurationMs, clipSkillDesc, formatRelativeTime, smartTitle, runBidirectionalTreeLayout, turnBarLabel, TurnMemoryBar, saveTargets, SaveToMemoryAction };
		return module.exports;
	},
});
