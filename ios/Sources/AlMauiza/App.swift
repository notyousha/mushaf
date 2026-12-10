import SwiftUI

/// The iOS wrapper for Al Mauiza. The whole app runs in the web view; this
/// shell exists only to give the dock and the now-playing bar real Liquid
/// Glass, which no web view can draw (see src/native/shell.ts in the web repo).
@main
struct AlMauizaApp: App {
    var body: some Scene {
        WindowGroup {
            RootView()
        }
    }
}
