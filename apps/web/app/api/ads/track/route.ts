import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { event?: string; sponsorId?: string; source?: string }
    | null;

  if (!body?.sponsorId) {
    return NextResponse.json({ message: "Missing sponsorId." }, { status: 400 });
  }

  const event = body.event === "click" ? "click" : "impression";
  const response = await fetch(`${apiBase}/api/v1/ads/${body.sponsorId}/${event}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      source: body.source
    })
  });

  const payload = await response.json().catch(() => ({}));
  return NextResponse.json(payload, { status: response.status });
}
