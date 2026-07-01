#!/bin/bash
cat << 'INNER_EOF' > patch5.patch
--- apps/api/src/modules/invoicing/invoicing.service.ts
+++ apps/api/src/modules/invoicing/invoicing.service.ts
@@ -553,7 +553,7 @@
         .update(payload)
         .digest("hex");

-      const signatureBuffer = Buffer.from(signature);
+      const signatureBuffer = Buffer.from(signature || "");
       const expectedSignatureBuffer = Buffer.from(expectedSignature);
       if (signatureBuffer.length !== expectedSignatureBuffer.length || !timingSafeEqual(signatureBuffer, expectedSignatureBuffer)) {
         throw new Error("Invalid Razorpay payment signature.");
INNER_EOF
patch -p0 < patch5.patch
