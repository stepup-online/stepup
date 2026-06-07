// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "StepUp",
    platforms: [
        .iOS(.v16),
        .macOS(.v13)
    ],
    products: [
        .executable(
            name: "StepUpApp",
            targets: ["StepUp"]
        ),
    ],
    dependencies: [],
    targets: [
        .executableTarget(
            name: "StepUp",
            dependencies: []
        ),
        .testTarget(
            name: "StepUpTests",
            dependencies: ["StepUp"]
        ),
    ]
)
