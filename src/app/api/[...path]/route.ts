import type { NextRequest } from "next/server";
import { BACKEND_URL } from "@/config";
import { isForwardable } from "@/lib/proxy-paths";

/**
 * The browser talks only to this origin; this forwards to the API. The session cookie is HttpOnly and set by the
 * API, so no script on the page can read it. Only dashboard paths pass (see isForwardable).
 */
const FORWARD_REQUEST = ["cookie", "content-type", "origin", "accept", "user-agent"];
const FORWARD_RESPONSE = ["content-type", "cache-control", "retry-after"];

async function forward(request: NextRequest, ctx: RouteContext<"/api/[...path]">) {
  const path = (await ctx.params).path.join("/");
  if (!isForwardable(path)) return Response.json({ message: "Not found" }, { status: 404 });

  const headers = new Headers();
  for (const name of FORWARD_REQUEST) {
    const v = request.headers.get(name);
    if (v) headers.set(name, v);
  }
  // The client IP for the API's rate limits and audit log (the API trusts this hop via TRUST_PROXY). The rightmost
  // entry is the one our reverse proxy appended; anything left of it came from the client and can be faked.
  const ip = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (ip) headers.set("x-forwarded-for", ip);

  const hasBody = !["GET", "HEAD"].includes(request.method);
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}/${path}${request.nextUrl.search}`, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return Response.json({ message: "The server is not responding." }, { status: 502 });
  }

  const out = new Headers();
  for (const name of FORWARD_RESPONSE) {
    const v = res.headers.get(name);
    if (v) out.set(name, v);
  }
  for (const c of res.headers.getSetCookie()) out.append("set-cookie", c);
  out.set("cache-control", "no-store, no-transform"); // no-transform: compression would hold back live event streams
  return new Response(res.body, { status: res.status, headers: out });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const DELETE = forward;
