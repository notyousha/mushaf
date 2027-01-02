import Foundation

/// The app's own screens, inside the app (ios/Web, made by scripts/inapp.mjs). The live site keeps itself on the phone once it
/// has been opened; this is for a first opening without internet. They are given to the page as one web archive under the live
/// site's own addresses. iOS forgets what such a page stores once it is closed, so what the reader did in it is held here until the
/// live site has taken it (src/storage/ownCopy.ts).
/// An archive, because a view bound to its site (WKAppBoundDomains) takes files from no other address, the app's own included.
/// shortcut: following by voice was not tried in this copy; the live site has it from the next opening with internet.
enum OwnCopy {
    private static let kinds = [
        "html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "svg": "image/svg+xml",
        "png": "image/png", "jpg": "image/jpeg", "webp": "image/webp", "woff2": "font/woff2", "webmanifest": "application/manifest+json",
    ]

    private nonisolated static let note = URL.applicationSupportDirectory.appending(path: "own-copy.json")

    /// What the reader did in the copy, as the page told it: JSON, or nil when there is nothing to hand over.
    nonisolated static func kept() -> String? { try? String(contentsOf: note, encoding: .utf8) }

    nonisolated static func keep(_ all: [String: Any]?) {
        guard let all else { return (try? FileManager.default.removeItem(at: note)) ?? () }
        guard let data = try? JSONSerialization.data(withJSONObject: all) else { return }
        try? FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
        try? data.write(to: note, options: .atomic)
    }

    /// Nil in a build that was made without the web side.
    nonisolated static func archive(under site: URL) -> Data? {
        guard let folder = Bundle.main.url(forResource: "Web", withExtension: nil),
              let names = FileManager.default.enumerator(atPath: folder.path)?.allObjects as? [String], names.contains("index.html")
        else { return nil }
        func part(_ name: String, at address: URL) -> [String: Any]? {
            guard let data = try? Data(contentsOf: folder.appending(path: name)) else { return nil }
            return [
                "WebResourceData": data, "WebResourceURL": address.absoluteString, "WebResourceFrameName": "", "WebResourceTextEncodingName": "UTF-8",
                "WebResourceMIMEType": kinds[(name as NSString).pathExtension] ?? "application/octet-stream",
            ]
        }
        guard let main = part("index.html", at: site) else { return nil }
        let rest = names.filter { $0 != "index.html" && $0.contains(".") }.compactMap { part($0, at: site.appending(path: $0)) }
        return try? PropertyListSerialization.data(fromPropertyList: ["WebMainResource": main, "WebSubresources": rest], format: .binary, options: 0)
    }
}
