import { ChevronRight, RotateCcw, Sparkles, Star } from "lucide-react";
import { nameOf } from "../components/Arrange";
import { Link } from "react-router-dom";
import { useMe } from "../App";
import { KIND, type Kind, KindIcon } from "../components/Kinds";
import { NotReady } from "../components/NotReady";
import { progress } from "../components/Sidebar";
import { StreakChip } from "../components/StreakChip";
import type { Me } from "../types";

// The home page in each design option. Your lessons live in the left panel (with their
// progress), so home is for starting something new; reviews due get one small line.

const KINDS: Kind[] = ["topic", "book", "job"];

export function reviewThread(today: string): string {
  return `review-${today.replace(/-/g, "")}`;
}

function StartList() {
  return (
    <div className="start-big">
      {KINDS.map((k) => (
        <Link key={k} className={`start-item k-${k}`} to={KIND[k].to}>
          <KindIcon kind={k} size={26} />
          <span className="grow">
            <b>{KIND[k].start}</b>
            <small>{KIND[k].line}</small>
          </span>
          <ChevronRight size={18} aria-hidden="true" className="chev" />
        </Link>
      ))}
    </div>
  );
}

/** Reviews due, as one line of links rather than a card. */
function DueLine({ me }: { me: Me }) {
  const due = me.tracks.filter((t) => t.nextReviewAt && t.nextReviewAt <= me.today && t.kind !== "job");
  if (!due.length) return null;
  return (
    <p className="due-line">
      <RotateCcw size={16} aria-hidden="true" /> Review due:{" "}
      {due.map((t, i) => (
        <span key={t.id}>
          {i ? ", " : ""}
          <Link to={`/t/${t.id}?thread=${reviewThread(me.today)}`}>{nameOf(t)}</Link>
        </span>
      ))}{" "}
      <small>· a 5-minute quiz</small>
    </p>
  );
}

/** The one lesson to come back to: their priority, else the job path, else the latest. */
export function priorityTrack(me: Me): Me["tracks"][number] | null {
  const chosen = me.priority ? me.tracks.find((t) => t.id === me.priority) : undefined;
  return chosen ?? me.tracks.find((t) => t.kind === "job") ?? me.tracks[0] ?? null;
}

function ContinueCard({ me }: { me: Me }) {
  const t = priorityTrack(me);
  if (!t) return null;
  const pct = t.total ? Math.round((t.done / t.total) * 100) : 0;
  return (
    <section className={`continue-card k-${t.kind}`} aria-label="Continue learning">
      <KindIcon kind={t.kind} size={24} />
      <span className="grow">
        <b>{nameOf(t)}</b>
        <small className="cc-line">
          {me.priority === t.id && (
            <>
              <Star size={13} aria-hidden="true" className="prio" /> Your priority ·{" "}
            </>
          )}
          {t.kind === "job" && t.total ? `${pct}% of your syllabus` : progress(t)}
        </small>
        <span className="pbar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={progress(t)}>
          <i style={{ width: `${Math.max(pct, 3)}%` }} />
        </span>
      </span>
      <Link className="btn" to={`/t/${t.id}`}>
        Continue
      </Link>
    </section>
  );
}

/** For people who haven't said what they're into: one line that leads to suggestions. */
function InterestsNudge({ me }: { me: Me }) {
  if (me.prefs.interests !== undefined) return null;
  return (
    <Link className="nudge" to="/interests">
      <Sparkles size={18} aria-hidden="true" />
      <span className="grow">
        <b>Get suggestions made for you</b>
        <small>Tell Cotsi what you're into: tech, money, chess, books…</small>
      </span>
      <ChevronRight size={18} aria-hidden="true" className="chev" />
    </Link>
  );
}

function Usage({ me }: { me: Me }) {
  if (me.usage.used < 0.75) return null;
  return <p className="fine center">You've used {Math.round(me.usage.used * 100)}% of today's learning allowance. It resets tomorrow.</p>;
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function HomeOption() {
  const { me } = useMe();
  if (!me) return <p className="muted center">Loading…</p>;
  const first = me.user.name.split(" ")[0];
  const date = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const back = me.tracks.length > 0;
  const title = back ? `Welcome back${first ? `, ${first}` : ""}` : `${greeting()}${first ? `, ${first}` : ""}`;
  return (
    <div className="home hc">
      <header className="hello hello-row">
        <span>
          <small className="hc-date">{date}</small>
          <h1>{title}</h1>
          <p className="lede small">{back ? "Pick up where you left off, or start something new." : "What would you like to learn today?"}</p>
        </span>
        <StreakChip className="desk-only" />
      </header>
      <NotReady />
      <DueLine me={me} />
      <ContinueCard me={me} />
      <section aria-labelledby={back ? "start-new" : undefined} aria-label={back ? undefined : "Start something new"} className="start-sec">
        {back && <h2 id="start-new">Start something new</h2>}
        <StartList />
      </section>
      <InterestsNudge me={me} />
      {me.tracks.length > 1 && (
        <p className="fine home-hint">
          All your lessons are in the ☰ menu at the top, each with its progress.
        </p>
      )}
      <Usage me={me} />
    </div>
  );
}
