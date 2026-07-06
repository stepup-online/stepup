## 2025-03-09 - Cross-Platform Scaffolding
**Vulnerability:** Incomplete native implementations leaving non-functional scaffolds.
**Learning:** It is crucial to verify that native scaffolds like `Info.plist` are fully functional and do not reference files that don't exist, which causes runtime crashes.
**Prevention:** Check for missing storyboard references and strip them out if we're not providing the `.storyboard` files.
