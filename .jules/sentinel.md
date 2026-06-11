## 2024-06-11 - [Timing Attacks on TOTP Verification]
**Vulnerability:** Simple string equality (`===`) used for comparing user input TOTP codes with generated codes.
**Learning:** The simple string equality comparison bails out early on mismatched characters, which can be exploited by an attacker using timing attacks to slowly deduce the valid string character by character.
**Prevention:** Always use constant-time comparison methods, such as `node:crypto`'s `timingSafeEqual`, to verify secret codes, passwords, tokens, or signatures. Ensure to verify string or buffer length before running `timingSafeEqual` as `timingSafeEqual` only works for buffers of the same length.
