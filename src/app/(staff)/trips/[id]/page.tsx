"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useMemo, useState } from "react";
import { api, errorText } from "@/lib/api";
import { LiveMap, type Pin } from "@/components/map";
import { SuspendPanel } from "@/components/suspend";
import { label, pkr, when } from "@/lib/format";

type Place = { lat: number; lng: number; address: string };
type Trip = {
  id: string;
  status: string;
  agreedFare: number;
  offeredFare: number;
  vehicleType: string;
  womenOnly: boolean;
  pickup: Place;
  dropoff: Place;
  createdAt: string;
  arrivedAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  cancelledBy: "rider" | "driver" | null;
  riderConfirmedEnd: boolean;
  rider: { id: string; phone: string; name: string | null };
  driver: { id: string; phone: string; fullName: string; vehicle: string; plate: string; suspendedAt: string | null; suspendedReason: string | null };
  rating: { stars: number; comment: string | null } | null;
  reports: { id: string; by: string; category: string; details: string; status: string; resolution: string | null; createdAt: string }[];
  messages: { from: string; text: string; at: string }[];
  sos: { id: string; status: string; outcome: string | null; openedAt: string }[];
};

/** One trip in full, for handling a report. Opening it is audit-logged by the API. */
export default function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api<Trip>(`/admin/trips/${id}`).then(setTrip).catch((e) => setError(errorText(e))), [id]);
  useEffect(() => void load(), [load]);

  const pins = useMemo<Pin[]>(() => (trip ? [
    { ...trip.pickup, color: "#2e7d32", label: `Pickup: ${trip.pickup.address}` },
    { ...trip.dropoff, color: "#c62828", label: `Drop-off: ${trip.dropoff.address}` },
  ] : []), [trip]);

  if (!trip) return error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>;
  return (
    <>
      <h1>Trip {id.slice(0, 8)} <span className="badge">{label(trip.status)}</span></h1>
      <div className="grid2">
        <div className="panel">
          <dl>
            <dt>Rider</dt><dd>{trip.rider.name ?? "—"} · <a href={`tel:${trip.rider.phone}`}>{trip.rider.phone}</a></dd>
            <dt>Driver</dt><dd>{trip.driver.fullName} · <a href={`tel:${trip.driver.phone}`}>{trip.driver.phone}</a></dd>
            <dt>Car</dt><dd>{trip.driver.vehicle} · {trip.driver.plate}</dd>
            <dt>From</dt><dd>{trip.pickup.address}</dd>
            <dt>To</dt><dd>{trip.dropoff.address}</dd>
            <dt>Fare</dt><dd>{pkr(trip.agreedFare)} (rider offered {pkr(trip.offeredFare)})</dd>
            <dt>Women drivers only</dt><dd>{trip.womenOnly ? "yes" : "no"}</dd>
            <dt>Booked</dt><dd>{when(trip.createdAt)}</dd>
            <dt>Driver arrived</dt><dd>{when(trip.arrivedAt)}</dd>
            <dt>Started</dt><dd>{when(trip.startedAt)}</dd>
            <dt>Ended</dt><dd>{when(trip.endedAt)}{trip.endedAt && !trip.riderConfirmedEnd ? " (rider didn't confirm)" : ""}</dd>
            {trip.cancelledBy && (<><dt>Cancelled by</dt><dd>{trip.cancelledBy}</dd></>)}
            <dt>Rating</dt><dd>{trip.rating ? `${trip.rating.stars}★ ${trip.rating.comment ?? ""}` : "—"}</dd>
          </dl>
          {trip.sos.map((s) => (
            <p key={s.id}><span className="badge red">SOS</span> <Link href={`/sos/${s.id}`}>{when(s.openedAt)} · {s.status}{s.outcome ? ` · ${label(s.outcome)}` : ""}</Link></p>
          ))}
        </div>
        <LiveMap pins={pins} />
      </div>

      <div className="panel">
        <h2 style={{ marginTop: 0 }}>Reports</h2>
        {trip.reports.length ? trip.reports.map((r) => (
          <div key={r.id} style={{ marginBottom: 12 }}>
            <strong>{label(r.category)}</strong> by the {r.by} · {when(r.createdAt)} <span className={`badge ${r.status === "open" ? "red" : "green"}`}>{r.status}</span>
            <div>{r.details}</div>
            {r.resolution && <div className="muted">Resolution: {r.resolution}</div>}
          </div>
        )) : <p className="muted">None.</p>}
      </div>

      <div className="panel">
        <h2 style={{ marginTop: 0 }}>Chat</h2>
        {trip.messages.length ? (
          <table><tbody>{trip.messages.map((m, i) => (
            <tr key={i}><td style={{ width: 90 }}>{m.from}</td><td>{m.text}</td><td className="muted" style={{ width: 200 }}>{when(m.at)}</td></tr>
          ))}</tbody></table>
        ) : <p className="muted">No messages.</p>}
      </div>

      <SuspendPanel driverId={trip.driver.id} suspendedAt={trip.driver.suspendedAt} suspendedReason={trip.driver.suspendedReason} onChange={load} />
    </>
  );
}
