"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";

type Row = { userId: string; fullName: string; vehicleType: "car" | "bike"; gender: string; status: string; submittedAt: string | null };
const STATUSES = ["submitted", "approved", "rejected", "draft"] as const;

/** Driver applications by status, oldest first: the review queue (spec 2.6, ops). */
export default function Drivers() {
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("submitted");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    api<Row[]>(`/admin/driver-applications?status=${status}&page=${page}`)
      .then((r) => !stop && (setRows(r), setError("")))
      .catch((e) => !stop && setError(errorText(e)));
    return () => {
      stop = true;
    };
  }, [status, page]);

  return (
    <>
      <h1>Driver approvals</h1>
      <div className="row" style={{ marginBottom: 12 }}>
        {STATUSES.map((s) => (
          <button key={s} className={s === status ? "" : "secondary"} onClick={() => { setStatus(s); setPage(1); setRows(null); }}>
            {s === "submitted" ? "Waiting for review" : s[0].toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      {!rows ? <p className="muted">Loading…</p> : rows.length === 0 ? <p className="muted">None.</p> : (
        <table>
          <thead><tr><th>Name</th><th>Vehicle</th><th>Gender</th><th>Submitted</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.userId}>
                <td><Link href={`/drivers/${r.userId}`}>{r.fullName}</Link></td>
                <td>{r.vehicleType}</td>
                <td>{r.gender}</td>
                <td>{r.submittedAt ? new Date(r.submittedAt).toLocaleString() : "—"}</td>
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
