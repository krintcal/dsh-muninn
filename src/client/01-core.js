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
