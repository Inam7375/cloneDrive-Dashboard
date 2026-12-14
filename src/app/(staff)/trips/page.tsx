"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { label, pkr, when } from "@/lib/format";

type Row = { id: string; status: string; fare: number; vehicleType: string; pickupAddress: string; dropoffAddress: string; createdAt: string; endedAt: string | null };
const STATUSES = ["", "driver_assigned", "driver_arrived", "in_progress", "completed", "cancelled"];

/** Trips, newest first, filtered by status, a rider's or driver's phone, and dates (Pakistan time). */
export default function Trips() {
  const [filters, setFilters] = useState({ status: "", phone: "", from: "", to: "" });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const q = new URLSearchParams({ page: String(page) });
    Object.entries(applied).forEach(([k, v]) => v && q.set(k, v));
    let stop = false;
    api<Row[]>(`/admin/trips?${q}`)
      .then((r) => !stop && (setRows(r), setError("")))
      .catch((e) => !stop && setError(errorText(e)));
    return () => {
      stop = true;
    };
  }, [applied, page]);

  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setFilters({ ...filters, [k]: e.target.value });
  return (
    <>
      <h1>Trips</h1>
      <form className="panel row" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(filters); }}>
        <div><label htmlFor="status">Status</label>
          <select id="status" value={filters.status} onChange={set("status")}>
            {STATUSES.map((s) => <option key={s} value={s}>{s ? label(s) : "Any"}</option>)}
          </select></div>
        <div><label htmlFor="phone">Rider or driver phone</label><input id="phone" value={filters.phone} onChange={set("phone")} placeholder="03XX XXXXXXX" /></div>
        <div><label htmlFor="from">From</label><input id="from" type="date" value={filters.from} onChange={set("from")} /></div>
        <div><label htmlFor="to">To</label><input id="to" type="date" value={filters.to} onChange={set("to")} /></div>
        <div style={{ alignSelf: "flex-end" }}><button type="submit">Search</button></div>
      </form>
      {error && <p className="error">{error}</p>}
      {!rows ? <p className="muted">Loading…</p> : rows.length === 0 ? <p className="muted">No trips.</p> : (
        <table>
          <thead><tr><th>Started</th><th>Route</th><th>Vehicle</th><th>Fare</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><Link href={`/trips/${r.id}`}>{when(r.createdAt)}</Link></td>
                <td>{r.pickupAddress} → {r.dropoffAddress}</td>
                <td>{r.vehicleType}</td>
                <td>{pkr(r.fare)}</td>
                <td><span className={`badge ${r.status === "cancelled" ? "red" : r.status === "completed" ? "green" : ""}`}>{label(r.status)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="muted">Page {page}</span>
        <button className="secondary" disabled={!rows || rows.length < 50} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </>
  );
}
