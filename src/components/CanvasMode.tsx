import { useEffect, useState } from "react";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RefreshCw,
  Code2,
  FlaskConical,
  GitCommitHorizontal,
  CheckCircle2,
  AlertTriangle,
  Eye,
  X,
  FileCode2,
  ArrowRight,
  ArrowLeft,
  Network,
  FolderOpen,
  ChevronRight,
} from "lucide-react";
import { analyzeFolderCanvas, analyzeRepoCanvas } from "../lib/tauri";
import { useIdeStore } from "../store/useIdeStore";
import type { ConceptNode, RepoCanvasData } from "../types/ide";

type ReviewStatus = "unreviewed" | "approved" | "flagged";

const CATEGORY_COLORS: Record<string, string> = {
  ui: "#4f9cf9",
  core: "#4ec9b0",
  backend: "#dea584",
  ai: "#c586c0",
  test: "#73c991",
  config: "#dcdcaa",
  other: "#8f8f8f",
};

export function CanvasMode() {
  const { workspaceRoot, openFile, setAppMode } = useIdeStore();
  const [data, setData] = useState<RepoCanvasData | null>(null);
  const [loading, setLoading] = useState(false);
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 30, y: 30 });
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<ConceptNode | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activeFolder, setActiveFolder] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Record<string, ReviewStatus>>(() => {
    try {
      return JSON.parse(localStorage.getItem("racore_canvas_reviews") || "{}");
    } catch {
      return {};
    }
  });

  const loadCanvas = async (folderOverride?: string | null) => {
    if (!workspaceRoot) return;
    const folder = folderOverride === undefined ? activeFolder : folderOverride;
    setLoading(true);
    try {
      const res = folder
        ? await analyzeFolderCanvas(workspaceRoot, folder)
        : await analyzeRepoCanvas(workspaceRoot);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCanvas(activeFolder);
  }, [workspaceRoot, activeFolder]);

  const enterFolder = (folderPath: string | null) => {
    setSelected(null);
    setHoveredId(null);
    setZoom(0.92);
    setPan({ x: 30, y: 30 });
    setActiveFolder(folderPath || null);
  };

  const setNodeReview = (id: string, status: ReviewStatus) => {
    const next = { ...reviews, [id]: status };
    setReviews(next);
    localStorage.setItem("racore_canvas_reviews", JSON.stringify(next));
  };

  const sep = workspaceRoot.includes("\\") ? "\\" : "/";
  const focusId = selected?.id ?? hoveredId;

  const outgoing = selected
    ? (data?.edges.filter((e) => e.from === selected.id) ?? [])
    : [];
  const incoming = selected
    ? (data?.edges.filter((e) => e.to === selected.id) ?? [])
    : [];

  return (
    <div className="canvas-shell">
      {/* Top Toolbar */}
      <header className="canvas-toolbar">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Network size={15} color="var(--accent-blue)" />
          <button
            className="menu-btn"
            style={{ fontWeight: 600, fontSize: 13, color: activeFolder ? "var(--text-secondary)" : "var(--text-primary)" }}
            onClick={() => enterFolder(null)}
          >
            System Canvas
          </button>
          {activeFolder && (
            <>
              <ChevronRight size={13} color="var(--text-muted)" />
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--accent-blue)" }}>
                {activeFolder}
              </span>
            </>
          )}
          {data && (
            <span className="badge badge-api">
              {data.nodes.length} {activeFolder ? "files" : "concepts"} · {data.edges.length} links · {data.totalLines} lines
            </span>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button className="icon-btn" onClick={() => setZoom((z) => Math.max(0.4, z - 0.1))} title="Zoom Out">
            <ZoomOut size={14} />
          </button>
          <span style={{ fontSize: 11, color: "var(--text-muted)", minWidth: 38, textAlign: "center" }}>
            {Math.round(zoom * 100)}%
          </span>
          <button className="icon-btn" onClick={() => setZoom((z) => Math.min(2, z + 0.1))} title="Zoom In">
            <ZoomIn size={14} />
          </button>
          <button
            className="icon-btn"
            onClick={() => {
              setZoom(0.92);
              setPan({ x: 30, y: 30 });
            }}
            title="Reset View"
          >
            <RotateCcw size={13} />
          </button>
          <button className="secondary-btn" onClick={() => loadCanvas()} disabled={loading}>
            <RefreshCw size={12} className={loading ? "spin" : ""} /> Re-Analyze
          </button>
          <button className="primary-btn" onClick={() => setAppMode("ide")}>
            <Code2 size={13} /> Back to IDE
          </button>
        </div>
      </header>

      <div style={{ flex: 1, display: "flex", minHeight: 0, position: "relative" }}>
        {/* Infinite Pannable Diagram Stage */}
        <div
          className="canvas-stage"
          onMouseDown={(e) => {
            if ((e.target as HTMLElement).closest(".concept-node")) return;
            setDragging({ x: e.clientX - pan.x, y: e.clientY - pan.y });
          }}
          onMouseMove={(e) => {
            if (!dragging) return;
            setPan({ x: e.clientX - dragging.x, y: e.clientY - dragging.y });
          }}
          onMouseUp={() => setDragging(null)}
          onMouseLeave={() => setDragging(null)}
        >
          <div
            style={{
              position: "relative",
              width: 1500,
              height: 1100,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "0 0",
            }}
          >
            {/* SVG Edges with Labels */}
            <svg
              width={1500}
              height={1100}
              style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
            >
              <defs>
                <marker
                  id="arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="rgba(122,162,247,0.75)" />
                </marker>
                <marker
                  id="arrow-active"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#4f9cf9" />
                </marker>
              </defs>
              {data?.edges.map((edge, idx) => {
                const a = data.nodes.find((n) => n.id === edge.from);
                const b = data.nodes.find((n) => n.id === edge.to);
                if (!a || !b) return null;
                const x1 = a.x + 140;
                const y1 = a.y + 82;
                const x2 = b.x + 140;
                const y2 = b.y + 82;
                const cx = (x1 + x2) / 2;
                const cy = (y1 + y2) / 2 - 18;

                const isHighlighted =
                  focusId !== null && (edge.from === focusId || edge.to === focusId);
                const isDimmed = focusId !== null && !isHighlighted;

                return (
                  <g key={idx} style={{ opacity: isDimmed ? 0.14 : 1, transition: "opacity 0.15s" }}>
                    <path
                      d={`M ${x1} ${y1} Q ${cx} ${cy}, ${x2} ${y2}`}
                      fill="none"
                      stroke={isHighlighted ? "#4f9cf9" : "rgba(122,162,247,0.42)"}
                      strokeWidth={isHighlighted ? "2.4" : "1.5"}
                      markerEnd={isHighlighted ? "url(#arrow-active)" : "url(#arrow)"}
                    />
                    <rect
                      x={cx - 56}
                      y={cy - 10}
                      width={112}
                      height={18}
                      rx={9}
                      fill={isHighlighted ? "#1d2b44" : "#181818"}
                      stroke={isHighlighted ? "#4f9cf9" : "#2f3549"}
                      strokeWidth="1"
                    />
                    <text
                      x={cx}
                      y={cy + 2.5}
                      textAnchor="middle"
                      fill={isHighlighted ? "#bfdbfe" : "#9aa5ce"}
                      fontSize="9.5"
                      fontFamily="var(--font-sans)"
                    >
                      {edge.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Concept Nodes */}
            {data?.nodes.map((node) => {
              const color = CATEGORY_COLORS[node.category] ?? "#8f8f8f";
              const review = reviews[node.id] ?? "unreviewed";
              const isSelected = selected?.id === node.id;
              const isConnected =
                focusId !== null &&
                (node.id === focusId ||
                  data.edges.some(
                    (e) =>
                      (e.from === focusId && e.to === node.id) ||
                      (e.to === focusId && e.from === node.id)
                  ));
              const isDimmed = focusId !== null && !isConnected;

              return (
                <div
                  key={node.id}
                  className={`concept-node ${isSelected ? "selected" : ""}`}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: 280,
                    borderTopColor: color,
                    opacity: isDimmed ? 0.32 : 1,
                    transition: "opacity 0.15s, border-color 0.12s, transform 0.12s",
                  }}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => setSelected(node)}
                  onDoubleClick={() => {
                    if (!activeFolder) {
                      enterFolder(node.path);
                    } else {
                      openFile(`${workspaceRoot}${sep}${node.path.replace(/\//g, sep)}`);
                      setAppMode("ide");
                    }
                  }}
                >
                  <div className="concept-node-head">
                    <span className="concept-node-title">{node.label}</span>
                    <span className="badge" style={{ background: `${color}22`, color }}>
                      {node.category}
                    </span>
                  </div>

                  {/* Short live explanation right on the node */}
                  <div
                    dir="auto"
                    style={{
                      fontSize: 11,
                      color: "var(--text-secondary)",
                      lineHeight: 1.5,
                      textAlign: "start",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {node.summary || "Click to inspect full module responsibilities & links."}
                  </div>

                  <div className="concept-node-stats">
                    <span>{node.fileCount} files</span>
                    <span>· {node.lineCount} lines</span>
                    <span style={{ color: node.testCases.length > 0 ? "#73c991" : "var(--text-muted)" }}>
                      · <FlaskConical size={10} style={{ verticalAlign: "middle" }} /> {node.testCases.length} tests
                    </span>
                  </div>

                  <div className="concept-node-foot">
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <GitCommitHorizontal size={11} color="var(--accent-blue)" />
                      {node.commitCount} commits
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                        color:
                          review === "approved"
                            ? "#73c991"
                            : review === "flagged"
                              ? "#f14c4c"
                              : "var(--text-muted)",
                      }}
                    >
                      {review === "approved" && <CheckCircle2 size={11} />}
                      {review === "flagged" && <AlertTriangle size={11} />}
                      {review === "unreviewed" && <Eye size={11} />}
                      {review}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Popup Modal spawned when clicking any Node */}
        {selected && (
          <div
            className="modal-backdrop"
            style={{ position: "absolute", inset: 0, paddingTop: "5vh", zIndex: 50 }}
            onClick={() => setSelected(null)}
          >
            <div
              className="settings-modal"
              style={{ width: "min(680px, 92%)", height: "min(600px, 84%)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="settings-header">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span
                    className="badge"
                    style={{
                      background: `${CATEGORY_COLORS[selected.category] ?? "#8f8f8f"}28`,
                      color: CATEGORY_COLORS[selected.category] ?? "#8f8f8f",
                    }}
                  >
                    {selected.category}
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{selected.label}</span>
                  <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    {selected.fileCount} files · {selected.lineCount} lines
                  </span>
                </div>
                <button className="icon-btn" onClick={() => setSelected(null)}>
                  <X size={15} />
                </button>
              </div>

              <div className="settings-content" style={{ gap: 16 }}>
                {/* Arabic/English Full Explanation */}
                <div
                  dir="rtl"
                  style={{
                    padding: "11px 14px",
                    borderRadius: 8,
                    background: "var(--bg-card)",
                    border: "1px solid var(--border-default)",
                    fontSize: 13,
                    lineHeight: 1.7,
                    color: "var(--text-primary)",
                    textAlign: "right",
                  }}
                >
                  <div className="field-label" style={{ marginBottom: 4, textAlign: "right" }}>
                    الوظيفة في السيستم (What it does)
                  </div>
                  {selected.summary || "وحدة رئيسية داخل المشروع."}
                </div>

                {/* System Connections (Outgoing & Incoming) */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div
                    dir="rtl"
                    style={{
                      padding: 10,
                      borderRadius: 8,
                      background: "var(--bg-card)",
                      border: "1px solid var(--border-subtle)",
                      textAlign: "right",
                    }}
                  >
                    <div
                      className="field-label"
                      style={{ marginBottom: 6, display: "flex", alignItems: "center", gap: 5 }}
                    >
                      <ArrowRight size={12} color="#4f9cf9" /> يعتمد على / بيكلّم ({outgoing.length})
                    </div>
                    {outgoing.length === 0 ? (
                      <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        لا توجد روابط صادرة.
                      </div>
                    ) : (
                      outgoing.map((e, i) => (
                        <button
                          key={i}
                          dir="ltr"
                          className="tree-row"
                          style={{ width: "100%", paddingLeft: 6, borderRadius: 4, justifyContent: "space-between" }}
                          onClick={() => {
                            const target = data?.nodes.find((n) => n.id === e.to);
                            if (target) setSelected(target);
                          }}
                        >
                          <span style={{ fontWeight: 500 }}>{e.to}</span>
                          <span style={{ fontSize: 10, color: "var(--accent-blue)" }}>{e.label}</span>
                        </button>
                      ))
                    )}
                  </div>

                  <div
                    dir="rtl"
                    style={{
                      padding: 10,
                      borderRadius: 8,
                      background: "var(--bg-card)",
                      border: "1px solid var(--border-subtle)",
                      textAlign: "right",
                    }}
                  >
                    <div
                      className="field-label"
                      style={{ marginBottom: 6, display: "flex", alignItems: "center", gap: 5 }}
                    >
                      <ArrowLeft size={12} color="#4ec9b0" /> مستخدم بواسطة ({incoming.length})
                    </div>
                    {incoming.length === 0 ? (
                      <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                        نقطة دخول عليا (لا توجد وحدات تعتمد عليه).
                      </div>
                    ) : (
                      incoming.map((e, i) => (
                        <button
                          key={i}
                          dir="ltr"
                          className="tree-row"
                          style={{ width: "100%", paddingLeft: 6, borderRadius: 4, justifyContent: "space-between" }}
                          onClick={() => {
                            const target = data?.nodes.find((n) => n.id === e.from);
                            if (target) setSelected(target);
                          }}
                        >
                          <span style={{ fontWeight: 500 }}>{e.from}</span>
                          <span style={{ fontSize: 10, color: "#4ec9b0" }}>{e.label}</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* Peer Review Status + Drill Down Button */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {!activeFolder && (
                      <button
                        className="primary-btn"
                        style={{ fontSize: 11.5, padding: "5px 12px" }}
                        onClick={() => enterFolder(selected.path)}
                      >
                        <FolderOpen size={13} /> فتح كانفاس الفولدر (الملفات والفانكشنز)
                      </button>
                    )}
                    {activeFolder && (
                      <button
                        className="primary-btn"
                        style={{ fontSize: 11.5, padding: "5px 12px" }}
                        onClick={() => {
                          openFile(`${workspaceRoot}${sep}${selected.path.replace(/\//g, sep)}`);
                          setAppMode("ide");
                        }}
                      >
                        <Code2 size={13} /> فتح الملف في الـ IDE
                      </button>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    {(["approved", "unreviewed", "flagged"] as ReviewStatus[]).map((st) => (
                      <button
                        key={st}
                        className={reviews[selected.id] === st ? "primary-btn" : "secondary-btn"}
                        style={{ fontSize: 11, padding: "4px 10px", textTransform: "capitalize" }}
                        onClick={() => setNodeReview(selected.id, st)}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Files */}
                <div>
                  <div className="field-label" dir="rtl" style={{ marginBottom: 4, textAlign: "right" }}>
                    Files ({selected.fileCount}) — اضغط لفتح الملف في الـ IDE
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}>
                    {selected.files.map((f) => (
                      <button
                        key={f}
                        className="tree-row"
                        style={{ paddingLeft: 6, height: 24, borderRadius: 4, textAlign: "left" }}
                        onClick={() => {
                          openFile(`${workspaceRoot}${sep}${f.replace(/\//g, sep)}`);
                          setAppMode("ide");
                        }}
                      >
                        <FileCode2 size={12} color="var(--accent-blue)" />
                        <span className="tree-row-name">{f}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Symbols & Tests */}
                {selected.symbols.length > 0 && (
                  <div>
                    <div className="field-label" style={{ marginBottom: 4 }}>
                      Key Symbols ({selected.symbols.length})
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                      {selected.symbols.map((s, i) => (
                        <span key={i} className="context-chip" style={{ fontFamily: "var(--font-mono)", fontSize: 10.5 }}>
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="field-label" style={{ marginBottom: 4 }}>
                    Test Cases ({selected.testCases.length})
                  </div>
                  {selected.testCases.length === 0 ? (
                    <div dir="rtl" style={{ fontSize: 11.5, color: "#e2c08d", textAlign: "right" }}>
                      لا توجد اختبارات مكتشفة في هذه الوحدة حالياً.
                    </div>
                  ) : (
                    selected.testCases.map((tc, i) => (
                      <div
                        key={i}
                        style={{
                          fontSize: 11,
                          fontFamily: "var(--font-mono)",
                          padding: "3px 7px",
                          background: "rgba(115,201,145,0.08)",
                          borderRadius: 4,
                          marginBottom: 3,
                          color: "#73c991",
                        }}
                      >
                        {tc}
                      </div>
                    ))
                  )}
                </div>

                {/* Git Evolution Timeline */}
                <div>
                  <div className="field-label" style={{ marginBottom: 4 }}>
                    Git Evolution ({selected.commitCount} commits)
                  </div>
                  {selected.history.map((cm) => (
                    <div
                      key={cm.hash}
                      style={{
                        padding: "6px 9px",
                        borderLeft: "2px solid var(--accent-blue)",
                        background: "var(--bg-card)",
                        borderRadius: "0 4px 4px 0",
                        marginBottom: 5,
                      }}
                    >
                      <div style={{ fontSize: 11.5, color: "var(--text-primary)" }}>{cm.message}</div>
                      <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                        <code style={{ color: "#7aa2f7" }}>{cm.hash}</code> · {cm.author} · {cm.date}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
