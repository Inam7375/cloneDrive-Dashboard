"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { pkr, when } from "@/lib/format";

type Bill = {
  id: string;
  driverId: string;
  driverName: string;
  shiftDate: string;
  vehicleType: string;
  earnings: number;
  fee: number;
  billRef: string;
  status: "unpaid" | "paid" | "waived";
  paidAt: string | null;
  waivedReason: string | null;
  dueAt: string;
  blocking: boolean;
};

/** Daily fee bills (spec 2.3). Unpaid ones show when they block the driver; finance can waive or extend. */
export default function Fees() {
  const [status, setStatus] = useState<Bill["status"]>("unpaid");
  const [phone, setPhone] = useState("");
  const [applied, setApplied] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Bill[] | null>(null);
  const [open, setOpen] = useState<{ id: string; action: "waive" | "extend" } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    const q = new URLSearchParams({ status, page: String(page) });
    if (applied) q.set("phone", applied);
    return api<Bill[]>(`/admin/fee-bills?${q}`).then((r) => { setRows(r); setError(""); }).catch((e) => setError(errorText(e)));
  }, [status, page, applied]);
  useEffect(() => void load(), [load]);

  return (
    <>
      <h1>Fee bills</h1>
      <div className="row" style={{ marginBottom: 12 }}>
        {(["unpaid", "paid", "waived"] as const).map((s) => (
          <button key={s} className={s === status ? "" : "secondary"} onClick={() => { setStatus(s); setPage(1); setRows(null); }}>{s[0].toUpperCase() + s.slice(1)}</button>
        ))}
        <form className="row" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(phone.trim()); }}>
          <input aria-label="Driver phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Driver phone" style={{ width: 180 }} />
          <button className="secondary" type="submit">Filter</button>
        </form>
      </div>
      {error && <p className="error">{error}</p>}
      {!rows ? <p className="muted">Loading…</p> : rows.length === 0 ? <p className="muted">None.</p> : (
        <table>
          <thead><tr><th>Shift day</th><th>Driver</th><th>Earned</th><th>Fee</th><th>Bill no.</th><th>{status === "unpaid" ? "Blocks driver" : status === "paid" ? "Paid" : "Why waived"}</th><th /></tr></thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id} className={b.blocking ? "alert" : ""}>
                <td>{b.shiftDate}</td>
                <td>{b.driverName} <span className="muted">({b.vehicleType})</span></td>
                <td>{pkr(b.earnings)}</td>
                <td>{pkr(b.fee)}</td>
                <td>{b.billRef}</td>
                <td>{status === "unpaid" ? (b.blocking ? "blocked now" : when(b.dueAt)) : status === "paid" ? when(b.paidAt) : b.waivedReason}</td>
                <td>
                  {status === "unpaid" && (
                    <div className="row">
                      <button className="secondary" onClick={() => setOpen({ id: b.id, action: "extend" })}>Extend</button>
                      <button className="secondary" onClick={() => setOpen({ id: b.id, action: "waive" })}>Waive</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {open && <BillAction {...open} onDone={() => { setOpen(null); load(); }} onCancel={() => setOpen(null)} />}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="muted">Page {page}</span>
        <button className="secondary" disabled={!rows || rows.length < 50} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </>
  );
}

function BillAction({ id, action, onDone, onCancel }: { id: string; action: "waive" | "extend"; onDone: () => void; onCancel: () => void }) {
  const [reason, setReason] = useState("");
  const [until, setUntil] = useState("");
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      // The date input is local (Pakistan) time; the API wants an exact moment.
      await api(`/admin/fee-bills/${id}/${action}`, { body: action === "waive" ? { reason } : { reason, until: new Date(until).toISOString() } });
      onDone();
    } catch (err) {
      setError(errorText(err));
    }
  }
  return (
    <form className="panel" style={{ marginTop: 16 }} onSubmit={submit}>
      <h2 style={{ marginTop: 0 }}>{action === "waive" ? "Waive this bill" : "Extend the block date"}</h2>
      {action === "extend" && (<><label htmlFor="until">Driver can stay online until (at most 30 days)</label><input id="until" type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} required /></>)}
      <label htmlFor="bill-reason">Reason (saved in the audit log)</label>
      <textarea id="bill-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={500} required />
      {error && <p className="error">{error}</p>}
      <div className="row" style={{ marginTop: 8 }}>
        <button disabled={reason.trim().length < 5}>{action === "waive" ? "Waive" : "Extend"}</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
