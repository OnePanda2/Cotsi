import { type ReactNode, useEffect, useRef, useState } from "react";

/** A small button that opens a panel of details below it; tap outside or press Esc to close. */
export function Popover({
  trigger,
  label,
  className = "",
  children,
}: {
  trigger: ReactNode;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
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
    <div className={`pop ${className}`} ref={box}>
      <button type="button" className="pop-trigger" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        {trigger}
      </button>
      {open && (
        <div className="pop-panel" role="dialog" aria-label={label}>
          {children}
        </div>
      )}
    </div>
  );
}
