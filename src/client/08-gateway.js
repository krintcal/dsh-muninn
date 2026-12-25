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
