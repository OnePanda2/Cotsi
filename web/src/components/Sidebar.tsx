import { useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { api, ApiError } from "../api";
import { useMe } from "../App";
import logoUrl from "../assets/cotsi-logo.svg";
import type { Me } from "../types";
import { House, Pin, Plus, Settings, Star, Users } from "lucide-react";
import { arranged, arrangeItems, nameOf, useArrange } from "./Arrange";
import { MoreMenu } from "./MoreMenu";
import { useUi } from "../ui";
import { KindIcon } from "./Kinds";

const ICON: Record<string, string> = { topic: "💡", book: "📖", job: "🚀" };

/** The Cotsi logo and name. Always goes to the home page. */
export function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link className="brand" to="/" aria-label="Cotsi home" onClick={onClick}>
      <img className="mark" src={logoUrl} alt="" aria-hidden="true" width="34" height="34" />
      <span className="lockup" aria-hidden="true">
        <span className="name">Cotsi</span>
        <span className="sub">
          <b>Co</b>mplex-<b>t</b>o-<b>Si</b>mple
        </span>
      </span>
    </Link>
  );
}

export function progress(t: Me["tracks"][number]): string {
  if (!t.total) return t.kind === "job" ? "Syllabus not built yet" : "Just started";
  return `${t.done} of ${t.total} ${t.unit ?? (t.kind === "job" ? "milestones" : "ideas")}`;
}

/** The side panel: home, settings and every lesson, like a chat app's history. */
export function Sidebar({ me, onHide, onNew }: { me: Me | null; onHide: () => void; onNew?: () => void }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { reload } = useMe();
  const [busy, setBusy] = useState("");
  const active = pathname.startsWith("/t/") ? pathname.slice(3) : "";
  const { list: tracks, pinnedCount } = arranged(me);
  const ui = useUi();
  const { act, rename } = useArrange();
  const [editing, setEditing] = useState("");
  // Enter and leaving the box save once; Escape cancels (the box's blur on closing must not save).
  const open = useRef("");
  const startRename = (id: string) => {
    open.current = id;
    setEditing(id);
  };
  const stopRename = () => {
    open.current = "";
    setEditing("");
  };
  const saveName = async (t: Me["tracks"][number], name: string) => {
    if (open.current !== t.id) return;
    stopRename();
    if (name.trim() === nameOf(t)) return;
    try {
      await rename(t.id, name);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Couldn't rename that lesson.");
    }
  };
  const run = (id: string, action: Parameters<typeof act>[1]) =>
    void act(id, action).catch((err) => alert(err instanceof ApiError ? err.message : "That didn't work. Please try again."));

  const remove = async (t: Me["tracks"][number]) => {
    if (!confirm(`Delete "${nameOf(t)}" and its progress? This can't be undone.`)) return;
    setBusy(t.id);
    try {
      await api("DELETE", `/tracks/${t.id}`);
      if (t.id === active) navigate("/");
      await reload();
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Couldn't delete that lesson. Please try again.");
    } finally {
      setBusy("");
    }
  };
  return (
    <aside className="side" aria-label="Menu">
      <div className="side-head">
        <Brand />
        <button className="side-close" aria-label="Hide menu" title="Hide menu" onClick={onHide}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <rect x="3.5" y="4.5" width="17" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M9.5 4.5v15M15.5 9.5 13 12l2.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <nav className="side-nav">
        <NavLink to="/" end>
          {ui ? <House size={20} aria-hidden="true" /> : <span aria-hidden="true">🏠</span>} Home
        </NavLink>
        {ui && onNew && (
          <button type="button" className="side-new" onClick={onNew}>
            <Plus size={20} aria-hidden="true" /> New lesson
          </button>
        )}
        {!ui && (
          <NavLink to="/settings">
            <span aria-hidden="true">⚙️</span> Settings
          </NavLink>
        )}
      </nav>
      <h2 className="label side-label">Your lessons</h2>
      {tracks.length ? (
        <ul className="side-list">
          {tracks.map((t, i) => (
            <li key={t.id} className={`${busy === t.id ? "busy" : ""}${ui && i === pinnedCount - 1 && pinnedCount < tracks.length ? " last-pinned" : ""}`}>
              {ui && editing === t.id ? (
                <form
                  className="side-rename"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveName(t, String(new FormData(e.currentTarget).get("name") ?? ""));
                  }}
                >
                  <KindIcon kind={t.kind} size={18} />
                  <input
                    name="name"
                    type="text"
                    defaultValue={nameOf(t)}
                    maxLength={80}
                    autoFocus
                    aria-label="New name"
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={(e) => void saveName(t, e.currentTarget.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.preventDefault();
                        stopRename();
                      }
                    }}
                  />
                </form>
              ) : (
              <Link className={t.id === active ? "on" : ""} to={`/t/${t.id}`} aria-current={t.id === active ? "page" : undefined} title={ui ? nameOf(t) : undefined}>
                {ui ? (
                  <KindIcon kind={t.kind} size={18} />
                ) : (
                  <span className="side-icon" aria-hidden="true">
                    {ICON[t.kind]}
                  </span>
                )}
                <span className="side-text">
                  <b>
                    {ui ? nameOf(t) : t.title}
                    {ui && t.id === me?.priority && <Star size={13} className="side-pin prio" aria-label="Priority" />}
                    {ui && me?.pins?.includes(t.id) && <Pin size={13} className="side-pin" aria-label="Pinned" />}
                  </b>
                  {ui ? (
                    <span
                      className="side-bar"
                      role="progressbar"
                      aria-valuenow={t.total ? Math.round((t.done / t.total) * 100) : 0}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={progress(t)}
                      title={progress(t)}
                    >
                      <i style={{ width: `${t.total ? Math.max(4, Math.round((t.done / t.total) * 100)) : 4}%` }} />
                    </span>
                  ) : (
                    <small>{progress(t)}</small>
                  )}
                </span>
              </Link>
              )}
              {ui ? (
                <MoreMenu
                  className="side-more"
                  iconSize={18}
                  label={`Options for ${nameOf(t)}`}
                  items={arrangeItems(me, t, run, { onRename: () => startRename(t.id), onDelete: () => void remove(t) })}
                />
              ) : (
              <button className="side-del" aria-label={`Delete ${t.title}`} title="Delete" disabled={busy === t.id} onClick={() => void remove(t)}>
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path
                      d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="fine side-empty">Your lessons will show up here.</p>
      )}
      {me && !ui && <p className="side-user">{me.user.name || me.user.email}</p>}
      {me && ui && (
        <div className="side-foot">
          <span className="side-name">{me.user.name || me.user.email}</span>
          {me.access?.admin && (
            <NavLink className="icon-btn" to="/admin" aria-label="Early access list" title="Early access list">
              <Users size={20} aria-hidden="true" />
            </NavLink>
          )}
          <NavLink className="icon-btn" to="/settings" aria-label="Settings" title="Settings">
            <Settings size={20} aria-hidden="true" />
          </NavLink>
        </div>
      )}
    </aside>
  );
}
