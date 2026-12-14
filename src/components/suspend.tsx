"use client";

import { useState } from "react";
import { api, errorText } from "@/lib/api";

/** Suspend (offline at once, no going online) or lift a suspension, with a reason for the audit log. */
export function SuspendPanel({ driverId, suspendedAt, suspendedReason, onChange }: {
  driverId: string;
  suspendedAt: string | null;
  suspendedReason: string | null;
  onChange: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const suspended = !!suspendedAt;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!suspended && !confirm("Suspend this driver? They go offline now and can't take rides until unsuspended.")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/admin/drivers/${driverId}/${suspended ? "unsuspend" : "suspend"}`, { body: { reason } });
      setReason("");
      onChange();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h2 style={{ marginTop: 0 }}>Driver account</h2>
      <p>
        {suspended ? <span className="badge red">suspended</span> : <span className="badge green">active</span>}{" "}
        {suspended && <span className="muted">{suspendedReason} · {new Date(suspendedAt).toLocaleString()}</span>}
      </p>
      <label htmlFor="suspend-reason">{suspended ? "Why lift it (saved in the audit log)" : "Why suspend (saved in the audit log)"}</label>
      <textarea id="suspend-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={500} required />
      {error && <p className="error">{error}</p>}
      <div style={{ marginTop: 8 }}>
        <button className={suspended ? "" : "danger"} disabled={busy || reason.trim().length < 5}>{suspended ? "Unsuspend" : "Suspend driver"}</button>
      </div>
    </form>
  );
}
