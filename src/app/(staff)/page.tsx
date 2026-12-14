"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { screensFor, useMe } from "@/components/staff";

/** Lands each role on its first screen. */
export default function Home() {
  const me = useMe();
  const router = useRouter();
  const first = screensFor(me.role)[0];
  useEffect(() => {
    if (first) router.replace(first.href);
  }, [first, router]);
  return <p className="muted">{first ? "Opening…" : "No screens for your role yet."}</p>;
}
