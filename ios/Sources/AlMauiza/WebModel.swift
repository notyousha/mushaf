import SwiftUI
import WebKit

/// Owns the one web view, speaks the bridge, and holds the state the native
/// chrome renders: which tab is active and what is playing.
///
/// The bridge is the one in src/native/shell.ts. The web side is told a native
/// shell is present by `window.MushafNative`, then pushes `{kind, payload}`
/// JSON over the `mushaf` message handler. Navigation the other way (a tap on
/// the native bar) is driven by setting `location.hash` on the web view.
@MainActor
final class WebModel: NSObject, ObservableObject {
    /// Point this at the build that serves the v2 app. The preview carries it
    /// today; change to the production app (https://notyousha.github.io/mushaf/#/2)
    /// once v2 ships to master.
    static let startURL = URL(string: "https://notyousha.github.io/mushaf-preview/#/2")!

    @Published var selection: AppTab = .home
    @Published var now: NowPlaying?
    /// The web app owns the whole screen (the Mushaf, the player), so the bar sinks away.
    @Published var chromeHidden = false

    let webView: WKWebView
    /// Set while applying a tab the web side reported, so echoing it back as a
    /// navigation does not fight the web app's own routing.
    private var applyingFromWeb = false

    override init() {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        // Recite opens the microphone from a tap; do not demand a second gesture.
        config.mediaTypesRequiringUserActionForPlayback = []

        let controller = WKUserContentController()
        // Declare the native shell before the app boots, so the web dock stands
        // down from the first frame. insetBottom clears the floating chrome.
        let boot = "window.MushafNative = { ready: true, insetBottom: 150 };"
        controller.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController = controller

        webView = WKWebView(frame: .zero, configuration: config)
        super.init()

        controller.add(self, name: "mushaf")
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.isOpaque = false
        webView.load(URLRequest(url: Self.startURL))
    }

    /// A tap on the native dock.
    func select(_ tab: AppTab) {
        selection = tab
        guard !applyingFromWeb else { return }
        navigate(tab.hash)
    }

    /// The now-playing bar opens the full player, where the controls live.
    func openPlayer() { navigate("#/2/player") }

    private func navigate(_ hash: String) {
        let safe = hash.replacingOccurrences(of: "'", with: "")
        webView.evaluateJavaScript("location.hash = '\(safe)'")
    }
}

extension WebModel: WKScriptMessageHandler {
    // WebKit's delegates are main-actor in the iOS 26 SDK, so no hop is needed.
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? String else { return }
        handle(body)
    }

    private func handle(_ body: String) {
        guard let data = body.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let kind = obj["kind"] as? String else { return }
        switch kind {
        case "tab":
            if let name = obj["payload"] as? String, let tab = AppTab(rawValue: name) {
                applyingFromWeb = true
                selection = tab
                applyingFromWeb = false
            }
        case "nowPlaying":
            if let p = obj["payload"] as? [String: Any] {
                now = NowPlaying(
                    surah: p["surah"] as? Int ?? 0,
                    title: p["title"] as? String ?? "",
                    reciter: p["reciter"] as? String ?? "",
                    playing: p["playing"] as? Bool ?? false,
                    progress: p["progress"] as? Double ?? 0
                )
            } else {
                now = nil
            }
        case "chrome":
            chromeHidden = obj["payload"] as? Bool ?? false
        case "haptic":
            play(obj["payload"] as? String ?? "")
        default:
            break
        }
    }

    /// The Taptic Engine patterns behind the web side's haptic() kinds.
    private func play(_ kind: String) {
        switch kind {
        case "selection": UISelectionFeedbackGenerator().selectionChanged()
        case "light": UIImpactFeedbackGenerator(style: .light).impactOccurred()
        case "medium": UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
        case "warning": UINotificationFeedbackGenerator().notificationOccurred(.warning)
        case "error": UINotificationFeedbackGenerator().notificationOccurred(.error)
        default: break
        }
    }
}

extension WebModel: WKNavigationDelegate {
    // Keep every navigation inside the web view; nothing opens Safari.
}

extension WebModel: WKUIDelegate {
    /// Grant the microphone to Recite without a second system prompt beyond the
    /// one the OS shows once. Info.plist must carry NSMicrophoneUsageDescription.
    func webView(
        _ webView: WKWebView,
        requestMediaCapturePermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo,
        type: WKMediaCaptureType,
        decisionHandler: @escaping @MainActor @Sendable (WKPermissionDecision) -> Void
    ) {
        decisionHandler(.grant)
    }
}
