import SwiftUI
import WidgetKit

@main
struct PlaceWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "place", provider: Places()) { PlaceView(place: $0.place, ayah: $0.ayah) }
            .configurationDisplayName("Continue")
            .description("Your place in the Quran, and the ayah you go on from.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline])
    }
}

struct PlaceEntry: TimelineEntry {
    let date: Date
    let place: Place?
    let ayah: String?
}

/// It changes only when the app says the place has moved (WidgetCenter in WebModel), so nothing is planned ahead.
struct Places: TimelineProvider {
    private func now() -> PlaceEntry {
        let place = Place.read()
        return PlaceEntry(date: .now, place: place, ayah: place.flatMap { Ayahs.text($0.surah, $0.ayah) })
    }
    func placeholder(in context: Context) -> PlaceEntry { PlaceEntry(date: .now, place: nil, ayah: nil) }
    func getSnapshot(in context: Context, completion: @escaping (PlaceEntry) -> Void) { completion(now()) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<PlaceEntry>) -> Void) {
        completion(Timeline(entries: [now()], policy: .never))
    }
}
