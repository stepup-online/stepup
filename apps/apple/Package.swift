// swift-tools-version:5.5
import PackageDescription

let package = Package(
    name: "StepUp",
    platforms: [
        .iOS(.v15),
        .macOS(.v12)
    ],
    products: [
        .executable(name: "StepUpApp", targets: ["StepUpApp"])
    ],
    dependencies: [],
    targets: [
        .executableTarget(
            name: "StepUpApp",
            dependencies: [],
            path: "StepUp"
        )
    ]
)
