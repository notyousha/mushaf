import UIKit

/// The recording pill in Liquid Glass (src/v2/ListenPill.tsx draws the same one on the web). Its round button slides to the right
/// to listen and back to stop, by a tap or under the finger; the microphone parts into two bars, and the line beside it moves
/// with the voice, whose level the page sends as it hears it.
final class PillGlass: UIVisualEffectView, UIGestureRecognizerDelegate {
    /// Asked to be the other way round. The page answers with the pill's new state, or not at all.
    var toggle: () -> Void = {}
    var level: CGFloat = 0

    private let disc = UIVisualEffectView()
    private let bars = [CALayer(), CALayer()]
    private let arc = CAShapeLayer()
    private let line = CAShapeLayer()
    private let glow = CAShapeLayer()
    private var on = false
    private var busy = false
    /// Where the button stands, 0 to 1, how fast it goes and where to.
    private var x: CGFloat = 0
    private var v: CGFloat = 0
    private var from: CGFloat = 0
    private var held = false
    /// Where it was sent, until the microphone has caught up or it is clear that it will not.
    private var aim: (on: Bool, until: CFTimeInterval)?
    private var amp: CGFloat = 0.07
    private var heard: CGFloat = 0
    private var ink = UIColor.label
    private var link: CADisplayLink?
    private var last: CFTimeInterval = 0

    init() {
        let glass = UIGlassEffect(style: .regular)
        glass.isInteractive = true
        super.init(effect: glass)
        cornerConfiguration = .capsule()
        let round = UIGlassEffect(style: .regular)
        round.tintColor = UIColor.label.withAlphaComponent(0.1)
        disc.effect = round
        disc.cornerConfiguration = .capsule()
        disc.isUserInteractionEnabled = false
        for l in [glow, line] {
            l.lineJoin = .round
            l.lineCap = .round
            l.lineWidth = 1.3
            contentView.layer.addSublayer(l)
        }
        glow.shadowOffset = .zero
        glow.shadowOpacity = 1
        contentView.addSubview(disc)
        arc.fillColor = nil
        arc.lineWidth = 1.75
        arc.lineCap = .round
        for l in bars { disc.contentView.layer.addSublayer(l) }
        disc.contentView.layer.addSublayer(arc)
        let pull = UIPanGestureRecognizer(target: self, action: #selector(pulled))
        pull.delegate = self
        addGestureRecognizer(pull)
        addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(tapped)))
        isAccessibilityElement = true
        NotificationCenter.default.addObserver(self, selector: #selector(again), name: UIApplication.didBecomeActiveNotification, object: nil)
        // Its layers keep the colour they were drawn in.
        registerForTraitChanges([UITraitUserInterfaceStyle.self]) { (p: PillGlass, _: UITraitCollection) in p.setNeedsLayout() }
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("not from a nib") }

    func show(on: Bool, busy: Bool, label: String, ink: UIColor) {
        self.on = on
        self.busy = busy
        self.ink = ink
        if !on { level = 0 }
        accessibilityLabel = label
        accessibilityTraits = on ? [.button, .selected] : .button
        wake()
    }

    override func accessibilityActivate() -> Bool {
        tapped()
        return true
    }

    /// Up and down belong to the page beneath.
    override func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool {
        guard let pull = g as? UIPanGestureRecognizer else { return true }
        let go = pull.velocity(in: self)
        return abs(go.x) > abs(go.y)
    }

    private var run: CGFloat { max(1, bounds.width - bounds.height) }

    @objc private func tapped() { ask(!(aim?.on ?? on)) }

    @objc private func pulled(_ g: UIPanGestureRecognizer) {
        switch g.state {
        case .began:
            held = true
            from = x
        case .changed:
            let to = from + g.translation(in: self).x / run
            x = to > 1 ? 1 + (to - 1) * 0.12 : to < 0 ? to * 0.12 : to
        default:
            held = false
            v = g.velocity(in: self).x / run
            ask(g.state == .ended ? x + v * 0.03 > 0.5 : on)
        }
        wake()
    }

    private func ask(_ go: Bool) {
        if go != on {
            aim = (go, CACurrentMediaTime() + 1.2)
            toggle()
        }
        wake()
    }

    private func wake() {
        guard link == nil, window != nil else { return }
        last = 0
        let l = CADisplayLink(target: self, selector: #selector(frame(_:)))
        l.add(to: .main, forMode: .common)
        link = l
    }

    /// The link holds on to this view: it has to go with the window.
    override func didMoveToWindow() {
        super.didMoveToWindow()
        if window == nil {
            link?.invalidate()
            link = nil
        } else {
            x = on ? 1 : 0
            wake()
        }
    }

    /// Drawn here and now, not at the next frame: a phone that gave it none showed an empty glass.
    override func layoutSubviews() {
        super.layoutSubviews()
        // While it moves the frames draw it: drawn here too, its wave would jump.
        if link == nil || arc.path == nil { UIView.performWithoutAnimation { draw(at: 1, lift: 0) } }
        wake()
    }

    /// Back from another app, the frames it was waiting for may never come.
    @objc private func again() {
        link?.invalidate()
        link = nil
        setNeedsLayout()
    }

    @objc private func frame(_ l: CADisplayLink) {
        let dt = CGFloat(last == 0 ? 0.016 : min(0.05, l.timestamp - last))
        last = l.timestamp
        if let a = aim, a.on == on || l.timestamp > a.until { aim = nil }
        let still = UIAccessibility.isReduceMotionEnabled
        let to: CGFloat = (aim?.on ?? on) ? 1 : 0
        if !held {
            if still {
                (x, v) = (to, 0)
            } else {
                let w: CGFloat = 2 * .pi / 0.38
                for _ in 0 ..< 4 {
                    v += (-w * w * (x - to) - 2 * 0.82 * w * v) * dt / 4
                    x += v * dt / 4
                }
            }
        }
        heard += (level - heard) * 0.35
        amp += ((on ? 0.2 + heard * 0.95 : 0.07) - amp) * 0.14
        draw(at: still ? 1 : CGFloat(l.timestamp.truncatingRemainder(dividingBy: 3600)), lift: on && !still ? heard : 0)
        if !on, !held, aim == nil, abs(x - to) < 0.001, abs(v) < 0.01, abs(amp - 0.07) < 0.004 {
            l.invalidate()
            link = nil
        }
    }

    private func mix(_ a: CGFloat, _ b: CGFloat, _ t: CGFloat) -> CGFloat { a + (b - a) * t }

    private func draw(at t: CGFloat, lift: CGFloat) {
        let (w, h) = (bounds.width, bounds.height)
        guard w > h else { return }
        let z = min(1, max(0, x))
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }

        let d = h - 8
        disc.frame = CGRect(x: 4 + x * run, y: 4, width: d, height: d)
        // The microphone, drawn on a grid of 24, 21 points across: its body parts into the two bars.
        let s: CGFloat = 21 / 24
        let o = (d - 21) / 2
        let k = min(1, max(0, z * 2.2 - 1.1))
        for (i, b) in bars.enumerated() {
            let tall = mix(12, 14 + lift * z * (i == 0 ? 5.5 : 4), k)
            b.frame = CGRect(x: o + mix(8.5, i == 0 ? 5.7 : 13.7, k) * s, y: o + (mix(8.5, 12, k) - tall / 2) * s, width: mix(7, 4.6, k) * s, height: tall * s)
            b.cornerRadius = mix(3.5, 1.6, k) * s
            b.backgroundColor = UIColor.label.resolvedColor(with: traitCollection).cgColor
        }
        let mic = UIBezierPath(arcCenter: CGPoint(x: o + 12 * s, y: o + 11.5 * s), radius: 6.5 * s, startAngle: .pi, endAngle: 0, clockwise: false)
        mic.move(to: CGPoint(x: o + 12 * s, y: o + 18 * s))
        mic.addLine(to: CGPoint(x: o + 12 * s, y: o + 21.5 * s))
        arc.path = mic.cgPath
        arc.strokeColor = UIColor.label.resolvedColor(with: traitCollection).cgColor
        arc.opacity = Float(min(1, max(0, 1 - z * 2.6)))
        disc.contentView.alpha = busy ? 0.65 + 0.35 * cos(t * 3.5) : 1

        let (a, b) = (mix(h + 4, 12, x), mix(w - 14, w - h - 4, x))
        func y(_ u: CGFloat, _ low: CGFloat) -> CGFloat {
            let one = sin(u * 5.2 - t * 1.7) + sin(u * 9 + t * 2.6) * 0.22
            let two = sin(u * 6.1 + t * 2.1 + 2.5) * 0.85
            return h / 2 + pow(max(0, sin(.pi * u)), 1.5) * 16 * amp * mix(one, two, low * 0.36)
        }
        let wave = UIBezierPath()
        for i in 0 ... 40 {
            let u = CGFloat(i) / 40
            let p = CGPoint(x: mix(a, b, u), y: y(u, 0))
            if i == 0 { wave.move(to: p) } else { wave.addLine(to: p) }
        }
        for i in stride(from: 40, through: 0, by: -1) {
            let u = CGFloat(i) / 40
            wave.addLine(to: CGPoint(x: mix(a, b, u), y: y(u, 1)))
        }
        wave.close()
        let colour = ink.resolvedColor(with: traitCollection).cgColor
        for l in [glow, line] {
            l.path = wave.cgPath
            l.fillColor = colour
            l.strokeColor = colour
            l.opacity = Float(1 - sin(.pi * z) * 0.92)
        }
        glow.shadowColor = colour
        glow.shadowRadius = 3 + amp * 6
    }
}
