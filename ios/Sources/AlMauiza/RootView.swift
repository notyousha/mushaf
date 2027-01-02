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
        .sheet(item: $model.choices, onDismiss: { model.tell("choices") }) { ChoiceSheet(sheet: $0, press: model.choose) }
        .tint(Color.mauizaGold)
        .preferredColorScheme(model.look)
        .environment(\.layoutDirection, model.arabic ? .rightToLeft : .leftToRight)
        .onOpenURL { if let door = Door(url: $0) { WebModel.go(door) } }
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.willEnterForegroundNotification)) { _ in model.cameBack() }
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

/// How it is played, and when it stops: every choice a button of Liquid Glass, in Apple's own sheet.
private struct ChoiceSheet: View {
    let sheet: Choices
    let press: (Int, Int) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var height: CGFloat = 420

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                ForEach(sheet.rows.indices, id: \.self) { r in row(r, sheet.rows[r]) }
                Button { dismiss() } label: { Text(sheet.done).font(.headline).frame(maxWidth: .infinity, minHeight: 36) }
                    .buttonStyle(.glass)
                    .padding(.top, 10)
            }
            .padding(.horizontal, 22)
            .padding(.top, 30)
            .padding(.bottom, 12)
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height = $0 }
        }
        .scrollBounceBehavior(.basedOnSize)
        .presentationDetents([.height(height)])
        .presentationDragIndicator(.visible)
    }

    @ViewBuilder private func row(_ r: Int, _ row: Choices.Row) -> some View {
        if !row.title.isEmpty {
            Text(row.title).font(.title3.bold()).accessibilityAddTraits(.isHeader).padding(.top, r == 0 ? 0 : 8)
        }
        switch row.kind {
        case "switch":
            Toggle(isOn: Binding { row.options.first?.on ?? false } set: { _ in press(r, 0) }) {
                Text(row.name)
                if let sub = row.sub, !sub.isEmpty { Text(sub) }
            }
        case "list":
            LabeledContent(row.name) { Picker(row.name, selection: Binding { row.options.firstIndex(where: \.on) ?? 0 } set: { press(r, $0) }) {
                ForEach(row.options.indices, id: \.self) { Text(row.options[$0].text).tag($0) }
            }
            .pickerStyle(.menu) }
        default:
            grid(r, row)
        }
    }

    private func grid(_ r: Int, _ row: Choices.Row) -> some View {
        let across = max(1, row.across)
        return GlassEffectContainer(spacing: 4) {
            VStack(spacing: 8) {
                ForEach(Array(stride(from: 0, to: row.options.count, by: across)), id: \.self) { from in
                    HStack(spacing: 8) {
                        ForEach(from..<min(from + across, row.options.count), id: \.self) { i in option(row.options[i]) { press(r, i) } }
                    }
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(row.name)
    }

    private func option(_ o: Choices.Option, _ act: @escaping () -> Void) -> some View {
        Button(action: act) {
            Text(o.text)
                .font(.callout.weight(.semibold).monospacedDigit())
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .foregroundStyle(o.on ? Color(.systemBackground) : .primary)
                .frame(maxWidth: .infinity, minHeight: 46)
                .padding(.horizontal, 4)
                .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .glassEffect(o.on ? .regular.tint(.primary).interactive() : .regular.interactive(), in: .capsule)
        .accessibilityLabel(o.label)
        .accessibilityAddTraits(o.on ? .isSelected : [])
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

/// Apple's own tab bar controller: its lens slides and can be dragged from tab to tab, and scrolled down under a recitation the
/// bar draws in to one button with the recitation beside it. Every tab shows the one web view, which goes to whichever is chosen.
private struct Tabs: UIViewControllerRepresentable {
    @ObservedObject var model: WebModel

    func makeCoordinator() -> Coordinator { Coordinator(model) }

    func makeUIViewController(context: Context) -> UITabBarController {
        let tabs = UITabBarController()
        tabs.viewControllers = AppTab.allCases.map { WebHolder(web: model.webView, tab: $0) }
        AppTab.dress(tabs)
        tabs.registerForTraitChanges([UITraitUserInterfaceStyle.self]) { (tabs: UITabBarController, _: UITraitCollection) in AppTab.dress(tabs) }
        tabs.delegate = context.coordinator
        tabs.tabBar.tintColor = .label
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
        for holder in tabs.viewControllers ?? [] {
            (holder as? WebHolder)?.laid = { [weak coordinator, weak tabs] in tabs.map { coordinator?.follow($0) } }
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
        context.coordinator.show(in: tabs)
    }

    @MainActor
    final class Coordinator: NSObject, UITabBarControllerDelegate {
        private let model: WebModel
        private var bar: UIHostingController<NowPlayingBar>?

        /// Follows the tab bar while it draws in or out, which it does in its own time after a scroll.
        private var link: CADisplayLink?
        private var until: CFTimeInterval = 0
        private weak var tabs: UITabBarController?
        /// Whether the tabs last stood as one button, and whether they are between that and the full bar now.
        private var wasSmall = false, turning = false
        /// Which of the two they are on their way to.
        private var toSmall = false
        /// Where the page stood last, and where it last changed its way.
        private var pageAt: CGFloat = 0, pageFrom: CGFloat = 0

        init(_ model: WebModel) {
            self.model = model
            super.init()
            model.barLeaves = { [weak self] in self.map { me in me.tabs.map { me.show(in: $0) } } }
            model.scrolled = { [weak self] in self?.watch() }
        }

        #if DEBUG
        private var told = ""
        #endif

        private func watch() {
            heed()
            guard model.now != nil, !model.chromeHidden, !model.covered else { return }
            until = CACurrentMediaTime() + 0.8
            guard link == nil else { return }
            link = CADisplayLink(target: self, selector: #selector(look))
            link?.add(to: .main, forMode: .common)
        }

        /// Turned back before the tabs had come to rest, they never stand still between: only the page tells where they are going
        /// then. They draw in on any way down, and come out again only at the head of the page, never on the way up to it: there
        /// the bar hopped up over the one button and back (owner's film, 26 December).
        private func heed() {
            let page = model.webView.scrollView
            // The spring at either end of the page is no way.
            let at = max(0, min(page.contentOffset.y, page.contentSize.height - page.bounds.height))
            if (at - pageAt) * (pageAt - pageFrom) < 0 { pageFrom = pageAt }
            pageAt = at
            guard turning else { return }
            if at <= 0 { toSmall = false } else if at - pageFrom > 12 { toSmall = true }
        }

        @objc private func look() {
            #if DEBUG
            if let bar = tabs?.tabBar {
                let state = bar.subviews.map { v in
                    let p = v.layer.presentation()
                    return "\(type(of: v)) \(Int(v.frame.minX)),\(Int(v.frame.width))x\(Int(v.frame.height)) shown \(Int(p?.frame.minX ?? -1)),\(Int(p?.frame.width ?? -1)) a\(v.alpha) p\(p?.opacity ?? -1) h\(v.isHidden)"
                }.joined(separator: " | ")
                if state != told {
                    told = state
                    NSLog("SAY look %.0f %@", CACurrentMediaTime() * 1000, state)
                }
            }
            #endif
            if let tabs { follow(tabs, gliding: true) }
            // Beside the one button it goes on looking: a tap on that button brings the tabs out with nothing scrolled.
            let small = model.now != nil && !model.chromeHidden && !model.covered && tabs.map { !$0.isTabBarHidden && (pill($0.tabBar)?.width ?? 999) < 120 } ?? false
            link?.preferredFrameRateRange = small && CACurrentMediaTime() > until ? .init(minimum: 15, maximum: 30, preferred: 30) : .default
            // At the head of the page the whole bar stands. Apple's own now and then stayed drawn in after a quick swipe back up.
            if small, CACurrentMediaTime() > until, model.webView.scrollView.contentOffset.y <= 0, let tabs, tabs.tabBarMinimizeBehavior != .never {
                tabs.tabBarMinimizeBehavior = .never
                Task { [weak self] in
                    try? await Task.sleep(for: .seconds(0.6))
                    self?.show(in: tabs)
                }
            }
            guard !small, !turning, CACurrentMediaTime() > until else { return }
            link?.invalidate()
            link = nil
        }

        func tabBarController(_ tabs: UITabBarController, shouldSelect holder: UIViewController) -> Bool {
            if let tab = (holder as? WebHolder)?.place { model.select(tab) }
            return true
        }

        /// What is playing, as it stands on the bar (IslandLayer).
        private func words(dark: Bool) -> UIView? {
            guard let now = model.now else { return nil }
            let shown = NowPlayingBar(now: now, model: model, dark: dark)
            if let bar {
                bar.rootView = shown
            } else {
                bar = UIHostingController(rootView: shown)
                bar?.view.backgroundColor = .clear
                // At the foot of the screen it would keep clear of the home line, inside its own bar.
                bar?.safeAreaRegions = []
            }
            return bar?.view
        }

        /// Every tab is the same web view: a cross-fade between them would only dim it.
        func tabBarController(_ tabs: UITabBarController, animationControllerForTransitionFrom from: UIViewController, to: UIViewController) -> (any UIViewControllerAnimatedTransitioning)? {
            AtOnce()
        }

        func show(in tabs: UITabBarController) {
            self.tabs = tabs
            let hidden = model.chromeHidden || model.covered
            let words = self.words(dark: tabs.traitCollection.userInterfaceStyle == .dark)
            model.islands.nowWords = { words }
            // Only with a recitation to show beside the one button, and full again on each return from the reader.
            let draws: UITabBarController.MinimizeBehavior = !hidden && words != nil && UIDevice.current.userInterfaceIdiom == .phone ? .onScrollDown : .never
            if tabs.tabBarMinimizeBehavior != draws { tabs.tabBarMinimizeBehavior = draws }
            if hidden || words == nil {
                // Into the reader the bar becomes its play button. The player and the rest let it go.
                model.islands.hideNow(becomes: words != nil && model.chromeHidden && (model.selection == .mushaf || model.selection == .recite))
            }
            guard tabs.isTabBarHidden != hidden else {
                if !hidden, words != nil { stand(in: tabs, rising: false) }
                return
            }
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
                guard let from = model.islands.footAt else {
                    // The reader came from a page without tabs (Exam), or motion is reduced: its bar still has to go.
                    if model.islands.footStands { model.islands.giveWay() }
                    tabs.setTabBarHidden(false, animated: true)
                    if words != nil { stand(in: tabs, rising: true) }
                    return
                }
                // The bar itself grows out of the place of the reader's.
                tabs.setTabBarHidden(false, animated: false)
                tabs.view.layoutIfNeeded()
                if let at = pill(tabs.tabBar) { model.nowFrame = above(at, in: tabs) }
                model.islands.giveWay()
                if words != nil { stand(in: tabs, rising: false) }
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

        /// The now-playing bar, over the tabs.
        private func stand(in tabs: UITabBarController, rising: Bool) {
            follow(tabs)
            model.islands.showNow(rising: rising)
            #if DEBUG
            model.islands.tellNow { [weak self, weak tabs] in tabs.flatMap { self?.pill($0.tabBar) } }
            #endif
        }

        /// Turned, opened or folded, the phone has its tabs elsewhere.
        func follow(_ tabs: UITabBarController, gliding: Bool = false) {
            guard !tabs.isTabBarHidden, tabs.tabBar.transform.isIdentity, let at = pill(tabs.tabBar) else { return }
            let to = above(at, in: tabs)
            #if DEBUG
            if to != model.nowFrame { print("SAY tabs", at, "now", to, "in", tabs.tabBar.subviews.map { "\(type(of: $0)) \($0.frame) \($0.isHidden)" }); fflush(stdout) }
            #endif
            // Between a full bar and one button it glides, whoever saw it first: a scroll or a layout.
            let turns = model.nowFrame.map { abs($0.minY - to.minY) > 20 && $0.width != to.width } ?? false
            model.nowFrame = to
            model.islands.moveNow(gliding: gliding || turns)
        }

        /// Its place: as wide as the tabs and just above them, where Apple puts its own. Where the tabs do not lie along the
        /// foot it lies there alone.
        private func above(_ at: CGRect, in tabs: UITabBarController) -> CGRect {
            let view: UIView = tabs.view
            let all = view.convert(view.bounds, to: nil)
            // Drawn in to one button, at whichever side the language begins: beside it, to the other edge.
            if max(at.width, at.height) < 120, at.midY > all.midY {
                let right = at.midX > all.midX
                let edge = right ? all.maxX - at.maxX : at.minX - all.minX
                return CGRect(x: right ? all.minX + edge : at.maxX + 8, y: at.midY - 24, width: all.width - 2 * edge - at.width - 8, height: 48)
            }
            let along = at.width > at.height && at.midY > all.midY && at.maxY <= all.maxY
            // Tabs standing at the side (iPhone Duo, closed) take their column from the page: the bar keeps to what they leave.
            let side: UIEdgeInsets = along ? .zero : tabs.selectedViewController?.view.safeAreaInsets ?? .zero
            let free = all.inset(by: UIEdgeInsets(top: 0, left: side.left, bottom: 0, right: side.right))
            let width = min(max(along ? at.width : 0, 340), free.width - 42)
            return CGRect(x: (along ? at.midX : free.midX) - width / 2, y: (along ? at.minY : all.maxY - view.safeAreaInsets.bottom) - 56, width: width, height: 48)
        }

        /// Where the bar's glass stands in the window: the bar itself is as wide as the screen.
        private func pill(_ bar: UITabBar) -> CGRect? {
            guard bar.window != nil else { return nil }
            // While it draws in or out the full bar and the one button both stand here, most of a second. It is on its way to the one
            // it was not at last, or where the page has since turned it (heed), and what is playing goes there from the first frame.
            let glass = bar.subviews.filter {
                !$0.isHidden && !"\(type(of: $0))".contains("Reparenting") && $0.frame.height > 40 && $0.frame.width > 40 && $0.frame.width < bar.bounds.width - 8
            }
            for g in glass where !(g.subviews.first is Lift) { g.insertSubview(Lift(frame: g.bounds), at: 0) }
            let one = glass.first { $0.frame.width < 120 }, full = glass.first { $0.frame.width >= 120 }
            let both = one != nil && full != nil
            if both, !turning { toSmall = !wasSmall }
            turning = both
            if !both, !glass.isEmpty { wasSmall = one != nil }
            let shown = both ? (toSmall ? one : full) : full ?? one
            let at = shown?.frame ?? CGRect(x: 21, y: 0, width: bar.bounds.width - 42, height: 62)
            return bar.convert(at, to: nil)
        }
    }
}

/// Apple's glass over a black page is black, and the bar could not be seen: in the dark it stands on a little light, with a rim.
private final class Lift: UIView {
    override init(frame: CGRect) {
        super.init(frame: frame)
        autoresizingMask = [.flexibleWidth, .flexibleHeight]
        isUserInteractionEnabled = false
        cornerConfiguration = .capsule()
        layer.borderWidth = 0.7
        dress()
        registerForTraitChanges([UITraitUserInterfaceStyle.self]) { (v: Lift, _: UITraitCollection) in v.dress() }
    }

    @available(*, unavailable) required init?(coder: NSCoder) { fatalError() }

    private func dress() {
        isHidden = traitCollection.userInterfaceStyle != .dark
        backgroundColor = UIColor(white: 1, alpha: 0.09)
        layer.borderColor = UIColor(white: 1, alpha: 0.36).cgColor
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
    var laid: () -> Void = {}
    private let web: WKWebView

    init(web: WKWebView, tab: AppTab) {
        self.web = web
        place = tab
        super.init(nibName: nil, bundle: nil)
        tabBarItem = UITabBarItem(title: tab.title(false), image: tab.icon(open: false, dark: false), selectedImage: tab.icon(open: true, dark: false))
        setContentScrollView(web.scrollView)
    }

    @available(*, unavailable) required init?(coder: NSCoder) { fatalError() }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        laid()
    }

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
            .accessibilityIdentifier("now-bar")
            Button { model.tell("toggle") } label: {
                Image(systemName: now.playing ? "pause.fill" : "play.fill")
                    .contentTransition(.symbolEffect(.replace))
                    .frame(width: 40, height: 44)
            }
            .accessibilityLabel(model.arabic ? (now.playing ? "إيقاف مؤقت" : "تشغيل") : now.playing ? "Pause" : "Play")
            Button { model.tell("next") } label: {
                Image(systemName: "forward.fill").frame(width: 40, height: 44)
            }
            .accessibilityLabel(model.arabic ? "السورة التالية" : "Next surah")
        }
        .font(.system(size: 18))
        .buttonStyle(.plain)
        .foregroundStyle(dark ? Color.white : Color.black)
        .padding(.leading, 18)
        .padding(.trailing, 8)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

private struct IslandContainer: UIViewRepresentable {
    let view: UIView
    func makeUIView(context: Context) -> UIView { view }
    func updateUIView(_ uiView: UIView, context: Context) {}
}
