import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  headerSignature: string | undefined,
  secret: string,
) {
  if (!headerSignature || !secret) {
    return false;
  }

  const expectedSignature = createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const providedSignatureBuffer = Buffer.from(headerSignature?.trim() || "");
  const expectedSignatureBuffer = Buffer.from(expectedSignature);

  if (providedSignatureBuffer.length !== expectedSignatureBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedSignatureBuffer, expectedSignatureBuffer);
}

export function extractRazorpaySettlementContext(payload: any) {
  const paymentLink =
    payload?.payload?.payment_link?.entity ??
    payload?.payload?.payment_link ??
    null;
  const payment =
    payload?.payload?.payment?.entity ?? payload?.payload?.payment ?? null;

  return {
    event: String(payload?.event ?? "").trim(),
    paymentLinkId: String(paymentLink?.id ?? "").trim(),
    paymentLinkReferenceId: String(
      paymentLink?.reference_id ?? paymentLink?.referenceId ?? "",
    ).trim(),
    paymentLinkStatus: String(paymentLink?.status ?? "")
      .trim()
      .toUpperCase(),
    paymentId: String(payment?.id ?? "").trim(),
    payerName: String(
      paymentLink?.customer?.name ?? payment?.contact ?? payment?.email ?? "",
    ).trim(),
    payerEmail: String(
      payment?.email ?? paymentLink?.customer?.email ?? "",
    ).trim(),
    amount: Number(payment?.amount ?? paymentLink?.amount_paid ?? 0) / 100,
  };
}

export function buildRazorpayIdempotencyKey(payload: any) {
  const context = extractRazorpaySettlementContext(payload);
  const event = context.event || "razorpay.event";

  if (context.paymentId) {
    return `${event}:${context.paymentId}`;
  }

  if (context.paymentLinkId) {
    return `${event}:${context.paymentLinkId}`;
  }

  return `${event}:${JSON.stringify(payload)}`;
}
