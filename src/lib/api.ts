"use client";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * JSON calls to the API through this site's /api proxy. The session cookie rides along on its own (HttpOnly);
 * a 401 on a staff screen means the session ended (30 min idle, signed out elsewhere): back to sign-in.
 */
export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: init.body === undefined ? {} : { "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "No connection to the server.");
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.status === 401 && !path.startsWith("/staff/auth/") && !path.startsWith("/track/")) {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload clears all staff data from memory
    window.location.assign("/login");
  }
  if (!res.ok) {
    const m = res.status === 403 && (data as { message?: unknown } | null)?.message === "Forbidden"
      ? "Your role doesn't have access to this."
      : (data as { message?: unknown } | null)?.message;
    throw new ApiError(res.status, Array.isArray(m) ? String(m[0]) : typeof m === "string" ? m : `Error ${res.status}`);
  }
  return data as T;
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

export type StaffRole = "safety" | "ops" | "finance" | "admin";
export type Me = { id: string; role: StaffRole; name: string | null };
