"use client";

import { useEffect, useMemo, useState } from "react";
import { api, errorText } from "@/lib/api";
import { pkr } from "@/lib/format";

type Row = { shiftDate: string; vehicleType: string; bills: number; billed: number; paid: number; waived: number; unpaid: number };
const COLS = ["bills", "billed", "paid", "waived", "unpaid"] as const;

/** YYYY-MM-DD in Pakistan time, `days` from today. */
const pkDay = (days: number) => new Date(Date.now() + 5 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

/** Fees per shift day (04:00–03:59) and vehicle: billed, paid, waived, still unpaid. Downloadable as CSV. */
export default function Revenue() {
  const [from, setFrom] = useState(pkDay(-30));
  const [to, setTo] = useState(pkDay(0));
  const [range, setRange] = useState({ from, to });
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    api<Row[]>(`/admin/revenue?from=${range.from}&to=${range.to}`)
      .then((r) => !stop && (setRows(r), setError("")))
      .catch((e) => !stop && setError(errorText(e)));
    return () => {
      stop = true;
    };
  }, [range]);

  const total = useMemo(() => rows?.reduce((t, r) => { COLS.forEach((c) => (t[c] += r[c])); return t; }, { bills: 0, billed: 0, paid: 0, waived: 0, unpaid: 0 }), [rows]);

  function csv() {
    const lines = [["shift_date", "vehicle", ...COLS].join(","), ...rows!.map((r) => [r.shiftDate, r.vehicleType, ...COLS.map((c) => r[c])].join(","))];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    a.download = `fees-${range.from}-to-${range.to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <h1>Daily revenue</h1>
      <form className="panel row" onSubmit={(e) => { e.preventDefault(); setRange({ from, to }); }}>
        <div><label htmlFor="from">From shift day</label><input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} required /></div>
        <div><label htmlFor="to">To</label><input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} required /></div>
        <div style={{ alignSelf: "flex-end" }} className="row">
          <button type="submit">Show</button>
          <button type="button" className="secondary" disabled={!rows?.length} onClick={csv}>Download CSV</button>
        </div>
      </form>
      <p className="muted">At most 92 days at a time. Amounts are fees owed to us, in PKR.</p>
      {error && <p className="error">{error}</p>}
      {!rows ? <p className="muted">Loading…</p> : rows.length === 0 ? <p className="muted">No bills in this range.</p> : (
        <table>
          <thead><tr><th>Shift day</th><th>Vehicle</th><th>Bills</th><th>Billed</th><th>Paid</th><th>Waived</th><th>Unpaid</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.shiftDate}-${r.vehicleType}`}>
                <td>{r.shiftDate}</td><td>{r.vehicleType}</td><td>{r.bills}</td>
                <td>{pkr(r.billed)}</td><td>{pkr(r.paid)}</td><td>{pkr(r.waived)}</td><td>{pkr(r.unpaid)}</td>
              </tr>
            ))}
            {total && (
              <tr style={{ fontWeight: 700 }}>
                <td>Total</td><td /><td>{total.bills}</td>
                <td>{pkr(total.billed)}</td><td>{pkr(total.paid)}</td><td>{pkr(total.waived)}</td><td>{pkr(total.unpaid)}</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </>
  );
}
