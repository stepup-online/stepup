## 2024-05-24 - Path Traversal in local asset serving
**Vulnerability:** Path traversal possible by passing absolute paths like `/etc/passwd` to `getLocalStoragePath(storageKey)` where `path.resolve` returns the absolute path, escaping the local storage root, and `path.relative` is bypassed.
**Learning:** `path.resolve` with an absolute path as the second argument ignores the first argument. `path.relative` might not catch it depending on the OS or implementation if not strictly checked against `startsWith(root)`.
**Prevention:** Always verify that the final resolved path strictly starts with the intended root directory plus the path separator.
