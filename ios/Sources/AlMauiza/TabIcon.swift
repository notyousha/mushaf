import UIKit

/// The tab bar's icons, as the web app draws them (src/v2/TabBar.tsx) on the same 24-point grid. The open tab's has a light behind it.
extension AppTab {
    @MainActor static let icons: [AppTab: (plain: UIImage, open: UIImage)] = Dictionary(uniqueKeysWithValues: allCases.map { ($0, ($0.icon(open: false), $0.icon(open: true))) })

    @MainActor private func icon(open: Bool) -> UIImage {
        // The scale goes with each: without it the asset gives them back at one pixel to the point, three times too large.
        func traits(_ dark: Bool, _ scale: CGFloat) -> UITraitCollection {
            UITraitCollection { $0.userInterfaceStyle = dark ? .dark : .light; $0.displayScale = scale }
        }
        let look = UIImageAsset()
        let day = drawn(open: open, dark: false)
        look.register(day, with: traits(false, day.scale))
        look.register(drawn(open: open, dark: true), with: traits(true, day.scale))
        return look.image(with: traits(false, day.scale)).withRenderingMode(.alwaysOriginal)
    }

    private func drawn(open: Bool, dark: Bool) -> UIImage {
        let side: CGFloat = 26
        let room: CGFloat = 5
        let ink: UIColor = open ? (dark ? .white : .black) : (dark ? UIColor(white: 0.62, alpha: 1) : UIColor(white: 0.42, alpha: 1))
        let light = UIColor(red: 0.35, green: 0.58, blue: 0.85, alpha: 0.95)
        return UIGraphicsImageRenderer(size: CGSize(width: side + room * 2, height: side + room * 2)).image { context in
            let c = context.cgContext
            if open {
                c.setShadow(offset: .zero, blur: room * 1.6, color: light.cgColor)
                c.beginTransparencyLayer(auxiliaryInfo: nil)
            }
            c.translateBy(x: room, y: room)
            c.scaleBy(x: side / 24, y: side / 24)
            ink.set()
            let (lines, solid) = shape
            for path in lines + solid {
                path.lineWidth = 2
                path.lineCapStyle = .round
                path.lineJoinStyle = .round
                path.stroke()
            }
            for path in solid { path.fill() }
            if open { c.endTransparencyLayer() }
        }.withRenderingMode(.alwaysOriginal)
    }

    private var shape: (lines: [UIBezierPath], solid: [UIBezierPath]) {
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x, y: y) }
        func path(_ make: (UIBezierPath) -> Void) -> UIBezierPath {
            let b = UIBezierPath()
            make(b)
            return b
        }
        switch self {
        case .home:
            return ([], [path {
                $0.move(to: p(4, 10.5))
                $0.addLine(to: p(12, 4))
                $0.addLine(to: p(20, 10.5))
                $0.addLine(to: p(20, 19))
                $0.addQuadCurve(to: p(18.5, 20.5), controlPoint: p(20, 20.5))
                $0.addLine(to: p(14.5, 20.5))
                $0.addLine(to: p(14.5, 15))
                $0.addLine(to: p(9.5, 15))
                $0.addLine(to: p(9.5, 20.5))
                $0.addLine(to: p(5.5, 20.5))
                $0.addQuadCurve(to: p(4, 19), controlPoint: p(4, 20.5))
                $0.close()
            }])
        case .mushaf:
            return ([path {
                $0.move(to: p(12, 6.5))
                $0.addCurve(to: p(3, 5), controlPoint1: p(10, 4.7), controlPoint2: p(6.5, 4.3))
                $0.addLine(to: p(3, 18.5))
                $0.addCurve(to: p(12, 20), controlPoint1: p(6.5, 17.8), controlPoint2: p(10, 18.2))
                $0.addCurve(to: p(21, 18.5), controlPoint1: p(14, 18.2), controlPoint2: p(17.5, 17.8))
                $0.addLine(to: p(21, 5))
                $0.addCurve(to: p(12, 6.5), controlPoint1: p(17.5, 4.3), controlPoint2: p(14, 4.7))
                $0.addLine(to: p(12, 20))
            }], [])
        case .listen:
            func cup(_ x: CGFloat, _ way: CGFloat) -> UIBezierPath {
                path {
                    $0.move(to: p(x, 14.5))
                    $0.addLine(to: p(x + 2.3 * way, 14.5))
                    $0.addLine(to: p(x + 2.3 * way, 20))
                    $0.addLine(to: p(x + 1.5 * way, 20))
                    $0.addQuadCurve(to: p(x, 18.5), controlPoint: p(x, 20))
                    $0.close()
                }
            }
            return ([path {
                $0.move(to: p(4, 17.5))
                $0.addLine(to: p(4, 12))
                $0.addArc(withCenter: p(12, 12), radius: 8, startAngle: .pi, endAngle: 0, clockwise: true)
                $0.addLine(to: p(20, 17.5))
            }], [cup(4.2, 1), cup(19.8, -1)])
        case .recite:
            return ([UIBezierPath(roundedRect: CGRect(x: 9, y: 3, width: 6, height: 11), cornerRadius: 3), path {
                $0.move(to: p(5.5, 11.5))
                $0.addArc(withCenter: p(12, 11.5), radius: 6.5, startAngle: .pi, endAngle: 0, clockwise: false)
                $0.move(to: p(12, 18))
                $0.addLine(to: p(12, 21))
                $0.move(to: p(9, 21))
                $0.addLine(to: p(15, 21))
            }], [])
        case .me:
            return ([UIBezierPath(ovalIn: CGRect(x: 3, y: 3, width: 18, height: 18))], [
                UIBezierPath(ovalIn: CGRect(x: 9.4, y: 7.1, width: 5.2, height: 5.2)),
                path {
                    $0.move(to: p(6.5, 18.5))
                    $0.addCurve(to: p(12, 14.5), controlPoint1: p(7.5, 15.8), controlPoint2: p(9.5, 14.5))
                    $0.addCurve(to: p(17.5, 18.5), controlPoint1: p(14.5, 14.5), controlPoint2: p(16.5, 15.8))
                },
            ])
        }
    }
}
