import SwiftUI
import WidgetKit

/// The ayahs exactly as the app's own pinned file has them (data/quran-text.json). Nothing here writes or changes a letter.
enum Ayahs {
    static func text(_ surah: Int, _ ayah: Int, in bundle: Bundle = .main) -> String? {
        guard let url = bundle.url(forResource: "quran-text", withExtension: "json"), let data = try? Data(contentsOf: url),
              let all = try? JSONDecoder().decode([String: [String]].self, from: data),
              let surahs = all[String(surah)], surahs.indices.contains(ayah - 1)
        else { return nil }
        let text = surahs[ayah - 1].replacingOccurrences(of: "\u{FEFF}", with: "")
        // The file sets the basmala, four words, before the first ayah of every surah but Al-Fatihah, whose ayah it is, and At-Tawbah.
        guard ayah == 1, surah != 1, surah != 9 else { return text }
        return text.split(separator: " ").dropFirst(4).joined(separator: " ")
    }
}

/// The widget's face: where the reader is, and the ayah to go on from. An ayah is shown whole or not at all.
struct PlaceView: View {
    let place: Place?
    let ayah: String?
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme

    private var dark: Bool { scheme == .dark }
    private var gold: Color { dark ? Color(red: 0.89, green: 0.73, blue: 0.42) : Color(red: 0.53, green: 0.37, blue: 0.10) }
    private var ink: Color { dark ? Color(red: 0.96, green: 0.94, blue: 0.91) : Color(red: 0.11, green: 0.10, blue: 0.09) }
    private var soft: Color { ink.opacity(0.68) }
    private var ground: Color { dark ? Color(red: 0.06, green: 0.05, blue: 0.05) : Color(red: 0.965, green: 0.94, blue: 0.90) }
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
                Image(systemName: "book.fill").font(.title3).foregroundStyle(gold).accessibilityHidden(true)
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
                    Spacer(minLength: 0)
                }
                if let place { line(place) }
            }
        }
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
    private func where_(_ p: Place) -> String { arabic ? "آية \(number(p.ayah)) · \(page(p))" : "Ayah \(number(p.ayah)) · \(page(p))" }
}
