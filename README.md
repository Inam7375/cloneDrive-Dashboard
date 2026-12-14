# Web Dashboard

Next.js 16 (TypeScript, App Router). For staff (safety desk, ops, finance, admin) and the public tracking page that family open from a shared-trip or SOS link.

## Run

```
npm install          # also copies MapLibre's tile worker to public/
npm run dev          # http://localhost:3000
npm test             # proxy allowlist (node:test)
npm run build && npm start
```

Settings (environment, server side unless marked):

| Name | What |
|---|---|
| `BACKEND_URL` | The API, on the private network, e.g. `http://backend:3000` |
| `NEXT_PUBLIC_MAP_STYLE_URL` | Map style (Protomaps), same as the app. Public: it's a tile URL |
| `MAP_ORIGINS` | Hosts of the style, tiles and fonts, for the CSP, e.g. `https://tiles.example.pk` |
| `MEDIA_ORIGINS` | R2 host of signed document and recording links, for the CSP |
| `LIVEKIT_ORIGIN` | SOS video server, e.g. `wss://live.example.pk`, for the CSP |

The API needs `DASHBOARD_ORIGIN` set to this site's origin, and `TRUST_PROXY` set to include this server so it sees real client IPs.

## Screens

- `/login`: staff sign-in. SMS code, then the authenticator-app code (or a recovery code). First sign-in after an admin added you: SMS code, scan the QR code (drawn in the browser), confirm with a code, save the recovery codes; then you're in.
- `/sos` (safety, admin): live alert list, pushed the moment an alert opens, is taken or closes (Server-Sent Events from `/api/admin/sos/events`; a 30 s poll covers a dropped connection), highlighted, alarm sound (turn it on once per tab: browsers block sound until a click).
- `/sos/:id`: live positions and status as they arrive; phones to call, car, map with the rider's trail, live driver video (LiveKit, watch only), recordings (60-second links), accept, close with outcome.
- `/drivers` (ops, admin): applications by status. `/drivers/:id`: details with CNIC, documents, approve or reject with a reason the driver sees.
- `/trips` (ops): search by status, phone, dates. `/trips/:id`: people, car, times, map, rating, reports, chat, SOS links, suspend the driver (opening it is audit-logged).
- `/reports` (ops): the "Report a problem" queue; open the trip, close with what was done.
- Suspend or unsuspend a driver (ops): on the trip page and on an approved driver's page, with a reason.
- `/fees` (finance): bills by status or driver phone, with when each blocks the driver (blocked ones in red); waive or extend the block date, with a reason.
- `/payments` (finance): payment notices, mismatches highlighted, by result or bill number.
- `/revenue` (finance): fees per shift day and vehicle with totals, CSV download.
- `/settings` (admin): daily fee tiers and suggested-fare rates, with history. Changes start on a future shift day; upcoming ones can be withdrawn.
- `/staff` (admin): add staff by phone and role (24-hour invite), change roles, reset an authenticator, remove. Your own row is locked.
- `/audit` (admin): the audit log, filtered by staff phone, action, target and dates.
- `/t/:token` (public): what family see. A shared trip shows the car, plate, driver's first name, pickup, drop-off and live position; an SOS link shows the rider's and driver's positions. Refreshes every 10 s; stops when the trip ends or the incident closes.

## Security

- **Staff sign-in** (spec §6): SMS code + TOTP authenticator, on the API's server-side sessions. Signed out after 30 min idle, 12 h at most. The session cookie (`__Host-sid`) is `HttpOnly; Secure; SameSite=Lax`: no script on the page can read it.
- **One origin.** The browser only talks to this site. `src/app/api/[...path]/route.ts` forwards to the API, and only for `staff/auth/*`, `admin/*` and `track/*`. No CORS anywhere.
- **Roles are enforced by the API** on every call (`@Staff(...)`); the nav just hides screens a role can't use. App tokens never work on staff routes, even a staff member's.
- **CSRF**: the API ignores the session cookie on a POST from another origin, and refuses sign-in from one.
- **Headers**: per-request nonce CSP (`src/proxy.ts`, no inline scripts but ours), HSTS, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` (tracking links carry their secret in the URL), Permissions-Policy, COOP.
- **Audit log**: the API logs sign-ins, every incident view, video watch, recording view, application view and decision.
- **Staff accounts**: an admin adds them on `/staff`; the invite lasts 24 hours and only lets that phone's first sign-in set up an authenticator. The first admin is created on the server: `npm run staff -- add <phone> admin` in `Backend/`.

## Deploying

Put a reverse proxy (nginx, a load balancer) in front that terminates TLS and appends the client address to `X-Forwarded-For`; the proxy route forwards the rightmost entry.

## Not built yet

- Nothing planned for the dashboard. Live events run in one backend process; running several needs a shared channel (Redis) first.
