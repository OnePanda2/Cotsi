import { Hourglass } from "lucide-react";
import { useState } from "react";
import { api } from "../api";
import { useMe } from "../App";
import { useAuth } from "../auth";
import { KIND, type Kind, KindIcon } from "../components/Kinds";
import { CONTACT_EMAIL } from "./Terms";

const KINDS: Kind[] = ["job", "topic", "book"];

/**
 * Shown to everyone who signs in before their access is ready. Signing in already put them on the
 * early-access list; this page says so, and shows what's coming.
 */
export function Waiting() {
  const { me } = useMe();
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!me) return null;
  const first = me.user.name.split(" ")[0];
  const position = me.access?.waitlist?.position;

  const remove = async () => {
    if (!confirm("Delete your Cotsi account? You'll leave the waiting list too.")) return;
    setBusy(true);
    try {
      await api("DELETE", "/me");
    } finally {
      await signOut();
    }
  };

  return (
    <div className="waiting">
      <span className="kind-icon wait-icon" aria-hidden="true">
        <Hourglass size={26} strokeWidth={1.9} />
      </span>
      <h1>You're on the early access list{first ? `, ${first}` : ""}</h1>
      <p className="lede small">
        Cotsi is open to a small group of testers first.{" "}
        {position ? (
          <>
            You're <b>#{position}</b> on the list.{" "}
          </>
        ) : null}
        You'll get an email at <b>{me.user.email}</b> when your access is ready. Then sign in here again with the same Google account.
      </p>

      <section className="set-group wait-what" aria-label="What you'll be able to do">
        <h2>What's waiting for you</h2>
        {KINDS.map((k) => (
          <div key={k} className={`wait-row k-${k}`}>
            <KindIcon kind={k} />
            <span className="grow">
              <b>{KIND[k].start}</b>
              <small>{KIND[k].line}</small>
            </span>
          </div>
        ))}
      </section>

      <div className="wait-actions">
        <button className="btn ghost" onClick={() => void signOut()} disabled={busy}>
          Sign out
        </button>
        <button className="link danger" onClick={() => void remove()} disabled={busy}>
          Delete my account
        </button>
      </div>
      <p className="fine">
        Questions? Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </div>
  );
}
