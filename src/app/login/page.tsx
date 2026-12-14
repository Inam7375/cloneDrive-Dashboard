"use client";

import { useState } from "react";
import QRCode from "qrcode";
import { api, errorText } from "@/lib/api";

/** One id per browser, so the API's per-device limits on SMS codes apply to it. */
function deviceId() {
  let id = localStorage.getItem("deviceId");
  if (!id) {
    id = `web-${crypto.randomUUID()}`;
    localStorage.setItem("deviceId", id);
  }
  return id;
}

/**
 * Staff sign-in (spec §6): SMS code, then the authenticator app's code. On the first sign-in after an admin added
 * this person, the SMS code leads to setting up the authenticator instead (QR code, confirm, recovery codes).
 */
export default function LoginPage() {
  const [step, setStep] = useState<"phone" | "sms" | "totp" | "enroll" | "recovery">("phone");
  const [setup, setSetup] = useState<{ ticket: string; secret: string; qr: string } | null>(null);
  const [recovery, setRecovery] = useState<string[]>([]);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (step === "phone") {
        await api("/staff/auth/otp/request", { body: { phone, deviceId: deviceId() } });
        setStep("sms");
      } else if (step === "sms") {
        const res = await api<{ next: "mfa" } | { next: "enroll"; ticket: string; uri: string }>("/staff/auth/sign-in", { body: { phone, deviceId: deviceId(), code } });
        if (res.next === "enroll") {
          // The QR code is drawn here in the browser: the secret never goes to any other site.
          setSetup({ ticket: res.ticket, secret: new URL(res.uri).searchParams.get("secret") ?? "", qr: await QRCode.toDataURL(res.uri, { margin: 1, width: 220 }) });
          setStep("enroll");
        } else setStep("totp");
      } else if (step === "enroll") {
        // Both factors are now shown (SMS code, then the new authenticator's code): the API signs this browser in.
        const res = await api<{ recoveryCodes: string[] }>("/staff/auth/enroll", { body: { ticket: setup!.ticket, code } });
        setSetup(null);
        setRecovery(res.recoveryCodes);
        setStep("recovery");
      } else if (step === "recovery") {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload clears the recovery codes from memory
        window.location.assign("/");
        return;
      } else {
        await api("/staff/auth/mfa", { body: useRecovery ? { recoveryCode: code } : { code } });
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload clears all staff data from memory
        window.location.assign("/"); // lands on the first screen for the role
        return;
      }
      setCode("");
    } catch (err) {
      setError(errorText(err));
      if ((step === "totp" || step === "enroll") && /expired|Start again/.test(errorText(err))) setStep("phone");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center">
      <form className="panel card" onSubmit={submit}>
        <h1>Staff sign-in</h1>
        {step === "phone" && (
          <>
            <label htmlFor="phone">Mobile number</label>
            <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03XX XXXXXXX" autoComplete="tel" required />
          </>
        )}
        {step === "sms" && (
          <>
            <p className="muted">If this number is a staff account, a code was sent by SMS.</p>
            <label htmlFor="code">SMS code</label>
            <input id="code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" required />
          </>
        )}
        {step === "totp" && (
          <>
            <label htmlFor="totp">{useRecovery ? "Recovery code" : "Code from your authenticator app"}</label>
            <input id="totp" value={code} onChange={(e) => setCode(e.target.value)} inputMode={useRecovery ? "text" : "numeric"} autoComplete="one-time-code" required />
            <p>
              <a href="#" onClick={(e) => { e.preventDefault(); setUseRecovery(!useRecovery); setCode(""); }}>
                {useRecovery ? "Use the authenticator app" : "Lost your phone? Use a recovery code"}
              </a>
            </p>
          </>
        )}
        {step === "enroll" && setup && (
          <>
            <p>Set up your authenticator: scan this with Google Authenticator, Microsoft Authenticator or Aegis on your phone.</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL drawn in the browser */}
            <img src={setup.qr} alt="QR code for your authenticator app" width={220} height={220} />
            <p className="muted">Can&apos;t scan? Enter this key: <code style={{ wordBreak: "break-all" }}>{setup.secret.match(/.{1,4}/g)?.join(" ")}</code></p>
            <label htmlFor="enroll-code">Code the app now shows</label>
            <input id="enroll-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" required />
          </>
        )}
        {step === "recovery" && (
          <>
            <p><strong>Authenticator set up.</strong> Save these recovery codes somewhere safe (not on the same phone). Each works once if you lose the phone. They are shown only now.</p>
            <pre style={{ background: "#f3f4f6", padding: 12, borderRadius: 8 }}>{recovery.join("\n")}</pre>
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row" style={{ marginTop: 16 }}>
          <button type="submit" disabled={busy}>{step === "totp" ? "Sign in" : step === "enroll" ? "Confirm" : step === "recovery" ? "I saved them, continue" : "Continue"}</button>
          {step !== "phone" && step !== "recovery" && (
            <button type="button" className="secondary" onClick={() => { setStep("phone"); setCode(""); setError(""); }}>Start again</button>
          )}
        </div>
      </form>
    </div>
  );
}
