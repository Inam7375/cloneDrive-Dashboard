"use client";

import { use, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { ago, LiveMap, type Pin } from "@/components/map";

type At = { lat: number; lng: number; at: string } | null;
type Tracking =
  | { kind: "sos"; status: string; openedAt: string; rider: At; driver: At }
  | { kind: "trip"; status: string; startedAt: string | null; pickupAddress: string; dropoffAddress: string; driverFirstName: string; vehicle: string; driver: At };

const TRIP_STATUS: Record<string, string> = {
  driver_assigned: "The driver is on the way to the pickup",
  driver_arrived: "The driver has arrived at the pickup",
  in_progress: "On the trip",
};

/**
 * The link family receive (shared trip, or SOS by SMS). No sign-in: the secret in the link is the key, and it
 * stops working when the trip ends or the emergency is closed.
 */
export default function TrackPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [data, setData] = useState<Tracking | null>(null);
  const [ended, setEnded] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const d = await api<Tracking>(`/track/${encodeURIComponent(token)}`);
        if (!stop) setData(d);
      } catch (e) {
        if (stop) return;
        if (e instanceof ApiError && (e.status === 410 || e.status === 404 || e.status === 400)) {
          setEnded(e.status === 410 ? e.message : "This link is not valid.");
          clearInterval(t);
        }
      }
    }
    load();
    const t = setInterval(load, 10_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [token]);

  const pins = useMemo<Pin[]>(() => {
    if (!data) return [];
    const out: Pin[] = [];
    if (data.driver) out.push({ ...data.driver, color: "#1565c0", label: `${data.kind === "trip" ? "The car" : "Driver"} · ${ago(data.driver.at)}` });
    if (data.kind === "sos" && data.rider) out.push({ ...data.rider, color: "#c62828", label: `Rider · ${ago(data.rider.at)}` });
    return out;
  }, [data]);

  if (ended) return <div className="center"><div className="panel card"><h1>Tracking has ended</h1><p>{ended}</p></div></div>;
  if (!data) return <div className="center muted">Loading…</div>;
  return (
    <main style={{ margin: "0 auto" }}>
      {data.kind === "sos" ? (
        <div className="panel" style={{ borderColor: "#c62828" }}>
          <h1 style={{ color: "#c62828" }}>Emergency alert</h1>
          <p>Our safety team has been alerted ({ago(data.openedAt)}) and is handling it. The red dot is the rider.</p>
          <p>If you think they are in danger, call the police on <a href="tel:15">15</a>.</p>
        </div>
      ) : (
        <div className="panel">
          <h1>{TRIP_STATUS[data.status] ?? data.status}</h1>
          <dl>
            <dt>Car</dt><dd>{data.vehicle}</dd>
            <dt>Driver</dt><dd>{data.driverFirstName}</dd>
            <dt>From</dt><dd>{data.pickupAddress}</dd>
            <dt>To</dt><dd>{data.dropoffAddress}</dd>
          </dl>
        </div>
      )}
      <LiveMap pins={pins} />
      <p className="muted">
        {data.driver ? `Position updated ${ago(data.driver.at)}. ` : "Waiting for the first position. "}
        This page refreshes by itself.
      </p>
    </main>
  );
}
