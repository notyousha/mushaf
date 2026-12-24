import UIKit

/// One control on it, as the web side describes it (src/native/glass.ts, Piece).
struct Piece: Decodable, Equatable {
    var icon: String?
    var title: String?
    var sub: String?
    var end: String?
    var label: String
    var on: Bool
    var off: Bool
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
    var value: Float?
    var max: Float?

    var frame: CGRect { CGRect(x: x, y: y, width: w, height: h) }
    /// The same but for where it stands and what is chosen: the view can be kept.
    func sameMake(as other: Island) -> Bool {
        kind == other.kind && fixed == other.fixed && pieces.count == other.pieces.count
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
    var press: (Int, Int) -> Void = { _, _ in }
    var slide: (Int, Float, String) -> Void = { _, _, _ in }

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
        for (id, d) in drawn where !ids.contains(id) {
            drawn[id] = nil
            leave(d.view)
        }
        for i in islands {
            if let d = drawn[i.id], d.island.sameMake(as: i) {
                if d.island == i { continue }
                d.view.frame = i.frame
                drawn[i.id] = (i, d.view)
                fill(d.view, i)
            } else {
                drawn[i.id]?.view.removeFromSuperview()
                let v = make(i)
                v.frame = i.frame
                (i.fixed ? overlay : scroll)?.addSubview(v)
                drawn[i.id] = (i, v)
                fill(v, i)
                arrive(v)
            }
        }
    }

    /// Glass comes and goes by its own effect, not by fading, which would grey it.
    private func arrive(_ v: UIView) {
        guard let g = v as? UIVisualEffectView, let effect = g.effect else {
            v.alpha = 0
            UIView.animate(withDuration: 0.2) { v.alpha = 1 }
            return
        }
        g.effect = nil
        g.contentView.alpha = 0
        UIView.animate(withDuration: 0.25) {
            g.effect = effect
            g.contentView.alpha = 1
        }
    }

    private func leave(_ v: UIView) {
        v.isUserInteractionEnabled = false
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
            return s
        case "slider":
            let s = UISlider()
            // Time and years run left to right in Arabic too, as the page's own do.
            s.semanticContentAttribute = .forceLeftToRight
            s.minimumValue = 0
            s.addAction(UIAction { [weak self, weak s] _ in s.map { self?.slide(i.id, $0.value, "down") } }, for: .touchDown)
            s.addAction(UIAction { [weak self, weak s] _ in s.map { self?.slide(i.id, $0.value.rounded(), "move") } }, for: .valueChanged)
            s.addAction(UIAction { [weak self, weak s] _ in s.map { self?.slide(i.id, $0.value.rounded(), "up") } }, for: [.touchUpInside, .touchUpOutside, .touchCancel])
            return s
        default:
            let effect = UIGlassEffect(style: .regular)
            effect.isInteractive = true
            let g = UIVisualEffectView(effect: effect)
            for (n, _) in i.pieces.enumerated() {
                let b = UIButton(configuration: .plain())
                b.addAction(UIAction { [weak self] _ in self?.press(i.id, n) }, for: .touchUpInside)
                g.contentView.addSubview(b)
            }
            return g
        }
    }

    private func fill(_ view: UIView, _ i: Island) {
        view.overrideUserInterfaceStyle = i.dark ? .dark : .light
        if let s = view as? UISegmentedControl {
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
            if !s.isTracking { s.setValue(i.value ?? 0, animated: false) }
        } else if let g = view as? UIVisualEffectView {
            g.cornerConfiguration = i.r >= i.h / 2 - 1 ? .capsule() : .corners(radius: .fixed(i.r))
            for (n, b) in g.contentView.subviews.compactMap({ $0 as? UIButton }).enumerated() where n < i.pieces.count {
                let p = i.pieces[n]
                b.frame = CGRect(x: p.x, y: 0, width: p.w, height: i.h)
                b.configuration = look(p)
                b.isEnabled = !p.off
                b.isSelected = p.on
                b.accessibilityLabel = p.label
            }
        }
    }

    private func look(_ p: Piece) -> UIButton.Configuration {
        var c = UIButton.Configuration.plain()
        c.contentInsets = .init(top: 0, leading: 4, bottom: 0, trailing: 4)
        c.baseForegroundColor = p.on ? .mauizaGold : .label
        c.background.backgroundColor = .clear
        c.titleLineBreakMode = .byTruncatingTail
        if let key = p.icon, p.end == nil {
            c.image = icons[key]
            c.imagePadding = 6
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
