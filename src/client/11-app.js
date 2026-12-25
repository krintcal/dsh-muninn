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
