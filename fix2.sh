#!/bin/bash
cat << 'INNER_EOF' > patch6.patch
--- apps/api/src/modules/checkout/checkout.service.ts
+++ apps/api/src/modules/checkout/checkout.service.ts
@@ -1546,7 +1546,7 @@

       const payload = [paymentLinkId, paymentLinkReferenceId, normalizedStatus, paymentId].join("|");
       const expectedSignature = createHmac("sha256", keySecret).update(payload).digest("hex");
-      const signatureBuffer = Buffer.from(signature);
+      const signatureBuffer = Buffer.from(signature || "");
       const expectedSignatureBuffer = Buffer.from(expectedSignature);
       if (signatureBuffer.length !== expectedSignatureBuffer.length || !timingSafeEqual(signatureBuffer, expectedSignatureBuffer)) {
         throw new Error("Invalid Razorpay payment signature.");
INNER_EOF
patch -p0 < patch6.patch
