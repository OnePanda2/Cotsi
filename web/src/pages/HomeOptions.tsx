import { ChevronRight, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { useMe } from "../App";
import { KIND, type Kind, KindIcon } from "../components/Kinds";
import { NotReady } from "../components/NotReady";
import { StreakChip } from "../components/StreakChip";
import type { Me } from "../types";
import type { Ui } from "../ui";

// The home page in each design option. Your lessons live in the left panel (with their
// progress), so home is for starting something new; reviews due get one small line.

const KINDS: Kind[] = ["topic", "book", "job"];

export function reviewThread(today: string): string {
  return `review-${today.replace(/-/g, "")}`;
}

function StartList({ variant }: { variant: "rows" | "tiles" | "big" }) {
  return (
    <div className={`start-${variant}`}>
      {KINDS.map((k) => (
        <Link key={k} className={`start-item k-${k}`} to={KIND[k].to}>
          <KindIcon kind={k} size={variant === "rows" ? 20 : 26} />
          <span className="grow">
            <b>{KIND[k].start}</b>
            <small>{KIND[k].line}</small>
          </span>
          {variant !== "tiles" && <ChevronRight size={18} aria-hidden="true" className="chev" />}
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
          <Link to={`/t/${t.id}?thread=${reviewThread(me.today)}`}>{t.title}</Link>
        </span>
      ))}{" "}
      <small>· a 5-minute quiz</small>
    </p>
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

export function HomeOption({ ui }: { ui: Exclude<Ui, ""> }) {
  const { me } = useMe();
  if (!me) return <p className="muted center">Loading…</p>;
  const first = me.user.name.split(" ")[0];
  const date = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const title =
    ui === "a" ? (first ? `Hi ${first}` : "Welcome") : ui === "b" ? (first ? `Hi ${first}!` : "Hi there!") : `${greeting()}${first ? `, ${first}` : ""}`;
  return (
    <div className={`home h${ui}`}>
      <header className="hello hello-row">
        <span>
          {ui === "c" && <small className="hc-date">{date}</small>}
          <h1>{title}</h1>
          <p className="lede small">What would you like to learn today?</p>
        </span>
        <StreakChip className="desk-only" />
      </header>
      <NotReady />
      <DueLine me={me} />
      <section aria-label="Start something new">
        <StartList variant={ui === "a" ? "rows" : ui === "b" ? "tiles" : "big"} />
      </section>
      {me.tracks.length > 0 && (
        <p className="fine home-hint">
          {ui === "b" ? "Your lessons are under My lessons, below." : "Your lessons are in the ☰ menu at the top, each with its progress."}
        </p>
      )}
      <Usage me={me} />
    </div>
  );
}
