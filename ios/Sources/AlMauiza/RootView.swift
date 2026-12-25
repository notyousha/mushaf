import SwiftUI
import WebKit

/// The app: a full-screen web view, its bars and switches in Apple's glass over it, and the tab bar with the
/// recitation that is playing.
struct RootView: View {
    @StateObject private var model = WebModel()

    var body: some View {
        ZStack(alignment: .bottom) {
            Tabs(model: model).ignoresSafeArea()
            IslandContainer(view: model.islands.overlay).ignoresSafeArea()
            if model.unreachable { Unreachable(again: model.open) }
        }
        .sheet(item: $model.note, onDismiss: { model.tell("sheet") }) { NoteSheet(note: $0) }
        .tint(Color.mauizaGold)
        .preferredColorScheme(model.look)
        .environment(\.layoutDirection, model.arabic ? .rightToLeft : .leftToRight)
    }
}

/// A note in Apple's own sheet, which is Liquid Glass at this height: nothing is drawn behind it here.
private struct NoteSheet: View {
    let note: Note
    @Environment(\.dismiss) private var dismiss
    @State private var height: CGFloat = 300

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack(alignment: .top) {
                Text(note.title).font(.title2.bold()).accessibilityAddTraits(.isHeader)
                Spacer(minLength: 12)
                Button { dismiss() } label: { Image(systemName: "xmark").frame(width: 28, height: 28) }
                    .buttonStyle(.glass)
                    .buttonBorderShape(.circle)
                    .accessibilityLabel(note.button)
            }
            ForEach(note.lines, id: \.self) { Text($0).font(.body).foregroundStyle(.secondary) }
            Button { dismiss() } label: { Text(note.button).font(.headline).frame(maxWidth: .infinity, minHeight: 36) }
                .buttonStyle(.glassProminent)
                .padding(.top, 8)
        }
        .fixedSize(horizontal: false, vertical: true)
        .padding(24)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height = $0 }
        .presentationDetents([.height(height)])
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

/// Apple's own tab bar controller: its lens slides and can be dragged from tab to tab, and scrolled down the bar draws in to
/// one button with the recitation beside it. Every tab shows the one web view, which goes to whichever is chosen.
private struct Tabs: UIViewControllerRepresentable {
    @ObservedObject var model: WebModel

    func makeCoordinator() -> Coordinator { Coordinator(model) }

    func makeUIViewController(context: Context) -> UITabBarController {
        let tabs = UITabBarController()
        tabs.viewControllers = AppTab.allCases.map { WebHolder(web: model.webView, tab: $0) }
        tabs.delegate = context.coordinator
        tabs.tabBar.tintColor = .mauizaGold
        tabs.tabBarMinimizeBehavior = .never
        tabs.isTabBarHidden = true
        // On an iPad the bar stands at the foot as on a phone, where the recitation and the reader's bar grow out of it.
        // At the top, Apple's place for it there, it would lie over the page's own header.
        #if DEBUG
        let top = ProcessInfo.processInfo.environment["PAD_TOP"] == "1"
        #else
        let top = false
        #endif
        if UIDevice.current.userInterfaceIdiom == .pad, !top { tabs.traitOverrides.horizontalSizeClass = .compact }
        let coordinator = context.coordinator
        tabs.registerForTraitChanges([UITraitUserInterfaceStyle.self]) { [weak coordinator] (tabs: UITabBarController, _: UITraitCollection) in
            coordinator?.show(in: tabs)
        }
        // An iPhone Duo opened or closed: which ways it may be held is asked again (Turning).
        tabs.registerForTraitChanges([UITraitHorizontalSizeClass.self, UITraitVerticalSizeClass.self]) { (tabs: UITabBarController, _: UITraitCollection) in
            tabs.setNeedsUpdateOfSupportedInterfaceOrientations()
        }
        return tabs
    }

    func updateUIViewController(_ tabs: UITabBarController, context: Context) {
        let direction: UITraitEnvironmentLayoutDirection = model.arabic ? .rightToLeft : .leftToRight
        // Reading an override nobody has set raises an exception.
        if !tabs.traitOverrides.contains(UITraitLayoutDirection.self) || tabs.traitOverrides.layoutDirection != direction { tabs.traitOverrides.layoutDirection = direction }
        for (tab, holder) in zip(AppTab.allCases, tabs.viewControllers ?? []) where holder.tabBarItem.title != tab.title(model.arabic) {
            holder.tabBarItem.title = tab.title(model.arabic)
        }
        let n = AppTab.allCases.firstIndex(of: model.selection) ?? 0
        if tabs.selectedIndex != n { tabs.selectedIndex = n }
        model.islands.nowWords = { [weak tabs, weak c = context.coordinator] in c?.words(dark: tabs?.traitCollection.userInterfaceStyle == .dark) }
        context.coordinator.show(in: tabs)
    }

    @MainActor
    final class Coordinator: NSObject, UITabBarControllerDelegate {
        private let model: WebModel
        private var bar: UIHostingController<NowPlayingBar>?

        /// The reader's play button is on its way back to being the bar, which waits for it.
        private var landing = false

        init(_ model: WebModel) { self.model = model }

        func tabBarController(_ tabs: UITabBarController, shouldSelect holder: UIViewController) -> Bool {
            if let tab = (holder as? WebHolder)?.place { model.select(tab) }
            return true
        }

        /// The bar's words again, for the glass that stands in for it (IslandLayer).
        func words(dark: Bool) -> UIView? {
            guard let now = model.now else { return nil }
            return UIHostingConfiguration { NowPlayingBar(now: now, model: model, dark: dark) }.margins(.all, 0).makeContentView()
        }

        /// Every tab is the same web view: a cross-fade between them would only dim it.
        func tabBarController(_ tabs: UITabBarController, animationControllerForTransitionFrom from: UIViewController, to: UIViewController) -> (any UIViewControllerAnimatedTransitioning)? {
            AtOnce()
        }

        func show(in tabs: UITabBarController) {
            let hidden = model.chromeHidden || model.covered
            // The reader's play button grows out of the bar where it last stood (IslandLayer).
            let leaving = hidden && !tabs.isTabBarHidden
            if leaving, let v = bar?.view, v.window != nil { model.nowFrame = v.convert(v.bounds, to: nil) }
            // Into the reader the bar becomes its play button. The player and the rest let it go as Apple does.
            let becomes = leaving && model.chromeHidden && model.now != nil && tabs.bottomAccessory != nil && (model.selection == .mushaf || model.selection == .recite)
            if becomes { model.islands.holdNow() }
            if let now = model.now, !model.chromeHidden {
                let shown = NowPlayingBar(now: now, model: model, dark: tabs.traitCollection.userInterfaceStyle == .dark)
                if let bar {
                    bar.rootView = shown
                } else {
                    bar = UIHostingController(rootView: shown)
                    bar?.view.backgroundColor = .clear
                }
                if tabs.bottomAccessory == nil, !landing, let v = bar?.view {
                    if model.islands.hasPlay, model.nowFrame != nil {
                        landing = true
                        let put: @MainActor @Sendable () -> Void = { [weak self, weak tabs] in
                            guard let self, let tabs, self.landing else { return }
                            self.landing = false
                            guard self.model.now != nil, !self.model.chromeHidden, tabs.bottomAccessory == nil, let v = self.bar?.view else { return }
                            tabs.setBottomAccessory(UITabAccessory(contentView: v), animated: false)
                            tabs.view.layoutIfNeeded()
                            // Its glass and the button's that covers it (IslandLayer.leave) were dark one on the other, and a fade between
                            // them blurred the names: it is shown in the very frame that one goes.
                            var box: UIView = v
                            while let up = box.superview, up !== tabs.view, !tabs.tabBar.isDescendant(of: up) { box = up }
                            box.alpha = 0
                            self.model.islands.uncovered = { [weak box] in box?.alpha = 1 }
                            // Nothing covered it after all.
                            Task { [weak box] in
                                try? await Task.sleep(for: .seconds(0.6))
                                box?.alpha = 1
                            }
                            tabs.tabBarMinimizeBehavior = .onScrollDown
                        }
                        model.islands.landed = put
                        // Should the button go some other way, the bar still comes.
                        Task {
                            try? await Task.sleep(for: .seconds(1))
                            put()
                        }
                    } else {
                        tabs.setBottomAccessory(UITabAccessory(contentView: v), animated: true)
                    }
                }
            } else {
                landing = false
                if tabs.bottomAccessory != nil { tabs.setBottomAccessory(nil, animated: !becomes) }
            }
            // The bar draws in to one button only when there is a recitation to show beside it.
            let draws: UITabBarController.MinimizeBehavior = tabs.bottomAccessory == nil ? .never : .onScrollDown
            if tabs.tabBarMinimizeBehavior != draws { tabs.tabBarMinimizeBehavior = draws }
            guard tabs.isTabBarHidden != hidden else { return }
            tabs.tabBar.layer.removeAllAnimations()
            tabs.tabBar.transform = .identity
            tabs.tabBar.alpha = 1
            if hidden {
                // Into the reader the bar becomes the reader's own (IslandLayer); anywhere else it sinks away.
                let reader = model.chromeHidden && (model.selection == .mushaf || model.selection == .recite) && !UIAccessibility.isReduceMotionEnabled
                #if DEBUG
                print("SAY bar tabs go, reader", reader, "its bar is already up", model.islands.hasFoot, "pill", pill(tabs.tabBar) ?? .null)
                fflush(stdout)
                #endif
                if reader, let at = pill(tabs.tabBar) {
                    model.islands.holdBar(at: at)
                    tabs.setTabBarHidden(true, animated: false)
                } else {
                    tabs.setTabBarHidden(true, animated: true)
                }
            } else {
                model.islands.dropBar()
                guard let from = model.islands.footAt else { return tabs.setTabBarHidden(false, animated: true) }
                model.islands.giveWay()
                // The bar itself grows out of the place of the reader's.
                tabs.setTabBarHidden(false, animated: false)
                tabs.view.layoutIfNeeded()
                let bar = tabs.tabBar
                guard let at = pill(bar) else { return }
                let k = min(1, from.width / at.width)
                let c = bar.convert(CGPoint(x: bar.bounds.midX, y: bar.bounds.midY), to: nil)
                bar.alpha = 0
                bar.transform = CGAffineTransform(a: k, b: 0, c: 0, d: k, tx: from.midX - c.x - k * (at.midX - c.x), ty: from.midY - c.y - k * (at.midY - c.y))
                UIView.animate(springDuration: 0.36, bounce: 0, options: .allowUserInteraction) { bar.transform = .identity }
                UIView.animate(withDuration: 0.16, delay: 0.04, options: .allowUserInteraction) { bar.alpha = 1 }
            }
        }

        /// Where the bar's glass stands in the window: the bar itself is as wide as the screen.
        private func pill(_ bar: UITabBar) -> CGRect? {
            guard bar.window != nil else { return nil }
            let glass = bar.subviews.filter { !$0.isHidden && $0.frame.height > 40 && $0.frame.width > 40 && $0.frame.width < bar.bounds.width - 8 }.max { $0.frame.width < $1.frame.width }
            let at = glass?.frame ?? CGRect(x: 21, y: 0, width: bar.bounds.width - 42, height: 62)
            return bar.convert(at, to: nil)
        }
    }
}

private final class AtOnce: NSObject, UIViewControllerAnimatedTransitioning {
    func transitionDuration(using context: (any UIViewControllerContextTransitioning)?) -> TimeInterval { 0 }

    func animateTransition(using context: any UIViewControllerContextTransitioning) {
        if let to = context.view(forKey: .to) {
            to.frame = context.containerView.bounds
            context.containerView.addSubview(to)
        }
        context.completeTransition(true)
    }
}

/// One tab. It takes the shared web view when it is shown.
private final class WebHolder: UIViewController {
    let place: AppTab
    private let web: WKWebView

    init(web: WKWebView, tab: AppTab) {
        self.web = web
        place = tab
        super.init(nibName: nil, bundle: nil)
        tabBarItem = UITabBarItem(title: tab.title(false), image: UIImage(systemName: tab.symbol), selectedImage: UIImage(systemName: tab.symbol + ".fill"))
        setContentScrollView(web.scrollView)
    }

    @available(*, unavailable) required init?(coder: NSCoder) { fatalError() }

    /// Not in viewWillAppear, where this tab is not yet in the window and the web view would leave it for a moment.
    override func viewIsAppearing(_ animated: Bool) {
        super.viewIsAppearing(animated)
        web.frame = view.bounds
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(web)
    }
}

/// What is playing, on the glass Apple's tab bar gives it. A tap opens the player.
private struct NowPlayingBar: View {
    let now: NowPlaying
    let model: WebModel
    /// The app's own look. Left to itself the writing goes white over a dark picture, on glass that stays pale.
    let dark: Bool
    /// Beside the drawn-in tab bar there is room for one button only.
    @State private var narrow = false

    var body: some View {
        HStack(spacing: 4) {
            Button(action: model.openPlayer) {
                VStack(alignment: .leading, spacing: 1) {
                    Text(now.title).font(.subheadline.weight(.semibold))
                    Text(now.reciter).font(.caption).opacity(0.7)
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
        .foregroundStyle(dark ? Color.white : Color.black)
        .padding(.leading, 18)
        .padding(.trailing, 8)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .onGeometryChange(for: Bool.self) { $0.size.width < 280 } action: { narrow = $0 }
    }
}

private struct IslandContainer: UIViewRepresentable {
    let view: UIView
    func makeUIView(context: Context) -> UIView { view }
    func updateUIView(_ uiView: UIView, context: Context) {}
}
