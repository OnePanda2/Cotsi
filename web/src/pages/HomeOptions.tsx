import { Bell, ChevronRight, Flame, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMe } from "../App";
import { KIND, type Kind, KindIcon } from "../components/Kinds";
import { NotReady } from "../components/NotReady";
import { ReminderControl } from "../components/Reminders";
import type { Me } from "../types";
import type { Ui } from "../ui";

// The home page in each design option. Same content as today (your lessons, reviews due, the
// streak and reminders, and the three ways to start), arranged differently.

type Track = Me["tracks"][number];
const KINDS: Kind[] = ["topic", "book", "job"];

export function reviewThread(today: string): string {
  return `review-${today.replace(/-/g, "")}`;
}

function progressText(t: Track): string {
  if (!t.total) return t.kind === "job" ? "Syllabus not built yet" : "Not started";
  return `${t.done} of ${t.total} ${t.unit ?? (t.kind === "job" ? "milestones" : "ideas")}`;
}

const pct = (t: Track) => (t.total ? Math.round((t.done / t.total) * 100) : 0);
const isDue = (t: Track, today: string) => Boolean(t.nextReviewAt && t.nextReviewAt <= today && t.kind !== "job");
const recent = (me: Me) => [...me.tracks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

function weekday(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "narrow" });
}

function Bar({ value, label }: { value: number; label: string }) {
  return (
    <span className="pbar" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <i style={{ width: `${Math.max(value, 3)}%` }} />
    </span>
  );
}

/** The streak, with the week as dots; reminders sit one tap away instead of always open. */
function Streak({ me, compact = false }: { me: Me; compact?: boolean }) {
  const [remind, setRemind] = useState(false);
  const s = me.streak;
  if (!s || me.ai?.ready === false || me.tracks.length === 0) return null;
  const line = s.doneToday ? "You've learned today. See you tomorrow." : s.current > 0 ? "Learn something today to keep it going." : "Learn something today to start one.";
  return (
    <section className={`streak2${compact ? " compact" : ""}${s.doneToday ? " done" : ""}`} aria-label="Your learning streak">
      <div className="streak2-top">
        <span className={`streak2-flame${s.current > 0 ? "" : " off"}`} aria-hidden="true">
          <Flame size={compact ? 20 : 24} strokeWidth={2} />
        </span>
        <span className="grow">
          <b>{s.current > 0 ? `${s.current}-day streak` : "Start a streak"}</b>
          <small>
            {line}
            {s.best > 1 ? ` Best: ${s.best} days.` : ""}
          </small>
        </span>
        <button
          type="button"
          className={`icon-btn${remind ? " on" : ""}`}
          aria-expanded={remind}
          aria-label="Daily reminder"
          title="Daily reminder"
          onClick={() => setRemind(!remind)}
        >
          <Bell size={18} aria-hidden="true" />
        </button>
      </div>
      <ol className="week2" aria-label="The last 7 days">
        {s.week.map((d) => (
          <li key={d.day} className={d.on ? "on" : ""} aria-label={`${d.day}: ${d.on ? "learned" : "no lesson"}`}>
            <i aria-hidden="true" />
            <span aria-hidden="true">{weekday(d.day)}</span>
          </li>
        ))}
      </ol>
      {remind && (
        <div className="streak2-remind">
          <ReminderControl compact />
        </div>
      )}
    </section>
  );
}

function StartList({ variant }: { variant: "rows" | "tiles" | "pills" }) {
  return (
    <div className={`start-${variant}`}>
      {KINDS.map((k) => (
        <Link key={k} className={`start-item k-${k}`} to={KIND[k].to}>
          <KindIcon kind={k} size={variant === "tiles" ? 26 : 20} />
          <span className="grow">
            <b>{KIND[k].start}</b>
            {variant !== "pills" && <small>{KIND[k].line}</small>}
          </span>
          {variant === "rows" && <ChevronRight size={18} aria-hidden="true" className="chev" />}
        </Link>
      ))}
    </div>
  );
}

function Usage({ me }: { me: Me }) {
  if (me.usage.used < 0.75) return null;
  return <p className="fine center">You've used {Math.round(me.usage.used * 100)}% of today's learning allowance. It resets tomorrow.</p>;
}

/** A: lessons first, then the ways to start, then the streak. */
function HomeA({ me }: { me: Me }) {
  const first = me.user.name.split(" ")[0];
  const tracks = recent(me);
  return (
    <div className="home ha">
      <header className="hello">
        <h1>{first ? `Hi ${first}` : "Welcome back"}</h1>
        <p className="lede small">{tracks.length ? "Pick up where you left off, or start something new." : "What would you like to learn first?"}</p>
      </header>
      <NotReady />
      {tracks.length > 0 && (
        <section>
          <h2 className="sec-title">Continue learning</h2>
          <ul className="lesson-list">
            {tracks.map((t) => (
              <li key={t.id}>
                <Link className="lesson-row" to={`/t/${t.id}`}>
                  <KindIcon kind={t.kind} />
                  <span className="grow">
                    <b>{t.title}</b>
                    <small>{progressText(t)}</small>
                    <Bar value={pct(t)} label={`${t.title} progress`} />
                  </span>
                  {isDue(t, me.today) ? <span className="pill warn">Review due</span> : <ChevronRight size={18} aria-hidden="true" className="chev" />}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="sec-title">Start something new</h2>
        <StartList variant="rows" />
      </section>
      <Streak me={me} />
      <Usage me={me} />
    </div>
  );
}

/** B: colourful cards you can swipe through, with the streak up top as a small badge. */
function HomeB({ me }: { me: Me }) {
  const first = me.user.name.split(" ")[0];
  const tracks = recent(me);
  const s = me.streak;
  return (
    <div className="home hb">
      <header className="hello hb-hello">
        <span>
          <h1>{first ? `Hi ${first}!` : "Hi there!"}</h1>
          <p className="lede small">What shall we learn today?</p>
        </span>
        {s && s.current > 0 && (
          <span className="streak-badge" title={`${s.current}-day streak`}>
            <Flame size={18} aria-hidden="true" /> {s.current}
          </span>
        )}
      </header>
      <NotReady />
      {tracks.length > 0 && (
        <section>
          <h2 className="sec-title">Your lessons</h2>
          <ul className="card-rail">
            {tracks.map((t) => (
              <li key={t.id} className={`lcard k-${t.kind}`}>
                <span className="lcard-kind">
                  <KindIcon kind={t.kind} size={18} /> {KIND[t.kind].label}
                </span>
                <b className="lcard-title">{t.title}</b>
                <small>{progressText(t)}</small>
                <Bar value={pct(t)} label={`${t.title} progress`} />
                <span className="lcard-actions">
                  <Link className="btn small" to={`/t/${t.id}`}>
                    Continue
                  </Link>
                  {isDue(t, me.today) && (
                    <Link className="btn small ghost" to={`/t/${t.id}?thread=${reviewThread(me.today)}`}>
                      <RotateCcw size={15} aria-hidden="true" /> Review
                    </Link>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="sec-title">Start something new</h2>
        <StartList variant="tiles" />
      </section>
      <Streak me={me} />
      <Usage me={me} />
    </div>
  );
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** C: one clear next step, then reviews and the streak, then the rest of your library. */
function HomeC({ me }: { me: Me }) {
  const first = me.user.name.split(" ")[0];
  const tracks = recent(me);
  const [next, ...rest] = tracks;
  const due = tracks.filter((t) => isDue(t, me.today));
  const date = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="home hc">
      <header className="hello">
        <small className="hc-date">{date}</small>
        <h1>
          {greeting()}
          {first ? `, ${first}` : ""}
        </h1>
      </header>
      <NotReady />
      {next ? (
        <section className={`nextup k-${next.kind}`} aria-label="Next up">
          <span className="nextup-kind">
            <KindIcon kind={next.kind} size={18} /> Next up · {KIND[next.kind].label}
          </span>
          <h2>{next.title}</h2>
          <p className="nextup-progress">
            {progressText(next)} <Bar value={pct(next)} label={`${next.title} progress`} />
          </p>
          <Link className="btn" to={`/t/${next.id}`}>
            Continue learning
          </Link>
        </section>
      ) : (
        <section className="nextup empty">
          <h2>Start your first lesson</h2>
          <p>Pick a topic, a book or a job you want. Cotsi makes it simple.</p>
          <StartList variant="pills" />
        </section>
      )}
      {(due.length > 0 || me.streak) && (
        <div className="hc-row">
          {due.length > 0 && (
            <section className="due-card" aria-label="Reviews due">
              <b>
                <RotateCcw size={18} aria-hidden="true" /> {due.length === 1 ? "1 review due" : `${due.length} reviews due`}
              </b>
              <small>5 minutes each. A quick quiz makes it stick.</small>
              {due.map((t) => (
                <Link key={t.id} className="due-link" to={`/t/${t.id}?thread=${reviewThread(me.today)}`}>
                  {t.title} <ChevronRight size={16} aria-hidden="true" />
                </Link>
              ))}
            </section>
          )}
          <Streak me={me} compact />
        </div>
      )}
      {rest.length > 0 && (
        <section>
          <h2 className="sec-title">Your library</h2>
          <ul className="lib-list">
            {rest.map((t) => (
              <li key={t.id}>
                <Link to={`/t/${t.id}`}>
                  <KindIcon kind={t.kind} size={18} />
                  <span className="grow">
                    <b>{t.title}</b>
                  </span>
                  <small>{progressText(t)}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {next && (
        <section>
          <h2 className="sec-title">Start something new</h2>
          <StartList variant="pills" />
        </section>
      )}
      <Usage me={me} />
    </div>
  );
}

export function HomeOption({ ui }: { ui: Exclude<Ui, ""> }) {
  const { me } = useMe();
  if (!me) return <p className="muted center">Loading…</p>;
  return ui === "a" ? <HomeA me={me} /> : ui === "b" ? <HomeB me={me} /> : <HomeC me={me} />;
}
