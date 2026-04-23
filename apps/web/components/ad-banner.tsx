"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

type AdBannerProps = {
  slot: string;
  className?: string;
};

export function AdBanner({ slot, className }: AdBannerProps) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  const enabled = typeof client === "string" && client.startsWith("ca-pub-");

  useEffect(() => {
    if (!enabled) return;
    try {
      window.adsbygoogle = window.adsbygoogle ?? [];
      window.adsbygoogle.push({});
    } catch {
      // Ignore ad blockers and local preview errors.
    }
  }, [enabled, slot]);

  if (!enabled) {
    return (
      <div className={`ad-banner ad-banner-placeholder ${className ?? ""}`.trim()}>
        <span>Ad space</span>
        <strong>Connect AdSense to start monetizing invoice traffic.</strong>
      </div>
    );
  }

  return (
    <div className={`ad-banner ${className ?? ""}`.trim()}>
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
