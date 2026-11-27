import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import { useMe } from "../App";
import { useAuth } from "../auth";
import { ReminderControl } from "../components/Reminders";
import { LanguagePicker } from "../components/LearnMode";
import { useVoicesOn, VoicePicker, VoicesSoon } from "../components/Voice";

/** Matches the API: first name and last initial, e.g. "Riya S." */
function boardName(full: string): string {
  const parts = full.split(/\s+/).filter(Boolean);
  if (!parts.length) return "Learner";
  return parts.length > 1 ? `${parts[0]} ${[...parts[parts.length - 1]][0].toUpperCase()}.` : parts[0];
}
import type { Prefs } from "../types";
import { StylePicker } from "./NewLesson";
import { useUi } from "../ui";
import { ThemeToggle } from "../components/ThemeToggle";
import { Link } from "react-router-dom";
import { interestSummary } from "../interests";

export function Settings() {
  const { me, reload } = useMe();
  const { signOut } = useAuth();
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const VOICES_ON = useVoicesOn();
  const [note, setNote] = useState("");
  const ui = useUi();

  useEffect(() => {
    if (me && !prefs) setPrefs(me.prefs);
  }, [me, prefs]);

  if (!me || !prefs) return <p className="muted center">Loading…</p>;

  const save = async () => {
    try {
      await api("PUT", "/prefs", prefs);
      await reload();
      setNote("Saved.");
    } catch (err) {
      setNote(err instanceof ApiError ? err.message : "Couldn't save.");
    }
  };

  const wipe = async () => {
    if (!confirm("Delete your account and everything Cotsi has saved about you? This can't be undone.")) return;
    try {
      await api("DELETE", "/me");
      await signOut();
    } catch (err) {
      setNote(err instanceof ApiError ? err.message : "Couldn't delete your data.");
    }
  };

  const language = (
    <fieldset>
      <legend>Lesson language</legend>
      <LanguagePicker prefs={prefs} onChange={setPrefs} />
      <p className="fine">Cotsi teaches in this language from the next reply. Technical words stay in English.</p>
    </fieldset>
  );
  const how = (
    <fieldset>
      <legend>How you learn</legend>
      <div className="segmented">
        <button type="button" className={prefs.mode !== "listen" ? "on" : ""} onClick={() => setPrefs({ ...prefs, mode: "read" })}>
          <b>{ui ? "Reading" : "📖 Reading"}</b>
          <small>With characters</small>
        </button>
        <button type="button" className={prefs.mode === "listen" ? "on" : ""} onClick={() => setPrefs({ ...prefs, mode: "listen" })}>
          <b>{ui ? "Listening" : "🎧 Listening"}</b>
          <small>{VOICES_ON ? "Read aloud, plus a game" : "Plain lessons, plus a game"}</small>
        </button>
      </div>
    </fieldset>
  );
  const voice =
    prefs.mode === "listen" ? (
      <fieldset>
        <legend>Voice</legend>
        {VOICES_ON ? (
          <VoicePicker voice={prefs.voice} rate={prefs.rate} lang={prefs.lang ?? ""} onChange={(v) => setPrefs({ ...prefs, ...v })} />
        ) : (
          <VoicesSoon />
        )}
      </fieldset>
    ) : null;
  const styleOrBoard =
    prefs.mode === "listen" ? (
      <label className="check">
        <input type="checkbox" checked={prefs.board !== false} onChange={(e) => setPrefs({ ...prefs, board: e.target.checked ? undefined : false })} />
        <span>
          Show me on the game leaderboard as <b>{boardName(me.user.name)}</b>
        </span>
      </label>
    ) : (
      <StylePicker prefs={prefs} onChange={setPrefs} />
    );
  const visuals = (
    <label className="check">
      <input type="checkbox" checked={prefs.visuals !== false} onChange={(e) => setPrefs({ ...prefs, visuals: e.target.checked })} />
      Show interactive visuals in lessons
    </label>
  );
  const saveRow = (
    <>
      <button className="btn" onClick={save}>
        Save
      </button>
      {note && (
        <p className="fine" role="status">
          {note}
        </p>
      )}
    </>
  );

  if (ui) {
    return (
      <div className={`settings2 form s-${ui}`}>
        <div className="set-head">
          <h1>Settings</h1>
          <ThemeToggle />
        </div>
        <section className="set-group" aria-labelledby="set-lessons">
          <h2 id="set-lessons">Lessons</h2>
          {language}
          {how}
          {voice}
          {styleOrBoard}
          {visuals}
          <div className="set-save">{saveRow}</div>
        </section>
        <section className="set-group" aria-labelledby="set-interests">
          <h2 id="set-interests">Your interests</h2>
          <div className="opt-row">
            <span className="grow">
              <span>{interestSummary(me.prefs.interests) || "None yet. Add some to get topic and book suggestions."}</span>
            </span>
            <Link className="btn ghost small" to="/interests?back=/settings">
              Change
            </Link>
          </div>
        </section>
        <section className="set-group" aria-labelledby="set-remind">
          <h2 id="set-remind">Daily reminder</h2>
          <ReminderControl />
        </section>
        <section className="set-group" aria-labelledby="set-account">
          <h2 id="set-account">Account</h2>
          <p className="fine">Signed in as {me.user.email}</p>
          <div className="set-actions">
            <button className="btn ghost" onClick={() => void signOut()}>
              Sign out
            </button>
            <button className="link danger" onClick={wipe}>
              Delete my account and all my data
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="panel form">
      <h1>Settings</h1>
      <p className="fine">Signed in as {me.user.email}</p>
      {language}
      {how}
      {voice}
      {styleOrBoard}
      {visuals}
      {saveRow}
      <hr />
      <h2 className="label">Daily reminder</h2>
      <ReminderControl />
      <hr />
      <button className="btn ghost" onClick={() => void signOut()}>
        Sign out
      </button>
      <button className="link danger" onClick={wipe}>
        Delete my account and all my data
      </button>
    </div>
  );
}
