import SwiftUI
import WidgetKit

/// The ayahs exactly as the app's own pinned file has them (data/quran-text.json). Nothing here writes or changes a letter.
enum Ayahs {
    static func surah(_ surah: Int, in bundle: Bundle = .main) -> [String] {
        guard let url = bundle.url(forResource: "quran-text", withExtension: "json"), let data = try? Data(contentsOf: url),
              var texts = (try? JSONDecoder().decode([String: [String]].self, from: data))?[String(surah)], !texts.isEmpty
        else { return [] }
        texts = texts.map { $0.replacingOccurrences(of: "\u{FEFF}", with: "") }
        // The file sets the basmala, four words, before the first ayah of every surah but Al-Fatihah, whose ayah it is, and At-Tawbah.
        if surah != 1, surah != 9 { texts[0] = texts[0].split(separator: " ").dropFirst(4).joined(separator: " ") }
        return texts
    }
}

/// The widget's face: where the reader is, and the ayah to go on from. An ayah is shown whole or not at all.
struct PlaceView: View {
    let entry: PlaceEntry
    private var place: Place? { entry.place }
    private var ayah: String? { entry.ayah }
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme

    private var tone: Tone { Tone(entry.look, dark: scheme == .dark) }
    private var gold: Color { tone.gold }
    private var ink: Color { tone.ink }
    private var soft: Color { tone.soft }
    private var ground: Color { tone.ground }
    private var arabic: Bool { place?.arabic ?? (Locale.current.language.languageCode == .arabic) }

    var body: some View {
        content
            .environment(\.layoutDirection, arabic ? .rightToLeft : .leftToRight)
            .widgetURL(Door.continue.url)
            .containerBackground(for: .widget) { ground }
    }

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryInline:
            Text(place.map { "\(arabic ? $0.nameAr : $0.name) · \(page($0))" } ?? begin)
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.headline).widgetAccentable()
                if let place { Text(where_(place)).font(.subheadline) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        case .systemSmall:
            VStack(alignment: .leading, spacing: 4) {
                FlowerView(flower: Flower(long: entry.long), done: (place?.ayah ?? 1) - 1, at: place.map { $0.ayah - 1 } ?? -1, gold: gold, ground: ground)
                    .frame(width: 66, height: 66).widgetAccentable()
                Spacer(minLength: 0)
                name(22)
                if let place {
                    Text(where_(place)).font(.footnote).foregroundStyle(soft).lineLimit(2)
                    line(place).padding(.top, 4)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        default:
            VStack(alignment: .leading, spacing: 8) {
                HStack(alignment: .firstTextBaseline) {
                    name(family == .systemLarge ? 24 : 19)
                    Spacer()
                    if let place { Text(where_(place)).font(.footnote).foregroundStyle(soft).lineLimit(1) }
                }
                if let ayah, ayah.count <= longest {
                    Text(ayah)
                        .font(.custom("AmiriQuran-Regular", size: size(ayah)))
                        .foregroundStyle(ink)
                        .multilineTextAlignment(.center)
                        .minimumScaleFactor(0.75)
                        .environment(\.layoutDirection, .rightToLeft)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    // Too long for here: said so, never cut short.
                    Text(place == nil ? "" : arabic ? "هذه الآية أطول من الأداة. المس لقراءتها." : "This ayah is longer than the widget. Tap to read it.")
                        .font(.subheadline).foregroundStyle(soft).multilineTextAlignment(.center)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
                if let place {
                    HStack(spacing: 12) {
                        arrow("chevron.backward", -1, entry.shown > 1, arabic ? "الآية السابقة" : "Previous ayah")
                        line(place)
                        arrow("chevron.forward", 1, entry.shown < entry.long.count, arabic ? "الآية التالية" : "Next ayah")
                    }
                }
            }
        }
    }

    private func arrow(_ image: String, _ by: Int, _ can: Bool, _ label: String) -> some View {
        Button(intent: TurnAyah(by: by)) {
            Image(systemName: image).font(.footnote.weight(.bold)).foregroundStyle(gold.opacity(can ? 1 : 0.3)).frame(width: 44, height: 30).background(gold.opacity(0.14), in: .capsule)
        }
        .buttonStyle(.plain).disabled(!can).accessibilityLabel(label)
    }

    /// As many letters as the space holds at a size that can be read.
    private var longest: Int { family == .systemLarge ? 420 : 95 }
    private func size(_ text: String) -> CGFloat {
        if family == .systemLarge { return text.count < 25 ? 60 : text.count < 70 ? 40 : text.count < 120 ? 32 : text.count < 250 ? 25 : 19 }
        return text.count < 25 ? 40 : text.count < 50 ? 27 : 20
    }

    private func name(_ size: CGFloat) -> some View {
        Text(title)
            .font(arabic && place != nil ? .custom("AmiriQuran-Regular", size: size) : .system(size: size, weight: .bold))
            .foregroundStyle(ink)
            .lineLimit(place == nil ? 3 : 1)
            .minimumScaleFactor(0.7)
    }

    /// How far through the 604 pages.
    private func line(_ place: Place) -> some View {
        ProgressView(value: Double(place.page), total: 604).tint(gold).accessibilityHidden(true)
    }

    private var begin: String { arabic ? "ابدأ القراءة" : "Begin reading" }
    private var title: String { place.map { arabic ? $0.nameAr : $0.name } ?? begin }
    private func number(_ n: Int) -> String { n.formatted(.number.locale(Locale(identifier: arabic ? "ar_SA" : "en")).grouping(.never)) }
    private func page(_ p: Place) -> String { arabic ? "صفحة \(number(p.page))" : "Page \(number(p.page))" }
    private func where_(_ p: Place) -> String {
        // Moved on by the arrows, the page is no longer known here.
        let n = entry.shown > 0 && family != .systemSmall ? entry.shown : p.ayah
        let ayah = arabic ? "آية \(number(n))" : "Ayah \(number(n))"
        return n == p.ayah ? "\(ayah) · \(page(p))" : ayah
    }
}
