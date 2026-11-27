import { MoreHorizontal } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

export type MoreItem = { label: string; icon?: ReactNode; danger?: boolean; onClick: () => void };

/** Actions people need now and then (download, delete), kept out of the way behind "⋯". */
export function MoreMenu({
  items,
  label = "More actions",
  className = "",
  iconSize = 20,
}: {
  items: MoreItem[];
  label?: string;
  className?: string;
  iconSize?: number;
}) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div className={`more ${className}${open ? " open" : ""}`} ref={box}>
      <button
        type="button"
        className="icon-btn"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          // Open upwards when there isn't room below (rows near the bottom of the side panel).
          const r = box.current?.getBoundingClientRect();
          setUp(Boolean(r && window.innerHeight - r.bottom < 60 + items.length * 44));
          setOpen(!open);
        }}
      >
        <MoreHorizontal size={iconSize} aria-hidden="true" />
      </button>
      {open && (
        <div className={`more-menu${up ? " up" : ""}`} role="menu">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              className={it.danger ? "danger" : ""}
              onClick={() => {
                setOpen(false);
                it.onClick();
              }}
            >
              {it.icon}
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
