import AppIntents

/// "Continue my Quran in Al Mau'iza", to Siri, in Shortcuts, in Spotlight and on the Action button.
struct ContinueQuran: AppIntent {
    static let title: LocalizedStringResource = "Continue my Quran"
    static let description = IntentDescription("Opens the Mushaf at your place.")
    static let openAppWhenRun = true

    @MainActor func perform() async throws -> some IntentResult {
        WebModel.go(.continue)
        return .result()
    }
}

struct ListenToQuran: AppIntent {
    static let title: LocalizedStringResource = "Listen to the Quran"
    static let description = IntentDescription("Opens the recitations.")
    static let openAppWhenRun = true

    @MainActor func perform() async throws -> some IntentResult {
        WebModel.go(.listen)
        return .result()
    }
}

/// Siri takes only phrases with the app's name in them.
struct MauizaShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: ContinueQuran(),
            phrases: ["Continue my Quran in \(.applicationName)", "Continue reading in \(.applicationName)", "Open my place in \(.applicationName)"],
            shortTitle: "Continue my Quran", systemImageName: "book"
        )
        AppShortcut(
            intent: ListenToQuran(),
            phrases: ["Listen to the Quran in \(.applicationName)", "Open recitations in \(.applicationName)"],
            shortTitle: "Listen to the Quran", systemImageName: "headphones"
        )
    }
}
