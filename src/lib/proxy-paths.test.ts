import { test } from "node:test";
import assert from "node:assert/strict";
import { isForwardable } from "./proxy-paths.ts";

test("forwards only dashboard paths", () => {
  for (const ok of ["staff/auth/otp/request", "staff/auth/sign-in", "staff/auth/enroll", "staff/auth/mfa", "staff/auth/sign-out", "staff/auth/me", "admin/sos", "admin/sos/abc-1/live", "admin/driver-applications/x/approve", "track/demoTokenForTheFamilyTrackingPage0123"]) {
    assert.ok(isForwardable(ok), ok);
  }
  for (const bad of ["rides/current", "auth/otp/verify", "trips/1/share", "admin/../rides", "admin/sos/../../auth", "track/short", "staff/auth/../../rides", "staff/auth/otp/verify", "admin//sos", "webhooks/payments", ""]) {
    assert.ok(!isForwardable(bad), bad);
  }
});
