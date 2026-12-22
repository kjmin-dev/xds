import SwiftUI

public struct AcmeSortableListItem: Sendable, Hashable, Identifiable {
    public let id: String
    public let label: String
    public let description: String?

    public init(id: String, label: String, description: String? = nil) {
        self.id = id
        self.label = label
        self.description = description
    }
}

/// Reorderable list supporting accessible move-up and move-down controls with haptic feedback.
public struct AcmeSortableList: View {
    private let label: String
    private let items: [AcmeSortableListItem]
    private let disabled: Bool
    private let moveUpLabel: String?
    private let moveDownLabel: String?
    private let onReorder: (([String]) -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String,
        items: [AcmeSortableListItem],
        disabled: Bool = false,
        moveUpLabel: String? = nil,
        moveDownLabel: String? = nil,
        onReorder: (([String]) -> Void)? = nil
    ) {
        self.label = label
        self.items = items
        self.disabled = disabled
        self.moveUpLabel = moveUpLabel
        self.moveDownLabel = moveDownLabel
        self.onReorder = onReorder
    }

    private func move(from index: Int, by delta: Int) {
        let target = index + delta
        guard !disabled, target >= 0, target < items.count else { return }
        var ids = items.map(\.id)
        ids.swapAt(index, target)
        AcmeHaptics.selection()
        onReorder?(ids)
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let upLabel = moveUpLabel ?? labels.moveUp
        let downLabel = moveDownLabel ?? labels.moveDown

        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                HStack(spacing: theme.space.s2_5) {
                    AcmeIcon(.gripVertical, size: .sm, color: c.textSecondary)

                    VStack(alignment: .leading, spacing: theme.space.s0_5) {
                        AcmeText(item.label, variant: .bodyStrong, tone: disabled ? .secondary : .primary)
                        if let description = item.description, !description.isEmpty {
                            AcmeText(description, variant: .detail, tone: .secondary)
                        }
                    }

                    Spacer(minLength: theme.space.s2)

                    HStack(spacing: theme.space.s1) {
                        AcmeIconButton(
                            icon: .arrowUp,
                            label: "\(upLabel): \(item.label)",
                            variant: .ghost,
                            size: .sm,
                            disabled: disabled || index == 0
                        ) {
                            move(from: index, by: -1)
                        }
                        AcmeIconButton(
                            icon: .arrowDown,
                            label: "\(downLabel): \(item.label)",
                            variant: .ghost,
                            size: .sm,
                            disabled: disabled || index == items.count - 1
                        ) {
                            move(from: index, by: 1)
                        }
                    }
                }
                .padding(.horizontal, theme.space.s3)
                .padding(.vertical, theme.space.s2_5)

                if index < items.count - 1 {
                    AcmeDivider()
                }
            }
        }
        .background(c.backgroundSurface)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
}
