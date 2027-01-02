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
        print("TAP told \(bar().value ?? "")")
        if slid <= 247 {
            open("/mushaf/247")
            Thread.sleep(forTimeInterval: 15)
            let from = bar().coordinate(withNormalizedOffset: .init(dx: 0.5, dy: 0.5))
            from.press(forDuration: 0.05, thenDragTo: from.withOffset(.init(dx: -70, dy: 0)), withVelocity: .slow, thenHoldForDuration: 0.6)
            Thread.sleep(forTimeInterval: 2.5)
            print("TAP again, long after it opened: page \(page()), \(bar().value ?? "")")
        }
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
        // The pill listening. A simulator has no microphone: a real recitation stands where the app connects it.
        for theme in ["light", "dark"] {
            open("", "localStorage.setItem('mushaf-preview:v2-theme','\(theme)');")
            open("/recite/604", """
            (()=>{let at=null;const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
            const media=navigator.mediaDevices??{};if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:media});
            media.getUserMedia=async()=>new AudioContext().createMediaStreamDestination().stream;
            AudioContext.prototype.createMediaStreamSource=function(){return(at=this.createGain())};
            (async()=>{const pill=()=>document.querySelector('.listen-pill');
            while(!pill())await wait(300);
            if(pill().getAttribute('aria-pressed')!=='true'){pill().click();await wait(1500);if(!at)pill().click()}
            for(let i=0;i<400&&!at;i++){await wait(500);if(i%8===7&&!at&&!pill().getAttribute('aria-busy')&&!/%/.test(document.querySelector('.rd-toast')?.textContent??''))pill().click()}
            const b=await at.context.decodeAudioData(await(await fetch('/mushaf-preview/voice.wav')).arrayBuffer());
            const s=at.context.createBufferSource();s.buffer=b;s.loop=true;s.connect(at);s.start();
            await wait(9000);for(const k of ['emerald','gold','rose','night','mauiza']){document.documentElement.dataset.silk=k;await wait(2500)}
            document.title='HEARD'})()})()
            """)
            // The glass says what it is doing.
            let on = app.buttons["Stop listening"].firstMatch
            say(on.waitForExistence(timeout: 150), "\(theme): the pill listens")
            Thread.sleep(forTimeInterval: 4)
            for n in 1...20 {
                picture("6-pill-\(theme)-\(n)")
                Thread.sleep(forTimeInterval: 0.7)
            }
            if on.exists { on.tap() }
            say(app.buttons["Start listening"].firstMatch.waitForExistence(timeout: 8), "\(theme): tapped, it stops")
            picture("7-stopped-\(theme)")
            // Every tap counts, on a busy phone too: one was once lost (2 January 2027).
            let off = app.buttons["Start listening"].firstMatch
            var lost = 0
            for _ in 1...5 {
                if off.exists { off.tap() }
                if !on.waitForExistence(timeout: 15) { lost += 1 }
                Thread.sleep(forTimeInterval: 1.5)
                if on.exists { on.tap() }
                if !off.waitForExistence(timeout: 8) { lost += 1 }
            }
            say(lost == 0, "\(theme): ten more taps, lost \(lost)")
        }
        print("TAP END")
    }
}
