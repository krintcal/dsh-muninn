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
