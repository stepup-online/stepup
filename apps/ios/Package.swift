// swift-tools-version:5.5
import PackageDescription

let package = Package(
    name: "StepUpApp",
    platforms: [
        .iOS(.v15)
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
            dependencies: [],
            path: ".",
            exclude: ["README.md"]
        )
    ]
)
