// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "StepUpApp",
    platforms: [
        .iOS(.v15),
        .macOS(.v12)
    ],
    products: [
        .executable(
            name: "StepUpApp",
            targets: ["StepUpApp"]),
    ],
    targets: [
        .executableTarget(
            name: "StepUpApp",
            dependencies: []),
        .testTarget(
            name: "StepUpAppTests",
            dependencies: ["StepUpApp"]),
    ]
)
