import { NextResponse, type NextRequest } from "next/server";
import { LIVEKIT_ORIGIN, MAP_ORIGINS, MEDIA_ORIGINS } from "./config";

/**
 * A fresh nonce per page view, so only our own scripts run (spec §6: strict security headers). Every page is
 * rendered per request (the root layout reads the nonce), which the dashboard needs anyway: nothing is public
 * or cacheable except the tracking page, and that one is live data too.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // MapLibre sets element styles from script (allowed); 'unsafe-inline' only for the style attributes React writes.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${MAP_ORIGINS} ${MEDIA_ORIGINS}`,
    `media-src 'self' blob: ${MEDIA_ORIGINS}`,
    `connect-src 'self' ${MAP_ORIGINS} ${LIVEKIT_ORIGIN}`,
    "worker-src 'self' blob:", // MapLibre's tile worker
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ]
    .join("; ")
    .replace(/\s{2,}/g, " ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Pages only: the API proxy and static files don't render HTML.
  matcher: [{ source: "/((?!api|_next/static|_next/image|favicon.ico).*)" }],
};
