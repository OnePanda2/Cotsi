import { BookOpen, Headphones, Users } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../api";
import { useMe } from "../App";
import { Examples } from "../components/Choice";
import { KindIcon } from "../components/Kinds";
import { Link } from "react-router-dom";
import { suggestBooks, suggestTopics } from "../interests";
import { NotReady, useAiReady } from "../components/NotReady";
import { ShowsPicker } from "../components/LearnMode";
import { useVoicesOn } from "../components/Voice";
import type { Prefs, Track } from "../types";
import { useUi } from "../ui";

const COPY = {
  topic: { title: "What do you want to understand?", placeholder: "e.g. how HTTPS works, options trading, recursion", label: "Topic", cta: "Start learning" },
  book: { title: "Which book?", placeholder: "e.g. Atomic Habits by James Clear", label: "Book title", cta: "Teach me this book" },
};

const EXAMPLES = {
  topic: ["How HTTPS works", "Compound interest", "Recursion", "How vaccines work"],
  book: ["Atomic Habits", "The Psychology of Money", "Sapiens", "Deep Work"],
};

const DEPTHS = [
  { id: "quick", label: "Quick", hint: "One short overview" },
  { id: "standard", label: "Standard", hint: "One idea at a time" },
  { id: "deep", label: "Deep", hint: "Full breakdowns" },
];

export function StylePicker({ prefs, onChange }: { prefs: Prefs; onChange: (p: Prefs) => void }) {
  return (
    <fieldset className="style-picker">
      <legend>Who stars in your lessons?</legend>
      <ShowsPicker prefs={prefs} onChange={onChange} />
    </fieldset>
  );
}

export function NewLesson() {
  const { kind } = useParams();
  const { me, reload } = useMe();
  const aiReady = useAiReady();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [depth, setDepth] = useState("standard");
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const VOICES_ON = useVoicesOn();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ui = useUi();
  const [cast, setCast] = useState(false);

  useEffect(() => {
    if (me && !prefs) setPrefs(me.prefs);
  }, [me, prefs]);

  if (kind !== "topic" && kind !== "book") return <Navigate to="/" replace />;
  const copy = COPY[kind];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2 || busy) return;
    setBusy(true);
    setError("");
    try {
      if (prefs && me && JSON.stringify(prefs) !== JSON.stringify(me.prefs)) await api("PUT", "/prefs", prefs);
      const { track } = await api<{ track: Track }>("POST", "/tracks", { kind, title, depth });
      void reload();
      navigate(`/t/${track.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  if (ui) {
    const plain = prefs?.style === "plain";
    const listen = prefs?.mode === "listen";
    return (
      <form className="new2" onSubmit={submit}>
        <header className="new2-head">
          <KindIcon kind={kind} size={24} />
          <h1>{copy.title}</h1>
        </header>
        <NotReady />
        <div className="new2-ask">
          <input
            type="text"
            className="big-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={kind === "topic" ? "Type any topic" : "Type a book title"}
            maxLength={200}
            autoFocus
            required
            aria-label={copy.label}
          />
          {(() => {
            const mine = kind === "topic" ? suggestTopics(me?.prefs.interests) : suggestBooks(me?.prefs.interests);
            const back = `/interests?back=${encodeURIComponent(`/new/${kind}`)}`;
            return mine.length ? (
              <>
                <Examples label="For you" items={mine} onPick={setTitle} />
                <Link className="link small-link" to={back}>
                  Change your interests
                </Link>
              </>
            ) : (
              <>
                <Examples items={EXAMPLES[kind]} onPick={setTitle} />
                <Link className="link small-link" to={back}>
                  {me?.prefs.interests?.length
                    ? `Pick ${kind === "topic" ? "topics" : "book genres"} you're into for suggestions`
                    : "Tell Cotsi what you're into for suggestions"}
                </Link>
              </>
            );
          })()}
        </div>

        <div className="set-group new2-opts">
          <div className="opt">
            <span className="opt-label" id="depth-label">
              How deep?
            </span>
            <div className="pills" role="radiogroup" aria-labelledby="depth-label">
              {DEPTHS.map((d) => (
                <button type="button" key={d.id} role="radio" aria-checked={depth === d.id} className={depth === d.id ? "on" : ""} onClick={() => setDepth(d.id)}>
                  {d.label}
                </button>
              ))}
            </div>
            <small className="opt-hint">{DEPTHS.find((d) => d.id === depth)?.hint}.</small>
          </div>

          {prefs && kind === "topic" && !listen && (
            <div className="opt">
              <div className="opt-row">
                <Users size={18} aria-hidden="true" />
                <span className="grow">
                  <span className="opt-label">Starring</span>
                  <b>{plain ? "No characters" : prefs.shows?.trim() || "Pick a show"}</b>
                </span>
                <button type="button" className="btn ghost small" onClick={() => setCast(!cast)} aria-expanded={cast}>
                  {cast ? "Done" : "Change"}
                </button>
              </div>
              {cast && <ShowsPicker prefs={prefs} onChange={setPrefs} />}
            </div>
          )}
          {listen && VOICES_ON && (
            <p className="opt-row fine">
              <Headphones size={18} aria-hidden="true" /> Cotsi reads this lesson aloud. Change the voice in Settings.
            </p>
          )}
          {kind === "book" && (
            <p className="opt-row fine">
              <BookOpen size={18} aria-hidden="true" /> Book lessons use the plain style. Cotsi tells you when it isn't sure about a book's details.
            </p>
          )}
        </div>

        {error && <div className="notice error">{error}</div>}
        <button className="btn wide" disabled={busy || !aiReady || title.trim().length < 2}>
          {busy ? "Starting…" : copy.cta}
        </button>
      </form>
    );
  }

  return (
    <form className="panel form" onSubmit={submit}>
      <h1>{copy.title}</h1>
      <NotReady />
      <label>
        {copy.label}
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={copy.placeholder} maxLength={200} autoFocus required />
      </label>

      <fieldset>
        <legend>How deep?</legend>
        <div className="segmented">
          {DEPTHS.map((d) => (
            <button type="button" key={d.id} className={depth === d.id ? "on" : ""} onClick={() => setDepth(d.id)}>
              <b>{d.label}</b>
              <small>{d.hint}</small>
            </button>
          ))}
        </div>
      </fieldset>

      {prefs && kind === "topic" && prefs.mode !== "listen" && <StylePicker prefs={prefs} onChange={setPrefs} />}
      {prefs?.mode === "listen" && VOICES_ON && <p className="fine">🎧 Cotsi will read this lesson aloud. Change the voice in Settings.</p>}
      {kind === "book" && <p className="fine">Book lessons use the plain style. Cotsi tells you when it isn't sure about a book's details.</p>}

      {error && <div className="notice error">{error}</div>}
      <button className="btn" disabled={busy || !aiReady || title.trim().length < 2}>
        {busy ? "Starting…" : copy.cta}
      </button>
    </form>
  );
}
