import SwiftUI

/// The surah's flower as the app draws it (src/v2/rose.ts): a petal for each ayah, as wide as the ayah is long in words.
/// Solid as far as the reader has come, an outline beyond.
struct Flower {
    struct Petal { var a0, a1, r, h: Double }
    var petals: [Petal] = []
    var core = 44.0

    init(long: [Double]) {
        let n = long.count
        guard n > 0 else { return }
        let rings = n <= 7 ? 1 : min(8, max(2, Int((Double(n) / 4.2).squareRoot().rounded())))
        core = rings == 1 ? 44 : 36
        let least = long.reduce(0, +) / Double(n) * 0.12
        let d = long.map { max($0, least) }
        let all = d.reduce(0, +)
        let r0 = rings == 1 ? 50.0 : 42.0
        let step = (126 - r0) / (Double(rings) + 0.35)
        let radii = (0 ..< rings).map { r0 + Double($0) * step }
        let round = radii.reduce(0) { $0 + $1 + step / 2 }
        var i = 0, used = 0.0, share = 0.0
        for k in 0 ..< rings {
            share += (radii[k] + step / 2) / round * all
            let from = i, start = used
            while i < n, k == rings - 1 || i == from || used + d[i] / 2 < share, n - i > rings - 1 - k { used += d[i]; i += 1 }
            var at = 0.0
            for j in from ..< i {
                let a0 = at / (used - start) * 2 * .pi
                at += d[j]
                let a1 = at / (used - start) * 2 * .pi
                let w = (a1 - a0) * radii[k]
                petals.append(Petal(a0: a0, a1: a1, r: radii[k], h: rings == 1 ? min(74, w * 0.5 + 14) : min(step * 1.45, w * 0.62 + step * 0.42)))
            }
        }
    }

    func path(_ q: Petal) -> Path {
        let gap = min(0.045 * (q.a1 - q.a0), 1.1 / q.r)
        let a0 = q.a0 + gap, a1 = q.a1 - gap
        let m = 2 * min(26, max(5, Int((((a1 - a0) * q.r) / 5).rounded(.up))))
        func turn(_ w: Double) -> Double { -.pi / 2 - (a0 + (a1 - a0) * w) }
        func edge(_ t: Double) -> Double { 0.66 * pow(t, 0.42) + 0.34 * t * t * t }
        var p = Path()
        for i in 0 ... m {
            let v = Double(i) / Double(m)
            let u = (v < 0.5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v)) * 0.6 + v * 0.4
            let r = q.r + q.h * edge(max(0, 1 - abs(2 * u - 1)))
            let to = CGPoint(x: cos(turn(u)) * r, y: sin(turn(u)) * r)
            i == 0 ? p.move(to: to) : p.addLine(to: to)
        }
        // Back along its foot.
        for i in 0 ... m {
            let a = turn(1 - Double(i) / Double(m))
            p.addLine(to: CGPoint(x: cos(a) * q.r, y: sin(a) * q.r))
        }
        p.closeSubpath()
        return p
    }
}

/// `done`: how many petals are solid. `at`: the one the reader is on.
struct FlowerView: View {
    let flower: Flower
    let done: Int
    var at = -1
    let gold: Color
    let ground: Color

    var body: some View {
        Canvas { g, size in
            let s = min(size.width, size.height) / 292
            g.translateBy(x: size.width / 2, y: size.height / 2)
            g.scaleBy(x: s, y: s)
            // A small one needs a thicker line to be seen.
            let line = max(1.1, 0.7 / s)
            for (i, q) in flower.petals.enumerated().reversed() {
                let p = flower.path(q)
                g.blendMode = .destinationOut
                g.fill(p, with: .color(.black))
                g.blendMode = .normal
                if i < done { g.fill(p, with: .color(gold.opacity(0.82))) } else if i == at { g.fill(p, with: .color(gold.opacity(0.3))) }
                g.stroke(p, with: .color(i < done ? ground.opacity(0.55) : gold.opacity(i == at ? 1 : 0.6)), style: StrokeStyle(lineWidth: i == at ? line * 1.7 : line, lineJoin: .round))
            }
            let c = flower.core
            g.stroke(Path(ellipseIn: CGRect(x: -c, y: -c, width: 2 * c, height: 2 * c)), with: .color(gold), lineWidth: line * 1.2)
        }
        .accessibilityHidden(true)
    }
}
