import { Check } from "lucide-react";
import { AREAS, GENRES } from "../interests";

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" className={`chip pick-chip${on ? " on" : ""}`} aria-pressed={on} onClick={onClick}>
      {on && <Check size={14} aria-hidden="true" />}
      {children}
    </button>
  );
}

/**
 * What the learner is into: topic areas (tap one to see its parts, like Tech › Networking) and
 * book genres. Cotsi suggests topics and books from these.
 */
export function InterestPicker({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const picked = new Set(value);
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) {
      next.delete(id);
      // Unpicking an area also clears its parts.
      if (!id.includes("/")) for (const x of [...next]) if (x.startsWith(`${id}/`)) next.delete(x);
    } else next.add(id);
    onChange([...next]);
  };
  return (
    <div className="interests">
      <section aria-labelledby="int-topics">
        <h2 id="int-topics">Topics you're into</h2>
        <div className="chips">
          {AREAS.map((a) => (
            <Chip key={a.id} on={picked.has(a.id)} onClick={() => toggle(a.id)}>
              {a.name}
            </Chip>
          ))}
        </div>
        {AREAS.filter((a) => picked.has(a.id)).map((a) => (
          <div key={a.id} className="int-subs">
            <span className="int-sub-label">In {a.name}, what interests you most?</span>
            <div className="chips">
              {a.subs.map((s) => (
                <Chip key={s.id} on={picked.has(`${a.id}/${s.id}`)} onClick={() => toggle(`${a.id}/${s.id}`)}>
                  {s.name}
                </Chip>
              ))}
            </div>
          </div>
        ))}
      </section>
      <section aria-labelledby="int-books">
        <h2 id="int-books">Books you enjoy</h2>
        <div className="chips">
          {GENRES.map((g) => (
            <Chip key={g.id} on={picked.has(`book/${g.id}`)} onClick={() => toggle(`book/${g.id}`)}>
              {g.name}
            </Chip>
          ))}
        </div>
      </section>
    </div>
  );
}
