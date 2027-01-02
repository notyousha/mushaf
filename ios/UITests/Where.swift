import XCTest

/// The reader's bar pressed and slid, the ruler, and the recording pill's light, under a real finger in the app's own glass
/// (.github/workflows/voice-jump.yml).
final class Where: XCTestCase {
    @MainActor
    func testWhere() {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        let out = URL(fileURLWithPath: env["OUT"] ?? NSTemporaryDirectory())
        let app = XCUIApplication()
        func picture(_ name: String) {
            try? XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.8)?.write(to: out.appendingPathComponent(name + ".jpg"))
        }
        func say(_ good: Bool, _ what: String) { print("TAP \(good ? "ok" : "FAIL") \(what)") }
        func open(_ route: String, _ js: String = "") {
            app.terminate()
            app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2" + route, "START_JS": "for (const k of ['v2-welcome','v2-hifz-beta-seen']) localStorage.setItem('mushaf-preview:' + k, '1');" + js]
            app.launch()
            Thread.sleep(forTimeInterval: 14)
        }
        func at(_ x: Double, _ y: Double) -> XCUICoordinate { app.coordinate(withNormalizedOffset: .init(dx: x, dy: y)) }
        // The glass says where the reader is: "Yusuf, page 247. Go to another ..."
        func bar() -> XCUIElement { app.buttons.matching(NSPredicate(format: "label CONTAINS 'Go to another'")).firstMatch }
        func page() -> Int { Int(bar().label.components(separatedBy: "page ").last?.prefix { $0.isNumber } ?? "") ?? 0 }

        open("")
        open("/mushaf/247")
        picture("1-reader")
        say(page() == 247, "the bar says page 247: \(bar().label)")
        let from = bar().coordinate(withNormalizedOffset: .init(dx: 0.5, dy: 0.5))
        from.press(forDuration: 0.05, thenDragTo: from.withOffset(.init(dx: -70, dy: 0)), withVelocity: .slow, thenHoldForDuration: 0.6)
        Thread.sleep(forTimeInterval: 2.5)
        picture("2-slid")
        let slid = page()
        say(slid > 247, "pressed and slid, it is at page \(slid)")
        bar().tap()
        Thread.sleep(forTimeInterval: 2.5)
        picture("3-picker")
        let ruler = app.webViews.sliders.firstMatch
        say(ruler.waitForExistence(timeout: 5), "the ruler is there")
        if ruler.exists {
            let right = ruler.coordinate(withNormalizedOffset: .init(dx: 0.8, dy: 0.4))
            right.press(forDuration: 0.05, thenDragTo: ruler.coordinate(withNormalizedOffset: .init(dx: 0.3, dy: 0.4)), withVelocity: .default, thenHoldForDuration: 1)
            Thread.sleep(forTimeInterval: 1)
            picture("4-ruler")
            let go = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Open page'")).firstMatch
            let want = Int(go.label.filter(\.isNumber)) ?? 0
            go.tap()
            Thread.sleep(forTimeInterval: 2.5)
            say(want > 0 && page() == want, "the button opens page \(want): \(page())")
            picture("5-opened")
        }
        // The pill as Settings shows it, its light made to rise and fall.
        for theme in ["light", "dark"] {
            open("/mushaf/247", "localStorage.setItem('mushaf-preview:v2-theme','\(theme)');")
            open("/mushaf/247", """
            (async()=>{const w=(ms)=>new Promise(r=>setTimeout(r,ms));await w(5000);document.querySelector('.rd-tools [aria-label="Reading settings"]')?.click();await w(1500);
            for(const b of document.querySelectorAll('.rc-seg button')){b.click();await w(900);if(document.querySelector('.rc-try'))break}
            document.querySelector('.rc-try')?.scrollIntoView({block:'center'});
            const c=document.querySelector('.rc-try canvas');let i=0;setInterval(()=>{i++;c?.style.setProperty('--lvl',String(.5+.45*Math.sin(i/9)));c?.style.setProperty('--air',String(.5+.5*Math.sin(i/23)))},33)})()
            """)
            for n in 1...5 {
                picture("6-pill-\(theme)-\(n)")
                Thread.sleep(forTimeInterval: 0.7)
            }
        }
        print("TAP END")
    }
}
