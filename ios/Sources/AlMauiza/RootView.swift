import SwiftUI
import WebKit

/// The app: a full-screen web view with the native dock, and the now-playing
/// bar when something plays, floating over it in Liquid Glass.
struct RootView: View {
    @StateObject private var model = WebModel()

    var body: some View {
        ZStack(alignment: .bottom) {
            WebContainer(webView: model.webView)
                .ignoresSafeArea()
            Chrome(
                selection: model.selection,
                now: model.now,
                hidden: model.chromeHidden,
                onSelect: model.select,
                onOpenPlayer: model.openPlayer
            )
        }
        .tint(Color.mauizaGold)
    }
}

/// The dock, with the now-playing bar stacked above it when present. Both share
/// one GlassEffectContainer so the glass reads as one material (the skill: glass
/// cannot sample other glass; nearby pieces must share a container).
private struct Chrome: View {
    let selection: AppTab
    let now: NowPlaying?
    let hidden: Bool
    let onSelect: (AppTab) -> Void
    let onOpenPlayer: () -> Void
    /// The lens behind the selected tab glides from tab to tab, as in the iOS 26 tab bar.
    @Namespace private var lens

    var body: some View {
        GlassEffectContainer(spacing: 12) {
            VStack(spacing: 10) {
                if let now {
                    NowPlayingBar(now: now, onTap: onOpenPlayer)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }
                dock
            }
        }
        .padding(.horizontal, 14)
        .padding(.bottom, 6)
        .animation(.smooth(duration: 0.3), value: now)
        // Sinks below the screen edge on a critically damped spring and rises the same way.
        .offset(y: hidden ? 200 : 0)
        .opacity(hidden ? 0 : 1)
        .allowsHitTesting(!hidden)
        .accessibilityHidden(hidden)
        .animation(.spring(response: 0.42, dampingFraction: 1), value: hidden)
    }

    private var dock: some View {
        HStack(spacing: 0) {
            ForEach(AppTab.allCases, id: \.self) { tab in
                let on = tab == selection
                Button {
                    onSelect(tab)
                } label: {
                    VStack(spacing: 3) {
                        Image(systemName: on ? tab.symbol + ".fill" : tab.symbol)
                            .font(.system(size: 19))
                            .symbolRenderingMode(.hierarchical)
                        Text(tab.title)
                            .font(.caption2.weight(on ? .semibold : .regular))
                    }
                    .foregroundStyle(on ? AnyShapeStyle(Color.mauizaGold) : AnyShapeStyle(.secondary))
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 10)
                    .background {
                        if on {
                            Capsule()
                                .fill(.white.opacity(0.14))
                                .matchedGeometryEffect(id: "lens", in: lens)
                        }
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(tab.title)
                .accessibilityAddTraits(on ? [.isSelected] : [])
            }
        }
        .padding(.horizontal, 6)
        .padding(.vertical, 4)
        .animation(.spring(response: 0.35, dampingFraction: 0.78), value: selection)
        .sensoryFeedback(.selection, trigger: selection)
        .glassEffect(.regular.interactive(), in: .rect(cornerRadius: 30))
    }
}

/// A glass strip for the current recitation. Tapping opens the full player.
private struct NowPlayingBar: View {
    let now: NowPlaying
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            VStack(spacing: 0) {
                HStack(spacing: 12) {
                    Image(systemName: now.playing ? "waveform" : "pause.fill")
                        .font(.system(size: 17))
                        .foregroundStyle(Color.mauizaGold)
                        .frame(width: 22)
                    VStack(alignment: .leading, spacing: 1) {
                        Text(now.title)
                            .font(.subheadline.weight(.semibold))
                            .lineLimit(1)
                        Text(now.reciter)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                            .lineLimit(1)
                    }
                    Spacer(minLength: 8)
                    Image(systemName: "chevron.up")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.secondary)
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 10)

                GeometryReader { geo in
                    Capsule()
                        .fill(Color.mauizaGold)
                        .frame(width: max(0, geo.size.width * CGFloat(now.progress)), height: 2)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .frame(height: 2)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .glassEffect(.regular, in: .rect(cornerRadius: 22))
    }
}

/// Hosts the one shared web view.
private struct WebContainer: UIViewRepresentable {
    let webView: WKWebView
    func makeUIView(context: Context) -> WKWebView { webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
