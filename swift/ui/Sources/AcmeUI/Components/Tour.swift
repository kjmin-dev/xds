import SwiftUI
import UIKit

public struct AcmeTourStep: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: String
    public let description: String
    /// The name of the part of the screen to point at, given to it with `acmeTourTarget(_:)`.
    public let target: String?

    public init(id: String, title: String, description: String, target: String? = nil) {
        self.id = id
        self.title = title
        self.description = description
        self.target = target
    }
}

public extension View {
    /// Names a part of the screen for the steps of an `AcmeTour` to point at.
    func acmeTourTarget(_ name: String) -> some View {
        background(TourTargetAnchor(name: name))
    }
}

private struct TourTargetAnchor: UIViewRepresentable {
    let name: String

    func makeUIView(context: Context) -> UIView {
        let view = UIView()
        view.isUserInteractionEnabled = false
        return view
    }

    func updateUIView(_ view: UIView, context: Context) {
        TourTargets.shared.name(view, name)
    }
}

/// The named parts of the screen, by the views that lie behind them.
@MainActor
public final class TourTargets {
    public static let shared = TourTargets()

    private let names = NSMapTable<UIView, NSString>.weakToStrongObjects()

    public func name(_ view: UIView, _ name: String) {
        names.setObject(name as NSString, forKey: view)
    }

    /// The part of that name in `window`, or in any window without one.
    public func view(named name: String, in window: UIWindow?) -> UIView? {
        let views = names.keyEnumerator().allObjects.compactMap { $0 as? UIView }
        return views.first { view in
            names.object(forKey: view) as String? == name && view.window != nil
                && (window == nil || view.window === window)
        }
    }

    /// Scrolls every scroll view around `view` as far as it takes to bring it into sight, with
    /// some room around it.
    public static func reveal(_ view: UIView, margin: CGFloat, animated: Bool) {
        var parent = view.superview
        while let current = parent {
            if let scrollView = current as? UIScrollView {
                let frame = view.convert(view.bounds, to: scrollView)
                scrollView.scrollRectToVisible(frame.insetBy(dx: -margin, dy: -margin), animated: animated)
            }
            parent = current.superview
        }
    }
}

/// Follows the target of a tour's step on the screen, as it scrolls, moves or changes its size.
@MainActor
@Observable
final class TourSpotlight {
    /// Where the target is in its window. Nil without one on the screen.
    private(set) var frame: CGRect?
    @ObservationIgnored private var name: String?
    @ObservationIgnored private var link: CADisplayLink?
    @ObservationIgnored weak var window: UIWindow?

    /// The parts of the window that are not for a card: the status bar and the home indicator.
    var safeArea: EdgeInsets {
        guard let insets = window?.safeAreaInsets else { return EdgeInsets() }
        return EdgeInsets(
            top: insets.top, leading: insets.left, bottom: insets.bottom, trailing: insets.right)
    }

    func point(at name: String?, margin: CGFloat, animated: Bool) {
        self.name = name
        if let name, let view = TourTargets.shared.view(named: name, in: window) {
            TourTargets.reveal(view, margin: margin, animated: animated)
        }
        update()
        guard link == nil else { return }
        // UIKit tells of no change to where a view is on the screen.
        let link = CADisplayLink(target: Ticker(self), selector: #selector(Ticker.tick))
        link.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 120)
        link.add(to: .main, forMode: .common)
        self.link = link
    }

    func stop() {
        link?.invalidate()
        link = nil
        frame = nil
    }

    fileprivate func update() {
        let view = name.flatMap { TourTargets.shared.view(named: $0, in: window) }
        let next = view.map { $0.convert($0.bounds, to: nil) }
        if next != frame { frame = next }
    }

    /// The link keeps its target alive, and may not keep the tour.
    private final class Ticker: NSObject {
        weak var spotlight: TourSpotlight?

        init(_ spotlight: TourSpotlight) {
            self.spotlight = spotlight
        }

        @MainActor @objc func tick(_ link: CADisplayLink) {
            guard let spotlight else {
                link.invalidate()
                return
            }
            spotlight.update()
        }
    }
}

/// Step-by-step walkthrough over the app: a card beside the step's target, which stays lit while
/// the rest of the screen is dimmed. A step without a target has its card in the middle.
public struct AcmeTour: View {
    private let open: Bool
    private let steps: [AcmeTourStep]
    private let currentStep: Int
    private let skipLabel: String?
    private let previousLabel: String?
    private let nextLabel: String?
    private let finishLabel: String?
    private let onStepChange: ((Int) -> Void)?
    private let onOpenChange: ((Bool) -> Void)?
    private let onComplete: (() -> Void)?

    @State private var focus = ModalFocus()
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.acmeLabels) private var labels
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.layoutDirection) private var layoutDirection
    @Environment(\.acmeGlassBlurOverride) private var glassBlurOverride
    @Environment(\.acmeGlassSheetCoordinator) private var sheetCoordinator
    @Environment(\.acmeInlineOverlays) private var inlineOverlays

    public init(
        open: Bool,
        steps: [AcmeTourStep],
        currentStep: Int = 0,
        skipLabel: String? = nil,
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        finishLabel: String? = nil,
        onStepChange: ((Int) -> Void)? = nil,
        onOpenChange: ((Bool) -> Void)? = nil,
        onComplete: (() -> Void)? = nil
    ) {
        self.open = open
        self.steps = steps
        self.currentStep = currentStep
        self.skipLabel = skipLabel
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
        self.finishLabel = finishLabel
        self.onStepChange = onStepChange
        self.onOpenChange = onOpenChange
        self.onComplete = onComplete
    }

    private var clampedStep: Int {
        max(0, min(steps.count - 1, currentStep))
    }

    public var body: some View {
        let shown = open && !steps.isEmpty

        Color.clear
            // Drawn inline, the overlay has the room of this view.
            .frame(
                maxWidth: inlineOverlays && shown ? .infinity : 0,
                maxHeight: inlineOverlays && shown ? .infinity : 0
            )
            .acmeOverlayPresentation(
                isPresented: shown,
                inline: inlineOverlays,
                theme: theme,
                defaults: defaults,
                labels: labels,
                colorScheme: colorScheme,
                layoutDirection: layoutDirection,
                glassBlurOverride: glassBlurOverride,
                sheetCoordinator: sheetCoordinator
            ) {
                TourOverlay(
                    step: steps[clampedStep],
                    index: clampedStep,
                    count: steps.count,
                    skipLabel: skipLabel ?? labels.skip,
                    previousLabel: previousLabel ?? labels.back,
                    nextLabel: nextLabel ?? labels.next,
                    finishLabel: finishLabel ?? labels.finish,
                    focus: focus,
                    onStepChange: { onStepChange?($0) },
                    onSkip: { onOpenChange?(false) },
                    onFinish: {
                        onComplete?()
                        onOpenChange?(false)
                    }
                )
            }
            .onChange(of: shown, initial: true) { was, now in
                if now { focus.opens() } else if was { focus.closes() }
            }
    }
}

/// What a tour draws over the app: the scrim with a hole where the target is, and the card.
struct TourOverlay: View {
    let step: AcmeTourStep
    let index: Int
    let count: Int
    let skipLabel: String
    let previousLabel: String
    let nextLabel: String
    let finishLabel: String
    let focus: ModalFocus
    let onStepChange: (Int) -> Void
    let onSkip: () -> Void
    let onFinish: () -> Void

    @State private var spotlight = TourSpotlight()
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.layoutDirection) private var layoutDirection

    var body: some View {
        GeometryReader { screen in
            let origin = screen.frame(in: .global).origin
            // A little larger than the target, whose edge the light may not cut off.
            let lit = spotlight.frame?
                .offsetBy(dx: -origin.x, dy: -origin.y)
                .insetBy(dx: -theme.space.s1, dy: -theme.space.s1)

            ZStack(alignment: .topLeading) {
                Path { path in
                    path.addRect(CGRect(origin: .zero, size: screen.size))
                    if let lit {
                        path.addRoundedRect(
                            in: lit,
                            cornerSize: CGSize(width: theme.radius.md, height: theme.radius.md),
                            style: .continuous
                        )
                    }
                }
                .fill(theme.colors.scrim, style: FillStyle(eoFill: true))
                // The app under it takes no touch, its lit part neither.
                .contentShape(Rectangle())
                .onTapGesture {}
                .accessibilityHidden(true)

                TourCardLayout(
                    target: lit,
                    safeArea: spotlight.safeArea,
                    margin: theme.space.s4,
                    gap: theme.space.s2
                ) {
                    card.environment(\.layoutDirection, layoutDirection)
                }
            }
        }
        .ignoresSafeArea()
        // The target's place is the screen's, which has its zero on the left in any language.
        .environment(\.layoutDirection, .leftToRight)
        .background(
            WindowReader { window in
                spotlight.window = window
                point()
            }
        )
        .onAppear(perform: focus.enters)
        .onChange(of: step) {
            point()
            focus.enters()
        }
        .onDisappear(perform: spotlight.stop)
    }

    private func point() {
        spotlight.point(at: step.target, margin: theme.space.s6, animated: !theme.reducedMotion)
    }

    private var card: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)

        return VStack(alignment: .leading, spacing: theme.space.s3) {
            HStack(alignment: .top, spacing: theme.space.s2) {
                AcmeText.styled(step.title, variant: .heading, tone: .inherit, color: c.tourText)
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: 0)
                AcmeText("\(index + 1) / \(count)", variant: .footnote, tone: .secondary)
                    .accessibilityLabel(labels.formatStepProgress(index + 1, of: count))
            }

            AcmeText(step.description, variant: .body, tone: .secondary)

            HStack(spacing: theme.space.s2) {
                AcmeButton(skipLabel, variant: .ghost, size: .sm, action: onSkip)
                    .keyboardShortcut(.cancelAction)
                Spacer(minLength: 0)
                if index > 0 {
                    AcmeButton(previousLabel, variant: .secondary, size: .sm) {
                        onStepChange(index - 1)
                    }
                }
                if index >= count - 1 {
                    AcmeButton(finishLabel, variant: .primary, size: .sm, action: onFinish)
                } else {
                    AcmeButton(nextLabel, variant: .primary, size: .sm) {
                        onStepChange(index + 1)
                    }
                }
            }
        }
        .padding(theme.space.s4)
        .frame(maxWidth: theme.space.s16 * 5)
        .background(c.tourBackground)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.tourBorder, lineWidth: theme.border.widthThin))
        .acmeShadow(theme.shadow.overlay)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(step.title)
        .accessibilityAddTraits(.isModal)
        .accessibilityAction(.escape, onSkip)
    }
}

/// Puts the card of a tour beside its target: under it, above it where there is no room, and on
/// the side with more of it where neither has enough. It stays on the screen, and is in the middle
/// without a target.
struct TourCardLayout: Layout {
    let target: CGRect?
    let safeArea: EdgeInsets
    let margin: CGFloat
    let gap: CGFloat

    static func place(card: CGSize, beside target: CGRect?, in room: CGRect, gap: CGFloat) -> CGPoint {
        // A target scrolled away, or moved off the screen, is no place to be beside.
        guard let target, target.intersects(room) else {
            return CGPoint(x: room.midX - card.width / 2, y: room.midY - card.height / 2)
        }
        let under = target.maxY + gap
        let above = target.minY - gap - card.height
        let fitsUnder = under + card.height <= room.maxY
        let fitsAbove = above >= room.minY
        let hasMoreUnder = room.maxY - target.maxY >= target.minY - room.minY
        let y = fitsUnder || (!fitsAbove && hasMoreUnder) ? under : above
        return CGPoint(
            x: max(room.minX, min(target.midX - card.width / 2, room.maxX - card.width)),
            y: max(room.minY, min(y, room.maxY - card.height))
        )
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        proposal.replacingUnspecifiedDimensions()
    }

    func placeSubviews(
        in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
    ) {
        guard let card = subviews.first else { return }
        let room = CGRect(
            x: safeArea.leading + margin,
            y: safeArea.top + margin,
            width: max(0, bounds.width - safeArea.leading - safeArea.trailing - 2 * margin),
            height: max(0, bounds.height - safeArea.top - safeArea.bottom - 2 * margin)
        )
        let size = card.sizeThatFits(ProposedViewSize(room.size))
        let place = Self.place(card: size, beside: target, in: room, gap: gap)
        card.place(
            at: CGPoint(x: bounds.minX + place.x, y: bounds.minY + place.y),
            proposal: ProposedViewSize(size))
    }
}

private struct WindowReader: UIViewRepresentable {
    let onChange: (UIWindow) -> Void

    final class Reader: UIView {
        var onChange: ((UIWindow) -> Void)?

        override func didMoveToWindow() {
            super.didMoveToWindow()
            guard let window else { return }
            // The view this is in may not change its state while it is being put on the screen.
            DispatchQueue.main.async { [weak self] in self?.onChange?(window) }
        }
    }

    func makeUIView(context: Context) -> Reader {
        let reader = Reader()
        reader.isUserInteractionEnabled = false
        return reader
    }

    func updateUIView(_ reader: Reader, context: Context) {
        reader.onChange = onChange
    }
}
