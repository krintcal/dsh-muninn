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
