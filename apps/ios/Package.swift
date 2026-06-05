// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "StepUp",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "StepUp",
            targets: ["StepUp"]),
    ],
    targets: [
        .target(
            name: "StepUp",
            dependencies: []),
    ]
)
