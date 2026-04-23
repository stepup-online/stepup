"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

type Sponsor = {
  id: string;
  name: string;
  tagline: string;
  href: string;
  logo: string;
};

async function trackSponsor(event: "impression" | "click", sponsorId: string) {
  await fetch("/api/ads/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, sponsorId })
  }).catch(() => undefined);
}

export function SponsorBanner() {
  const [sponsor, setSponsor] = useState<Sponsor | null>(null);

  useEffect(() => {
    let active = true;

    fetch("/api/ads/active")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load sponsor.");
        return response.json() as Promise<Sponsor>;
      })
      .then((data) => {
        if (!active) return;
        setSponsor(data);
        void trackSponsor("impression", data.id);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  if (!sponsor) {
    return (
      <section className="sponsor-banner sponsor-banner-placeholder">
        <span className="chip">Sponsored</span>
        <strong>Premium sponsor slot available</strong>
        <p>Sell this placement to high-intent businesses for featured visibility above the fold.</p>
      </section>
    );
  }

  return (
    <a
      className="sponsor-banner"
      href={sponsor.href}
      onClick={() => void trackSponsor("click", sponsor.id)}
      rel="noreferrer"
      target="_blank"
    >
      <span className="chip">Sponsored</span>
      <div className="sponsor-banner-body">
        <div className="sponsor-logo-wrap">
          <Image src={sponsor.logo} alt={sponsor.name} width={72} height={72} />
        </div>
        <div>
          <strong>{sponsor.name}</strong>
          <p>{sponsor.tagline}</p>
        </div>
      </div>
    </a>
  );
}
