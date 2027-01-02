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

    /// What the owner found on 25 December: saved surahs that could not be removed, the privacy page under the settings' glass,
    /// words picked out by a held finger, the card of a held link, and two fingers that stretched the page and left it so.
    /// Three tests, so that a picture the simulator does not give in time ends only its own.
    @MainActor
    func testFoundSaved() { found("saved") }
    @MainActor
    func testFoundHeld() { found("held") }
    @MainActor
    func testFoundPinch() { found("pinch") }
    @MainActor
    private func found(_ part: String) {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        let out = URL(fileURLWithPath: env["OUT"] ?? NSTemporaryDirectory())
        let app = XCUIApplication()
        func picture(_ name: String) {
            try? XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.5)?.write(to: out.appendingPathComponent(name + ".jpg"))
        }
        func open(_ route: String, _ js: String = "") {
            app.terminate()
            app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2" + route, "START_JS": (env["PAST"] ?? "") + ";" + js]
            app.launch()
            Thread.sleep(forTimeInterval: 14)
        }
        func say(_ good: Bool, _ what: String) { print("TAP FOUND \(good ? "ok" : "FAIL") \(what)") }

        // The first opening only puts the welcome behind it.
        open("")
        if part == "saved" {
        // A surah really saved, then removed, twice: the second time it is not the first's leftovers that are seen.
        open("/reciter/juhany-hafs")
        for n in 1...2 {
            func key(_ start: String) -> XCUIElement { app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", start)).firstMatch }
            let save = key("Download Al-Faa"), saved = key("Remove Al-Faa")
            guard save.waitForExistence(timeout: 15) else { picture("found-save-\(n)"); say(false, "saving \(n): no button to save it"); break }
            save.tap()
            say(saved.waitForExistence(timeout: 60), "saving \(n): it is saved")
            picture("found-save-\(n)")
            guard saved.exists else { break }
            saved.tap()
            let no = app.webViews.buttons["Cancel"].firstMatch, yes = app.webViews.buttons["Remove"].firstMatch
            say(yes.waitForExistence(timeout: 5), "saving \(n): it asks")
            Thread.sleep(forTimeInterval: 1)
            picture("found-ask-\(n)")
            if n == 1, no.exists {
                no.tap()
                Thread.sleep(forTimeInterval: 1.5)
                say(saved.exists && !yes.exists, "saving 1: Cancel keeps it")
                saved.tap()
                _ = yes.waitForExistence(timeout: 5)
                Thread.sleep(forTimeInterval: 1)
            }
            if yes.exists { yes.tap() }
            say(save.waitForExistence(timeout: 8) && !saved.exists, "saving \(n): Remove removes it")
            Thread.sleep(forTimeInterval: 1)
            picture("found-gone-\(n)")
        }
        open("/settings", "setTimeout(()=>{const p=document.body.appendChild(document.createElement('p'));p.style.cssText='position:fixed;top:30%;z-index:9999';p.textContent='ANSWER '+confirm('Remove this surah?')},9000)")
        let remove = app.alerts.buttons["Remove"]
        say(remove.waitForExistence(timeout: 10), "the app asks before removing")
        picture("found-remove")
        if remove.exists { remove.tap() }
        let answer = app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'ANSWER'")).firstMatch
        let came = answer.waitForExistence(timeout: 8)
        picture("found-answer")
        say(came && answer.label.contains("true"), "and Remove removes: \(came ? answer.label : "no answer")")

        }
        if part == "held" {
        open("/settings/look")
        let theme = app.webViews.staticTexts["Theme"].firstMatch
        for _ in 0..<6 where !theme.isHittable { app.swipeUp(velocity: 400) }
        picture("found-settings")
        if theme.exists { theme.press(forDuration: 1.6) }
        picture("found-held")
        say(!app.menuItems["Copy"].exists && !app.buttons["Copy"].exists, "a held word is not picked out")
        open("/settings")
        let policy = app.webViews.links.matching(NSPredicate(format: "label CONTAINS[c] 'privacy'")).firstMatch
        for _ in 0..<14 where !policy.isHittable { app.swipeUp(velocity: 900) }
        policy.press(forDuration: 1.6)
        Thread.sleep(forTimeInterval: 1)
        picture("found-link-held")
        // Let go of, it opens by itself; its close button is there only once the page has begun to load.
        let done = app.buttons["Done"].firstMatch, close = app.buttons["Close"].firstMatch
        for _ in 0..<10 where !done.exists && !close.exists { Thread.sleep(forTimeInterval: 1) }
        if !done.exists, !close.exists, policy.exists { policy.tap() }
        Thread.sleep(forTimeInterval: 12)
        picture("found-privacy")
        let shut = app.buttons["Done"].exists ? app.buttons["Done"] : app.buttons["Close"]
        say(shut.exists, "the privacy page has a way back")
        if shut.exists { shut.tap() }
        Thread.sleep(forTimeInterval: 2)
        say(policy.exists, "and leads to the settings")

        }
        guard part == "pinch" else { return print("TAP FOUND END \(part)") }
        // Pinched in the middle of the page (FIELD): over the whole screen a finger began on the title's glass, not on the page.
        let watch = "(()=>{const add=(t,c)=>{const d=document.body.appendChild(document.createElement(t));d.style.cssText=c;return d};const f=add('div','position:fixed;top:24%;left:12%;width:76%;height:52%;z-index:99998;pointer-events:none');f.setAttribute('role','img');f.setAttribute('aria-label','FIELD');const d=add('p','position:fixed;top:14%;left:0;z-index:99999;font:9px monospace;pointer-events:none');let n={two:0,move:0,end:0,cancel:0,fly:0};addEventListener('touchstart',e=>{if(e.touches.length===2)n.two++},true);addEventListener('touchmove',e=>{if(e.touches.length===2)n.move++},true);for(const k of ['end','cancel'])addEventListener('touch'+k,()=>n[k]++,true);const a=Element.prototype.animate;Element.prototype.animate=function(f,o){if(o&&o.duration===560)n.fly++;return a.apply(this,arguments)};setInterval(()=>{const r=JSON.parse(localStorage.getItem('mushaf-preview:v2-reader')||'{}');const v=r.view||'page';d.textContent='PINCH '+(v==='page'?v:r.verseSize)+' fly '+n.fly+' two '+n.two+' move '+n.move+' end '+n.end+' cancel '+n.cancel+' picked '+String(getSelection()).length+' scale '+(visualViewport.scale)+' left ['+(document.querySelector('.pg-page')||{style:{}}).style.transform+']'},300)})()"
        for picked in [false, true] {
            // PICKED: as it was in the owner's file 7, with words that can be selected.
            let back = "const t=document.head.appendChild(document.createElement('style'));t.textContent='html.is-native .rd :not(input){-webkit-user-select:text !important;user-select:text !important}';"
            open("/mushaf/50", "localStorage.removeItem('mushaf-preview:v2-reader');" + (picked ? back : "") + watch)
            let field = app.webViews.images["FIELD"].firstMatch
            func state() -> String { app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'PINCH'")).firstMatch.label }
            var was = state()
            for (n, (by, speed, scrolled)) in [(1.4, 1.2, false), (0.5, -1.0, false), (1.5, 0.4, false), (1.3, 1.0, true), (0.6, -0.4, true), (3.0, 3.0, false), (0.3, -2.0, true), (1.3, 0.25, false), (0.7, -0.25, false)].enumerated() {
                // From a page still running, as a thumb and a finger come down on it.
                if scrolled { field.swipeUp(velocity: .fast) }
                field.pinch(withScale: by, velocity: speed)
                Thread.sleep(forTimeInterval: 2.5)
                let now = state()
                let size = was.split(separator: " ").dropFirst().first ?? ""
                let still = now.split(separator: " ").dropFirst().first ?? "" == size
                let end = by > 1 ? size == "48" : size == "page"
                let good = now.contains("left []") && now.contains("scale 1 ") && (end || !still)
                print("TAP FOUND \(good ? "ok" : picked ? "as before, FAILED" : "FAIL") pinch \(picked ? "picked" : "plain") \(n) by \(by): \(was) -> \(now)")
                was = now
            }
        }
        print("TAP FOUND END pinch")
    }

    /// Home's "Read often" into the reader: the tab bar was left lying over the page (owner, 26 December). By one tap and by two quick
    /// ones; the page keeps a list of what it was doing, by the millisecond, and says it once it is over.
    @MainActor
    func testFoundOften() {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        let out = URL(fileURLWithPath: env["OUT"] ?? NSTemporaryDirectory())
        let app = XCUIApplication()
        func picture(_ name: String) {
            try? XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.5)?.write(to: out.appendingPathComponent("often-" + name + ".jpg"))
        }
        let watch = """
        ;addEventListener('hashchange',()=>{if(!/mushaf/.test(location.hash))return;const t=performance.now(),r=document.documentElement,l=[];let was='';
        const id=setInterval(()=>{const ms=Math.round(performance.now()-t),rd=document.querySelector('.rd'),now=(r.dataset.nav||'-')+(r.classList.contains('is-bare')?' bare':'')+' '+(rd?rd.querySelectorAll('[data-native]').length:'none');
        if(now!==was)l.push(ms+' '+(was=now));if(ms>5000){clearInterval(id);const p=document.body.appendChild(document.createElement('p'));p.style.cssText='position:fixed;top:12%;z-index:9999;font-size:9px;pointer-events:none';p.textContent='OFTEN '+l.join(' | ')}},30)})
        """
        for (n, way) in ["warm", "one", "two", "tab"].enumerated() {
            app.terminate()
            app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2", "START_JS": (env["PAST"] ?? "") + watch]
            app.launch()
            Thread.sleep(forTimeInterval: 14)
            if n == 0 { continue }
            if way == "tab" {
                app.tabBars.buttons["Mushaf"].firstMatch.tap()
            } else {
                let mulk = app.webViews.links.matching(NSPredicate(format: "label CONTAINS 'Mulk'")).firstMatch
                for _ in 0..<8 where !(mulk.exists && mulk.isHittable && mulk.frame.maxY < app.frame.maxY - 130) { app.swipeUp(velocity: 300) }
                picture(way + "-before")
                guard mulk.exists else { print("TAP FOUND FAIL often: no Al-Mulk to tap"); continue }
                let at = mulk.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
                if way == "two" { at.doubleTap() } else { at.tap() }
            }
            picture(way + "-1")
            Thread.sleep(forTimeInterval: 1)
            picture(way + "-2")
            let said = app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'OFTEN'")).firstMatch
            print("TAP FOUND", said.waitForExistence(timeout: 15) ? "ok" : "FAIL", "often \(way):", said.exists ? said.label : "nothing said")
            picture(way + "-3")
        }
        print("TAP FOUND END often")
    }

    /// A page is never left part of the way through a turn (owner, 26 and 27 December): swiped fast, dragged and let go,
    /// and with the page under the finger taken away in the middle of it (another page opened, every other touch).
    /// The new Home, archive and recording pill (28 December), by finger, for the film (.github/workflows/newui.yml).
    @MainActor
    func testNewLook() {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        let out = URL(fileURLWithPath: env["OUT"] ?? NSTemporaryDirectory())
        let app = XCUIApplication()
        func picture(_ name: String) {
            try? XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.6)?.write(to: out.appendingPathComponent(name + ".jpg"))
        }
        func open(_ route: String) {
            app.terminate()
            app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2" + route, "START_JS": env["PAST"] ?? ""]
            app.launch()
            stands()
        }
        // The page itself, not a time: a slow Mac needs half a minute for what another does in five seconds.
        func stands() {
            let end = Date().addingTimeInterval(75)
            while Date() < end {
                if [app.webViews.buttons, app.webViews.links, app.webViews.staticTexts].contains(where: { $0.firstMatch.exists }) { break }
                Thread.sleep(forTimeInterval: 1)
            }
            Thread.sleep(forTimeInterval: 7)
        }
        func at(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate { app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
        func drag(_ a: XCUICoordinate, _ b: XCUICoordinate) { a.press(forDuration: 0.05, thenDragTo: b, withVelocity: 500, thenHoldForDuration: 0.1) }
        func say(_ good: Bool, _ what: String) { print("TAP NEW \(good ? "ok" : "FAIL") \(what)") }

        // The first opening puts the welcome behind it; the second is the one to look at.
        open("")
        open("")
        // A slow Mac had not shown the welcome yet when the first opening was shut.
        let nights = app.descendants(matching: .any)["Taraweeh from Makkah"].firstMatch
        if !nights.waitForExistence(timeout: 5) { open("") }
        picture("home")
        say(nights.waitForExistence(timeout: 5), "the Taraweeh of Makkah stands on Home")
        // The surah of the day is the one link that says how many ayahs it has; a press opens it in the mushaf.
        let first = app.links.matching(NSPredicate(format: "label CONTAINS 'ayahs'")).firstMatch
        say(first.exists, "the surah of the day stands \(first.exists ? first.label : "")")
        for _ in 0..<3 where first.exists && first.frame.midY > app.frame.height * 0.8 {
            drag(at(0.5, 0.7), at(0.5, 0.4))
            Thread.sleep(forTimeInterval: 1.5)
        }
        picture("home-day")
        if first.exists {
            at(0, 0).withOffset(CGVector(dx: first.frame.midX, dy: first.frame.midY)).tap()
            Thread.sleep(forTimeInterval: 4)
            picture("home-opened")
            say(!nights.exists, "the surah of the day opens")
            open("")
        }
        drag(at(0.5, 0.7), at(0.5, 0.25))
        Thread.sleep(forTimeInterval: 1.5)
        picture("home-down")
        open("/me")
        picture("me")
        open("/library/makkah")
        picture("years")
        drag(at(0.4, 0.62), at(0.4, 0.42))
        Thread.sleep(forTimeInterval: 2)
        picture("years-down")
        for _ in 0..<3 {
            at(0.66, 0.66).press(forDuration: 0.02, thenDragTo: at(0.34, 0.46), withVelocity: 1400, thenHoldForDuration: 0)
            Thread.sleep(forTimeInterval: 1)
        }
        picture("years-slanted")
        drag(at(0.95, 0.4), at(0.95, 0.58))
        Thread.sleep(forTimeInterval: 2)
        picture("years-marks")
        drag(at(0.65, 0.55), at(0.12, 0.55))
        Thread.sleep(forTimeInterval: 2)
        picture("years-madinah")
        open("/mushaf/300")
        picture("page")
        at(0.5, 0.45).press(forDuration: 1.2)
        Thread.sleep(forTimeInterval: 1)
        picture("ayah-held")
        let mark = app.buttons["Bookmark"]
        say(mark.waitForExistence(timeout: 3), "a held ayah can be marked")
        if mark.exists { mark.tap() }
        open("")
        picture("home-marked")
        open("/mushaf/300")
        let pill = app.buttons["Start listening"]
        say(pill.waitForExistence(timeout: 5), "the pill is Apple's glass \(pill.frame)")
        if pill.exists {
            pill.tap()
            Thread.sleep(forTimeInterval: 0.25)
            picture("pill-sliding")
            Thread.sleep(forTimeInterval: 2)
            picture("pill-asked")
        }
        open("/khutbah")
        picture("khutbahs")
        drag(at(0.5, 0.7), at(0.5, 0.35))
        Thread.sleep(forTimeInterval: 2)
        picture("khutbahs-down")
        at(0.08, 0.095).tap()
        Thread.sleep(forTimeInterval: 3)
        picture("khutbahs-left")
        open("/khutbah/136468")
        picture("khutbah-light")
        open("/duas")
        picture("duas")
        app.terminate()
        app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2/mushaf/3", "START_JS": (env["PAST"] ?? "") + ";localStorage.setItem('mushaf-preview:v2-script','indopak');localStorage.setItem('mushaf-preview:v2-reader',JSON.stringify({v:2,view:'verses',verseSize:34}))"]
        for _ in 0..<2 {
            app.terminate()
            app.launch()
            stands()
        }
        picture("indopak-large")
        app.pinch(withScale: 1.6, velocity: 1.5)
        Thread.sleep(forTimeInterval: 3)
        picture("indopak-larger")
        // The app follows its own setting, not the phone's.
        app.terminate()
        app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2", "START_JS": (env["PAST"] ?? "") + ";localStorage.setItem('mushaf-preview:v2-theme','dark')"]
        // Written after the app has chosen its look: the second launch is dark.
        for _ in 0..<2 {
            app.terminate()
            app.launch()
            stands()
        }
        picture("home-dark")
        open("/khutbah/136468")
        picture("khutbah")
        drag(at(0.5, 0.6), at(0.5, 0.35))
        Thread.sleep(forTimeInterval: 2)
        picture("khutbah-down")
        say(app.state == .runningForeground, "still running")
    }
    @MainActor
    func testTurns() {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        let out = URL(fileURLWithPath: env["OUT"] ?? NSTemporaryDirectory())
        let app = XCUIApplication()
        let watch = """
        ;(()=>{let n=0,p,all=0;addEventListener('touchstart',()=>all++,true);
        for(const k of ['pointerup','pointercancel','touchend','touchcancel','lostpointercapture'])addEventListener(k,e=>all>16&&e.stopImmediatePropagation(),true);
        addEventListener('touchstart',()=>{if(all>16||!window.__swap||++n%2)return;setTimeout(()=>{location.hash='#/2/mushaf/'+(302+(n%4?40:0)+n%7);window.__swaps=(window.__swaps||0)+1},260)},true);
        setInterval(()=>{const r=document.querySelector('.pg-page'),q=r&&r.querySelector(':scope > .qf:not(.pg-side):not(.pg-held)');if(!q)return;window.__swap=true;
        if(!p){p=document.body.appendChild(document.createElement('p'));p.style.cssText='position:fixed;top:12%;left:0;z-index:9999;font:11px sans-serif;color:red;pointer-events:none'}
        const b=q.getBoundingClientRect(),a=r.getBoundingClientRect();p.textContent='TURN page '+q.dataset.n+' off '+Math.round((b.left+b.right-a.left-a.right)/2)+(r.hasAttribute('data-turning')?' turning':' rest')+' swaps '+(window.__swaps||0)},100)})()
        """
        app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2/mushaf/302", "START_JS": (env["PAST"] ?? "") + watch]
        app.launch()
        let said = app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'TURN'")).firstMatch
        guard said.waitForExistence(timeout: 60) else { print("TAP FOUND FAIL turns: no page"); return }
        Thread.sleep(forTimeInterval: 5)
        func at(_ x: Double, _ y: Double = 0.5) -> XCUICoordinate { app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)) }
        let ways: [(String, Double, Double, Double, CGFloat, Double)] = [
            ("flick on", 0.3, 0.8, 0, 2200, 0), ("flick back", 0.8, 0.3, 0, 2200, 0), ("short, let go", 0.4, 0.55, 0, 250, 0),
            ("held part of the way", 0.4, 0.55, 0, 250, 0.7), ("slow on", 0.25, 0.85, 0, 350, 0.4), ("from the edge", 0.01, 0.3, 0, 500, 0.3),
            ("pressed first", 0.6, 0.45, 0.3, 300, 0.5), ("slow back", 0.85, 0.25, 0, 350, 0.4),
        ]
        var bad = 0
        for round in 1...2 {
            for (name, from, to, press, speed, hold) in ways {
                at(from).press(forDuration: press, thenDragTo: at(to), withVelocity: XCUIGestureVelocity(speed), thenHoldForDuration: hold)
                Thread.sleep(forTimeInterval: 1.6)
                let now = said.exists ? said.label : "gone"
                let rests = now.contains(" off 0 rest")
                if !rests {
                    bad += 1
                    try? XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.5)?.write(to: out.appendingPathComponent("turns-\(round)-\(bad).jpg"))
                }
                print("TAP FOUND", rests ? "ok" : "FAIL", "turns \(round) \(name):", now)
            }
        }
        // From the 17th touch the page is never told that the finger has gone: it must go back by itself.
        for i in 1...3 {
            at(0.4).press(forDuration: 0, thenDragTo: at(0.6), withVelocity: 300, thenHoldForDuration: 0.2)
            Thread.sleep(forTimeInterval: 0.7)
            let left = said.label
            Thread.sleep(forTimeInterval: 5)
            let now = said.label
            print("TAP FOUND", now.contains(" off 0 rest") ? "ok" : "FAIL", "turns untold \(i):", left, "then", now)
        }
        print("TAP FOUND END turns, \(bad) of \(2 * ways.count) not at rest")
    }

    /// Reciter, on a mistake's card, stops after the words: the first time, again from where it stopped, and with the
    /// recording left further on (owner, 27 December: it read on into the next ayahs).
    @MainActor
    func testReciter() {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        let out = URL(fileURLWithPath: env["OUT"] ?? NSTemporaryDirectory())
        let app = XCUIApplication()
        let watch = """
        ;localStorage.setItem('mushaf-preview:v2-mistakes','{"18:70":{"page":301,"slips":[{"at":1766800000000,"w":[3],"v":[]}],"right":[],"fixed":[]}}');
        (()=>{const all=new Set(),log=[],P=HTMLMediaElement.prototype,play=P.play;let p,n=0;window.__all=all;
        P.play=function(){if(!all.has(this)){all.add(this);for(const k of ['seeking','seeked','playing','pause','emptied','loadedmetadata'])this.addEventListener(k,()=>this.duration>60&&log.push(k+' '+this.currentTime.toFixed(1)))}log.push('play()');const r=play.call(this);r.then(()=>log.push('began '+this.currentTime.toFixed(1)),()=>log.push('refused'));return r};
        addEventListener('touchstart',()=>{if(document.querySelector('.pg-why-play')&&++n===3)for(const a of all)if(a.duration>60&&a.paused)a.currentTime=Math.min(a.duration-60,a.currentTime+300)},true);
        let ticks=0;setInterval(()=>{const w=document.querySelector('.qf:not(.pg-side) [data-k="18:70:3"]');if(!w)return;
        if(++ticks===200&&!all.size&&!document.querySelector('.pg-why'))w.click();
        if(!p){p=document.body.appendChild(document.createElement('p'));p.style.cssText='position:fixed;top:6%;left:0;width:100%;z-index:9999;font:9px sans-serif;color:red;pointer-events:none'}
        const b=w.getBoundingClientRect(),a=[...all].find(a=>a.duration>60);
        p.textContent='HEAR '+((b.left+b.width/2)/innerWidth).toFixed(4)+' '+((b.top+b.height/2)/innerHeight).toFixed(4)+' '+(a?(a.paused?'still ':'sounding ')+a.currentTime.toFixed(1):'none')+(k=>{if(!k)return '';const c=k.getBoundingClientRect();return ' BTN '+((c.left+c.width/2)/innerWidth).toFixed(4)+' '+((c.top+c.height/2)/innerHeight).toFixed(4)})([...document.querySelectorAll('.pg-why-play button')].pop())+' | '+log.slice(-14).join(', ')},200)})()
        """
        app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2/recite/301", "START_JS": (env["PAST"] ?? "") + watch]
        // The first opening only puts the mistake where the second one reads it.
        app.launch()
        Thread.sleep(forTimeInterval: 15)
        app.terminate()
        app.launch()
        let said = app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'HEAR'")).firstMatch
        guard said.waitForExistence(timeout: 60) else { print("TAP FOUND FAIL reciter: no page"); return }
        Thread.sleep(forTimeInterval: 5)
        let spot = said.label.split(separator: " ")
        // Where the page says its button is: asked for by its name, the simulator does not find it on the card.
        func button() -> XCUICoordinate? {
            guard let at = said.label.components(separatedBy: "BTN ").dropFirst().first?.split(separator: " "), at.count > 1, let x = Double(at[0]), let y = Double(at[1]) else { return nil }
            return app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y))
        }
        app.coordinate(withNormalizedOffset: CGVector(dx: Double(spot[1]) ?? 0.5, dy: Double(spot[2]) ?? 0.5)).tap()
        for _ in 0..<40 where button() == nil { Thread.sleep(forTimeInterval: 1.5) }
        guard button() != nil else {
            try? XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.5)?.write(to: out.appendingPathComponent("reciter-none.jpg"))
            print("TAP FOUND FAIL reciter: no card", said.label); return
        }
        for round in 1...4 {
            button()?.tap()
            Thread.sleep(forTimeInterval: round == 1 ? 25 : 14)
            let now = said.label
            print("TAP FOUND", now.contains(" still ") ? "ok" : "FAIL", "reciter \(round):", now)
            if !now.contains(" still ") { button()?.tap(); Thread.sleep(forTimeInterval: 2) }
        }
        try? XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.5)?.write(to: out.appendingPathComponent("reciter.jpg"))
        print("TAP FOUND END reciter")
    }

    /// Scrolled down under a recitation, the tabs draw in to one button with the recitation beside it, and come out again.
    @MainActor
    func testFoundShrink() {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        let out = URL(fileURLWithPath: env["OUT"] ?? NSTemporaryDirectory())
        let app = XCUIApplication()
        func picture(_ name: String) {
            try? XCUIScreen.main.screenshot().image.jpegData(compressionQuality: 0.5)?.write(to: out.appendingPathComponent("shrink-" + name + ".jpg"))
        }
        func say(_ good: Bool, _ what: String) { print("TAP FOUND \(good ? "ok" : "FAIL") shrink: \(what)") }
        // The last things the page heard, in small print for `shut`.
        let heard = """
        ;setTimeout(()=>{const l=[],p=document.body.appendChild(document.createElement('p'));p.style.cssText='position:fixed;top:12%;left:2px;z-index:9999;font-size:5px;opacity:.6;pointer-events:none';\
        const n=k=>e=>{const t=e.target;l.push(Math.round(performance.now())+' '+k+' '+(t&&t.getAttribute?t.getAttribute('aria-label')||t.className?.baseVal||t.className||t.tagName:'')+' '+location.hash+' '+history.length);p.textContent='HEARD '+l.slice(-7).join(' | ')};\
        for(const k of ['pointerdown','pointerup','pointercancel','click'])addEventListener(k,n(k),true);for(const k of ['popstate','hashchange'])addEventListener(k,n(k))},3000)
        """
        func open(_ route: String) {
            app.terminate()
            app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2" + route, "START_JS": (env["PAST"] ?? "") + ";setTimeout(()=>/reciter/.test(location.hash)&&document.querySelectorAll('.sh-surah')[1]?.click(),9000)" + heard]
            app.launch()
            Thread.sleep(forTimeInterval: 14)
        }
        let bar = app.buttons["now-bar"].firstMatch
        /// Known once the app is open.
        var screen = CGRect.null
        /// The bar beside the one button (`small`), or above the whole row of tabs.
        func look(_ name: String, small: Bool) {
            Thread.sleep(forTimeInterval: 1.5)
            // A slow Mac may still be scrolling: how long it took is said.
            let from = Date()
            var at = CGRect.null, right = false
            repeat {
                at = bar.exists ? bar.frame : .null
                let foot = screen.maxY - at.midY
                right = !at.isNull && (small ? foot < 70 && at.minX > 70 : foot > 90 && at.minX < 60)
                if !right { Thread.sleep(forTimeInterval: 0.3) }
            } while !right && Date().timeIntervalSince(from) < 6
            picture(name)
            say(right, "\(name) after \(Int(Date().timeIntervalSince(from) * 1000 + 1500)) ms \(at), tabs \(app.tabBars.buttons.allElementsBoundByIndex.map { $0.frame })")
        }
        open("")
        open("/reciter/juhany-hafs")
        screen = app.frame
        guard bar.waitForExistence(timeout: 60) else { picture("nothing"); return say(false, "nothing plays") }
        app.tabBars.buttons["Home"].firstMatch.tap()
        look("home", small: false)
        for n in 1...3 {
            app.swipeUp(velocity: 700)
            look("down-\(n)", small: true)
            app.swipeDown(velocity: 700)
            app.swipeDown(velocity: 700)
            look("up-\(n)", small: false)
        }
        // Down, up and down again before the tabs have come to rest (owner, 26 December).
        for n in 1...3 {
            app.swipeUp(velocity: .fast)
            app.swipeDown(velocity: .slow)
            app.swipeUp(velocity: .fast)
            look("again-\(n)", small: true)
        }
        // Up again a little, not to the head of the page: the one button stays, and the bar beside it.
        app.swipeUp(velocity: .fast)
        app.swipeUp(velocity: .fast)
        app.swipeDown(velocity: .slow)
        look("part-up", small: true)
        // The one button brings the tabs out again.
        app.swipeUp(velocity: 700)
        look("down-4", small: true)
        app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: 45, dy: screen.maxY - 45)).tap()
        look("button", small: false)
        /// The arrow closes it. Once it did not: what the page heard of the tap is said (START_JS).
        func shut(_ close: XCUIElement, _ when: String) {
            close.tap()
            let gone = close.waitForNonExistence(timeout: 5)
            let heard = app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'HEARD'")).firstMatch
            say(gone, "the arrow, \(when), closes the player: \(gone ? "" : heard.exists ? heard.label : "nothing heard")")
            if !gone { picture("arrow-" + when); close.tap(); print("TAP FOUND a second tap closes it: \(close.waitForNonExistence(timeout: 5))") }
            Thread.sleep(forTimeInterval: 1)
        }
        /// A tap on the bar opens the player, and closing it brings the tabs back.
        func player(_ when: String) {
            print("TAP FOUND bar \(when): hittable \(bar.isHittable) \(bar.frame)")
            bar.tap()
            Thread.sleep(forTimeInterval: 3)
            picture("player-" + when)
            let close = app.webViews.buttons["Close player"].firstMatch
            say(!bar.exists && close.exists, "a tap on the bar, \(when), opens the player")
            if close.exists { shut(close, when) }
        }
        player("full, before the reader")
        app.swipeUp(velocity: 700)
        player("small, before the reader")
        look("closed", small: false)
        // Into the reader and back: one bar over the tabs, not two and not across them, and it still answers.
        app.tabBars.buttons["Mushaf"].firstMatch.tap()
        Thread.sleep(forTimeInterval: 4)
        picture("reader")
        // The reader's own Home, at the left of its bar.
        app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: 74, dy: screen.maxY - 62)).tap()
        look("back", small: false)
        player("full, after the reader")
        for n in 6...8 {
            app.tabBars.buttons["Mushaf"].firstMatch.tap()
            Thread.sleep(forTimeInterval: 4)
            app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: 74, dy: screen.maxY - 62)).tap()
            Thread.sleep(forTimeInterval: 2)
            // From the head: at the foot of Home there is too little left to scroll.
            for _ in 0..<3 { app.swipeDown(velocity: 900) }
            app.swipeUp(velocity: 700)
            look("down-\(n)", small: true)
            player("small, after the reader \(n)")
        }
        look("last", small: false)
        for n in 1...8 where bar.waitForExistence(timeout: 10) {
            bar.tap()
            Thread.sleep(forTimeInterval: n.isMultiple(of: 2) ? 1 : 2.5)
            let close = app.webViews.buttons["Close player"].firstMatch
            if close.waitForExistence(timeout: 10) { shut(close, "time \(n)") }
        }
        print("TAP FOUND END shrink")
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
        // Opened once and shut: the first opening shows the welcome pages, whatever it is told.
        app.launchEnvironment = ["START_URL": "http://localhost:4173/mushaf-preview/#/2", "START_JS": env["PAST"] ?? ""]
        app.launch()
        Thread.sleep(forTimeInterval: 14)
        for top in ["", "1"] {
            for route in (env["SCREENS"] ?? "").split(separator: " ").map(String.init).prefix(top == "1" ? 3 : 99) {
                // Taken before the simulator broke down: this is the run after.
                let last = "pad\(top.isEmpty ? "" : "-top")-side\(route.replacingOccurrences(of: "/", with: "_")).jpg"
                if FileManager.default.fileExists(atPath: out.appendingPathComponent(last).path) { continue }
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
