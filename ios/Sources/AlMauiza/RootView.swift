import SwiftUI
import WebKit

/// The app: a full-screen web view, its bars and switches in Apple's glass over it, and the tab bar with the
/// recitation that is playing.
struct RootView: View {
    @StateObject private var model = WebModel()

    var body: some View {
        ZStack(alignment: .bottom) {
            WebContainer(webView: model.webView).ignoresSafeArea()
            IslandContainer(view: model.islands.overlay).ignoresSafeArea()
            Chrome(model: model)
            if model.unreachable { Unreachable(again: model.open) }
        }
        .tint(Color.mauizaGold)
        .preferredColorScheme(model.look)
        .environment(\.layoutDirection, model.arabic ? .rightToLeft : .leftToRight)
    }
}

/// Shown before the web app has ever come, so it cannot know the reader's language: it says it in both.
private struct Unreachable: View {
    let again: () -> Void

    var body: some View {
        ContentUnavailableView {
            Label("No internet\nلا يوجد اتصال", systemImage: "wifi.slash")
        } description: {
            Text("Al Mau'iza needs the internet the first time it opens.\nيحتاج التطبيق إلى الإنترنت عند فتحه أول مرة.")
        } actions: {
            Button("Try again · أعد المحاولة", action: again).buttonStyle(.glassProminent)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.systemBackground))
    }
}

/// The tab bar is Apple's own (UITabBar), with its lens that slides and can be dragged. When a recitation plays it has
/// a bar above; scrolled down, the two draw together into one line, as in Apple Music, and the first button opens them.
private struct Chrome: View {
    @ObservedObject var model: WebModel
    @Namespace private var glass

    private var tight: Bool { model.tight && model.now != nil }

    var body: some View {
        GlassEffectContainer(spacing: 10) {
            if tight, let now = model.now {
                HStack(spacing: 10) {
                    round(model.selection.symbol + (model.selection == .recite || model.selection == .listen ? "" : ".fill"), model.arabic ? "أظهر الأقسام" : "Show the tabs") { model.tell("tabs") }
                        .glassEffectID("tabs", in: glass)
                    NowPlayingBar(now: now, narrow: true, model: model)
                        .glassEffectID("now", in: glass)
                    round("magnifyingglass", model.arabic ? "بحث" : "Search") { model.search() }
                        .glassEffectID("search", in: glass)
                }
                .padding(.horizontal, 20)
            } else {
                VStack(spacing: 4) {
                    if let now = model.now {
                        NowPlayingBar(now: now, narrow: false, model: model)
                            .glassEffectID("now", in: glass)
                            .padding(.horizontal, 20)
                    }
                    TabBar(selection: model.selection, arabic: model.arabic, onSelect: model.select)
                        .frame(height: 64)
                }
            }
        }
        .animation(.smooth(duration: 0.38), value: tight)
        .animation(.smooth(duration: 0.3), value: model.now == nil)
        // Sinks below the screen edge on a critically damped spring and rises the same way.
        .offset(y: model.chromeHidden ? 220 : 0)
        .allowsHitTesting(!model.chromeHidden)
        .accessibilityHidden(model.chromeHidden)
        .animation(.spring(response: 0.42, dampingFraction: 1), value: model.chromeHidden)
        .sensoryFeedback(.selection, trigger: model.selection)
    }

    private func round(_ symbol: String, _ label: String, _ act: @escaping () -> Void) -> some View {
        Button(action: act) {
            Image(systemName: symbol)
                .font(.system(size: 20, weight: .medium))
                .frame(width: 52, height: 52)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .glassEffect(.regular.interactive(), in: .circle)
        .accessibilityLabel(label)
    }
}

/// What is playing. A tap opens the player.
private struct NowPlayingBar: View {
    let now: NowPlaying
    let narrow: Bool
    let model: WebModel

    var body: some View {
        HStack(spacing: 4) {
            Button(action: model.openPlayer) {
                VStack(alignment: .leading, spacing: 1) {
                    Text(now.title).font(.subheadline.weight(.semibold))
                    Text(now.reciter).font(.caption).foregroundStyle(.secondary)
                }
                .lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .leading)
                .contentShape(Rectangle())
            }
            .accessibilityHint(model.arabic ? "يفتح المشغّل" : "Opens the player")
            Button { model.tell("toggle") } label: {
                Image(systemName: now.playing ? "pause.fill" : "play.fill")
                    .contentTransition(.symbolEffect(.replace))
                    .frame(width: 40, height: 44)
            }
            .accessibilityLabel(model.arabic ? (now.playing ? "إيقاف مؤقت" : "تشغيل") : now.playing ? "Pause" : "Play")
            if !narrow {
                Button { model.tell("next") } label: {
                    Image(systemName: "forward.fill").frame(width: 40, height: 44)
                }
                .accessibilityLabel(model.arabic ? "السورة التالية" : "Next surah")
            }
        }
        .font(.system(size: 18))
        .buttonStyle(.plain)
        .padding(.leading, 18)
        .padding(.trailing, 8)
        .frame(height: 52)
        .glassEffect(.regular.interactive(), in: .capsule)
    }
}

/// Apple's tab bar by itself: the web view behind it changes, not a stack of screens.
private struct TabBar: UIViewRepresentable {
    let selection: AppTab
    let arabic: Bool
    let onSelect: (AppTab) -> Void

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> UITabBar {
        let bar = UITabBar()
        bar.items = AppTab.allCases.enumerated().map { n, tab in
            let item = UITabBarItem(title: tab.title(arabic), image: UIImage(systemName: tab.symbol), tag: n)
            item.selectedImage = UIImage(systemName: tab.symbol + ".fill")
            return item
        }
        bar.delegate = context.coordinator
        return bar
    }

    func updateUIView(_ bar: UITabBar, context: Context) {
        context.coordinator.onSelect = onSelect
        bar.semanticContentAttribute = arabic ? .forceRightToLeft : .forceLeftToRight
        for (item, tab) in zip(bar.items ?? [], AppTab.allCases) where item.title != tab.title(arabic) { item.title = tab.title(arabic) }
        let n = AppTab.allCases.firstIndex(of: selection) ?? 0
        if bar.selectedItem?.tag != n { bar.selectedItem = bar.items?[n] }
    }

    final class Coordinator: NSObject, UITabBarDelegate {
        var onSelect: (AppTab) -> Void = { _ in }
        func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) { onSelect(AppTab.allCases[item.tag]) }
    }
}

/// Hosts the one shared web view.
private struct WebContainer: UIViewRepresentable {
    let webView: WKWebView
    func makeUIView(context: Context) -> WKWebView { webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

private struct IslandContainer: UIViewRepresentable {
    let view: UIView
    func makeUIView(context: Context) -> UIView { view }
    func updateUIView(_ uiView: UIView, context: Context) {}
}
