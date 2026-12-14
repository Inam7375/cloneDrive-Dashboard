"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { LngLatBounds, Map as MapLibre, Marker, setWorkerUrl } from "maplibre-gl";
import { useEffect, useRef } from "react";

export type Pin = { lat: number; lng: number; color: string; label: string };

/** Same Protomaps style as the app. Public on purpose: it's a URL of map tiles, no secret. */
const STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "";
const ISLAMABAD: [number, number] = [73.05, 33.68];
// The bundler can't resolve MapLibre's tile worker; `npm install` copies it to public/ (see postinstall).
setWorkerUrl("/maplibre-gl-worker.mjs");

/** Pins (and an optional line through `trail`), refit whenever they move. */
export function LiveMap({ pins, trail = [] }: { pins: Pin[]; trail?: { lat: number; lng: number }[] }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const markers = useRef<Marker[]>([]);

  useEffect(() => {
    if (!box.current || !STYLE_URL) return;
    const m = new MapLibre({ container: box.current, style: STYLE_URL, center: ISLAMABAD, zoom: 11 });
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    markers.current.forEach((mk) => mk.remove());
    markers.current = pins.map((p) => {
      const el = document.createElement("div");
      el.title = p.label;
      el.style.cssText = `width:18px;height:18px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 3px #0008;background:${p.color}`;
      return new Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m);
    });

    const line = { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: trail.map((t) => [t.lng, t.lat]) } };
    const draw = () => {
      const src = m.getSource("trail") as { setData?: (d: unknown) => void } | undefined;
      if (src?.setData) src.setData(line);
      else if (trail.length > 1) {
        m.addSource("trail", { type: "geojson", data: line });
        m.addLayer({ id: "trail", type: "line", source: "trail", paint: { "line-color": "#c62828", "line-width": 3, "line-opacity": 0.6 } });
      }
    };
    if (m.isStyleLoaded()) draw();
    else m.once("load", draw);

    const all = [...pins, ...trail];
    if (all.length) {
      const b = new LngLatBounds();
      all.forEach((p) => b.extend([p.lng, p.lat]));
      m.fitBounds(b, { padding: 60, maxZoom: 16, duration: 0 });
    }
  }, [pins, trail]);

  if (!STYLE_URL) return <div className="map center muted">Map not configured (NEXT_PUBLIC_MAP_STYLE_URL).</div>;
  return <div ref={box} className="map" />;
}

/** "2 min ago" for a position timestamp. */
export function ago(iso: string) {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 60 ? `${s} s ago` : s < 3600 ? `${Math.floor(s / 60)} min ago` : new Date(iso).toLocaleString();
}
