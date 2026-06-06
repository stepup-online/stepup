// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "StepUp",
    platforms: [
        .iOS(.v16),
        .macOS(.v13)
    ],
    products: [
        .library(
            name: "StepUp",
            targets: ["StepUp"]),
    ],
    dependencies: [
    ],
    targets: [
        .target(
            name: "StepUp",
            dependencies: []),
        .testTarget(
            name: "StepUpTests",
            dependencies: ["StepUp"]),
    ]
)
