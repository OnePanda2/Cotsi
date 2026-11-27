import { X } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { KIND, type Kind, KindIcon } from "./Kinds";

/** "What do you want to start?": the three kinds of lesson, as a sheet. */
export function NewSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="sheet-scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Start something new" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <b>Start something new</b>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {(["topic", "book", "job"] as Kind[]).map((k) => (
          <Link key={k} className={`start-row k-${k}`} to={KIND[k].to} onClick={onClose}>
            <KindIcon kind={k} />
            <span className="grow">
              <b>{KIND[k].start}</b>
              <small>{KIND[k].line}</small>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
