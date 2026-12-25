		/* -------- Claude Editorial Thought Network (SVG Ink + Crisp Pills) & Bento -------- */

		function seed01(seed) {
			const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
			return v - Math.floor(v);
		}

		// 有机力导向思维网络布局（专为文字胶囊防重叠优化，沉静、舒展、无同心圆）
		function runEditorialNetworkLayout(nodes, edges, filterTrack) {
			const visible = nodes.filter((n) => n.target === "soul" || !filterTrack || n.target === filterTrack);
			const n = visible.length;
			if (n === 0) return { simNodes: [], links: [], bounds: { minX: -260, maxX: 260, minY: -180, maxY: 180 } };

			const trackAngle = new Map();
			TRACK_META.forEach((m, idx) => {
				trackAngle.set(m.key, -Math.PI / 2 + (idx / TRACK_META.length) * Math.PI * 2 + (idx % 2 ? 0.16 : -0.14));
			});

			const degreeMap = new Map();
			for (const e of edges) {
				degreeMap.set(e.source, (degreeMap.get(e.source) || 0) + 1);
				degreeMap.set(e.target, (degreeMap.get(e.target) || 0) + 1);
			}

			const simNodes = visible.map((node, i) => {
				const isSoul = node.target === "soul";
				const deg = degreeMap.get(node.id) || 0;
				const ang = (trackAngle.get(node.target) || 0) + (seed01(i * 5.7 + 1.3) - 0.5) * 1.15;
				const dist = isSoul ? 0 : 145 + seed01(i * 9.1 + 2.7) * 185;
				return {
					id: node.id,
					node,
					target: node.target,
					isSoul,
					degree: deg,
					w: isSoul ? 108 : 168,
					h: isSoul ? 38 : 32,
					x: isSoul ? 0 : Math.cos(ang) * dist,
					y: isSoul ? 0 : Math.sin(ang) * dist,
					vx: 0,
					vy: 0,
				};
			});

			const idxById = new Map(simNodes.map((sn, i) => [sn.id, i]));
			const links = [];
			const seen = new Set();

			// 1. 语义关联脉络（强引力）
			for (const e of edges) {
				const si = idxById.get(e.source);
				const ti = idxById.get(e.target);
				if (si === undefined || ti === undefined || si === ti) continue;
				const key = si < ti ? `${si}:${ti}` : `${ti}:${si}`;
				if (seen.has(key)) continue;
				seen.add(key);
				links.push({ source: si, target: ti, kind: "semantic", strength: 0.04, rest: 155 });
			}

			// 2. 同轨轻脉络（让每条记忆自然融入整体网络，避免孤岛）
			const soulIdx = idxById.get("soul:core");
			const byTrack = new Map();
			simNodes.forEach((sn, idx) => {
				if (sn.isSoul) return;
				if (!byTrack.has(sn.target)) byTrack.set(sn.target, []);
				byTrack.get(sn.target).push(idx);
			});
			for (const [, indices] of byTrack) {
				if (indices.length === 0) continue;
				indices.sort((a, b) => (simNodes[b].degree + (simNodes[b].node.pinned ? 2 : 0)) - (simNodes[a].degree + (simNodes[a].node.pinned ? 2 : 0)));
				const anchor = indices[0];
				if (soulIdx !== undefined) {
					const key = soulIdx < anchor ? `${soulIdx}:${anchor}` : `${anchor}:${soulIdx}`;
					if (!seen.has(key)) {
						seen.add(key);
						links.push({ source: soulIdx, target: anchor, kind: "vein", strength: 0.024, rest: 175 });
					}
				}
				for (let k = 1; k < indices.length; k += 1) {
					const child = indices[k];
					const parent = k > 2 ? indices[Math.floor((k - 1) / 2)] : anchor;
					const key = parent < child ? `${parent}:${child}` : `${child}:${parent}`;
					if (!seen.has(key)) {
						seen.add(key);
						links.push({ source: parent, target: child, kind: "vein", strength: 0.02, rest: 148 });
					}
				}
			}

			// 160 步椭圆防碰撞力导向（横向更宽以容纳文字胶囊，绝不相互遮挡）
			const ITERS = 160;
			for (let iter = 0; iter < ITERS; iter += 1) {
				const cooling = 1 - iter / ITERS;
				for (let i = 0; i < n; i += 1) {
					for (let j = i + 1; j < n; j += 1) {
						const a = simNodes[i];
						const b = simNodes[j];
						let dx = b.x - a.x;
						let dy = b.y - a.y;
						const minDx = (a.w + b.w) * 0.5 + 18;
						const minDy = (a.h + b.h) * 0.5 + 16;
						if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
							if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
								dx = (seed01(i * 11 + j) - 0.5) * 8;
								dy = (seed01(j * 13 + i) - 0.5) * 8;
							}
							const ox = (minDx - Math.abs(dx)) * (dx >= 0 ? 1 : -1) * 0.14;
							const oy = (minDy - Math.abs(dy)) * (dy >= 0 ? 1 : -1) * 0.22;
							if (!a.isSoul) {
								a.vx -= ox;
								a.vy -= oy;
							}
							if (!b.isSoul) {
								b.vx += ox;
								b.vy += oy;
							}
						} else {
							const d2 = dx * dx + dy * dy + 240;
							const d = Math.sqrt(d2);
							const rep = 3400 / d2;
							const fx = (dx / d) * rep;
							const fy = (dy / d) * rep;
							if (!a.isSoul) {
								a.vx -= fx;
								a.vy -= fy;
							}
							if (!b.isSoul) {
								b.vx += fx;
								b.vy += fy;
							}
						}
					}
				}

				for (const lk of links) {
					const a = simNodes[lk.source];
					const b = simNodes[lk.target];
					const dx = b.x - a.x;
					const dy = b.y - a.y;
					const d = Math.sqrt(dx * dx + dy * dy) || 1;
					const f = (d - lk.rest) * lk.strength;
					const fx = (dx / d) * f;
					const fy = (dy / d) * f;
					if (!a.isSoul) {
						a.vx += fx;
						a.vy += fy;
					}
					if (!b.isSoul) {
						b.vx -= fx;
						b.vy -= fy;
					}
				}

				for (const sn of simNodes) {
					if (sn.isSoul) {
						sn.x = 0;
						sn.y = 0;
						continue;
					}
					sn.vx -= sn.x * 0.004;
					sn.vy -= sn.y * 0.004;
					sn.vx *= 0.82;
					sn.vy *= 0.82;
					const step = 0.4 + 0.6 * cooling;
					sn.x += Math.max(-24, Math.min(24, sn.vx * step));
					sn.y += Math.max(-24, Math.min(24, sn.vy * step));
				}
			}

			let minX = -140;
			let maxX = 140;
			let minY = -120;
			let maxY = 120;
			for (const sn of simNodes) {
				minX = Math.min(minX, sn.x - sn.w / 2);
				maxX = Math.max(maxX, sn.x + sn.w / 2);
				minY = Math.min(minY, sn.y - sn.h / 2);
				maxY = Math.max(maxY, sn.y + sn.h / 2);
			}
			return {
				simNodes,
				links,
				bounds: { minX: minX - 40, maxX: maxX + 40, minY: minY - 40, maxY: maxY + 40 },
			};
		}

		function smartTitle(text, max = 24) {
			const clean = String(text ?? "")
				.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
				.replace(/[`*_~]/g, "")
				.replace(/(?:^|\n)\s*#+\s*/g, " ")
				.replace(/(?:^|\n)\s*[-*+]\s+/g, " ")
				.replace(/\s+/g, " ")
				.trim();
			if (!clean) return { topic: "未命名记忆", sub: "", full: "" };
			const colonIdx = clean.search(/[：:]/);
			if (colonIdx >= 2 && colonIdx <= 14) {
				const topic = clean.slice(0, colonIdx).trim();
				const rest = clean.slice(colonIdx + 1).trim();
				const sub = rest.length > 18 ? `${rest.slice(0, 17)}…` : rest;
				return { topic, sub, full: clean };
			}
			const punctIdx = clean.search(/[。；，,;]/);
			if (punctIdx >= 4 && punctIdx <= max) {
				return { topic: clean.slice(0, punctIdx).trim(), sub: "", full: clean };
			}
			const topic = clean.length <= max ? clean : `${clean.slice(0, max - 1)}…`;
			return { topic, sub: "", full: clean };
		}

		function trackSoftBg(target) {
			const map = {
				memory: T.palette.memorySoft,
				user: T.palette.userSoft,
				key: T.palette.keySoft,
				project: T.palette.projectSoft,
				daily: T.palette.dailySoft,
			};
			return map[target] || T.palette.accentSoft;
		}

		// P0：双向水平树（XMind 式）—— SOUL 居中、轨道按条数左右平衡、叶子定高竖排零重叠
		function runBidirectionalTreeLayout(nodes, edges, filterTrack, expandedLogs = {}, logShowAll = {}) {
			const soulNode = nodes.find((n) => n.target === "soul") || null;
			const memNodes = nodes.filter((n) => n.target !== "soul");
			const byTrack = new Map();
			for (const n of memNodes) {
				const list = byTrack.get(n.target) || [];
				list.push(n);
				byTrack.set(n.target, list);
			}

			const activeTracks = TRACK_META.filter((m) => {
				if (filterTrack) return m.key === filterTrack && (byTrack.get(m.key)?.length || 0) > 0;
				return (byTrack.get(m.key)?.length || 0) > 0;
			});

			const ROW_H = 36;
			const ROW_GAP = 8;
			const GROUP_GAP = 24;
			const SOUL_W = 120;
			const SOUL_H = 42;
			const HUB_W = 132;
			const HUB_H = 36;
			const LEAF_W = 240;

			const simNodes = [];
			const links = [];
			if (soulNode) {
				simNodes.push({
					id: soulNode.id,
					node: soulNode,
					target: "soul",
					isSoul: true,
					isHub: false,
					side: 0,
					w: SOUL_W,
					h: SOUL_H,
					x: 0,
					y: 0,
				});
			}
			const soulIdx = soulNode ? 0 : -1;

			// 为每个轨道计算可见条目与块高，再按高度贪心分配左右两侧（单轨筛选全放右侧）
			const groups = activeTracks.map((meta) => {
				const allList = byTrack.get(meta.key) || [];
				const isLogTrack = meta.key === "project" || meta.key === "daily";
				const collapsed = !filterTrack && isLogTrack && !expandedLogs[meta.key];
				let visibleList = collapsed ? [] : allList;
				let hiddenMore = 0;
				if (!collapsed && isLogTrack && !logShowAll[meta.key] && allList.length > 8) {
					visibleList = allList.slice(0, 8);
					hiddenMore = allList.length - 8;
				}
				const leafSlots = visibleList.length + (hiddenMore > 0 ? 1 : 0);
				const blockH = collapsed ? HUB_H : Math.max(HUB_H, leafSlots * (ROW_H + ROW_GAP) - ROW_GAP);
				return { meta, allList, visibleList, hiddenMore, collapsed, isLogTrack, blockH };
			});

			const leftGroups = [];
			const rightGroups = [];
			let leftH = 0;
			let rightH = 0;
			if (filterTrack) {
				for (const g of groups) rightGroups.push(g);
			} else {
				const sorted = [...groups].sort((a, b) => b.blockH - a.blockH);
				for (const g of sorted) {
					if (rightH <= leftH) {
						rightGroups.push(g);
						rightH += g.blockH + GROUP_GAP;
					} else {
						leftGroups.push(g);
						leftH += g.blockH + GROUP_GAP;
					}
				}
			}

			const placeSide = (sideGroups, side) => {
				if (sideGroups.length === 0) return;
				const totalH = sideGroups.reduce((s, g) => s + g.blockH, 0) + (sideGroups.length - 1) * GROUP_GAP;
				let cursorY = -totalH / 2;
				const hubX = side * 172;
				const leafX = side * (172 + HUB_W / 2 + 54 + LEAF_W / 2);

				for (const g of sideGroups) {
					const hubY = cursorY + g.blockH / 2;
					const hubId = `hub:${g.meta.key}`;
					const hubIdx = simNodes.length;
					simNodes.push({
						id: hubId,
						node: { id: hubId, target: g.meta.key, label: g.meta.label, entry: `${g.meta.label}（共 ${g.allList.length} 条）`, isHub: true },
						target: g.meta.key,
						isSoul: false,
						isHub: true,
						collapsed: g.collapsed,
						isLogTrack: g.isLogTrack,
						count: g.allList.length,
						side,
						w: HUB_W,
						h: HUB_H,
						x: hubX,
						y: hubY,
					});
					if (soulIdx >= 0) {
						links.push({ source: soulIdx, target: hubIdx, kind: "hub", targetTrack: g.meta.key, side });
					}

					if (!g.collapsed) {
						const leafSlots = g.visibleList.length + (g.hiddenMore > 0 ? 1 : 0);
						const leavesTotalH = leafSlots * (ROW_H + ROW_GAP) - ROW_GAP;
						let leafY = hubY - leavesTotalH / 2 + ROW_H / 2;
						for (const item of g.visibleList) {
							const leafIdx = simNodes.length;
							simNodes.push({
								id: item.id,
								node: item,
								target: item.target,
								isSoul: false,
								isHub: false,
								side,
								w: LEAF_W,
								h: ROW_H,
								x: leafX,
								y: leafY,
							});
							links.push({ source: hubIdx, target: leafIdx, kind: "branch", targetTrack: g.meta.key, side });
							leafY += ROW_H + ROW_GAP;
						}
						if (g.hiddenMore > 0) {
							const moreId = `more:${g.meta.key}`;
							const moreIdx = simNodes.length;
							simNodes.push({
								id: moreId,
								node: { id: moreId, target: g.meta.key, label: `再显示 ${g.hiddenMore} 条`, isMore: true },
								target: g.meta.key,
								isSoul: false,
								isHub: false,
								isMore: true,
								side,
								w: LEAF_W,
								h: ROW_H,
								x: leafX,
								y: leafY,
							});
							links.push({ source: hubIdx, target: moreIdx, kind: "branch", targetTrack: g.meta.key, side });
						}
					}
					cursorY += g.blockH + GROUP_GAP;
				}
			};

			placeSide(leftGroups, -1);
			placeSide(rightGroups, 1);

			// 语义跨轨连线（默认隐藏，仅在 hover/选中某节点时高亮展示）
			const idxById = new Map(simNodes.map((sn, i) => [sn.id, i]));
			const seen = new Set();
			for (const e of edges) {
				const si = idxById.get(e.source);
				const ti = idxById.get(e.target);
				if (si === undefined || ti === undefined || si === ti) continue;
				if (simNodes[si].isSoul || simNodes[ti].isSoul) continue;
				const key = si < ti ? `${si}:${ti}` : `${ti}:${si}`;
				if (seen.has(key)) continue;
				seen.add(key);
				links.push({ source: si, target: ti, kind: "semantic" });
				if (seen.size >= 50) break;
			}

			let minX = -180;
			let maxX = 180;
			let minY = -120;
			let maxY = 120;
			for (const sn of simNodes) {
				minX = Math.min(minX, sn.x - sn.w / 2);
				maxX = Math.max(maxX, sn.x + sn.w / 2);
				minY = Math.min(minY, sn.y - sn.h / 2);
				maxY = Math.max(maxY, sn.y + sn.h / 2);
			}
			const visibleLeafCount = simNodes.filter((sn) => !sn.isSoul && !sn.isHub && !sn.isMore).length;
			const collapsedTracks = groups.filter((g) => g.collapsed).map((g) => g.meta.label);
			return {
				simNodes,
				links,
				visibleLeafCount,
				collapsedTracks,
				bounds: { minX: minX - 48, maxX: maxX + 48, minY: minY - 40, maxY: maxY + 40 },
			};
		}

		// 知识图谱布局：支持按轨道过滤，最高度节点居中 + 一级邻居环绕 + 外圈有序排布
		function runEntityGraphLayout(entityGraph, filterTrack = "") {
			const allRawNodes = Array.isArray(entityGraph && entityGraph.nodes) ? entityGraph.nodes : [];
			const rawNodes = filterTrack
				? allRawNodes.filter(
						(ent) =>
							(Array.isArray(ent.tracks) && ent.tracks.includes(filterTrack)) ||
							(Array.isArray(ent.facts) && ent.facts.some((f) => f && f.track === filterTrack)),
					)
				: allRawNodes;
			const keptIds = new Set(rawNodes.map((n) => n.id));
			const rawEdges = (Array.isArray(entityGraph && entityGraph.edges) ? entityGraph.edges : []).filter(
				(e) => keptIds.has(e.source) && keptIds.has(e.target),
			);
			if (rawNodes.length === 0) {
				return { simNodes: [], links: [], visibleLeafCount: 0, collapsedTracks: [], bounds: { minX: -240, maxX: 240, minY: -160, maxY: 160 } };
			}
			const centerEnt = rawNodes[0];
			const centerNeighbors = new Set();
			for (const e of rawEdges) {
				if (e.source === centerEnt.id) centerNeighbors.add(e.target);
				if (e.target === centerEnt.id) centerNeighbors.add(e.source);
			}
			const ring1 = rawNodes.slice(1).filter((e) => centerNeighbors.has(e.id)).slice(0, 10);
			const ring1Ids = new Set(ring1.map((e) => e.id));
			const ring2 = rawNodes.slice(1).filter((e) => !ring1Ids.has(e.id));

			const makeNode = (ent, x, y, isCenter) => ({
				id: ent.id,
				node: { ...ent, isEntity: true, target: ent.kind || "concept", entry: ent.name },
				target: ent.kind || "concept",
				isSoul: isCenter,
				isHub: false,
				isEntity: true,
				side: x >= 0 ? 1 : -1,
				w: Math.max(110, Math.min(188, ent.name.length * 10 + 58)),
				h: isCenter ? 40 : 32,
				x,
				y,
			});

			const simNodes = [makeNode(centerEnt, 0, 0, true)];
			ring1.forEach((ent, i) => {
				const ang = -Math.PI / 2 + (i / Math.max(1, ring1.length)) * Math.PI * 2;
				simNodes.push(makeNode(ent, Math.cos(ang) * 185, Math.sin(ang) * 165, false));
			});
			ring2.forEach((ent, i) => {
				const ang = -Math.PI / 2 + (i / Math.max(1, ring2.length)) * Math.PI * 2;
				const rx = 355 + (i % 2) * 44;
				const ry = 290 + (i % 2) * 36;
				simNodes.push(makeNode(ent, Math.cos(ang) * rx, Math.sin(ang) * ry, false));
			});

			const idxById = new Map(simNodes.map((sn, i) => [sn.id, i]));
			const links = [];
			for (const e of rawEdges) {
				const si = idxById.get(e.source);
				const ti = idxById.get(e.target);
				if (si === undefined || ti === undefined || si === ti) continue;
				links.push({ source: si, target: ti, kind: "entity" });
			}

			let minX = -180;
			let maxX = 180;
			let minY = -120;
			let maxY = 120;
			for (const sn of simNodes) {
				minX = Math.min(minX, sn.x - sn.w / 2);
				maxX = Math.max(maxX, sn.x + sn.w / 2);
				minY = Math.min(minY, sn.y - sn.h / 2);
				maxY = Math.max(maxY, sn.y + sn.h / 2);
			}
			return {
				simNodes,
				links,
				visibleLeafCount: simNodes.length,
				collapsedTracks: [],
				bounds: { minX: minX - 48, maxX: maxX + 48, minY: minY - 40, maxY: maxY + 40 },
			};
		}

		function MemoryMindMapView({ graph, soul, fullScreen, onOpenMemory, onOpenSoul }) {
			const stageRef = react.useRef(null);
			const [viewMode, setViewMode] = react.useState("entities"); // 'entities' (图谱) | 'bento' (总览)
			const [filterTrack, setFilterTrack] = react.useState("");
			const [bentoQuery, setBentoQuery] = react.useState("");
			const [expandedLogs, setExpandedLogs] = react.useState({ project: false, daily: false });
			const [logShowAll, setLogShowAll] = react.useState({ project: false, daily: false });
			const [hoveredId, setHoveredId] = react.useState("");
			const [selected, setSelected] = react.useState(null);
			const [pan, setPan] = react.useState({ x: 0, y: 0, zoom: 0.96 });
			const [nodeOffsets, setNodeOffsets] = react.useState({});
			const dragRef = react.useRef(null);

			const rawNodes = Array.isArray(graph && graph.nodes) ? graph.nodes : [];
			const edges = Array.isArray(graph && graph.edges) ? graph.edges : [];
			const entityGraph = (graph && graph.entityGraph) || { nodes: [], edges: [] };

			const soulText = (soul && soul.content && soul.content.trim()) || "";
			const soulPreview = soulText
				? soulText.replace(/^#+\s*/gm, "").replace(/\s+/g, " ").trim()
				: "尚未设定 SOUL.md，点击配置回复风格、协作约定与行为边界。";
			const soulEnabled = soul ? soul.enabled !== false : false;

			const allNodes = react.useMemo(() => {
				const filtered = rawNodes.filter((n) => n.target !== "soul");
				return [
					{
						id: "soul:core",
						target: "soul",
						label: "SOUL",
						entry: soulPreview,
						enabled: soulEnabled,
						hasContent: Boolean(soulText),
						pinned: true,
						hits: 0,
					},
					...filtered,
				];
			}, [rawNodes, soulPreview, soulEnabled, soulText]);

			const memoryNodes = react.useMemo(() => allNodes.filter((n) => n.target !== "soul"), [allNodes]);
			const nodeById = react.useMemo(() => new Map(allNodes.map((n) => [n.id, n])), [allNodes]);

			const layout = react.useMemo(
				() =>
					viewMode === "entities"
						? runEntityGraphLayout(entityGraph, filterTrack)
						: runBidirectionalTreeLayout(allNodes, edges, filterTrack, expandedLogs, logShowAll),
				[viewMode, entityGraph, allNodes, edges, filterTrack, expandedLogs, logShowAll],
			);

			react.useEffect(() => {
				setNodeOffsets({});
				setSelected(null);
			}, [filterTrack, viewMode]);

			const posNodes = react.useMemo(
				() =>
					layout.simNodes.map((sn) => {
						const off = nodeOffsets[sn.id];
						return off ? { ...sn, x: sn.x + off.dx, y: sn.y + off.dy } : sn;
					}),
				[layout.simNodes, nodeOffsets],
			);

			const adjacency = react.useMemo(() => {
				const map = new Map();
				for (const lk of layout.links) {
					const a = layout.simNodes[lk.source]?.id;
					const b = layout.simNodes[lk.target]?.id;
					if (!a || !b) continue;
					if (!map.has(a)) map.set(a, new Set());
					if (!map.has(b)) map.set(b, new Set());
					map.get(a).add(b);
					map.get(b).add(a);
				}
				return map;
			}, [layout]);

			const fitView = react.useCallback(() => {
				const el = stageRef.current;
				if (!el) {
					setPan({ x: 0, y: 0, zoom: 0.92 });
					return;
				}
				const rect = el.getBoundingClientRect();
				const bw = Math.max(360, layout.bounds.maxX - layout.bounds.minX);
				const bh = Math.max(280, layout.bounds.maxY - layout.bounds.minY);
				const z = Math.max(0.48, Math.min(1.08, Math.min((rect.width - 48) / bw, (rect.height - 96) / bh)));
				const cx = (layout.bounds.minX + layout.bounds.maxX) / 2;
				const cy = (layout.bounds.minY + layout.bounds.maxY) / 2;
				setPan({ x: -cx * z, y: -cy * z, zoom: z });
			}, [layout.bounds]);

			react.useEffect(() => {
				if (viewMode === "network" || viewMode === "entities") fitView();
			}, [viewMode, filterTrack, expandedLogs, logShowAll, fitView]);

			const focusId = hoveredId || (selected && selected.id) || "";
			const focusNeighbors = focusId ? adjacency.get(focusId) || new Set() : null;
			const isFocusActive = Boolean(focusId);

			const selectedNeighbors = react.useMemo(() => {
				if (!selected) return [];
				const ids = adjacency.get(selected.id);
				if (!ids) return [];
				return [...ids].map((id) => nodeById.get(id)).filter(Boolean);
			}, [selected, adjacency, nodeById]);

			const segBtn = (active) => ({
				height: T.space[12],
				padding: `0 ${T.space[5]}`,
				borderRadius: T.radius.pill,
				border: "none",
				background: active ? T.color.bgBase : "transparent",
				color: active ? T.color.text : T.color.textTertiary,
				boxShadow: active ? T.shadow.card : "none",
				fontSize: T.font.xs,
				fontWeight: active ? 600 : 400,
				cursor: "pointer",
			});

			const filterChip = (active) => ({
				height: T.space[12],
				padding: `0 ${T.space[4]}`,
				borderRadius: T.radius.pill,
				border: `1px solid ${active ? T.mindmap.accentBorder : T.border.subtle}`,
				background: active ? T.palette.accentSoft : T.color.bgBase,
				color: active ? T.palette.accent : T.color.textSecondary,
				fontSize: T.font.xs,
				fontWeight: active ? 600 : 400,
				cursor: "pointer",
				display: "inline-flex",
				alignItems: "center",
				gap: T.space[2],
			});

			const bentoQ = bentoQuery.trim().toLowerCase();
			const filteredMemory = memoryNodes.filter((n) => {
				if (filterTrack && n.target !== filterTrack) return false;
				if (viewMode === "bento" && bentoQ) {
					return String(n.entry || "").toLowerCase().includes(bentoQ);
				}
				return true;
			});
			const bentoGroups = TRACK_META.filter((m) => !filterTrack || filterTrack === m.key)
				.map((meta) => ({
					...meta,
					items: filteredMemory.filter((n) => n.target === meta.key),
				}))
				.filter((g) => g.items.length > 0);

			return h(
				"section",
				{ className: "dmn-fade", style: { display: "flex", flexDirection: "column", gap: T.space[5] } },
				// 顶部清爽控制行
				h(
					"div",
					{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: T.space[4] } },
					h(
						"div",
						{ style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: T.space[2] } },
						h("button", withFocus({ type: "button", style: filterChip(!filterTrack), onClick: () => setFilterTrack("") }), `全部 (${memoryNodes.length})`),
						TRACK_META.map((meta) => {
							const count = memoryNodes.filter((n) => n.target === meta.key).length;
							const active = filterTrack === meta.key;
							const empty = count === 0;
							return h(
								"button",
								withFocus({
									key: meta.key,
									type: "button",
									disabled: empty,
									style: { ...filterChip(active), opacity: empty ? 0.42 : 1, cursor: empty ? "not-allowed" : "pointer" },
									onClick: () => !empty && setFilterTrack(active ? "" : meta.key),
								}),
								h("span", { style: { width: T.space[3], height: T.space[3], borderRadius: T.radius.pill, background: trackColor(meta.key) } }),
								`${meta.label} ${count}`,
							);
						}),
					),
					h(UiSegmented, {
						options: [
							{ id: "entities", label: `图谱${entityGraph.nodes.length ? ` (${entityGraph.nodes.length})` : ""}` },
							{ id: "bento", label: "总览" },
						],
						value: viewMode === "bento" ? "bento" : "entities",
						onChange: (next) => {
							setSelected(null);
							setViewMode(next);
						},
					}),
				),

				// ==================== 分层放射「脑图」与「实体图谱」 ====================
				viewMode === "network" || viewMode === "entities"
					? h(
							"div",
							{
								style: {
									position: "relative",
									height: fullScreen ? "calc(100vh - 182px)" : "480px",
									minHeight: "480px",
									borderRadius: T.radius.lg,
									overflow: "hidden",
									background: T.color.bgBase,
									border: `1px solid ${T.border.subtle}`,
									boxShadow: T.shadow.card,
								},
							},
							h(
								"div",
								{
									ref: stageRef,
									style: {
										position: "relative",
										width: "100%",
										height: "100%",
										cursor: dragRef.current ? "grabbing" : "grab",
										userSelect: "none",
									},
									onPointerDown: (event) => {
										if (event.target && event.target.closest && event.target.closest("button")) return;
										dragRef.current = { kind: "pan", x: event.clientX, y: event.clientY, startX: pan.x, startY: pan.y, moved: false };
									},
									onPointerMove: (event) => {
										const d = dragRef.current;
										if (!d) return;
										const dx = event.clientX - d.x;
										const dy = event.clientY - d.y;
										if (Math.hypot(dx, dy) > 3) d.moved = true;
										if (d.kind === "node") {
											setNodeOffsets((prev) => ({
												...prev,
												[d.id]: { dx: d.origDx + dx / pan.zoom, dy: d.origDy + dy / pan.zoom },
											}));
										} else {
											setPan((prev) => ({ ...prev, x: d.startX + dx, y: d.startY + dy }));
										}
									},
									onPointerUp: () => {
										const d = dragRef.current;
										dragRef.current = null;
										if (d && d.kind === "pan" && !d.moved) setSelected(null);
									},
									onPointerLeave: () => {
										dragRef.current = null;
									},
									onDoubleClick: (event) => {
										if (event.target && event.target.closest && event.target.closest("button")) return;
										fitView();
									},
									onWheel: (event) => {
										if (!event.ctrlKey && !event.metaKey) return;
										event.preventDefault();
										const factor = event.deltaY < 0 ? 1.09 : 0.92;
										setPan((prev) => ({ ...prev, zoom: Math.max(0.45, Math.min(1.9, prev.zoom * factor)) }));
									},
								},
								// 左上角极轻提示
								h(
									"div",
									{
										style: {
											position: "absolute",
											left: T.space[6],
											top: T.space[5],
											fontSize: T.font.xs,
											color: T.color.textTertiary,
											pointerEvents: "none",
											zIndex: 3,
										},
									},
									viewMode === "entities"
										? layout.simNodes.length > 0
											? `图谱 · ${layout.simNodes.length} 个节点 · ${layout.links.length} 条关联`
											: "图谱 · 当前轨道暂无关联节点"
										: `显示 ${layout.visibleLeafCount ?? 0} / ${memoryNodes.length} 条${layout.collapsedTracks && layout.collapsedTracks.length ? ` · ${layout.collapsedTracks.join("、")}已折叠` : ""} · 双击空白处适应画布`,
								),
								// 世界坐标层
								h(
									"div",
									{
										style: {
											position: "absolute",
											left: "50%",
											top: "50%",
											transform: `translate(${pan.x}px, ${pan.y}px) scale(${pan.zoom})`,
											transformOrigin: "0 0",
											width: 0,
											height: 0,
										},
									},
									// 水平三次贝塞尔树枝（从节点边缘出发）；语义跨轨线默认隐藏，仅聚焦时浮现
									h(
										"svg",
										{
											style: { position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" },
											width: 1,
											height: 1,
										},
										layout.links.map((lk) => {
											const a = posNodes[lk.source];
											const b = posNodes[lk.target];
											if (!a || !b) return null;
											const hot = isFocusActive && (a.id === focusId || b.id === focusId);
											if (lk.kind === "semantic" && !hot) return null;
											const dimmed = isFocusActive && !hot;
											let d;
											if (lk.kind === "hub" || lk.kind === "branch") {
												const dir = lk.side || (b.x >= a.x ? 1 : -1);
												const x1 = a.x + dir * (a.w / 2);
												const y1 = a.y;
												const x2 = b.x - dir * (b.w / 2);
												const y2 = b.y;
												const mx = (x1 + x2) * 0.5;
												d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
											} else {
												const mx = (a.x + b.x) * 0.5;
												const my = (a.y + b.y) * 0.5 - 24;
												d = `M ${a.x} ${a.y} Q ${mx} ${my}, ${b.x} ${b.y}`;
											}
											const branchStroke = lk.targetTrack ? trackColor(lk.targetTrack) : T.mindmap.edgeStrong;
											return h("path", {
												key: `${a.id}-${b.id}-${lk.kind}`,
												d,
												fill: "none",
												stroke: hot ? T.palette.accent : lk.kind === "hub" || lk.kind === "branch" ? branchStroke : T.mindmap.edgeStrong,
												strokeWidth: hot ? 1.8 : lk.kind === "hub" ? 1.5 : 1.25,
												strokeDasharray: lk.kind === "semantic" ? "4 3" : "none",
												strokeLinecap: "round",
												opacity: dimmed ? 0.14 : hot ? 0.95 : lk.kind === "hub" || lk.kind === "branch" ? 0.45 : 0.38,
											});
										}),
									),
									// 三级视觉分层节点（SOUL / 轨道枢纽 / 记忆叶子）
									posNodes.map((sn) => {
										const isSel = selected && selected.id === sn.id;
										const isHov = hoveredId === sn.id;
										const isNb = Boolean(focusNeighbors && focusNeighbors.has(sn.id));
										const active = isSel || isHov;
										const dimmed = isFocusActive && !active && !isNb;
										const color = sn.isSoul ? T.palette.accent : trackColor(sn.target);
										const parsed = !sn.isSoul && !sn.isHub && !sn.isEntity && !sn.isMore ? smartTitle(sn.node.entry || sn.node.label) : null;
										const nodeStyle = sn.isSoul
											? {
													width: `${sn.w}px`,
													height: `${sn.h}px`,
													padding: `0 ${T.space[6]}`,
													borderRadius: T.radius.pill,
													border: `1.5px solid ${T.palette.accent}`,
													background: active ? T.palette.accentSoft : T.color.bgBase,
													boxShadow: T.shadow.glow,
													fontFamily: T.serif,
													fontSize: T.font.lg,
													fontWeight: 600,
													justifyContent: "center",
												}
											: sn.isHub
												? {
														width: `${sn.w}px`,
														height: `${sn.h}px`,
														padding: `0 ${T.space[4]}`,
														borderRadius: T.radius.md,
														border: `1px solid ${active ? color : T.border.base}`,
														borderLeft: `3px solid ${color}`,
														background: trackSoftBg(sn.target),
														boxShadow: T.shadow.card,
														fontSize: T.font.sm,
														fontWeight: 600,
														justifyContent: "space-between",
													}
												: sn.isMore
													? {
															width: `${sn.w}px`,
															height: `${sn.h}px`,
															padding: `0 ${T.space[4]}`,
															borderRadius: T.radius.md,
															border: `1px dashed ${T.border.base}`,
															background: "transparent",
															fontSize: T.font.xs,
															fontWeight: 500,
															justifyContent: "center",
														}
													: {
															width: sn.isEntity ? "auto" : `${sn.w}px`,
															maxWidth: sn.isEntity ? "200px" : `${sn.w}px`,
															height: `${sn.h}px`,
															padding: `0 ${T.space[4]}`,
															borderRadius: sn.isEntity ? T.radius.pill : T.radius.md,
															border: `1px solid ${active ? T.palette.accent : isNb ? T.mindmap.accentBorder : T.border.base}`,
															background: active ? T.palette.accentSoft : T.color.bgLayer2,
															boxShadow: active ? T.shadow.cardHover : T.shadow.card,
															fontSize: T.font.sm,
															fontWeight: active || sn.node.pinned ? 600 : 400,
															justifyContent: "flex-start",
														};
										return h(
											"button",
											withFocus({
												key: sn.id,
												type: "button",
												className: "dmn-mm-card",
												title: parsed ? parsed.full : sn.node.entry || sn.node.label,
												style: {
													position: "absolute",
													left: `${sn.x}px`,
													top: `${sn.y}px`,
													transform: "translate(-50%, -50%)",
													color: sn.isMore ? T.color.textSecondary : T.color.text,
													cursor: "pointer",
													opacity: dimmed ? 0.2 : 1,
													display: "inline-flex",
													alignItems: "center",
													gap: T.space[2],
													zIndex: active ? 4 : sn.isSoul ? 3 : sn.isHub ? 3 : 2,
													transition: "opacity 160ms ease, border-color 160ms ease, background-color 160ms ease",
													...nodeStyle,
												},
												onMouseEnter: () => setHoveredId(sn.id),
												onMouseLeave: () => setHoveredId((p) => (p === sn.id ? "" : p)),
												onPointerDown: (event) => {
													event.stopPropagation();
													const prevOff = nodeOffsets[sn.id] || { dx: 0, dy: 0 };
													dragRef.current = {
														kind: "node",
														id: sn.id,
														x: event.clientX,
														y: event.clientY,
														origDx: prevOff.dx,
														origDy: prevOff.dy,
														moved: false,
													};
												},
												onClick: (event) => {
													event.stopPropagation();
													if (dragRef.current && dragRef.current.moved) return;
													if (sn.isMore) {
														setLogShowAll((prev) => ({ ...prev, [sn.target]: true }));
														return;
													}
													if (sn.isHub) {
														if (sn.isLogTrack) {
															setExpandedLogs((prev) => ({ ...prev, [sn.target]: !prev[sn.target] }));
														} else {
															setFilterTrack((prev) => (prev === sn.target ? "" : sn.target));
														}
														return;
													}
													setSelected(isSel ? null : sn.node);
												},
											}),
											!sn.isHub && !sn.isMore
												? h("span", {
														style: {
															width: T.space[3],
															height: T.space[3],
															borderRadius: T.radius.pill,
															background: color,
															flexShrink: 0,
														},
													})
												: null,
											sn.isSoul
												? h("span", null, "SOUL")
												: sn.isHub
													? h(
															"span",
															{ style: { display: "inline-flex", alignItems: "center", justifyContent: "space-between", width: "100%", gap: T.space[2] } },
															h("span", { style: { whiteSpace: "nowrap" } }, `${sn.node.label}${sn.isLogTrack ? (sn.collapsed ? " ▸" : " ▾") : ""}`),
															h(
																"span",
																{
																	style: {
																		fontSize: T.font.xs,
																		padding: `0 ${T.space[2]}`,
																		borderRadius: T.radius.pill,
																		background: T.color.bgBase,
																		color: color,
																	},
																},
																String(sn.count),
															),
														)
													: sn.isMore
														? h("span", null, sn.node.label)
														: sn.isEntity
															? h("span", { style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, `${sn.node.name} (${sn.node.factCount || 0})`)
															: h(
																	"span",
																	{ style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: "left" } },
																	sn.node.pinned ? "★ " : "",
																	h("strong", { style: { fontWeight: 600 } }, parsed.topic),
																	parsed.sub ? h("span", { style: { color: T.color.textTertiary, fontWeight: 400 } }, ` · ${parsed.sub}`) : null,
																),
										);
									}),
								),
							),

							// 左下角缩放胶囊（彻底避开右下角第三方桌宠挂件）
							h(
								"div",
								{
									style: {
										position: "absolute",
										left: T.space[5],
										bottom: T.space[5],
										zIndex: 5,
										display: "inline-flex",
										alignItems: "center",
										gap: T.space[1],
										padding: T.space[1],
										borderRadius: T.radius.pill,
										background: T.mindmap.glass,
										border: `1px solid ${T.border.subtle}`,
										boxShadow: T.shadow.card,
									},
								},
								h(
									"button",
									withFocus({ type: "button", style: segBtn(false), onClick: () => setPan((p) => ({ ...p, zoom: Math.max(0.45, p.zoom * 0.86) })) }),
									"−",
								),
								h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary, minWidth: "36px", textAlign: "center" } }, `${Math.round(pan.zoom * 100)}%`),
								h(
									"button",
									withFocus({ type: "button", style: segBtn(false), onClick: () => setPan((p) => ({ ...p, zoom: Math.min(1.9, p.zoom * 1.15) })) }),
									"+",
								),
								h(
									"button",
									withFocus({
										type: "button",
										style: segBtn(false),
										onClick: () => {
											setNodeOffsets({});
											fitView();
										},
									}),
									"适应",
								),
							),

							// 右侧轻量 Claude 详情卡片
							selected
								? h(
										"aside",
										{
											className: "dmn-fade",
											style: {
												position: "absolute",
												top: T.space[5],
												right: T.space[5],
												width: "min(300px, 84%)",
												zIndex: 6,
												padding: `${T.space[6]} ${T.space[6]}`,
												borderRadius: T.radius.lg,
												background: T.color.bgBase,
												border: `1px solid ${T.border.base}`,
												boxShadow: T.shadow.pop,
											},
										},
										h(
											"div",
											{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: T.space[3] } },
											h(
												"span",
												{ style: { display: "inline-flex", alignItems: "center", gap: T.space[2], fontSize: T.font.xs, fontWeight: 600, color: selected.target === "soul" ? T.palette.accent : trackColor(selected.target) } },
												h("span", { style: { width: T.space[3], height: T.space[3], borderRadius: T.radius.pill, background: selected.target === "soul" ? T.palette.accent : trackColor(selected.target) } }),
												selected.target === "soul"
													? "SOUL 核心人格"
													: selected.isEntity
														? `节点 · ${selected.kind || "concept"}`
														: trackLabel(selected.target),
											),
											h(
												"button",
												withFocus({ type: "button", style: { border: "none", background: "transparent", color: T.color.textTertiary, cursor: "pointer", fontSize: T.font.xs }, onClick: () => setSelected(null) }),
												"✕",
											),
										),
										selected.isEntity
											? h(
													"div",
													{ style: { display: "flex", flexDirection: "column", gap: T.space[2], marginBottom: T.space[4] } },
													h("strong", { style: { fontSize: T.font.md, color: T.color.text } }, selected.name),
													h("div", { style: muted }, `关联 ${selected.factCount || 0} 条记忆`),
													Array.isArray(selected.facts) && selected.facts.length > 0
														? selected.facts.map((f) =>
																h(
																	"button",
																	withFocus({
																		key: f.id,
																		type: "button",
																		style: {
																			textAlign: "left",
																			padding: `${T.space[2]} ${T.space[3]}`,
																			borderRadius: T.radius.sm,
																			border: `1px solid ${T.border.subtle}`,
																			background: T.color.bgLayer1,
																			color: T.color.textSecondary,
																			fontSize: T.font.xs,
																			cursor: "pointer",
																		},
																		onClick: () => onOpenMemory && onOpenMemory(f.track),
																	}),
																	`${trackLabel(f.track)} · ${f.label}`,
																),
															)
														: null,
												)
											: h(
													"div",
													{ style: { fontSize: T.font.sm, lineHeight: T.line.relaxed, color: T.color.text, whiteSpace: "pre-wrap", maxHeight: "200px", overflowY: "auto", marginBottom: T.space[4] } },
													selected.entry,
												),
										selectedNeighbors.length > 0
											? h(
													"div",
													{ style: { borderTop: `1px solid ${T.border.subtle}`, paddingTop: T.space[3], marginBottom: T.space[4] } },
													h("div", { style: { fontSize: T.font.xs, color: T.color.textTertiary, marginBottom: T.space[2] } }, `脉络关联 (${selectedNeighbors.length})`),
													h(
														"div",
														{ style: { display: "flex", flexDirection: "column", gap: T.space[2] } },
														selectedNeighbors.slice(0, 6).map((nb) =>
															h(
																"button",
																withFocus({
																	key: nb.id,
																	type: "button",
																	style: {
																		textAlign: "left",
																		padding: `${T.space[2]} ${T.space[3]}`,
																		borderRadius: T.radius.sm,
																		border: `1px solid ${T.border.subtle}`,
																		background: T.color.bgLayer1,
																		color: T.color.textSecondary,
																		fontSize: T.font.xs,
																		cursor: "pointer",
																		whiteSpace: "nowrap",
																		overflow: "hidden",
																		textOverflow: "ellipsis",
																	},
																	onClick: () => setSelected(nb),
																}),
																`${nb.target === "soul" ? "SOUL" : trackLabel(nb.target)} · ${nb.entry}`,
															),
														),
													),
												)
											: null,
										h(
											"div",
											{ style: { display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: T.font.xs, color: T.color.textTertiary } },
											h("span", null, selected.target === "soul" ? "人格与原则" : `命中 ${selected.hits || 0} 次`),
											h(
												"button",
												withFocus({
													type: "button",
													style: { border: "none", background: "transparent", color: T.palette.accent, fontWeight: 600, fontSize: T.font.xs, cursor: "pointer" },
													onClick: () => {
														if (selected.target === "soul") onOpenSoul?.();
														else onOpenMemory?.(selected.target);
													},
												}),
												selected.target === "soul" ? "编辑 SOUL →" : "前往轨道 →",
											),
										),
									)
								: null,
						)
					: // ==================== 「总览」（Claude 编辑部 Bento 杂志墙） ====================
						h(
							"div",
							{ style: { display: "flex", flexDirection: "column", gap: T.space[6] } },
							h(
								"div",
								{
									style: {
										padding: `${T.space[6]} ${T.space[7]}`,
										borderRadius: T.radius.lg,
										background: T.color.bgBase,
										border: `1px solid ${T.border.subtle}`,
										borderLeft: `3px solid ${T.palette.accent}`,
										boxShadow: T.shadow.card,
										display: "flex",
										alignItems: "flex-start",
										justifyContent: "space-between",
										gap: T.space[6],
										flexWrap: "wrap",
									},
								},
								h(
									"div",
									{ style: { flex: "1 1 360px", minWidth: 0 } },
									h("div", { style: { fontFamily: T.serif, fontSize: T.font.lg, fontWeight: 600, color: T.color.text, marginBottom: T.space[2] } }, "SOUL · 人格与原则"),
									h(
										"p",
										{
											style: {
												margin: 0,
												fontFamily: T.serif,
												fontSize: T.font.sm,
												lineHeight: T.line.relaxed,
												color: T.color.textSecondary,
												display: "-webkit-box",
												WebkitLineClamp: 3,
												WebkitBoxOrient: "vertical",
												overflow: "hidden",
											},
										},
										soulPreview,
									),
								),
								h(
									"button",
									withFocus({
										type: "button",
										style: { padding: `${T.space[3]} ${T.space[5]}`, borderRadius: T.radius.md, border: `1px solid ${T.border.base}`, background: T.color.bgLayer1, color: T.color.text, fontSize: T.font.xs, cursor: "pointer" },
										onClick: () => onOpenSoul?.(),
									}),
									"编辑 SOUL →",
								),
							),
							h(
								"div",
								{ style: { display: "flex", alignItems: "center", gap: T.space[2] } },
								h("input", {
									type: "text",
									value: bentoQuery,
									placeholder: "按关键词筛选总览卡片…",
									"aria-label": "筛选总览卡片",
									style: {
										flex: "1 1 240px",
										maxWidth: "360px",
										font: "inherit",
										fontSize: T.font.sm,
										padding: `${T.space[2]} ${T.space[4]}`,
										borderRadius: T.radius.md,
										border: `1px solid ${T.border.base}`,
										background: T.color.bgBase,
										color: T.color.text,
									},
									onChange: (e) => setBentoQuery(e.target.value),
								}),
								bentoQuery
									? h(
											"button",
											withFocus({ type: "button", className: "dmn-ghost", style: ghostBtn, onClick: () => setBentoQuery("") }),
											"清空",
										)
									: null,
							),
							bentoGroups.length === 0
								? h(UiEmptyState, { message: bentoQuery ? `未找到包含「${bentoQuery}」的记忆条目` : "暂无记忆条目" })
								: bentoGroups.map((group) =>
								h(
									"div",
									{ key: group.key },
									h(
										"div",
										{ style: { display: "flex", alignItems: "center", gap: T.space[3], marginBottom: T.space[3], paddingBottom: T.space[2], borderBottom: `1px solid ${T.border.subtle}` } },
										h("span", { style: { width: T.space[3], height: T.space[3], borderRadius: T.radius.pill, background: trackColor(group.key) } }),
										h("span", { style: { fontFamily: T.serif, fontSize: T.font.md, fontWeight: 600, color: T.color.text } }, group.label),
										h("span", { style: { fontSize: T.font.xs, color: T.color.textTertiary } }, `${group.items.length} 条`),
									),
									h(
										"div",
										{ style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(248px, 1fr))", gap: T.space[4] } },
										group.items.map((item) =>
											h(
												"button",
												withFocus({
													key: item.id,
													type: "button",
													className: "dmn-mm-card",
													title: item.entry,
													style: {
														padding: `${T.space[5]} ${T.space[6]}`,
														borderRadius: T.radius.md,
														background: T.color.bgLayer2,
														border: `1px solid ${T.border.subtle}`,
														textAlign: "left",
														cursor: "pointer",
														color: T.color.text,
														fontSize: T.font.sm,
														lineHeight: T.line.base,
													},
													onClick: () => onOpenMemory?.(group.key),
												}),
												h(
													"span",
													{
														style: {
															display: "-webkit-box",
															WebkitLineClamp: 4,
															WebkitBoxOrient: "vertical",
															overflow: "hidden",
															wordBreak: "break-word",
														},
													},
													`${item.pinned ? "★ " : ""}${item.entry}`,
												),
											),
										),
									),
								),
							),
						),
			);
		}
