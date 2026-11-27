import { ArrowLeft, BookOpen, Headphones } from "lucide-react";
import { type ReactNode, useState } from "react";
import { api, ApiError } from "../api";
import { useMe } from "../App";
import { reader } from "../speech";
import type { Prefs } from "../types";
import { useUi } from "../ui";
import { ChoiceRow, StepDots } from "./Choice";
import { InterestPicker } from "./Interests";
import { useVoicesOn, VoicePicker, VoicesSoon } from "./Voice";

export const SHOW_IDEAS = ["Friends", "The Office", "Harry Potter", "Marvel's Avengers", "3 Idiots", "Taarak Mehta Ka Ooltah Chashmah"];

/** Pick the shows, movies or characters lessons use, or no characters at all. */
export function ShowsPicker({ prefs, onChange }: { prefs: Prefs; onChange: (p: Prefs) => void }) {
  const plain = prefs.style === "plain";
  const shows = prefs.shows ?? "";
  const listed = shows.split(",").map((s) => s.trim()).filter(Boolean);
  const toggle = (name: string) => {
    const next = listed.includes(name) ? listed.filter((s) => s !== name) : [...listed, name];
    onChange({ ...prefs, style: "characters", shows: next.join(", ") });
  };
  return (
    <div className="shows-pick">
      <div className="chips">
        {SHOW_IDEAS.map((s) => (
          <button type="button" key={s} className={`chip${!plain && listed.includes(s) ? " on" : ""}`} aria-pressed={!plain && listed.includes(s)} onClick={() => toggle(s)}>
            {s}
          </button>
        ))}
      </div>
      <input
        type="text"
        value={plain ? "" : shows}
        onChange={(e) => onChange({ ...prefs, style: "characters", shows: e.target.value })}
        placeholder="Or type your own, e.g. Panchayat, Naruto, Sherlock"
        maxLength={200}
        aria-label="Your favorite shows, movies or characters"
      />
      <label className="check">
        <input type="checkbox" checked={plain} onChange={(e) => onChange({ ...prefs, style: e.target.checked ? "plain" : "characters" })} />
        No characters, keep it plain
      </label>
    </div>
  );
}

const LANGS: { id: "" | "hi" | "mr"; name: string; native: string }[] = [
  { id: "", name: "English", native: "English" },
  { id: "hi", name: "Hindi", native: "हिंदी" },
  { id: "mr", name: "Marathi", native: "मराठी" },
];

/** The language lessons are taught in. Technical terms stay in English. */
export function LanguagePicker({ prefs, onChange }: { prefs: Prefs; onChange: (p: Prefs) => void }) {
  const current = prefs.lang ?? "";
  return (
    <div className="segmented three" role="radiogroup" aria-label="Lesson language">
      {LANGS.map((l) => (
        <button
          type="button"
          key={l.id || "en"}
          role="radio"
          aria-checked={current === l.id}
          className={current === l.id ? "on" : ""}
          onClick={() => onChange({ ...prefs, lang: l.id || undefined })}
          lang={l.id || "en"}
        >
          <b>{l.native}</b>
          {l.id && <small>{l.name}</small>}
        </button>
      ))}
    </div>
  );
}

/**
 * Asked once after sign-up (and once for people who joined before it existed):
 * reading lessons with characters, or listening to them read aloud.
 */
function ChooseModeOld() {
  const { me, reload } = useMe();
  const [prefs, setPrefs] = useState<Prefs>(me!.prefs);
  const [step, setStep] = useState<"mode" | "read" | "listen">("mode");
  const VOICES_ON = useVoicesOn();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const save = async (next: Prefs) => {
    setBusy(true);
    setNote("");
    try {
      reader.stop();
      await api("PUT", "/prefs", next);
      await reload();
    } catch (err) {
      setNote(err instanceof ApiError ? err.message : "Couldn't save that. Please try again.");
      setBusy(false);
    }
  };
  const ready = step !== "read" || prefs.style === "plain" || Boolean(prefs.shows?.trim());

  return (
    <div className="panel welcome">
      {step === "mode" && (
        <>
          <h1>How do you like to learn?</h1>
          <p className="lede small">Pick what suits you. You can switch any time in Settings.</p>
          <div className="lang-pick">
            <b>Teach me in</b>
            <LanguagePicker prefs={prefs} onChange={setPrefs} />
            {prefs.lang && <small className="fine">Technical words stay in English, as they're used at work.</small>}
          </div>
          <div className="modes">
            <button className="mode-card" onClick={() => setStep("read")}>
              <span className="mode-icon" aria-hidden="true">
                📖
              </span>
              <b>Reading</b>
              <small>Read your lessons, with scenes starring characters from shows you love.</small>
            </button>
            <button className="mode-card" onClick={() => setStep("listen")}>
              <span className="mode-icon" aria-hidden="true">
                🎧
              </span>
              <b>Listening</b>
              <small>
                {VOICES_ON
                  ? "Cotsi reads lessons aloud in a voice you choose, and you can play a calm game while you listen."
                  : "Plain lessons with no characters and a calm game alongside. Natural read-aloud voices are coming soon."}
              </small>
            </button>
          </div>
        </>
      )}

      {step === "read" && (
        <>
          <button className="link back" onClick={() => setStep("mode")}>
            ← Back
          </button>
          <h1>Who should star in your lessons?</h1>
          <p className="lede small">Cotsi explains ideas through characters you already know. Pick one or more, or type your own.</p>
          <ShowsPicker prefs={prefs} onChange={setPrefs} />
        </>
      )}

      {step === "listen" && (
        <>
          <button
            className="link back"
            onClick={() => {
              reader.stop();
              setStep("mode");
            }}
          >
            ← Back
          </button>
          {VOICES_ON ? (
            <>
              <h1>Choose your voice</h1>
              <p className="lede small">Tap ▶ to hear each one.</p>
              <VoicePicker voice={prefs.voice} rate={prefs.rate} lang={prefs.lang ?? ""} onChange={(v) => setPrefs({ ...prefs, ...v })} />
            </>
          ) : (
            <>
              <h1>Listening mode</h1>
              <p className="lede small">Plain lessons with no characters, and a calm game to play alongside.</p>
              <VoicesSoon />
            </>
          )}
        </>
      )}

      {step !== "mode" && (
        <>
          <p className="fine">You can change this any time in Settings.</p>
          {note && <div className="notice error">{note}</div>}
          <button className="btn" disabled={busy || !ready} onClick={() => void save({ ...prefs, mode: step })}>
            {busy ? "Saving…" : "Start learning"}
          </button>
        </>
      )}
    </div>
  );
}

/** The new design: two steps, one big choice each, with the language as a small row on top. */
function ChooseMode() {
  const { me, reload } = useMe();
  const [prefs, setPrefs] = useState<Prefs>(me!.prefs);
  const [step, setStep] = useState<"mode" | "read" | "listen" | "interests">("mode");
  const [mode, setMode] = useState<"read" | "listen">("read");
  const VOICES_ON = useVoicesOn();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const save = async (next: Prefs) => {
    setBusy(true);
    setNote("");
    try {
      reader.stop();
      await api("PUT", "/prefs", next);
      await reload();
    } catch (err) {
      setNote(err instanceof ApiError ? err.message : "Couldn't save that. Please try again.");
      setBusy(false);
    }
  };
  const back = () => {
    reader.stop();
    setStep(step === "interests" ? mode : "mode");
  };
  const pick = (m: "read" | "listen") => {
    setMode(m);
    setStep(m);
  };
  const ready = step !== "read" || prefs.style === "plain" || Boolean(prefs.shows?.trim());
  const at = step === "mode" ? 1 : step === "interests" ? 3 : 2;

  return (
    <div className="welcome2">
      <div className="welcome-top">
        {step === "mode" ? (
          <span className="icon-space" />
        ) : (
          <button className="icon-btn" onClick={back} aria-label="Back">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
        )}
        <StepDots at={at} of={3} />
        <span className="icon-space" />
      </div>

      {step === "mode" && (
        <>
          <header>
            <h1>How do you like to learn?</h1>
            <p className="lede small">You can change this any time in Settings.</p>
          </header>
          <div className="lang-row">
            <span>Teach me in</span>
            <LanguagePicker prefs={prefs} onChange={setPrefs} />
          </div>
          {prefs.lang && <p className="fine lang-note">Technical words stay in English, as they're used at work.</p>}
          <div className="choice-list two">
            <ChoiceRow Icon={BookOpen} title="Reading" line="Read your lessons, with scenes starring characters from shows you love." onClick={() => pick("read")} />
            <ChoiceRow
              Icon={Headphones}
              title="Listening"
              line={
                VOICES_ON
                  ? "Cotsi reads lessons aloud in a voice you choose. Play a calm game while you listen."
                  : "Plain lessons with a calm game alongside. Read-aloud voices are coming soon."
              }
              onClick={() => pick("listen")}
            />
          </div>
        </>
      )}

      {step === "read" && (
        <>
          <header>
            <h1>Who should star in your lessons?</h1>
            <p className="lede small">Cotsi explains ideas through characters you already know. Pick one or more, or type your own.</p>
          </header>
          <ShowsPicker prefs={prefs} onChange={setPrefs} />
        </>
      )}

      {step === "listen" &&
        (VOICES_ON ? (
          <>
            <header>
              <h1>Choose your voice</h1>
              <p className="lede small">Tap play to hear each one.</p>
            </header>
            <VoicePicker voice={prefs.voice} rate={prefs.rate} lang={prefs.lang ?? ""} onChange={(v) => setPrefs({ ...prefs, ...v })} />
          </>
        ) : (
          <>
            <header>
              <h1>Listening mode</h1>
              <p className="lede small">Plain lessons with no characters, and a calm game to play alongside.</p>
            </header>
            <VoicesSoon />
          </>
        ))}

      {step === "interests" && (
        <>
          <header>
            <h1>What are you into?</h1>
            <p className="lede small">Cotsi will suggest topics and books you'll enjoy. Pick as many as you like.</p>
          </header>
          <InterestPicker value={prefs.interests ?? []} onChange={(interests) => setPrefs({ ...prefs, interests })} />
        </>
      )}

      {(step === "read" || step === "listen") && (
        <div className="welcome-foot">
          <button className="btn wide" disabled={!ready} onClick={() => setStep("interests")}>
            Next
          </button>
        </div>
      )}
      {step === "interests" && (
        <div className="welcome-foot">
          {note && <div className="notice error">{note}</div>}
          <button className="btn wide" disabled={busy} onClick={() => void save({ ...prefs, mode, interests: prefs.interests ?? [] })}>
            {busy ? "Saving…" : "Start learning"}
          </button>
          {!prefs.interests?.length && <p className="fine center">You can skip this and add them later in Settings.</p>}
        </div>
      )}
    </div>
  );
}

/** Signed-in pages wait until the learner has said whether they read or listen. */
export function LearnModeGate({ children }: { children: ReactNode }) {
  const { me } = useMe();
  const ui = useUi();
  if (me && !me.prefs.mode) return ui ? <ChooseMode /> : <ChooseModeOld />;
  return <>{children}</>;
}
