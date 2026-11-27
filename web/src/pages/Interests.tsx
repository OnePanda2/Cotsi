import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../api";
import { useMe } from "../App";
import { InterestPicker } from "../components/Interests";

/** Change what you're into, any time (Settings, Home, and the new-lesson pages link here). */
export function InterestsPage() {
  const { me, reload } = useMe();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [value, setValue] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  if (!me) return <p className="muted center">Loading…</p>;
  const current = value ?? me.prefs.interests ?? [];
  const back = params.get("back") || "/";

  const save = async () => {
    setBusy(true);
    setNote("");
    try {
      await api("PUT", "/prefs", { ...me.prefs, interests: current });
      await reload();
      navigate(back.startsWith("/") ? back : "/");
    } catch (err) {
      setNote(err instanceof ApiError ? err.message : "Couldn't save. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="welcome2 interests-page">
      <header>
        <h1>What are you into?</h1>
        <p className="lede small">Cotsi suggests topics and books from these. Pick as many as you like, and change them any time.</p>
      </header>
      <InterestPicker value={current} onChange={setValue} />
      <div className="welcome-foot">
        {note && <div className="notice error">{note}</div>}
        <button className="btn wide" onClick={() => void save()} disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
