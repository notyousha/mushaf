import WebKit

/// The app's own screens, inside the app (ios/Web, made by scripts/inapp.mjs). The live site keeps itself on the phone once it
/// has been opened; this is for a first opening without internet. The page is laid under the live site's own address, so what
/// the reader does in it is kept in the same place, and is there when the live site opens the next time.
/// shortcut: voice following needs a page from the site itself (its worker may not come from another address); that is so after the next opening with internet.
final class OwnCopy: NSObject, WKURLSchemeHandler {
    static let scheme = "mauiza-app"
    private static let folder = Bundle.main.url(forResource: "Web", withExtension: nil)?.standardizedFileURL

    /// Nil in a build that was made without the web side.
    static let page: String? = folder.flatMap { try? String(contentsOf: $0.appending(path: "index.html"), encoding: .utf8) }

    private static let kinds = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8", "json": "application/json",
        "svg": "image/svg+xml", "png": "image/png", "jpg": "image/jpeg", "webp": "image/webp", "woff2": "font/woff2", "ttf": "font/ttf",
    ]

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard let url = task.request.url, let folder = Self.folder else { return task.didFailWithError(URLError(.badURL)) }
        let file = folder.appending(path: String(url.path().removingPercentEncoding?.drop { $0 == "/" } ?? "")).standardizedFileURL
        // Nothing outside the folder, whatever the address says.
        guard file.path().hasPrefix(folder.path()), let data = try? Data(contentsOf: file) else {
            return task.didFailWithError(URLError(.fileDoesNotExist))
        }
        let head = [
            "Content-Type": Self.kinds[file.pathExtension] ?? "application/octet-stream", "Content-Length": String(data.count),
            // The page is the live site's by its address, and asks for these from another.
            "Access-Control-Allow-Origin": "*",
        ]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: head)!)
        task.didReceive(data)
        task.didFinish()
    }

    // Each is answered whole before this could be asked.
    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {}
}
