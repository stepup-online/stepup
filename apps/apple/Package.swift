// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "StepUp",
    platforms: [
        .macOS(.v13),
        .iOS(.v16)
    ],
    products: [
        .executable(
            name: "StepUp",
            targets: ["StepUp"]
        ),
    ],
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
