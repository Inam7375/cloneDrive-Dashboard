"use client";

import { useEffect, useRef } from "react";

export type SosEvent = { type: string; data: { id?: string; incidentId?: string } & Record<string, unknown> };
const TYPES = ["sos.opened", "sos.location", "sos.accepted", "sos.closed", "sos.stream_lost"];

/**
 * Live SOS events from the API (Server-Sent Events through this site's /api proxy, with the session cookie).
 * The browser reconnects by itself when the server ends the stream every 10 minutes. If the session is gone the
 * stream stops for good; the page's slow polling then hits the 401 and goes to sign-in.
 */
export function useSosEvents(onEvent: (e: SosEvent) => void) {
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  });
  useEffect(() => {
    const source = new EventSource("/api/admin/sos/events");
    const listen = (type: string) => (m: MessageEvent<string>) => handler.current({ type, data: JSON.parse(m.data) });
    const listeners = TYPES.map((type) => [type, listen(type)] as const);
    listeners.forEach(([type, fn]) => source.addEventListener(type, fn));
    return () => source.close();
  }, []);
}
