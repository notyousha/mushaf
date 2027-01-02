import AppIntents
import SwiftUI
import WidgetKit

@main
struct MauizaWidgets: WidgetBundle {
    var body: some Widget {
        PlaceWidget()
        SurahWidget()
        MonthWidget()
        MosqueWidget()
        ContinueControl()
        ListenControl()
    }
}

struct PlaceWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "place", intent: ChooseLook.self, provider: Places()) { PlaceView(entry: $0) }
            .configurationDisplayName("Continue")
            .description("Read on from your ayah, here on the Home Screen.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline])
    }
}

struct PlaceEntry: TimelineEntry {
    let date: Date
    var place: Place?
    var look = Look.automatic
    /// The ayah shown, which the arrows move; the place itself is only moved by reading in the app.
    var shown = 0
    var ayah: String?
    /// How many words each ayah of the surah has: the widths of its petals.
    var long: [Double] = []
}

/// How far the arrows have gone from the reader's place. Forgotten as soon as that place changes.
enum Ahead {
    private static let key = "ahead"
    static func by(_ p: Place) -> Int {
        guard let kept = UserDefaults.standard.string(forKey: key)?.split(separator: "|"), kept.count == 2, kept[0] == "\(p.surah):\(p.ayah)" else { return 0 }
        return Int(kept[1]) ?? 0
    }
    static func set(_ p: Place, _ n: Int) { UserDefaults.standard.set("\(p.surah):\(p.ayah)|\(n)", forKey: key) }
}

struct TurnAyah: AppIntent {
    static let title: LocalizedStringResource = "Another ayah"
    static let isDiscoverable = false
    @Parameter(title: "By") var by: Int
    init() {}
    init(by: Int) { self.by = by }
    func perform() async throws -> some IntentResult {
        if let p = Place.read() { Ahead.set(p, Ahead.by(p) + by) }
        return .result()
    }
}

/// It changes as the app says the place has moved (WidgetCenter in WebModel), and at midnight, for the month.
struct Places: AppIntentTimelineProvider {
    private func now(_ look: Look) -> PlaceEntry {
        let place = Place.read()
        let texts = Ayahs.surah(place?.surah ?? 1)
        let shown = place.map { min(texts.count, max(1, $0.ayah + Ahead.by($0))) } ?? 0
        return PlaceEntry(date: .now, place: place, look: look, shown: shown, ayah: texts.indices.contains(shown - 1) ? texts[shown - 1] : nil,
                          long: texts.map { Double($0.split(separator: " ").count) })
    }
    func placeholder(in context: Context) -> PlaceEntry { PlaceEntry(date: .now) }
    func snapshot(for c: ChooseLook, in context: Context) async -> PlaceEntry { now(c.look) }
    func timeline(for c: ChooseLook, in context: Context) async -> Timeline<PlaceEntry> {
        Timeline(entries: [now(c.look)], policy: .after(Calendar.current.startOfDay(for: .now.addingTimeInterval(86400))))
    }
}
