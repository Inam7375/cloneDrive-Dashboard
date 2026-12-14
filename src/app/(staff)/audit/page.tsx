"use client";

import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { when } from "@/lib/format";

type Entry = { id: number; at: string; actorPhone: string; actorName: string | null; actorRole: string; action: string; target: string; details: string | null; ip: string | null };

/** The audit log, newest first: who did what to what, and why (admin). It can't be edited or deleted. */
export default function Audit() {
  const empty = { phone: "", action: "", target: "", from: "", to: "" };
  const [filters, setFilters] = useState(empty);
  const [applied, setApplied] = useState(empty);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const q = new URLSearchParams({ page: String(page) });
    Object.entries(applied).forEach(([k, v]) => v && q.set(k, v));
    let stop = false;
    api<Entry[]>(`/admin/audit?${q}`).then((r) => !stop && (setRows(r), setError(""))).catch((e) => !stop && setError(errorText(e)));
    return () => {
      stop = true;
    };
  }, [applied, page]);

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setFilters({ ...filters, [k]: e.target.value });
  return (
    <>
      <h1>Audit log</h1>
      <form className="panel row" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied({ ...filters, action: filters.action.trim(), target: filters.target.trim() }); }}>
        <div><label htmlFor="a-phone">Staff phone</label><input id="a-phone" value={filters.phone} onChange={set("phone")} /></div>
        <div><label htmlFor="a-action">Action starts with</label><input id="a-action" value={filters.action} onChange={set("action")} placeholder="e.g. sos. or fee_bill" /></div>
        <div><label htmlFor="a-target">Target (exact)</label><input id="a-target" value={filters.target} onChange={set("target")} placeholder="e.g. driver:…" /></div>
        <div><label htmlFor="a-from">From</label><input id="a-from" type="date" value={filters.from} onChange={set("from")} /></div>
        <div><label htmlFor="a-to">To</label><input id="a-to" type="date" value={filters.to} onChange={set("to")} /></div>
        <div style={{ alignSelf: "flex-end" }}><button type="submit">Search</button></div>
      </form>
      {error && <p className="error">{error}</p>}
      {!rows ? <p className="muted">Loading…</p> : rows.length === 0 ? <p className="muted">Nothing found.</p> : (
        <table>
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Reason / details</th><th>IP</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{when(r.at)}</td>
                <td>{r.actorName ?? r.actorPhone} <span className="muted">({r.actorRole})</span></td>
                <td>{r.action}</td>
                {/* ids shortened for reading; the full target is on hover and in the filter */}
                <td title={r.target}>{r.target.replace(/([0-9a-f]{8})-[0-9a-f-]{27}/g, "$1…")}</td>
                <td style={{ maxWidth: 360, overflowWrap: "anywhere" }}>{r.details ?? ""}</td>
                <td className="muted">{r.ip ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="muted">Page {page}</span>
        <button className="secondary" disabled={!rows || rows.length < 100} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </>
  );
}
