import { ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** One big tappable choice: an icon, a name, one line, and an arrow. */
export function ChoiceRow({
  Icon,
  title,
  line,
  onClick,
  className = "",
}: {
  Icon: LucideIcon;
  title: ReactNode;
  line: ReactNode;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button type="button" className={`choice-row ${className}`} onClick={onClick}>
      <span className="kind-icon" aria-hidden="true">
        <Icon size={22} strokeWidth={1.9} />
      </span>
      <span className="grow">
        <b>{title}</b>
        <small>{line}</small>
      </span>
      <ChevronRight size={18} aria-hidden="true" className="chev" />
    </button>
  );
}

/** "Step 1 of 2" as a short bar, for flows with more than one screen. */
export function StepDots({ at, of }: { at: number; of: number }) {
  return (
    <span className="step-dots" role="img" aria-label={`Step ${at} of ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i < at ? "on" : ""} />
      ))}
    </span>
  );
}

/** A few examples to tap, so an empty box never leaves you stuck. */
export function Examples({ items, onPick, label = "Try" }: { items: string[]; onPick: (s: string) => void; label?: string }) {
  return (
    <div className="examples">
      <span>{label}</span>
      {items.map((s) => (
        <button type="button" key={s} className="chip" onClick={() => onPick(s)}>
          {s}
        </button>
      ))}
    </div>
  );
}
