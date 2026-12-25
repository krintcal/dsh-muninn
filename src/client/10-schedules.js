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
