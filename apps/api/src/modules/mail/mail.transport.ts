import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { decryptSecret } from "../../lib/secrets";

const nodemailer = require("nodemailer") as {
  createTransport: (options: Record<string, unknown>) => {
    sendMail: (message: Record<string, unknown>) => Promise<unknown>;
  };
};

const db = prisma as any;

export function applySignatureToMailBodies(input: {
  bodyText?: string | null;
  bodyHtml?: string | null;
  signatureText?: string | null;
}) {
  const bodyText = String(input.bodyText ?? "").trim();
  const bodyHtml = String(input.bodyHtml ?? "").trim();
  const signatureText = String(input.signatureText ?? "").trim();

  if (!signatureText) {
    return {
      text: bodyText,
      html: bodyHtml || undefined
    };
  }

  const signedText = bodyText.includes(signatureText) ? bodyText : [bodyText, signatureText].filter(Boolean).join("\n\n").trim();
  const signatureHtml = `<p>${signatureText.replace(/\n/g, "<br />")}</p>`;
  const signedHtml = bodyHtml
    ? bodyHtml.includes(signatureText)
      ? bodyHtml
      : `${bodyHtml}${signatureHtml}`
    : `<p>${signedText.replace(/\n/g, "<br />")}</p>`;

  return {
    text: signedText,
    html: signedHtml
  };
}

async function markMailDeliveryState(
  messageId: string,
  input: {
    folder?: string;
    sendStatus: string;
    deliveryError?: string | null;
    sentAt?: Date | null;
    failedAt?: Date | null;
    queuedAt?: Date | null;
    scheduledFor?: Date | null;
  }
) {
  return db.mailMessage.update({
    where: { id: messageId },
    data: {
      ...(input.folder !== undefined ? { folder: input.folder } : {}),
      sendStatus: input.sendStatus,
      deliveryError: input.deliveryError ?? null,
      sentAt: input.sentAt ?? undefined,
      failedAt: input.failedAt ?? undefined,
      queuedAt: input.queuedAt ?? undefined,
      scheduledFor: input.scheduledFor ?? undefined
    }
  });
}

function buildTransport(input: {
  host?: string | null;
  port?: number | null;
  username?: string | null;
  password?: string | null;
}) {
  if (!input.host || !input.port) {
    return null;
  }

  return nodemailer.createTransport({
    host: input.host,
    port: input.port,
    secure: input.port === 465,
    auth:
      input.username && input.password
        ? {
            user: input.username,
            pass: input.password
          }
        : undefined
  });
}

export async function sendTransactionalEmailNow(input: {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  from?: string;
}) {
  const transporter = buildTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    username: env.SMTP_USER || null,
    password: env.SMTP_PASS || null
  });

  if (!transporter) {
    return {
      sent: false,
      reason: "SMTP not configured."
    };
  }

  try {
    await transporter.sendMail({
      from: input.from ?? env.SMTP_FROM,
      to: Array.isArray(input.to) ? input.to.join(", ") : input.to,
      subject: input.subject,
      text: input.text,
      html: input.html
    });
  } catch (error) {
    return {
      sent: false,
      reason: error instanceof Error ? error.message : "SMTP delivery failed."
    };
  }

  return {
    sent: true
  };
}

export async function sendMailMessageNow(messageId: string) {
  const message = await db.mailMessage.findFirst({
    where: { id: messageId },
    include: { account: true }
  });

  if (!message) {
    throw new Error("Mail message not found.");
  }

  const account = message.account;

  if (!account?.smtpHost || !account?.smtpPort) {
    await markMailDeliveryState(message.id, {
      sendStatus: "FAILED",
      deliveryError: "SMTP not configured.",
      failedAt: new Date()
    });
    return {
      sent: false,
      reason: "SMTP not configured."
    };
  }

  const transporter = buildTransport({
    host: account.smtpHost,
    port: account.smtpPort,
    username: account.username,
    password: account.passwordEnc ? decryptSecret(account.passwordEnc) : null
  });

  if (!transporter) {
    await markMailDeliveryState(message.id, {
      sendStatus: "FAILED",
      deliveryError: "SMTP not configured.",
      failedAt: new Date()
    });
    return {
      sent: false,
      reason: "SMTP not configured."
    };
  }

  await markMailDeliveryState(message.id, {
    sendStatus: "SENDING",
    deliveryError: null,
    failedAt: null
  });

  try {
    const signedBodies = applySignatureToMailBodies({
      bodyText: message.bodyText,
      bodyHtml: message.bodyHtml,
      signatureText: account.signatureText
    });

    await transporter.sendMail({
      from: message.fromName ? `"${message.fromName}" <${message.fromEmail}>` : message.fromEmail,
      to: Array.isArray(message.toAddresses)
        ? message.toAddresses.map((item: { email: string }) => item.email).join(", ")
        : "",
      cc: Array.isArray(message.ccAddresses)
        ? message.ccAddresses.map((item: { email: string }) => item.email).join(", ")
        : undefined,
      subject: message.subject,
      text: signedBodies.text,
      html: signedBodies.html,
      attachments: Array.isArray(message.attachments)
        ? message.attachments
            .filter((item: any) => item?.name && item?.url)
            .map((item: any) => ({
              filename: item.name,
              path: item.url,
              contentType: item.contentType ?? undefined,
              cid: item.inline ? `${String(item.name).replace(/\s+/g, "-").toLowerCase()}@stepup-mail` : undefined
            }))
        : undefined
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "SMTP delivery failed.";
    await markMailDeliveryState(message.id, {
      sendStatus: "FAILED",
      deliveryError: reason,
      failedAt: new Date()
    });
    throw error;
  }

  await markMailDeliveryState(message.id, {
    folder: "SENT",
    sendStatus: "SENT",
    sentAt: new Date(),
    failedAt: null,
    scheduledFor: null,
    deliveryError: null
  });

  return {
    sent: true,
    messageId: message.id
  };
}
