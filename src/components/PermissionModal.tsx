import { ShieldAlert } from "lucide-react";
import { useIdeStore } from "../store/useIdeStore";

export function PermissionModal() {
  const { pendingPermission, answerPermission } = useIdeStore();
  if (!pendingPermission) return null;

  return (
    <div className="modal-backdrop" style={{ paddingTop: "18vh", zIndex: 200 }}>
      <div
        className="palette-modal"
        style={{
          width: "min(480px, 90vw)",
          padding: 18,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
          <ShieldAlert size={18} color="#dcdcaa" />
          <span>{pendingPermission.title}</span>
        </div>

        <p style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
          {pendingPermission.description}
        </p>

        {pendingPermission.command && (
          <pre
            style={{
              background: "#111",
              border: "1px solid var(--border-default)",
              borderRadius: 6,
              padding: "8px 10px",
              fontFamily: "var(--font-mono)",
              fontSize: 12,
              color: "#4ec9b0",
              overflowX: "auto",
            }}
          >
            {pendingPermission.command}
          </pre>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 8,
            marginTop: 4,
            flexWrap: "wrap",
          }}
        >
          <button
            className="secondary-btn"
            onClick={() => answerPermission(false, false)}
          >
            Deny
          </button>
          <button
            className="secondary-btn"
            onClick={() => answerPermission(true, true)}
          >
            Always Allow in Workspace
          </button>
          <button
            className="primary-btn"
            onClick={() => answerPermission(true, false)}
          >
            Allow Once
          </button>
        </div>
      </div>
    </div>
  );
}
