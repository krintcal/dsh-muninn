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
