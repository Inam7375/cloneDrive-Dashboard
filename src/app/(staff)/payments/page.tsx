"use client";

import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { label, pkr, when } from "@/lib/format";

type Payment = { id: number; provider: string; providerTxnId: string; billRef: string; amount: number; outcome: string; receivedAt: string };
const OUTCOMES = ["", "paid", "amount_mismatch", "unknown_bill", "not_unpaid"];

/** Payment notices from the payment partner, newest first: for checking a driver's "I paid" claim. */
export default function Payments() {
  const [outcome, setOutcome] = useState("");
  const [billRef, setBillRef] = useState("");
  const [applied, setApplied] = useState({ outcome: "", billRef: "" });
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Payment[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const q = new URLSearchParams({ page: String(page) });
    if (applied.outcome) q.set("outcome", applied.outcome);
    if (applied.billRef) q.set("billRef", applied.billRef);
    let stop = false;
    api<Payment[]>(`/admin/payments?${q}`).then((r) => !stop && (setRows(r), setError(""))).catch((e) => !stop && setError(errorText(e)));
    return () => {
      stop = true;
    };
  }, [applied, page]);

  return (
    <>
      <h1>Payments</h1>
      <form className="panel row" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied({ outcome, billRef: billRef.trim() }); }}>
        <div><label htmlFor="outcome">Result</label>
          <select id="outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
            {OUTCOMES.map((o) => <option key={o} value={o}>{o ? label(o) : "Any"}</option>)}
          </select></div>
        <div><label htmlFor="ref">Bill no.</label><input id="ref" value={billRef} onChange={(e) => setBillRef(e.target.value)} /></div>
        <div style={{ alignSelf: "flex-end" }}><button type="submit">Search</button></div>
      </form>
      <p className="muted">Paid = the bill was settled. Amount mismatch, unknown bill or already settled need a manual check with the payment partner.</p>
      {error && <p className="error">{error}</p>}
      {!rows ? <p className="muted">Loading…</p> : rows.length === 0 ? <p className="muted">None.</p> : (
        <table>
          <thead><tr><th>Received</th><th>Bill no.</th><th>Amount</th><th>Result</th><th>Provider · transaction</th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className={p.outcome === "paid" ? "" : "alert"}>
                <td>{when(p.receivedAt)}</td>
                <td>{p.billRef}</td>
                <td>{pkr(p.amount)}</td>
                <td>{label(p.outcome)}</td>
                <td className="muted">{p.provider} · {p.providerTxnId}</td>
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
