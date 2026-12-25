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
