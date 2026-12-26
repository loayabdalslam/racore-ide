import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  sub?: string;
}

export function ThemedSelect({
  value,
  options,
  onChange,
  prefixIcon,
  title,
  placement = "down",
  maxWidth,
  fullWidth,
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  prefixIcon?: React.ReactNode;
  title?: string;
  placement?: "up" | "down";
  maxWidth?: number;
  fullWidth?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const active = options.find((o) => o.value === value) ?? options[0];

  return (
    <div
      ref={ref}
      className="tselect-wrap"
      style={{
        width: fullWidth ? "100%" : undefined,
        maxWidth,
      }}
    >
      <button
        type="button"
        className={`tselect-trigger ${open ? "open" : ""}`}
        onClick={() => setOpen((o) => !o)}
        title={title}
      >
        {prefixIcon && <span className="tselect-icon">{prefixIcon}</span>}
        {active?.icon && <span className="tselect-icon">{active.icon}</span>}
        <span className="tselect-label">{active?.label ?? value}</span>
        <ChevronDown
          size={12}
          className="tselect-chevron"
          style={{ transform: open ? "rotate(180deg)" : undefined }}
        />
      </button>

      {open && (
        <div
          className={`tselect-menu ${placement === "up" ? "up" : "down"}`}
          role="listbox"
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                type="button"
                key={opt.value}
                className={`tselect-option ${selected ? "selected" : ""}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                {opt.icon && <span className="tselect-icon">{opt.icon}</span>}
                <span className="tselect-opt-text">
                  <span className="tselect-opt-label">{opt.label}</span>
                  {opt.sub && <span className="tselect-opt-sub">{opt.sub}</span>}
                </span>
                {selected && <Check size={12} color="var(--accent-blue)" style={{ flexShrink: 0 }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
