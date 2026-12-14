"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorText } from "@/lib/api";
import { ago } from "@/components/map";
import { useSosEvents } from "@/lib/sos-events";

type Incident = { id: string; status: "open" | "accepted" | "closed"; agentId: string | null; openedAt: string; driverSuspendedAt: string | null };

const FALLBACK_POLL_MS = 30_000;

/** A two-tone alarm from the browser itself (no audio file to load). */
function beep() {
  const ctx = new AudioContext();
  [880, 660, 880].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    o.connect(ctx.destination);
    o.start(ctx.currentTime + i * 0.25);
    o.stop(ctx.currentTime + i * 0.25 + 0.2);
  });
}

/** The safety desk's live list (spec 2.4): open alerts on top, highlighted, with an alarm for each new one. */
export default function SosQueue() {
  const [open, setOpen] = useState<Incident[]>([]);
  const [accepted, setAccepted] = useState<Incident[]>([]);
  const [error, setError] = useState("");
  const [sound, setSound] = useState(false);
  const soundOn = useRef(false);
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    soundOn.current = sound;
  }, [sound]);

  const load = useCallback(
    () =>
      Promise.all([api<Incident[]>("/admin/sos?status=open"), api<Incident[]>("/admin/sos?status=accepted")])
        .then(([o, a]) => {
          const fresh = seen.current ? o.filter((i) => !seen.current!.has(i.id)) : [];
          seen.current = new Set(o.map((i) => i.id));
          if (fresh.length && soundOn.current) beep();
          document.title = o.length ? `(${o.length}) SOS alert` : "Ride Dashboard";
          setOpen(o);
          setAccepted(a);
          setError("");
        })
        .catch((e) => setError(errorText(e))),
    [],
  );

  // Pushed the moment an alert opens, is taken or closes; a slow poll covers a dropped connection.
  useSosEvents((e) => {
    if (e.type !== "sos.location") void load();
  });
  useEffect(() => {
    void load();
    const t = setInterval(load, FALLBACK_POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const row = (i: Incident, alert: boolean) => (
    <tr key={i.id} className={alert ? "alert" : ""}>
      <td><Link href={`/sos/${i.id}`}>{alert ? "OPEN: " : ""}Incident {i.id.slice(0, 8)}</Link></td>
      <td>{ago(i.openedAt)}</td>
      <td>{i.driverSuspendedAt ? <span className="badge red">driver suspended</span> : null}</td>
    </tr>
  );

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>SOS alerts</h1>
        {/* Browsers only play sound after a click on the page. */}
        <button className={sound ? "secondary" : ""} onClick={() => { if (!sound) beep(); setSound(!sound); }}>
          {sound ? "Alarm sound on" : "Turn alarm sound on"}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="panel">
        <h2 style={{ marginTop: 0 }}>Waiting for an agent ({open.length})</h2>
        {open.length ? <table><tbody>{open.map((i) => row(i, true))}</tbody></table> : <p className="muted">No open alerts.</p>}
      </div>
      <div className="panel">
        <h2 style={{ marginTop: 0 }}>Being handled ({accepted.length})</h2>
        {accepted.length ? <table><tbody>{accepted.map((i) => row(i, false))}</tbody></table> : <p className="muted">None.</p>}
      </div>
    </>
  );
}
