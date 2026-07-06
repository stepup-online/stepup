# StepUp iOS App

This is a functional scaffolding of the StepUp iOS wrapper application. It utilizes a `WKWebView` to render the main StepUp platform. This provides a pragmatic, hybrid approach to deploy StepUp rapidly onto Apple devices while providing native iOS integrations in the future.

## Prerequisites

- Xcode 15 or later.

## Building and Running

1. Open `apps/ios/StepUp/StepUp.xcodeproj` in Xcode.
2. Select an iOS Simulator or connected iOS device as the target.
3. Click the Run button (Play icon) or press `Cmd + R` to build and run the application.

## Native Integration

Currently, the application acts as a thin wrapper around the StepUp web application. Further native modules can be integrated directly within the `StepUpApp` scope via standard Swift libraries and Bridging headers as needed.
