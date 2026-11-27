import { Bell, Flame } from "lucide-react";
import { useMe } from "../App";
import { Popover } from "./Popover";
import { ReminderControl } from "./Reminders";

function weekday(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "narrow" });
}

/** The streak as a small flame and a number. Tap it for the week, your best, and the daily reminder. */
export function StreakChip({ className = "" }: { className?: string }) {
  const { me } = useMe();
  const s = me?.streak;
  if (!me || !s || me.ai?.ready === false || me.tracks.length === 0) return null;
  const line = s.doneToday ? "You've learned today. See you tomorrow." : s.current > 0 ? "Learn something today to keep it going." : "Learn something today to start a streak.";
  return (
    <Popover
      className={`streak-pop ${className}`}
      label={`${s.current}-day streak. Show details`}
      trigger={
        <span className={`streak-chip${s.current > 0 ? "" : " off"}${s.doneToday ? " done" : ""}`}>
          <Flame size={18} strokeWidth={2.2} aria-hidden="true" />
          {s.current}
        </span>
      }
    >
      <b className="pop-title">{s.current > 0 ? `${s.current}-day streak` : "No streak yet"}</b>
      <small>
        {line}
        {s.best > 1 ? ` Your best: ${s.best} days.` : ""}
      </small>
      <ol className="week2" aria-label="The last 7 days">
        {s.week.map((d) => (
          <li key={d.day} className={d.on ? "on" : ""} aria-label={`${d.day}: ${d.on ? "learned" : "no lesson"}`}>
            <i aria-hidden="true" />
            <span aria-hidden="true">{weekday(d.day)}</span>
          </li>
        ))}
      </ol>
      <div className="pop-section">
        <b className="pop-sub">
          <Bell size={15} aria-hidden="true" /> Daily reminder
        </b>
        <ReminderControl compact />
      </div>
    </Popover>
  );
}
