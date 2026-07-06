# StepUp iOS App

This is a functional hybrid app wrapper for the StepUp platform, using `WKWebView` to deliver the web application as a native mobile experience on Apple platforms.

## Architecture
- Swift and SwiftUI are used for the outer shell.
- The core interaction takes place within `WKWebView`.
- App Transport Security (ATS) is enforced, and arbitrary loads are not allowed. It securely connects to the StepUp web endpoints.

## Development
Open `StepUp.xcodeproj` in Xcode to build and run the application.
