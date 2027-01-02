import Foundation
import Security

/// Where the reader is in the Quran, as the web side tells it (src/native/iphone.ts). The app writes it, the widget reads it.
/// Kept in the phone's Keychain, for this phone only. Not in an App Group: Apple does not let our signing key register one.
struct Place: Codable, Equatable {
    var page: Int
    var surah: Int
    var ayah: Int
    var name: String
    var nameAr: String
    var arabic = false
    /// The days of the last month with the Mushaf open, "2027-01-01". Missing from an older app's.
    var days: [String]?

    /// The entry's address in the phone's Keychain, in the group the app and the widget both belong to (project.yml).
    private static var entry: [CFString: Any] { [
        kSecClass: kSecClassGenericPassword, kSecAttrService: "place", kSecAttrAccount: "place",
        kSecAttrAccessGroup: "T84T9BHP73.com.almauiza.quran.shared",
    ] }

    static func read() -> Place? {
        var found: CFTypeRef?
        guard SecItemCopyMatching(entry.merging([kSecReturnData: true]) { $1 } as CFDictionary, &found) == errSecSuccess, let data = found as? Data else { return nil }
        return try? JSONDecoder().decode(Place.self, from: data)
    }

    /// False where nothing could be kept: an app signed without the group has no widget to tell.
    @discardableResult func save() -> Bool {
        guard let data = try? JSONEncoder().encode(self) else { return false }
        // The widget on the Lock Screen reads it with the phone locked.
        let now: [CFString: Any] = [kSecValueData: data, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        let done = SecItemUpdate(Self.entry as CFDictionary, now as CFDictionary)
        return (done == errSecItemNotFound ? SecItemAdd(Self.entry.merging(now) { $1 } as CFDictionary, nil) : done) == errSecSuccess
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
