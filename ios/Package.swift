// swift-tools-version: 6.0
import PackageDescription

// Al Mauiza's iOS wrapper: a full-screen web view of the app under a native
// Liquid Glass tab bar. Built and signed with xtool (https://xtool.sh); see
// README.md. iOS 26 is required for the glass APIs (.glassEffect, and the
// Liquid Glass material on controls).
let package = Package(
    name: "AlMauiza",
    platforms: [.iOS("26.0")],
    products: [
        .library(name: "AlMauiza", targets: ["AlMauiza"]),
    ],
    targets: [
        .target(name: "AlMauiza"),
    ]
)
