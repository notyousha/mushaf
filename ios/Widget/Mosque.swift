import AppIntents
import SwiftUI
import WidgetKit

/// The prayer times of the two mosques, worked out as the app does (src/v2/haramain.ts `prayerTimes`).
enum City: String, AppEnum {
    case makkah, madinah
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Mosque"
    static let caseDisplayRepresentations: [City: DisplayRepresentation] = [.makkah: "Makkah", .madinah: "Madinah"]

    var place: (lat: Double, lng: Double) { self == .makkah ? (21.4225, 39.8262) : (24.4672, 39.6111) }
    private var offset: [Double] { self == .makkah ? [0.3, 1, -0.15, 1, 0] : [0.3, 0.9, -0.15, 0.95, -0.05] }

    /// The five prayers of a day there, soonest first. `day`: any moment of it.
    func prayers(on day: Date) -> [(name: String, arabic: String, at: Date)] {
        var there = Calendar(identifier: .gregorian)
        there.timeZone = TimeZone(secondsFromGMT: 3 * 3600)!
        let midnight = there.startOfDay(for: day)
        func rad(_ d: Double) -> Double { d * .pi / 180 }
        func deg(_ r: Double) -> Double { r * 180 / .pi }
        func fix(_ a: Double, _ b: Double) -> Double { a - b * (a / b).rounded(.down) }
        func sun(_ jd: Double) -> (Double, Double) {
            let D = jd - 2451545, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360)
            let L = fix(q + 1.915 * sin(rad(g)) + 0.02 * sin(rad(2 * g)), 360), e = 23.439 - 3.6e-7 * D
            return (deg(asin(sin(rad(e)) * sin(rad(L)))), q / 15 - fix(deg(atan2(cos(rad(e)) * sin(rad(L)), cos(rad(L)))) / 15, 24))
        }
        // The Julian day at midnight UTC of that date, moved to the mosque's own noon.
        let jd = ((midnight.timeIntervalSince1970 + 3 * 3600) / 86400).rounded() + 2440587.5 - place.lng / 360
        func noon(_ t: Double) -> Double { fix(12 - sun(jd + t).1, 24) }
        func at(_ angle: Double, _ t: Double, _ before: Bool) -> Double {
            let decl = sun(jd + t).0
            let c = (-sin(rad(angle)) - sin(rad(decl)) * sin(rad(place.lat))) / (cos(rad(decl)) * cos(rad(place.lat)))
            let T = deg(acos(max(-1, min(1, c)))) / 15
            return noon(t) + (before ? -T : T)
        }
        func asr(_ t: Double) -> Double { at(-deg(atan(1 / (1 + tan(rad(abs(place.lat - sun(jd + t).0)))))), t, false) }
        var r = (fajr: 5.0, dhuhr: 12.0, asr: 13.0, sunset: 18.0)
        for _ in 0 ..< 2 { r = (at(18.5, r.fajr / 24, true), noon(r.dhuhr / 24), asr(r.asr / 24), at(0.833, r.sunset / 24, false)) }
        func minute(_ h: Double, _ o: Double) -> Date { midnight.addingTimeInterval((((h + 3 - place.lng / 15) * 60 + o).rounded(.up)) * 60) }
        var hijri = Calendar(identifier: .islamicUmmAlQura)
        hijri.timeZone = there.timeZone
        let isha = hijri.component(.month, from: midnight.addingTimeInterval(12 * 3600)) == 9 ? 120.0 : 90.0
        return [
            ("Fajr", "الفجر", minute(r.fajr, offset[0])), ("Dhuhr", "الظهر", minute(r.dhuhr, offset[1])), ("Asr", "العصر", minute(r.asr, offset[2])),
            ("Maghrib", "المغرب", minute(r.sunset, offset[3])), ("Isha", "العشاء", minute(r.sunset, isha + offset[4])),
        ]
    }

    func next(after date: Date) -> (name: String, arabic: String, at: Date) {
        (prayers(on: date) + prayers(on: date.addingTimeInterval(86400))).first { $0.at > date }!
    }
}

struct ChooseMosque: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Mosque"
    static let description = IntentDescription("Makkah or Madinah.")
    @Parameter(title: "Mosque", default: .makkah) var city: City
}

struct MosqueEntry: TimelineEntry {
    let date: Date
    let city: City
}

struct Mosques: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> MosqueEntry { MosqueEntry(date: .now, city: .makkah) }
    func snapshot(for c: ChooseMosque, in context: Context) async -> MosqueEntry { MosqueEntry(date: .now, city: c.city) }
    /// Drawn again as each prayer comes in, for two days ahead; the phone counts down between them by itself.
    func timeline(for c: ChooseMosque, in context: Context) async -> Timeline<MosqueEntry> {
        let now = Date.now
        let turns = (0 ... 1).flatMap { c.city.prayers(on: now.addingTimeInterval(Double($0) * 86400)) }.map(\.at).filter { $0 > now }
        return Timeline(entries: ([now] + turns).map { MosqueEntry(date: $0, city: c.city) }, policy: .atEnd)
    }
}

struct MosqueWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "mosque", intent: ChooseMosque.self, provider: Mosques()) { MosqueFace(city: $0.city, now: $0.date) }
            .configurationDisplayName("Makkah and Madinah")
            .description("See the next prayer at the mosque you choose, and how long until it.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline])
    }
}

/// The mosque from above, as on Home, and the prayer that comes next there.
struct MosqueFace: View {
    let city: City
    let now: Date
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme
    private var arabic: Bool { Place.read()?.arabic ?? (Locale.current.language.languageCode == .arabic) }
    private var tone: Tone { Tone(.automatic, dark: scheme == .dark) }
    private var next: (name: String, arabic: String, at: Date) { city.next(after: now) }
    private var title: String { arabic ? (city == .makkah ? "مكة المكرمة" : "المدينة المنورة") : (city == .makkah ? "Makkah" : "Madinah") }
    private func clock(_ d: Date) -> String {
        var f = Date.FormatStyle(date: .omitted, time: .shortened, locale: Locale(identifier: arabic ? "ar_SA" : "en_US"))
        f.timeZone = TimeZone(secondsFromGMT: 3 * 3600)!
        return d.formatted(f)
    }
    private func named(_ p: (name: String, arabic: String, at: Date)) -> String { arabic ? p.arabic : p.name }

    var body: some View {
        content
            .environment(\.layoutDirection, arabic ? .rightToLeft : .leftToRight)
            .environment(\.locale, Locale(identifier: arabic ? "ar" : "en"))
            .widgetURL(Door.listen.url)
            .containerBackground(for: .widget) { ground }
    }

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryInline: Text("\(title) · \(named(next)) \(clock(next.at))")
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                Text(title).font(.caption)
                Text("\(named(next)) \(clock(next.at))").font(.headline).widgetAccentable()
                Text(next.at, style: .relative).font(.caption)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        case .systemLarge:
            VStack(alignment: .leading, spacing: 10) {
                words(34)
                HStack {
                    ForEach(city.prayers(on: next.at), id: \.name) { p in
                        VStack(spacing: 2) {
                            Text(named(p)).font(.caption2)
                            Text(clock(p.at)).font(.caption2.weight(.semibold)).monospacedDigit()
                        }
                        .foregroundStyle(p.at == next.at ? tone.gold : tone.soft)
                        .frame(maxWidth: .infinity)
                    }
                }
                .lineLimit(1)
                .minimumScaleFactor(0.8)
            }
        default:
            words(family == .systemMedium ? 30 : 24)
        }
    }

    private func words(_ size: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Spacer(minLength: 0)
            Text(title).font(.footnote.weight(.semibold)).foregroundStyle(tone.soft)
            Text(named(next)).font(.system(size: size, weight: .bold)).foregroundStyle(tone.ink).widgetAccentable()
            Text(clock(next.at)).font(.subheadline.weight(.semibold)).foregroundStyle(tone.gold)
            Text(next.at, style: .relative).font(.footnote).monospacedDigit().foregroundStyle(tone.soft).lineLimit(1).minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// Home's own drawing of the mosque from above, and the words on a shade at its foot. In the tinted styles the iPhone takes it away.
    private var ground: some View {
        ZStack {
            tone.ground
            if let url = Bundle.main.url(forResource: "above-\(city.rawValue)-\(tone.dark ? "dark" : "light")", withExtension: "webp"),
               let whole = UIImage(contentsOfFile: url.path()), let small = whole.preparingThumbnail(of: CGSize(width: 800, height: 800)) {
                GeometryReader { g in
                    Image(uiImage: small).resizable().scaledToFill()
                        .frame(width: g.size.width, height: g.size.height)
                        // Small, the mosque stands above the words; wide, beside them.
                        .scaleEffect(family == .systemSmall ? 1.25 : family == .systemMedium ? 1.3 : 1)
                        .offset(x: family == .systemMedium ? g.size.width * (arabic ? -0.16 : 0.16) : 0, y: family == .systemMedium ? 0 : g.size.height * -0.16)
                        .clipped()
                }
                LinearGradient(stops: [.init(color: .clear, location: 0.25), .init(color: tone.ground.opacity(0.92), location: 0.82)], startPoint: family == .systemMedium ? .trailing : .top, endPoint: family == .systemMedium ? .leading : .bottom)
                    .environment(\.layoutDirection, arabic ? .rightToLeft : .leftToRight)
            }
        }
        .accessibilityHidden(true)
    }
}
