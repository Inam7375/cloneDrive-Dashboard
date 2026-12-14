/**
 * Server-side settings (never sent to the browser).
 * BACKEND_URL: the NestJS API, reached over the private network, e.g. http://backend:3000.
 */
export const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:3000";

/**
 * Hosts the browser may load from, for the Content-Security-Policy. Space-separated origins.
 * MAP_ORIGINS: the map style, tiles and fonts (Protomaps). MEDIA_ORIGINS: signed document and recording links (R2).
 * LIVEKIT_ORIGIN: the SOS video server (wss://…).
 */
export const MAP_ORIGINS = process.env.MAP_ORIGINS ?? "";
export const MEDIA_ORIGINS = process.env.MEDIA_ORIGINS ?? "";
export const LIVEKIT_ORIGIN = process.env.LIVEKIT_ORIGIN ?? "";
