import Foundation

/// The app's own screens, inside the app (ios/Web, made by scripts/inapp.mjs). The live site keeps itself on the phone once it
/// has been opened; this is for a first opening without internet. They are given to the page as one web archive under the live
/// site's own addresses: what the reader does is kept in the same place, and is there when the live site opens the next time.
/// An archive, because a view bound to its site (WKAppBoundDomains) takes files from no other address, the app's own included.
/// shortcut: following by voice was not tried in this copy; the live site has it from the next opening with internet.
enum OwnCopy {
    private static let kinds = [
        "html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "svg": "image/svg+xml",
        "png": "image/png", "jpg": "image/jpeg", "webp": "image/webp", "woff2": "font/woff2", "webmanifest": "application/manifest+json",
    ]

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
