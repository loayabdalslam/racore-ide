import { useEffect, useState } from "react";
import { ZoomIn, ZoomOut, RotateCcw, FileArchive, Loader2 } from "lucide-react";
import { getFileSize, readFileBase64 } from "../lib/tauri";

export type PreviewKind =
  | "image"
  | "svg"
  | "video"
  | "audio"
  | "pdf"
  | "binary"
  | "markdown"
  | "html"
  | "text";

export function detectPreviewKind(fileName: string): PreviewKind {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".svg")) return "svg";
  if (/\.(png|jpe?g|gif|webp|bmp|ico|avif)$/.test(lower)) return "image";
  if (/\.(mp4|webm|mov|m4v|ogv)$/.test(lower)) return "video";
  if (/\.(mp3|wav|ogg|m4a|flac|aac)$/.test(lower)) return "audio";
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".md") || lower.endsWith(".markdown")) return "markdown";
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "html";
  if (/\.(zip|tar|gz|7z|rar|exe|dll|so|dylib|wasm|bin|sqlite|db|ttf|otf|woff2?)$/.test(lower)) {
    return "binary";
  }
  return "text";
}

function getMimeType(fileName: string): string {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  const map: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    bmp: "image/bmp",
    ico: "image/x-icon",
    avif: "image/avif",
    svg: "image/svg+xml",
    mp4: "video/mp4",
    webm: "video/webm",
    mov: "video/quicktime",
    ogv: "video/ogg",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    m4a: "audio/mp4",
    flac: "audio/flac",
    aac: "audio/aac",
    pdf: "application/pdf",
  };
  return map[ext] ?? "application/octet-stream";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderSimpleMarkdown(md: string): string {
  let html = escapeHtml(md);
  // code blocks
  html = html.replace(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g, (_, _l, code) => {
    return `<pre style="background:#111;border:1px solid #2a2a2a;border-radius:6px;padding:12px;overflow:auto;font-family:monospace;font-size:12px;"><code>${code}</code></pre>`;
  });
  html = html.replace(/`([^`]+)`/g, `<code style="background:#252525;padding:1px 5px;border-radius:4px;font-family:monospace;font-size:12px;">$1</code>`);
  html = html.replace(/^### (.*)$/gm, `<h3 style="margin:14px 0 6px;font-size:15px;">$1</h3>`);
  html = html.replace(/^## (.*)$/gm, `<h2 style="margin:18px 0 8px;font-size:18px;border-bottom:1px solid #2a2a2a;padding-bottom:4px;">$1</h2>`);
  html = html.replace(/^# (.*)$/gm, `<h1 style="margin:12px 0 10px;font-size:22px;">$1</h1>`);
  html = html.replace(/\*\*([^*]+)\*\*/g, `<strong>$1</strong>`);
  html = html.replace(/^\s*[-*] (.*)$/gm, `<li style="margin-left:18px;line-height:1.6;">$1</li>`);
  html = html.replace(/\n/g, "<br/>");
  return html;
}

export function FilePreviewer({
  path,
  name,
  textContent,
  kind,
}: {
  path: string;
  name: string;
  textContent: string;
  kind: PreviewKind;
}) {
  const [dataUrl, setDataUrl] = useState<string>("");
  const [size, setSize] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let active = true;
    setError("");
    setDataUrl("");
    setZoom(1);

    getFileSize(path)
      .then((s) => active && setSize(s))
      .catch(() => {});

    if (kind === "image" || kind === "video" || kind === "audio" || kind === "pdf") {
      setLoading(true);
      readFileBase64(path)
        .then((b64) => {
          if (!active) return;
          const mime = getMimeType(name);
          setDataUrl(`data:${mime};base64,${b64}`);
        })
        .catch((e) => active && setError(String(e)))
        .finally(() => active && setLoading(false));
    }

    return () => {
      active = false;
    };
  }, [path, name, kind]);

  if (kind === "markdown") {
    return (
      <div
        style={{
          height: "100%",
          overflowY: "auto",
          padding: "24px 32px",
          background: "var(--bg-editor)",
          color: "var(--text-primary)",
          lineHeight: 1.65,
          maxWidth: 900,
          margin: "0 auto",
        }}
        dangerouslySetInnerHTML={{ __html: renderSimpleMarkdown(textContent) }}
      />
    );
  }

  if (kind === "html") {
    return (
      <iframe
        title={name}
        sandbox="allow-scripts"
        srcDoc={textContent}
        style={{
          width: "100%",
          height: "100%",
          border: "none",
          background: "#fff",
        }}
      />
    );
  }

  if (kind === "svg") {
    const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(textContent)}`;
    return (
      <div className="preview-stage">
        <div className="preview-toolbar">
          <span>SVG Preview · {formatBytes(size || textContent.length)}</span>
          <div style={{ display: "flex", gap: 4 }}>
            <button className="icon-btn" onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))}>
              <ZoomOut size={14} />
            </button>
            <button className="icon-btn" onClick={() => setZoom(1)}>
              <RotateCcw size={13} />
            </button>
            <button className="icon-btn" onClick={() => setZoom((z) => Math.min(4, z + 0.25))}>
              <ZoomIn size={14} />
            </button>
          </div>
        </div>
        <div className="preview-canvas">
          <img
            src={svgUrl}
            alt={name}
            style={{
              maxWidth: "85%",
              maxHeight: "85%",
              transform: `scale(${zoom})`,
              transition: "transform 0.12s",
            }}
          />
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="preview-stage" style={{ alignItems: "center", justifyContent: "center", gap: 8 }}>
        <Loader2 size={18} className="spin" />
        <span style={{ color: "var(--text-muted)", fontSize: 12.5 }}>Loading preview...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="preview-stage" style={{ alignItems: "center", justifyContent: "center", color: "#f48771" }}>
        {error}
      </div>
    );
  }

  if (kind === "image" && dataUrl) {
    return (
      <div className="preview-stage">
        <div className="preview-toolbar">
          <span>
            {name} · {formatBytes(size)} · {Math.round(zoom * 100)}%
          </span>
          <div style={{ display: "flex", gap: 4 }}>
            <button className="icon-btn" onClick={() => setZoom((z) => Math.max(0.2, z - 0.2))} title="Zoom Out">
              <ZoomOut size={14} />
            </button>
            <button className="icon-btn" onClick={() => setZoom(1)} title="Reset Zoom">
              <RotateCcw size={13} />
            </button>
            <button className="icon-btn" onClick={() => setZoom((z) => Math.min(5, z + 0.2))} title="Zoom In">
              <ZoomIn size={14} />
            </button>
          </div>
        </div>
        <div className="preview-canvas">
          <img
            src={dataUrl}
            alt={name}
            style={{
              maxWidth: "90%",
              maxHeight: "90%",
              objectFit: "contain",
              transform: `scale(${zoom})`,
              transition: "transform 0.12s",
              borderRadius: 4,
            }}
          />
        </div>
      </div>
    );
  }

  if (kind === "video" && dataUrl) {
    return (
      <div className="preview-stage" style={{ alignItems: "center", justifyContent: "center", padding: 24 }}>
        <video
          src={dataUrl}
          controls
          style={{ maxWidth: "92%", maxHeight: "88%", borderRadius: 8, background: "#000" }}
        />
      </div>
    );
  }

  if (kind === "audio" && dataUrl) {
    return (
      <div className="preview-stage" style={{ alignItems: "center", justifyContent: "center", gap: 14 }}>
        <div style={{ fontSize: 15, fontWeight: 600 }}>{name}</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{formatBytes(size)}</div>
        <audio src={dataUrl} controls style={{ width: "min(440px, 85%)" }} />
      </div>
    );
  }

  if (kind === "pdf" && dataUrl) {
    return (
      <iframe
        title={name}
        src={dataUrl}
        style={{ width: "100%", height: "100%", border: "none", background: "#1e1e1e" }}
      />
    );
  }

  return (
    <div className="preview-stage" style={{ alignItems: "center", justifyContent: "center", gap: 10 }}>
      <FileArchive size={40} color="var(--text-muted)" />
      <div style={{ fontSize: 14, fontWeight: 600 }}>{name}</div>
      <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
        Binary file · {formatBytes(size)}
      </div>
      <div style={{ fontSize: 11, color: "var(--text-muted)", maxWidth: 460, textAlign: "center", wordBreak: "break-all" }}>
        {path}
      </div>
    </div>
  );
}
