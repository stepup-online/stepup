// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "StepUpApp",
    platforms: [
        .iOS(.v16),
        .macOS(.v13)
    ],
    products: [
        .library(
            name: "StepUpApp",
            targets: ["StepUpApp"]),
    ],
    dependencies: [],
    targets: [
        .target(
            name: "StepUpApp",
            dependencies: []),
    ]
)