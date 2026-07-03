# StepUp iOS App Shell

This directory contains the foundational scaffolding for the StepUp iOS native application.
Like the Android version, this is initially intended to serve as a WebView wrapper around the existing Next.js web applications to provide native-like experiences on Apple devices, with progressive enhancement for native entry points.

## Scaffolding Provided
- `StepUp/ContentView.swift`: A basic `WKWebView` wrapper for the primary web surface.
- `StepUp/StepUpApp.swift`: The main application entry point.

## Future Work
- Expand native routing and flavors.
- Add deep linking support.
- Setup Xcode project (`.xcodeproj`) and workspace configs.
