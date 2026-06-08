// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "StepUpApple",
    platforms: [
        .iOS(.v15),
        .macOS(.v12)
    ],
    products: [
        .executable(name: "StepUpApple", targets: ["StepUpApple"])
    ],
    targets: [
        .executableTarget(
            name: "StepUpApple"
        )
    ]
)
