import Foundation

/// Where the reader is in the Quran, as the web side tells it (src/native/iphone.ts). The app writes it, the widget reads it.
/// A file in the group's own folder: it never leaves the phone.
struct Place: Codable, Equatable {
    var page: Int
    var surah: Int
    var ayah: Int
    var name: String
    var nameAr: String
    var arabic = false

    static let group = "group.com.almauiza.quran"
    private static var file: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appending(path: "place.json")
    }

    static func read() -> Place? {
        guard let file, let data = try? Data(contentsOf: file) else { return nil }
        return try? JSONDecoder().decode(Place.self, from: data)
    }

    /// False where there is no shared folder: an app signed without the group has no widget to tell.
    @discardableResult func save() -> Bool {
        guard let file = Self.file, let data = try? JSONEncoder().encode(self) else { return false }
        return (try? data.write(to: file, options: .atomic)) != nil
    }
}

/// The links the widget, the reminder and Siri open. Only these: a link from elsewhere chooses a door, never an address.
enum Door: String {
    case `continue`, listen, recite

    var url: URL { URL(string: "almauiza://\(rawValue)")! }
    var hash: String {
        switch self {
        // No page number: the web app goes to the last page read.
        case .continue: "#/2/mushaf"
        case .listen: "#/2/library"
        case .recite: "#/2/recite"
        }
    }

    init?(url: URL) {
        guard url.scheme == "almauiza", let host = url.host() else { return nil }
        self.init(rawValue: host)
    }
}
