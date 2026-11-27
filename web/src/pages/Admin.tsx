import { Mail, UserCheck, UserMinus } from "lucide-react";
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { api, ApiError } from "../api";
import { useMe } from "../App";

type Person = { id: string; email: string; name: string; at: string };
type Lists = { waiting: Person[]; granted: Person[]; testers: string[]; everyone: boolean };

const SITE = "https://cotsi.siddheshthapa.com";

function when(at: string): string {
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** A ready-to-send "your access is ready" email, opened in their mail app. */
function inviteLink(p: Person): string {
  const first = p.name.split(" ")[0];
  const subject = "Your Cotsi early access is ready";
  const body =
    `Hi${first ? ` ${first}` : ""},\n\n` +
    `Thanks for waiting. Your early access to Cotsi is ready.\n\n` +
    `Sign in at ${SITE} with this Google account (${p.email}) and everything opens.\n\n` +
    `I'd love to hear what you think.\n\nSiddhesh`;
  return `mailto:${p.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Only Cotsi's owner: everyone who signed in without access, and a button to let them in. */
export function Admin() {
  const { me } = useMe();
  const [lists, setLists] = useState<Lists | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [justIn, setJustIn] = useState<string[]>([]);

  useEffect(() => {
    if (!me?.access?.admin) return;
    api<Lists>("GET", "/admin/access")
      .then(setLists)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load the list."));
  }, [me?.access?.admin]);

  if (me && !me.access?.admin) return <Navigate to="/" replace />;

  const set = async (p: Person, on: boolean) => {
    if (!on && !confirm(`Take back ${p.name || p.email}'s access? They go back on the waiting list.`)) return;
    setBusy(p.id);
    setError("");
    try {
      setLists(await api<Lists>("POST", "/admin/access", { id: p.id, on }));
      setJustIn((ids) => (on ? [...ids, p.id] : ids.filter((x) => x !== p.id)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That didn't work. Please try again.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="admin">
      <header>
        <h1>Early access</h1>
        <p className="lede small">
          Everyone who signed in to Cotsi without access. They're also on the Cotsi tab of your early-access sheet.
        </p>
      </header>
      {error && <div className="notice error">{error}</div>}
      {!lists && !error && <p className="muted">Loading…</p>}
      {lists && (
        <>
          <section className="set-group">
            <h2>Waiting ({lists.waiting.length})</h2>
            {lists.waiting.length === 0 && <p className="fine">Nobody is waiting right now.</p>}
            <ul className="people">
              {lists.waiting.map((p) => (
                <li key={p.id}>
                  <span className="grow">
                    <b>{p.name || p.email}</b>
                    <small>
                      {p.email} · signed in {when(p.at)}
                    </small>
                  </span>
                  <button className="btn small" onClick={() => void set(p, true)} disabled={busy === p.id}>
                    <UserCheck size={16} aria-hidden="true" /> Give access
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="set-group">
            <h2>Has access ({lists.granted.length})</h2>
            {lists.granted.length === 0 && <p className="fine">People you let in show up here.</p>}
            <ul className="people">
              {lists.granted.map((p) => (
                <li key={p.id} className={justIn.includes(p.id) ? "fresh" : ""}>
                  <span className="grow">
                    <b>{p.name || p.email}</b>
                    <small>
                      {p.email} · access since {when(p.at)}
                    </small>
                  </span>
                  <a className={`btn small${justIn.includes(p.id) ? "" : " ghost"}`} href={inviteLink(p)}>
                    <Mail size={16} aria-hidden="true" /> Email them
                  </a>
                  <button className="icon-btn" onClick={() => void set(p, false)} disabled={busy === p.id} aria-label={`Take back access for ${p.email}`} title="Take back access">
                    <UserMinus size={18} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            {(lists.testers.length > 0 || lists.everyone) && (
              <p className="fine">
                {lists.everyone
                  ? "COTSI_MEMBERS is set to *, so everyone has access."
                  : `Also has access through COTSI_MEMBERS in Supabase: ${lists.testers.join(", ")}.`}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
