import UIKit

/// The recording pill in Liquid Glass (src/v2/ListenPill.tsx draws the same one on the web). Its round button stands at the left and
/// its microphone becomes the square that stops it; beside it a light swells in the glass, gold with the voice and white with its
/// breath and letters, as the page sends them.
final class PillGlass: UIVisualEffectView {
    /// Asked to be the other way round. The page answers with the pill's new state, or not at all.
    var toggle: () -> Void = {}
    var level: CGFloat = 0
    /// How much of the level is breath and letters, 0 to 1.
    var air: CGFloat = 0

    private let disc = UIVisualEffectView()
    private let body = CALayer()
    private let arc = CAShapeLayer()
    private let light = CALayer()
    /// The light, its deeper shade and the white.
    private let clouds = [CAGradientLayer(), CAGradientLayer(), CAGradientLayer()]
    private var on = false
    private var busy = false
    /// 0 asleep, 1 listening, and how fast it changes.
    private var x: CGFloat = 0
    private var v: CGFloat = 0
    /// What it was asked for, until the microphone has caught up or it is clear that it will not.
    private var aim: (on: Bool, until: CFTimeInterval)?
    private var voice: CGFloat = 0
    private var breath: CGFloat = 0
    /// How far each light has drifted.
    private var a: CGFloat = 0.4
    private var b: CGFloat = 2.1
    private var ink: UIColor?
    private var deep: UIColor?
    private var link: CADisplayLink?
    private var last: CFTimeInterval = 0

    init() {
        let glass = UIGlassEffect(style: .regular)
        glass.isInteractive = true
        super.init(effect: glass)
        cornerConfiguration = .capsule()
        light.masksToBounds = true
        for c in clouds {
            c.type = .radial
            c.startPoint = CGPoint(x: 0.5, y: 0.5)
            c.endPoint = CGPoint(x: 1, y: 1)
            c.locations = [0, 0.25, 0.5, 0.75, 1]
            light.addSublayer(c)
        }
        contentView.layer.addSublayer(light)
        let round = UIGlassEffect(style: .regular)
        round.tintColor = UIColor.label.withAlphaComponent(0.1)
        disc.effect = round
        disc.cornerConfiguration = .capsule()
        disc.isUserInteractionEnabled = false
        contentView.addSubview(disc)
        arc.fillColor = nil
        arc.lineWidth = 1.75
        arc.lineCap = .round
        disc.contentView.layer.addSublayer(body)
        disc.contentView.layer.addSublayer(arc)
        // A button, as the other glasses have: a tap recogniser lets a tap go when a busy phone hands it over late.
        let touch = UIControl(frame: contentView.bounds)
        touch.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        touch.addTarget(self, action: #selector(tapped), for: .touchUpInside)
        contentView.addSubview(touch)
        isAccessibilityElement = true
        NotificationCenter.default.addObserver(self, selector: #selector(again), name: UIApplication.didBecomeActiveNotification, object: nil)
        // Its layers keep the colour they were drawn in.
        registerForTraitChanges([UITraitUserInterfaceStyle.self]) { (p: PillGlass, _: UITraitCollection) in p.setNeedsLayout() }
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("not from a nib") }

    func show(on: Bool, busy: Bool, label: String, ink: UIColor, deep: UIColor?) {
        self.on = on
        self.busy = busy
        // A web app from before the second shade sends one colour.
        let deep = deep ?? ink
        if self.ink != ink || self.deep != deep {
            (self.ink, self.deep) = (ink, deep)
            paint(ink, deep)
        }
        if !on { (level, air) = (0, 0) }
        accessibilityLabel = label
        accessibilityTraits = on ? [.button, .selected] : .button
        wake()
    }

    /// Each light fades out as a soft round cloud does: thick in the middle, gone at the edge.
    private func paint(_ ink: UIColor, _ deep: UIColor) {
        for (c, colour) in zip(clouds, [ink, deep, UIColor(red: 1, green: 0.995, blue: 0.97, alpha: 1)]) {
            c.colors = [1, 0.74, 0.3, 0.066, 0].map { colour.withAlphaComponent($0).cgColor }
        }
    }

    override func accessibilityActivate() -> Bool {
        tapped()
        return true
    }

    @objc private func tapped() {
        aim = (!(aim?.on ?? on), CACurrentMediaTime() + 1.2)
        toggle()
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
        UIView.performWithoutAnimation { draw(at: 1) }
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
        if still {
            (x, v) = (to, 0)
        } else {
            let w: CGFloat = 2 * .pi / 0.38
            for _ in 0 ..< 4 {
                v += (-w * w * (x - to) - 2 * 0.9 * w * v) * dt / 4
                x += v * dt / 4
            }
        }
        // Quick to rise and slow to fall: it breathes, it does not flicker.
        func ease(_ from: CGFloat, _ to: CGFloat) -> CGFloat {
            abs(to - from) < 0.002 ? to : mix(from, to, 1 - exp(-dt * (to > from ? 22 : 5.5)))
        }
        voice = ease(voice, level * (1 - air * 0.5))
        breath = ease(breath, level * (0.3 + air * 0.7))
        if !still {
            a += dt * (0.9 + voice * 3.4)
            b -= dt * (1.1 + breath * 4)
        }
        draw(at: still ? 1 : CGFloat(l.timestamp.truncatingRemainder(dividingBy: 3600)))
        if !on, aim == nil, abs(x - to) < 0.001, abs(v) < 0.01, voice == 0, breath == 0 {
            l.invalidate()
            link = nil
        }
    }

    private func mix(_ a: CGFloat, _ b: CGFloat, _ t: CGFloat) -> CGFloat { a + (b - a) * t }

    private func draw(at t: CGFloat) {
        let (w, h) = (bounds.width, bounds.height)
        guard w > h else { return }
        let z = min(1, max(0, x))
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }

        let d = h - 8
        disc.frame = CGRect(x: 4, y: 4, width: d, height: d)
        // The microphone, drawn on a grid of 24, 21 points across: its body becomes the square.
        let s: CGFloat = 21 / 24
        let o = (d - 21) / 2
        body.frame = CGRect(x: o + mix(8.5, 6.5, z) * s, y: o + mix(2.5, 6.5, z) * s, width: mix(7, 11, z) * s, height: mix(12, 11, z) * s)
        body.cornerRadius = mix(3.5, 2.4, z) * s
        let label = UIColor.label.resolvedColor(with: traitCollection).cgColor
        body.backgroundColor = label
        let mic = UIBezierPath(arcCenter: CGPoint(x: o + 12 * s, y: o + 11.5 * s), radius: 6.5 * s, startAngle: .pi, endAngle: 0, clockwise: false)
        mic.move(to: CGPoint(x: o + 12 * s, y: o + 18 * s))
        mic.addLine(to: CGPoint(x: o + 12 * s, y: o + 21.5 * s))
        arc.path = mic.cgPath
        arc.strokeColor = label
        arc.opacity = Float(min(1, max(0, 1 - z * 2.6)))
        disc.contentView.alpha = busy ? 0.65 + 0.35 * cos(t * 3.5) : 1

        // The clouds of src/v2/voiceLight.ts, where they stand and how far they reach, from the middle of the room beside the button.
        light.frame = bounds
        light.cornerRadius = h / 2
        let r = h / 2
        let wide = (w / 2 - r) / 90
        let mid = CGPoint(x: w / 2 + r * 0.9, y: r)
        func cloud(_ n: Int, _ dx: CGFloat, _ dy: CGFloat, _ sx: CGFloat, _ sy: CGFloat, _ much: CGFloat) {
            // Its reach is where it has faded to a third; its layer goes on to where nothing is left.
            let (rx, ry) = (sx * 2.2, sy * 2.2)
            clouds[n].frame = CGRect(x: mid.x + dx - rx, y: mid.y + dy - ry, width: rx * 2, height: ry * 2)
            clouds[n].opacity = Float(min(1, much * mix(0.55, 1, z)))
        }
        cloud(0, sin(a * 0.41) * 16 * wide, 5 * sin(a * 0.53), mix(40, 92, voice) * wide, mix(20, 38, voice), mix(0.62, 1, voice))
        cloud(1, (sin(a * 0.63 + 2) * 22 - 26) * wide, r * 0.62 - voice * 10, mix(30, 62, voice) * wide, mix(13, 27, voice), mix(0.3, 0.92, voice))
        cloud(2, (30 + cos(b * 0.47) * 26) * wide, -r * 0.42 * sin(b * 0.6 + 1), mix(20, 58, breath) * wide, mix(12, 27, breath), mix(0.55, 1, breath))
    }
}
