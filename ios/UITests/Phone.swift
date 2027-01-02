import XCTest

/// What the iPhone app does outside its page: the reminder asked for in Settings, and the widget on the Home Screen.
@MainActor
final class Phone: XCTestCase {
    private let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    private func keep(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    private func say(_ what: String) { print("SAY", what) }

    func testReminder() {
        let app = XCUIApplication()
        app.launchEnvironment = ["START_URL": ProcessInfo.processInfo.environment["SITE"]! + "#/2/settings/practice", "BOUND": "1"]
        app.launch()
        let set = app.buttons["Set the reminder"]
        XCTAssert(set.waitForExistence(timeout: 90), "the reminder is in Settings")
        for _ in 0 ..< 12 where !set.isHittable { app.swipeUp(velocity: .slow) }
        keep("reminder-1")
        set.tap()
        let allow = home.buttons["Allow"]
        XCTAssert(allow.waitForExistence(timeout: 15), "the iPhone asks")
        keep("reminder-2-asks")
        allow.tap()
        XCTAssert(app.buttons["Reminder set"].waitForExistence(timeout: 10), "and the page knows the answer")
        keep("reminder-3-set")
    }

    /// The settings of a khutbah in Apple's own sheet: a choice made there is made on the page.
    func testSheet() {
        let app = XCUIApplication()
        app.launchEnvironment = ["START_URL": ProcessInfo.processInfo.environment["SITE"]! + "#/2/khutbah/136468", "BOUND": "1"]
        app.launch()
        let speed = app.buttons["Playback speed, 1×"].firstMatch
        XCTAssert(speed.waitForExistence(timeout: 90), "the khutbah is open")
        speed.tap()
        let fast = app.buttons["1.5×"].firstMatch
        XCTAssert(fast.waitForExistence(timeout: 15), "the sheet is up")
        sleep(2)
        keep("sheet-1")
        fast.tap()
        sleep(1)
        keep("sheet-2-chosen")
        XCTAssert(fast.isSelected, "what is pressed is marked")
        app.buttons["Done"].firstMatch.tap()
        XCTAssert(app.buttons["Playback speed, 1.5×"].firstMatch.waitForExistence(timeout: 10), "and the page has it")
        keep("sheet-3-after")
    }

    func testWidget() {
        XCUIDevice.shared.press(.home)
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.62)).press(forDuration: 2)
        for name in ["Edit", "Add Widget"] {
            let b = home.buttons[name]
            XCTAssert(b.waitForExistence(timeout: 10), name)
            b.tap()
        }
        let find = home.searchFields.firstMatch
        XCTAssert(find.waitForExistence(timeout: 15), "the widgets")
        find.tap()
        find.typeText("Mau")
        sleep(2)
        keep("widget-1-found")
        let ours = home.cells.containing(NSPredicate(format: "label CONTAINS[c] %@", "Mau")).firstMatch
        let text = home.staticTexts.containing(NSPredicate(format: "label CONTAINS[c] %@", "Al Mau")).firstMatch
        XCTAssert(ours.waitForExistence(timeout: 5) || text.exists, "ours is among them")
        (ours.exists ? ours : text).tap()
        sleep(3)
        for size in ["small", "medium", "large"] {
            keep("widget-2-\(size)")
            say("\(size): " + home.staticTexts.allElementsBoundByIndex.prefix(20).map(\.label).joined(separator: " | "))
            if size != "large" { home.swipeLeft(); sleep(2) }
        }
        // The other widgets follow in the same row: each is looked at, then back to the large one.
        for n in 1 ... 7 { home.swipeLeft(); sleep(2); keep("widget-2-more-\(n)") }
        for _ in 1 ... 7 { home.swipeRight(); sleep(1) }
        sleep(1)
        let put = home.buttons.containing(NSPredicate(format: "label CONTAINS %@", "Add Widget")).firstMatch
        XCTAssert(put.waitForExistence(timeout: 5), "it can be added")
        put.tap()
        sleep(3)
        XCUIDevice.shared.press(.home)
        sleep(3)
        keep("widget-3-on-the-home-screen")
        // The app's own icon has the same name, on another page: the widget is the large one.
        // One look at the whole screen: asked for one by one, an element had gone by the time it was read.
        func all(_ x: XCUIElementSnapshot) -> [XCUIElementSnapshot] { [x] + x.children.flatMap(all) }
        let named = ((try? home.snapshot()).map(all) ?? []).filter { $0.label.localizedCaseInsensitiveContains("Mau") }
        say("placed: " + named.map { "\($0.elementType.rawValue) \($0.label) \($0.frame)" }.joined(separator: " | "))
        let screen = home.windows.firstMatch.frame
        guard let placed = named.first(where: { $0.frame.width > 150 && $0.frame.height > 100 && $0.frame.height < 500 && screen.intersects($0.frame) }) else { return XCTFail("it stands on the Home Screen") }
        let at = placed.frame
        home.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: at.midX, dy: at.minY + at.height * 0.4)).tap()
        let app = XCUIApplication()
        XCTAssert(app.wait(for: .runningForeground, timeout: 20), "a tap opens the app")
        sleep(12)
        keep("widget-4-tapped")
    }

    /// The simulator has no Siri to speak to. The same action, as the iPhone itself offers it to Siri: in Spotlight, or in Shortcuts.
    func testShortcut() {
        let app = XCUIApplication()
        app.launchEnvironment = ["START_URL": ProcessInfo.processInfo.environment["SITE"]! + "#/2", "BOUND": "1"]
        app.launch()
        sleep(20)
        XCUIDevice.shared.press(.home)
        sleep(2)
        let named = NSPredicate(format: "label CONTAINS[c] %@", "Continue my Quran")
        home.swipeDown()
        let find = home.searchFields.firstMatch
        if find.waitForExistence(timeout: 8) {
            find.typeText("Continue my Quran")
            sleep(6)
            keep("shortcut-1-spotlight")
        }
        let shortcuts = XCUIApplication(bundleIdentifier: "com.apple.shortcuts")
        shortcuts.launch()
        sleep(6)
        for name in ["Continue", "Not Now", "Get Started"] where shortcuts.buttons[name].exists { shortcuts.buttons[name].tap(); sleep(2) }
        keep("shortcut-2-app")
        let field = shortcuts.searchFields.firstMatch
        if !shortcuts.descendants(matching: .any).matching(named).firstMatch.exists, field.waitForExistence(timeout: 5) {
            field.tap()
            field.typeText("Continue my")
            sleep(4)
        }
        keep("shortcut-3-found")
        say("shortcuts: " + shortcuts.descendants(matching: .any).allElementsBoundByIndex.map(\.label).filter { !$0.isEmpty }.prefix(40).joined(separator: " | "))
        let ours = shortcuts.descendants(matching: .any).matching(named).allElementsBoundByIndex.last { $0.elementType != .searchField && $0.isHittable }
        guard let ours else { return XCTFail("Shortcuts has ours") }
        // Its picture, above its name: the name alone did not answer a tap.
        say("tile: \(ours.elementType.rawValue) \(ours.frame)")
        let small = ours.frame.height < 60
        ours.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: small ? 0 : 0.3)).withOffset(CGVector(dx: 0, dy: small ? -40 : 0)).tap()
        XCTAssert(app.wait(for: .runningForeground, timeout: 25), "it opens the app")
        sleep(12)
        keep("shortcut-4-opened")
    }
}
