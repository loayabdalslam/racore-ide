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
} from "lucide-react";
import { analyzeRepoCanvas } from "../lib/tauri";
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
  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState({ x: 20, y: 20 });
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<ConceptNode | null>(null);
  const [reviews, setReviews] = useState<Record<string, ReviewStatus>>(() => {
    try {
      return JSON.parse(localStorage.getItem("racore_canvas_reviews") || "{}");
    } catch {
      return {};
    }
  });

  const loadCanvas = async () => {
    if (!workspaceRoot) return;
    setLoading(true);
    try {
      const res = await analyzeRepoCanvas(workspaceRoot);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCanvas();
  }, [workspaceRoot]);

  const setNodeReview = (id: string, status: ReviewStatus) => {
    const next = { ...reviews, [id]: status };
    setReviews(next);
    localStorage.setItem("racore_canvas_reviews", JSON.stringify(next));
  };

  const sep = workspaceRoot.includes("\\") ? "\\" : "/";

  return (
    <div className="canvas-shell">
      {/* Top Toolbar */}
      <header className="canvas-toolbar">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <strong style={{ fontSize: 13 }}>Repo Concept Canvas</strong>
          {data && (
            <span className="badge badge-api">
              {data.nodes.length} concepts · {data.totalFiles} files · {data.totalLines} lines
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
              setZoom(0.95);
              setPan({ x: 20, y: 20 });
            }}
            title="Reset View"
          >
            <RotateCcw size={13} />
          </button>
          <button className="secondary-btn" onClick={loadCanvas} disabled={loading}>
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
              width: 1400,
              height: 1100,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "0 0",
            }}
          >
            {/* SVG Edges */}
            <svg
              width={1400}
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
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="rgba(122,162,247,0.55)" />
                </marker>
              </defs>
              {data?.edges.map((edge, idx) => {
                const a = data.nodes.find((n) => n.id === edge.from);
                const b = data.nodes.find((n) => n.id === edge.to);
                if (!a || !b) return null;
                const x1 = a.x + 130;
                const y1 = a.y + 72;
                const x2 = b.x + 130;
                const y2 = b.y + 72;
                const cx = (x1 + x2) / 2;
                return (
                  <path
                    key={idx}
                    d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="rgba(122,162,247,0.32)"
                    strokeWidth="1.5"
                    markerEnd="url(#arrow)"
                  />
                );
              })}
            </svg>

            {/* Concept Nodes */}
            {data?.nodes.map((node) => {
              const color = CATEGORY_COLORS[node.category] ?? "#8f8f8f";
              const review = reviews[node.id] ?? "unreviewed";
              const isSelected = selected?.id === node.id;

              return (
                <div
                  key={node.id}
                  className={`concept-node ${isSelected ? "selected" : ""}`}
                  style={{
                    left: node.x,
                    top: node.y,
                    borderTopColor: color,
                  }}
                  onClick={() => setSelected(node)}
                >
                  <div className="concept-node-head">
                    <span className="concept-node-title">{node.label}</span>
                    <span className="badge" style={{ background: `${color}22`, color }}>
                      {node.category}
                    </span>
                  </div>

                  <div className="concept-node-stats">
                    <span>{node.fileCount} files</span>
                    <span>· {node.lineCount} lines</span>
                    <span style={{ color: node.testCases.length > 0 ? "#73c991" : "var(--text-muted)" }}>
                      · <FlaskConical size={10} style={{ verticalAlign: "middle" }} /> {node.testCases.length} tests
                    </span>
                  </div>

                  {node.symbols.length > 0 && (
                    <div className="concept-node-symbols">
                      {node.symbols.slice(0, 3).map((s, i) => (
                        <span key={i} className="context-chip" style={{ fontSize: 10 }}>
                          {s}
                        </span>
                      ))}
                    </div>
                  )}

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

        {/* Right Peer-Review Inspector Drawer */}
        {selected && (
          <aside className="canvas-inspector">
            <div className="sidebar-header">
              <span>{selected.label}</span>
              <button className="icon-btn" onClick={() => setSelected(null)}>
                <X size={14} />
              </button>
            </div>
            <div style={{ padding: 12, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14 }}>
              {/* Peer Review Actions */}
              <div>
                <div className="field-label" style={{ marginBottom: 6 }}>
                  Peer Review Status
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  {(["approved", "unreviewed", "flagged"] as ReviewStatus[]).map((st) => (
                    <button
                      key={st}
                      className={reviews[selected.id] === st ? "primary-btn" : "secondary-btn"}
                      style={{ fontSize: 11, padding: "4px 8px", textTransform: "capitalize" }}
                      onClick={() => setNodeReview(selected.id, st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Files */}
              <div>
                <div className="field-label" style={{ marginBottom: 4 }}>
                  Files ({selected.fileCount})
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  {selected.files.map((f) => (
                    <button
                      key={f}
                      className="tree-row"
                      style={{ paddingLeft: 6, height: 24, borderRadius: 4, width: "100%", textAlign: "left" }}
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

              {/* Symbols */}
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

              {/* Test Cases */}
              <div>
                <div className="field-label" style={{ marginBottom: 4 }}>
                  Test Cases ({selected.testCases.length})
                </div>
                {selected.testCases.length === 0 ? (
                  <div style={{ fontSize: 11.5, color: "#e2c08d" }}>
                    No tests detected yet in this concept — great target for peer review!
                  </div>
                ) : (
                  selected.testCases.map((tc, i) => (
                    <div
                      key={i}
                      style={{
                        fontSize: 11,
                        fontFamily: "var(--font-mono)",
                        padding: "3px 6px",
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
                {selected.history.length === 0 ? (
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    No git history found for this path.
                  </div>
                ) : (
                  selected.history.map((cm) => (
                    <div
                      key={cm.hash}
                      style={{
                        padding: "6px 8px",
                        borderLeft: "2px solid var(--accent-blue)",
                        background: "var(--bg-card)",
                        borderRadius: "0 4px 4px 0",
                        marginBottom: 6,
                      }}
                    >
                      <div style={{ fontSize: 11.5, color: "var(--text-primary)" }}>
                        {cm.message}
                      </div>
                      <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                        <code style={{ color: "#7aa2f7" }}>{cm.hash}</code> · {cm.author} · {cm.date}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
