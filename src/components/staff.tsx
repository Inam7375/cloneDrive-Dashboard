"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { api, type Me, type StaffRole } from "@/lib/api";

const MeContext = createContext<Me | null>(null);
export const useMe = () => useContext(MeContext)!;

const SCREENS: { href: string; label: string; roles: StaffRole[] }[] = [
  { href: "/sos", label: "SOS alerts", roles: ["safety"] },
  { href: "/drivers", label: "Driver approvals", roles: ["ops"] },
  { href: "/trips", label: "Trips", roles: ["ops"] },
  { href: "/reports", label: "Rider reports", roles: ["ops"] },
  { href: "/fees", label: "Fee bills", roles: ["finance"] },
  { href: "/payments", label: "Payments", roles: ["finance"] },
  { href: "/revenue", label: "Daily revenue", roles: ["finance"] },
  { href: "/settings", label: "Fees and fares", roles: [] }, // admin only
  { href: "/staff", label: "Staff", roles: [] },
  { href: "/audit", label: "Audit log", roles: [] },
];
export const screensFor = (role: StaffRole) => SCREENS.filter((s) => role === "admin" || s.roles.includes(role));

/** Signed-in staff only: the nav for this role, and who is signed in. The API checks every call again. */
export function StaffShell({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const path = usePathname();

  useEffect(() => {
    api<Me>("/staff/auth/me")
      .then(setMe)
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload clears all staff data from memory
      .catch(() => window.location.assign("/login"));
  }, []);

  async function signOut() {
    await api("/staff/auth/sign-out", { method: "POST" }).catch(() => {});
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload clears all staff data from memory
    window.location.assign("/login");
  }

  if (!me) return <div className="center muted">Loading…</div>;
  return (
    <MeContext.Provider value={me}>
      <div className="shell">
        <nav className="nav">
          <strong style={{ marginBottom: 12 }}>Ride Dashboard</strong>
          {screensFor(me.role).map((s) => (
            <Link key={s.href} href={s.href} className={path.startsWith(s.href) ? "active" : ""}>
              {s.label}
            </Link>
          ))}
          <div className="who">
            {me.name ?? "Staff"} · {me.role}
            <br />
            <button className="secondary" style={{ marginTop: 8 }} onClick={signOut}>Sign out</button>
          </div>
        </nav>
        <main>{children}</main>
      </div>
    </MeContext.Provider>
  );
}
