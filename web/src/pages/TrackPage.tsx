import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../api";
import { useMe } from "../App";
import { nextPart, OverviewPanel, partOf, PartHeader, PartNext, partThread } from "../components/Overview";
import { parseTopicThread, statusesOf, StepCard, SyllabusPanel, TopicHeader } from "../components/Syllabus";
import { Thread } from "../components/Thread";
import { DREAMS, dreamInfo } from "../dreams";
import { hasTopics, readinessPct } from "../syllabus";
import type { DreamKind, Track } from "../types";
import { reviewThread } from "./Home";
import { ArrowLeft, BriefcaseBusiness, Check, Download, GraduationCap, Hammer, Info, ListTree, PartyPopper, RotateCcw, Search, Sparkles, Target, Trophy } from "lucide-react";
import { Popover } from "../components/Popover";
import { MoreMenu } from "../components/MoreMenu";
import { arrangeItems, nameOf, useArrange } from "../components/Arrange";
import { type Ui, useUi } from "../ui";

const QUICK = ["Skip", "Hint", "Simpler", "Deeper"];

function downloadCards(track: Track) {
  const clean = (s: string) => s.replace(/\|/g, "/").replace(/\s+/g, " ").trim();
  const lines = ["#separator:Pipe", "#html:false", `#deck:Cotsi::${clean(track.title)}`, ...(track.state.cards ?? []).map((c) => `${clean(c.q)}|${clean(c.a)}`)];
  const url = URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `cotsi-${track.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

function MapBar({ track }: { track: Track }) {
  const trunk = track.state.map?.trunk ?? [];
  if (!trunk.length) return null;
  const done = new Set(track.state.progress?.done ?? []);
  const current = track.state.progress?.current;
  return (
    <details className="mapbar">
      <summary>
        <span className="steps" aria-hidden="true">
          {trunk.map((_, i) => (
            <i key={i} className={done.has(i + 1) ? "done" : current === i + 1 ? "now" : ""} />
          ))}
        </span>
        {done.size} of {trunk.length} core ideas
      </summary>
      <ol>
        {trunk.map((t, i) => (
          <li key={i} className={done.has(i + 1) ? "done" : current === i + 1 ? "now" : ""}>
            <b>{t.title}</b>
            {t.unlocks && <small> unlocks {t.unlocks}</small>}
          </li>
        ))}
      </ol>
      {track.state.map?.anchor && <p className="fine">🎯 {track.state.map.anchor}</p>}
    </details>
  );
}

const EXAMPLES: Record<DreamKind, string> = {
  laptop: "e.g. MacBook Air",
  bike: "e.g. Royal Enfield Classic",
  car: "e.g. Tata Nexon",
  home: "e.g. a 2BHK in Nashik",
  family: "e.g. paying for my sister's college",
  travel: "e.g. Goa with friends",
  savings: "e.g. an emergency fund",
  other: "What are you working towards?",
};

/** Asks once what getting the job will change for the learner. */
function DreamPicker({ onDone }: { onDone: () => void }) {
  const { reload } = useMe();
  const [kind, setKind] = useState<DreamKind | null>(null);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const save = async () => {
    try {
      await api("PUT", "/dream", { kind, text });
      await reload();
      onDone();
    } catch (err) {
      setNote(err instanceof ApiError ? err.message : "Couldn't save that.");
    }
  };
  return (
    <div className="dream-pick">
      <b>What will this job change for you?</b>
      <small>It shows on your progress bar and in reminders. Only you see it.</small>
      <div className="chips dream-chips">
        {DREAMS.map((d) => (
          <button key={d.kind} className={`chip${kind === d.kind ? " on" : ""}`} onClick={() => setKind(d.kind)} aria-pressed={kind === d.kind}>
            {d.emoji} {d.label}
          </button>
        ))}
      </div>
      {kind && (
        <div className="dream-row">
          <input
            type="text"
            value={text}
            maxLength={60}
            onChange={(e) => setText(e.target.value)}
            placeholder={EXAMPLES[kind]}
            aria-label="Name it (optional)"
          />
          <button className="btn small" onClick={() => void save()}>
            Save
          </button>
        </div>
      )}
      {note && <p className="fine">{note}</p>}
    </div>
  );
}

/** The progress bar towards being job-ready, tied to what the job means to the learner. */
function DreamProgress({ pct, count, unit }: { pct: number; count: string; unit: "topic" | "milestone" }) {
  const { me } = useMe();
  const [editing, setEditing] = useState(false);
  const dream = me?.dream ? dreamInfo(me.dream) : null;
  const line = !dream
    ? ""
    : pct === 0
      ? `${unit === "topic" ? "Your first topic" : "Milestone 1"} is your first step towards ${dream.phrase}.`
      : pct < 100
        ? `Every ${unit} brings ${dream.phrase} closer.`
        : `Syllabus done. Time to go after the job behind ${dream.phrase}.`;
  return (
    <div className="dream-progress">
      <div className="dream-head">
        <b>{pct}% job-ready</b>
        <small>{count}</small>
      </div>
      <div className="bar big" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Job-ready">
        <i style={{ width: `${Math.max(pct, 2)}%` }} />
      </div>
      {dream && !editing ? (
        <p className="dream-line">
          <span aria-hidden="true">{dream.emoji}</span> {line}{" "}
          <button className="link" onClick={() => setEditing(true)}>
            Change
          </button>
        </p>
      ) : (
        <DreamPicker onDone={() => setEditing(false)} />
      )}
    </div>
  );
}

/** Options: job-readiness as one slim line; the goal, the capstone and what it's for open on tap. */
function GoalChip({ pct, count, outcome, capstone, role }: { pct: number; count: string; outcome: string; capstone: string; role?: string }) {
  return (
    <div className="goal-line">
      <b>{pct}% job-ready</b>
      <span className="pbar goal-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Job-ready">
        <i style={{ width: `${Math.max(pct, 3)}%` }} />
      </span>
      <small>{count}</small>
      <Popover className="goal-pop" label="Your goal and what it's for" trigger={<Info size={18} aria-hidden="true" />}>
        <b className="pop-title">Your goal</b>
        {role && (
          <p className="pop-text">
            <BriefcaseBusiness size={15} aria-hidden="true" /> {role}
          </p>
        )}
        <p className="pop-text">
          <Target size={15} aria-hidden="true" /> {outcome}
        </p>
        <p className="pop-text">
          <Trophy size={15} aria-hidden="true" /> Capstone: {capstone}
        </p>
        <div className="pop-section">
          <DreamProgress pct={pct} count={count} unit="topic" />
        </div>
      </Popover>
    </div>
  );
}

const SYLLABUS_EVENT = "cotsi:open-syllabus";

type Nav = {
  thread: string;
  setThread: (t: string) => void;
  step: string | null;
  setStep: (key: string) => void;
};

/** Job syllabi split into topics: the step to do now, with the full syllabus beside it. */
function SyllabusPath({ track, nav }: { track: Track; nav: Nav }) {
  const { thread, setThread, step, setStep } = nav;
  const [open, setOpen] = useState(false);
  const ui = useUi();
  const roadmap = track.state.roadmap!;
  const statuses = statusesOf(track);
  const topic = parseTopicThread(thread);
  const build = thread.match(/^m(\d+)$/);
  const pick = (key: string) => {
    setOpen(false);
    setStep(key);
  };
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(SYLLABUS_EVENT, on);
    return () => window.removeEventListener(SYLLABUS_EVENT, on);
  }, []);
  const shown = statuses.find((s) => s.key === step) ?? statuses.find((s) => s.open);
  const current = topic ? `${topic.n}.${topic.k}` : build ? `${build[1]}.build` : (shown?.key ?? "");
  const done = statuses.filter((s) => s.done).length;
  return (
    <>
      <SyllabusPanel track={track} open={open} current={current} onPick={pick} onClose={() => setOpen(false)} />
      {ui && (thread !== "plan" || step) && (
        <div className="syl-bar">
          <button className="link back" onClick={() => setThread("plan")}>
            ← Your next step
          </button>
        </div>
      )}
      {!ui && (
        <div className="syl-bar">
          {thread !== "plan" || step ? (
            <button className="link back" onClick={() => setThread("plan")}>
              ← Your next step
            </button>
          ) : (
            <span />
          )}
          <button className="btn ghost small syl-open" onClick={() => setOpen(true)}>
            📋 Full syllabus
          </button>
        </div>
      )}
      {thread === "plan" && (
        <section className="roadmap">
          {ui ? (
            <GoalChip
              pct={readinessPct(roadmap.milestones, track.job ?? {})}
              count={`${done} of ${statuses.length} steps`}
              outcome={roadmap.outcome}
              capstone={roadmap.capstone}
              role={track.job?.role.one_liner}
            />
          ) : (
            <>
              <p className="fine">
                🎯 {roadmap.outcome} · 🏆 {roadmap.capstone}
              </p>
              <DreamProgress pct={readinessPct(roadmap.milestones, track.job ?? {})} count={`${done} of ${statuses.length} steps`} unit="topic" />
            </>
          )}
          {shown ? (
            <StepCard track={track} step={shown} go={setThread} />
          ) : (
            <section className="card step-card">
              <h2>{ui ? <PartyPopper size={22} aria-hidden="true" /> : "🎉"} Syllabus done</h2>
              <p className="fine">Every topic and build is finished. Head to "Find jobs" to look for openings.</p>
            </section>
          )}
          <details className="plan-chat">
            <summary>Ask about or adjust your plan</summary>
            <Thread trackId={track.id} thread="plan" placeholder="Ask a question or request a change…" />
          </details>
        </section>
      )}
      {topic && <TopicHeader track={track} n={topic.n} k={topic.k} v={topic.v} onNext={pick} go={setThread} />}
    </>
  );
}

/** Older job syllabi without topics: the plain list of milestones. */
function MilestoneList({ track, setThread }: { track: Track; setThread: (t: string) => void }) {
  const roadmap = track.state.roadmap!;
  const done = new Set(track.job?.milestonesDone ?? []);
  const next = roadmap.milestones.find((m) => !done.has(m.n));
  const ui = useUi();
  const pct = readinessPct(roadmap.milestones, track.job ?? {});
  const count = `${done.size} of ${roadmap.milestones.length} milestones`;
  return (
    <section className="roadmap">
      {ui ? (
        <GoalChip pct={pct} count={count} outcome={roadmap.outcome} capstone={roadmap.capstone} role={track.job?.role.one_liner} />
      ) : (
        <>
          <p className="fine">
            🎯 {roadmap.outcome} · 🏆 {roadmap.capstone}
          </p>
          <DreamProgress pct={pct} count={count} unit="milestone" />
        </>
      )}
      <ol className="milestones">
        {roadmap.milestones.map((m) => (
          <li key={m.n}>
            <button className={`card row ${done.has(m.n) ? "done" : next?.n === m.n ? "next" : ""}`} onClick={() => setThread(`m${m.n}`)}>
              <span className="num">{done.has(m.n) ? (ui ? <Check size={15} aria-hidden="true" /> : "✓") : m.n}</span>
              <span className="grow">
                <b>
                  {m.boss && !ui && "⚔️ "}
                  {m.title}
                </b>
                <small>
                  {m.hours ? `About ${m.hours} hours` : ""}
                  {next?.n === m.n ? " · up next" : ""}
                </small>
              </span>
              <span className="arrow" aria-hidden="true">
                →
              </span>
            </button>
          </li>
        ))}
      </ol>
      <details className="plan-chat">
        <summary>Ask about or adjust your plan</summary>
        <Thread trackId={track.id} thread="plan" placeholder="Ask a question or request a change…" />
      </details>
    </section>
  );
}

/** Topics and books: the overview on the right, one page per idea or chapter, open in any order. */
function TopicPath({
  track,
  thread,
  setThread,
  onTrack,
  ui = "",
}: {
  track: Track;
  thread: string;
  setThread: (t: string) => void;
  onTrack: (t: Track) => void;
  ui?: Ui;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  const outline = track.state.outline;

  // The overview comes first. Older lessons reuse their map; new ones take a few seconds.
  useEffect(() => {
    if (outline) return;
    let cancelled = false;
    setError("");
    api<{ track: Track }>("POST", `/tracks/${track.id}/outline`)
      .then((d) => !cancelled && onTrack(d.track))
      .catch((err) => !cancelled && setError(err instanceof ApiError ? err.message : "Couldn't plan this one."));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track.id, Boolean(outline), tries]);

  if (!outline) {
    return error ? (
      <div className="notice error" role="alert">
        {error}{" "}
        <button className="link" onClick={() => setTries((n) => n + 1)}>
          Try again
        </button>
      </div>
    ) : (
      <p className="muted center planning">
        <span className="dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>{" "}
        Mapping out the {track.kind === "book" ? "chapters" : "key ideas"}…
      </p>
    );
  }
  const k = partOf(thread);
  const pick = (t: string) => {
    setOpen(false);
    setThread(t);
  };
  return (
    <>
      <OverviewPanel track={track} open={open} current={thread} onPick={pick} onClose={() => setOpen(false)} />
      {ui ? (
        <IdeaStrip track={track} thread={thread} pick={pick} onOverview={() => setOpen(true)} />
      ) : (
      <div className="syl-bar">
        <span className="fine">{outline.kind === "ideas" ? "Open any idea, in any order." : "Open any chapter, in any order."}</span>
        <button className="btn ghost small syl-open" onClick={() => setOpen(true)}>
          📋 Overview
        </button>
      </div>
      )}
      {k && <PartHeader track={track} k={k} ui={ui} />}
      {thread === "build" && ui && (
        <div className="topic-head">
          <h2>Hands-on project</h2>
          {outline.project && <p className="fine">{outline.project}</p>}
        </div>
      )}
      {thread === "build" && !ui && (
        <div className="topic-head">
          <p className="kicker">🛠 Hands-on project{track.state.projectDone ? " · ✓ done" : ""}</p>
          <h2>Put it into practice</h2>
          {outline.project && <p className="fine">{outline.project}</p>}
        </div>
      )}
    </>
  );
}

/** The ideas (or chapters) of a lesson as a row of buttons: where you are, what's read, and a tap to any. */
function IdeaStrip({ track, thread, pick, onOverview }: { track: Track; thread: string; pick: (t: string) => void; onOverview: () => void }) {
  const o = track.state.outline!;
  const done = new Set(track.state.partsDone ?? []);
  const word = o.kind === "ideas" ? "Idea" : o.approx ? "Part" : "Chapter";
  return (
    <nav className="idea-strip strip-c" aria-label={o.kind === "ideas" ? "Ideas in this lesson" : "Chapters"}>
      <ol>
        {o.parts.map((p, i) => {
          const t = partThread(i + 1);
          const on = thread === t;
          return (
            <li key={t}>
              <button
                type="button"
                className={`${done.has(i + 1) ? "done" : ""}${on ? " on" : ""}`}
                aria-current={on ? "step" : undefined}
                title={`${word} ${i + 1}: ${p.title}`}
                onClick={() => pick(t)}
              >
                <span className="n">{done.has(i + 1) ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : i + 1}</span>
                <span className="sr-only">
                  {word} {i + 1}: {p.title}
                  {done.has(i + 1) ? " (read)" : ""}
                </span>
              </button>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            className={`build${track.state.projectDone ? " done" : ""}${thread === "build" ? " on" : ""}`}
            aria-current={thread === "build" ? "step" : undefined}
            title="Hands-on project"
            onClick={() => pick("build")}
          >
            <span className="n">
              <Hammer size={14} aria-hidden="true" />
            </span>
            <span className="sr-only">Hands-on project</span>
          </button>
        </li>
      </ol>
      <button type="button" className="strip-overview syl-open" onClick={onOverview}>
        <ListTree size={16} aria-hidden="true" /> Overview
      </button>
    </nav>
  );
}

function JobPath({ track, nav }: { track: Track; nav: Nav }) {
  const { thread, setThread } = nav;
  const role = track.job!.role;
  const roadmap = track.state.roadmap;
  const tab = thread === "hunt" ? "hunt" : thread === "edge" ? "edge" : "learn";
  const pct = roadmap ? readinessPct(roadmap.milestones, track.job ?? {}) : 0;
  const syllabus = Boolean(roadmap && hasTopics(roadmap.milestones));
  const ui = useUi();
  const TABS = [
    { id: "learn", label: "Learn", Icon: GraduationCap },
    { id: "hunt", label: "Find jobs", Icon: Search },
    { id: "edge", label: "Your edge", Icon: Sparkles },
  ];
  return (
    <>
      {ui ? (
        <nav className="job-tabs" role="tablist" aria-label="Your job path">
          {TABS.map(({ id, label, Icon }) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setThread(id === "learn" ? "plan" : id)}>
              <Icon size={17} aria-hidden="true" /> {label}
            </button>
          ))}
        </nav>
      ) : (
        <div className="tabs" role="tablist">
          {[
            ["learn", "1 · Learn"],
            ["hunt", "2 · Find jobs"],
            ["edge", "3 · Your edge"],
          ].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setThread(id === "learn" ? "plan" : id)}>
              {label}
            </button>
          ))}
        </div>
      )}

      {tab === "learn" && syllabus && <SyllabusPath track={track} nav={nav} />}
      {tab === "learn" && !syllabus && roadmap && thread === "plan" && <MilestoneList track={track} setThread={setThread} />}
      {tab === "learn" && !syllabus && /^m\d+$/.test(thread) && (
        <button className="link back" onClick={() => setThread("plan")}>
          ← All milestones
        </button>
      )}

      {tab === "hunt" && pct < 70 && (
        <p className="notice calm">
          You're {pct}% through your syllabus. You can look at openings now, but you'll be a stronger applicant after about 70%.
        </p>
      )}
      <p className="sr-only">{role.title}</p>
    </>
  );
}

export function TrackPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { me, reload } = useMe();
  const navigate = useNavigate();
  const [track, setTrack] = useState<Track | null>(null);

  const onTrack = useCallback(
    (t: Track) => {
      setTrack(t);
      void reload();
    },
    [reload],
  );

  const [error, setError] = useState("");
  useEffect(() => {
    setTrack(null);
    setError("");
    api<{ track: Track }>("GET", `/tracks/${id}`)
      .then((d) => setTrack(d.track))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Couldn't load this lesson."));
  }, [id]);

  const isJob = track?.kind === "job";
  const outline = track?.state.outline;
  const thread = params.get("thread") ?? (isJob ? "plan" : outline ? partThread(nextPart(track!)) : "main");
  // Topics and books: pin the page in the address once the overview exists, so reading it doesn't move you on.
  const pinned = params.get("thread");
  useEffect(() => {
    if (track && !isJob && outline && !pinned) setParams({ thread }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id, Boolean(outline), pinned]);
  const step = params.get("step");
  const setThread = (t: string) => {
    setParams(t === "plan" || (t === "main" && isJob) ? {} : { thread: t });
    window.scrollTo({ top: 0 });
  };
  const setStep = (key: string) => {
    setParams({ step: key });
    window.scrollTo({ top: 0 });
  };

  const remove = async () => {
    if (!confirm(`Delete "${track ? nameOf(track) : ""}" and its progress?`)) return;
    await api("DELETE", `/tracks/${id}`);
    await reload();
    navigate("/");
  };

  const ui = useUi();
  const { act, rename } = useArrange();
  const cards = track?.state.cards?.length ?? 0;
  const fail = (err: unknown) => alert(err instanceof ApiError ? err.message : "That didn't work. Please try again.");
  const menu = track
    ? arrangeItems(me, track, (tid, action) => void act(tid, action).catch(fail), {
        onRename: () => {
          const name = prompt("Rename this lesson (only the name in your list changes)", nameOf(track));
          if (name === null) return;
          void rename(track.id, name)
            .then(() => setTrack((t) => (t ? { ...t, label: name.replace(/\s+/g, " ").trim().slice(0, 80) || undefined } : t)))
            .catch(fail);
        },
        onDelete: () => void remove(),
        more:
          cards && !isJob
            ? [{ label: `Download ${cards} review ${cards === 1 ? "card" : "cards"} (Anki)`, icon: <Download size={16} aria-hidden="true" />, onClick: () => downloadCards(track) }]
            : [],
      })
    : [];
  const due = track && !isJob && me && track.state.nextReviewAt && track.state.nextReviewAt <= me.today && !thread.startsWith("review-");
  const hasRoadmap = Boolean(track?.state.roadmap);
  const showPlanList = isJob && hasRoadmap && thread === "plan";

  return (
    <div className={`track${ui ? ` track-${ui}` : ""}`}>
      {ui ? (
        <div className="track-head2">
          <Link className="icon-btn" to="/" aria-label="Back to home" title="Home">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          {ui === "c" && track && <span className="th-title">{nameOf(track)}</span>}
          <span className="th-actions">
            {isJob && thread !== "hunt" && thread !== "edge" && track?.state.roadmap && hasTopics(track.state.roadmap.milestones) && (
              <button className="icon-btn syl-open" onClick={() => window.dispatchEvent(new Event(SYLLABUS_EVENT))} aria-label="Full syllabus" title="Full syllabus">
                <ListTree size={19} aria-hidden="true" />
              </button>
            )}
            {due && (
              <Link className="head-pill warn" to={`/t/${id}?thread=${reviewThread(me!.today)}`} title="A review is due: a 5-minute quiz">
                <RotateCcw size={15} aria-hidden="true" /> Review
              </Link>
            )}
            {track && <MoreMenu items={menu} />}
          </span>
        </div>
      ) : (
        <div className="track-head">
          <Link className="link back" to="/">
            ← Home
          </Link>
          {track && (
            <button className="link danger" onClick={remove}>
              Delete
            </button>
          )}
        </div>
      )}
      {track && (
        <>
          {!ui && <h1>{track.title}</h1>}
          {isJob && !ui && <p className="lede small">{track.job!.role.one_liner}</p>}
          {!isJob && !outline && thread === "main" && <MapBar track={track} />}
          {!isJob && <TopicPath track={track} thread={thread} setThread={setThread} onTrack={onTrack} ui={ui} />}
          {isJob && <JobPath track={track} nav={{ thread, setThread, step, setStep }} />}
          {thread.startsWith("review-") && <p className="badge">🔁 Review</p>}
          {due && !ui && (
            <Link className="notice calm" to={`/t/${id}?thread=${reviewThread(me!.today)}`}>
              🔁 A review is due. Take the 5-minute quiz →
            </Link>
          )}
          {track.state.cards?.length && !isJob && !ui ? (
            <button className="link" onClick={() => downloadCards(track)}>
              ⬇ Download {track.state.cards.length} review {track.state.cards.length === 1 ? "card" : "cards"} for Anki
            </button>
          ) : null}
        </>
      )}

      {error && <div className="notice error">{error}</div>}
      {!track && !error && <p className="muted center">Loading…</p>}

      {track &&
        !showPlanList &&
        (isJob || outline || thread.startsWith("review-")) &&
        (thread === "hunt" || thread === "edge" ? (
          <Thread
            key={`${id}:${thread}`}
            trackId={id}
            thread={thread}
            onTrack={onTrack}
            startLabel={thread === "hunt" ? "Search for openings now" : "Find my unfair advantage"}
            startHint={
              thread === "hunt"
                ? "Cotsi searches the web for jobs that are open right now and match your profile. It takes about a minute."
                : "Cotsi researches this role and shows where you beat the typical applicant, with a five-week plan. It takes about a minute."
            }
            restartLabel={thread === "hunt" ? "↻ Search again for fresh openings" : "↻ Run this again"}
            placeholder="Ask a follow-up…"
          />
        ) : (
          <Thread
            key={`${id}:${thread}`}
            trackId={id}
            thread={thread}
            autoStart
            listen={me?.prefs.mode === "listen"}
            onTrack={onTrack}
            quickReplies={
              thread === "plan" || thread === "build" || /^m\d+t\d+[rq]$/.test(thread) || thread.startsWith("review-")
                ? undefined
                : isJob
                  ? QUICK
                  : undefined // topic and book pages offer their own next steps
            }
            images
            placeholder={isJob ? undefined : "Ask anything, or share a screenshot…"}
            footer={!isJob && outline ? <PartNext track={track} thread={thread} go={setThread} /> : undefined}
          />
        ))}
    </div>
  );
}
