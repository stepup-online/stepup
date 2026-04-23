import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export async function GET() {
  try {
    const response = await fetch(`${apiBase}/api/v1/ads/active`, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Unable to load active ad.");
    }

    return NextResponse.json(await response.json());
  } catch {
    return NextResponse.json({
      adId: "house-stepup",
      title: "Advertise on StepUp",
      description: "Reach operators, founders, and finance teams across the StepUp workspace.",
      imageUrl: "/assets/stepup-logo-mark.svg",
      linkUrl: "/advertiser/create-ad",
      plan: "HOUSE"
    });
  }
}
