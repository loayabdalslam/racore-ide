import { useState } from "react";
import { Copy, Check } from "lucide-react";

function CodeCard({
  lang,
  code,
  canApply,
  onApply,
}: {
  lang: string;
  code: string;
  canApply?: boolean;
  onApply?: (code: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="ai-code-block" dir="ltr">
      <div className="ai-code-header">
        <span>{lang || "text"}</span>
        <div className="ai-code-actions">
          {canApply && onApply && (
            <button
              className="menu-btn"
              style={{ fontSize: 10.5, padding: "2px 6px", color: "var(--accent-blue)" }}
              onClick={() => onApply(code)}
              title="Apply code to active file"
            >
              Apply
            </button>
          )}
          <button
            className="menu-btn"
            style={{
              fontSize: 10.5,
              padding: "2px 6px",
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
            }}
            onClick={() => {
              navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            }}
          >
            {copied ? <Check size={11} /> : <Copy size={11} />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      <pre className="ai-code-pre">{code}</pre>
    </div>
  );
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderInline(line: string): string {
  let out = escapeHtml(line);
  out = out.replace(
    /`([^`]+)`/g,
    `<code dir="ltr" style="background:rgba(255,255,255,0.08);padding:1px 5px;border-radius:4px;font-family:var(--font-mono);font-size:0.9em;color:#e2c08d;">$1</code>`
  );
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
    `<a href="$2" target="_blank" rel="noreferrer" style="color:var(--accent-blue);text-decoration:underline;">$1</a>`
  );
  out = out.replace(/\*\*([^*]+)\*\*/g, `<strong>$1</strong>`);
  out = out.replace(/~~([^~]+)~~/g, `<del style="opacity:0.7;">$1</del>`);
  out = out.replace(/\*([^*]+)\*/g, `<em>$1</em>`);
  return out;
}

function renderMarkdownBlock(md: string): string {
  const lines = md.split("\n");
  const html: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      html.push("</ul>");
      inUl = false;
    }
    if (inOl) {
      html.push("</ol>");
      inOl = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const t = raw.trim();

    if (!t) {
      closeLists();
      html.push(`<div style="height:6px;"></div>`);
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(t)) {
      closeLists();
      html.push(`<hr style="border:none;border-top:1px solid var(--border-default);margin:10px 0;" />`);
      continue;
    }

    const hMatch = t.match(/^(#{1,4})\s+(.*)$/);
    if (hMatch) {
      closeLists();
      const lvl = hMatch[1].length;
      const sizes = ["1.35em", "1.2em", "1.08em", "1em"];
      html.push(
        `<h${lvl} dir="auto" style="margin:10px 0 5px;font-size:${sizes[lvl - 1]};font-weight:600;color:var(--text-primary);">${renderInline(hMatch[2])}</h${lvl}>`
      );
      continue;
    }

    if (t.startsWith("> ")) {
      closeLists();
      html.push(
        `<blockquote dir="auto" style="border-inline-start:3px solid var(--accent-blue);padding:4px 10px;margin:6px 0;color:var(--text-secondary);background:rgba(79,156,249,0.06);border-radius:4px;">${renderInline(t.slice(2))}</blockquote>`
      );
      continue;
    }

    const ulMatch = raw.match(/^\s*[-*]\s+(.*)$/);
    if (ulMatch) {
      if (inOl) {
        html.push("</ol>");
        inOl = false;
      }
      if (!inUl) {
        html.push(`<ul dir="auto" style="margin:4px 0;padding-inline-start:20px;line-height:1.6;">`);
        inUl = true;
      }
      html.push(`<li>${renderInline(ulMatch[1])}</li>`);
      continue;
    }

    const olMatch = raw.match(/^\s*\d+\.\s+(.*)$/);
    if (olMatch) {
      if (inUl) {
        html.push("</ul>");
        inUl = false;
      }
      if (!inOl) {
        html.push(`<ol dir="auto" style="margin:4px 0;padding-inline-start:22px;line-height:1.6;">`);
        inOl = true;
      }
      html.push(`<li>${renderInline(olMatch[1])}</li>`);
      continue;
    }

    closeLists();
    html.push(
      `<p dir="auto" style="margin:2px 0;line-height:1.62;text-align:start;">${renderInline(raw)}</p>`
    );
  }

  closeLists();
  return html.join("");
}

export function MarkdownRenderer({
  content,
  canApply,
  onApply,
}: {
  content: string;
  canApply?: boolean;
  onApply?: (code: string) => void;
}) {
  const regex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  const parts: { type: "text" | "code"; lang?: string; content: string }[] = [];
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(content)) !== null) {
    if (match.index > last) {
      parts.push({ type: "text", content: content.slice(last, match.index) });
    }
    parts.push({
      type: "code",
      lang: match[1] || "text",
      content: match[2].replace(/\n$/, ""),
    });
    last = match.index + match[0].length;
  }
  if (last < content.length) {
    parts.push({ type: "text", content: content.slice(last) });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {parts.map((part, idx) =>
        part.type === "code" ? (
          <CodeCard
            key={idx}
            lang={part.lang || "text"}
            code={part.content}
            canApply={canApply}
            onApply={onApply}
          />
        ) : (
          <div
            key={idx}
            dir="auto"
            dangerouslySetInnerHTML={{ __html: renderMarkdownBlock(part.content) }}
          />
        )
      )}
    </div>
  );
}
