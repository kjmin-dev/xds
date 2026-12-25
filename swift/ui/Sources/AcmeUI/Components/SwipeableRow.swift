import SwiftUI

public enum AcmeSwipeActionTone: String, Sendable, Hashable, CaseIterable {
    case accent
    case danger
}

public struct AcmeSwipeAction: Sendable, Hashable, Identifiable {
    public let id: String
    public let label: String
    public let tone: AcmeSwipeActionTone
    public let icon: IconName?

    public init(id: String, label: String, tone: AcmeSwipeActionTone = .accent, icon: IconName? = nil) {
        self.id = id
        self.label = label
        self.tone = tone
        self.icon = icon
    }
}

/// Where a swiped row is, from its rest: over to the end shows the leading actions, to the start
/// the trailing ones. The width of a side without actions is zero. All of it counts from the leading edge,
/// so that it is the same in a layout from right to left.
struct SwipeTravel: Equatable {
    /// How fast a finger leaves the screen, in points a second, for its direction to decide.
    static let flick: CGFloat = 400

    var leading: CGFloat
    var trailing: CGFloat

    /// Follows the finger as far as there are actions, and gives way slowly past them.
    func offset(from start: CGFloat, by translation: CGFloat) -> CGFloat {
        let wanted = start + translation
        let limit = wanted > 0 ? leading : -trailing
        guard abs(wanted) > abs(limit) else { return wanted }
        // With no actions on that side the row stays where it is.
        return limit == 0 ? 0 : limit + (wanted - limit) / 4
    }

    /// Whether a release at `offset` keeps the actions of its side open.
    func opens(at offset: CGFloat) -> Bool {
        let width = offset > 0 ? leading : trailing
        return width > 0 && abs(offset) > width / 2
    }

    /// Where the row comes to rest: open past half the width of the actions or after a flick
    /// toward it, and closed otherwise.
    func rest(at offset: CGFloat, velocity: CGFloat) -> CGFloat {
        let side = offset > 0 ? leading : -trailing
        if abs(velocity) > Self.flick {
            return velocity * offset > 0 ? side : 0
        }
        return opens(at: offset) ? side : 0
    }
}

/// Touch-native list row that moves with the finger and reveals the actions behind it.
public struct AcmeSwipeableRow<Content: View>: View {
    private let label: String
    private let leadingActions: [AcmeSwipeAction]
    private let trailingActions: [AcmeSwipeAction]
    private let onAction: ((String) -> Void)?
    private let content: () -> Content

    @State private var offset: CGFloat = 0
    @State private var start: CGFloat = 0
    @Environment(\.acmeTheme) private var theme
    @Environment(\.layoutDirection) private var layoutDirection

    public init(
        label: String,
        leadingActions: [AcmeSwipeAction] = [],
        trailingActions: [AcmeSwipeAction] = [],
        onAction: ((String) -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.label = label
        self.leadingActions = leadingActions
        self.trailingActions = trailingActions
        self.onAction = onAction
        self.content = content
    }

    private var actionWidth: CGFloat { theme.space.s16 + theme.space.s4 }

    private var travel: SwipeTravel {
        SwipeTravel(
            leading: CGFloat(leadingActions.count) * actionWidth,
            trailing: CGFloat(trailingActions.count) * actionWidth
        )
    }

    /// A drag to the right moves toward the end of the row, but in a layout from right to left.
    private var sign: CGFloat { layoutDirection == .rightToLeft ? -1 : 1 }

    private func close() {
        withAnimation(theme.fastSpring) { offset = 0 }
    }

    private func dragged(_ drag: PanRegion.Drag) {
        let next = travel.offset(from: start, by: sign * drag.translation.width)
        if travel.opens(at: next) != travel.opens(at: offset) { AcmeHaptics.selection() }
        offset = next
    }

    private func released(_ drag: PanRegion.Drag?) {
        let rest = drag.map { travel.rest(at: offset, velocity: sign * $0.velocity.width) } ?? start
        withAnimation(theme.fastSpring) { offset = rest }
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        content()
            // On what is in the row, which is where the focus of assistive technology goes: the
            // actions of a container are not offered on its elements.
            .accessibilityActions {
                ForEach(leadingActions + trailingActions) { action in
                    SwiftUI.Button(action.label) { onAction?(action.id) }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(c.backgroundSurface)
            .overlay {
                if offset != 0 {
                    // A tap on the row puts it back, and does not press what is in it.
                    Color.clear
                        .contentShape(Rectangle())
                        .onTapGesture(perform: close)
                        .accessibilityHidden(true)
                }
            }
            .offset(x: offset)
            .background {
                HStack(spacing: 0) {
                    ForEach(leadingActions) { actionButton($0) }
                    Spacer(minLength: 0)
                    ForEach(trailingActions) { actionButton($0) }
                }
                // Under the border, or they would shine through at the edges of a closed row.
                .padding(theme.border.widthThin)
                // Assistive technology has them as actions of the row, open or not.
                .accessibilityHidden(true)
                .allowsHitTesting(offset != 0)
            }
            .background(
                PanRegion(
                    direction: .horizontal,
                    disabled: leadingActions.isEmpty && trailingActions.isEmpty,
                    onBegin: { _ in start = offset },
                    onChange: dragged,
                    onEnd: released
                )
            )
            .clipShape(shape)
            .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)
    }

    private func actionButton(_ action: AcmeSwipeAction) -> some View {
        let (background, foreground) = switch action.tone {
        case .accent: (theme.colors.swipeAccentBg, theme.colors.swipeAccentText)
        case .danger: (theme.colors.swipeDangerBg, theme.colors.swipeDangerText)
        }
        return SwiftUI.Button {
            close()
            onAction?(action.id)
        } label: {
            VStack(spacing: theme.space.s1) {
                if let icon = action.icon {
                    AcmeIcon(icon, size: .sm, color: foreground)
                }
                AcmeText.styled(
                    action.label, variant: .label, tone: .inherit, color: foreground,
                    alignment: .center, lineLimit: 1
                )
                .minimumScaleFactor(0.7)
            }
            .padding(.horizontal, theme.space.s1)
            .frame(width: actionWidth)
            .frame(maxHeight: .infinity)
            .background(background)
        }
        .buttonStyle(.plain)
    }
}
