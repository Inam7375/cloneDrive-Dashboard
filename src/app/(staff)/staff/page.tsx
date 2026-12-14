"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorText, type StaffRole } from "@/lib/api";
import { useMe } from "@/components/staff";
import { when } from "@/lib/format";

type Member = { id: string; phone: string; name: string | null; role: StaffRole; authenticator: boolean; inviteExpiresAt: string | null; lastSignInAt: string | null };
const ROLES: [StaffRole, string][] = [["safety", "Safety desk (SOS)"], ["ops", "Ops (drivers, trips, reports)"], ["finance", "Finance (fees)"], ["admin", "Admin (everything)"]];

/**
 * Staff and roles (admin). Adding someone starts a 24-hour invite: they sign in at /login with their phone and set
 * up their authenticator there. A role change, reset or removal signs them out everywhere.
 */
export default function StaffPage() {
  const me = useMe();
  const [rows, setRows] = useState<Member[] | null>(null);
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<StaffRole>("safety");
  const [error, setError] = useState("");
  const load = useCallback(() => api<Member[]>("/admin/staff").then(setRows).catch((e) => setError(errorText(e))), []);
  useEffect(() => void load(), [load]);

  async function act(fn: () => Promise<unknown>, question?: string) {
    if (question && !confirm(question)) return;
    setError("");
    try {
      await fn();
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <>
      <h1>Staff</h1>
      <form className="panel row" onSubmit={(e) => { e.preventDefault(); act(async () => { await api("/admin/staff", { body: { phone, role } }); setPhone(""); }); }}>
        <div><label htmlFor="new-phone">Mobile number</label><input id="new-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03XX XXXXXXX" required /></div>
        <div><label htmlFor="new-role">Role</label>
          <select id="new-role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
            {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select></div>
        <div style={{ alignSelf: "flex-end" }}><button type="submit">Add staff member</button></div>
        <p className="muted" style={{ flexBasis: "100%", margin: 0 }}>They then sign in at this site&apos;s /login within 24 hours to set up their authenticator app.</p>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {!rows ? <p className="muted">Loading…</p> : (
        <table>
          <thead><tr><th>Phone</th><th>Name</th><th>Role</th><th>Authenticator</th><th>Last sign-in</th><th /></tr></thead>
          <tbody>
            {rows.map((m) => {
              const self = m.id === me.id;
              return (
                <tr key={m.id}>
                  <td>{m.phone}{self && <span className="muted"> (you)</span>}</td>
                  <td>{m.name ?? "—"}</td>
                  <td>
                    <select aria-label={`Role of ${m.phone}`} value={m.role} disabled={self} style={{ minWidth: 110 }}
                      onChange={(e) => act(() => api(`/admin/staff/${m.id}/role`, { method: "PUT", body: { role: e.target.value } }), `Change ${m.phone} to ${e.target.value}? They will be signed out.`)}>
                      {ROLES.map(([v]) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </td>
                  <td>
                    {m.authenticator ? <span className="badge green">set up</span>
                      : m.inviteExpiresAt && new Date(m.inviteExpiresAt) > new Date() ? <span className="badge">invite until {when(m.inviteExpiresAt)}</span>
                      : <span className="badge red">invite expired</span>}
                  </td>
                  <td>{when(m.lastSignInAt)}</td>
                  <td>
                    {!self && (
                      <div className="row">
                        <button className="secondary" onClick={() => act(() => api(`/admin/staff/${m.id}/reset-authenticator`, { method: "POST" }), `Reset ${m.phone}'s authenticator? Their current one stops working and they get a new 24-hour invite.`)}>
                          {m.authenticator ? "Reset authenticator" : "New invite"}
                        </button>
                        <button className="danger" onClick={() => act(() => api(`/admin/staff/${m.id}`, { method: "DELETE" }), `Remove ${m.phone} from staff? They are signed out at once.`)}>Remove</button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
