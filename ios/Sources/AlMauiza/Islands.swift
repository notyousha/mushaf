import UIKit
import UIKit.UIGestureRecognizerSubclass

/// One control on it, as the web side describes it (src/native/glass.ts, Piece).
struct Piece: Decodable, Equatable {
    var icon: String?
    var title: String?
    var sub: String?
    var end: String?
    var label: String
    var on: Bool
    var off: Bool
    /// Works while it is held down, not on a tap.
    var hold: Bool?
    /// Loading what it needs.
    var busy: Bool?
    /// The icon follows the title.
    var after: Bool?
    var x: CGFloat
    var w: CGFloat
}

/// A bar, switch or slider of the web app and where it stands (src/native/glass.ts, Island).
struct Island: Decodable, Equatable {
    var id: Int
    var kind: String
    var x: CGFloat
    var y: CGFloat
    var w: CGFloat
    var h: CGFloat
    var r: CGFloat
    var fixed: Bool
    var dark: Bool
    var pieces: [Piece]
    /// The reader's play button.
    var play: Bool?
    /// Under a sheet that leaves this bar in sight.
    var under: Bool?
    var value: Float?
    var max: Float?
    /// The web drew it until this moment: it takes that one's place at once.
    var swap: Bool?
    /// A slider's own colour, to 255.
    var tint: [CGFloat]?
    /// The recording pill's deeper shade.
    var deep: [CGFloat]?

    var frame: CGRect { CGRect(x: x, y: y, width: w, height: h) }
    /// The same but for where it stands and what is chosen: the view can be kept.
    func sameMake(as other: Island) -> Bool {
        kind == other.kind && fixed == other.fixed && (kind == "bar" || pieces.count == other.pieces.count)
    }
}

/// A sideways pull that says how far it has gone: "down", "move", then "up". Taken away from the finger, it ends where it began.
final class Pull: UIPanGestureRecognizer {
    var moved: (CGFloat, String) -> Void = { _, _ in }

    init() {
        super.init(target: nil, action: nil)
        addTarget(self, action: #selector(pulled))
    }

    #if DEBUG
    /// What became of the last pulls, read by the finger test.
    static var told: [String] = []
    #endif

    /// Where the finger came down. On a busy phone, as the app opens, a whole slide comes at once and its translation is nought.
    private var from: CGFloat = 0

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
        if numberOfTouches == 0, let touch = touches.first { from = touch.location(in: nil).x }
        super.touchesBegan(touches, with: event)
    }

    @objc private func pulled() {
        let x = location(in: nil).x - from
        #if DEBUG
        Self.told.append("\(state.rawValue):\(Int(x))\(view?.window == nil ? " off screen" : "")")
        view?.accessibilityValue = Self.told.suffix(40).joined(separator: " ")
        #endif
        switch state {
        case .began: moved(x, "down")
        case .changed: moved(x, "move")
        default: moved(state == .ended ? x : 0, "up")
        }
    }
}

/// Lets every touch through that is not on one of its controls.
final class PassThroughView: UIView {
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        let hit = super.hitTest(point, with: event)
        return hit === self ? nil : hit
    }
}

/// Draws the web app's bars, switches and sliders in Liquid Glass. Those fixed to the screen lie over the web view;
/// the rest live inside its scroll view, in the page's own coordinates, so they move with the page exactly.
@MainActor
final class IslandLayer {
    let overlay = PassThroughView()
    private weak var scroll: UIScrollView?
    private var drawn: [Int: (island: Island, view: UIView)] = [:]
    private var icons: [String: UIImage] = [:]
    private var dim: [Int: CGFloat] = [:]
    var press: (Int, Int) -> Void = { _, _ in }
    var hold: (Int, Int, Bool) -> Void = { _, _, _ in }
    var slide: (Int, Float, String) -> Void = { _, _, _ in }
    var nowFrame: () -> CGRect? = { nil }
    /// Whether the now-playing bar is on its way back, so a leaving play button may grow into it.
    var nowReturns: () -> Bool = { false }
    /// The now-playing bar's own words and buttons. There is one of them: it goes to whichever glass is the bar.
    var nowWords: () -> UIView? = { nil }
    /// The now-playing bar. It was Apple's accessory to the tab bar, taken off and put on again at each visit to the reader:
    /// it came back grey, and beside a full tab bar it lay down across the tabs (owner, 25 December). Now the reader's play
    /// button becomes it and it becomes the button, one piece of glass all the way.
    private var nowBar: UIVisualEffectView?
    /// The play button on its way back to being the bar.
    private var growing: UIVisualEffectView?
    /// The bar as it was when the tab bar went, until the reader's play button takes over from it.
    private var standIn: UIVisualEffectView?
    private var hasPlay: Bool { !still && drawn.values.contains { $0.island.play == true } }

    /// The bar is to be there. `rising`: the tab bar is coming up from the foot, and it comes with it.
    func showNow(rising: Bool, waited: Bool = false) {
        guard let at = nowFrame() else { return }
        guard nowBar == nil else { return moveNow() }
        guard growing == nil else { return }
        if hasPlay, !waited {
            // The play button is about to become it. Should it go some other way, the bar still comes.
            Task { [weak self] in
                try? await Task.sleep(for: .seconds(1))
                guard let self, self.nowReturns() else { return }
                self.showNow(rising: false, waited: true)
            }
            return
        }
        let effect = UIGlassEffect(style: .regular)
        effect.isInteractive = true
        let g = UIVisualEffectView(effect: effect)
        g.cornerConfiguration = .capsule()
        g.frame = at
        nowBar = g
        overlay.addSubview(g)
        addWords(to: g, size: at.size, alpha: 1)
        guard !still else { return }
        if rising, let h = overlay.window?.bounds.height {
            g.transform = .init(translationX: 0, y: h - at.minY + 20)
            UIView.animate(springDuration: 0.4, bounce: 0, options: .allowUserInteraction) { g.transform = .identity }
        } else {
            g.effect = nil
            g.layoutIfNeeded()
            UIView.animate(withDuration: 0.25, delay: 0, options: .allowUserInteraction) { g.effect = effect }
        }
    }

    /// To where the tab bar has moved.
    func moveNow(gliding: Bool = false) {
        guard let g = nowBar, let at = nowFrame(), g.bounds.size != at.size || g.center != CGPoint(x: at.midX, y: at.midY) else { return }
        let move = {
            g.bounds.size = at.size
            g.center = CGPoint(x: at.midX, y: at.midY)
        }
        guard gliding, !still else { return move() }
        UIView.animate(springDuration: 0.25, bounce: 0, options: .allowUserInteraction) {
            move()
            g.layoutIfNeeded()
        }
    }

    /// The bar goes: in to the reader's play button (`becomes`), or down with the tab bar.
    func hideNow(becomes: Bool) {
        if let g = growing {
            growing = nil
            melt(g)
        }
        guard let g = nowBar else { return }
        nowBar = nil
        g.isUserInteractionEnabled = false
        guard becomes, !still, !hasPlay else {
            guard !still, let h = overlay.window?.bounds.height else { return g.removeFromSuperview() }
            UIView.animate(springDuration: 0.3, bounce: 0) { g.transform = .init(translationX: 0, y: h - g.frame.minY + 20) } completion: { _ in g.removeFromSuperview() }
            return
        }
        standIn?.removeFromSuperview()
        standIn = g
        // No play button came after all.
        Task { [weak self, weak g] in
            try? await Task.sleep(for: .seconds(2.5))
            guard let self, let g, self.standIn === g else { return }
            self.standIn = nil
            self.melt(g)
        }
    }

    #if DEBUG
    /// How far the now-playing bar stands above the tabs (scripts/iphone/moves.js).
    func tellNow(above place: @escaping () -> CGRect?) {
        Task { [weak self] in
            try? await Task.sleep(for: .seconds(1.6))
            guard let self, self.nowReturns(), self.nowFrame() != nil, let tabs = place(), tabs.width > 120 else { return }
            let gap = self.nowBar.map { tabs.minY - $0.frame.maxY } ?? -999
            let words = self.nowBar?.contentView.subviews.map { $0.layer.presentation()?.opacity ?? -1 } ?? []
            let others = self.overlay.subviews.filter { $0 is UIVisualEffectView && $0 !== self.nowBar && $0.frame.intersects(self.nowBar?.frame ?? .null) }.count
            print("SAY now", gap > 4 && gap < 20 && words == [1] && others == 0 ? "ok" : "FAIL", "the bar stands above the tabs by", gap, "its words", words, "other glass there", others)
            fflush(stdout)
        }
    }
    #endif

    /// The tab bar's own glass, held where it was until the reader's bar takes over from it.
    private var barStandIn: UIVisualEffectView?
    /// Where the tab bar stands, in the window: the reader's bar comes out of it and goes back in to it.
    private var barFrame: CGRect?
    /// Whether the tab bar is on its way back, so the reader's bar may grow in to it.
    var barReturns: () -> Bool = { false }
    /// The reader's bar is up and came out of the tab bar.
    var hasFoot: Bool { !still && barFrame != nil && footStands }
    /// The reader's bar is up, wherever it came from.
    var footStands: Bool { drawn.values.contains { atFoot($0.island) } }

    /// The tabs as the bar has them now, for the glass that stands in for it.
    var barLook: () -> (tabs: [(title: String, tab: AppTab)], chosen: Int, arabic: Bool) = { ([], 0, false) }
    /// Where the reader's bar stood as it left, and when.
    private var footLeft: (at: CGRect, when: Date)?
    /// Where the reader's bar stands, or stood a moment ago: the tab bar itself grows out of that place. A picture of it that
    /// grew there first had to be exchanged for the bar, and the exchange was seen (owner's films, 25 December).
    var footAt: CGRect? {
        guard !still, barFrame != nil else { return nil }
        if let at = around(drawn.values.map(\.island).filter(atFoot).map(\.frame)) { return at }
        return footLeft.flatMap { Date().timeIntervalSince($0.when) < 0.4 ? $0.at : nil }
    }

    /// The reader's bars go as the tab bar comes, not when the page has got round to saying so: it showed through them meanwhile.
    func giveWay() {
        for (id, d) in drawn where atFoot(d.island) || d.island.play == true || d.island.kind == "pill" {
            drawn[id] = nil
            dim[id] = nil
            #if DEBUG
            if d.island.pieces.contains(where: { $0.end != nil }) { Pull.told.append("bar left") }
            #endif
            if atFoot(d.island) { melt(d.view) } else { leave(d.view, d.island) }
        }
    }

    private func around(_ all: [CGRect]) -> CGRect? {
        all.dropFirst().reduce(all.first) { $0?.union($1) }
    }

    private func names(_ size: CGSize) -> [UIView] {
        let (tabs, chosen, arabic) = barLook()
        let dark = overlay.traitCollection.userInterfaceStyle == .dark
        let row = UIStackView(arrangedSubviews: tabs.enumerated().map { n, tab in
            let picture = UIImageView(image: tab.tab.icon(open: n == chosen, dark: dark))
            picture.contentMode = .center
            let title = UILabel()
            title.text = tab.title
            title.font = .systemFont(ofSize: 10, weight: .medium)
            title.textAlignment = .center
            let one = UIStackView(arrangedSubviews: [picture, title])
            one.axis = .vertical
            one.spacing = -1
            title.textColor = .label
            return one
        })
        row.distribution = .fillEqually
        row.alignment = .center
        row.semanticContentAttribute = arabic ? .forceRightToLeft : .forceLeftToRight
        row.frame = CGRect(origin: .zero, size: size).insetBy(dx: 8, dy: 0)
        // The grey behind the chosen one, 77 by 54 in a bar 62 high: measured on Apple's own, so nothing jumps at the tap.
        let cell = row.frame.width / CGFloat(max(tabs.count, 1))
        let place = CGFloat(arabic ? tabs.count - 1 - chosen : chosen)
        let grey = UIView(frame: CGRect(x: row.frame.minX + cell * (place + 0.5) - 38.5, y: 4, width: 77, height: size.height - 8))
        grey.backgroundColor = .tertiarySystemFill
        grey.layer.cornerRadius = grey.frame.height / 2
        return [grey, row]
    }

    func holdBar(at frame: CGRect) {
        guard !still, barStandIn == nil, !drawn.values.contains(where: { atFoot($0.island) }) else { return }
        barFrame = frame
        let g = UIVisualEffectView(effect: UIGlassEffect(style: .regular))
        g.cornerConfiguration = .capsule()
        g.frame = frame
        g.isUserInteractionEnabled = false
        for v in names(frame.size) { g.contentView.addSubview(v) }
        overlay.addSubview(g)
        barStandIn = g
        // The tabs' names stay on it until the reader's bar is there to come out of it: without them it lay empty.
        Task { [weak self, weak g] in
            try? await Task.sleep(for: .seconds(2.5))
            guard let self, let g, self.barStandIn === g else { return }
            self.dropBar()
        }
    }

    /// Nothing came out of it, or the tab bar itself is back.
    func dropBar() {
        guard let g = barStandIn else { return }
        barStandIn = nil
        UIView.animate(withDuration: 0.2) {
            g.effect = nil
            g.contentView.alpha = 0
        } completion: { _ in g.removeFromSuperview() }
    }

    /// One of the reader's bars at the foot of the screen; the play button has the now-playing bar to come out of.
    private func atFoot(_ i: Island) -> Bool {
        guard i.fixed, i.play != true, i.kind == "bar", let h = overlay.window?.bounds.height else { return false }
        return i.frame.minY > h - 170
    }

    /// Each bar's own share of the tab bar: together they cover it from end to end.
    private func share(of i: Island, among all: [Island]) -> CGRect? {
        guard let bar = barFrame, atFoot(i) else { return nil }
        let foot = all.filter(atFoot)
        guard let left = foot.map(\.frame.minX).min(), let right = foot.map(\.frame.maxX).max(), right > left else { return nil }
        let k = bar.width / (right - left)
        return CGRect(x: bar.minX + (i.frame.minX - left) * k, y: bar.minY, width: i.frame.width * k, height: bar.height)
    }

    @discardableResult
    private func addWords(to g: UIVisualEffectView, size: CGSize, alpha: CGFloat) -> UIView? {
        guard let words = nowWords() else { return nil }
        words.layer.removeAllAnimations()
        words.frame = CGRect(origin: .zero, size: size)
        words.backgroundColor = .clear
        words.alpha = alpha
        words.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        g.contentView.clipsToBounds = true
        g.contentView.addSubview(words)
        return words
    }

    init(scroll: UIScrollView) {
        self.scroll = scroll
        overlay.backgroundColor = .clear
    }

    func add(icon key: String, png: String) {
        guard let data = Data(base64Encoded: png), let image = UIImage(data: data, scale: 3) else { return }
        icons[key] = image.withRenderingMode(.alwaysTemplate)
        // Whoever was drawn without it.
        for (_, d) in drawn where d.island.pieces.contains(where: { $0.icon == key }) { fill(d.view, d.island) }
    }

    func show(_ islands: [Island]) {
        let ids = Set(islands.map(\.id))
        let were = drawn.values.map(\.island)
        let returns = !still && barReturns()
        var left: [CGRect] = []
        for (id, d) in drawn where !ids.contains(id) {
            drawn[id] = nil
            dim[id] = nil
            #if DEBUG
            if d.island.pieces.contains(where: { $0.end != nil }) { Pull.told.append("bar left") }
            #endif
            if returns, atFoot(d.island) {
                left.append(d.island.frame)
                melt(d.view)
            } else {
                leave(d.view, d.island)
            }
        }
        if let at = around(left) { footLeft = (at, Date()) }
        let held = barStandIn
        let comes = held != nil && islands.contains(where: atFoot)
        #if DEBUG
        if islands.contains(where: atFoot), !were.contains(where: atFoot) { tell(held) }
        #endif
        for i in islands {
            if let d = drawn[i.id], d.island.sameMake(as: i) {
                if d.island == i { continue }
                if i.kind == "pill", !still {
                    // Alone at the foot of the page while it listens: it glides to the middle, and back among the others.
                    UIView.animate(springDuration: 0.42, bounce: 0.08, options: .allowUserInteraction) { place(d.view, i) }
                } else {
                    place(d.view, i)
                }
                drawn[i.id] = (i, d.view)
                fill(d.view, i)
            } else {
                drawn[i.id]?.view.removeFromSuperview()
                #if DEBUG
                if i.pieces.contains(where: { $0.end != nil }) { Pull.told.append("bar made") }
                #endif
                let v = make(i)
                place(v, i)
                (i.fixed ? overlay : scroll)?.addSubview(v)
                drawn[i.id] = (i, v)
                fill(v, i)
                arrive(v, i, outOf: comes ? share(of: i, among: islands) : nil)
            }
        }
        if comes {
            barStandIn = nil
            // Its glass is now that of the bars themselves; its names go as their buttons come.
            if let held {
                held.effect = nil
                overlay.bringSubviewToFront(held)
                UIView.animate(withDuration: 0.16) { held.contentView.alpha = 0 } completion: { _ in held.removeFromSuperview() }
            }
        }
    }

    #if DEBUG
    /// Where the reader's bars stand on the screen once they should have landed (scripts/iphone/bar.js).
    private func tell(_ held: UIView?) {
        print("SAY bar came", held == nil ? "BY ITSELF, no stand-in" : "out of the tab bar")
        fflush(stdout)
        Task { [weak self, weak held] in
            try? await Task.sleep(for: .seconds(1.2))
            guard let self else { return }
            let bars = self.drawn.values.filter { self.atFoot($0.island) }.map { d in
                let at = d.view.layer.presentation()?.frame ?? d.view.frame
                let off = abs(at.minX - d.island.frame.minX) + abs(at.width - d.island.frame.width)
                let seen = d.view as? UIVisualEffectView
                return "off \(Int(off)) of \(Int(d.island.frame.width)) icons \(seen?.contentView.subviews.map { $0.layer.presentation()?.opacity ?? -1 } ?? [])"
            }
            print("SAY bar", held?.superview == nil ? "alone" : "UNDER THE STAND-IN", bars.joined(separator: " | "))
            fflush(stdout)
        }
    }
    #endif

    /// By centre and size, never by frame, which means nothing while the view is still moving in.
    private func place(_ v: UIView, _ i: Island) {
        v.bounds.size = i.frame.size
        v.center = CGPoint(x: i.frame.midX, y: i.frame.midY)
    }

    private var still: Bool { UIAccessibility.isReduceMotionEnabled }

    /// How far a bar fixed to the screen has to go to be off its nearer edge; nil for one that belongs to the page.
    private func away(_ i: Island) -> CGAffineTransform? {
        guard i.fixed, !still, let h = overlay.window?.bounds.height else { return nil }
        if i.frame.maxY < 170 { return .init(translationX: 0, y: -i.frame.maxY - 20) }
        if i.frame.minY > h - 170 { return .init(translationX: 0, y: h - i.frame.minY + 20) }
        return nil
    }

    /// The reader's play button is the now-playing bar drawn in to a circle, and goes back to being it. Other bars fixed
    /// to the screen slide in from its edge. The rest come and go by glass's own effect, not by fading, which would grey it.
    private func arrive(_ v: UIView, _ i: Island, outOf bar: CGRect? = nil) {
        if i.swap == true {
            // Its words are drawn a frame or two after it: until then the web's own is seen, not an empty glass.
            v.alpha = 0
            v.layoutIfNeeded()
            Task { [weak v] in
                try? await Task.sleep(for: .seconds(0.06))
                UIView.performWithoutAnimation { v?.alpha = 1 }
            }
            return
        }
        // Only out of the bar itself: from the player it is not there, and the button came across the bars from where it had been.
        if i.play == true, !still, standIn != nil, let from = nowFrame(), let g = v as? UIVisualEffectView {
            g.bounds.size = from.size
            g.center = CGPoint(x: from.midX, y: from.midY)
            standIn?.removeFromSuperview()
            standIn = nil
            let icons = g.contentView.subviews
            for x in icons { x.alpha = 0 }
            let words = addWords(to: g, size: from.size, alpha: 1)
            UIView.animate(springDuration: 0.5, bounce: 0.12) { place(g, i) }
            UIView.animate(withDuration: 0.16) { words?.alpha = 0 } completion: { [weak g] _ in
                // They may be on the bar again by now.
                if let g, words?.superview === g.contentView, self.growing !== g { words?.removeFromSuperview() }
            }
            UIView.animate(withDuration: 0.2, delay: 0.2) { for x in icons { x.alpha = 1 } }
            return
        }
        if let bar, let g = v as? UIVisualEffectView {
            g.bounds.size = bar.size
            g.center = CGPoint(x: bar.midX, y: bar.midY)
            let icons = g.contentView.subviews
            for x in icons { x.alpha = 0 }
            UIView.animate(springDuration: 0.5, bounce: 0.14, options: .allowUserInteraction) { place(g, i) }
            UIView.animate(withDuration: 0.22, delay: 0.16, options: .allowUserInteraction) { for x in icons { x.alpha = 1 } }
            return
        }
        if let off = away(i) {
            v.transform = off
            UIView.animate(springDuration: 0.5, bounce: 0.12, options: .allowUserInteraction) { v.transform = .identity }
            return
        }
        guard let g = v as? UIVisualEffectView, let effect = g.effect else {
            v.alpha = 0
            UIView.animate(withDuration: 0.2) { v.alpha = 1 }
            return
        }
        // The words are there at once and the glass forms round them: faded in after it, they left it empty on a busy phone.
        g.effect = nil
        g.layoutIfNeeded()
        UIView.animate(withDuration: 0.25) { g.effect = effect }
    }

    /// Gives its place to the tab bar, which comes up beneath it.
    private func melt(_ v: UIView) {
        v.isUserInteractionEnabled = false
        UIView.animate(withDuration: 0.12) {
            (v as? UIVisualEffectView)?.effect = nil
            (v as? UIVisualEffectView)?.contentView.alpha = 0
        } completion: { _ in v.removeFromSuperview() }
    }

    private func leave(_ v: UIView, _ i: Island) {
        v.isUserInteractionEnabled = false
        // One bar only: a second would be forgotten where it lay, empty, over whatever screen came next.
        if i.play == true, !still, nowBar == nil, growing == nil, nowReturns(), let to = nowFrame(), let g = v as? UIVisualEffectView {
            let icons = g.contentView.subviews.filter { $0 !== nowWords() }
            growing = g
            overlay.bringSubviewToFront(g)
            let words = addWords(to: g, size: g.bounds.size, alpha: 0)
            UIView.animate(withDuration: 0.14) { for x in icons { x.alpha = 0 } }
            UIView.animate(withDuration: 0.2, delay: 0.16) { words?.alpha = 1 }
            UIView.animate(springDuration: 0.4, bounce: 0) {
                // The app's own look from here on, whatever the paper's was.
                g.overrideUserInterfaceStyle = .unspecified
                g.contentView.alpha = 1
                g.bounds.size = to.size
                g.center = CGPoint(x: to.midX, y: to.midY)
            } completion: { [weak self] _ in
                guard let self, self.growing === g else { return }
                self.growing = nil
                for x in icons { x.removeFromSuperview() }
                // A recitation that ended on the way leaves no bar.
                guard self.nowReturns(), self.nowFrame() != nil else { return self.melt(g) }
                self.nowBar = g
                g.isUserInteractionEnabled = true
                self.moveNow(gliding: true)
            }
            return
        }
        if let off = away(i) {
            UIView.animate(springDuration: 0.3, bounce: 0) { v.transform = off } completion: { _ in v.removeFromSuperview() }
            return
        }
        // What belonged to the page goes where it stood: the next screen's scroll begins at 0 and took it along.
        if !i.fixed, let from = v.superview, from !== overlay {
            let at = overlay.convert(v.center, from: from)
            overlay.addSubview(v)
            v.center = at
        }
        UIView.animate(withDuration: 0.16) {
            if let g = v as? UIVisualEffectView {
                g.effect = nil
                g.contentView.alpha = 0
            } else {
                v.alpha = 0
            }
        } completion: { _ in
            v.removeFromSuperview()
        }
    }

    private func make(_ i: Island) -> UIView {
        switch i.kind {
        case "segment":
            let s = UISegmentedControl(items: i.pieces.map { $0.title ?? "" })
            s.addAction(UIAction { [weak self, weak s] _ in
                guard let s else { return }
                self?.press(i.id, s.selectedSegmentIndex)
            }, for: .valueChanged)
            // On grey glass of its own: the control alone lets a busy scene straight through behind its words.
            let effect = UIGlassEffect(style: .regular)
            effect.tintColor = .systemGray.withAlphaComponent(0.45)
            let g = UIVisualEffectView(effect: effect)
            s.frame = g.contentView.bounds
            s.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            g.contentView.addSubview(s)
            return g
        case "slider":
            let s = UISlider()
            // Time and years run left to right in Arabic too, as the page's own do.
            s.semanticContentAttribute = .forceLeftToRight
            s.minimumValue = 0
            s.addAction(UIAction { [weak self, weak s] _ in s.map { self?.slide(i.id, $0.value, "down") } }, for: .touchDown)
            s.addAction(UIAction { [weak self, weak s] _ in s.map { self?.slide(i.id, $0.value.rounded(), "move") } }, for: .valueChanged)
            s.addAction(UIAction { [weak self, weak s] _ in s.map { self?.slide(i.id, $0.value.rounded(), "up") } }, for: [.touchUpInside, .touchUpOutside, .touchCancel])
            return s
        case "lens":
            // The numbers of the page run beneath it; the chosen one is written on it, as clear glass washes out what it covers.
            let g = UIVisualEffectView(effect: UIGlassEffect(style: .clear))
            let l = UILabel(frame: g.contentView.bounds)
            l.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            l.textAlignment = .center
            l.font = .monospacedDigitSystemFont(ofSize: 19, weight: .semibold)
            l.isAccessibilityElement = false
            g.contentView.addSubview(l)
            return g
        case "pill":
            let p = PillGlass()
            p.toggle = { [weak self] in self?.press(i.id, 0) }
            return p
        default:
            let effect = UIGlassEffect(style: .regular)
            effect.isInteractive = true
            let g = UIVisualEffectView(effect: effect)
            return g
        }
    }

    private func fill(_ view: UIView, _ i: Island) {
        view.overrideUserInterfaceStyle = i.dark ? .dark : .light
        view.isUserInteractionEnabled = i.under != true && i.kind != "lens"
        if let p = view as? PillGlass {
            p.show(on: i.pieces.first?.on ?? false, busy: i.pieces.first?.busy ?? false, label: i.pieces.first?.label ?? "", ink: Self.colour(i.tint) ?? .label, deep: Self.colour(i.deep))
            return
        }
        let shade: CGFloat = i.under == true ? 0.4 : 1
        if let g = view as? UIVisualEffectView, dim[i.id] ?? 1 != shade {
            dim[i.id] = shade
            UIView.animate(withDuration: 0.25) { g.contentView.alpha = shade }
        }
        if let g = view as? UIVisualEffectView, let s = g.contentView.subviews.first as? UISegmentedControl {
            g.cornerConfiguration = .capsule()
            for (n, p) in i.pieces.enumerated() {
                if let key = p.icon, let image = icons[key] {
                    image.accessibilityLabel = p.label
                    s.setImage(image, forSegmentAt: n)
                } else {
                    s.setTitle(p.title ?? p.label, forSegmentAt: n)
                }
                if p.on, s.selectedSegmentIndex != n { s.selectedSegmentIndex = n }
            }
        } else if let s = view as? UISlider {
            s.maximumValue = i.max ?? 1
            s.minimumTrackTintColor = Self.colour(i.tint) ?? .mauizaGold
            if !s.isTracking { s.setValue(i.value ?? 0, animated: false) }
        } else if i.kind == "lens", let g = view as? UIVisualEffectView {
            g.cornerConfiguration = .corners(radius: .fixed(i.r))
            (g.contentView.subviews.first as? UILabel)?.text = i.pieces.first?.title
        } else if let g = view as? UIVisualEffectView {
            g.cornerConfiguration = i.r >= i.h / 2 - 1 ? .capsule() : .corners(radius: .fixed(i.r))
            // A bar that gains or loses a button stays the same piece of glass.
            for n in g.contentView.subviews.count..<max(g.contentView.subviews.count, i.pieces.count) {
                let b = UIButton(configuration: .plain())
                b.addAction(UIAction { [weak self] _ in self?.press(i.id, n) }, for: .touchUpInside)
                for (down, event) in [(true, UIControl.Event.touchDown), (false, [.touchUpInside, .touchUpOutside, .touchCancel])] {
                    b.addAction(UIAction { [weak self] _ in
                        guard let now = self?.drawn[i.id]?.island.pieces, n < now.count, now[n].hold == true else { return }
                        self?.hold(i.id, n, down)
                    }, for: event)
                }
                g.contentView.addSubview(b)
            }
            for b in g.contentView.subviews.dropFirst(i.pieces.count) { b.removeFromSuperview() }
            for (n, b) in g.contentView.subviews.compactMap({ $0 as? UIButton }).enumerated() {
                let p = i.pieces[n]
                b.frame = CGRect(x: p.x, y: 0, width: p.w, height: i.h)
                // The bar that says where the reader is: pressed and slid, it moves through the Quran. Its button is made before
                // the page has a number, so this is asked each time.
                if p.end != nil, b.gestureRecognizers?.contains(where: { $0 is Pull }) != true {
                    let pull = Pull()
                    pull.moved = { [weak self] dx, phase in self?.slide(i.id, Float(dx), phase) }
                    b.addGestureRecognizer(pull)
                }
                #if DEBUG
                if p.end != nil { b.accessibilityValue = Pull.told.suffix(40).joined(separator: " ") }
                #endif
                let next = look(p, instead: b.configuration?.image), was = b.configuration
                // The surah and the page of the reader's top bar: the new words come up through the old ones.
                if p.end != nil, was?.attributedTitle != nil, was?.attributedTitle != next.attributedTitle || was?.attributedSubtitle != next.attributedSubtitle {
                    UIView.transition(with: b, duration: 0.18, options: [.transitionCrossDissolve, .allowUserInteraction, .beginFromCurrentState]) {
                        b.configuration = next
                        b.layoutIfNeeded()
                    }
                } else {
                    b.configuration = next
                }
                b.isEnabled = !p.off
                b.isSelected = p.on
                b.accessibilityLabel = p.label
            }
        }
    }

    private static func colour(_ rgb: [CGFloat]?) -> UIColor? {
        guard let rgb, rgb.count == 3 else { return nil }
        return UIColor(red: rgb[0] / 255, green: rgb[1] / 255, blue: rgb[2] / 255, alpha: 1)
    }

    /// How loud the voice is, for the recording pill.
    func hear(_ level: CGFloat) {
        for case let p as PillGlass in drawn.values.map(\.view) { p.level = level }
    }

    /// How much of it is breath and letters rather than voice.
    func hear(air: CGFloat) {
        for case let p as PillGlass in drawn.values.map(\.view) { p.air = air }
    }

    /// `was`: what the button showed, kept until a new drawing has come across.
    private func look(_ p: Piece, instead was: UIImage?) -> UIButton.Configuration {
        var c = UIButton.Configuration.plain()
        c.contentInsets = .init(top: 0, leading: 4, bottom: 0, trailing: 4)
        c.baseForegroundColor = p.on ? .mauizaGold : .label
        c.background.backgroundColor = .clear
        c.titleLineBreakMode = .byTruncatingTail
        if let key = p.icon, p.end == nil {
            c.image = icons[key] ?? was
            c.imagePadding = 6
            if p.after == true { c.imagePlacement = .trailing }
        }
        if let t = p.title {
            c.attributedTitle = AttributedString(p.end.map { "\(t)  \($0)" } ?? t, attributes: .init([.font: UIFont.preferredFont(forTextStyle: p.sub == nil ? .subheadline : .headline)]))
        }
        if let s = p.sub {
            c.attributedSubtitle = AttributedString(s, attributes: .init([.font: UIFont.preferredFont(forTextStyle: .caption1)]))
            c.titleAlignment = .center
        }
        return c
    }
}

extension UIColor {
    static let mauizaGold = UIColor { $0.userInterfaceStyle == .dark ? UIColor(red: 0.86, green: 0.74, blue: 0.52, alpha: 1) : UIColor(red: 0.52, green: 0.38, blue: 0.08, alpha: 1) }
}
