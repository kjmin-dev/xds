// swift-tools-version: 6.0

import PackageDescription

let package = Package(
    name: "AcmeUI",
    platforms: [
        .iOS(.v17)
    ],
    products: [
        .library(
            name: "AcmeUI",
            targets: ["AcmeUI"]
        ),
        .library(
            name: "AcmeUIPreview",
            targets: ["AcmeUIPreview"]
        ),
    ],
    targets: [
        .target(
            name: "AcmeUI",
            path: "Sources/AcmeUI"
        ),
        .target(
            name: "AcmeUIPreview",
            dependencies: ["AcmeUI"],
            path: "Sources/AcmeUIPreview"
        ),
        .testTarget(
            name: "AcmeUITests",
            dependencies: ["AcmeUI", "AcmeUIPreview"],
            path: "Tests/AcmeUITests"
        ),
        .testTarget(
            name: "AcmeUIRenderTests",
            dependencies: ["AcmeUI", "AcmeUIPreview"],
            path: "Tests/AcmeUIRenderTests"
        ),
    ]
)
