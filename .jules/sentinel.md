## YYYY-MM-DD - [Timing Attack in Webhook Verification]
**Vulnerability:** Found a timing attack vulnerability in verifyRazorpayWebhookSignature where standard string comparison (===) was used for HMAC signatures.
**Learning:** When using timingSafeEqual, Buffer.from() must be used and lengths must be verified before calling the function to prevent Node.js TypeErrors and Denial-of-Service crashes.
**Prevention:** Always use timingSafeEqual with Buffer objects and check lengths first when comparing cryptographic signatures, HMACs, or tokens.
