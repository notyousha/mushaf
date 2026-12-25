import XCTest

/// Taps everything that can be tapped on each screen, as a finger does, in the app itself (.github/workflows/taps.yml).
/// SCREENS: the routes, split by spaces. Each tap is said in one line, with a picture of what it led to in OUT.
final class Taps: XCTestCase {
    private struct Spot: Hashable {
        let kind: UInt
        let label: String
        let x, y, w, h: Int
        var name: String { "\(label.isEmpty ? "(no name)" : label.prefix(60).replacingOccurrences(of: "\n", with: " ")) @\(x),\(y) \(w)x\(h)" }
    }

    /// Out to another app and back, as a reader does all day: the page must still follow the tab bar.
    @MainActor
    func testAway() throws {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        guard let routes = env["AWAY"], !routes.isEmpty else { return }
        let out = URL(fileURLWithPath: env["OUT"] ?? NSTemporaryDirectory())
        // BOUND: the preview itself, with the view held to its own site as on a phone.
        let bound = env["BOUND"] ?? ""
        let at = bound == "1" ? "https://notyousha.github.io/mushaf-preview/#/2" : "http://localhost:4173/mushaf-preview/#/2"
        let app = XCUIApplication()
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        func picture(_ name: String) {
            try? XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.5)?.write(to: out.appendingPathComponent(name + ".jpg"))
        }
        /// Whether the web page shows its own words for a tab within ten seconds.
        func follows(_ tab: String, _ word: String) -> Bool {
            app.tabBars.buttons[tab].firstMatch.tap()
            return app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", word)).firstMatch.waitForExistence(timeout: 10)
        }
        // On a phone just wiped the welcome is already up by the time it is marked as seen: that opening is not counted.
        app.launchEnvironment = ["START_URL": at, "START_JS": env["PAST"] ?? "", "BOUND": bound]
        app.launch()
        Thread.sleep(forTimeInterval: 20)
        for route in routes.split(separator: " ").map(String.init) {
            let short = route.replacingOccurrences(of: "/", with: "_")
            for way in ["staying", "home", "safari"] {
                app.terminate()
                app.launchEnvironment = ["START_URL": at + route, "START_JS": env["PAST"] ?? "", "BOUND": bound]
                app.launch()
                Thread.sleep(forTimeInterval: 14)
                if way != "staying" {
                    if way == "home" { XCUIDevice.shared.press(.home) } else { safari.launch() }
                    Thread.sleep(forTimeInterval: 6)
                    app.activate()
                }
                Thread.sleep(forTimeInterval: 2)
                picture("away\(short)-\(way)-0")
                let me = follows("Me", "Your progress")
                picture("away\(short)-\(way)-1")
                let listen = follows("Listen", "Listen")
                picture("away\(short)-\(way)-2")
                print("TAP \(me && listen ? "ALIVE" : "FROZEN") \(route) back from \(way): Me \(me), Listen \(listen)")
                // taps.yml looks at what every process is doing.
                if !(me && listen) { Thread.sleep(forTimeInterval: 50) }
            }
        }
    }

    /// The screens of an iPad, upright and on its side; PAD_TOP puts the bar where Apple's own iPad apps have it.
    @MainActor
    func testPad() throws {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        let out = URL(fileURLWithPath: env["OUT"] ?? NSTemporaryDirectory())
        let app = XCUIApplication()
        for top in ["", "1"] {
            for route in (env["SCREENS"] ?? "").split(separator: " ").map(String.init).prefix(top == "1" ? 3 : 99) {
                app.terminate()
                XCUIDevice.shared.orientation = .portrait
                app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2" + (route == "/" ? "" : route), "START_JS": env["PAST"] ?? "", "PAD_TOP": top]
                app.launch()
                Thread.sleep(forTimeInterval: 14)
                for (way, name) in [(UIDeviceOrientation.portrait, "up"), (.landscapeLeft, "side")] {
                    XCUIDevice.shared.orientation = way
                    Thread.sleep(forTimeInterval: 4)
                    let file = "pad\(top.isEmpty ? "" : "-top")-\(name)\(route.replacingOccurrences(of: "/", with: "_")).jpg"
                    try? XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.6)?.write(to: out.appendingPathComponent(file))
                    print("TAP PAD \(file) \(app.state == .runningForeground ? "ok" : "GONE") window \(app.windows.firstMatch.frame)")
                }
            }
        }
    }

    /// The reader and Home on whichever way the iPhone Duo (or any phone) is folded now, held each way (iphone-duo.yml).
    @MainActor
    func testDuo() throws {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        let out = URL(fileURLWithPath: env["OUT"] ?? NSTemporaryDirectory())
        let app = XCUIApplication()
        for route in (env["SCREENS"] ?? "").split(separator: " ").map(String.init) {
            app.terminate()
            XCUIDevice.shared.orientation = .portrait
            app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2" + (route == "/" ? "" : route), "START_JS": env["PAST"] ?? ""]
            app.launch()
            Thread.sleep(forTimeInterval: 14)
            for (way, name) in [(UIDeviceOrientation.portrait, "up"), (.landscapeLeft, "left"), (.landscapeRight, "right"), (.portrait, "back")] {
                XCUIDevice.shared.orientation = way
                Thread.sleep(forTimeInterval: 4)
                let file = "\(env["POSE"] ?? "phone")-\(name)\(route.replacingOccurrences(of: "/", with: "_")).jpg"
                let shot = XCUIScreen.main.screenshot().image
                try? shot.jpegData(compressionQuality: 0.6)?.write(to: out.appendingPathComponent(file))
                print("TAP DUO \(file) \(app.state == .runningForeground ? "ok" : "GONE") screen \(shot.size) window \(app.windows.firstMatch.frame) web \(app.webViews.firstMatch.frame)")
            }
        }
    }

    /// A link out to Safari and back: the old way (LINK_OLD) and the app's, on this machine's copy and on
    /// the preview with the view bound to its site, as on a phone (BOUND).
    /// PROBE is written by the page itself: its ticks, its frames, whether it is hidden, where it is, when it was loaded.
    @MainActor
    func testLink() throws {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        let app = XCUIApplication()
        let probe = "(()=>{const d=document.body.appendChild(document.createElement('p'));d.style.cssText='position:fixed;top:40%;left:0;z-index:99999;font:11px monospace;background:#fff;color:#000';let n=0,f=0,h=0,e='';const r=()=>{f++;requestAnimationFrame(r)};r();addEventListener('hashchange',()=>h++);addEventListener('error',(x)=>e=x.message);addEventListener('unhandledrejection',(x)=>e=String(x.reason));setInterval(()=>{n++;d.textContent='PROBE ticks '+n+' frames '+f+' hash '+h+' '+document.visibilityState+' '+location.hash+' nav '+(document.documentElement.dataset.nav||'-')+' from '+Math.round(performance.timeOrigin/1000)%100000+' '+e},200)})()"
        let here = "http://localhost:4173/mushaf-preview/#/2/live/makkah", there = "https://notyousha.github.io/mushaf-preview/#/2/live/makkah"
        for (n, (old, bound)) in [("1", ""), ("", ""), ("", "1"), ("1", "1"), ("", "1"), ("", "")].enumerated() {
            app.terminate()
            app.launchEnvironment = ["START_URL": bound == "1" ? there : here, "START_JS": (env["PAST"] ?? "") + ";" + probe, "LINK_OLD": old, "BOUND": bound]
            app.launch()
            Thread.sleep(forTimeInterval: 16)
            func say(_ when: String) {
                let words = app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'PROBE'")).firstMatch
                print("TAP LINK \(n) old=\(old) bound=\(bound) \(when): \(words.waitForExistence(timeout: 5) ? words.label : "no probe")")
            }
            say("before")
            let link = app.webViews.links["Haramain Recordings"].firstMatch
            guard link.waitForExistence(timeout: 10) else { print("TAP LINK \(n) no link"); continue }
            link.tap()
            Thread.sleep(forTimeInterval: 8)
            print("TAP LINK \(n) out: state \(app.state.rawValue)")
            app.activate()
            Thread.sleep(forTimeInterval: 2)
            say("back")
            Thread.sleep(forTimeInterval: 3)
            say("back, 3 s on")
            app.tabBars.buttons["Me"].firstMatch.tap()
            let me = app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS 'Your progress'")).firstMatch.waitForExistence(timeout: 10)
            say("after Me")
            print("TAP \(me ? "ALIVE" : "FROZEN") link \(n) old=\(old) bound=\(bound)")
        }
    }

    @MainActor
    func testEveryButton() throws {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        let out = URL(fileURLWithPath: env["OUT"] ?? NSTemporaryDirectory())
        let app = XCUIApplication()
        let until = Date().addingTimeInterval(Double(env["SECONDS"] ?? "1500")!)

        func open(_ route: String, js: String = "") {
            app.terminate()
            app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2" + route, "START_JS": js]
            app.launch()
            Thread.sleep(forTimeInterval: js.isEmpty ? 7 : 13)
        }
        /// Tappable things in sight, from one reading of the tree.
        func spots() -> [Spot] {
            guard let root = try? app.snapshot() else { return [] }
            let screen = root.frame
            let kinds: Set<XCUIElement.ElementType> = [.button, .link, .switch, .toggle, .slider, .tab, .segmentedControl, .checkBox, .radioButton, .menuItem, .textField, .searchField]
            var seen = Set<Spot>(), all: [Spot] = []
            func walk(_ e: XCUIElementSnapshot) {
                let f = e.frame
                if kinds.contains(e.elementType), e.isEnabled, f.width > 4, f.height > 4, screen.contains(CGPoint(x: f.midX, y: f.midY)) {
                    let s = Spot(kind: e.elementType.rawValue, label: e.label, x: Int(f.midX), y: Int(f.midY), w: Int(f.width), h: Int(f.height))
                    // The web's own copy lies under the native one: one finger, one press.
                    if !all.contains(where: { abs($0.x - s.x) < 8 && abs($0.y - s.y) < 8 }), seen.insert(s).inserted { all.append(s) }
                }
                e.children.forEach(walk)
            }
            walk(root)
            return all
        }
        func picture(_ name: String) -> Data {
            let shot = XCUIScreen.main.screenshot()
            if let jpg = shot.image.jpegData(compressionQuality: 0.5) { try? jpg.write(to: out.appendingPathComponent(name + ".jpg")) }
            return shot.pngRepresentation
        }

        // The first run, step by step, as a new reader meets it; every choice of a step is tried before going on.
        open("")
        for step in 0..<12 {
            let here = spots()
            _ = picture("welcome-\(step)")
            print("TAP welcome \(step): \(here.map(\.name).joined(separator: " | "))")
            guard let on = here.last(where: { $0.label.range(of: "^(Continue|Skip|Start|Begin|Open|Not now|Get started)", options: .regularExpression) != nil }) else { break }
            if env["WELCOME"] == "1" {
                for (n, s) in here.enumerated() where s != on && !s.label.hasPrefix("Skip") && !s.label.hasPrefix("Back") {
                    app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: s.x, dy: s.y)).tap()
                    Thread.sleep(forTimeInterval: 1.5)
                    _ = picture("welcome-\(step)-\(n)")
                    if app.state != .runningForeground { print("TAP CRASH welcome \(step): \(s.name)") }
                }
            }
            let to = spots().last(where: { $0.label == on.label }) ?? on
            app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: to.x, dy: to.y)).tap()
            Thread.sleep(forTimeInterval: 1.5)
        }
        // Marked as seen by a script inside the page, which comes late on a slow Mac: the first screen was then the welcome.
        for _ in 0..<4 {
            open("", js: env["PAST"] ?? "")
            Thread.sleep(forTimeInterval: 12)
            open("")
            if !spots().contains(where: { $0.label.hasPrefix("Get started") }) { break }
        }

        for route in (env["SCREENS"] ?? "/").split(separator: " ").map(String.init) {
            let short = route.replacingOccurrences(of: "/", with: "_")
            open(route)
            let start = spots()
            _ = picture("\(short)-00")
            print("TAP screen \(route): \(start.count) things")
            if start.isEmpty { print("TAP EMPTY \(route)") }
            for (n, a) in start.enumerated() {
                for b in start.dropFirst(n + 1) where a.label != b.label && a.kind == b.kind {
                    let w = min(a.x + a.w / 2, b.x + b.w / 2) - max(a.x - a.w / 2, b.x - b.w / 2)
                    let h = min(a.y + a.h / 2, b.y + b.h / 2) - max(a.y - a.h / 2, b.y - b.h / 2)
                    if w > 6, h > 6, w * h * 3 > min(a.w * a.h, b.w * b.h) { print("TAP OVER \(route): \(a.name) and \(b.name)") }
                }
            }
            var fresh = true
            for (n, first) in start.enumerated() {
                if Date() > until { print("TAP LATE \(route): stopped at \(n) of \(start.count)"); return }
                if !fresh { open(route) }
                let here = spots()
                // Not where it was: Home comes back on the place last chosen, where the same buttons stand elsewhere.
                guard let s = here.first(where: { abs($0.x - first.x) < 12 && abs($0.y - first.y) < 12 }) ?? here.first(where: { !first.label.isEmpty && $0.label == first.label })
                else { print("TAP GONE \(route): \(first.name)"); fresh = false; continue }
                let before = XCUIScreen.main.screenshot().pngRepresentation
                app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: s.x, dy: s.y)).tap()
                Thread.sleep(forTimeInterval: 0.25)
                let early = XCUIScreen.main.screenshot().pngRepresentation
                Thread.sleep(forTimeInterval: 1.6)
                let name = String(format: "%@-%02d", short, n + 1)
                let after = picture(name)
                if app.state != .runningForeground { print("TAP CRASH \(route): \(s.name) state \(app.state.rawValue)"); fresh = false; continue }
                let now = spots()
                let same = Set(now) == Set(start)
                fresh = same
                let what = now.isEmpty ? "EMPTY" : before == early && early == after && same ? "DEAD" : same ? "stays" : "moves"
                print("TAP \(what) \(route) \(name): \(s.name)")
            }
        }
    }
}
