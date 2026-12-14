"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Room, RoomEvent, type RemoteTrack } from "livekit-client";
import { api, errorText } from "@/lib/api";
import { ago, LiveMap, type Pin } from "@/components/map";
import { useMe } from "@/components/staff";
import { useSosEvents } from "@/lib/sos-events";

type Point = { userId: string; lat: number; lng: number; at: string };
type Detail = {
  id: string;
  status: "open" | "accepted" | "closed";
  agentId: string | null;
  openedAt: string;
  outcome: string | null;
  driverSuspendedAt: string | null;
  rider: { id: string; phone: string };
  driver: { id: string; phone: string; firstName: string; vehicle: string; plate: string; suspendedAt: string | null };
  trail: Point[];
  recordings: { id: string; userId: string; contentType: string; sizeBytes: number; legalHold: boolean; createdAt: string }[];
};
type Live = Pick<Detail, "status" | "agentId" | "driverSuspendedAt" | "trail">;

const OUTCOMES = [
  ["false_alarm", "False alarm"],
  ["warning", "Warning to the driver"],
  ["ban", "Ban the driver"],
  ["police_case", "Police case"],
] as const;

/** One incident: phones to call, the map, live video, recordings, outcome (spec 2.4 steps 5 and 7). */
export default function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const me = useMe();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Detail>(`/admin/sos/${id}`).then(setDetail).catch((e) => setError(errorText(e)));
  }, [id]);

  const refreshLive = useCallback(() => api<Live>(`/admin/sos/${id}/live`).then(setLive).catch(() => {}), [id]);
  // New positions and status changes arrive as they happen; a slow poll covers a dropped connection.
  useSosEvents((e) => {
    if ((e.data.incidentId ?? e.data.id) !== id) return;
    void refreshLive();
    if (e.type !== "sos.location") void api<Detail>(`/admin/sos/${id}`).then(setDetail).catch(() => {});
  });
  useEffect(() => {
    const t = setInterval(refreshLive, 30_000);
    return () => clearInterval(t);
  }, [refreshLive]);

  const now = live ?? detail;
  const pins = useMemo<Pin[]>(() => {
    if (!detail || !now) return [];
    const latest = (uid: string) => now.trail.find((p) => p.userId === uid);
    const r = latest(detail.rider.id);
    const d = latest(detail.driver.id);
    return [
      ...(r ? [{ ...r, color: "#c62828", label: `Rider · ${ago(r.at)}` }] : []),
      ...(d ? [{ ...d, color: "#1565c0", label: `Driver · ${ago(d.at)}` }] : []),
    ];
  }, [detail, now]);
  const riderTrail = useMemo(() => (detail && now ? now.trail.filter((p) => p.userId === detail.rider.id).reverse() : []), [detail, now]);

  async function act(fn: () => Promise<unknown>) {
    setError("");
    try {
      await fn();
      setDetail(await api<Detail>(`/admin/sos/${id}`));
    } catch (e) {
      setError(errorText(e));
    }
  }

  if (!detail || !now) return error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>;
  const mine = now.agentId === me.id;
  return (
    <>
      <h1>
        Incident {id.slice(0, 8)} <span className={`badge ${now.status === "open" ? "red" : now.status === "closed" ? "green" : ""}`}>{now.status}</span>
      </h1>
      {error && <p className="error" role="alert">{error}</p>}
      {now.status === "open" && <button onClick={() => act(() => api(`/admin/sos/${id}/accept`, { method: "POST" }))}>Accept this incident</button>}
      {now.status === "accepted" && !mine && <p className="muted">Another agent is handling this.</p>}

      <div className="grid2" style={{ marginTop: 16 }}>
        <div className="panel">
          <dl>
            <dt>Opened</dt><dd>{new Date(detail.openedAt).toLocaleString()}</dd>
            <dt>Rider phone</dt><dd><a href={`tel:${detail.rider.phone}`}>{detail.rider.phone}</a></dd>
            <dt>Driver</dt><dd>{detail.driver.firstName} · <a href={`tel:${detail.driver.phone}`}>{detail.driver.phone}</a></dd>
            <dt>Car</dt><dd>{detail.driver.vehicle} · {detail.driver.plate}</dd>
            <dt>Driver status</dt>
            {/* Once closed, the driver's current state: a false alarm or warning lifts the automatic suspension. */}
            <dd>{(now.status === "closed" ? detail.driver.suspendedAt : now.driverSuspendedAt) ? <span className="badge red">suspended</span> : "active"}</dd>
            {detail.outcome && (<><dt>Outcome</dt><dd>{detail.outcome}</dd></>)}
          </dl>
          <p className="muted">Police: 15 · Safe City Islamabad: 1715</p>
        </div>
        <LiveMap pins={pins} trail={riderTrail} />
      </div>

      {now.status !== "closed" && <LiveVideo incidentId={id} />}

      <div className="panel">
        <h2 style={{ marginTop: 0 }}>Recordings</h2>
        {detail.recordings.length ? (
          <table>
            <tbody>
              {detail.recordings.map((r) => (
                <tr key={r.id}>
                  <td>{r.userId === detail.rider.id ? "Rider" : "Driver"} · {r.contentType.startsWith("video") ? "video" : "audio"}</td>
                  <td>{new Date(r.createdAt).toLocaleTimeString()}</td>
                  <td>{(r.sizeBytes / 1_048_576).toFixed(1)} MB</td>
                  <td>
                    <button className="secondary" onClick={() => act(async () => {
                      // A 60-second link, audit-logged; opened at once.
                      const { url } = await api<{ url: string }>(`/admin/sos/${id}/recordings/${r.id}/url`);
                      window.open(url, "_blank", "noopener,noreferrer");
                    })}>Play</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted">None uploaded yet.</p>}
      </div>

      {now.status === "accepted" && mine && <CloseForm onClose={(outcome, notes) => act(() => api(`/admin/sos/${id}/close`, { body: { outcome, notes } }))} />}
    </>
  );
}

/** The driver's camera, live (subscribe only). Watching is audit-logged by the API. */
function LiveVideo({ incidentId }: { incidentId: string }) {
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState("");
  const media = useRef<HTMLDivElement>(null);

  useEffect(() => () => void room?.disconnect(), [room]);

  async function watch() {
    setError("");
    try {
      const { url, token } = await api<{ url: string; token: string }>(`/admin/sos/${incidentId}/watch-token`, { method: "POST" });
      const r = new Room();
      r.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        const el = track.attach();
        el.setAttribute("playsinline", "");
        media.current?.appendChild(el);
      });
      r.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => track.detach().forEach((el) => el.remove()));
      await r.connect(url, token);
      setRoom(r);
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <div className="panel">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2 style={{ margin: 0 }}>Driver&apos;s camera (live)</h2>
        {room ? (
          <button className="secondary" onClick={() => { room.disconnect(); setRoom(null); if (media.current) media.current.innerHTML = ""; }}>Stop watching</button>
        ) : (
          <button onClick={watch}>Watch live</button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      <div ref={media} style={{ marginTop: 12 }} />
    </div>
  );
}

function CloseForm({ onClose }: { onClose: (outcome: string, notes: string) => void }) {
  const [outcome, setOutcome] = useState("");
  const [notes, setNotes] = useState("");
  return (
    <form className="panel" onSubmit={(e) => { e.preventDefault(); onClose(outcome, notes); }}>
      <h2 style={{ marginTop: 0 }}>Close the incident</h2>
      <p className="muted">No penalty applies without this review. A ban keeps the driver suspended.</p>
      <label htmlFor="outcome">Outcome</label>
      <select id="outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} required>
        <option value="" disabled>Choose…</option>
        {OUTCOMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <label htmlFor="notes">What happened (at least 5 characters)</label>
      <textarea id="notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} minLength={5} maxLength={2000} required />
      <div style={{ marginTop: 12 }}><button className="danger" type="submit">Close incident</button></div>
    </form>
  );
}
