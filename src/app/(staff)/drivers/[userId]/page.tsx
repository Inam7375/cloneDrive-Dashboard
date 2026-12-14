"use client";

import { use, useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { SuspendPanel } from "@/components/suspend";

type Doc = { type: string; contentType: string; sizeBytes: number; uploadedAt: string; url: string };
type Application = {
  userId: string;
  status: "draft" | "submitted" | "approved" | "rejected";
  fullName: string;
  gender: string;
  cnic: string;
  licenseNumber: string;
  vehicleType: string;
  vehiclePlate: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleColor: string;
  vehicleYear: number;
  recordingConsentAt: string | null;
  submittedAt: string | null;
  rejectionReason: string | null;
  suspendedAt: string | null;
  suspendedReason: string | null;
  fakeGpsLast30Days: { count: number; lastAt: string | null };
  documents: Doc[];
};

const DOC_LABELS: Record<string, string> = {
  cnic_front: "CNIC front",
  cnic_back: "CNIC back",
  selfie: "Selfie (shown to riders)",
  driving_license: "Driving licence",
  vehicle_registration: "Vehicle registration",
  vehicle_photo: "Vehicle photo",
  police_certificate: "Police certificate",
};

/**
 * One application: details with the CNIC in clear, the documents, approve or reject. Opening this page is
 * audit-logged by the API. Document links are signed for 60 s: reload the page to see them again.
 */
export default function Review({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  const [app, setApp] = useState<Application | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Application>(`/admin/driver-applications/${userId}`).then(setApp).catch((e) => setError(errorText(e)));
  }, [userId]);

  async function decide(action: "approve" | "reject") {
    if (action === "approve" && !confirm(`Approve ${app?.fullName}? They can start taking rides at once.`)) return;
    setBusy(true);
    setError("");
    try {
      await api(`/admin/driver-applications/${userId}/${action}`, { body: action === "reject" ? { reason } : {} });
      setApp(await api<Application>(`/admin/driver-applications/${userId}`));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (!app) return error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>;
  return (
    <>
      <h1>
        {app.fullName} <span className={`badge ${app.status === "approved" ? "green" : app.status === "rejected" ? "red" : ""}`}>{app.status}</span>
      </h1>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="grid2">
        <div className="panel">
          <dl>
            <dt>CNIC</dt><dd>{app.cnic}</dd>
            <dt>Gender</dt><dd>{app.gender}</dd>
            <dt>Licence no.</dt><dd>{app.licenseNumber}</dd>
            <dt>Vehicle</dt><dd>{app.vehicleType}: {app.vehicleColor} {app.vehicleMake} {app.vehicleModel} ({app.vehicleYear})</dd>
            <dt>Plate</dt><dd>{app.vehiclePlate}</dd>
            <dt>Recording consent</dt><dd>{app.recordingConsentAt ? new Date(app.recordingConsentAt).toLocaleString() : "not given"}</dd>
            <dt>Submitted</dt><dd>{app.submittedAt ? new Date(app.submittedAt).toLocaleString() : "—"}</dd>
            <dt>Fake GPS (30 days)</dt>
            <dd>{app.fakeGpsLast30Days.count ? <span className="badge red">{app.fakeGpsLast30Days.count} times</span> : "none"}</dd>
            {app.suspendedAt && (<><dt>Suspended</dt><dd>{app.suspendedReason ?? ""} ({new Date(app.suspendedAt).toLocaleString()})</dd></>)}
            {app.rejectionReason && (<><dt>Rejected because</dt><dd>{app.rejectionReason}</dd></>)}
          </dl>
        </div>
        {app.status === "submitted" ? (
          <div className="panel">
            <h2 style={{ marginTop: 0 }}>Decision</h2>
            <p className="muted">Check the selfie matches the CNIC photo, and the plate matches the registration.</p>
            <button disabled={busy} onClick={() => decide("approve")}>Approve</button>
            <label htmlFor="reason">Or reject, telling the driver what to fix (they see this)</label>
            <textarea id="reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
            <div style={{ marginTop: 8 }}>
              <button className="danger" disabled={busy || reason.trim().length < 5} onClick={() => decide("reject")}>Reject</button>
            </div>
          </div>
        ) : <div className="panel muted">Only a submitted application can be approved or rejected.</div>}
      </div>
      {app.status === "approved" && (
        <SuspendPanel
          driverId={app.userId}
          suspendedAt={app.suspendedAt}
          suspendedReason={app.suspendedReason}
          onChange={() => api<Application>(`/admin/driver-applications/${userId}`).then(setApp)}
        />
      )}
      <h2>Documents</h2>
      <div className="docs">
        {app.documents.map((d) => (
          <div key={d.type} className="panel">
            <strong>{DOC_LABELS[d.type] ?? d.type}</strong>
            {d.contentType.startsWith("image/") ? (
              <a href={d.url} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- a 60-second signed link, not an optimisable asset */}
                <img src={d.url} alt={DOC_LABELS[d.type] ?? d.type} referrerPolicy="no-referrer" />
              </a>
            ) : (
              <p><a href={d.url} target="_blank" rel="noopener noreferrer">Open PDF</a></p>
            )}
          </div>
        ))}
        {app.documents.length === 0 && <p className="muted">No documents uploaded.</p>}
      </div>
    </>
  );
}
