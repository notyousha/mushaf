import SwiftUI
import UserNotifications

/// The iOS wrapper for Al Mauiza. The whole app runs in the web view; this
/// shell exists only to give the dock and the now-playing bar real Liquid
/// Glass, which no web view can draw (see src/native/shell.ts in the web repo).
@main
struct AlMauizaApp: App {
    @UIApplicationDelegateAdaptor private var turning: Turning

    var body: some Scene {
        WindowGroup {
            RootView()
        }
    }
}

/// Which ways the app may be held: an iPad and an iPhone Duo held open every way, any other phone upright.
/// Info.plist says upright alone, so an ordinary iPhone never opens on its side.
final class Turning: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    /// The daily reminder was tapped: to the place it speaks of.
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        await WebModel.go(.continue)
    }

    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        if UIDevice.current.userInterfaceIdiom == .pad { return .all }
        // Only the Duo's inner display is regular both ways; no other iPhone is, however it is held.
        guard let t = window?.traitCollection, t.horizontalSizeClass == .regular, t.verticalSizeClass == .regular else { return .portrait }
        return .all
    }
}
