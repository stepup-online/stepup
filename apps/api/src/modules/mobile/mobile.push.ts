import { prisma } from "../../lib/prisma";

export interface PushMessage {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export const pushAdapter = {
  async sendToDevice(pushToken: string, message: PushMessage, platform: string) {
    if (platform === "ANDROID") {
      // FCM logic mockup
      console.log(`Sending FCM push to ${pushToken}:`, message);
      return true;
    } else if (platform === "IOS") {
      // APNS logic mockup
      console.log(`Sending APNS push to ${pushToken}:`, message);
      return true;
    }
    return false;
  },

  async broadcastToUser(userId: string, tenantId: string, message: PushMessage) {
    const devices = await prisma.mobileDevice.findMany({
      where: {
        userId,
        tenantId,
        status: "ACTIVE",
        pushToken: { not: null }
      }
    });

    let successCount = 0;
    for (const device of devices) {
      if (device.pushToken) {
        const ok = await this.sendToDevice(device.pushToken, message, device.platform);
        if (ok) successCount++;
      }
    }
    return { attempted: devices.length, delivered: successCount };
  }
};
