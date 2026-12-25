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
