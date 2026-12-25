import SwiftUI

/// The five destinations the web app's dock offers. The raw values match the
/// tab names the web side publishes over the bridge (publishTab, lower-cased),
/// and `hash` is the route a tap navigates the web view to.
enum AppTab: String, CaseIterable, Hashable {
    case home, mushaf, listen, recite, me

    /// No page number: the web app's parser falls back to the last page read
    /// for mushaf, recite and hifz, so the native bar need not track it.
    var hash: String {
        switch self {
        case .home: "#/2"
        case .mushaf: "#/2/mushaf"
        case .recite: "#/2/recite"
        case .listen: "#/2/library"
        case .me: "#/2/me"
        }
    }

    func title(_ arabic: Bool) -> String {
        switch self {
        case .home: arabic ? "الرئيسية" : "Home"
        case .mushaf: arabic ? "المصحف" : "Mushaf"
        case .recite: arabic ? "تلاوة" : "Recite"
        case .listen: arabic ? "استماع" : "Listen"
        case .me: arabic ? "أنا" : "Me"
        }
    }

    var symbol: String {
        switch self {
        case .home: "house"
        case .mushaf: "book"
        case .recite: "mic"
        case .listen: "headphones"
        case .me: "person.crop.circle"
        }
    }
}

/// What is playing, as the web side pushes it (src/native/shell.ts NowPlaying).
struct NowPlaying: Equatable {
    var surah: Int
    var title: String
    var reciter: String
    var playing: Bool
    /// 0–1, for the accessory's progress line.
    var progress: Double
}

/// A few lines and one button, as src/native/shell.ts (nativeSheet) sends them.
struct Note: Identifiable {
    let id = UUID()
    var title: String
    var lines: [String]
    var button: String
}

extension Color {
    /// The app's gold accent, from its design tokens.
    static let mauizaGold = Color(uiColor: .mauizaGold)
}
