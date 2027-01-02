import Network
import SafariServices
import SwiftUI
import WebKit
import WidgetKit

/// Owns the one web view, speaks the bridge, and holds the state the native
/// chrome renders: which tab is active and what is playing.
///
/// The bridge is the one in src/native/shell.ts. The web side is told a native
/// shell is present by `window.MushafNative`, then pushes `{kind, payload}`
/// JSON over the `mushaf` message handler. Navigation the other way (a tap on
/// the native bar) is driven by setting `location.hash` on the web view.
@MainActor
final class WebModel: NSObject, ObservableObject {
    /// The live app. What a tester kept under the preview is copied across by the page itself (src/storage/fromPreview.ts).
    static let startURL = URL(string: "https://notyousha.github.io/mushaf/#/2")!

    /// The app's own copy is showing, for want of internet (OwnCopy.swift).
    private var ownCopy = false
    /// It was given to the page and is not there yet: it is not tried twice.
    private var opening = false
    /// A screen asked for before there was a page to show it.
    private var wanted: String?
    private let line = NWPathMonitor()
    /// What every page of the site is given before it begins.
    private let scripts: [WKUserScript]

    @Published var selection: AppTab = .home
    @Published var now: NowPlaying?
    /// The web app owns the whole screen (the Mushaf, the player), so the bar sinks away.
    /// Until the web app says otherwise, too: the bar must not stand over the opening.
    @Published var chromeHidden = true
    /// A sheet of the web app is up: the tab bar would lie over it.
    @Published var covered = false
    /// A note the web app asks to have shown in Apple's own sheet.
    @Published var note: Note?
    /// Settings the web app asks to have shown in Apple's own sheet.
    @Published var choices: Choices?
    /// Where the now-playing bar stands, in the window: the reader's play button grows out of it.
    var nowFrame: CGRect?
    /// The page moved: the tab bar may be drawing in, or out again.
    var scrolled: () -> Void = {}
    /// The tab bar is asked away: heard at once, or the reader's bars, told in the same breath, came before it had made way.
    var barLeaves: () -> Void = {}
    /// Scrolled down under a recitation: the tab bar draws in to one button, with the recitation beside it.
    @Published var tight = false
    /// The reader's own choice; none is the phone's.
    @Published var look: ColorScheme?
    @Published var arabic = false
    /// The very first opening found no internet: nothing is kept on the phone yet to show.
    @Published var unreachable = false

    let webView: WKWebView
    /// The web app's own bars, switches and sliders, in Apple's glass.
    let islands: IslandLayer
    /// Apple's online listener, for the welcome only.
    private let ear = Ear()
    /// Kept, and got ready again after each: a new one wakes the Taptic Engine first, and the tick came late under a moving finger.
    private let ticks = UISelectionFeedbackGenerator()
    private let taps = UIImpactFeedbackGenerator(style: .light)
    private let knocks = UIImpactFeedbackGenerator(style: .medium)
    private let notes = UINotificationFeedbackGenerator()
    /// Set while applying a tab the web side reported, so echoing it back as a
    /// navigation does not fight the web app's own routing.
    private var applyingFromWeb = false

    override init() {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        // Recite opens the microphone from a tap; do not demand a second gesture.
        config.mediaTypesRequiringUserActionForPlayback = []
        // Only a view bound to its own site (WKAppBoundDomains) may keep the app on the phone to open without internet.
        #if DEBUG
        config.limitsNavigationsToAppBoundDomains = ProcessInfo.processInfo.environment["START_URL"] == nil || ProcessInfo.processInfo.environment["BOUND"] == "1"
        #else
        config.limitsNavigationsToAppBoundDomains = true
        #endif

        let controller = WKUserContentController()
        // Declare the native shell before the app boots, so the web dock stands
        // down from the first frame. insetBottom clears the floating chrome.
        let boot = "window.MushafNative = { ready: true, glass: true, slides: true, sheets: true, choices: true, lens: true, ear: true, hold: true, remind: true, insetBottom: 160 };"
        controller.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // A link to another site is handed over before the web view sets out for it. Once it had, even though it was turned
        // back, the view no longer counted as on its own site, and iOS kept every word of the shell from the page: the tabs
        // moved and the page stood still.
        let leave = """
        addEventListener('click', (e) => {
          const a = e.target.closest && e.target.closest('a[href]')
          if (!a || (a.protocol !== 'mailto:' && (!/^https?:$/.test(a.protocol) || (a.host === location.host && (!a.pathname.endsWith('.html') || a.pathname === location.pathname))))) return
          e.preventDefault()
          webkit.messageHandlers.mushaf.postMessage(JSON.stringify({ kind: 'leave', payload: a.href }))
        }, true)
        """
        #if DEBUG
        let old = ProcessInfo.processInfo.environment["LINK_OLD"] == "1"
        #else
        let old = false
        #endif
        if !old { controller.addUserScript(WKUserScript(source: leave, injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
        // A copy, one by one: the list itself is WebKit's own, and empties when its scripts are taken away (ready).
        scripts = controller.userScripts.map { $0 }
        config.userContentController = controller

        webView = WKWebView(frame: .zero, configuration: config)
        islands = IslandLayer(scroll: webView.scrollView)
        super.init()
        line.start(queue: .main)
        Self.running = self
        if let door = Self.early { wanted = door.hash }
        Self.early = nil
        ear.tell = { [weak self] kind, value in
            guard let raw = try? JSONSerialization.data(withJSONObject: [kind, value]), let list = String(data: raw, encoding: .utf8) else { return }
            self?.call("ear(...\(list))")
        }
        islands.press = { [weak self] id, n in self?.call("press(\(id), \(n))") }
        islands.hold = { [weak self] id, n, down in self?.call("hold(\(id), \(n), \(down))") }
        islands.nowFrame = { [weak self] in self?.now == nil ? nil : self?.nowFrame }
        islands.nowReturns = { [weak self] in self.map { !$0.chromeHidden && !$0.covered } ?? false }
        islands.barReturns = { [weak self] in self.map { !$0.chromeHidden && !$0.covered } ?? false }
        islands.barLook = { [weak self] in
            let arabic = self?.arabic ?? false
            return (AppTab.allCases.map { ($0.title(arabic), $0) }, AppTab.allCases.firstIndex(of: self?.selection ?? .home) ?? 0, arabic)
        }
        islands.slide = { [weak self] id, value, phase in self?.call("slide(\(id), \(value), '\(phase)')") }

        controller.add(self, name: "mushaf")
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = false
        // Held, a link showed a card with the web address.
        webView.allowsLinkPreview = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        // The page stops at its ends: pulled past them it showed white behind.
        webView.scrollView.bounces = false
        webView.scrollView.delegate = self
        webView.scrollView.showsVerticalScrollIndicator = false
        webView.isOpaque = false
        // An iPad turned on its side shows this until the page is drawn there, and it was white (shell.css, html).
        webView.backgroundColor = UIColor { $0.userInterfaceStyle == .dark ? UIColor.black : UIColor(red: 242 / 255, green: 242 / 255, blue: 243 / 255, alpha: 1) }
        #if DEBUG
        // The simulator run (.github/workflows/ios.yml) opens this build of the web app, on a screen of its choosing.
        let env = ProcessInfo.processInfo.environment
        if let js = env["START_JS"] {
            Task { [webView] in
                try? await Task.sleep(for: .seconds(9))
                // A slow Mac has no page yet, and the script went nowhere.
                for _ in 0 ..< 90 where (try? await webView.evaluateJavaScript("!!document.querySelector('.shell')")) as? Bool != true {
                    try? await Task.sleep(for: .seconds(1))
                }
                _ = try? await webView.evaluateJavaScript(js)
            }
        }
        if let s = env["START_URL"], let url = URL(string: s) {
            webView.load(URLRequest(url: url))
            return
        }
        #endif
        open()
    }

    func open() {
        unreachable = false
        opening = false
        ownCopy = false
        ready()
        webView.load(URLRequest(url: Self.startURL))
    }

    /// The shell's scripts, and before them what the reader did in the app's own copy, until the live site has it (src/storage/ownCopy.ts).
    private func ready() {
        let all = webView.configuration.userContentController
        all.removeAllUserScripts()
        let own = ownCopy ? "window.MushafNative.own = true;" : ""
        let kept = OwnCopy.kept().map { """
        if (location.pathname.startsWith('/mushaf/')) {
          const kept = window.MauizaKept = \($0);
          for (const k in kept.ls) try { if (localStorage.getItem(k) === null) localStorage.setItem(k, kept.ls[k]) } catch {}
        }
        """ } ?? ""
        scripts.forEach(all.addUserScript)
        if !(own + kept).isEmpty { all.addUserScript(WKUserScript(source: "{\(own)\(kept)}", injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
    }

    /// The live site cannot be had, and nothing of it is kept here yet: the app's own copy, or word that there is no internet.
    private func openOwnCopy() {
        guard !opening, let site = URL(string: "./", relativeTo: Self.startURL)?.absoluteURL, let all = OwnCopy.archive(under: site) else { return unreachable = true }
        ownCopy = true
        opening = true
        ready()
        // The archive opens at the site's door: the screen is chosen once it is there.
        wanted = wanted ?? Self.startURL.fragment.map { "#" + $0 }
        webView.load(all, mimeType: "application/x-webarchive", characterEncodingName: "utf-8", baseURL: site)
    }

    /// Back in the app with the internet there again: the live site takes its copy's place, where the reader was.
    func cameBack() {
        guard ownCopy, line.currentPath.status == .satisfied else { return }
        wanted = webView.url?.fragment.map { "#" + $0 }
        open()
    }

    /// The running app, for Siri and the reminder, which have no view to ask.
    private static weak var running: WebModel?
    private static var early: Door?

    /// Opens one of the app's doors: at once, or as soon as there is a page to open it in.
    static func go(_ door: Door) {
        guard let running else { return early = door }
        running.go(door.hash)
    }

    private func go(_ hash: String) {
        if webView.isLoading || webView.url == nil { wanted = hash } else { navigate(hash) }
    }

    /// The page is there: what was asked for before it was.
    private func pageIsThere() {
        opening = false
        if let hash = wanted { navigate(hash) }
        wanted = nil
    }

    /// A tap on the native dock.
    func select(_ tab: AppTab) {
        selection = tab
        guard !applyingFromWeb else { return }
        // The page knows whether vibration is switched off.
        tell("tab")
        navigate(tab.hash)
    }

    /// The now-playing bar opens the full player, where the controls live.
    func openPlayer() { navigate("#/2/player") }

    /// The bar's own buttons: "tabs" opens it, "toggle" and "next" are the player's.
    func tell(_ what: String) { call("tell('\(what)')") }

    /// A press in the settings sheet: the page does it, on its own control.
    func choose(_ row: Int, _ option: Int) {
        ticks.selectionChanged()
        call("choices(\(row), \(option))")
    }

    func search() { navigate("#/2/search") }

    /// The screen as it is, laid over itself while the page and the glass change their look, then faded away.
    private func holdPicture() {
        guard let window = webView.window, let picture = window.snapshotView(afterScreenUpdates: false) else { return call("hold()") }
        picture.isUserInteractionEnabled = false
        window.addSubview(picture)
        call("hold()")
        UIView.animate(withDuration: 0.32, delay: 0.18, options: .curveEaseInOut) { picture.alpha = 0 } completion: { _ in picture.removeFromSuperview() }
    }

    private func call(_ js: String) {
        webView.evaluateJavaScript("window.MushafNative.\(js)")
    }

    private func navigate(_ hash: String) {
        let safe = hash.replacingOccurrences(of: "'", with: "")
        webView.evaluateJavaScript("location.hash = '\(safe)'")
    }
}

/// The place as the page tells it (src/native/iphone.ts).
private struct Told: Decodable {
    let page, surah, ayah: Int
    let name, nameAr: String
    var days: [String]?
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
        case "leave":
            if let link = obj["payload"] as? String, let url = URL(string: link), ["https", "http", "mailto"].contains(url.scheme) {
                // A page of our own beside the app, such as the privacy policy: opened in the app's place, it lay under the
                // glass of the screen before, and had no way back.
                if url.host != nil, url.host == webView.url?.host {
                    front?.present(SFSafariViewController(url: url), animated: true)
                } else {
                    UIApplication.shared.open(url)
                }
            }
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
        case "islands":
            guard let list = obj["payload"], let raw = try? JSONSerialization.data(withJSONObject: list),
                  let all = try? JSONDecoder().decode([Island].self, from: raw) else { return }
            islands.show(all)
        case "icon":
            guard let p = obj["payload"] as? [String: Any], let key = p["key"] as? String, let png = p["png"] as? String else { return }
            islands.add(icon: key, png: png)
        case "sheet":
            guard let p = obj["payload"] as? [String: Any], let title = p["title"] as? String else { return }
            note = Note(title: title, lines: p["lines"] as? [String] ?? [], button: p["button"] as? String ?? "OK")
        case "choices":
            guard let p = obj["payload"] as? [String: Any], let raw = try? JSONSerialization.data(withJSONObject: p) else {
                choices = nil
                return
            }
            choices = try? JSONDecoder().decode(Choices.self, from: raw)
        case "ear":
            // The surah's words to listen for; nothing ends it.
            if let words = obj["payload"] as? [String] { ear.start(expecting: words) } else { ear.stop() }
        case "hold":
            holdPicture()
        case "tight":
            tight = obj["payload"] as? Bool ?? false
        #if DEBUG
        // What a check running in the page has found (scripts/iphone/offline.js).
        case "say":
            print("SAY", obj["payload"] as? String ?? "")
            fflush(stdout)
        #endif
        case "theme":
            switch obj["payload"] as? String {
            case "light": look = .light
            case "dark": look = .dark
            default: look = nil
            }
        case "lang":
            arabic = obj["payload"] as? String == "ar"
        case "place":
            guard let raw = obj["payload"], JSONSerialization.isValidJSONObject(raw), let data = try? JSONSerialization.data(withJSONObject: raw),
                  let p = try? JSONDecoder().decode(Told.self, from: data), (1 ... 604).contains(p.page), (1 ... 114).contains(p.surah), p.ayah > 0 else { return }
            let place = Place(page: p.page, surah: p.surah, ayah: p.ayah, name: p.name, nameAr: p.nameAr, arabic: arabic, days: p.days.map { Array($0.suffix(31)) })
            if place != Place.read(), place.save() { WidgetCenter.shared.reloadAllTimelines() }
        case "keep":
            guard ownCopy, let all = obj["payload"] as? [String: Any], all["ls"] is [String: String], all["db"] is [String: Any] else { return }
            OwnCopy.keep(all)
        case "kept":
            OwnCopy.keep(nil)
            ready()
        case "remind":
            guard let minute = obj["payload"] as? Int else { return }
            Task {
                let allowed = await Reminder.set(minute, arabic: arabic)
                call("remind(\(allowed))")
            }
        case "chrome":
            chromeHidden = obj["payload"] as? Bool ?? false
            if chromeHidden { barLeaves() }
        case "covered":
            covered = obj["payload"] as? Bool ?? false
        case "level":
            islands.hear(CGFloat(obj["payload"] as? Double ?? 0))
        case "air":
            islands.hear(air: CGFloat(obj["payload"] as? Double ?? 0))
        case "haptic":
            play(obj["payload"] as? String ?? "")
        default:
            break
        }
    }

    /// The Taptic Engine patterns behind the web side's haptic() kinds.
    private func play(_ kind: String) {
        switch kind {
        case "selection":
            ticks.selectionChanged()
            ticks.prepare()
        case "light":
            taps.impactOccurred()
            taps.prepare()
        case "medium": knocks.impactOccurred()
        case "success": notes.notificationOccurred(.success)
        case "warning": notes.notificationOccurred(.warning)
        case "error": notes.notificationOccurred(.error)
        default: break
        }
    }
}

extension WebModel: WKNavigationDelegate {
    /// The app's own pages stay here. A link to another site opens there: this view has no way back from it.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
        // A report to the maker opens in Mail.
        if let url = action.request.url, url.scheme == "mailto" {
            UIApplication.shared.open(url)
            return decisionHandler(.cancel)
        }
        guard let url = action.request.url, action.navigationType == .linkActivated, action.targetFrame?.isMainFrame ?? true,
              let home = webView.url?.host, let host = url.host, host != home
        else { return decisionHandler(.allow) }
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        // A link handed to another app also ends here, under WebKit's own domain: that is no lost connection.
        let e = error as NSError
        if e.domain == NSURLErrorDomain && e.code != NSURLErrorCancelled { openOwnCopy() }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { pageIsThere() }

    /// The system took the page's memory back while the app was away: without this it returns to an empty screen.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        islands.show([])
        ear.stop()
        now = nil
        covered = false
        chromeHidden = true
        webView.reload()
    }
}

extension WebModel: UIScrollViewDelegate {
    func scrollViewDidScroll(_ scrollView: UIScrollView) { scrolled() }

    /// Two fingers set the size of the words, which the page does itself. The system's zoom took them now and then, and the
    /// whole screen was enlarged with its words as they were.
    func scrollViewWillBeginZooming(_ scrollView: UIScrollView, with view: UIView?) {
        scrollView.pinchGestureRecognizer?.isEnabled = false
    }

    func scrollViewDidZoom(_ scrollView: UIScrollView) {
        if scrollView.zoomScale != 1, scrollView.minimumZoomScale <= 1 { scrollView.setZoomScale(1, animated: false) }
    }
}

extension WebModel: WKUIDelegate {
    /// Whatever is on top, to put a question or a page over.
    private var front: UIViewController? {
        var top = webView.window?.rootViewController
        while let next = top?.presentedViewController, !next.isBeingDismissed { top = next }
        return top
    }

    /// The page's own questions. Without this WebKit answers no to each: nothing saved could be removed.
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable (Bool) -> Void) {
        guard let front else { return completionHandler(false) }
        let ask = UIAlertController(title: message, message: nil, preferredStyle: .alert)
        ask.addAction(UIAlertAction(title: arabic ? "إلغاء" : "Cancel", style: .cancel) { _ in completionHandler(false) })
        // Every question the app asks is whether to remove something.
        ask.addAction(UIAlertAction(title: arabic ? "إزالة" : "Remove", style: .destructive) { _ in completionHandler(true) })
        front.present(ask, animated: true)
    }

    /// Grant the microphone to Recite without a second system prompt beyond the
    /// one the OS shows once. Info.plist must carry NSMicrophoneUsageDescription.
    func webView(
        _ webView: WKWebView,
        requestMediaCapturePermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo,
        type: WKMediaCaptureType,
        decisionHandler: @escaping @MainActor @Sendable (WKPermissionDecision) -> Void
    ) {
        // The app's own page only, never a video or a page set inside it.
        decisionHandler(frame.isMainFrame && type == .microphone ? .grant : .deny)
    }
}
