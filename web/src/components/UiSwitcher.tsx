import { UI_OPTIONS, UI_PREVIEW, setUi, useUi } from "../ui";

/** Preview only: a floating picker to compare the design options. */
export function UiSwitcher() {
  const ui = useUi();
  if (!UI_PREVIEW) return null;
  return (
    <div className="ui-switch" role="radiogroup" aria-label="Design option">
      <span>Design</span>
      {UI_OPTIONS.map((o) => (
        <button key={o.id || "now"} role="radio" aria-checked={ui === o.id} className={ui === o.id ? "on" : ""} onClick={() => setUi(o.id)}>
          {o.name}
        </button>
      ))}
    </div>
  );
}
