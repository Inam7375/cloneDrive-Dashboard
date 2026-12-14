"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { pkr } from "@/lib/format";

type Fee = { id: number; vehicleType: string; halfThreshold: number; halfFee: number; fullThreshold: number; fullFee: number; effectiveFrom: string };
type Fare = { id: number; vehicleType: string; base: number; perKm: number; perMin: number; minimum: number; effectiveFrom: string };
type Settings = { today: string; fees: Fee[]; fares: Fare[] };

const FEE_FIELDS = [["halfThreshold", "First step at earnings"], ["halfFee", "First fee"], ["fullThreshold", "Second step at earnings"], ["fullFee", "Second fee (cap)"]] as const;
const FARE_FIELDS = [["base", "Base"], ["perKm", "Per km"], ["perMin", "Per minute"], ["minimum", "Minimum"]] as const;

/**
 * The daily fee tiers and suggested-fare rates (admin, owner's decision). A change starts on a future shift day,
 * so bills and fares already given never change. A change that hasn't started can be replaced or withdrawn.
 */
export default function SettingsPage() {
  const [data, setData] = useState<Settings | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api<Settings>("/admin/settings").then(setData).catch((e) => setError(errorText(e))), []);
  useEffect(() => void load(), [load]);

  if (!data) return error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>;
  return (
    <>
      <h1>Fees and fares</h1>
      <p className="muted">These are fixed business rules: change them only on the owner&apos;s decision. Every change is in the audit log. Today&apos;s shift day: {data.today}.</p>
      {error && <p className="error">{error}</p>}
      <Section<Fee> title="Daily driver fee" kind="fees" rows={data.fees} fields={FEE_FIELDS} today={data.today} onChange={load}
        describe={(r) => `${pkr(r.halfFee)} from ${pkr(r.halfThreshold)} earned · ${pkr(r.fullFee)} from ${pkr(r.fullThreshold)}`} />
      <Section<Fare> title="Suggested fare (riders still offer their own)" kind="fares" rows={data.fares} fields={FARE_FIELDS} today={data.today} onChange={load}
        describe={(r) => `${pkr(r.base)} + ${r.perKm}/km + ${r.perMin}/min, minimum ${pkr(r.minimum)}`} />
    </>
  );
}

function Section<R extends { id: number; vehicleType: string; effectiveFrom: string }>({ title, kind, rows, fields, today, describe, onChange }: {
  title: string;
  kind: "fees" | "fares";
  rows: R[];
  fields: readonly (readonly [string, string])[];
  today: string;
  describe: (r: R) => string;
  onChange: () => void;
}) {
  const [form, setForm] = useState<Record<string, string>>({ vehicleType: "car", effectiveFrom: "" });
  const [error, setError] = useState("");
  // in force = the latest row per vehicle that has started
  const current = (v: string) => rows.filter((r) => r.vehicleType === v && r.effectiveFrom <= today).at(-1);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const body: Record<string, unknown> = { vehicleType: form.vehicleType, effectiveFrom: form.effectiveFrom };
    fields.forEach(([k]) => (body[k] = Number(form[k])));
    if (!confirm(`Save this ${kind === "fees" ? "fee" : "fare"} change for ${form.vehicleType}s from ${form.effectiveFrom}?`)) return;
    try {
      await api(`/admin/settings/${kind}`, { method: "PUT", body });
      setForm({ vehicleType: form.vehicleType, effectiveFrom: "" });
      onChange();
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function withdraw(id: number) {
    if (!confirm("Withdraw this change? The current values stay in force.")) return;
    try {
      await api(`/admin/settings/${kind}/${id}`, { method: "DELETE" });
      onChange();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <div className="panel">
      <h2 style={{ marginTop: 0 }}>{title}</h2>
      <table>
        <thead><tr><th>Vehicle</th><th>From shift day</th><th>Values</th><th /></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.vehicleType}</td>
              <td>{r.effectiveFrom}</td>
              <td>{describe(r)}</td>
              <td>
                {r.effectiveFrom > today ? <><span className="badge">upcoming</span> <button className="secondary" onClick={() => withdraw(r.id)}>Withdraw</button></>
                  : current(r.vehicleType)?.id === r.id ? <span className="badge green">in force</span> : <span className="muted">replaced</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form onSubmit={save} style={{ marginTop: 12 }}>
        <div className="row">
          <div><label htmlFor={`${kind}-v`}>Vehicle</label>
            <select id={`${kind}-v`} value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}>
              <option value="car">Car</option><option value="bike">Bike</option>
            </select></div>
          {fields.map(([k, l]) => (
            <div key={k} style={{ width: 150 }}><label htmlFor={`${kind}-${k}`}>{l} (PKR)</label>
              <input id={`${kind}-${k}`} type="number" min={0} max={100000} step={1} value={form[k] ?? ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })} required /></div>
          ))}
          <div><label htmlFor={`${kind}-from`}>From shift day</label>
            <input id={`${kind}-from`} type="date" min={today} value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} required /></div>
        </div>
        {error && <p className="error">{error}</p>}
        <div style={{ marginTop: 8 }}><button type="submit">Save change</button></div>
      </form>
    </div>
  );
}
