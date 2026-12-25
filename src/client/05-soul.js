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
