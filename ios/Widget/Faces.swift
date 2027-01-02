import AppIntents
import SwiftUI
import WidgetKit

/// The colours a widget may be given.
enum Look: String, AppEnum {
    case automatic, night, paper, green
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Colour"
    static let caseDisplayRepresentations: [Look: DisplayRepresentation] = [.automatic: "Automatic", .night: "Night", .paper: "Paper", .green: "Green Dome"]
}

struct Tone {
    let dark: Bool
    let gold, ink, ground: Color
    var soft: Color { ink.opacity(0.68) }

    init(_ look: Look, dark scheme: Bool) {
        dark = look == .automatic ? scheme : look != .paper
        gold = dark ? Color(red: 0.89, green: 0.73, blue: 0.42) : Color(red: 0.53, green: 0.37, blue: 0.10)
        ink = dark ? Color(red: 0.96, green: 0.94, blue: 0.91) : Color(red: 0.11, green: 0.10, blue: 0.09)
        ground = look == .green ? Color(red: 0.03, green: 0.20, blue: 0.14) : dark ? Color(red: 0.06, green: 0.05, blue: 0.05) : Color(red: 0.965, green: 0.94, blue: 0.90)
    }
}

struct ChooseLook: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Colour"
    static let description = IntentDescription("The widget's colours.")
    @Parameter(title: "Colour", default: .automatic) var look: Look
}

/// The surah being read, large: its flower, filled to the reader's ayah.
struct SurahWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "surah", intent: ChooseLook.self, provider: Places()) { SurahFace(entry: $0) }
            .configurationDisplayName("Your surah")
            .description("Watch the surah you are reading fill, a petal for each ayah.")
            .supportedFamilies([.systemSmall, .systemLarge, .accessoryCircular])
    }
}

struct SurahFace: View {
    let entry: PlaceEntry
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let tone = Tone(entry.look, dark: scheme == .dark)
        let place = entry.place
        let arabic = place?.arabic ?? (Locale.current.language.languageCode == .arabic)
        let done = place.map { $0.ayah - 1 } ?? 0
        Group {
            if family == .accessoryCircular {
                ZStack {
                    AccessoryWidgetBackground()
                    Gauge(value: Double(done), in: 0 ... Double(max(1, entry.long.count))) { Image(systemName: "book.fill") } currentValueLabel: { Text("\(place?.surah ?? 1)") }
                        .gaugeStyle(.accessoryCircularCapacity)
                }
            } else {
                VStack(spacing: family == .systemLarge ? 12 : 4) {
                    FlowerView(flower: Flower(long: entry.long), done: done, at: place == nil ? -1 : done, gold: tone.gold, ground: tone.ground).widgetAccentable()
                    Text(place.map { arabic ? $0.nameAr : $0.name } ?? (arabic ? "ابدأ القراءة" : "Begin reading"))
                        .font(arabic && place != nil ? .custom("AmiriQuran-Regular", size: family == .systemLarge ? 26 : 16) : .system(size: family == .systemLarge ? 24 : 15, weight: .semibold))
                        .foregroundStyle(tone.ink)
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                    if family == .systemLarge, let place {
                        Text(arabic ? "آية \(place.ayah.formatted(.number.locale(Locale(identifier: "ar_SA")))) من \(entry.long.count.formatted(.number.locale(Locale(identifier: "ar_SA"))))" : "Ayah \(place.ayah) of \(entry.long.count)")
                            .font(.subheadline).foregroundStyle(tone.soft)
                    }
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(place.map { "\($0.name), ayah \($0.ayah) of \(entry.long.count)" } ?? "Begin reading")
        .widgetURL(Door.continue.url)
        .containerBackground(for: .widget) { tone.ground }
    }
}

/// The days of this month the Mushaf was read, as petals of one flower.
struct MonthWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "month", intent: ChooseLook.self, provider: Places()) { MonthFace(entry: $0) }
            .configurationDisplayName("Your month")
            .description("Fill a petal for every day you open the Quran.")
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct MonthFace: View {
    let entry: PlaceEntry
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let tone = Tone(entry.look, dark: scheme == .dark)
        let arabic = entry.place?.arabic ?? (Locale.current.language.languageCode == .arabic)
        let locale = Locale(identifier: arabic ? "ar_SA@calendar=gregorian" : "en")
        let cal = Calendar(identifier: .gregorian)
        let today = cal.component(.day, from: entry.date)
        let days = cal.range(of: .day, in: .month, for: entry.date)!.count
        let parts = cal.dateComponents([.year, .month], from: entry.date)
        let month = String(format: "%04d-%02d-", parts.year!, parts.month!)
        let read = Set((entry.place?.days ?? []).filter { $0.hasPrefix(month) }.compactMap { Int($0.suffix(2)) })
        let count = read.count.formatted(.number.locale(locale))
        let layout = family == .systemMedium ? AnyLayout(HStackLayout(spacing: 18)) : AnyLayout(VStackLayout(spacing: 4))
        layout {
            MonthFlower(days: days, read: read, today: today, gold: tone.gold).widgetAccentable()
            VStack(alignment: family == .systemMedium ? .leading : .center, spacing: 2) {
                if family == .systemMedium {
                    Text(count).font(.system(size: 44, weight: .bold)).foregroundStyle(tone.ink)
                    Text(arabic ? "أيام قراءة" : read.count == 1 ? "day with the Quran" : "days with the Quran").font(.subheadline).foregroundStyle(tone.soft)
                }
                Text(entry.date.formatted(.dateTime.month(.wide).locale(locale)) + (family == .systemMedium ? "" : " · \(count)"))
                    .font(.footnote.weight(.semibold)).foregroundStyle(tone.gold)
            }
            .frame(maxWidth: family == .systemMedium ? .infinity : nil, alignment: .leading)
        }
        .environment(\.layoutDirection, arabic ? .rightToLeft : .leftToRight)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(read.count) days read this month")
        .widgetURL(Door.continue.url)
        .containerBackground(for: .widget) { tone.ground }
    }
}

struct MonthFlower: View {
    let days: Int
    let read: Set<Int>
    let today: Int
    let gold: Color
    var body: some View {
        Canvas { g, size in
            let R = min(size.width, size.height) / 2 - 2
            g.translateBy(x: size.width / 2, y: size.height / 2)
            let wide = 2 * .pi / Double(days)
            for day in 1 ... days {
                // The first at the top, then round to the right.
                let a = (Double(day) - 1) * wide - .pi / 2
                let half = R * 0.72 * tan(wide / 2) * 0.86
                var p = Path()
                p.move(to: CGPoint(x: R * 0.42, y: 0))
                p.addQuadCurve(to: CGPoint(x: R, y: 0), control: CGPoint(x: R * 0.8, y: -half * 2.3))
                p.addQuadCurve(to: CGPoint(x: R * 0.42, y: 0), control: CGPoint(x: R * 0.8, y: half * 2.3))
                let q = p.applying(CGAffineTransform(rotationAngle: a))
                if read.contains(day) { g.fill(q, with: .color(gold)) }
                g.stroke(q, with: .color(gold.opacity(day == today ? 1 : day > today ? 0.3 : 0.6)), lineWidth: day == today ? 1.8 : 0.9)
            }
        }
    }
}

/// In Control Centre, on the Lock Screen and on the Action button. The app's own actions of the same name do the work (Intents.swift).
struct ContinueQuran: AppIntent {
    static let title: LocalizedStringResource = "Continue my Quran"
    static let openAppWhenRun = true
    func perform() async throws -> some IntentResult { .result() }
}
struct ListenToQuran: AppIntent {
    static let title: LocalizedStringResource = "Listen to the Quran"
    static let openAppWhenRun = true
    func perform() async throws -> some IntentResult { .result() }
}
struct ContinueControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "continue") { ControlWidgetButton(action: ContinueQuran()) { Label("Continue my Quran", systemImage: "book.fill") } }
            .displayName("Continue my Quran")
            .description("Open the Mushaf at your place.")
    }
}
struct ListenControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "listen") { ControlWidgetButton(action: ListenToQuran()) { Label("Listen to the Quran", systemImage: "headphones") } }
            .displayName("Listen to the Quran")
            .description("Open the recitations.")
    }
}
