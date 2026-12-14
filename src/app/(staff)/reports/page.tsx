"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { label, when } from "@/lib/format";

type Report = { id: string; tripId: string; by: string; category: string; details: string; status: string; resolution: string | null; createdAt: string; closedAt: string | null };

/** "Report a problem" from the app: oldest open first. Open the trip, act, then close with what was done. */
export default function Reports() {
  const [status, setStatus] = useState<"open" | "closed">("open");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Report[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(
    () => api<Report[]>(`/admin/reports?status=${status}&page=${page}`).then((r) => { setRows(r); setError(""); }).catch((e) => setError(errorText(e))),
    [status, page],
  );
  useEffect(() => void load(), [load]);

  return (
    <>
      <h1>Rider reports</h1>
      <div className="row" style={{ marginBottom: 12 }}>
        {(["open", "closed"] as const).map((s) => (
          <button key={s} className={s === status ? "" : "secondary"} onClick={() => { setStatus(s); setPage(1); setRows(null); }}>{s === "open" ? "Open" : "Closed"}</button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      {!rows ? <p className="muted">Loading…</p> : rows.length === 0 ? <p className="muted">None.</p> : rows.map((r) => (
        <div key={r.id} className="panel">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong>{label(r.category)} <span className="muted">by the {r.by} · {when(r.createdAt)}</span></strong>
            <Link href={`/trips/${r.tripId}`}>Open the trip</Link>
          </div>
          <p>{r.details}</p>
          {r.status === "open" ? <CloseReport id={r.id} onClosed={load} /> : <p className="muted">Closed {when(r.closedAt)}: {r.resolution}</p>}
        </div>
      ))}
      <div className="row">
        <button className="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="muted">Page {page}</span>
        <button className="secondary" disabled={!rows || rows.length < 50} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </>
  );
}

function CloseReport({ id, onClosed }: { id: string; onClosed: () => void }) {
  const [resolution, setResolution] = useState("");
  const [error, setError] = useState("");
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      try {
        await api(`/admin/reports/${id}/close`, { body: { resolution } });
        onClosed();
      } catch (err) {
        setError(errorText(err));
      }
    }}>
      <label htmlFor={`res-${id}`}>What you found and did</label>
      <textarea id={`res-${id}`} rows={2} value={resolution} onChange={(e) => setResolution(e.target.value)} minLength={5} maxLength={2000} required />
      {error && <p className="error">{error}</p>}
      <div style={{ marginTop: 8 }}><button disabled={resolution.trim().length < 5}>Close report</button></div>
    </form>
  );
}
