// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "StepUpAppleApp",
    platforms: [
        .iOS(.v16),
        .macOS(.v13)
    ],
    products: [
        .executable(
            name: "StepUpAppleApp",
            targets: ["StepUpAppleApp"]
        ),
    ],
    targets: [
        .executableTarget(
            name: "StepUpAppleApp",
            dependencies: []
        ),
    ]
)